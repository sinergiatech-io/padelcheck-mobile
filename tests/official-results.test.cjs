const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

test('Activos abre la categoría y muestra el próximo partido en la card', () => {
  const card = read('src/features/my-tournaments/components/MyTournamentCard.tsx')
  assert.match(card, /myTournamentCategoryPath\(tournament\)/)
  assert.doesNotMatch(card, /results\?active=1/)
  assert.match(card, /Próximo partido/)
})

test('Resultados oficiales muestra la card v3 y la instancia del partido', () => {
  const screen = read('src/features/player-profile/ProfileScreen.tsx')
  assert.match(screen, /title="Resultados oficiales"/)
  assert.doesNotMatch(screen, /Detalle del torneo/)
  assert.match(screen, /Ver cuadro de la categoría/)
  assert.match(screen, /match\.stage/)
  assert.match(screen, /Compañero/)
})
