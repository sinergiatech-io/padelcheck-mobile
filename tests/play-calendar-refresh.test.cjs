const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync, existsSync } = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const ts = require('typescript')

const root = path.join(__dirname, '..')

/** Compiles an app TS/TSX file to CommonJS, resolving `@/` and relative imports; `mocks` replaces modules by request. */
function load(file, mocks = {}, cache = new Map()) {
  if (cache.has(file)) return cache.get(file).exports
  const { outputText } = ts.transpileModule(readFileSync(path.join(root, file), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  })
  const mod = new Module(path.join(root, file))
  mod.filename = mod.id
  mod.paths = Module._nodeModulePaths(root)
  cache.set(file, mod)
  const resolve = request => {
    const base = request.startsWith('@/') ? 'src/' + request.slice(2) : path.join(path.dirname(file), request)
    return ['.ts', '.tsx'].map(ext => base + ext).find(candidate => existsSync(path.join(root, candidate)))
  }
  const originalLoad = Module._load
  Module._load = (request, parent, ...rest) => {
    if (parent !== mod) return originalLoad(request, parent, ...rest)
    if (request in mocks) return mocks[request]
    if (request.startsWith('@/') || request.startsWith('.')) return load(resolve(request), mocks, cache)
    return originalLoad(request, parent, ...rest)
  }
  try { mod._compile(outputText, mod.filename) } finally { Module._load = originalLoad }
  return mod.exports
}

const model = load('src/features/club/events/tournament-generation.ts')
const { initialChoice, settleChoice, retryChoice, pickMode, needsCalendarRefresh, incompleteNote } = model
const event = (playCalendarStatus, playCalendarPreset = 'WEEKEND') => ({ playCalendarStatus, playCalendarPreset })

test('an INCOMPLETE preset calendar is checked on open, without a selection', () => {
  for (const preset of ['WEEKEND', 'WEEKDAYS', 'FULL_RANGE']) {
    assert.equal(needsCalendarRefresh(event('INCOMPLETE', preset)), true)
    assert.deepEqual(initialChoice(event('INCOMPLETE', preset)), { check: 'checking', mode: null, picked: false })
  }
})

test('already COMPLETE skips the refresh and preselects automatic scheduling', () => {
  assert.equal(needsCalendarRefresh(event('COMPLETE')), false)
  assert.deepEqual(initialChoice(event('COMPLETE')), { check: 'complete', mode: 'AUTO', picked: false })
})

test('CUSTOM (or no preset) skips the refresh: stays incomplete with manual preselected', () => {
  for (const preset of ['CUSTOM', null]) {
    assert.equal(needsCalendarRefresh(event('INCOMPLETE', preset)), false)
    assert.deepEqual(initialChoice(event('INCOMPLETE', preset)), { check: 'incomplete', mode: 'MANUAL', picked: false })
  }
  assert.match(incompleteNote(event('INCOMPLETE', 'CUSTOM')), /personalizado/)
  assert.equal(incompleteNote(event('INCOMPLETE')), 'El calendario sigue incompleto: hay días del evento sin horario configurado en el club.')
})

test('checking -> COMPLETE enables and preselects automatic scheduling', () => {
  const next = settleChoice(initialChoice(event('INCOMPLETE')), event('COMPLETE'))
  assert.deepEqual(next, { check: 'complete', mode: 'AUTO', picked: false })
})

test('checking -> still INCOMPLETE disables automatic and preselects manual so «Generar» is usable', () => {
  const next = settleChoice(initialChoice(event('INCOMPLETE')), event('INCOMPLETE'))
  assert.deepEqual(next, { check: 'incomplete', mode: 'MANUAL', picked: false })
})

test('checking -> error preselects manual; «Reintentar» checks again and can end COMPLETE with automatic', () => {
  const failed = settleChoice(initialChoice(event('INCOMPLETE')), 'error')
  assert.deepEqual(failed, { check: 'error', mode: 'MANUAL', picked: false })
  const retrying = retryChoice(failed)
  assert.deepEqual(retrying, { check: 'checking', mode: 'MANUAL', picked: false })
  assert.deepEqual(settleChoice(retrying, event('COMPLETE')), { check: 'complete', mode: 'AUTO', picked: false })
  assert.deepEqual(settleChoice(retrying, 'error'), failed)
})

test('a manual pick made while checking is preserved when the calendar turns COMPLETE', () => {
  const checking = initialChoice(event('INCOMPLETE'))
  const manual = pickMode(checking, 'MANUAL')
  assert.deepEqual(manual, { check: 'checking', mode: 'MANUAL', picked: true })
  assert.deepEqual(settleChoice(manual, event('COMPLETE')), { check: 'complete', mode: 'MANUAL', picked: true })
})

test('automatic cannot be picked until the calendar is complete', () => {
  for (const check of ['checking', 'incomplete', 'error']) {
    const choice = { check, mode: 'MANUAL', picked: false }
    assert.equal(pickMode(choice, 'AUTO'), choice)
  }
  assert.equal(pickMode({ check: 'complete', mode: 'MANUAL', picked: true }, 'AUTO').mode, 'AUTO')
})

test('refreshPlayCalendar posts to the club event play-calendar/refresh endpoint', async () => {
  const calls = []
  const apiClient = new Proxy({}, { get: (_, method) => (...args) => { calls.push([method, ...args]); return Promise.resolve({ id: 'e 1' }) } })
  const { clubEvents } = load('src/features/club/events/event-api.ts', { '@/lib/api-client': { apiClient } })
  assert.deepEqual(await clubEvents.refreshPlayCalendar('c/1', 'e 1'), { id: 'e 1' })
  assert.equal(calls[0][0], 'post')
  assert.equal(calls[0][1], '/clubs/c%2F1/events/e%201/play-calendar/refresh')
})

const option = readFileSync(path.join(root, 'src/features/club/events/AutoSchedulingOption.tsx'), 'utf8')
const dialog = readFileSync(path.join(root, 'src/features/club/events/TournamentGenerationDialog.tsx'), 'utf8')

test('checking shows the lime brand loader with the copy and no selectable radio', () => {
  const checking = option.slice(option.indexOf("check === 'checking'"), option.indexOf('const failed'))
  assert.match(checking, /<ActivityIndicator size="small" color="#c9cf38"/)
  assert.match(checking, /calendarChecking/)
  assert.doesNotMatch(checking, /onPress/)
  assert.match(checking, /disabled: true, busy: true/)
})

test('incomplete and error are disabled with the inline note; only error offers «Reintentar»', () => {
  const rest = option.slice(option.indexOf('const failed'))
  assert.match(rest, /disabled: true/)
  assert.match(rest, /failed \? calendarCheckFailed : incompleteNote/)
  assert.match(rest, /\{failed && <Pressable accessibilityRole="button" accessibilityLabel="Reintentar"[^>]*onPress=\{retry\}/)
})

test('the dialog renders the automatic option from the check and drops the duplicated bottom warning', () => {
  assert.match(dialog, /<AutoSchedulingOption check=\{check\}/)
  assert.match(dialog, /schedulingOptions\.slice\(1\)/)
  assert.doesNotMatch(dialog, /calendarRequired/)
})
