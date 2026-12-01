import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { clubEvents } from './event-api'
import type { ClubEventDetail } from './event-model'
import {
  correctionExpired, initialScores, invalidScore, resultScores, scheduleFields, scheduleInstant, windowClosed,
  type MatchOperation, type MatchWrite, type ScoreDraft, type ThirdSetMode,
} from './match-fixture'

export function useMatchEditor({
  clubId, event, operation, mode, busy, error, save,
}: {
  clubId: string; event: ClubEventDetail; operation: MatchOperation; mode: ThirdSetMode
  busy: boolean; error: string | null; save: (write: MatchWrite) => Promise<void>
}) {
  const { kind, match } = operation
  const walkover = kind === 'walkover' || (kind === 'view' && match.result?.type === 'WALKOVER')
  const [selected, select] = useState(() => {
    const winner = match.result?.winnerPairId
    if (!walkover || !winner) return winner ?? ''
    return (match.homePair?.id === winner ? match.awayPair?.id : match.homePair?.id) ?? ''
  })
  const [scores, setScores] = useState(() => initialScores(match, mode))
  const [when, setWhen] = useState(() => scheduleFields(match.scheduledStartAt))
  const [venueId, changeVenue] = useState(match.venue?.id ?? '')
  const [courtId, setCourt] = useState(match.court?.id ?? '')
  const [invalid, setInvalid] = useState<string | null>(null)
  const closed = !!match.result && (correctionExpired(match) || error === windowClosed)
  const readOnly = kind === 'view' || closed
  const infrastructure = useQuery({
    queryKey: ['club-event-infrastructure', clubId], enabled: kind === 'schedule', retry: false,
    queryFn: ({ signal }) => clubEvents.infrastructure(clubId, signal),
  })
  const venues = (infrastructure.data ?? []).filter(venue => event.venues.some(item => item.id === venue.id))
    .map(venue => ({ ...venue, courts: venue.courts.filter(court => event.courtIds.includes(court.id)) }))
    .filter(venue => venue.courts.length > 0)
  const courts = venues.find(venue => venue.id === venueId)?.courts ?? []
  const pairs = [match.homePair, match.awayPair].filter(pair => pair !== null)

  function editScore(index: number, field: keyof ScoreDraft, value: string) {
    setScores(current => current.map((set, position) => index === position ? { ...set, [field]: value } : set))
  }

  function submit() {
    if (readOnly || busy) return
    setInvalid(null)
    if (kind === 'schedule') {
      const scheduledStartAt = scheduleInstant(when.date, when.time)
      if (!scheduledStartAt || !courts.some(court => court.id === courtId)) {
        setInvalid('Ingresá una fecha y hora válidas y elegí la sede y la cancha del partido.')
        return
      }
      void save({ kind, body: { scheduledStartAt, venueId, courtId } })
      return
    }
    if (!pairs.some(pair => pair.id === selected)) {
      setInvalid(walkover ? 'Elegí qué pareja no se presentó.' : 'Elegí la pareja ganadora.')
      return
    }
    if (kind === 'walkover') {
      const winner = pairs.find(pair => pair.id !== selected)
      if (winner) void save({ kind, body: { winnerPairId: winner.id } })
    }
    if (kind === 'result') {
      const sets = resultScores(scores, mode)
      if (sets) void save({ kind, body: { winnerPairId: selected, sets } })
      else setInvalid(invalidScore)
    }
  }

  return {
    readOnly, closed, walkover, pairs, selected, select, scores, editScore, when, setWhen, venueId,
    setVenue: (id: string) => { changeVenue(id); setCourt('') }, courtId, setCourt, venues, courts, infrastructure,
    submit, message: closed ? windowClosed : invalid ?? error,
  }
}
