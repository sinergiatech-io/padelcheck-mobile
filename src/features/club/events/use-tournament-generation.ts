import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { clubEvents } from './event-api'
import type { ClubEventDetail } from './event-model'
import { detailKey, listKey } from './use-club-events'
import { divisionsKey } from './use-divisions'
import { generationError, initialChoice, pickMode, retryChoice, settleChoice, type SchedulingMode } from './tournament-generation'

export function useTournamentGeneration(clubId: string, event: ClubEventDetail, done: () => void) {
  const cache = useQueryClient()
  const pending = useRef(false)
  const [choice, setChoice] = useState(() => initialChoice(event))
  const mode = choice.mode
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const autoBlocked = mode === 'AUTO' && choice.check !== 'complete'
  const mounted = useRef(true)
  const checking = useRef(false)

  const refreshCalendar = useCallback(async () => {
    if (checking.current) return
    checking.current = true
    try {
      const saved = await clubEvents.refreshPlayCalendar(clubId, event.id)
      cache.setQueryData(detailKey(clubId, event.id), saved)
      if (mounted.current) setChoice(current => settleChoice(current, saved))
    } catch {
      if (mounted.current) setChoice(current => settleChoice(current, 'error'))
    } finally {
      checking.current = false
    }
  }, [cache, clubId, event.id])

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  // Runs once per open: the initial state is 'checking' only for an INCOMPLETE preset calendar.
  const initialCheck = useRef(choice.check === 'checking')
  useEffect(() => {
    if (!initialCheck.current) return
    initialCheck.current = false
    void refreshCalendar()
  }, [refreshCalendar])

  function retry() {
    setChoice(retryChoice)
    void refreshCalendar()
  }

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

  return {
    mode, check: choice.check, retry, busy, error, autoBlocked, generate,
    select: (value: SchedulingMode) => { setError(null); setChoice(current => pickMode(current, value)) },
  }
}

export const fixtureKey = (clubId: string, eventId: string, divisionId: string) =>
  ['club-division-fixture', clubId, eventId, divisionId] as const

export function useDivisionFixture(clubId: string, eventId: string, divisionId: string, enabled: boolean) {
  return useQuery({
    queryKey: fixtureKey(clubId, eventId, divisionId), retry: false, enabled,
    queryFn: ({ signal }) => clubEvents.fixture(clubId, eventId, divisionId, signal),
  })
}
