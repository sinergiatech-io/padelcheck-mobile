import type { Division } from './division-model'
import type { EventStatus } from './event-model'

export const hubActions = {
  open: ['Abrir inscripción', 'Las parejas podrán inscribirse'],
  publish: ['Publicar', 'Se ve en la página pública, sin inscripción'],
  edit: ['Editar evento', 'Nombre, sede, fechas y precio'],
  unpublish: ['Volver a borrador', 'Deja de verse en la página pública'],
  close: ['Cerrar inscripción', 'Nadie más podrá inscribirse'],
  window: ['Editar ventana de inscripción', 'Ajustá las fechas de inscripción'],
  generate: ['Generar zonas y cruces', 'Arma las zonas y los cruces de cada categoría'],
  manage: ['Gestionar parejas', 'Revisá las parejas inscriptas'],
  history: ['Ver histórico', 'Resultados y parejas de cada categoría'],
  copy: ['Copiar enlace', 'Para compartir el evento'],
  public: ['Ver página pública', 'Cómo la ven los jugadores'],
  cancel: ['Cancelar evento', 'Pide confirmación · se conserva el historial'],
} as const

export type HubAction = keyof typeof hubActions

export const actionsByStatus: Record<EventStatus, readonly HubAction[]> = {
  DRAFT: ['open', 'publish', 'edit', 'window', 'cancel'],
  PUBLISHED: ['open', 'edit', 'window', 'unpublish', 'copy', 'public'],
  INSCRIPTION_OPEN: ['close', 'window', 'copy', 'public', 'cancel'],
  INSCRIPTION_CLOSED: ['generate', 'manage', 'copy', 'public'],
  IN_PROGRESS: ['copy', 'public'],
  FINISHED: ['history', 'copy', 'public'],
  CANCELLED: [],
}

export function actionBlock(action: HubAction, categoryCount: number | undefined, inactive: boolean) {
  if (action === 'copy' || action === 'public' || action === 'history' || action === 'manage') return
  if (inactive) return 'El club está inactivo.'
  if (action === 'open' || action === 'publish' || action === 'generate') {
    if (categoryCount === undefined) return 'Necesitamos cargar las categorías.'
    if (categoryCount === 0) return 'Requiere al menos una categoría'
  }
}

export const categoryHint: Record<EventStatus, string> = {
  DRAFT: 'Configurá las categorías antes de abrir la inscripción.',
  PUBLISHED: 'El evento ya se ve en la página pública; la inscripción todavía no está abierta.',
  INSCRIPTION_OPEN: 'Entrá a una categoría para gestionar sus inscripciones.',
  INSCRIPTION_CLOSED: 'Inscripción cerrada. Revisá las parejas de cada categoría antes de generar zonas y cruces.',
  IN_PROGRESS: 'Entrá a una categoría para ver su fixture.',
  FINISHED: 'Entrá a una categoría para consultar su historial en las pestañas.',
  CANCELLED: 'Las categorías quedan solo para consulta.',
}

export function categoryOccupancy(division: Division, status: EventStatus) {
  const count = division.confirmedPairCount
  if (count == null) return 'Cupo: ' + division.maxPairs + ' parejas'
  const waiting = division.waitlistPairCount ?? 0
  const suffix = status !== 'INSCRIPTION_OPEN' ? '' : waiting > 0 ? ' · ' + waiting + ' en lista de espera'
    : count >= division.maxPairs ? ' · Cupo completo' : ''
  return count + '/' + division.maxPairs + ' parejas' + suffix
}

export function categoryFixtureHint(status: EventStatus, unscheduled: number) {
  if (status === 'FINISHED') return ' · Ver resultados'
  if (unscheduled === 1) return ' · 1 partido sin horario'
  if (unscheduled > 1) return ' · ' + unscheduled + ' partidos sin horario'
  return ' · Ver fixture'
}
