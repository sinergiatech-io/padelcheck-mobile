const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { test } = require('node:test')
const vm = require('node:vm')
const ts = require('typescript')

const source = readFileSync(join(__dirname, '../src/components/ui/skeleton.tsx'), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
})

function mount() {
  const signals = []
  const preference = Promise.withResolvers()
  let change, unmount, config
  const bindings = {
    react: { useState: init => [init()], useEffect: effect => { unmount = effect() } },
    'react/jsx-runtime': { jsx: (_, props) => props },
    nativewind: { cssInterop: component => component },
    'react-native': {
      AccessibilityInfo: {
        isReduceMotionEnabled: () => preference.promise,
        addEventListener: (event, listener) => {
          assert.equal(event, 'reduceMotionChanged')
          change = listener
          return { remove: () => signals.push('remove') }
        },
      },
      Animated: {
        View: 'view',
        Value: class {
          interpolate(ranges) { return ranges }
          setValue(value) { signals.push(value) }
        },
        timing: (_, options) => { config = options },
        loop: () => ({ start: () => signals.push('start'), stop: () => signals.push('stop'), reset: () => signals.push(0) }),
      },
      Easing: { bezier: () => t => t },
    },
  }
  const exports = {}
  vm.runInNewContext(outputText, { exports, require: name => bindings[name] })
  const props = exports.Skeleton({ accessibilityLabel: 'Cargando eventos', className: 'gap-4' })
  return { signals, preference, change, unmount, config, props }
}

test('the skeleton starts static, then uses one non-interacting native opacity loop', async () => {
  const { signals, preference, config, props } = mount()
  assert.deepEqual(signals, [])
  preference.resolve(false)
  await preference.promise
  assert.deepEqual(signals, ['start'])
  assert.equal(config.duration, 2000)
  assert.equal(config.useNativeDriver, true)
  assert.equal(config.isInteraction, false)
  assert.equal(props.accessibilityLabel, 'Cargando eventos')
  assert.equal(props.className, 'gap-4')
  assert.equal(JSON.stringify(props.style[1].opacity.outputRange), '[1,0.5,1]')
})

test('a live reduced-motion change stops the pulse, resets opacity, and can re-enable it', async () => {
  const { signals, preference, change, unmount } = mount()
  preference.resolve(true)
  await preference.promise
  assert.deepEqual(signals, [])
  change(false)
  change(false)
  change(true)
  change(false)
  assert.deepEqual(signals, ['start', 'stop', 0, 'start'])
  unmount()
  assert.deepEqual(signals.slice(-3), ['remove', 'stop', 0])
})

test('a stale or unavailable initial setting never starts a pulse against the preference', async () => {
  const a = mount()
  a.change(true)
  a.preference.resolve(false)
  await a.preference.promise
  assert.deepEqual(a.signals, [])
  const b = mount()
  b.preference.reject(new Error('Unavailable'))
  await b.preference.promise.catch(() => {})
  assert.deepEqual(b.signals, [])
})

test('a preference that resolves after unmount does not start the animation', async () => {
  const { signals, preference, unmount } = mount()
  unmount()
  preference.resolve(false)
  await preference.promise
  assert.deepEqual(signals, ['remove', 'stop', 0])
})
