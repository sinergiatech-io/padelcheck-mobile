import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { skipToken, useQuery } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import type { FixtureMatch } from '@/features/club/events/match-fixture'
import { ApiError, apiClient, publicApiClient } from '@/lib/api-client'
import type { EventStatus } from '../types'

export function hasPublishedMatches(status: EventStatus) {
  return status === 'IN_PROGRESS' || status === 'FINISHED'
}

export function matchAccessDenied(error: unknown) {
  return error instanceof ApiError && [401, 403, 404].includes(error.status)
}

export function useCategoryMatches(eventId: string, categoryId: string, enabled: boolean, stageType?: FixtureMatch['stageType'], guest = false) {
  const { user } = useAuth()
  const live = enabled && stageType === 'ELIMINATION'
  const [appState, setAppState] = useState(AppState.currentState)
  useEffect(() => {
    if (!live) return
    const subscription = AppState.addEventListener('change', setAppState)
    setAppState(AppState.currentState)
    return () => subscription.remove()
  }, [live])
  return useQuery({
    queryKey: ['player-category-matches', guest ? 'public' : user?.userId, eventId, categoryId, ...(stageType ? [stageType] : [])],
    queryFn: enabled && (guest || user) && eventId && categoryId
      ? ({ signal }) => (guest ? publicApiClient : apiClient).get<FixtureMatch[]>(
        '/public/events/' + encodeURIComponent(eventId) + '/divisions/' + encodeURIComponent(categoryId) + '/matches'
          + (stageType ? '?stageType=' + stageType : ''),
        { signal, timeoutMs: 15000 },
      )
      : skipToken,
    retry: false,
    // The club can record or correct a result while the player has the bracket open.
    refetchInterval: query => live && appState === 'active' && !matchAccessDenied(query.state.error) ? 30000 : false,
  })
}
