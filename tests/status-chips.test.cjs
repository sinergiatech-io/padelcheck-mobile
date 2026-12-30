const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync, existsSync } = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const ts = require('typescript')

const root = path.join(__dirname, '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

function load(file) {
  const { outputText } = ts.transpileModule(read(file), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
  })
  const mod = new Module(path.join(root, file))
  mod.filename = mod.id
  mod.paths = Module._nodeModulePaths(root)
  mod._compile(outputText, mod.filename)
  return mod.exports
}

const STATUSES = ['DRAFT', 'PUBLISHED', 'INSCRIPTION_OPEN', 'INSCRIPTION_CLOSED', 'IN_PROGRESS', 'FINISHED', 'CANCELLED']
// Paleta del detalle (KAN-58) + Borrador y Cancelado del hub del club. Igual que en padelcheck-fe.
const EXPECTED = {
  DRAFT: ['Borrador', '#adadad'],
  PUBLISHED: ['Publicado', '#b5ebcd'],
  INSCRIPTION_OPEN: ['Inscripciones abiertas', '#c9cf38'],
  INSCRIPTION_CLOSED: ['Inscripciones cerradas', '#f7ad36'],
  IN_PROGRESS: ['Torneo en curso', '#6298f8'],
  FINISHED: ['Finalizado', '#e0dfe0'],
  CANCELLED: ['Cancelado', '#f56868'],
}
const SHARED = 'src/features/events/event-status-chip.ts'

test('existe una única fuente compartida de chips de estado', () => {
  assert.ok(existsSync(path.join(root, SHARED)), SHARED + ' debe existir')
})

test('la fuente compartida usa la paleta del detalle y un texto por estado', () => {
  const { getEventStatusChip } = load(SHARED)
  for (const s of STATUSES) {
    const chip = getEventStatusChip(s)
    assert.equal(chip.label, EXPECTED[s][0], s)
    assert.equal(chip.backgroundColor, EXPECTED[s][1], s)
  }
  assert.equal(getEventStatusChip('IN_PROGRESS').backgroundColor, '#6298f8', 'En curso azul')
  assert.equal(getEventStatusChip('FINISHED').backgroundColor, '#e0dfe0', 'Finalizado gris')
})

test('EventCard (listados y detalles de jugador, público y hub del club) usa la fuente compartida', () => {
  const card = read('src/features/events/components/EventCard.tsx')
  assert.match(card, /getEventStatusChip\(event\.status\)/)
  assert.match(card, /backgroundColor: chip\.backgroundColor/)
  assert.match(card, /\{chip\.label\}/)
  assert.doesNotMatch(card, /badgeVariant|badgeLabel|detailBadgeStyles|hubBadge|'Cerrado'/)
})

test('Mis torneos y Resultados oficiales usan la fuente compartida', () => {
  for (const f of ['src/features/my-tournaments/components/MyTournamentCard.tsx', 'src/features/player-profile/ProfileScreen.tsx']) {
    const s = read(f)
    assert.match(s, /getEventStatusChip\(/, f)
    assert.doesNotMatch(s, /statusBadgeVariant|function statusLabel|'Cerrado'/, f)
  }
})

test('el listado de Eventos del club usa la fuente compartida y no su mapeo propio', () => {
  const s = read('src/features/club/events/ClubEventsScreen.tsx')
  assert.match(s, /backgroundColor: getEventStatusChip\(event\.status\)\.backgroundColor/)
  assert.match(s, /\{getEventStatusChip\(event\.status\)\.label\}/)
  assert.doesNotMatch(s, /openBadge/)
})

test('los textos de estado que no son chips también dicen «Torneo en curso»', () => {
  const { statusLabels } = load('src/features/club/events/event-model.ts')
  for (const s of STATUSES) assert.equal(statusLabels[s], EXPECTED[s][0], s)
})
