import { useEffect, useState } from 'react'
import { queryOptions, skipToken, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import type { ResolvedLocation } from '@/features/auth/registration-location'
import { ApiError, apiClient } from '@/lib/api-client'
import type { EnrollablePlayer, EventCategory, EventStatus, PlayerEventCategory, PlayerEventDetail, Registration, RegistrationPlayer } from '../types'

export interface EventsApi {
  listLocations(): Promise<import('../types').Location[]>
  listEventsByLocation(locationId: string): Promise<import('../types').Event[]>
  getEvent(eventId: string): Promise<import('../types').Event | undefined>
  getCategory(eventId: string, categoryId: string): Promise<EventCategory | undefined>
  getCurrentEnrollmentPlayer(): Promise<EnrollablePlayer>
  searchEnrollmentPlayers(
    query: string,
    options?: { excludeIds?: string[] },
  ): Promise<EnrollablePlayer[]>
  enroll(
    eventId: string,
    categoryId: string,
    player1: EnrollablePlayer,
    player2: EnrollablePlayer,
  ): Promise<Registration>
  updateRegistration(
    eventId: string,
    categoryId: string,
    registrationId: string,
    player1: EnrollablePlayer,
    player2: EnrollablePlayer,
  ): Promise<Registration>
}

export function toRegistrationPlayer(player: EnrollablePlayer): RegistrationPlayer {
  return { id: player.id, name: player.name, location: player.location }
}

type EventSummary = {
  id: string
  title: string
  club: string
  status: EventStatus
  startDate: string
  endDate: string
  locations: { locality: string | null; province: string | null }[]
  flyerUrl?: string | null
  flyerPositionY?: number | null
}

type ProfileZone = {
  location: (ResolvedLocation & { pointSource?: string }) | null
  city: string | null
  country: string | null
}

type Selection = { zone?: ResolvedLocation; search: string }
const initialSelection: Selection = { search: '' }
const path = '/players/me/events'
const timeoutMs = 15000

export function useEventZone() {
  const { user } = useAuth()
  const client = useQueryClient()
  const account = user?.userId
  const selectionKey = ['event-zone-selection', account]
  const { data: selection = initialSelection } = useQuery({
    queryKey: selectionKey, queryFn: skipToken, initialData: initialSelection,
    staleTime: Infinity, gcTime: Infinity,
  })
  const profile = useQuery({
    queryKey: ['event-zone-profile', account],
    queryFn: user ? ({ signal }) => apiClient.get<ProfileZone>('/players/me', { signal, timeoutMs }) : skipToken,
    retry: false,
  })
  const saved = profile.data?.location
  const profileZone = saved && {
    ...saved,
    latitude: saved.pointSource === 'DEVICE_REPORTED' ? saved.latitude ?? undefined : undefined,
    longitude: saved.pointSource === 'DEVICE_REPORTED' ? saved.longitude ?? undefined : undefined,
  }
  const legacy = profile.data && !saved
    ? [profile.data.city, profile.data.country].filter(Boolean).join(', ')
    : ''
  return {
    account, profile, profileZone, legacy,
    zone: selection.zone ?? profileZone,
    search: selection.search,
    setZone: (zone?: ResolvedLocation) =>
      client.setQueryData<Selection>(selectionKey, current => ({ ...(current ?? initialSelection), zone })),
    setSearch: (search: string) =>
      client.setQueryData<Selection>(selectionKey, current => ({ ...(current ?? initialSelection), search })),
  }
}

export function useNearbyEvents(account: string | undefined, zone: ResolvedLocation | null | undefined, search: string) {
  const client = useQueryClient()
  const normalized = search.trim()
  const [query, setQuery] = useState(normalized)
  useEffect(() => {
    if (query === normalized) return
    const timer = setTimeout(() => setQuery(normalized), 250)
    return () => clearTimeout(timer)
  }, [normalized, query])
  const zoneKey = zone && [zone.localityId, zone.latitude, zone.longitude].join(':')
  const optionsFor = (text: string) => queryOptions({
    queryKey: ['nearby-events', account, zoneKey, text],
    queryFn: account && zone ? ({ signal }) => {
      const params = new URLSearchParams({
        countryCode: zone.countryCode, provinceId: zone.provinceId, localityId: zone.localityId, q: text,
      })
      if (zone.latitude != null && zone.longitude != null) {
        params.set('latitude', String(zone.latitude))
        params.set('longitude', String(zone.longitude))
      }
      return apiClient.get<EventSummary[]>(path + '?' + params, { signal, timeoutMs })
    } : skipToken,
    retry: false,
  })
  const result = useQuery({
    ...optionsFor(query),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === account && previousQuery?.queryKey[2] === zoneKey ? previous : undefined,
  })
  const data = result.data ?? (result.isError && zone && account
    ? client.getQueryCache().findAll({ queryKey: ['nearby-events', account, zoneKey] })
      .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)
      .find(candidate => candidate.state.data !== undefined)?.state.data as EventSummary[] | undefined
    : undefined)
  return {
    ...result,
    data,
    typing: query !== normalized,
    async refresh() {
      if (!account || !zone) return
      if (query === normalized) {
        await result.refetch({ cancelRefetch: false })
        return
      }
      setQuery(normalized)
      try { await client.fetchQuery(optionsFor(normalized)) } catch { /* The query exposes the error to the screen. */ }
    },
  }
}

export function isEventUnavailable(error: unknown) {
  return error instanceof ApiError && [400, 404].includes(error.status)
}

export function useDiscoveredEvent(id?: string) {
  const { user } = useAuth()
  const query = useQuery({
    queryKey: ['discovered-event', user?.userId, id],
    queryFn: user && id ? ({ signal }) =>
      apiClient.get<PlayerEventDetail>(path + '/' + encodeURIComponent(id), { signal, timeoutMs }) : skipToken,
    staleTime: 5000,
    retry: false,
  })
  const deadline = query.data?.status === 'INSCRIPTION_OPEN' && query.data.automaticRegistrationDeadline
  const [, setElapsed] = useState(0)
  useEffect(() => {
    if (!deadline) return
    let timer: ReturnType<typeof setTimeout>
    const schedule = () => {
      const remaining = Date.parse(deadline) - Date.now()
      if (remaining > 0) timer = setTimeout(schedule, Math.min(remaining, 2_147_483_647))
      else setElapsed(Date.now())
    }
    schedule()
    return () => clearTimeout(timer)
  }, [deadline])

  const denied = accessError(query.error) || isEventUnavailable(query.error)
  const data = denied ? undefined : query.data
  if (data && deadline && Date.now() >= Date.parse(deadline)) {
    const closed: PlayerEventDetail = {
      ...data,
      status: 'INSCRIPTION_CLOSED',
      categories: data.categories.map(category => ({ ...category, canEnroll: false })),
    }
    return { ...query, data: closed }
  }
  return { ...query, data }
}

export function canOpenEventEnrollment(event: PlayerEventDetail, category: PlayerEventCategory) {
  return event.status === 'INSCRIPTION_OPEN' && category.canEnroll
    && (!event.automaticRegistrationDeadline || Date.now() < Date.parse(event.automaticRegistrationDeadline))
}

const detailDateFormat = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
})
const feeFormat = new Intl.NumberFormat('es-AR', {
  style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 2,
})

export function eventDetailDisplay(event: PlayerEventDetail) {
  const start = new Date(event.startDate)
  const end = new Date(event.endDate)
  const sameMonth = start.getUTCFullYear() === end.getUTCFullYear() && start.getUTCMonth() === end.getUTCMonth()
  let dateLabel = detailDateFormat.format(end)
  if (event.startDate !== event.endDate) {
    dateLabel = sameMonth
      ? start.getUTCDate() + '–' + dateLabel
      : detailDateFormat.format(start) + ' – ' + dateLabel
  }
  return {
    ...eventDisplay(event),
    dateLabel,
    priceLabel: event.entryFee === null ? undefined : feeFormat.format(event.entryFee),
    rankingLabel: event.awardsRankingPoints === false ? 'No suma puntos · ranking anual' : 'Suma puntos · ranking anual',
  }
}

export function accessError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Volvé a iniciar sesión para consultar eventos.'
    if (error.status === 403) return 'Tu cuenta no tiene acceso a esta consulta.'
  }
  return null
}

const dateFormat = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export function eventDisplay(event: EventSummary) {
  const start = dateFormat.format(new Date(event.startDate))
  const end = dateFormat.format(new Date(event.endDate))
  return {
    id: event.id, title: event.title, club: event.club, status: event.status, flyerUrl: event.flyerUrl ?? null, flyerPositionY: event.flyerPositionY,
    dateLabel: start === end ? start : start + ' – ' + end,
    locationName: event.locations
      .map(({ locality, province }) => [...new Set([locality, province].filter(Boolean))].join(', '))
      .filter(Boolean).join(' · '),
  }
}
