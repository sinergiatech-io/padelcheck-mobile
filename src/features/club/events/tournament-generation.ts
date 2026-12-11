import { errorCode, savedTitle, type Division } from './division-model'
import type { ClubEventDetail } from './event-model'

export type SchedulingMode = 'AUTO' | 'MANUAL'

export const schedulingOptions = [
  { mode: 'AUTO', title: 'Programación automática', hint: 'Asigna fecha, hora y cancha según el calendario del evento.' },
  { mode: 'MANUAL', title: 'Sin horarios (manual)', hint: 'Genera zonas y cruces. El club asigna horarios después.' },
] as const

export const calendarRequired = 'La programación automática requiere un calendario completo. Elegí «Sin horarios (manual)» para generar el torneo.'
export const notEnoughPairs = 'No hay parejas suficientes para generar el torneo.'
export const minimumConfirmedPairs = 6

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
    total: divisions.length + (divisions.length === 1 ? ' categoría' : ' categorías') + ' · ' +
      total + (total === 1 ? ' pareja confirmada' : ' parejas confirmadas'),
    breakdown: divisions.map(division => savedTitle(division) + ' (' + (division.confirmedPairCount ?? 0) + ')').join(' · '),
    insufficient: divisions.some(division => division.confirmedPairCount != null && division.confirmedPairCount < minimumConfirmedPairs),
  }
}

export function pairsLabel(division: Division, confirmed: boolean) {
  const count = division.confirmedPairCount
  if (count == null) return null
  if (count === 1) return confirmed ? '1 pareja confirmada' : '1 pareja'
  return count + (confirmed ? ' parejas confirmadas' : ' parejas')
}

/**
 * Calendar check shown in «Programación automática» when the modal opens. An INCOMPLETE calendar derived from
 * the club hours is refreshed first (the club may have completed its hours after creating the event).
 */
export type CalendarCheck = 'complete' | 'checking' | 'incomplete' | 'error'
export type GenerationChoice = { check: CalendarCheck; mode: SchedulingMode | null; picked: boolean }
type CalendarEvent = Pick<ClubEventDetail, 'playCalendarStatus' | 'playCalendarPreset'>

export const calendarChecking = 'Verificando calendario del club…'
export const calendarStillIncomplete = 'El calendario sigue incompleto: hay días del evento sin horario configurado en el club.'
export const customCalendarIncomplete = 'El calendario personalizado todavía no tiene días y horarios cargados.'
export const calendarCheckFailed = 'No pudimos verificar el calendario.'

/** Only an INCOMPLETE calendar inherited from a preset can be completed from the current club hours. */
export function needsCalendarRefresh(event: CalendarEvent) {
  return event.playCalendarStatus === 'INCOMPLETE' && event.playCalendarPreset != null && event.playCalendarPreset !== 'CUSTOM'
}

export function initialChoice(event: CalendarEvent): GenerationChoice {
  if (event.playCalendarStatus === 'COMPLETE') return { check: 'complete', mode: 'AUTO', picked: false }
  if (needsCalendarRefresh(event)) return { check: 'checking', mode: null, picked: false }
  return { check: 'incomplete', mode: 'MANUAL', picked: false }
}

/** The user's own pick always wins; otherwise automatic when complete, manual so «Generar» stays usable. */
export function settleChoice(choice: GenerationChoice, outcome: CalendarEvent | 'error'): GenerationChoice {
  const check: CalendarCheck = outcome === 'error' ? 'error'
    : outcome.playCalendarStatus === 'COMPLETE' ? 'complete' : 'incomplete'
  if (check === 'complete') return { check, mode: choice.picked ? choice.mode : 'AUTO', picked: choice.picked }
  return { check, mode: 'MANUAL', picked: choice.picked && choice.mode === 'MANUAL' }
}

export function retryChoice(choice: GenerationChoice): GenerationChoice {
  return { ...choice, check: 'checking', mode: choice.mode === 'AUTO' ? 'MANUAL' : choice.mode }
}

export function pickMode(choice: GenerationChoice, mode: SchedulingMode): GenerationChoice {
  if (mode === 'AUTO' && choice.check !== 'complete') return choice
  return { ...choice, mode, picked: true }
}

export function incompleteNote(event: CalendarEvent) {
  return event.playCalendarPreset === 'CUSTOM' ? customCalendarIncomplete : calendarStillIncomplete
}
