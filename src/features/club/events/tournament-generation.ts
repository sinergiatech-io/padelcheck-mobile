import { errorCode, savedTitle, type Division } from './division-model'

export type SchedulingMode = 'AUTO' | 'MANUAL'

export const schedulingOptions = [
  { mode: 'AUTO', title: 'Programación automática', hint: 'Asigna fecha, hora y cancha según el calendario del evento.' },
  { mode: 'MANUAL', title: 'Sin horarios (manual)', hint: 'Genera zonas y cuadro. El club asigna horarios después.' },
] as const

export const calendarRequired = 'Completá el calendario de juego para usar programación automática. También podés generar sin horarios.'
export const notEnoughPairs = 'No hay parejas suficientes para generar el torneo.'

export function generationError(error: unknown) {
  const code = errorCode(error)
  switch (code) {
    case 'GROUP_STAGE_INSUFFICIENT_CONFIRMED_PAIRS': return notEnoughPairs
    case 'SCHEDULING_CALENDAR_INCOMPLETE':
    case 'SCHEDULING_INVALID_PLAY_CALENDAR': return calendarRequired
    case 'SCHEDULING_INSUFFICIENT_CAPACITY':
      return 'Los partidos no entran en el calendario disponible. Podés volver a intentar sin horarios.'
    case 'SCHEDULING_NO_COURTS':
      return 'No hay canchas activas asignadas al evento. Podés volver a intentar sin horarios.'
    case 'TOURNAMENT_REGISTRATION_NOT_CLOSED':
      return 'El estado del evento cambió. Actualizá el evento para ver las acciones disponibles.'
    default: return 'No pudimos confirmar la generación. Revisá el estado del evento o volvé a intentar.'
  }
}

export function generationSummary(divisions: Division[]) {
  const total = divisions.reduce((sum, division) => sum + (division.confirmedPairCount ?? 0), 0)
  return {
    total: divisions.length + (divisions.length === 1 ? ' división' : ' divisiones') + ' · ' +
      total + (total === 1 ? ' pareja confirmada' : ' parejas confirmadas'),
    breakdown: divisions.map(division => savedTitle(division) + ' (' + (division.confirmedPairCount ?? 0) + ')').join(' · '),
    insufficient: divisions.some(division => division.confirmedPairCount != null && division.confirmedPairCount < 6),
  }
}

export function pairsLabel(division: Division, confirmed: boolean) {
  const count = division.confirmedPairCount
  if (count == null) return null
  if (count === 1) return confirmed ? '1 pareja confirmada' : '1 pareja'
  return count + (confirmed ? ' parejas confirmadas' : ' parejas')
}

type FixturePlayer = { firstName: string; lastName: string }
type FixturePair = { player1: FixturePlayer; player2: FixturePlayer }

export type FixtureMatch = {
  id: string
  stageType: 'GROUP_STAGE' | 'ELIMINATION'
  zoneNumber: number | null
  roundNumber: number | null
  matchNumber: number
  status: 'UNSCHEDULED' | 'SCHEDULED' | 'IN_PROGRESS' | 'FINISHED' | 'WALKOVER' | 'CANCELLED'
  scheduledStartAt: string | null
  court: { name: string } | null
  venue: { name: string } | null
  homePair: FixturePair | null
  awayPair: FixturePair | null
  result: { sets: { homeGames: number; awayGames: number }[] } | null
}

export const matchStatus: Record<FixtureMatch['status'], string> = {
  UNSCHEDULED: 'Sin programar', SCHEDULED: 'Programado', IN_PROGRESS: 'En curso',
  FINISHED: 'Finalizado', WALKOVER: 'Walkover', CANCELLED: 'Cancelado',
}

export function pairLabel(pair: FixturePair | null) {
  return pair ? [pair.player1, pair.player2].map(player => player.firstName + ' ' + player.lastName).join(' / ') : 'Pareja a confirmar'
}

export function matchSlot(start: string) {
  return new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date(start))
}
