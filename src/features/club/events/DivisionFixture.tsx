import { useState } from 'react'
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Svg, { Path, SvgUri } from 'react-native-svg'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useRefreshControl } from '@/hooks/use-refresh-control'
import { Copy, Retry, ROOT, Shell, push, replace } from './EventShell'
import type { ClubEventDetail } from './event-model'
import { savedTitle } from './division-model'
import {
  actionLabel, actionsFor, bracketLayout, fixtureReadDenied, pairLabel, pairNames, roundsFor, scheduleLabel,
  standingsColumns, standingValues, zoneHasStarted, type FixtureMatch, type FixtureTab, type MatchOperation,
} from './match-fixture'
import { MatchDialog } from './MatchDialog'
import { PairSwapDialog } from './PairSwapDialog'
import { useClubFixture } from './use-club-fixture'

const assets = {
  ball: require('@/assets/club-events/fixture-ball.svg'),
  ballBlack: require('@/assets/club-events/fixture-ball-black.svg'),
  bracket: require('@/assets/club-events/fixture-bracket.svg'),
  bracketOn: require('@/assets/club-events/fixture-bracket-on.svg'),
  calendar: require('@/assets/club-events/fixture-calendar.svg'),
  chevron: require('@/assets/club-events/fixture-chevron.svg'),
  clock: require('@/assets/club-events/fixture-clock.svg'),
  court: require('@/assets/club-events/fixture-court.svg'),
  courtOff: require('@/assets/club-events/fixture-court-off.svg'),
  pin: require('@/assets/club-events/fixture-pin.svg'),
  players: require('@/assets/club-events/fixture-players.svg'),
  table: require('@/assets/club-events/fixture-table.svg'),
  tableOn: require('@/assets/club-events/fixture-table-on.svg'),
  trophy: require('@/assets/club-events/fixture-trophy.svg'),
}
const tabs = [
  ['Partidos', 'courtOff', 'court'], ['Inscripciones', 'players', 'players'], ['Clasificatoria', 'table', 'tableOn'], ['Cuadros', 'bracket', 'bracketOn'],
] as const

function FixtureIcon({ name }: { name: keyof typeof assets }) {
  return <SvgUri uri={Image.resolveAssetSource(assets[name])?.uri ?? null} />
}

type MatchCardProps = {
  match: FixtureMatch; phase?: string; compact?: boolean; open: boolean; canWrite: boolean; manual: boolean
  show: (operation: MatchOperation) => void
}

export function DivisionFixture({ clubId, event, divisionId, initiallyUnscheduled, inactive }: {
  clubId: string; event: ClubEventDetail; divisionId: string; initiallyUnscheduled: boolean; inactive: boolean
}) {
  const data = useClubFixture(clubId, event, divisionId)
  const refresh = useRefreshControl(data.refresh)
  const base = ROOT + '/' + event.id
  const divisions = data.denied ? [] : (data.divisions.data ?? []).filter(item => item.status === 'IN_PROGRESS' || item.status === 'FINISHED')
  const division = divisions.find(item => item.id === divisionId)
  const [tab, setTab] = useState<FixtureTab>('Partidos')
  const [onlyUnscheduled, setOnlyUnscheduled] = useState(initiallyUnscheduled)
  const [swapping, setSwapping] = useState(false)
  const [swapSaved, setSwapSaved] = useState(false)
  const unscheduled = data.matches.filter(match => match.status === 'UNSCHEDULED')
  const visible = onlyUnscheduled && (initiallyUnscheduled || unscheduled.length) ? unscheduled : data.matches
  const rounds = roundsFor(data.matches)
  const layout = tab === 'Cuadros' ? bracketLayout(rounds) : null
  const roundsByNumber = new Map(rounds.map(round => [round.number, round.name]))
  const zonesById = new Map(data.zones.map(zone => [zone.id, zone.name]))
  const denied = data.denied || fixtureReadDenied(data.standings.error)
  const card = {
    canWrite: !inactive && !!division && event.status !== 'CANCELLED',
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

  return <Shell title={event.name} back={() => replace(base)} fixture refresh={refresh}>
    <View style={styles.heading}>
      <Text accessibilityRole="header" className="font-inter-700" style={styles.title}>{division ? savedTitle(division) : 'Fixture'}</Text>
      <Text className="font-inter-500" style={styles.muted}>{event.name}</Text>
      {division && <Select value={divisionId} onValueChange={id => replace(base + '/divisions/' + id + '/matches')}>
        <SelectTrigger accessibilityRole="button" accessibilityLabel={'Categoría: ' + savedTitle(division)}
          style={styles.categorySelect} indicator={<FixtureIcon name="chevron" />}>
          <View style={styles.inline}><FixtureIcon name="trophy" /><SelectValue label={savedTitle(division)} className="max-w-[168px] text-base text-[#687284]" /></View>
        </SelectTrigger>
        <SelectContent>{divisions.map(item => <SelectItem key={item.id} value={item.id}>{savedTitle(item)}</SelectItem>)}</SelectContent>
      </Select>}
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll}>
      {tabs.map(([label, icon, activeIcon]) => <Pressable key={label} accessibilityRole={label === 'Inscripciones' ? 'link' : 'tab'}
        accessibilityState={{ selected: tab === label }} style={[styles.tab, tab === label && styles.activeTab]}
        onPress={() => label === 'Inscripciones' ? push(base + '/divisions/' + divisionId) : setTab(label)}>
        <FixtureIcon name={tab === label ? activeIcon : icon} />
        <Text className="font-inter-500" style={[styles.label, tab === label && styles.activeText]}>{label}</Text>
      </Pressable>)}
    </ScrollView>
    {denied ? <Text accessibilityRole="alert" style={styles.label}>No tenés permiso para consultar el fixture.</Text> : <>
      {data.fixture.isPending && <Copy muted>Cargando partidos…</Copy>}
      {(data.fixture.isError || data.divisions.isError) &&
        <Retry retry={refresh.onRefresh}>No pudimos actualizar el fixture.</Retry>}
      {data.fixture.isSuccess && data.matches.length === 0 && <Copy muted>Todavía no hay partidos.</Copy>}
      {tab === 'Partidos' && data.matches.length > 0 && <View style={styles.list}>
        <Text accessibilityRole="header" className="font-inter-600" style={styles.subtitle}>Partidos</Text>
        {unscheduled.length > 0 && <View style={styles.filters}>
          {([false, true] as const).map(filter => <Button key={String(filter)} accessibilityState={{ selected: onlyUnscheduled === filter }}
            style={[styles.filter, onlyUnscheduled !== filter && styles.filterOff]} variant={onlyUnscheduled === filter ? 'primary' : 'secondary'}
            onPress={() => setOnlyUnscheduled(filter)}>
            {filter ? 'Sin programar (' + unscheduled.length + ')' : 'Todos (' + data.matches.length + ')'}
          </Button>)}
        </View>}
        {visible.map(match => <MatchCard key={match.id} match={match} {...card}
          phase={match.zoneId ? 'Fase de grupos · ' + (zonesById.get(match.zoneId) ?? 'Zona')
            : roundsByNumber.get(match.roundNumber ?? 0)} />)}
        {visible.length === 0 && <View style={styles.list}>
          <Copy>Todos los partidos tienen horario o resultado.</Copy>
          <Button variant="secondary" onPress={() => replace(base)}>Volver al evento</Button>
        </View>}
      </View>}
      {tab === 'Clasificatoria' && <>
        {data.zones.length > 0 && data.standings.isPending && <Copy muted>Cargando clasificación…</Copy>}
        {data.standings.isError && <Retry retry={refresh.onRefresh}>No pudimos actualizar la clasificación.</Retry>}
        {data.fixture.isSuccess && data.matches.length > 0 && data.zones.length === 0 && <Copy muted>Todavía no hay zonas.</Copy>}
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
      {tab === 'Cuadros' && <>
        {data.fixture.isSuccess && data.matches.length > 0 && rounds.length === 0 && <Copy muted>Todavía no hay cruces eliminatorios.</Copy>}
        {layout && layout.rounds.length > 0 && <ScrollView horizontal directionalLockEnabled nestedScrollEnabled accessibilityLabel="Rondas del cuadro"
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
  heading: { gap: 8, marginTop: 8, marginBottom: 12 },
  title: { color: '#120f18', fontSize: 20, lineHeight: 28 },
  categorySelect: { minHeight: 46, maxWidth: 262, marginTop: 8, borderColor: '#e0e0e0', borderRadius: 16, paddingHorizontal: 14 },
  tabScroll: { flexGrow: 0, marginHorizontal: -16, borderBottomWidth: 1, borderColor: '#dedde0' },
  tab: { minHeight: 56, paddingHorizontal: 8, gap: 8, alignItems: 'center', flexDirection: 'row', borderBottomWidth: 2, borderColor: 'transparent' },
  activeTab: { borderColor: '#c9cf38', backgroundColor: '#f8f8e9' },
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
