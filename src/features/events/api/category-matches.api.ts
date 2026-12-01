import { skipToken, useQuery } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import type { FixtureMatch } from '@/features/club/events/match-fixture'
import { ApiError, apiClient } from '@/lib/api-client'
import type { EventStatus } from '../types'

export function hasPublishedMatches(status: EventStatus) {
  return status === 'IN_PROGRESS' || status === 'FINISHED'
}

export function matchAccessDenied(error: unknown) {
  return error instanceof ApiError && [401, 403, 404].includes(error.status)
}

export function useCategoryMatches(eventId: string, categoryId: string, enabled: boolean) {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['player-category-matches', user?.userId, eventId, categoryId],
    queryFn: enabled && user && eventId && categoryId
      ? ({ signal }) => apiClient.get<FixtureMatch[]>(
        '/public/events/' + encodeURIComponent(eventId) + '/divisions/' + encodeURIComponent(categoryId) + '/matches',
        { signal, timeoutMs: 15000 },
      )
      : skipToken,
    retry: false,
  })
}
