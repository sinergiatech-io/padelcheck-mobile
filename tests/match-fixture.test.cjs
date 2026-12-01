const assert = require('node:assert/strict')
const { test } = require('node:test')
const {
  actionsFor, bracketLayout, correctionExpired, initialScores, resultScores, roundsFor, scheduleFields, scheduleInstant,
} = require(process.env.MATCH_FIXTURE_TEST_MODULE)

const homePair = { id: 'home' }
const awayPair = { id: 'away' }
const game = (homeGames, awayGames, homeTiebreak = null, awayTiebreak = null) =>
  ({ homeGames, awayGames, homeTiebreak, awayTiebreak })
const draft = (home = '', away = '', homeTiebreak = '', awayTiebreak = '') =>
  ({ home, away, homeTiebreak, awayTiebreak })

test('sets preserve score orientation and represent the deciding super tie-break as points only', () => {
  const scores = [draft('7', '6', '8', '6'), draft('4', '6'), draft('8', '10')]
  const sets = resultScores(scores, 'SUPER_TIEBREAK')
  assert.deepEqual(sets, [game(7, 6, 8, 6), game(4, 6), game(null, null, 8, 10)])
  assert.deepEqual(initialScores({ result: { sets } }, 'SUPER_TIEBREAK'), scores)
  assert.deepEqual(resultScores([draft('6', '4'), draft('6', '1'), draft()], 'NORMAL_SET'),
    [game(6, 4), game(6, 1)])
  assert.deepEqual(resultScores([draft('6', '4'), draft('4', '6'), draft('6', '2')], 'NORMAL_SET'),
    [game(6, 4), game(4, 6), game(6, 2)])
  assert.equal(resultScores([draft('7', '6', '7'), draft('6', '0'), draft()], 'NORMAL_SET'), null)
})

test('correction keeps the result type and includes the exact end of the 24-hour window', () => {
  const finishedAt = new Date(Date.now() - 23 * 60 * 60 * 1000).toISOString()
  const match = { homePair, awayPair, finishedAt, status: 'WALKOVER', result: { type: 'WALKOVER' } }
  const end = Date.parse(finishedAt) + 24 * 60 * 60 * 1000
  assert.equal(correctionExpired(match, end), false)
  assert.equal(correctionExpired(match, end + 1), true)
  assert.deepEqual(actionsFor(match, true, false, false), ['walkover'])
  assert.deepEqual(actionsFor(match, false, false, false), ['view'])
  assert.deepEqual(actionsFor({ status: 'UNSCHEDULED', homePair, awayPair }, true, true, true),
    ['schedule', 'result', 'walkover'])
  assert.deepEqual(actionsFor({ status: 'UNSCHEDULED', homePair }, true, true, false), [])
})

test('schedule uses the event timezone and rejects invalid calendar dates', () => {
  assert.equal(scheduleInstant('2026-12-02', '22:15'), '2026-12-03T01:15:00.000Z')
  assert.deepEqual(scheduleFields('2026-12-03T01:15:00Z'), { date: '2026-12-02', time: '22:15' })
  assert.equal(scheduleInstant('2026-02-31', '10:00'), null)
})

test('omitted BYEs do not shift a visible match to the wrong branch', () => {
  const match = (roundNumber, matchNumber) => ({ stageType: 'ELIMINATION', roundNumber, matchNumber })
  const rounds = bracketLayout(roundsFor([match(1, 12), match(1, 13), match(2, 14), match(2, 15), match(3, 16)])).rounds
  assert.equal(rounds[0].name, 'Cuartos de final')
  assert.ok(rounds[0].matches.every(item => item.parent === 1))
  assert.ok(rounds[0].connectors.every(connector => connector.endsWith('V692 H40')))
})

test('a playable match beside a BYE connects to its own semifinal in the player bracket', () => {
  const match = (roundNumber, matchNumber) => ({ stageType: 'ELIMINATION', roundNumber, matchNumber })
  const rounds = roundsFor([match(3, 16), match(1, 13), match(2, 15), match(2, 14), match(1, 11)])
  const layout = bracketLayout(rounds, { slotHeight: 188, anchor: 86, connectorWidth: 89, cornerRadius: 16 })
  assert.deepEqual(layout.rounds[0].matches.map(({ top, parent }) => [top, parent]), [[188, 0], [564, 1]])
  assert.deepEqual(layout.rounds[0].connectors, [
    'M0 274 H28.5 Q44.5 274 44.5 258 V180 H89',
    'M0 650 H28.5 Q44.5 650 44.5 634 V556 H89',
  ])
})
