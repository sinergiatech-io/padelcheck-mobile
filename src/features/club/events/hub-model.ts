import type { ClubEventDetail, EventStatus } from './event-model'

export function hubNotice(event: ClubEventDetail) {
  if (event.status === 'CANCELLED') {
    return { title: 'Evento cancelado',
      detail: 'Podés consultar el historial. Las acciones operativas no están disponibles.' } as const
  }
  if (event.status === 'FINISHED') {
    return { title: 'Evento finalizado',
      detail: 'Podés consultar el historial de cada categoría.' } as const
  }
  return null
}

export function statusBackground(status: EventStatus) {
  switch (status) {
    case 'INSCRIPTION_OPEN': return '#c9cf38'
    case 'CANCELLED': return '#f56868'
    case 'PUBLISHED': return '#b5ebcd'
    case 'DRAFT': return '#adadad'
    default: return '#e7e7e8'
  }
}

export function categoryCount(count: number) {
  return count + (count === 1 ? ' categoría' : ' categorías')
}
