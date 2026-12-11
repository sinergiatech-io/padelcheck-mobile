import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { AlertCircle, ArrowRight, CalendarDays, ChevronRight, Trophy, Users } from 'lucide-react-native'
import { Button } from '@/components/ui/button'
import { push } from '@/features/club/events/EventShell'
import { eventDates, statusLabels, type ClubEvent } from '@/features/club/events/event-model'
import { dashboardDate, dashboardMatchStage, dashboardMatchTime, divisionPath, eventPath, summarizeEvents } from './club-dashboard-overview'
import type { DashboardDetails } from './dashboard-schema'

const muted = '#605e64'
const actions = {
  DRAFT: 'Seguir editando', PUBLISHED: 'Ver torneo', INSCRIPTION_OPEN: 'Gestionar inscripciones',
  INSCRIPTION_CLOSED: 'Ir a generar el torneo', IN_PROGRESS: 'Ir al torneo', FINISHED: 'Ver torneo', CANCELLED: 'Ver torneo',
}
const categoryLink = (c: { eventId: string; divisionId: string }) => divisionPath({ id: c.eventId }, { id: c.divisionId })

export function ClubDashboardOverview({ events, canOperate, details, loading, failed, forbidden, retry }: {
  events: readonly ClubEvent[]
  canOperate: boolean
  details?: DashboardDetails
  loading: boolean
  failed: boolean
  forbidden: boolean
  retry: () => void
}) {
  const { day } = dashboardDate(new Date())
  const summary = summarizeEvents(events, details?.today ?? day)
  const active = summary.activeNow
  const pending = canOperate ? details?.pending : null
  const capacity = details?.capacity
  const featured = summary.featured
  const upcoming = summary.upcoming.filter(event => event.id !== featured?.id).slice(0, 2)
  const featuredPath = featured ? eventPath(featured) + (canOperate && featured.status === 'DRAFT' ? '/edit' : '') : ''
  const heading = pending || (canOperate && featured?.status === 'INSCRIPTION_CLOSED') ? 'Requiere atención'
    : featured?.status === 'IN_PROGRESS' ? 'Torneo en curso'
    : featured?.status === 'DRAFT' ? 'Retomá tu torneo'
    : featured ? 'Próximo torneo' : 'No hay torneos activos'

  return <View style={styles.stack}>
    <View style={styles.section}>
      <Text accessibilityRole="header" className="font-inter-700" style={styles.heading}>{heading}</Text>
      <View style={[styles.panel, styles.inset, styles.cardGap]}>
        {pending ? <>
          <View style={styles.metaRow}>
            <View style={styles.attention} accessible={false}><AlertCircle size={17} color="#8c5009" /></View>
            <Text className="font-inter-600" style={[styles.caption, styles.flex]}>
              {pending.category.eventName} · {pending.category.divisionName}
            </Text>
          </View>
          <View style={styles.detail}>
            <Text className="font-inter-700" style={styles.priority}>
              {pending.unscheduledCount === 1 ? '1 partido sin programar' : pending.unscheduledCount + ' partidos sin programar'}
            </Text>
            <Text className="font-sans" style={styles.copy}>Asigná fecha, hora y cancha desde la categoría.</Text>
          </View>
          <Button style={styles.action} rightIcon={<ArrowRight size={16} color="#120f18" />}
            onPress={() => push(categoryLink(pending.category) + '/matches/unscheduled')}>Programar partidos</Button>
        </> : featured ? <>
          <Text className="font-inter-600" style={styles.caption}>{statusLabels[featured.status]}</Text>
          <View style={styles.detail}>
            <Text className="font-inter-700" style={styles.priority}>{featured.name}</Text>
            <Text className="font-sans" style={styles.copy}>{eventDates(featured.startDate, featured.endDate)}</Text>
          </View>
          <Button style={styles.action} rightIcon={<ArrowRight size={16} color="#120f18" />} onPress={() => push(featuredPath)}>
            {canOperate ? actions[featured.status] : 'Ver torneo'}
          </Button>
        </> : <>
          <Text className="font-sans" style={styles.copy}>Podés consultar los torneos anteriores desde Eventos.</Text>
          <Button style={styles.action} rightIcon={<ArrowRight size={16} color="#120f18" />}
            onPress={() => push(canOperate ? '/club/events/new' : '/club/events')}>{canOperate ? 'Crear torneo' : 'Ver eventos'}</Button>
        </>}
      </View>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" className="font-inter-700" style={styles.heading}>Resumen del club</Text>
      <View style={styles.metrics}>
        <View style={[styles.panel, styles.metric]}>
          <View style={styles.metaRowBetween}>
            <Text className="font-inter-700" style={styles.number}>{summary.active.length}</Text>
            <Trophy size={19} color={muted} />
          </View>
          <Text className="font-inter-700" style={styles.label}>{summary.active.length === 1 ? 'Torneo en curso' : 'Torneos en curso'}</Text>
          {summary.active.length === 1 && active && <Text className="font-sans" style={styles.caption}>{active.name}</Text>}
        </View>
        <View style={[styles.panel, styles.metric]}>
          <View style={styles.metaRowBetween}>
            <Text className="font-inter-700" style={[styles.number, styles.flex]}>
              {capacity ? capacity.confirmedCount : summary.upcoming.length}
              {capacity && <Text className="font-inter-600" style={styles.caption}> de {capacity.maxPairs}</Text>}
            </Text>
            <Users size={19} color={muted} />
          </View>
          <Text className="font-inter-700" style={styles.label}>{capacity ? 'Parejas confirmadas'
            : summary.upcoming.length === 1 ? 'Próximo torneo' : 'Próximos torneos'}</Text>
          {capacity && <>
            <Text className="font-sans" style={styles.caption}>{capacity.category.eventName} · {capacity.category.divisionName}</Text>
            <View style={styles.track} accessible={false}>
              <View style={[styles.fill, { width: `${Math.min(100, capacity.confirmedCount / capacity.maxPairs * 100)}%` }]} />
            </View>
          </>}
        </View>
      </View>
    </View>

    <View style={styles.section}>
      <View style={styles.metaRowBetween}>
        <Text accessibilityRole="header" className="font-inter-700" style={styles.heading}>Agenda de hoy</Text>
        <CalendarDays size={18} color={muted} />
      </View>
      <View style={styles.panel}>
        {loading ? <View accessibilityRole="progressbar" accessibilityLabel="Cargando agenda" style={styles.inset}>
          <ActivityIndicator color="#81860e" />
        </View> : forbidden ? <Text className="font-sans" style={[styles.inset, styles.copy]}>No tenés acceso a la agenda del club.</Text>
          : failed ? <View style={[styles.inset, styles.cardGap]}>
            <Text accessibilityLiveRegion="polite" className="font-sans" style={styles.copy}>No pudimos cargar la agenda y los pendientes.</Text>
            <Button variant="secondary" onPress={retry} style={styles.action}>Reintentar</Button>
          </View> : details?.agenda.length ? details.agenda.map((match, index) => {
            const time = dashboardMatchTime(match.scheduledAt)
            const matchTitle = dashboardMatchStage(match) + ' · ' + match.category.divisionName
            return <Pressable key={match.matchId} accessibilityRole="link"
              accessibilityLabel={[time, matchTitle, match.category.eventName, match.courtName, match.venueName].join(', ')}
              style={({ pressed }) => [styles.agendaRow, index > 0 && styles.divider, pressed && styles.pressed]}
              onPress={() => push(categoryLink(match.category) + '/matches?partido=' + encodeURIComponent(match.matchId))}>
              <Text className="font-inter-700" style={styles.time}>{time}</Text>
              <View style={styles.agendaCopy}>
                <Text className="font-inter-700" style={styles.label}>{matchTitle}</Text>
                <Text className="font-sans" style={styles.caption}>{match.category.eventName} · {match.courtName}</Text>
                <Text className="font-sans" style={styles.caption}>{match.venueName}</Text>
              </View>
              <ChevronRight size={16} color={muted} />
            </Pressable>
          }) : <Text className="font-sans" style={[styles.inset, styles.copy]}>No quedan partidos programados para hoy.</Text>}
      </View>
    </View>

    {upcoming.length > 0 && <View style={styles.section}>
      <View style={styles.metaRowBetween}>
        <Text accessibilityRole="header" className="font-inter-700" style={styles.heading}>Más torneos</Text>
        <Pressable accessibilityRole="link" onPress={() => push('/club/events')} style={styles.eventsLink}>
          <Text className="font-inter-600" style={styles.caption}>Ver eventos</Text>
        </Pressable>
      </View>
      <View style={styles.panel}>
        {upcoming.map((event, index) => <Pressable key={event.id} accessibilityRole="link"
          style={({ pressed }) => [styles.agendaRow, index > 0 && styles.divider, pressed && styles.pressed]}
          onPress={() => push(eventPath(event))}>
          <View style={styles.flex}>
            <Text className="font-inter-700" style={styles.label}>{event.name}</Text>
            <Text className="font-sans" style={styles.caption}>{statusLabels[event.status]} · {eventDates(event.startDate, event.endDate)}</Text>
          </View>
          <ChevronRight size={16} color={muted} />
        </Pressable>)}
      </View>
    </View>}
  </View>
}

const styles = StyleSheet.create({
  stack: { gap: 20 },
  section: { gap: 10 },
  panel: { borderRadius: 14, borderWidth: 1, borderColor: '#dfdde3', backgroundColor: '#fefefe', overflow: 'hidden' },
  inset: { padding: 14 },
  cardGap: { gap: 10 },
  detail: { gap: 3 },
  heading: { fontSize: 17, lineHeight: 24, color: '#120f18', flexShrink: 1 },
  priority: { fontSize: 22, lineHeight: 27, color: '#120f18', letterSpacing: -.4 },
  label: { fontSize: 13, lineHeight: 17, color: '#120f18' },
  copy: { fontSize: 13, lineHeight: 19, color: muted },
  caption: { fontSize: 12, lineHeight: 16, color: muted },
  action: { minHeight: 44, height: 'auto', paddingVertical: 9, borderRadius: 9 },
  flex: { flex: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  metaRowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 5 },
  attention: { backgroundColor: '#fff0d7', width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  metrics: { flexDirection: 'row', gap: 10 },
  metric: { flex: 1, minWidth: 0, paddingHorizontal: 14, paddingVertical: 12, gap: 4 },
  number: { fontSize: 28, lineHeight: 34, color: '#120f18' },
  track: { height: 4, backgroundColor: '#e7e7e8', borderRadius: 99, overflow: 'hidden', marginTop: 3 },
  fill: { height: 4, backgroundColor: '#a4ad22', borderRadius: 99 },
  agendaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, minHeight: 64 },
  agendaCopy: { flex: 1, paddingLeft: 11, borderLeftColor: '#e7e7e8', borderLeftWidth: 1, gap: 2 },
  time: { fontSize: 14, color: '#120f18', fontVariant: ['tabular-nums'], minWidth: 44 },
  divider: { borderTopWidth: 1, borderTopColor: '#e7e7e8' },
  pressed: { backgroundColor: '#fafae8' },
  eventsLink: { minHeight: 44, justifyContent: 'center' },
})
