const { test } = require('node:test')
const assert = require('node:assert/strict')

const {
  resolveAccessDestination,
  acceptedReturnPath,
  guardRedirect,
} = require(process.env.SESSION_TEST_MODULE)

const player = { activity: 'PLAYER', playerId: 'p1' }
const { accountEntry: postOnboardingEntry, clubDashboardAccessPath, completedClubChoice } = require(process.env.SESSION_TEST_MODULE)

test('post-onboarding continuation requires the saved club and its completed membership', () => {
  const club = { activity: 'CLUB', clubId: 'c1', membershipId: 'm1', initialSetupStatus: 'COMPLETED' }
  const route = clubDashboardAccessPath(club.clubId)
  assert.equal(route, '/club-dashboard-access/c1')
  assert.equal(clubDashboardAccessPath('../c1'), null)
  for (const platform of ['web', 'native']) {
    assert.deepEqual(postOnboardingEntry(platform, [player, club], route, 'PLAYER:p1'), { choice: undefined, path: route })
    assert.equal(acceptedReturnPath(platform, { kind: 'player' }, route), route)
  }
  assert.equal(completedClubChoice([player, club], 'c1').key, 'CLUB:c1:m1')
  assert.equal(completedClubChoice([club], 'c2'), undefined)
  assert.equal(completedClubChoice([club, club], 'c1'), undefined)
  assert.equal(completedClubChoice([{ ...club, membershipId: null }], 'c1'), undefined)
  for (const status of ['PENDING', 'UNKNOWN', null]) {
    assert.equal(completedClubChoice([{ ...club, initialSetupStatus: status }], 'c1'), undefined)
  }
})

test('only club activity may reach club management routes on both platforms', () => {
  for (const platform of ['web', 'native']) {
    assert.equal(guardRedirect(platform, { kind: 'club', clubId: 'c1' }, '/club/settings/categories'), null)
    for (const path of ['/club/settings', '/club/settings/venues', '/club/settings/venues/v1/courts/new', '/club/settings/ranking', '/club/plan',
      '/club/players', '/club/players/add', '/club/players/player-1']) {
      assert.equal(guardRedirect(platform, { kind: 'club', clubId: 'c1' }, path), null)
      assert.equal(guardRedirect(platform, { kind: 'player' }, path), platform === 'web' ? '/app/events' : '/events')
    }
    assert.equal(guardRedirect(platform, { kind: 'player' }, '/club/settings/categories'), platform === 'web' ? '/app/events' : '/events')
    const club = { activity: 'CLUB', clubId: 'c1', membershipId: 'm1', initialSetupStatus: 'COMPLETED' }
    const rankingEntry = postOnboardingEntry(platform, [player, club], '/club/settings/ranking', 'PLAYER:p1')
    assert.equal(rankingEntry.path, '/club/settings/ranking')
    assert.equal(rankingEntry.choice.key, 'CLUB:c1:m1')
    assert.equal(guardRedirect(platform, { kind: 'club', clubId: 'c1' }, '/club/settings/other'), platform === 'web' ? '/app' : '/dashboard')
  }
})
test('event hub category routes stay reachable for club activity only', () => {
  for (const platform of ['web', 'native']) {
    for (const path of [
      '/club/events/e1/divisions/new',
      '/club/events/e1/divisions/d1',
      '/club/events/e1/divisions/d1/edit',
      '/club/events/e1/divisions/d1/matches',
      '/club/events/e1/divisions/d1/matches/unscheduled',
    ]) {
      assert.equal(guardRedirect(platform, { kind: 'club', clubId: 'c1' }, path), null)
      assert.equal(guardRedirect(platform, { kind: 'player' }, path), platform === 'web' ? '/app/events' : '/events')
    }
    for (const path of ['/club/events/e1/divisions', '/club/events/e1/divisions/d1/other'])
      assert.notEqual(guardRedirect(platform, { kind: 'club', clubId: 'c1' }, path), null)
  }
})
const club = (status = 'UNKNOWN', extra = {}) => ({
  activity: 'CLUB',
  clubId: 'c1',
  initialSetupStatus: status,
  clubStatus: 'ACTIVE',
  ...extra,
})

test('a single player enters the player root and ignores legacy fields', () => {
  assert.deepEqual(resolveAccessDestination([player]), { kind: 'player' })
  assert.equal(acceptedReturnPath('web', { kind: 'player' }, '/app/events'), '/app/events')
  assert.equal(acceptedReturnPath('web', { kind: 'player' }, '/app/events/1'), '/app/events')
  assert.equal(acceptedReturnPath('native', { kind: 'player' }, 'https://evil.test'), '/events')
})

test('a single club with UNKNOWN or INACTIVE enters the club shell', () => {
  assert.deepEqual(resolveAccessDestination([club('UNKNOWN', { clubStatus: 'INACTIVE' })]), {
    kind: 'club',
    clubId: 'c1',
  })
  assert.equal(acceptedReturnPath('web', { kind: 'club', clubId: 'c1' }, '/app'), '/app')
  assert.equal(guardRedirect('native', { kind: 'club', clubId: 'c1' }, '/events'), '/dashboard')
})

test('a native payment return resumes the plan after sign-in only for club activity', () => {
  const clubDestination = { kind: 'club', clubId: 'c1' }
  assert.equal(acceptedReturnPath('native', clubDestination, '/club/plan'), '/club/plan')
  assert.equal(acceptedReturnPath('native', clubDestination, '//example.test/club/plan'), '/dashboard')
  assert.equal(acceptedReturnPath('native', clubDestination, '/club/plan/other'), '/dashboard')
  assert.equal(acceptedReturnPath('native', { kind: 'player' }, '/club/plan'), '/events')
  const unavailable = { kind: 'continue', reason: 'unavailable' }
  assert.equal(acceptedReturnPath('native', unavailable, '/club/plan'), '/auth-continue')
})

test('PENDING club setup is not the same message path as several activities or an empty context', () => {
  assert.equal(resolveAccessDestination([club('PENDING')]).reason, 'pending-setup')
  assert.equal(
    resolveAccessDestination([player, club('UNKNOWN')]).reason,
    'multiple-activities',
  )
  assert.equal(
    resolveAccessDestination([club('UNKNOWN'), { ...club('ACTIVE'), clubId: 'c2' }]).reason,
    'multiple-activities',
  )
  assert.equal(resolveAccessDestination([]).reason, 'unavailable')
  assert.equal(resolveAccessDestination([{ activity: 'CLUB' }]).reason, 'unavailable')
  assert.equal(resolveAccessDestination(undefined).reason, 'unavailable')
})

test('an activeClub-shaped payload without accessContexts does not choose a destination', () => {
  assert.equal(resolveAccessDestination(undefined).kind, 'continue')
})

test('player guards keep the player shell and send the club root back', () => {
  assert.equal(guardRedirect('web', { kind: 'player' }, '/app/events/abc'), null)
  assert.equal(guardRedirect('web', { kind: 'player' }, '/app'), '/app/events')
  assert.equal(guardRedirect('web', { kind: 'continue', reason: 'unavailable' }, '/app/events'), '/auth/continue')
})

test('account entry prioritizes a registered authorized return over saved activity', () => {
  const { accessChoices, accountEntry } = require(process.env.SESSION_TEST_MODULE)
  const contexts = [{ activity: 'PLAYER', playerId: 'p1' },
    { activity: 'CLUB', clubId: 'c1', membershipId: 'm1', initialSetupStatus: 'COMPLETED' }]
  const [player, club] = accessChoices(contexts)
  assert.equal(accountEntry('web', contexts, '/app/events/event-1?name=extra', club.key).choice.key, player.key)
  assert.equal(accountEntry('web', contexts, '/app/events/event-1?name=extra', club.key).path, '/app/events/event-1')
  assert.equal(accountEntry('native', contexts, '/events/event-1', club.key).choice.key, player.key)
  assert.equal(accountEntry('web', contexts, '//outside.invalid', club.key).path, '/app')
})

test('account entry drops revoked context and unsupported routes', () => {
  const { accessChoices, accountEntry } = require(process.env.SESSION_TEST_MODULE)
  const player = { activity: 'PLAYER', playerId: 'p1' }
  const club = { activity: 'CLUB', clubId: 'c1', membershipId: 'm1', initialSetupStatus: 'COMPLETED' }
  const saved = accessChoices([player, club])[1].key
  const entry = accountEntry('web', [player], '/club/settings', saved)
  assert.equal(entry.choice, undefined)
  assert.equal(entry.path, '/app/events')
  assert.equal(accountEntry('web', [player, club], '/not-a-route', null).path, '/auth/continue')
})

test('native "Cambiar plan" from /pricing returns a club admin to /club/plan after login (KAN-141)', () => {
  const { accessChoices, accountEntry } = require(process.env.SESSION_TEST_MODULE)
  const player = { activity: 'PLAYER', playerId: 'p1' }
  const club = { activity: 'CLUB', clubId: 'c1', membershipId: 'm1', initialSetupStatus: 'COMPLETED' }
  assert.equal(accountEntry('native', [club], '/club/plan', null).path, '/club/plan')
  const both = [player, club]
  assert.equal(accountEntry('native', both, '/club/plan', accessChoices(both)[0].key).path, '/club/plan')
  assert.notEqual(accountEntry('native', [player], '/club/plan', null).path, '/club/plan')
})
