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

const model = loadModule('src/features/club/events/event-model.ts')
const cover = read('src/features/events/components/EventFlyerCover.tsx')
const image = read('src/features/events/components/EventFlyerImage.tsx')
const viewer = read('src/components/media/FullscreenImageViewer.tsx')
const sharedCard = read('src/features/events/components/EventCard.tsx')
const screen = read('src/features/club/events/ClubEventsScreen.tsx')
const field = read('src/features/club/events/EventFlyerField.tsx')
const saved = { name: 'Copa', startDate: '2026-12-10', endDate: '2026-12-12', playCalendarPreset: 'WEEKEND', venues: [{ id: 'v1' }], courtIds: ['c1'] }

test('the wizard starts from the saved flyer and sends nothing about it when it did not change', () => {
  const draft = model.eventDraft({ ...saved, flyerUrl: '/api/media/clubs/1/event_flyer-a.jpg' })
  assert.equal(draft.flyerUrl, '/api/media/clubs/1/event_flyer-a.jpg')
  const write = model.eventWrite({ ...draft, name: ' Copa ' })
  assert.equal(write.name, 'Copa')
  assert.equal('flyerMediaKey' in write || 'clearFlyer' in write || 'flyerUrl' in write, false)
})

test('upload sends the key; removing a saved flyer clears it; removing an unsaved one sends nothing', () => {
  const uploaded = model.withUploadedFlyer(model.eventDraft({ ...saved, flyerUrl: '/a' }), { mediaKey: 'k', url: '/u' }, 100)
  assert.equal(model.eventWrite(uploaded).flyerMediaKey, 'k')
  assert.equal(model.eventWrite(uploaded).flyerPositionY, 100)
  assert.equal(model.eventWrite(uploaded).clearFlyer, undefined)
  const removed = model.withoutFlyer(model.eventDraft({ ...saved, flyerUrl: '/a' }), { ...saved, flyerUrl: '/a' })
  assert.equal(removed.flyerUrl, null)
  assert.equal(model.eventWrite(removed).clearFlyer, true)
  const created = model.withoutFlyer(model.withUploadedFlyer(model.eventDraft(), { mediaKey: 'k', url: '/u' }), undefined)
  assert.equal('clearFlyer' in model.eventWrite(created) || 'flyerMediaKey' in model.eventWrite(created), false)
})

test('flyer files: PNG, JPEG (also image/jpg from Android) or WebP up to 5 MB', () => {
  for (const type of ['image/png', 'image/jpeg', 'image/jpg', 'image/webp']) assert.equal(model.flyerFileError({ type, size: 1024 }), null, type)
  assert.equal(model.flyerFileError({ type: 'image/jpeg' }), null)
  assert.equal(model.flyerFileError({ type: 'image/gif', size: 10 }), 'Usá PNG, JPEG o WebP')
  assert.equal(model.flyerFileError({ type: 'image/jpeg', size: 5 * 1024 * 1024 + 1 }), 'La imagen supera 5 MB')
  assert.match(field, /'No pudimos subir la imagen\. Probá de nuevo\.'/)
  assert.match(read('src/features/club/events/event-api.ts'), /type: file\.type === 'image\/jpg' \? 'image\/jpeg' : file\.type/)
})

test('only draft and published events offer the flyer (edit wizard)', () => {
  assert.equal(model.canEditEvent('PUBLISHED'), true)
  for (const status of ['INSCRIPTION_OPEN', 'INSCRIPTION_CLOSED', 'IN_PROGRESS', 'FINISHED', 'CANCELLED']) assert.equal(model.canEditEvent(status), false, status)
  assert.match(screen, /<EventFlyerField clubId=\{clubId\}/)
})

test('cards keep their franja heights and show the flyer cropped or the gradient', () => {
  assert.match(cover, /<EventFlyerImage [^\n]*position=\{flyerPositionY\}/)
  assert.match(image, /resizeMode=\{placement \? 'stretch' : 'cover'\}/)
  assert.match(cover, /onError=\{\(\) => setFailedUrl\(flyer\)\}/)
  assert.match(cover, /<LinearGradient \{\.\.\.gradient\} style=\{StyleSheet\.absoluteFill\} \/>/)
  assert.match(sharedCard, /const cover = \{ height: 111,/)
  assert.match(sharedCard, /<EventFlyerCover flyerUrl=\{event\.flyerUrl\} title=\{event\.title\}/)
  assert.match(screen, /<EventFlyerCover flyerUrl=\{event\.flyerUrl\} title=\{event\.name\} style=\{s\.coverSize\}/)
  assert.match(read('src/features/club/events/EventShell.tsx'), /coverSize: \{ height: 110 \}/)
  assert.match(screen, /flyerUrl: event\.flyerUrl, flyerPositionY: event\.flyerPositionY,\r?\n\s*\}\} \/>/)
})

test('the viewer is a dark fullscreen modal that shows the whole image and closes with X, outside tap or Back', () => {
  assert.match(viewer, /<Modal visible animationType="fade" statusBarTranslucent onRequestClose=\{onClose\}>/)
  assert.match(viewer, /backgroundColor: '#120F18'/)
  assert.match(viewer, /resizeMode="contain"/)
  assert.match(cover, /closeLabel="Cerrar flyer"/)
})

test('club list titles always start on the left, draft or not', () => {
  const card = screen.slice(screen.indexOf('function EventCard('), screen.indexOf('function divisionRoute('))
  assert.doesNotMatch(card, /textAlign|status !== 'DRAFT'/)
  assert.match(card, /style=\{\[s\.strong, s\.flex\]\}>\{event\.name\}/)
})

test('player and public data carry the flyer to the cards', () => {
  assert.match(read('src/features/events/api/events.api.ts'), /flyerUrl: event\.flyerUrl \?\? null/)
  assert.match(read('src/features/public-tournaments/display.ts'), /flyerUrl: event\.flyerUrl \?\? null/)
})
