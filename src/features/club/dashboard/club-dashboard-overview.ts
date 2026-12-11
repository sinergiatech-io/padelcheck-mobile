import type { AgendaMatch } from './dashboard-schema'
import type { ClubEvent } from '@/features/club/events/event-model'

export const dashboardTimeZone = 'America/Argentina/Buenos_Aires'
const localDay = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: dashboardTimeZone })
const localLabel = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: dashboardTimeZone })

export function dashboardDate(now: Date) {
  const parts = localDay.formatToParts(now)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value ?? ''
  return {
    day: [part('year'), part('month'), part('day')].join('-'),
    label: localLabel.format(now).replace(',', '').replace(/^./, prefix => prefix.toUpperCase()),
  }
}

export function eventPath(event: Pick<ClubEvent, 'id'>) {
  return '/club/events/' + encodeURIComponent(event.id)
}

export function divisionPath(event: Pick<ClubEvent, 'id'>, division: { id: string }) {
  return eventPath(event) + '/divisions/' + encodeURIComponent(division.id)
}

export function summarizeEvents(events: readonly ClubEvent[], day: string) {
  const ordered = [...events].sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id))
  const active = ordered.filter(event => event.status === 'IN_PROGRESS')
  const upcoming = ordered.filter(event => event.endDate >= day &&
    (event.status === 'INSCRIPTION_OPEN' || event.status === 'PUBLISHED' || event.status === 'INSCRIPTION_CLOSED'))
  const activeNow = active.find(event => event.endDate >= day) ?? active[0]
  const featured = activeNow ?? upcoming[0] ?? ordered.find(event => event.status === 'DRAFT')
  return { active, activeNow, featured, upcoming }
}

const matchTime = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: dashboardTimeZone })

export function dashboardMatchTime(at: string) {
  return matchTime.format(new Date(at))
}

export function dashboardMatchStage(match: AgendaMatch) {
  if (match.stageType === 'GROUP_STAGE') return 'Zona'
  if (match.roundNumber == null || match.lastRound == null) return 'Cruce'
  return ['Final', 'Semifinal', 'Cuartos', 'Octavos', 'Dieciseisavos'][match.lastRound - match.roundNumber] ?? 'Cruce'
}
