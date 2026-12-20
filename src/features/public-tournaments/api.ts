import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { ApiError, publicApiClient } from '@/lib/api-client'
import type { ResolvedLocation } from '@/features/auth/registration-location'
import type { EventStatus } from '@/features/club/events/event-model'

type PublicStatus = Exclude<EventStatus, 'DRAFT' | 'CANCELLED'>
type Club = { id: string; name: string; status: string }
type Venue = { id: string; name: string; address: string | null; locality: string | null; province: string | null }
type PlayerName = { firstName: string; lastName: string }
export type PublicPair = { id: string; player1: PlayerName; player2: PlayerName }
export type PublicTournament = {
  id: string
  title: string
  status: PublicStatus
  club: Club
  startDate: string
  endDate: string
  venues: Venue[]
  flyerUrl?: string | null
  flyerPositionY?: number | null
  awardsRankingPoints?: boolean
}
export type PublicDivision = { id: string; name: string; registrationOpen: boolean; pairs?: PublicPair[] }
type Detail = PublicTournament & {
  playCalendarStatus: 'COMPLETE' | 'INCOMPLETE'
  entryFee?: number
  registrationWindow?: { opensAt: string; closesAt: string }
  registrationOpen: boolean
  divisions: PublicDivision[]
}
type TournamentView = Detail | { title: string; status: 'CANCELLED' }

const options = (signal?: AbortSignal) => ({ signal, timeoutMs: 15_000 })
const root = '/public/events'
const pageSize = 30
const tournamentEndpoint = (id: string) => root + '/' + encodeURIComponent(id)
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
export const tournamentPath = (id: string) => '/tournaments/' + encodeURIComponent(id)
export const clubPublicPath = (id: string) => '/clubs/' + encodeURIComponent(id) + '/public'
export const tournamentUrl = (id: string) => 'https://padelcheck-fe.pages.dev' + tournamentPath(id)
export const publicTournamentKey = ['public-tournaments'] as const

export function unavailable(error: unknown) {
  return error instanceof ApiError && error.status === 404
}

export function usePublicDiscovery(zone: ResolvedLocation | undefined, search: string) {
  const query = search.trim()
  const countryCode = zone?.countryCode
  const provinceId = zone?.provinceId
  const localityId = zone?.localityId
  const nearby = useQuery({
    queryKey: [...publicTournamentKey, 'zone', countryCode, provinceId, localityId],
    enabled: !query && Boolean(countryCode && provinceId && localityId),
    queryFn: ({ signal }) => publicApiClient.get<PublicTournament[]>(root + '?' + new URLSearchParams({
      countryCode: countryCode!, provinceId: provinceId!, localityId: localityId!,
    }), options(signal)),
  })
  const global = useInfiniteQuery({
    queryKey: [...publicTournamentKey, 'search', query],
    enabled: Boolean(query),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => publicApiClient.get<PublicTournament[]>(root + '/search?' +
      new URLSearchParams({ q: query, page: String(pageParam), size: String(pageSize) }), options(signal)),
    getNextPageParam: (last, pages) => last.length === pageSize ? pages.length : undefined,
  })
  const active = query ? global : nearby
  const rows = query ? global.data?.pages.flat() : nearby.data
  return { active, rows, global, searching: Boolean(query) }
}

export function usePublicTournament(id: string) {
  const valid = uuid.test(id)
  const query = useQuery({
    queryKey: [...publicTournamentKey, 'detail', id],
    enabled: valid,
    retry: (attempt, error) => !unavailable(error) && attempt < 1,
    queryFn: ({ signal }) => publicApiClient.get<TournamentView>(tournamentEndpoint(id), options(signal)),
  })
  return { query, missing: !valid || unavailable(query.error) }
}

export function playerName(player: PlayerName) {
  return [player.firstName, player.lastName].filter(Boolean).join(' ')
}
