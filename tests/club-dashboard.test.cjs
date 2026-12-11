const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const source = readFileSync(path.join(__dirname, '../src/features/club/dashboard/club-dashboard-overview.ts'), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
const chain = { exports: {} }
new Function('module', 'exports', compiled)(chain, chain.exports)
const { dashboardDate, dashboardMatchStage, dashboardMatchTime, summarizeEvents } = chain.exports

const event = (id, status, startDate, endDate = startDate) => ({id, status, startDate, endDate})

test('operational priority ignores finished and cancelled events and stale upcoming dates', () => {
  const entries = [
    event('old','IN_PROGRESS','2026-12-01'),
    event('draft','DRAFT','2026-12-09'),
    event('finished','FINISHED','2026-12-12'),
    event('cancel','CANCELLED','2026-12-12'),
    event('past-public','PUBLISHED','2026-12-11'),
    event('open','INSCRIPTION_OPEN','2026-12-21'),
    event('active','IN_PROGRESS','2026-12-12','2026-12-13'),
  ]
  const summary = summarizeEvents(entries, '2026-12-12')
  assert.equal(summary.featured.id, 'active')
  assert.equal(summary.active.length, 2)
  assert.deepEqual(summary.upcoming.map(item => item.id), ['open'])
  assert.equal(summarizeEvents(entries.filter(item => item.status !== 'IN_PROGRESS'), '2026-12-12').featured.id, 'open')
  assert.equal(summarizeEvents(entries.filter(item => item.status === 'DRAFT'), '2026-12-12').featured.id, 'draft')
})

test('calendar day and time use Argentina instead of browser or UTC midnight', () => {
  assert.equal(dashboardDate(new Date('2026-12-13T01:30:00Z')).day, '2026-12-12')
  assert.equal(dashboardDate(new Date('2026-12-13T03:00:00Z')).day, '2026-12-13')
  assert.equal(dashboardMatchTime('2026-12-12T21:30:00Z'), '18:30')
})

test('round labels are relative to the final, with conservative fallbacks', () => {
  assert.equal(dashboardMatchStage({stageType:'GROUP_STAGE',roundNumber:1,lastRound:2}), 'Zona')
  assert.equal(dashboardMatchStage({stageType:'ELIMINATION',roundNumber:1,lastRound:2}), 'Semifinal')
  assert.equal(dashboardMatchStage({stageType:'ELIMINATION',roundNumber:2,lastRound:2}), 'Final')
  assert.equal(dashboardMatchStage({stageType:'ELIMINATION',roundNumber:null,lastRound:2}), 'Cruce')
})
