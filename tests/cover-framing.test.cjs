const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const ts = require('typescript')

const root = path.join(__dirname, '..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')

function loadModule(file) {
  const { outputText } = ts.transpileModule(read(file), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
  })
  const mod = new Module(path.join(root, file.replace(/\.ts$/, '.cjs')))
  mod.filename = mod.id
  mod.paths = Module._nodeModulePaths(root)
  mod._compile(outputText, mod.filename)
  return mod.exports
}

const model = loadModule('src/features/club/profile/club-profile-model.ts')
const frame = { width: 370, height: 184 }
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' != ' + b)

test('la portada se ubica como object-position 50+offset y escala desde ese mismo punto', () => {
  const tall = { width: 900, height: 1600 }
  const center = model.coverFramingLayout({ offsetX: 0, offsetY: 0, scale: 1 }, tall, frame)
  const h = 1600 * 370 / 900
  near(center.image.width, 370)
  near(center.image.height, h)
  near(center.image.top, (184 - h) / 2)
  assert.equal(center.origin, '50% 50%')
  const bottom = model.coverFramingLayout({ offsetX: 0, offsetY: 50, scale: 2 }, tall, frame)
  near(bottom.image.top, 184 - h)
  assert.equal(bottom.origin, '50% 100%')
  assert.equal(bottom.scale, 2)
  const top = model.coverFramingLayout({ offsetX: -50, offsetY: -50, scale: 1 }, tall, frame)
  near(top.image.top, 0)
  assert.equal(top.origin, '0% 0%')
  assert.equal('translateX' in bottom.image, false)
})

test('en los extremos la imagen sigue cubriendo el marco (sin fondo visible)', () => {
  for (const natural of [{ width: 900, height: 1600 }, { width: 2400, height: 800 }, { width: 1600, height: 800 }]) {
    for (const scale of [1, 2, 3]) {
      for (const ox of [-50, 0, 50]) for (const oy of [-50, 0, 50]) {
        const l = model.coverFramingLayout({ offsetX: ox, offsetY: oy, scale }, natural, frame)
        // rectángulo de la imagen escalado desde el origen
        const ox0 = frame.width * model.coverPosition(ox) / 100
        const oy0 = frame.height * model.coverPosition(oy) / 100
        const left = ox0 + (l.image.left - ox0) * scale
        const top = oy0 + (l.image.top - oy0) * scale
        const right = ox0 + (l.image.left + l.image.width - ox0) * scale
        const bottom = oy0 + (l.image.top + l.image.height - oy0) * scale
        assert.ok(left <= 1e-6 && top <= 1e-6 && right >= frame.width - 1e-6 && bottom >= frame.height - 1e-6,
          JSON.stringify({ natural, scale, ox, oy, left, top, right, bottom }))
      }
    }
  }
})

test('el logo conserva su transformación anterior', () => {
  const t = model.framedTransform({ offsetX: 10, offsetY: -5, scale: 1.5 }, 64, 64)
  assert.deepEqual(t, [{ translateX: 6.4 }, { translateY: -3.2 }, { scale: 1.5 }])
  const img = read('src/features/club/profile/FramedImage.tsx')
  assert.match(img, /framedTransform\(framingValue, size\.width, size\.height\)/)
})

test('el sobrante y el arrastre siguen la misma cuenta que la web', () => {
  const tall = model.coverOverflow({ width: 900, height: 1600 }, frame, 1)
  near(tall.y, 1600 * 370 / 900 - 184)
  near(tall.x, 0)
  assert.equal(model.dragCoverOffset(0, 50, 200), -25)
  assert.equal(model.dragCoverOffset(0, -50, 200), 25)
  assert.equal(model.dragCoverOffset(40, -100, 200), 50)
  assert.equal(model.dragCoverOffset(10, 80, 0), 10)
})

test('el editor de portada permite arrastrar y muestra la ayuda', () => {
  const screen = read('src/features/club/profile/ClubInfoScreen.tsx')
  assert.match(screen, /onDrag=\{aspect === 'cover'/)
  assert.match(screen, /Arrastrá la imagen para elegir qué parte se ve/)
  assert.match(read('src/features/club/profile/FramedImage.tsx'), /PanResponder\.create/)
})
