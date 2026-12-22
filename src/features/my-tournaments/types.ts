import type { EventStatus } from '@/features/events/types'

export type MyTournamentTab = 'activos' | 'historial'

export type MyTournamentResult = 'campeon' | 'final' | 'semifinal' | 'cuartos'

/** Torneo en el que participa el jugador logueado. */
export type MyTournament = {
  id: string
  playerId?: string
  registrationStatus?: 'CONFIRMED' | 'WAITLIST'
  eventId: string
  categoryId: string
  title: string
  club: string
  locationName: string
  dateLabel: string
  status: EventStatus
  categoryName: string
  partnerName: string
  /** Solo en historial. */
  result?: MyTournamentResult
  nextMatch?: { startsAt: string; venue: string; court: string } | null
}
