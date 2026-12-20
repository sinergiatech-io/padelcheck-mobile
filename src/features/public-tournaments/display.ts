import { eventDates, eventPrice, rankingAnnualLabel } from '@/features/club/events/event-model'
import type { CategoryTab } from '@/features/events/types'
import type { PublicTournament } from './api'

export const zoneKey = ['guest-event-zone'] as const
export const competitionTabs = ['partidos', 'inscripciones', 'clasificatoria', 'cuadros'] as const satisfies readonly CategoryTab[]
export type CompetitionTab = typeof competitionTabs[number]

export function venueName(venue: PublicTournament['venues'][number]) {
  return [...new Set([venue.name, venue.address, venue.locality, venue.province].filter(Boolean))].join(' · ')
}

export function tournamentCard(event: PublicTournament, fee?: number) {
  const venue = event.venues[0]
  return {
    id: event.id, title: event.title, club: event.club.name, status: event.status, flyerUrl: event.flyerUrl ?? null, flyerPositionY: event.flyerPositionY,
    locationName: venue ? [...new Set([venue.locality, venue.province].filter(Boolean))].join(', ') : '',
    dateLabel: eventDates(event.startDate, event.endDate),
    priceLabel: fee == null ? undefined : eventPrice(fee),
    rankingLabel: rankingAnnualLabel(event.awardsRankingPoints),
  }
}

const registrationDate = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Argentina/Buenos_Aires',
})

export function registrationWindowLabel(window: { opensAt: string; closesAt: string }) {
  return 'Inscripción del ' + registrationDate.format(new Date(window.opensAt)) + ' al ' + registrationDate.format(new Date(window.closesAt))
}

const profileOrder = ['IN_PROGRESS', 'INSCRIPTION_OPEN', 'PUBLISHED', 'INSCRIPTION_CLOSED', 'FINISHED'] as const

export function profileTournamentGroups(tournaments: PublicTournament[]) {
  return profileOrder.map(status => ({ status, rows: tournaments.filter(tournament => tournament.status === status) }))
    .filter(group => group.rows.length > 0)
}
