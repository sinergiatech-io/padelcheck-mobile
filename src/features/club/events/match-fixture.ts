import { errorCode } from './division-model'

export type ThirdSetMode = 'NORMAL_SET' | 'SUPER_TIEBREAK'
export type FixtureTab = 'Partidos' | 'Clasificatoria' | 'Cuadros'
export type MatchScore = {
  homeGames: number | null; awayGames: number | null
  homeTiebreak: number | null; awayTiebreak: number | null
}
export type FixturePair = { id: string; player1: PlayerName; player2: PlayerName }
type PlayerName = { firstName: string; lastName: string }
type Location = { id: string; name: string }

export type FixtureMatch = {
  id: string
  stageType: 'GROUP_STAGE' | 'ELIMINATION'
  zoneId: string | null
  zoneNumber: number | null
  roundNumber: number | null
  matchNumber: number
  status: 'UNSCHEDULED' | 'SCHEDULED' | 'IN_PROGRESS' | 'FINISHED' | 'WALKOVER' | 'CANCELLED' | 'SUSPENDED'
  scheduledStartAt: string | null
  finishedAt: string | null
  court: Location | null
  venue: Location | null
  homePair: FixturePair | null
  awayPair: FixturePair | null
  result: { winnerPairId: string; status: 'RESULT_RECORDED' | 'RESULT_CORRECTED'; type: 'NORMAL' | 'WALKOVER'; sets: MatchScore[] } | null
}

export type Standing = {
  pairId: string; rankPosition: number; played: number; won: number; lost: number
  setsFor: number; setsAgainst: number; gamesFor: number; gamesAgainst: number
}

export type ZonePairSelection = { zoneId: string; pairId: string }
export type PairSwap = { first: ZonePairSelection; second: ZonePairSelection }
export type SwappedZone = { id: string; standings: Standing[]; matches: FixtureMatch[] }

export const zoneHasStarted = (match: FixtureMatch) =>
  !!match.result || match.status === 'IN_PROGRESS' || match.status === 'FINISHED' || match.status === 'WALKOVER'

export function pairSwapError(error: unknown) {
  if (fixtureReadDenied(error)) return 'No tenés permiso para intercambiar parejas.'
  switch (errorCode(error)) {
    case 'MATCH_FIXTURE_CLOSED': return 'El evento o la categoría está cerrado.'
    case 'ZONE_SWAP_KNOCKOUT_RESOLVED': return 'El cuadro eliminatorio ya tiene parejas asignadas.'
    case 'ZONE_SWAP_ZONE_UNAVAILABLE': return 'Una de las zonas elegidas ya tiene un partido en curso, un resultado o un walkover.'
    case 'ZONE_SWAP_SELECTION_CHANGED': return 'Las parejas cambiaron de zona. Revisá la clasificación y volvé a elegir.'
    case 'ZONE_SWAP_REQUIRES_DISTINCT_ZONES': return 'Elegí dos parejas de zonas distintas.'
    default: return 'No pudimos confirmar el intercambio. Revisá la clasificación antes de volver a intentar.'
  }
}

export type FixtureAction = 'schedule' | 'result' | 'walkover' | 'view'
export type MatchOperation = { match: FixtureMatch; kind: FixtureAction }
export type MatchWrite =
  | { kind: 'schedule'; body: { scheduledStartAt: string; venueId: string; courtId: string } }
  | { kind: 'result'; body: { winnerPairId: string; sets: MatchScore[] } }
  | { kind: 'walkover'; body: { winnerPairId: string } }

export const standingsColumns = ['PJ', 'PG', 'PP', 'SG', 'SP', 'GG', 'GP']
export const standingValues = (row: Standing) =>
  [row.played, row.won, row.lost, row.setsFor, row.setsAgainst, row.gamesFor, row.gamesAgainst]

export function pairNames(pair: FixturePair | null) {
  return pair ? [pair.player1, pair.player2].map(player => [player.firstName, player.lastName].filter(Boolean).join(' ')) : ['A confirmar']
}

export function pairLabel(pair: FixturePair | null) {
  return pairNames(pair).join(' - ')
}

export function zonesFor(matches: FixtureMatch[]) {
  const zones = new Map<string, { id: string; name: string; number: number; matches: FixtureMatch[]; pairs: Map<string, FixturePair> }>()
  for (const match of matches) {
    if (!match.zoneId || match.zoneNumber == null) continue
    const number = match.zoneNumber
    const name = number <= 26 ? 'Zona ' + String.fromCharCode(64 + number) : 'Zona ' + number
    const zone = zones.get(match.zoneId) ?? { id: match.zoneId, number, name, matches: [] as FixtureMatch[], pairs: new Map<string, FixturePair>() }
    zone.matches.push(match)
    if (match.homePair) zone.pairs.set(match.homePair.id, match.homePair)
    if (match.awayPair) zone.pairs.set(match.awayPair.id, match.awayPair)
    zones.set(zone.id, zone)
  }
  return [...zones.values()].sort((a, b) => a.number - b.number)
}

export function roundsFor(matches: FixtureMatch[]) {
  const rounds = new Map<number, FixtureMatch[]>()
  for (const match of matches) {
    if (match.stageType !== 'ELIMINATION' || match.roundNumber == null) continue
    const round = rounds.get(match.roundNumber) ?? []
    round.push(match)
    rounds.set(match.roundNumber, round)
  }
  return [...rounds].sort(([a], [b]) => a - b).map(([number, items], index, all) => ({
    number,
    name: ['Final', 'Semifinal', 'Cuartos de final', 'Octavos de final'][all.length - index - 1] ?? 'Ronda ' + number,
    matches: items.sort((a, b) => a.matchNumber - b.matchNumber),
  }))
}

export function correctionExpired(match: FixtureMatch, now = Date.now()) {
  return !match.finishedAt || now > Date.parse(match.finishedAt) + 24 * 60 * 60 * 1000
}

export function actionsFor(match: FixtureMatch, canWrite: boolean, open: boolean, manual: boolean): FixtureAction[] {
  if (match.result) {
    return canWrite && match.homePair && match.awayPair && !correctionExpired(match)
      ? [match.result.type === 'WALKOVER' ? 'walkover' : 'result'] : ['view']
  }
  if (!canWrite || !open) return []
  const scoreActions: FixtureAction[] = match.homePair && match.awayPair ? ['result', 'walkover'] : []
  if (match.status === 'UNSCHEDULED') return manual ? ['schedule', ...scoreActions] : scoreActions
  if (match.status === 'SCHEDULED') return [...scoreActions.slice(0, 1), 'schedule', ...scoreActions.slice(1)]
  return match.status === 'IN_PROGRESS' ? scoreActions : []
}

export function actionLabel(kind: FixtureAction, match: FixtureMatch) {
  if (kind === 'schedule') return match.status === 'SCHEDULED' ? 'Reprogramar' : 'Asignar horario'
  if (kind === 'view') return 'Ver resultado'
  if (match.result) return match.result.type === 'WALKOVER' ? 'Corregir walkover' : 'Corregir resultado'
  return kind === 'walkover' ? 'Registrar walkover' : 'Cargar resultado'
}

const zone = 'America/Argentina/Buenos_Aires'
export function scheduleFields(instant: string | null) {
  if (!instant) return { date: '', time: '' }
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(instant))
  const part = (name: string) => parts.find(item => item.type === name)?.value
  return { date: [part('year'), part('month'), part('day')].join('-'), time: [part('hour'), part('minute')].join(':') }
}

export function scheduleInstant(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null
  const parsed = new Date(date + 'T' + time + ':00-03:00')
  if (!Number.isFinite(parsed.valueOf())) return null
  const instant = parsed.toISOString()
  const local = scheduleFields(instant)
  return local.date === date && local.time === time ? instant : null
}

export function scheduleLabel(instant: string) {
  const date = new Date(instant)
  const parts = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: zone })
    .formatToParts(date)
  return {
    date: parts.filter(part => part.type !== 'literal').map(part => part.value).join(' '),
    time: scheduleFields(instant).time + ' hs',
  }
}

export type ScoreDraft = { home: string; away: string; homeTiebreak: string; awayTiebreak: string }
export function initialScores(match: FixtureMatch, mode: ThirdSetMode) {
  return [0, 1, 2].map(index => {
    const set = match.result?.sets[index]
    const superTiebreak = index === 2 && mode === 'SUPER_TIEBREAK'
    return {
      home: String((superTiebreak ? set?.homeTiebreak : set?.homeGames) ?? ''),
      away: String((superTiebreak ? set?.awayTiebreak : set?.awayGames) ?? ''),
      homeTiebreak: superTiebreak ? '' : String(set?.homeTiebreak ?? ''),
      awayTiebreak: superTiebreak ? '' : String(set?.awayTiebreak ?? ''),
    }
  })
}

export function showsTiebreak(set: ScoreDraft) {
  return (set.home === '7' && set.away === '6') || (set.home === '6' && set.away === '7')
}

function parseScore(value: string) {
  return /^\d+$/.test(value) && Number(value) <= 2147483647 ? Number(value) : null
}

export function resultScores(drafts: ScoreDraft[], mode: ThirdSetMode): MatchScore[] | null {
  const sets: MatchScore[] = []
  for (const [index, draft] of drafts.entries()) {
    if (index === 2 && !draft.home && !draft.away) break
    const home = parseScore(draft.home)
    const away = parseScore(draft.away)
    if (home == null || away == null) return null
    if (index === 2 && mode === 'SUPER_TIEBREAK') {
      sets.push({ homeGames: null, awayGames: null, homeTiebreak: home, awayTiebreak: away })
      continue
    }
    const withTiebreak = showsTiebreak(draft) && Boolean(draft.homeTiebreak || draft.awayTiebreak)
    const homeTiebreak = withTiebreak ? parseScore(draft.homeTiebreak) : null
    const awayTiebreak = withTiebreak ? parseScore(draft.awayTiebreak) : null
    if (withTiebreak && (homeTiebreak == null || awayTiebreak == null)) return null
    sets.push({ homeGames: home, awayGames: away, homeTiebreak, awayTiebreak })
  }
  return sets
}

export const invalidScore = 'Revisá los sets. El partido es al mejor de 3 y el marcador debe coincidir con la pareja ganadora.'
export const windowClosed = 'Pasaron más de 24 horas. Este resultado ya no se puede corregir.'

export function matchError(error: unknown) {
  switch (errorCode(error)) {
    case 'MATCH_INVALID_SCORE': return invalidScore
    case 'MATCH_RESULT_CORRECTION_WINDOW_CLOSED': return windowClosed
    case 'RESULT_DEPENDENT_MATCH_LOCKED': return 'La corrección cambiaría un cruce que ya empezó o terminó. Se conservó el resultado original.'
    case 'MATCH_INVALID_EVENT_COURT': return 'Elegí una sede y una cancha activas asignadas al evento.'
    case 'MATCH_RESULT_ALREADY_RECORDED':
    case 'MATCH_RESULT_NOT_CORRECTABLE':
    case 'MATCH_NOT_RECORDABLE':
    case 'MATCH_NOT_SCHEDULABLE':
    case 'MATCH_FIXTURE_CLOSED':
    case 'MATCH_REQUIRES_MANUAL_SCHEDULING': return 'El partido ya no admite esta acción. Cerrá el formulario y actualizá el fixture.'
    case 'MATCH_INVALID_WINNER': return 'Elegí una pareja del partido.'
    default: return 'No pudimos guardar el cambio. Volvé a intentar.'
  }
}

export function fixtureReadDenied(error: unknown) {
  return !!error && typeof error === 'object' && 'status' in error && (error.status === 401 || error.status === 403)
}


/** Match numbers are consecutive across knockout rounds. BYE rows are omitted by the fixture API. */
export function bracketLayout(
  rounds: ReturnType<typeof roundsFor>,
  { slotHeight = 244, anchor = 82, connectorWidth = 40, cornerRadius = 0 } = {},
) {
  const final = rounds.at(-1)?.matches.at(-1)
  const lastRound = final?.roundNumber ?? 1
  const lastNumber = final?.matchNumber ?? 0
  const layouts = rounds.map(round => {
    const groupSize = 2 ** (round.number - 1)
    const firstNumber = lastNumber - (2 ** (lastRound - round.number + 1) - 2)
    return {
      ...round,
      matches: round.matches.map(match => {
        const index = match.matchNumber - firstNumber
        return { match, top: (index * groupSize + (groupSize - 1) / 2) * slotHeight, parent: Math.floor(index / 2) }
      }),
      firstNumber,
    }
  })
  const height = Math.max(0, ...layouts.flatMap(round => round.matches.map(item => item.top + slotHeight)))
  return {
    height,
    rounds: layouts.map((round, index) => {
      const next = layouts[index + 1]
      const destinations = new Map(next?.number === round.number + 1
        ? next.matches.map(item => [item.match.matchNumber - next.firstNumber, item.top])
        : undefined)
      const connectors = round.matches.flatMap(item => {
        const destination = destinations.get(item.parent)
        if (destination == null) return []
        const start = item.top + anchor
        const end = destination + anchor
        const fork = connectorWidth / 2
        const radius = Math.min(cornerRadius, fork, Math.abs(end - start) / 2)
        const direction = Math.sign(end - start)
        if (!radius) return [`M0 ${start} H${fork} V${end} H${connectorWidth}`]
        return [`M0 ${start} H${fork - radius} Q${fork} ${start} ${fork} ${start + direction * radius} V${end} H${connectorWidth}`]
      })
      return { ...round, connectors }
    }),
  }
}
