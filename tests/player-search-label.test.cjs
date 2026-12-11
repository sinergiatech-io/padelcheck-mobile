const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const ts = require('typescript')

const root = path.join(__dirname, '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

/** Compiles a TS source file of the app to CommonJS. */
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

const { formatPlayerSearchCategory, formatPlayerSearchLabel, withPlayerSearchCategory } = load('src/lib/player-search-label.ts')

test('Caballeros muestra «Cab» y la categoría', () => {
  assert.equal(formatPlayerSearchCategory({ gender: 'MALE', baseCategoryName: '6ta' }), 'Cab 6ta')
})

test('Damas muestra «Dam» y la categoría', () => {
  assert.equal(formatPlayerSearchCategory({ gender: 'FEMALE', baseCategoryName: '6ta' }), 'Dam 6ta')
})

test('sin sexo, OTHER o un valor desconocido muestra solo la categoría', () => {
  for (const gender of [null, undefined, 'OTHER', 'XYZ']) {
    assert.equal(formatPlayerSearchCategory({ gender, baseCategoryName: '6ta' }), '6ta', String(gender))
  }
})

test('sin categoría no hay sufijo, sea cual sea el sexo', () => {
  for (const baseCategoryName of [null, undefined, '', '   ']) {
    for (const gender of ['MALE', 'FEMALE', 'OTHER', null]) {
      assert.equal(formatPlayerSearchCategory({ gender, baseCategoryName }), '')
    }
  }
})

test('recorta los espacios de la categoría', () => {
  assert.equal(formatPlayerSearchCategory({ gender: 'MALE', baseCategoryName: '  6ta ' }), 'Cab 6ta')
  assert.equal(formatPlayerSearchCategory({ gender: null, baseCategoryName: ' 6ta ' }), '6ta')
})

test('el nombre lleva « - » solo cuando hay categoría', () => {
  assert.equal(withPlayerSearchCategory('Prueba 6ta Cab 06', 'Cab 6ta'), 'Prueba 6ta Cab 06 - Cab 6ta')
  assert.equal(withPlayerSearchCategory('Prueba 6ta Cab 06', ''), 'Prueba 6ta Cab 06')
})

test('etiqueta completa del resultado de búsqueda', () => {
  const base = { firstName: 'Prueba 6ta', lastName: 'Cab 06' }
  assert.equal(formatPlayerSearchLabel({ ...base, gender: 'MALE', baseCategoryName: '6ta' }), 'Prueba 6ta Cab 06 - Cab 6ta')
  assert.equal(formatPlayerSearchLabel({ firstName: 'Ana', lastName: 'Pérez', gender: 'FEMALE', baseCategoryName: '6ta' }), 'Ana Pérez - Dam 6ta')
  assert.equal(formatPlayerSearchLabel({ ...base, gender: 'OTHER', baseCategoryName: '6ta' }), 'Prueba 6ta Cab 06 - 6ta')
  assert.equal(formatPlayerSearchLabel({ ...base, gender: 'MALE', baseCategoryName: null }), 'Prueba 6ta Cab 06')
  assert.equal(formatPlayerSearchLabel({ firstName: ' Ana ', lastName: '', gender: 'FEMALE', baseCategoryName: '7ma' }), 'Ana - Dam 7ma')
})

test('el buscador de la inscripción del club usa la etiqueta en los resultados y la categoría en la tarjeta elegida', () => {
  const source = read('src/features/club/events/DivisionRegistration.tsx')
  assert.match(source, /from '@\/lib\/player-search-label'/)
  assert.match(source, /formatPlayerSearchLabel\(item\)/)
  assert.match(source, /formatPlayerSearchCategory\(player\)/)
})

test('el buscador de compañero conserva sexo y categoría de /players/search', () => {
  const source = read('src/features/events/hooks/use-partner-search.ts')
  assert.match(source, /from '@\/lib\/player-search-label'/)
  assert.match(source, /category: formatPlayerSearchCategory\(item\)/)
  assert.match(read('src/features/events/types.ts'), /category\?: string/)
})

test('el modal de inscripción del jugador muestra la categoría en los resultados y en la tarjeta elegida', () => {
  const source = read('src/features/events/components/EnrollmentModal.tsx')
  assert.match(source, /withPlayerSearchCategory\(player\.name, player\.category \?\? ''\)/)
  assert.match(source, /player\.category \?/)
})
