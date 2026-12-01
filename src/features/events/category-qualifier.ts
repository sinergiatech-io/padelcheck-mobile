import { pairNames, scheduleLabel, type FixtureMatch } from '@/features/club/events/match-fixture'
import { categoryMatchStatus } from './category-matches'

export function qualifierMatch(match: FixtureMatch) {
  const winner = match.result?.winnerPairId
  return {
    home: pairNames(match.homePair),
    away: pairNames(match.awayPair),
    homeWon: winner != null && match.homePair?.id === winner,
    awayWon: winner != null && match.awayPair?.id === winner,
    score: match.result?.sets.map(set =>
      [set.homeGames ?? set.homeTiebreak, set.awayGames ?? set.awayTiebreak].join('-'),
    ).join(' '),
    status: categoryMatchStatus[match.status].label,
    schedule: match.scheduledStartAt ? scheduleLabel(match.scheduledStartAt) : null,
    location: [match.venue?.name, match.court?.name].filter(Boolean).join(' - '),
  }
}
