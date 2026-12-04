import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { categoryQualifierKey } from '@/features/events/api/category-qualifier.api'
import { clubEvents } from './event-api'
import type { ClubEventDetail } from './event-model'
import { fixtureReadDenied, matchError, pairSwapError, zonesFor, type MatchOperation, type MatchWrite, type PairSwap } from './match-fixture'
import { detailKey, listKey } from './use-club-events'
import { divisionsKey, useDivisions } from './use-divisions'
import { useDivisionFixture, fixtureKey } from './use-tournament-generation'

export function useClubFixture(clubId: string, event: ClubEventDetail, divisionId: string, enabled: boolean) {
  const cache = useQueryClient()
  const divisions = useDivisions(clubId, event.id)
  const fixture = useDivisionFixture(clubId, event.id, divisionId, enabled)
  const denied = (enabled && fixtureReadDenied(fixture.error)) || fixtureReadDenied(divisions.error)
  const matches = !enabled || denied ? [] : fixture.data ?? []
  const zones = zonesFor(matches)
  const zoneIds = zones.map(zone => zone.id)
  const standingsKey = ['club-zone-standings', clubId, event.id, divisionId]
  const standingsQueryKey = [...standingsKey, zoneIds]
  const standings = useQuery({
    queryKey: standingsQueryKey,
    enabled: !denied && zoneIds.length > 0,
    retry: false,
    queryFn: async ({ signal }) => Object.fromEntries(await Promise.all(zoneIds.map(async zoneId =>
      [zoneId, await clubEvents.standings(clubId, event.id, divisionId, zoneId, signal)] as const))),
  })

  const [operation, setOperation] = useState<MatchOperation | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const saving = useRef(false)

  async function refresh() {
    if (saving.current || operation) return
    await Promise.all([
      ...(enabled ? [fixture.refetch({ cancelRefetch: false })] : []),
      divisions.refetch({ cancelRefetch: false }),
      ...(zoneIds.length ? [standings.refetch({ cancelRefetch: false })] : []),
    ])
  }

  function show(next: MatchOperation | null) {
    if (saving.current) return
    setError(null)
    setOperation(next)
  }

  async function save(write: MatchWrite) {
    if (saving.current || !operation || denied || operation.kind !== write.kind) return
    saving.current = true
    setBusy(true)
    setError(null)
    const key = fixtureKey(clubId, event.id, divisionId)
    const qualifierKey = categoryQualifierKey(event.id, divisionId)
    try {
      const saved = await clubEvents.saveMatch(clubId, event.id, divisionId, operation.match.id, !!operation.match.result, write)
      await Promise.all([
        cache.cancelQueries({ queryKey: key }),
        cache.cancelQueries({ queryKey: standingsKey }),
        cache.cancelQueries({ queryKey: qualifierKey }),
        cache.cancelQueries({ queryKey: divisionsKey(clubId, event.id) }),
      ])
      cache.setQueryData<typeof matches>(key, current => current?.map(match => match.id === saved.id ? saved : match))
      // Recalculation may change other match participants and standings in the same write.
      await Promise.all([
        cache.invalidateQueries({ queryKey: key }),
        cache.invalidateQueries({ queryKey: standingsKey }),
        cache.invalidateQueries({ queryKey: qualifierKey }),
        cache.invalidateQueries({ queryKey: divisionsKey(clubId, event.id) }),
        ...(write.kind === 'schedule' ? [] : [
          cache.invalidateQueries({ queryKey: detailKey(clubId, event.id) }),
          cache.invalidateQueries({ queryKey: listKey(clubId) }),
        ]),
      ])
      setOperation(null)
    } catch (failure) {
      setError(fixtureReadDenied(failure) ? 'No tenés permiso para modificar este partido.' : matchError(failure))
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  async function swapPairs(selection: PairSwap): Promise<string | null> {
    if (saving.current || denied) return 'El fixture no está disponible para editar.'
    saving.current = true
    setBusy(true)
    const key = fixtureKey(clubId, event.id, divisionId)
    const qualifierKey = categoryQualifierKey(event.id, divisionId)
    try {
      const updated = await clubEvents.swapPairs(clubId, event.id, divisionId, selection)
      await Promise.all([
        cache.cancelQueries({ queryKey: key }),
        cache.cancelQueries({ queryKey: standingsKey }),
      ])
      const updatedMatches = new Map(updated.flatMap(zone => zone.matches.map(match => [match.id, match] as const)))
      cache.setQueryData<typeof matches>(key, current => current?.map(match => updatedMatches.get(match.id) ?? match))
      cache.setQueryData<typeof standings.data>(standingsQueryKey, current => ({
        ...current,
        ...Object.fromEntries(updated.map(zone => [zone.id, zone.standings])),
      }))
      return null
    } catch (failure) {
      return pairSwapError(failure)
    } finally {
      void cache.invalidateQueries({ queryKey: key })
      void cache.invalidateQueries({ queryKey: standingsKey })
      void cache.invalidateQueries({ queryKey: qualifierKey })
      saving.current = false
      setBusy(false)
    }
  }

  return { divisions, fixture, denied, matches, zones, standings, refresh, operation, show, busy, error, save, swapPairs }
}
