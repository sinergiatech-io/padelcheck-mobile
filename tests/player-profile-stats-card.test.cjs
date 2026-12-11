const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const path = require('node:path')

const source = readFileSync(path.join(__dirname, '..', 'src/features/player-profile/ProfileScreen.tsx'), 'utf8')
const profileView = source.slice(source.indexOf('export function PlayerProfileScreen'), source.indexOf('export function HistoryScreen'))

assert.ok(profileView.length > 1000, 'PlayerProfileScreen not found')
// Figma 3397:25570 / 3705:27099: one dark #120F18 card holds both global stats.
const card = profileView.match(/<View[^\n]*testID="global-performance-card"[^\n]*>[\s\S]*?\n        <\/View>/)?.[0] ?? ''

test('global stats live in a single dark card titled «Rendimiento global · Histórico»', () => {
  assert.ok(card, 'missing <View testID="global-performance-card">')
  const [opening] = card.split('\n')
  assert.match(opening, /\bbg-dark-900\b/)
  assert.match(opening, /\brounded-2xl\b/)
  assert.match(opening, /\bp-5\b/)
  assert.match(card, /<Text accessibilityRole="header"[^>]*>Rendimiento global · Histórico<\/Text>/)
  assert.doesNotMatch(card, /bg-surface|border-\[#e7e7e8\]/, 'stats must not be white cards')
})

test('«Partidos jugados» and «Partidos ganados» use lime 36px numbers and #FEFEFE labels', () => {
  assert.match(card, /label: 'Partidos jugados', count: data\.stats\.matchesPlayed/)
  assert.match(card, /label: 'Partidos ganados', count: data\.stats\.matchesWon/)
  const number = card.match(/<Text className="([^"]*)">\{count\}<\/Text>/)?.[1] ?? ''
  assert.match(number, /\btext-primary-500\b/)
  assert.match(number, /\btext-\[36px\]/)
  assert.doesNotMatch(number, /text-dark-900|text-2xl/)
  const label = card.match(/<Text className="([^"]*)">\{label\}<\/Text>/)?.[1] ?? ''
  assert.match(label, /text-\[#fefefe\]/i)
  assert.match(label, /\btext-xs\b/)
  // each stat is announced as one element, also when the count is 0
  assert.match(card, /accessible accessibilityLabel=\{`\$\{label\}: \$\{count\}`\}/)
})

test('lime text only appears on the dark card, never on white', () => {
  const limeLines = source.split('\n').filter(line => /text-primary-500|text-\[#c9cf38\]/i.test(line))
  assert.ok(limeLines.length > 0)
  const darkCard = card.split('\n').join(' ')
  for (const line of limeLines) assert.ok(darkCard.includes(line.trim()), 'lime text outside dark card: ' + line.trim())
})

test('«Campeón» badge is green #196E2A on #FAFAEB; other results stay olive', () => {
  const map = source.match(/resultBadge: Record<Result, string> = \{([\s\S]*?)\n\}/)?.[1] ?? ''
  assert.match(map, /CHAMPION: 'text-\[#196e2a\]'/i)
  for (const key of ['FINALIST', 'SEMIFINAL', 'QUARTERFINAL', 'UNAVAILABLE']) {
    assert.match(map, new RegExp(key + ": 'text-\\[#(626700|787c00)\\]'", 'i'))
  }
  const badge = profileView.match(/<Text className=\{[^\n]*resultBadge[^\n]*/)?.[0] ?? ''
  assert.match(badge, /bg-\[#fafaeb\]/i)
  assert.match(badge, /\brounded-full\b/)
  assert.match(badge, /\bpx-2\.5\b/)
  assert.match(badge, /\bpy-1\b/)
  assert.match(badge, /font-inter-500/)
})
