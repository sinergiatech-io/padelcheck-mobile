import type { PlayerEventCategory, PlayerEventDetail, Registration } from './types'

export function confirmedPairs(category: PlayerEventCategory) {
  return category.confirmedPairCount ?? Math.floor(category.playerCount / 2)
}

export function registrationWindow(event: PlayerEventDetail, category: PlayerEventCategory) {
  return event.status === 'INSCRIPTION_OPEN' && category.registrationOpen !== false
}

export function divisionState(event: PlayerEventDetail, category: PlayerEventCategory, registrations?: Registration[]) {
  const confirmedCount = registrations?.filter(entry => entry.status === 'CONFIRMED').length ?? confirmedPairs(category)
  if (!registrationWindow(event, category)) return { kind: 'closed' } as const
  if (category.maxPairs != null && confirmedCount >= category.maxPairs) {
    return {
      kind: category.substitutesAllowed ? 'waitlist' : 'full',
      summary: confirmedCount + '/' + category.maxPairs + ' parejas confirmadas',
    } as const
  }
  return { kind: 'available' } as const
}
