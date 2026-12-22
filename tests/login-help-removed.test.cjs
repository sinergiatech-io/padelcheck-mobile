const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const path = require('node:path')

// El login no muestra «Ayuda y soporte». La ayuda sigue disponible con sesión iniciada
// desde el menú de cuenta, y la ruta /help se mantiene.
const root = path.join(__dirname, '..')
const read = file => readFileSync(path.join(root, file), 'utf8')
const loginFile = 'app/(public)/login.tsx'
const login = read(loginFile)

test('el login no muestra «Ayuda y soporte»', () => {
  assert.ok(!login.includes('Ayuda y soporte'), loginFile + ' muestra «Ayuda y soporte»')
})

test('el login no navega a /help', () => {
  assert.ok(!/router\.push\(\s*['"]\/help['"]/.test(login), loginFile + ' navega a /help')
})

test('el login sigue mostrando «Continuar como invitado»', () => {
  assert.ok(login.includes('Continuar como invitado'))
})

test('con sesión iniciada, el menú de cuenta sigue llevando a «Ayuda y soporte»', () => {
  const menu = read('src/features/auth/ClubAccountButton.tsx')
  assert.match(menu, /router\.push\('\/help'\)[^\n]*>Ayuda y soporte<\/Text>/)
})

test('la ruta /help sigue existiendo', () => {
  assert.match(read('app/help.tsx'), /<HelpScreen \/>/)
})
