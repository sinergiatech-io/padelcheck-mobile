import type { EventStatus } from './types'

/**
 * Única fuente de texto y color de los chips de estado de eventos/torneos (club, jugador y público; listados y detalles).
 * Paleta del detalle (diseño KAN-58), con Borrador y Cancelado como en el hub del club. Texto oscuro en todos los chips.
 * Mismo mapeo que padelcheck-fe (src/features/app/events/event-status-chip.ts).
 */
export const eventStatusChips: Record<EventStatus, { label: string; backgroundColor: string; className: string }> = {
  DRAFT: { label: 'Borrador', backgroundColor: '#adadad', className: 'border-transparent bg-[#adadad]' },
  PUBLISHED: { label: 'Publicado', backgroundColor: '#b5ebcd', className: 'border-transparent bg-[#b5ebcd]' },
  INSCRIPTION_OPEN: { label: 'Inscripciones abiertas', backgroundColor: '#c9cf38', className: 'border-transparent bg-primary-500' },
  INSCRIPTION_CLOSED: { label: 'Inscripciones cerradas', backgroundColor: '#f7ad36', className: 'border-transparent bg-[#f7ad36]' },
  IN_PROGRESS: { label: 'Torneo en curso', backgroundColor: '#6298f8', className: 'border-transparent bg-[#6298f8]' },
  FINISHED: { label: 'Finalizado', backgroundColor: '#e0dfe0', className: 'border-transparent bg-[#e0dfe0]' },
  CANCELLED: { label: 'Cancelado', backgroundColor: '#f56868', className: 'border-transparent bg-[#f56868]' },
}

export function getEventStatusChip(status: EventStatus) {
  return eventStatusChips[status]
}
