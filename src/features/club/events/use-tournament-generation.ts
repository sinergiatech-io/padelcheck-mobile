import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { clubEvents } from './event-api'
import type { ClubEventDetail } from './event-model'
import { detailKey, listKey } from './use-club-events'
import { divisionsKey } from './use-divisions'
import { generationError, type SchedulingMode } from './tournament-generation'

export function useTournamentGeneration(clubId: string, event: ClubEventDetail, done: () => void) {
  const cache = useQueryClient()
  const pending = useRef(false)
  const [mode, select] = useState<SchedulingMode | null>(
    event.playCalendarStatus === 'COMPLETE' ? 'AUTO' : null,
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const autoBlocked = mode === 'AUTO' && event.playCalendarStatus !== 'COMPLETE'

  async function generate() {
    if (pending.current || mode === null || autoBlocked) return
    pending.current = true
    setBusy(true)
    setError(null)
    try {
      const saved = await clubEvents.generate(clubId, event.id, mode)
      await cache.cancelQueries({ queryKey: detailKey(clubId, event.id) })
      cache.setQueryData(detailKey(clubId, event.id), saved)
      void cache.invalidateQueries({ queryKey: listKey(clubId) })
      void cache.invalidateQueries({ queryKey: divisionsKey(clubId, event.id) })
      done()
    } catch (failure) {
      setError(generationError(failure))
      void cache.invalidateQueries({ queryKey: detailKey(clubId, event.id) })
      void cache.invalidateQueries({ queryKey: divisionsKey(clubId, event.id) })
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return { mode, select: (value: SchedulingMode) => { setError(null); select(value) }, busy, error, autoBlocked, generate }
}

export const fixtureKey = (clubId: string, eventId: string, divisionId: string) =>
  ['club-division-fixture', clubId, eventId, divisionId] as const

export function useDivisionFixture(clubId: string, eventId: string, divisionId: string, enabled: boolean) {
  return useQuery({
    queryKey: fixtureKey(clubId, eventId, divisionId), retry: false, enabled,
    queryFn: ({ signal }) => clubEvents.fixture(clubId, eventId, divisionId, signal),
  })
}
