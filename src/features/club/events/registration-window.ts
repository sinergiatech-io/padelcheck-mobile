import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/lib/api-client'
import { publicTournamentKey } from '@/features/public-tournaments/api'
import { clubEvents } from './event-api'
import type { ClubEventDetail, RegistrationWindow } from './event-model'
import { detailKey, listKey } from './use-club-events'
import { divisionsKey } from './use-divisions'

const argentinaOffset = '-03:00'
const argentinaDateTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

export function registrationLocal(value?: string | null) {
  return value ? argentinaDateTime.format(new Date(value)).replace(' ', 'T') : ''
}

export function registrationDeadline(value?: string | null) {
  const local = registrationLocal(value)
  if (!local) return null
  const [date, time] = local.split('T')
  const [, month, day] = date.split('-')
  return day + '/' + month + ' · ' + time
}

function toInstant(value: string, original?: string | null) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) || value.startsWith('0000')) return null
  if (original && registrationLocal(original) === value) return original
  const date = new Date(value + ':00' + argentinaOffset)
  return Number.isFinite(date.getTime()) && registrationLocal(date.toISOString()) === value ? date.toISOString() : null
}

export function useRegistrationWindow(event?: ClubEventDetail, optional = false) {
  const [start, setStart] = useState(() => registrationLocal(event?.registrationOpenAt))
  const [end, setEnd] = useState(() => registrationLocal(event?.registrationCloseAt))
  const [fee, setFee] = useState(() => optional && !event?.entryFee && !event?.registrationOpenAt && !event?.registrationCloseAt
    ? '' : String(event?.entryFee ?? 0))
  const [mode, setMode] = useState<RegistrationWindow['registrationCloseMode']>(event?.registrationCloseMode ?? 'MANUAL')
  const registrationOpenAt = toInstant(start, event?.registrationOpenAt)
  const registrationCloseAt = toInstant(end, event?.registrationCloseAt)
  const trimmedFee = fee.trim().replace(',', '.')
  const validFee = /^\d{1,8}(\.\d{1,2})?$/.test(trimmedFee)
  const ordered = !registrationOpenAt || !registrationCloseAt || Date.parse(registrationOpenAt) < Date.parse(registrationCloseAt)
  const window = registrationOpenAt && registrationCloseAt && ordered && validFee
    ? { registrationOpenAt, registrationCloseAt, registrationCloseMode: mode, entryFee: Number(trimmedFee) }
    : null

  const draftError = (start || event?.registrationOpenAt) && !registrationOpenAt ? 'Ingresá un inicio de inscripción válido.'
    : (end || event?.registrationCloseAt || mode === 'AUTOMATIC') && !registrationCloseAt ? 'Ingresá un cierre de inscripción válido.'
    : !ordered ? 'El cierre de inscripción debe ser posterior al inicio.'
    : (trimmedFee || event?.entryFee) && !validFee ? 'Ingresá un precio de 0 o más, con hasta ocho enteros y dos decimales.'
    : null
  const draftWindow: Partial<RegistrationWindow> = {
    ...(registrationOpenAt && registrationOpenAt !== event?.registrationOpenAt ? { registrationOpenAt } : {}),
    ...(registrationCloseAt && registrationCloseAt !== event?.registrationCloseAt ? { registrationCloseAt } : {}),
    ...(validFee && Number(trimmedFee) !== event?.entryFee ? { entryFee: Number(trimmedFee) } : {}),
    ...(mode !== (event?.registrationCloseMode ?? 'MANUAL') || (!event && registrationOpenAt && registrationCloseAt)
      ? { registrationCloseMode: mode } : {}),
  }
  return { start, setStart, end, setEnd, fee, setFee, mode, setMode, window, draftError, draftWindow }
}

type EventChange = 'open' | 'close' | 'publish' | 'unpublish' | RegistrationWindow

export function useRegistrationActions(clubId: string, eventId: string) {
  const cache = useQueryClient()
  const pending = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function apply(action: EventChange, onError?: (code?: string) => void) {
    if (pending.current) return false
    pending.current = true
    setBusy(true)
    setError(null)
    try {
      const saved = typeof action !== 'string'
        ? await clubEvents.update(clubId, eventId, action)
        : action === 'open' || action === 'close'
          ? await clubEvents.registrationTransition(clubId, eventId, action)
          : await clubEvents.publicationTransition(clubId, eventId, action)
      await cache.cancelQueries({ queryKey: detailKey(clubId, eventId) })
      cache.setQueryData(detailKey(clubId, eventId), saved)
      void cache.invalidateQueries({ queryKey: listKey(clubId) })
      void cache.invalidateQueries({ queryKey: divisionsKey(clubId, eventId) })
      void cache.invalidateQueries({ queryKey: publicTournamentKey })
      return true
    } catch (failure) {
      const code = failure instanceof ApiError ? failure.code : undefined
      const messages: Record<string, string> = {
        EVENT_REGISTRATION_WINDOW_MISSING: 'Configurá el inicio y el cierre antes de abrir la inscripción.',
        EVENT_REGISTRATION_WINDOW_NOT_STARTED: 'La fecha de inicio todavía no llegó. Podés editar la ventana.',
        EVENT_REGISTRATION_WINDOW_EXPIRED: 'La ventana ya terminó. Actualizá la fecha de cierre.',
        EVENT_REGISTRATION_DEADLINE_PASSED: 'La fecha de cierre automático ya pasó. Actualizá el evento.',
        EVENT_REGISTRATION_START_IN_FUTURE: 'La inscripción ya está abierta. Elegí un inicio anterior o igual a la hora actual.',
        EVENT_REGISTRATION_CLOSE_NOT_IN_FUTURE: 'Elegí una fecha futura para el cierre automático.',
      }
      setError((code && messages[code]) || (action === 'publish' ? 'No pudimos publicar el torneo. Volvé a intentar.'
        : action === 'unpublish' ? 'No pudimos volver a borrador. Volvé a intentar.'
          : 'No pudimos guardar el cambio. Revisá el estado del evento y volvé a intentar.'))
      if (failure instanceof ApiError && failure.status === 409) {
        void cache.invalidateQueries({ queryKey: detailKey(clubId, eventId) })
      }
      onError?.(code)
      return false
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return { apply, busy, error, clearError: () => setError(null) }
}
