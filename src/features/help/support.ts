import { useEffect, useState } from 'react'
import { ApiError, publicApiClient } from '@/lib/api-client'
import { usePublicDiscovery } from '@/features/public-tournaments/api'

export const address = 'soporte@padelcheck.com.ar'
export const topics = ['Error técnico', 'Acceso', 'Torneos', 'Suscripción', 'Otro']
export const questions = [
  ['Acceso', '¿Cómo recupero mi contraseña?', 'En el ingreso elegí “¿Olvidaste tu contraseña?”. Ingresá tu correo y seguí el enlace que recibas. Revisá también el correo no deseado.'],
  ['Torneos', '¿Quién puede corregir mi inscripción o un resultado?', 'Contactá al club organizador. Indicá el torneo, la división y qué necesitás corregir.'],
  ['Pagos', '¿Dónde reclamo el pago de una inscripción?', 'El club cobra la inscripción y gestiona los comprobantes y las devoluciones. Buscalo por torneo en Contactar al club.'],
  ['Clubes', '¿Cómo consulto por mi plan o solicito la baja?', 'Escribí a PadelCheck desde el correo del club. Incluí el nombre del club y el motivo. Para informar un cobro incorrecto indicá la fecha y el monto, sin datos de tarjeta.'],
  ['Privacidad', '¿Cómo pido una corrección o el cierre de mi cuenta?', 'Escribí a PadelCheck desde el correo de tu cuenta e indicá qué cambio necesitás. Nunca compartas contraseñas ni códigos.'],
]
export const hint = 'Hasta 2 capturas JPG o PNG de 3 MB cada una. Ocultá datos personales, contraseñas y códigos antes de enviar.'
export function diagnostic(version: string, device: string, path: string) {
  // Only labels from this list may leave the device. Never serialize the URL or exception.
  const labels: Record<string, string> = { club: 'Club', clubs: 'Club', tournaments: 'Torneos', events: 'Eventos',
    player: 'Jugador', profile: 'Perfil', dashboard: 'Inicio', login: 'Acceso', register: 'Registro',
    'reset-password': 'Acceso', 'my-tournaments': 'Mis torneos', help: 'Inicio', 'forgot-password': 'Acceso', 'profile-settings': 'Perfil', 'club-dashboard-access': 'Club', settings: 'Configuracion', players: 'Jugadores' }
  const key = path.split(/[/?#]/)[1] || 'dashboard'
  const screen = Object.prototype.hasOwnProperty.call(labels, key) ? labels[key] : 'Aplicacion'
  const id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
  return 'Version ' + version + ' / ' + device + ' / ' + screen + ' / ID ' + id
}

export function useClubs() {
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), 350)
    return () => clearTimeout(timer)
  }, [search])
  const { rows, global } = usePublicDiscovery(undefined, term)
  const pending = term !== search.trim() || Boolean(term && global.isPending)
  return { search, setSearch, global, rows: !pending && term ? rows ?? [] : [],
    status: !search.trim() ? '' : pending ? 'Buscando…' : global.isError && !rows?.length ? 'No pudimos buscar. Volvé a intentar.'
      : !rows?.length ? 'No encontramos el torneo. Probá con otro nombre o escribinos.' : '' }
}

export function useReport(details: string) {
  const [category, setCategory] = useState(details ? topics[0] : '')
  const [email, setEmail] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  async function submit(data: FormData) {
    if (busy || sent) return
    if (!category || !description.trim() || !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email.trim()))
      return setError('Elegí una categoría, ingresá un correo válido y describí el problema.')
    data.append('category', category)
    data.append('email', email.trim())
    data.append('description', description.trim())
    data.append('details', details)
    setError('')
    setBusy(true)
    try {
      await publicApiClient.postForm('/support/reports', data, { timeoutMs: 25000 })
      setSent(true)
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0
      setError(status === 429 ? 'Alcanzaste el límite de envíos. Intentá más tarde.'
        : status === 400 || status === 413 ? 'Revisá los datos y las capturas. Probá con imágenes más chicas.'
        : 'No pudimos confirmar el envío. Reintentá o escribinos por correo.')
    } finally { setBusy(false) }
  }
  return { category, setCategory, email, setEmail, description, setDescription, error, setError, busy, sent, submit }
}
