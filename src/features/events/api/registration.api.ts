import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import { ApiError, apiClient } from '@/lib/api-client'
import type { EnrollablePlayer, Registration, RegistrationStatus } from '../types'

type Entry = {
  id: string
  status: RegistrationStatus
  waitlistPosition?: number | null
  player1Id: string
  player1Name: string
  player1City?: string | null
  player2Id: string
  player2Name: string
  player2City?: string | null
}

type Profile = {
  playerId: string
  firstName: string
  lastName: string
  city?: string | null
  location?: { localityName?: string }
}

const timeoutMs = 15000

function entryPath(eventId: string, divisionId: string) {
  return '/players/me/events/' + encodeURIComponent(eventId)
    + '/divisions/' + encodeURIComponent(divisionId) + '/entries'
}

const entriesKey = (account: string | undefined, eventId: string, divisionId?: string) =>
  divisionId ? ['player-division-entries', account, eventId, divisionId] : ['player-division-entries', account, eventId]

function toRegistration(entry: Entry, playerId?: string): Registration {
  return {
    id: entry.id,
    status: entry.status,
    waitlistPosition: entry.waitlistPosition,
    isOwn: playerId === entry.player1Id || playerId === entry.player2Id,
    players: [
      { id: entry.player1Id, name: entry.player1Name, location: entry.player1City ?? '' },
      { id: entry.player2Id, name: entry.player2Name, location: entry.player2City ?? '' },
    ],
  }
}

export function useDivisionEntries(eventId: string, divisionId: string, enabled: boolean) {
  const { user } = useAuth()
  const playerId = user?.accessContexts?.find(context => context.activity === 'PLAYER')?.playerId ?? user?.playerId
  return useQuery({
    queryKey: entriesKey(user?.userId, eventId, divisionId),
    queryFn: enabled && user && eventId && divisionId
      ? ({ signal }) => apiClient.get<Entry[]>(entryPath(eventId, divisionId), { signal, timeoutMs })
      : skipToken,
    select: entries => entries.filter(entry => entry.status !== 'CANCELLED').map(entry => toRegistration(entry, playerId ?? undefined)),
    retry: false,
  })
}

export function useEnrollmentPlayer(enabled: boolean) {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['enrollment-player', user?.userId],
    queryFn: enabled && user ? ({ signal }) => apiClient.get<Profile>('/players/me', { signal, timeoutMs }) : skipToken,
    select: (profile): EnrollablePlayer => ({
      id: profile.playerId,
      name: [profile.firstName, profile.lastName].filter(Boolean).join(' '),
      location: profile.location?.localityName ?? profile.city ?? '',
    }),
    retry: false,
  })
}

export function useEnrollmentWrite(eventId: string, divisionId: string) {
  const { user } = useAuth()
  const client = useQueryClient()
  const path = entryPath(eventId, divisionId)

  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: entriesKey(user?.userId, eventId) }),
      client.invalidateQueries({ queryKey: ['discovered-event', user?.userId, eventId] }),
    ])
  }

  return {
    refresh,
    async save(playerId: string, partnerId: string, entryId?: string) {
      const result = entryId
        ? await apiClient.patch<Entry>(path + '/' + encodeURIComponent(entryId) + '/partner', { player2Id: partnerId }, { timeoutMs })
        : await apiClient.post<Entry>(path, { player1Id: playerId, player2Id: partnerId }, { timeoutMs })
      await refresh()
      return toRegistration(result, playerId)
    },
    async cancel(entryId: string) {
      const result = await apiClient.delete<{ promotionResult?: string }>(path + '/' + encodeURIComponent(entryId), { timeoutMs })
      await refresh()
      return result
    },
  }
}

export function registrationAccessDenied(error: unknown) {
  return error instanceof ApiError && [400, 401, 403, 404].includes(error.status)
}

export function enrollmentError(error: unknown, action: 'create' | 'edit' | 'cancel') {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'GENDER_MISMATCH':
        return { title: 'La pareja no cumple la composición', detail: 'Elegí un compañero que cumpla la composición de la categoría.' }
      case 'CATEGORY_JUMP_EXCEEDED':
      case 'CATEGORY_BELOW_EFFECTIVE':
      case 'CATEGORY_SUM_MISMATCH':
      case 'CATEGORY_COMBINATION_MISMATCH':
      case 'PLAYER_CATEGORY_MISSING':
        return { title: 'No podés inscribirte en esta categoría', detail: error.message }
      case 'DIVISION_FULL_NO_SUBSTITUTES':
        return { title: 'Cupo completo', detail: 'Esta categoría no admite suplentes.' }
      case 'PLAN_ENTRY_LIMIT_EXCEEDED':
        return {
          title: 'No pudimos confirmar tu inscripción',
          detail: 'El torneo alcanzó el límite de parejas confirmadas de su plan. Contactá al organizador si necesitás ayuda.',
          planLimit: true,
        }
      case 'EVENT_REGISTRATION_DEADLINE_PASSED':
        return { title: 'Inscripción cerrada', detail: 'Ya terminó el plazo de inscripción de esta categoría.' }
    }
    if (error.status === 401) return { title: 'Sesión vencida', detail: 'Volvé a iniciar sesión.' }
    if (error.status === 403) return { title: 'Acción no permitida', detail: 'Tu cuenta no tiene permiso para realizar esta acción.' }
    if (error.status === 409) return {
      title: 'La inscripción no se pudo actualizar',
      detail: 'Verificá que la inscripción siga abierta y que la pareja esté disponible para este torneo.',
    }
    if (error.kind !== 'http') return {
      title: 'No pudimos verificar el resultado',
      detail: 'Revisá el listado antes de volver a intentar.',
    }
  }
  return {
    title: action === 'cancel' ? 'No pudimos cancelar la inscripción' : 'No pudimos guardar la inscripción',
    detail: 'Volvé a intentarlo en unos momentos.',
  }
}

export const promotionBlockedMessage = 'Tu inscripción se canceló. El límite del plan impidió promover una pareja de la lista de espera.'
