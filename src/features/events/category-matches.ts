import { pairLabel, roundsFor, scheduleLabel, type FixtureMatch } from '@/features/club/events/match-fixture'

export const categoryMatchStatus = {
  UNSCHEDULED: { label: 'Sin programar', color: '#eef0c1' },
  SCHEDULED: { label: 'Programado', color: '#baedcd' },
  IN_PROGRESS: { label: 'En curso', color: '#629bf8' },
  FINISHED: { label: 'Finalizado', color: '#dfdfdf' },
  WALKOVER: { label: 'Walkover', color: '#f5d9a6' },
  CANCELLED: { label: 'Cancelado', color: '#dfdfdf' },
  SUSPENDED: { label: 'Suspendido', color: '#eef0c1' },
} satisfies Record<FixtureMatch['status'], { label: string; color: string }>

export function categoryMatchCards(matches: FixtureMatch[]) {
  const rounds = new Map(roundsFor(matches).map(round => [round.number, round.name]))
  return matches.map(match => {
    const groupStage = match.stageType === 'GROUP_STAGE'
    const round = match.roundNumber == null ? undefined : rounds.get(match.roundNumber)
    const zone = match.zoneNumber
    const sets = [0, 1, 2].map(index => {
      const set = match.result?.sets[index]
      return {
        home: set?.homeGames ?? set?.homeTiebreak,
        away: set?.awayGames ?? set?.awayTiebreak,
      }
    })
    return {
      id: match.id,
      phase: groupStage ? 'Fase de grupos' : 'Eliminatorias',
      stage: groupStage && zone != null ? 'Zona ' + (zone <= 26 ? String.fromCharCode(64 + zone) : zone) : round,
      phaseColor: groupStage ? '#eef0c1' : round === 'Final' ? '#c9cf38' : '#dbdf7a',
      schedule: match.scheduledStartAt ? scheduleLabel(match.scheduledStartAt) : null,
      location: [match.venue?.name, match.court?.name].filter(Boolean).join(' - '),
      status: categoryMatchStatus[match.status],
      rows: [
        { side: 'home', pair: match.homePair },
        { side: 'away', pair: match.awayPair },
      ].map(({ side, pair }) => ({
        side,
        label: pairLabel(pair),
        winner: !!pair && match.result?.winnerPairId === pair.id,
        cells: sets.map(({ home, away }) => {
          const [value, opponent] = side === 'home' ? [home, away] : [away, home]
          return { value, won: value != null && opponent != null && value > opponent }
        }),
      })),
    }
  })
}
