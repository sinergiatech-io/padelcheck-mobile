export type EventStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'INSCRIPTION_OPEN'
  | 'INSCRIPTION_CLOSED'
  | 'IN_PROGRESS'
  | 'FINISHED'
  | 'CANCELLED'

export type RegistrationStatus = 'CONFIRMED' | 'WAITLIST' | 'CANCELLED'

export type CategoryTab = 'partidos' | 'inscripciones' | 'clasificatoria' | 'cuadros'

export type Location = {
  id: string
  name: string
}

export type RegistrationPlayer = {
  id?: string
  name: string
  location: string
}

export type EnrollablePlayer = {
  id: string
  name: string
  location: string
  /** «Cab 6ta» / «Dam 6ta» from the player search; empty when unknown. */
  category?: string
}

export type Registration = {
  id: string
  players: [RegistrationPlayer, RegistrationPlayer]
  status: RegistrationStatus
  waitlistPosition?: number | null
  /** Muestra acciones Editar / Eliminar (inscripción del usuario). */
  isOwn?: boolean
}

export type QualifierStandingRow = {
  id: string
  player1: string
  player2: string
  pj: number
  pg: number
  pp: number
  sg: number
  sp: number
  gg: number
  gp: number
}

export type QualifierMatch = {
  id: string
  teamA: [string, string]
  teamB: [string, string]
  score: string
  winnerSide: 'A' | 'B'
  dateLabel: string
  timeLabel: string
  venueLabel: string
}

export type QualifierZone = {
  id: string
  name: string
  standings: QualifierStandingRow[]
  matches: QualifierMatch[]
}

/** @deprecated Use QualifierStandingRow inside QualifierZone */
export type QualifierRow = {
  pair: string
  points: number
  played: number
}

export type BracketTeamRow = {
  player1: string
  player2: string
  sets: [number, number, number]
}

export type BracketKnockoutMatch = {
  id: string
  teamA: BracketTeamRow
  teamB: BracketTeamRow
  winnerSide: 'A' | 'B'
  dateLabel: string
  timeLabel: string
  venueLabel: string
}

export type BracketConnectorVariant = 'double' | 'semi'

export type BracketMatchPair = {
  id: string
  matches: BracketKnockoutMatch[]
  connector?: BracketConnectorVariant
}

export type BracketRound = {
  id: string
  name: string
  /** Fondo crema (#FAFAEB) en cuartos/final; blanco en semifinal. */
  variant: 'primary' | 'neutral'
  pairs: BracketMatchPair[]
}

export type CategoryMatch = {
  id: string
  court: string
  scheduledLabel: string
  teamA: string
  teamB: string
  score?: string
}

export type EventCategory = {
  id: string
  name: string
  playerCount: number
  canEnroll: boolean
  registrations: Registration[]
  qualifierZones: QualifierZone[]
  bracketRounds: BracketRound[]
  matches: CategoryMatch[]
}

export type Event = {
  id: string
  flyerUrl?: string | null
  flyerPositionY?: number | null
  title: string
  club: string
  locationId: string
  locationName: string
  status: EventStatus
  dateLabel: string
  priceLabel: string
  categories: EventCategory[]
}

export type PlayerEventCategory = Pick<EventCategory, 'id' | 'name' | 'playerCount' | 'canEnroll'> & {
  displayName?: string
  confirmedPairCount?: number
  maxPairs?: number
  substitutesAllowed?: boolean
  registrationOpen?: boolean
  canManageRegistration?: boolean
}

export type PlayerEventDetail = {
  id: string
  title: string
  club: string
  status: EventStatus
  startDate: string
  endDate: string
  locations: { locality: string | null; province: string | null }[]
  entryFee: number | null
  automaticRegistrationDeadline: string | null
  categoryCount: number
  categories: PlayerEventCategory[]
  flyerUrl?: string | null
  flyerPositionY?: number | null
  awardsRankingPoints?: boolean
}
