import { useState } from 'react'
import { router } from 'expo-router'
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Svg, { Path, SvgUri } from 'react-native-svg'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useRefreshControl } from '@/hooks/use-refresh-control'
import { useAuth } from '@/context/AuthContext'
import { CATEGORY_TAB_LABELS } from '@/features/events/category-routes'
import { CategoryTabBar } from '@/features/events/components/CategoryTabs'
import type { CategoryTab } from '@/features/events/types'
import { Copy, Retry, ROOT, Shell, replace, s } from './EventShell'
import type { ClubEventDetail } from './event-model'
import { savedTitle } from './division-model'
import {
  actionLabel, actionsFor, bracketLayout, fixtureReadDenied, pairLabel, pairNames, roundsFor, scheduleLabel,
  standingsColumns, standingValues, zoneHasStarted, type FixtureMatch, type MatchOperation,
} from './match-fixture'
import { MatchDialog } from './MatchDialog'
import { PairSwapDialog } from './PairSwapDialog'
import { useClubFixture } from './use-club-fixture'
import { useEventDetail } from './use-club-events'
import { useDivisionEntries } from './club-pair-registration'
import { DivisionRegistration } from './DivisionRegistration'

const assets = {
  ball: require('@/assets/club-events/fixture-ball.svg'),
  ballBlack: require('@/assets/club-events/fixture-ball-black.svg'),
  calendar: require('@/assets/club-events/fixture-calendar.svg'),
  chevron: require('@/assets/club-events/fixture-chevron.svg'),
  clock: require('@/assets/club-events/fixture-clock.svg'),
  pin: require('@/assets/club-events/fixture-pin.svg'),
  trophy: require('@/assets/club-events/fixture-trophy.svg'),
}
const unavailable = {
  partidos: 'Los partidos todavía no se publicaron.',
  clasificatoria: 'Las zonas todavía no están disponibles.',
  cuadros: 'Los cruces todavía no están disponibles.',
}

function FixtureIcon({ name }: { name: keyof typeof assets }) {
  return <SvgUri uri={Image.resolveAssetSource(assets[name])?.uri ?? null} />
}

type MatchCardProps = {
  match: FixtureMatch; phase?: string; compact?: boolean; open: boolean; canWrite: boolean; manual: boolean
  show: (operation: MatchOperation) => void
}

export function DivisionFixture({ clubId, event, divisionId, initiallyUnscheduled, focusedMatch, inactive }: {
  clubId: string; event: ClubEventDetail; divisionId: string; initiallyUnscheduled: boolean; focusedMatch?: string; inactive: boolean
}) {
  const { user } = useAuth()
  const admin = user?.accessContexts?.some(context => context.activity === 'CLUB' && context.clubId === clubId && context.role === 'CLUB_ADMIN') ?? false
  const [tab, setTab] = useState<CategoryTab>(initiallyUnscheduled || focusedMatch ? 'partidos' : 'inscripciones')
  const registrations = tab === 'inscripciones'
  const generated = event.status === 'IN_PROGRESS' || event.status === 'FINISHED'
  const data = useClubFixture(clubId, event, divisionId, generated && !registrations)
  const detail = useEventDetail(clubId, event.id)
  const base = ROOT + '/' + event.id
  const divisions = data.denied ? [] : (data.divisions.data ?? []).filter(item => item.status !== 'CANCELLED' || item.id === divisionId)
  const division = divisions.find(item => item.id === divisionId)
  const scope = { clubId, eventId: event.id, divisionId }
  const entries = useDivisionEntries(scope, registrations && !!division)
  const refresh = useRefreshControl(async () => {
    await Promise.all([
      detail.refetch({ cancelRefetch: false }),
      data.refresh(),
      ...(registrations && division ? [entries.refetch({ cancelRefetch: false })] : []),
    ])
  })
  const canManageEntries = !inactive && !!division && !detail.isError && !data.divisions.isError
  const registrationOpen = canManageEntries && event.status === 'INSCRIPTION_OPEN' && division?.status === 'INSCRIPTION_OPEN'
  const registrationClosed = canManageEntries && event.status === 'INSCRIPTION_CLOSED' && division?.status === 'INSCRIPTION_CLOSED'
  const [onlyUnscheduled, setOnlyUnscheduled] = useState(initiallyUnscheduled)
  const [swapping, setSwapping] = useState(false)
  const [swapSaved, setSwapSaved] = useState(false)
  const unscheduled = data.matches.filter(match => match.status === 'UNSCHEDULED')
  const visible = onlyUnscheduled && (initiallyUnscheduled || unscheduled.length) ? unscheduled : data.matches
  const highlightedMatch = focusedMatch ? visible.find(match => match.id === focusedMatch) : undefined
  const rounds = roundsFor(data.matches)
  const layout = tab === 'cuadros' ? bracketLayout(rounds) : null
  const roundsByNumber = new Map(rounds.map(round => [round.number, round.name]))
  const zonesById = new Map(data.zones.map(zone => [zone.id, zone.name]))
  const denied = data.denied || fixtureReadDenied(data.standings.error)
  const card = {
    canWrite: !inactive && !!division && division.status !== 'CANCELLED' && event.status !== 'CANCELLED',
    open: event.status === 'IN_PROGRESS' && division?.status === 'IN_PROGRESS',
    manual: event.schedulingMode === 'MANUAL',
    show: data.show,
  }
  const playedZones = data.zones.filter(zone => zone.matches.some(zoneHasStarted))
  const availableZones = data.zones.filter(zone => zone.pairs.size > 0 && !playedZones.includes(zone))
  const knockoutResolved = data.matches.some(match => match.stageType === 'ELIMINATION' && (match.homePair || match.awayPair))
  let swapBlocked = null
  if (inactive) swapBlocked = 'El club está inactivo.'
  else if (!card.open) swapBlocked = 'El evento o la categoría está cerrado.'
  else if (knockoutResolved) swapBlocked = 'El cuadro eliminatorio ya tiene parejas asignadas.'
  else if (availableZones.length < 2) swapBlocked = 'Se necesitan dos zonas sin partidos en curso, resultados ni walkovers.'

  return <Shell title={event.name} back={() => { if (focusedMatch && router.canGoBack()) router.back(); else replace(base) }} refresh={refresh} categoryHeader={<View className="bg-surface">
    {division && <View className="px-2 py-4"><Select value={divisionId} onValueChange={id => {
      if (id !== divisionId) replace(base + '/divisions/' + id + (generated ? '/matches' : ''))
    }}>
      <SelectTrigger accessibilityRole="button" accessibilityLabel={'Categoría: ' + savedTitle(division)}
        className="h-10 rounded-lg border-[#b6b5b7] px-4" indicator={<FixtureIcon name="chevron" />}>
        <View style={[s.flex, styles.inline]}><FixtureIcon name="trophy" /><View style={s.flex}>
          <SelectValue label={savedTitle(division)} className="text-sm text-dark-900" />
        </View></View>
      </SelectTrigger>
      <SelectContent>{divisions.map(item => <SelectItem key={item.id} value={item.id}>{savedTitle(item)}</SelectItem>)}</SelectContent>
    </Select></View>}
    <CategoryTabBar activeTab={tab} onSelect={setTab} />
  </View>}>
    {data.divisions.isPending && <Copy muted>Cargando categoría…</Copy>}
    {!denied && (data.divisions.isError || detail.isRefetchError) &&
      <Retry retry={refresh.onRefresh}>No pudimos actualizar la categoría.</Retry>}
    {data.divisions.isSuccess && !division && !denied && <Copy muted>No encontramos la categoría.</Copy>}
    {denied ? <Text accessibilityRole="alert" style={styles.label}>No tenés permiso para consultar esta categoría.</Text>
      : !division ? null
      : tab === 'inscripciones' ? <DivisionRegistration scope={scope} divisionTitle={savedTitle(division)} maxPairs={division.maxPairs}
        substitutesAllowed={division.substitutesAllowed} entries={entries} open={registrationOpen}
        readOnly={!registrationOpen && !registrationClosed} admin={admin} />
      : !generated ? <Copy muted>{unavailable[tab]}</Copy>
      : <>
      {data.fixture.isPending && <Copy muted>Cargando {CATEGORY_TAB_LABELS[tab].toLowerCase()}…</Copy>}
      {data.fixture.isError && <Retry retry={refresh.onRefresh}>No pudimos actualizar {CATEGORY_TAB_LABELS[tab].toLowerCase()}.</Retry>}
      {tab === 'partidos' && data.fixture.isSuccess && data.matches.length === 0 && <Copy muted>Todavía no hay partidos.</Copy>}
      {tab === 'partidos' && data.matches.length > 0 && <View style={styles.list}>
        <Text accessibilityRole="header" className="font-inter-600" style={styles.subtitle}>Partidos</Text>
        {unscheduled.length > 0 && <View style={styles.filters}>
          {([false, true] as const).map(filter => <Button key={String(filter)} accessibilityState={{ selected: onlyUnscheduled === filter }}
            style={[styles.filter, onlyUnscheduled !== filter && styles.filterOff]} variant={onlyUnscheduled === filter ? 'primary' : 'secondary'}
            onPress={() => setOnlyUnscheduled(filter)}>
            {filter ? 'Sin programar (' + unscheduled.length + ')' : 'Todos (' + data.matches.length + ')'}
          </Button>)}
        </View>}
        {highlightedMatch && <View style={styles.agendaFocus}>
          <Text accessibilityRole="header" className="font-inter-600" style={styles.label}>Partido de la agenda</Text>
          <MatchCard match={highlightedMatch} {...card}
            phase={highlightedMatch.zoneId ? 'Fase de grupos · ' + (zonesById.get(highlightedMatch.zoneId) ?? 'Zona')
              : roundsByNumber.get(highlightedMatch.roundNumber ?? 0)} />
        </View>}
        {focusedMatch && !highlightedMatch && !onlyUnscheduled && data.fixture.isSuccess &&
          <Copy muted>El partido de la agenda ya no está disponible en esta categoría.</Copy>}
        {visible.filter(match => match.id !== highlightedMatch?.id).map(match => <MatchCard key={match.id} match={match} {...card}
          phase={match.zoneId ? 'Fase de grupos · ' + (zonesById.get(match.zoneId) ?? 'Zona')
            : roundsByNumber.get(match.roundNumber ?? 0)} />)}
        {visible.length === 0 && <View style={styles.list}>
          <Copy>Todos los partidos tienen horario o resultado.</Copy>
          <Button variant="secondary" onPress={() => replace(base)}>Volver al evento</Button>
        </View>}
      </View>}
      {tab === 'clasificatoria' && <>
        {data.zones.length > 0 && data.standings.isPending && <Copy muted>Cargando zonas…</Copy>}
        {data.standings.isError && <Retry retry={refresh.onRefresh}>No pudimos actualizar las zonas.</Retry>}
        {data.fixture.isSuccess && data.zones.length === 0 && <Copy muted>{unavailable.clasificatoria}</Copy>}
        {division && data.fixture.isSuccess && data.zones.length > 0 && <View style={styles.swapAction}>
          <Button variant="secondary" style={styles.swapButton} disabled={!!swapBlocked || data.busy}
            accessibilityHint={swapBlocked ?? undefined}
            onPress={() => { setSwapSaved(false); setSwapping(true) }}>Intercambiar parejas</Button>
          {swapBlocked && <Copy muted>{swapBlocked}</Copy>}
          {swapSaved && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.muted}>Parejas intercambiadas.</Text>}
        </View>}
        {data.zones.map(zone => <View key={zone.id} style={styles.zone}>
          <View style={styles.zoneHeading}><FixtureIcon name="trophy" /><Copy strong>{zone.name}</Copy></View>
          {data.standings.data?.[zone.id] && <>
            <View style={[styles.standingRow, styles.standingHeader]}>
              <Text className="font-inter-500" style={[styles.pairCell, styles.activeText]}>Pareja</Text>
              {standingsColumns.map(column => <Text key={column} className="font-inter-500" style={[styles.stat, styles.activeText]}>{column}</Text>)}
            </View>
            {data.standings.data[zone.id].map(row => <View key={row.pairId} style={styles.standingRow}
              accessible accessibilityLabel={pairLabel(zone.pairs.get(row.pairId) ?? null) + ', ' +
                standingValues(row).map((value, index) => standingsColumns[index] + ' ' + value).join(', ')}>
              <Text className="font-inter-500" numberOfLines={2} style={styles.pairCell}>{pairLabel(zone.pairs.get(row.pairId) ?? null)}</Text>
              {standingValues(row).map((value, index) => <Text className="font-sans" key={standingsColumns[index]} style={styles.stat}>{value}</Text>)}
            </View>)}
          </>}
          {zone.matches.map(match => <MatchCard key={match.id} match={match} {...card} />)}
        </View>)}
      </>}
      {tab === 'cuadros' && <>
        {data.fixture.isSuccess && rounds.length === 0 && <Copy muted>{unavailable.cuadros}</Copy>}
        {layout && layout.rounds.length > 0 && <ScrollView horizontal directionalLockEnabled nestedScrollEnabled accessibilityLabel="Rondas de cruces"
          style={styles.bracketScroll} contentContainerStyle={styles.rounds}>
          {layout.rounds.map(round => <View key={round.number} style={styles.round}>
            <Text accessibilityRole="header" className="font-inter-600" style={styles.roundTitle}>{round.name}</Text>
            <View style={{ height: layout.height }}>
              {round.matches.map(({ match, top }) => <View key={match.id} style={[styles.bracketMatch, { top }]}>
                <MatchCard match={match} {...card} compact />
              </View>)}
              {round.connectors.length > 0 && <Svg width={40} height={layout.height} style={styles.connector} pointerEvents="none">
                {round.connectors.map(path => <Path key={path} d={path} stroke="#676767" fill="none" />)}
              </Svg>}
            </View>
          </View>)}
        </ScrollView>}
      </>}
    </>}
    {data.operation && !denied && <MatchDialog clubId={clubId} event={event} operation={data.operation} mode={division?.thirdSetMode ?? 'NORMAL_SET'}
      busy={data.busy} error={data.error} save={data.save} close={() => data.show(null)} />}
    {swapping && !denied && <PairSwapDialog zones={availableZones} unavailableZones={playedZones.map(zone => zone.name)}
      blocked={swapBlocked} busy={data.busy} save={data.swapPairs}
      close={saved => { setSwapping(false); setSwapSaved(!!saved) }} />}
  </Shell>
}

function MatchCard({ match, phase, compact, open, canWrite, manual, show }: MatchCardProps) {
  const [primary, ...secondary] = actionsFor(match, canWrite, open, manual)
  const when = match.scheduledStartAt ? scheduleLabel(match.scheduledStartAt) : null
  const result = match.result
  const location = [match.venue?.name, match.court?.name].filter(Boolean).join(' - ')
  const assign = primary === 'schedule' && !when
  const loadScheduled = primary === 'result' && !result && !!when
  return <View style={compact ? styles.bracketCard : [styles.card, phase ? styles.listCard : styles.zoneCard]}>
    {phase && <Text className="font-inter-500" style={styles.phase}>{phase}</Text>}
    {compact ? [match.homePair, match.awayPair].map((pair, index) => <View key={index} style={styles.bracketScoreRow}>
      <View style={styles.bracketPair}>{pairNames(pair).map((name, position) =>
        <Text key={position} className="font-inter-500" numberOfLines={1}
          style={[styles.label, result && result.winnerPairId === pair?.id && styles.activeText]}>{name}</Text>)}</View>
      {[0, 1, 2].map(setIndex => {
        const set = result?.sets[setIndex]
        const score = index === 0 ? set?.homeGames ?? set?.homeTiebreak : set?.awayGames ?? set?.awayTiebreak
        return <View key={setIndex} style={styles.scoreCell}><Copy>{score ?? '–'}</Copy></View>
      })}
    </View>) : <View style={styles.versusRow}>
      {[match.homePair, match.awayPair].map((pair, side) => <View key={side} style={[styles.side, side === 1 && styles.away]}>
        {side === 1 && <Text className="font-sans" style={styles.versus}>vs</Text>}
        {pairNames(pair).map((name, index) => <Text key={index} className="font-inter-600"
          style={[styles.label, result && result.winnerPairId === pair?.id && styles.activeText]}>{name}</Text>)}
      </View>)}
    </View>}
    {!compact && result && <Text className="font-inter-600" style={styles.score}>
      {result.sets.map(set => (set.homeGames ?? set.homeTiebreak) + '–' + (set.awayGames ?? set.awayTiebreak)).join(' · ')}
    </Text>}
    <View style={[styles.details, compact && styles.bracketDetails, assign && styles.assignDetails, loadScheduled && styles.scheduledDetails]}>
      <View style={styles.metadata}>
        {when ? <View style={styles.metadataRow}>
          <View style={styles.inline}><FixtureIcon name="calendar" /><Text className="font-sans" style={styles.muted}>{when.date}</Text></View>
          <View style={styles.inline}><FixtureIcon name="clock" /><Text className="font-sans" style={styles.muted}>{when.time}</Text></View>
        </View> : <Text className="font-sans" style={styles.muted}>{!result && match.status === 'UNSCHEDULED' ? 'A confirmar' : 'Sin horario'}</Text>}
        {!!location && <View style={styles.inline}><FixtureIcon name="pin" /><Text className="font-sans" style={styles.muted} numberOfLines={1}>{location}</Text></View>}
        {(match.status === 'WALKOVER' || result?.status === 'RESULT_CORRECTED') &&
          <Text className="font-inter-500" style={[styles.label, styles.activeText]}>
            {[match.status === 'WALKOVER' && 'Walkover', result?.status === 'RESULT_CORRECTED' && 'Corregido'].filter(Boolean).join(' · ')}
          </Text>}
        {match.status === 'CANCELLED' && <Copy muted>Cancelado</Copy>}
        {match.status === 'IN_PROGRESS' && <Copy muted>En curso</Copy>}
        {match.status === 'SUSPENDED' && <Copy muted>Suspendido</Copy>}
      </View>
      {primary && <Button variant={primary === 'view' ? 'ghost' : 'primary'} style={[styles.cardButton, assign && styles.center]}
        accessibilityLabel={actionLabel(primary, match) + ', partido ' + match.matchNumber} onPress={() => show({ match, kind: primary })}>
        {(primary === 'schedule' || primary === 'result') && <FixtureIcon name={compact ? 'ballBlack' : 'ball'} />}
        {!(compact && primary === 'result' && !result) && <Text className="font-inter-500" style={styles.label}>{actionLabel(primary, match)}</Text>}
      </Button>}
    </View>
    {secondary.length > 0 && <View style={styles.secondary}>{secondary.map(kind =>
      <Pressable key={kind} accessibilityRole="button" style={styles.action} onPress={() => show({ match, kind })}>
        <Text className="font-inter-500" style={[styles.label, kind === 'walkover' ? styles.walkover : styles.activeText]}>{actionLabel(kind, match)}</Text>
      </Pressable>)}</View>}
  </View>
}

const styles = StyleSheet.create({
  agendaFocus: { borderColor: '#a4ad22', borderWidth: 2, borderRadius: 12, padding: 8, gap: 6, backgroundColor: '#f8f8e9' },
  activeText: { color: '#787d10' },
  label: { color: '#120f18', fontSize: 14, lineHeight: 20 },
  subtitle: { color: '#120f18', fontSize: 16, lineHeight: 24 },
  list: { gap: 8 },
  swapAction: { alignItems: 'flex-start', gap: 8 },
  swapButton: { minHeight: 44, borderRadius: 8 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filter: { height: 40, borderRadius: 8, paddingHorizontal: 20 },
  filterOff: { backgroundColor: '#e7e7e8' },
  card: { gap: 8, backgroundColor: '#fff', paddingLeft: 15, paddingRight: 8, paddingVertical: 12 },
  listCard: { borderRadius: 8, borderWidth: 1, borderColor: '#e7e7e8' },
  zoneCard: { borderTopWidth: 1, borderColor: '#e7e7e8' },
  phase: { color: '#687284', fontSize: 12, lineHeight: 16 },
  versusRow: { flexDirection: 'row', gap: 24, paddingHorizontal: 12 },
  side: { flex: 1 },
  away: { alignItems: 'flex-end' },
  versus: { position: 'absolute', left: -18, color: '#605e64', fontSize: 12 },
  score: { textAlign: 'center', color: '#120f18', fontSize: 14 },
  details: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  assignDetails: { flexDirection: 'column', alignItems: 'stretch' },
  scheduledDetails: { flexWrap: 'nowrap' },
  metadata: { gap: 4, flexShrink: 1 },
  metadataRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 4 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  muted: { color: '#687284', fontSize: 14, lineHeight: 20, flexShrink: 1 },
  cardButton: { minHeight: 40, borderRadius: 8, gap: 4, paddingHorizontal: 8, marginLeft: 'auto' },
  center: { alignSelf: 'center', marginLeft: 0 },
  secondary: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: 8 },
  action: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  walkover: { color: '#a74610' },
  zone: { borderWidth: 1, borderRadius: 16, borderColor: '#e0e0e0', overflow: 'hidden' },
  zoneHeading: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: '#f6f7f8' },
  standingRow: { flexDirection: 'row', minHeight: 76, alignItems: 'center', backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e7e7e8' },
  standingHeader: { minHeight: 40, backgroundColor: '#f8f8e9' },
  pairCell: { width: '39%', color: '#120f18', paddingLeft: 13, fontSize: 12 },
  stat: { flex: 1, fontSize: 13, textAlign: 'center', color: '#120f18' },
  bracketScroll: { flexGrow: 0, backgroundColor: '#f8f8e9' },
  rounds: { padding: 24, gap: 40, alignItems: 'flex-start' },
  round: { width: 288, gap: 16 },
  roundTitle: { textAlign: 'center', color: '#787d10', fontSize: 16, paddingVertical: 4 },
  bracketMatch: { position: 'absolute', left: 0, right: 0 },
  connector: { position: 'absolute', left: '100%', top: 0 },
  bracketCard: { borderWidth: 1, borderColor: '#676767', borderRadius: 16, backgroundColor: '#fff', overflow: 'hidden' },
  bracketScoreRow: { flexDirection: 'row', minHeight: 55, borderBottomWidth: 1, borderColor: '#929195' },
  bracketPair: { flex: 1, justifyContent: 'center', paddingHorizontal: 8 },
  scoreCell: { width: 28, borderLeftWidth: 1, borderColor: '#929195', justifyContent: 'center', alignItems: 'center' },
  bracketDetails: { padding: 8, flexWrap: 'nowrap' },
})
