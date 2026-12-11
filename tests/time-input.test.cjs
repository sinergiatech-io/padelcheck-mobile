const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const ts = require('typescript')

const root = path.join(__dirname, '..')

/** Compiles a TS source file of the app to CommonJS. */
function load(file) {
  const { outputText } = ts.transpileModule(readFileSync(path.join(root, file), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
  })
  const mod = new Module(path.join(root, file))
  mod.filename = mod.id
  mod.paths = Module._nodeModulePaths(root)
  mod._compile(outputText, mod.filename)
  return mod.exports
}

const { formatTimeInput } = load('src/lib/time-input.ts')

/** Types the characters one by one, as a user (or soft keyboard) would, returning every value the field shows. */
function typing(chars, start = '') {
  const shown = []
  let value = start
  for (const ch of chars) {
    value = formatTimeInput(value + ch, value)
    shown.push(value)
  }
  return shown
}

/** Presses Backspace `times` times at the end of the field. */
function backspaces(start, times) {
  const shown = []
  let value = start
  for (let i = 0; i < times; i++) {
    value = formatTimeInput(value.slice(0, -1), value)
    shown.push(value)
  }
  return shown
}

test('typing digits inserts the colon as the hour is completed', () => {
  assert.deepEqual(typing('1900'), ['1', '19:', '19:0', '19:00'])
  assert.deepEqual(typing('2230'), ['2', '22:', '22:3', '22:30'])
  assert.deepEqual(typing('0900'), ['0', '09:', '09:0', '09:00'])
  assert.deepEqual(typing('0000'), ['0', '00:', '00:0', '00:00'])
})

test('a first digit of 3-9 is a one-digit hour and is padded', () => {
  assert.deepEqual(typing('930'), ['09:', '09:3', '09:30'])
  assert.equal(formatTimeInput('930'), '09:30')
  assert.equal(formatTimeInput('9'), '09:')
  assert.equal(formatTimeInput('93'), '09:3')
})

test('typing the colon by hand is accepted and a one-digit hour is padded', () => {
  assert.deepEqual(typing('9:30'), ['09:', '09:', '09:3', '09:30'])
  assert.deepEqual(typing('19:00'), ['1', '19:', '19:', '19:0', '19:00'])
  assert.equal(formatTimeInput('9:30'), '09:30')
  assert.equal(formatTimeInput('1:5'), '01:5')
})

test('backspace deletes cleanly and never re-inserts the colon', () => {
  assert.deepEqual(backspaces('19:00', 6), ['19:0', '19:', '19', '1', '', ''])
  assert.deepEqual(backspaces('09:30', 5), ['09:3', '09:', '09', '0', ''])
  assert.deepEqual(backspaces('22:30', 3), ['22:3', '22:', '22'])
})

test('paste is normalized', () => {
  for (const pasted of ['1900', '19:00', '19.00', '1900hs', ' 19:00', '19-00']) {
    assert.equal(formatTimeInput(pasted), '19:00', JSON.stringify(pasted))
  }
  assert.equal(formatTimeInput('9:30'), '09:30')
  assert.equal(formatTimeInput('930'), '09:30')
  assert.equal(formatTimeInput('22:30'), '22:30')
})

test('closing at end of day (24:00) is preserved', () => {
  assert.deepEqual(typing('2400'), ['2', '24:', '24:0', '24:00'])
  assert.equal(formatTimeInput('24:00'), '24:00')
  assert.equal(formatTimeInput('2400'), '24:00')
})

test('range validation is left to the schedule validation', () => {
  assert.equal(formatTimeInput('2500'), '25:00')
  assert.equal(formatTimeInput('1975'), '19:75')
})

test('input is capped at four digits and junk is stripped', () => {
  assert.equal(formatTimeInput('190012'), '19:00')
  assert.equal(formatTimeInput('19:0012'), '19:00')
  assert.equal(formatTimeInput('abc'), '')
  assert.equal(formatTimeInput(':'), '')
  assert.equal(formatTimeInput(''), '')
})

test('the output of a full value is stable (idempotent)', () => {
  for (const value of ['', '1', '19:', '19:0', '19:00', '09:30', '24:00', '25:00']) {
    assert.equal(formatTimeInput(value, value), value, JSON.stringify(value))
  }
})

test('the schedule screen formats Apertura and Cierre with the helper', () => {
  const screen = readFileSync(path.join(root, 'src/features/club/profile/ClubSportSettingsScreen.tsx'), 'utf8')
  assert.match(screen, /import \{ formatTimeInput \} from '@\/lib\/time-input'/)
  assert.match(screen, /open: formatTimeInput\(openTime, item\.open\)/, 'Apertura formats with the previous slot value')
  assert.match(screen, /close: formatTimeInput\(close, item\.close\)/, 'Cierre formats with the previous slot value')
  const inputs = screen.match(/<TextInput value=\{interval\.(?:open|close)\}[^>]*>/g) ?? []
  assert.equal(inputs.length, 2, 'both time inputs exist')
  for (const input of inputs) {
    assert.match(input, /maxLength=\{5\}/)
    assert.match(input, /keyboardType="number-pad"/)
  }
})
