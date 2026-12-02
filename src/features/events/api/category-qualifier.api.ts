import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { skipToken, useQuery } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import type { FixtureMatch, FixturePair, Standing } from '@/features/club/events/match-fixture'
import { apiClient, publicApiClient } from '@/lib/api-client'
import { matchAccessDenied } from './category-matches.api'

export type QualifierZone = {
  id: string
  zoneNumber: number
  standings: { pair: FixturePair; standing: Standing }[]
  matches: FixtureMatch[]
}

export const categoryQualifierKey = (eventId: string, categoryId: string) =>
  ['player-category-qualifier', eventId, categoryId] as const

export function useCategoryQualifier(eventId: string, categoryId: string, enabled: boolean, guest = false) {
  const { user } = useAuth()
  const [appState, setAppState] = useState(AppState.currentState)
  useEffect(() => {
    if (!enabled) return
    const subscription = AppState.addEventListener('change', setAppState)
    setAppState(AppState.currentState)
    return () => subscription.remove()
  }, [enabled])

  return useQuery({
    queryKey: [...categoryQualifierKey(eventId, categoryId), guest ? 'public' : user?.userId],
    queryFn: enabled && (guest || user) && eventId && categoryId
      ? ({ signal }) => (guest ? publicApiClient : apiClient).get<QualifierZone[]>(
        '/public/events/' + encodeURIComponent(eventId) + '/divisions/' + encodeURIComponent(categoryId) + '/qualifier',
        { signal, timeoutMs: 15000 },
      )
      : skipToken,
    retry: false,
    // Results may be recorded from a different device while this tab is open.
    refetchInterval: query => enabled && appState === 'active' && !matchAccessDenied(query.state.error) ? 30000 : false,
  })
}
