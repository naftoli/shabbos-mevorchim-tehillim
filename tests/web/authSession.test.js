// One role at a time, and the sign-in dies when the tab closes.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mock, reset, lastCall } from './harness.mjs'
import {
  CLAIM_KEY,
  SESSION_KEYS,
  SESSION_TTL_MS,
  TOKEN_KEYS,
  claimRole,
  exclusiveSession,
  loadBearer,
  loadProfile,
  loadSessions,
  profileExpired,
  saveBearer,
  saveProfile,
} from '@/lib/authSession.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const LEGACY_TTL_MS = 30 * 24 * 60 * 60 * 1000

function memoryStore() {
  const box = new Map()
  return {
    getItem: (key) => (box.has(key) ? box.get(key) : null),
    setItem: (key, value) => box.set(key, String(value)),
    removeItem: (key) => box.delete(key),
  }
}

let sessionBox
let legacyBox
function install() {
  sessionBox = memoryStore()
  legacyBox = memoryStore()
  globalThis.sessionStorage = sessionBox
  globalThis.localStorage = legacyBox
}

test('a soldier sign-in and a staff sign-in cannot both be kept', () => {
  assert.deepEqual(exclusiveSession('admin', { kind: 'super' }), {
    kid: null,
    admin: { kind: 'super' },
  })
  // Parent handoff is a soldier sign-in. There is no separate parent session.
  assert.deepEqual(exclusiveSession('kid', { id: '1' }), {
    kid: { id: '1' },
    admin: null,
  })
  assert.throws(() => exclusiveSession('parent', { id: '1' }), /Unknown sign-in role/)
})

test('the page session survives a reload and dies when the tab store is gone', () => {
  install()
  const now = Date.now()
  saveProfile(SESSION_KEYS.kid, { id: '7', name: 'Dovid' }, { now })
  assert.equal(loadProfile(SESSION_KEYS.kid, now + 1000).name, 'Dovid')
  assert.equal(legacyBox.getItem(SESSION_KEYS.kid), null)
  assert.equal(loadSessions(now + 1000).kid.id, '7')

  // Closing the tab (or the browser) drops sessionStorage. The next open is logged out.
  install()
  assert.equal(loadSessions(now + 1000).kid, null)
  assert.equal(loadSessions(now + 1000).admin, null)
})

test('a fresh legacy 30-day session moves onto this tab and then cannot outlive it', () => {
  install()
  const now = Date.now()
  const issuedAt = now - 60 * 60 * 1000
  legacyBox.setItem(SESSION_KEYS.admin, JSON.stringify({
    exp: issuedAt + LEGACY_TTL_MS,
    data: { kind: 'school', username: 'hq' },
  }))
  const loaded = loadSessions(now)
  assert.equal(loaded.admin.username, 'hq')
  assert.equal(legacyBox.getItem(SESSION_KEYS.admin), null)
  const stored = JSON.parse(sessionBox.getItem(SESSION_KEYS.admin))
  assert.equal(stored.exp, issuedAt + SESSION_TTL_MS)

  const closed = memoryStore()
  globalThis.sessionStorage = closed
  assert.equal(loadSessions(now).admin, null)
})

test('a legacy session older than 8 hours is dropped', () => {
  install()
  const now = Date.now()
  const issuedAt = now - 9 * 60 * 60 * 1000
  legacyBox.setItem(SESSION_KEYS.kid, JSON.stringify({
    exp: issuedAt + LEGACY_TTL_MS,
    data: { id: '9' },
  }))
  assert.equal(loadSessions(now).kid, null)
  assert.equal(legacyBox.getItem(SESSION_KEYS.kid), null)
  assert.equal(sessionBox.getItem(SESSION_KEYS.kid), null)
})

test('two restored roles collapse to the latest one, and a claim wins', () => {
  install()
  const now = Date.now()
  const kidIssued = now - 2 * 60 * 60 * 1000
  const adminIssued = now - 60 * 60 * 1000
  legacyBox.setItem(SESSION_KEYS.kid, JSON.stringify({
    exp: kidIssued + LEGACY_TTL_MS,
    data: { id: '1' },
  }))
  legacyBox.setItem(SESSION_KEYS.admin, JSON.stringify({
    exp: adminIssued + LEGACY_TTL_MS,
    data: { kind: 'super' },
  }))
  const loaded = loadSessions(now)
  assert.equal(loaded.kid, null)
  assert.equal(loaded.admin.kind, 'super')

  install()
  saveProfile(SESSION_KEYS.admin, { kind: 'super' }, { now })
  claimRole('kid')
  assert.equal(loadSessions(now + 1000).admin, null)
  assert.equal(loadSessions(now + 1000).kid, null)
  assert.equal(legacyBox.getItem(CLAIM_KEY) !== null, true)
})

test('a claim is not itself a sign-in', () => {
  install()
  claimRole('admin')
  globalThis.sessionStorage = memoryStore()
  const loaded = loadSessions()
  assert.equal(loaded.kid, null)
  assert.equal(loaded.admin, null)
})

test('bearer tokens follow the tab, and a ladder edit does not extend the clock', () => {
  install()
  const now = Date.now()
  saveBearer(TOKEN_KEYS.kid, 'kidtok', 3600, now)
  assert.equal(loadBearer(TOKEN_KEYS.kid, now + 1000), 'kidtok')
  assert.equal(legacyBox.getItem(TOKEN_KEYS.kid), null)
  const closed = memoryStore()
  globalThis.sessionStorage = closed
  globalThis.localStorage = legacyBox
  assert.equal(loadBearer(TOKEN_KEYS.kid, now + 1000), null)

  install()
  legacyBox.setItem(TOKEN_KEYS.admin, JSON.stringify({ token: 'admintok', expiresAt: now + 5000 }))
  assert.equal(loadBearer(TOKEN_KEYS.admin, now), 'admintok')
  assert.equal(legacyBox.getItem(TOKEN_KEYS.admin), null)
  assert.match(sessionBox.getItem(TOKEN_KEYS.admin), /admintok/)

  saveProfile(SESSION_KEYS.kid, { id: '1', ladder: 1 }, { now })
  saveProfile(SESSION_KEYS.kid, { id: '1', ladder: 4 }, { keepExpiry: true, now: now + 60_000 })
  const row = JSON.parse(sessionBox.getItem(SESSION_KEYS.kid))
  assert.equal(row.data.ladder, 4)
  assert.equal(row.exp, now + SESSION_TTL_MS)
  assert.equal(profileExpired(SESSION_KEYS.kid, now + SESSION_TTL_MS + 1), true)
  assert.equal(loadSessions(now + SESSION_TTL_MS + 1).kid, null)
})

test('the page does not log out on unload', () => {
  const auth = readFileSync(join(root, 'src/context/AuthContext.jsx'), 'utf8')
  const store = readFileSync(join(root, 'src/lib/authSession.js'), 'utf8')
  const client = readFileSync(join(root, 'src/services/mashpia.js'), 'utf8')
  assert.match(auth, /adopt\('kid'/)
  assert.match(auth, /adopt\('admin'/)
  assert.match(auth, /exclusiveSession\(role/)
  assert.match(auth, /claimRole\(role\)/)
  assert.match(auth, /sessionStorage/)
  assert.doesNotMatch(auth, /localStorage|beforeunload/)
  assert.doesNotMatch(store, /beforeunload/)
  assert.doesNotMatch(client, /localStorage|beforeunload/)
  assert.match(client, /releaseOtherRole\('kid'\)/)
  assert.match(client, /releaseOtherRole\('admin'\)/)
})

test('signing in as staff drops the soldier token, and a failed sign-in does not', async () => {
  install()
  const api = await import('@/services/api.js')
  api.endSession('kid')
  api.endSession('admin')
  reset()
  mock({
    'POST /soldier/login': { body: { token: 'kidtok', expiresIn: 3600, soldier: { id: '100001', name: 'Dovid' } } },
    'GET /me/progress': { body: { id: '100001', months: [], missionsTotal: 1, metThisYear: 1, current: null } },
  })
  const soldier = await api.verifyKid('100001', '2015-05-05')
  assert.equal(soldier.name, 'Dovid')
  assert.match(sessionBox.getItem(TOKEN_KEYS.kid), /kidtok/)
  assert.equal(legacyBox.getItem(TOKEN_KEYS.kid), null)
  await api.getKidProgress()
  assert.match(lastCall().headers.Authorization, /^Bearer kidtok$/)

  mock({
    'POST /admin/login': { status: 401, body: { error: 'That username or password is not correct.' } },
    'GET /me/progress': { body: { id: '100001', months: [], missionsTotal: 1, metThisYear: 1, current: null } },
  })
  assert.equal(await api.verifyAdmin('nope', 'nope'), null)
  await api.getKidProgress()
  assert.match(lastCall().headers.Authorization, /^Bearer kidtok$/)

  mock({
    'POST /admin/login': { body: { token: 'admintok', expiresIn: 3600, admin: { kind: 'school', name: 'HQ' } } },
    'GET /me/progress': { body: { id: '100001', months: [], missionsTotal: 1, metThisYear: 1, current: null } },
    'GET /hq/verify': { body: { month: 'Kislev' } },
  })
  const admin = await api.verifyAdmin('hq', 'pw')
  assert.equal(admin.kind, 'school')
  assert.equal(loadBearer(TOKEN_KEYS.kid), null)
  await api.getKidProgress()
  assert.equal(lastCall().headers.Authorization, undefined)
  await api.getHqVerify()
  assert.match(lastCall().headers.Authorization, /^Bearer admintok$/)

  mock({
    'POST /soldier/handoff': { body: { token: 'handofftok', expiresIn: 1800, soldier: { id: '100001', name: 'Dovid' } } },
    'GET /hq/verify': { body: { month: 'Kislev' } },
  })
  const handed = await api.verifyKidHandoff('code-from-parent')
  assert.equal(handed.name, 'Dovid')
  assert.match(sessionBox.getItem(TOKEN_KEYS.kid), /handofftok/)
  assert.equal(loadBearer(TOKEN_KEYS.admin), null)
  await api.getHqVerify()
  assert.equal(lastCall().headers.Authorization, undefined)
})
