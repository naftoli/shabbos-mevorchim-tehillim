// Exercises the live (non-demo) branch of the services/api.js facade end to end:
// facade -> mashpia.js client -> mock fetch. Asserts each call hits the right
// endpoint with the right method/auth/body and that responses are shaped as the
// SPA consumes them. Run via `npm run test:web`.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mock, lastCall, calledWith, reset } from './harness.mjs'

const { IS_DEMO } = await import('@/lib/liveMode.js')
const api = await import('@/services/api.js')

test('harness runs the live branch (not demo)', () => {
  assert.equal(IS_DEMO, false)
})

test('verifyKid posts credentials, stores token, returns soldier', async () => {
  reset()
  mock({
    'POST /soldier/login': { body: { token: 'kidtok', expiresIn: 43200, soldier: { id: '100001', name: 'Dovid K', ladder: 8 } } },
    'GET /me/progress': { body: { id: '100001', months: [], missionsTotal: 3, metThisYear: 3, current: null } },
  })
  const soldier = await api.verifyKid('100001', '2015-05-05')
  assert.equal(soldier.name, 'Dovid K')
  const call = lastCall()
  assert.equal(call.method, 'POST')
  assert.equal(call.apiPath, '/soldier/login')
  assert.deepEqual(call.body, { serial: '100001', dob: '2015-05-05' })

  // The stored token must ride the next /me call as a Bearer header.
  await api.getKidProgress('100001')
  assert.match(lastCall().headers.Authorization, /^Bearer kidtok$/)
})

test('verifyKid returns null on a 401 (bad serial/dob), not a throw', async () => {
  reset()
  mock({ 'POST /soldier/login': { status: 401, body: { error: 'No soldier matches that serial number and date of birth.' } } })
  assert.equal(await api.verifyKid('000', '2000-01-01'), null)
})

test('verifyKid shows the attempt limit on the soldier login page', async () => {
  reset()
  const message = 'Too many tries. Please wait a few minutes and try again.'
  mock({ 'POST /soldier/login': { status: 429, body: { error: message } } })
  await assert.rejects(
    () => api.verifyKid('100001', '2015-01-01'),
    (error) => {
      assert.equal(error.message, message)
      assert.equal(error.status, 429)
      return true
    },
  )
})

test('a rate limit is not rewritten as a wrong date of birth', async () => {
  reset()
  mock({ 'POST /soldier/login': { status: 429, body: { error: 'Too many tries for that date of birth.' } } })
  await assert.rejects(
    () => api.verifyKid('100001', '2015-01-01'),
    (error) => error.status === 429 && error.message === 'Too many tries for that date of birth.',
  )
})

test('a 401 ends the session even when the token already expired (no Bearer sent)', async () => {
  reset()
  // A bearer can already be gone while the page still has a session, so
  // readToken() returns null and the request goes out with no Authorization
  // header. That tokenless 401 must STILL end the session, or the soldier is
  // stranded on "Couldn't load your Tehillim" (session alive => no bounce to /login).
  api.endSession('kid') // clear any token a prior test left in memory
  const events = []
  const prevDispatch = globalThis.window.dispatchEvent
  globalThis.window.dispatchEvent = (e) => { events.push(e); return true }
  try {
    mock({ 'GET /me/progress': { status: 401, body: { error: 'Authentication required.' } } })
    await assert.rejects(() => api.getKidProgress('1'))
    assert.ok(!('Authorization' in lastCall().headers), 'no Bearer header once the token is gone')
    assert.ok(
      events.some((e) => e.type === 'wwtc-auth-expired' && e.detail?.role === 'kid'),
      'wwtc-auth-expired(kid) must fire so AuthContext clears the session and redirects to login',
    )
  } finally {
    globalThis.window.dispatchEvent = prevDispatch
  }
})

test('getKidProgress derives the medal from missionsTotal', async () => {
  reset()
  mock({ 'GET /me/progress': { body: { id: '1', months: [], missionsTotal: 12, metThisYear: 12, medal: null, current: null } } })
  const p = await api.getKidProgress('1')
  assert.equal(p.missionsTotal, 12)
  assert.ok(p.medal, 'medal should be attached client-side')
  assert.equal(lastCall().apiPath, '/me/progress')
})

test('recordMonth posts kapitlach+minutes and returns fresh progress', async () => {
  reset()
  mock({ 'POST /me/report': { body: { id: '1', months: [], missionsTotal: 4, metThisYear: 4, current: { met: true } } } })
  const p = await api.recordMonth('1', 'Cheshvan', 40, 80)
  assert.equal(lastCall().method, 'POST')
  assert.equal(lastCall().apiPath, '/me/report')
  assert.deepEqual(lastCall().body, { kapitlach: 40, minutes: 80 })
  assert.ok(p.medal)
})

test('setKidLadder PUTs the ladder number', async () => {
  reset()
  mock({ 'PUT /me/ladder': { body: { id: '1', months: [], missionsTotal: 2, metThisYear: 2, current: null } } })
  await api.setKidLadder('1', 7)
  assert.equal(lastCall().method, 'PUT')
  assert.equal(lastCall().apiPath, '/me/ladder')
  assert.deepEqual(lastCall().body, { ladder: 7 })
})

test('getKidSocial reads /me/social', async () => {
  reset()
  mock({ 'GET /me/social': { body: { className: '5A', classRank: 1, schoolRank: 3 } } })
  const s = await api.getKidSocial('1')
  assert.equal(s.classRank, 1)
  assert.equal(lastCall().apiPath, '/me/social')
})

test('verifyAdmin posts credentials and returns admin', async () => {
  reset()
  mock({ 'POST /admin/login': { body: { token: 'atok', expiresIn: 43200, admin: { kind: 'super', name: 'HQ', schoolId: null } } } })
  const admin = await api.verifyAdmin('hq', 'pw')
  assert.equal(admin.kind, 'super')
  assert.equal(lastCall().apiPath, '/admin/login')
})

test('getSchool reads /schools/:id', async () => {
  reset()
  mock({ 'GET /schools/89': { body: { id: 89, name: 'Test School', kids: 100, pct: 50 } } })
  const s = await api.getSchool(89)
  assert.equal(s.name, 'Test School')
  assert.equal(lastCall().apiPath, '/schools/89')
})

test('schoolSoldierLeaderboard unwraps {soldiers} and passes n', async () => {
  reset()
  mock({ 'GET /schools/89/leaderboard?n=10': { body: { schoolId: 89, soldiers: [{ id: 1, name: 'A', grade: '5', saidYear: 50 }] } } })
  const rows = await api.schoolSoldierLeaderboard(89, 10)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].name, 'A')
  assert.equal(lastCall().apiPath, '/schools/89/leaderboard?n=10')
})

test('schoolSoldierLeaderboard without n asks for the whole board', async () => {
  reset()
  mock({ 'GET /schools/89/leaderboard': { body: { schoolId: 89, soldiers: [{ id: 2, name: 'B', grade: '4', saidMonth: 150 }] } } })
  const rows = await api.schoolSoldierLeaderboard(89)
  assert.equal(rows[0].name, 'B')
  assert.equal(lastCall().apiPath, '/schools/89/leaderboard')
})

test('schoolClassLeaderboard unwraps {classes}', async () => {
  reset()
  mock({ 'GET /schools/89/class-leaderboard': { body: { schoolId: 89, classes: [{ id: 1, name: '5A', pct: 80 }] } } })
  const rows = await api.schoolClassLeaderboard(89)
  assert.equal(rows[0].name, '5A')
})

test('getGlobalStats reads /stats', async () => {
  reset()
  mock({ 'GET /stats': { body: { monthLabel: 'Cheshvan', year: 5787, pct: 42, metSoldiers: 10, perfectPlatoons: 2 } } })
  const s = await api.getGlobalStats()
  assert.equal(s.perfectPlatoons, 2)
  assert.equal(lastCall().apiPath, '/stats')
})

test('getRunningTotals reads /running-totals', async () => {
  reset()
  mock({ 'GET /running-totals': { body: { thisMonth: 100, thisYear: 500, allTime: 500 } } })
  const t = await api.getRunningTotals()
  assert.equal(t.thisYear, 500)
  assert.equal(lastCall().apiPath, '/running-totals')
})

test('getRunningTotalsBreakdown reads /running-totals/breakdown', async () => {
  reset()
  mock({
    'GET /running-totals/breakdown': {
      body: {
        years: [{ year: 5778, kapitlach: 10, minutes: 4 }],
        months: [{ year: 5787, month: 'Cheshvan', kapitlach: 3, minutes: 1 }],
      },
    },
  })
  const rows = await api.getRunningTotalsBreakdown()
  assert.equal(rows.years[0].year, 5778)
  assert.equal(rows.months[0].month, 'Cheshvan')
  assert.equal(lastCall().apiPath, '/running-totals/breakdown')
})

test('setSchoolLadders puts the hidden ladders on /admin/school-ladders', async () => {
  reset()
  mock({ 'PUT /admin/school-ladders': { body: { ok: true, hiddenLadders: [5, 6] } } })
  const saved = await api.setSchoolLadders(42, [5, 6])
  assert.deepEqual(saved.hiddenLadders, [5, 6])
  const call = lastCall()
  assert.equal(call.method, 'PUT')
  assert.equal(call.apiPath, '/admin/school-ladders')
  assert.deepEqual(call.body, { schoolId: 42, hidden: [5, 6] })
})

test('school ladder reads and class or child saves stay on the admin route', async () => {
  reset()
  api.endSession('admin')
  mock({
    'POST /admin/login': { body: { token: 'atok-ladders', expiresIn: 43200, admin: { kind: 'school', schoolId: 42 } } },
    'GET /admin/school-ladders?schoolId=42': {
      body: {
        ok: true,
        schoolId: 42,
        hiddenLadders: [5],
        classes: [{ id: 7, name: 'Aleph', overrides: [] }],
        children: [{ id: 9, classId: 7, overrides: [{ ladder: 6, enabled: false }] }],
      },
    },
    'PUT /admin/school-ladders': { body: { ok: true, hiddenLadders: [5], classes: [], children: [] } },
  })
  await api.verifyAdmin('school', 'pw')
  const settings = await api.getSchoolLadders(42)
  assert.equal(settings.hiddenLadders[0], 5)
  assert.equal(settings.children[0].name, undefined)
  assert.match(lastCall().headers.Authorization, /^Bearer atok-ladders$/)
  await api.setSchoolLadders(42, [5], {
    classes: [{ classId: 7, ladder: 6, enabled: false }],
    children: [{ userId: 9, ladder: 8, enabled: true }],
  })
  assert.equal(lastCall().method, 'PUT')
  assert.deepEqual(lastCall().body, {
    schoolId: 42,
    hidden: [5],
    classes: [{ classId: 7, ladder: 6, enabled: false }],
    children: [{ userId: 9, ladder: 8, enabled: true }],
  })
  api.endSession('admin')
})

test('getSchools unwraps {schools} into an array', async () => {
  reset()
  mock({ 'GET /schools': { body: { month: 'Cheshvan', schools: [{ id: 1, name: 'A', pctMet: 50, pct: 60, minutesPct: 40, saidMonth: 9 }] } } })
  const rows = await api.getSchools()
  assert.ok(Array.isArray(rows))
  assert.equal(rows[0].pctMet, 50)
})

test('getPerfectPlatoons unwraps {platoons}', async () => {
  reset()
  mock({ 'GET /perfect-platoons': { body: { month: 'Cheshvan', platoons: [{ schoolId: 1, school: 'A', className: '5-A', teacher: 'Mrs K', size: 20 }] } } })
  const rows = await api.getPerfectPlatoons()
  assert.equal(rows[0].className, '5-A')
})

test('getArmyReport passes monthIdx as a query param', async () => {
  reset()
  mock({ 'GET /reports/army?monthIdx=0': { body: { month: 'Tishrei', rows: [{ id: 1, name: 'A', registered: 10, goal: 100, accomplished: 80, pct: 80, pctMet: 70 }] } } })
  const r = await api.getArmyReport(0)
  assert.equal(r.rows[0].pctMet, 70)
  assert.equal(lastCall().apiPath, '/reports/army?monthIdx=0')
})

test('getBaseReport and getPlatoonReport hit the right month-scoped paths', async () => {
  reset()
  api.endSession('admin')
  mock({
    'GET /reports/base/89?monthIdx=1': { body: { school: 'A', schoolId: 89, rows: [] } },
    'GET /reports/platoon/555?monthIdx=1': { body: { className: '5A', completed: 3, size: 10, roll: false } },
  })
  await api.getBaseReport(89, 1)
  assert.equal(lastCall().apiPath, '/reports/base/89?monthIdx=1')
  await api.getPlatoonReport(555, 1)
  assert.equal(lastCall().apiPath, '/reports/platoon/555?monthIdx=1')
  assert.equal(lastCall().headers.Authorization, undefined)
})

test('getPlatoonReport sends the staff token, and falls back to the public summary if it is rejected', async () => {
  reset()
  api.endSession('admin')
  mock({
    'POST /admin/login': { body: { token: 'atok3', expiresIn: 43200, admin: { kind: 'school', schoolId: 89 } } },
    'GET /reports/platoon/555?monthIdx=1': (opts) => (
      opts.headers?.Authorization
        ? { status: 401, body: { error: 'Invalid authentication token.' } }
        : { body: { className: '5-B', completed: 3, size: 5, roll: false } }
    ),
  })
  await api.verifyAdmin('teacher', 'pw')
  const report = await api.getPlatoonReport(555, 1)
  assert.equal(report.roll, false)
  assert.equal(report.className, '5-B')
  const calls = calledWith().filter((c) => c.apiPath.startsWith('/reports/platoon/'))
  assert.equal(calls.length, 2)
  assert.match(calls[0].headers.Authorization, /^Bearer atok3$/)
  assert.equal(calls[1].headers.Authorization, undefined)
  api.endSession('admin')
})

test('notCompleted unwraps {classes} and sends an admin token', async () => {
  reset()
  mock({
    'POST /admin/login': { body: { token: 'atok2', expiresIn: 43200, admin: { kind: 'school', schoolId: 89 } } },
    'GET /schools/89/not-completed': { body: { schoolId: 89, classes: [{ classId: 1, className: '5A', size: 10, missing: ['Dovid', 'Leah'], under: ['Dovid'], notFilled: ['Leah'] }] } },
  })
  await api.verifyAdmin('x', 'y')
  const rows = await api.notCompleted(89)
  assert.equal(rows[0].missing[0], 'Dovid')
  assert.deepEqual(rows[0].under, ['Dovid'])
  assert.deepEqual(rows[0].notFilled, ['Leah'])
  assert.match(lastCall().headers.Authorization, /^Bearer atok2$/)
})

test('adminSetLadder PUTs the scope and sends an admin token', async () => {
  reset()
  api.endSession('admin')
  mock({
    'POST /admin/login': { body: { token: 'atok4', expiresIn: 43200, admin: { kind: 'super' } } },
    'PUT /admin/ladder': { body: { ok: true, matched: 12, updated: 9, ladder: 8 } },
  })
  await api.verifyAdmin('hq', 'pw')

  // Whole school: no classId / kidId.
  const res = await api.adminSetLadder({ schoolId: 89, ladder: 8 })
  assert.equal(res.matched, 12)
  assert.equal(lastCall().method, 'PUT')
  assert.equal(lastCall().apiPath, '/admin/ladder')
  assert.deepEqual(lastCall().body, { schoolId: 89, classId: null, kidId: null, ladder: 8 })
  assert.match(lastCall().headers.Authorization, /^Bearer atok4$/)

  // One child in a class.
  await api.adminSetLadder({ schoolId: 89, classId: 555, kidId: 7, ladder: 10 })
  assert.deepEqual(lastCall().body, { schoolId: 89, classId: 555, kidId: 7, ladder: 10 })
  api.endSession('admin')
})

test('getSchool passes through the saved dedication (admin editor + campaign page read it)', async () => {
  reset()
  mock({
    'GET /schools/89': {
      body: { id: 89, name: 'Test School', kids: 100, pct: 50, dedication: { text: 'In memory of…', month: 'Cheshvan', year: 5786 } },
    },
  })
  const s = await api.getSchool(89)
  assert.equal(s.dedication.text, 'In memory of…')
  assert.equal(s.dedication.month, 'Cheshvan')
})

test('getArmyDedication GETs scope=army and unwraps {dedication}', async () => {
  reset()
  mock({ 'GET /dedication?scope=army': { body: { storage: 'ready', dedication: { text: 'For the army', month: 'Cheshvan', year: 5786 } } } })
  const d = await api.getArmyDedication()
  assert.equal(d.text, 'For the army')
  assert.match(lastCall().apiPath, /^\/dedication\?scope=army$/)
})

test('setSchoolDedication PUTs scope=school with the school id and text, as admin', async () => {
  reset()
  api.endSession('admin')
  mock({
    'POST /admin/login': { body: { token: 'atok5', expiresIn: 43200, admin: { kind: 'school', schoolId: 89 } } },
    'PUT /dedication': { body: { dedication: { text: 'In memory of…', year: 5786, month: 'Cheshvan' } } },
  })
  await api.verifyAdmin('x', 'y')
  const d = await api.setSchoolDedication(89, 'In memory of…')
  assert.equal(d.text, 'In memory of…')
  assert.equal(lastCall().method, 'PUT')
  assert.equal(lastCall().apiPath, '/dedication')
  assert.equal(lastCall().body.scope, 'school')
  assert.equal(lastCall().body.schoolId, 89)
  assert.equal(lastCall().body.text, 'In memory of…')
  assert.match(lastCall().headers.Authorization, /^Bearer atok5$/)
  api.endSession('admin')
})

test('removeSchoolDedication PUTs empty text as admin so the live row is deleted', async () => {
  reset()
  api.endSession('admin')
  mock({
    'POST /admin/login': { body: { token: 'atok5b', expiresIn: 43200, admin: { kind: 'school', schoolId: 89 } } },
    'PUT /dedication': { body: { dedication: null } },
  })
  await api.verifyAdmin('x', 'y')
  const d = await api.removeSchoolDedication(89)
  assert.equal(d, null)
  assert.equal(lastCall().method, 'PUT')
  assert.equal(lastCall().apiPath, '/dedication')
  assert.equal(lastCall().body.scope, 'school')
  assert.equal(lastCall().body.schoolId, 89)
  assert.equal(lastCall().body.text, '')
  assert.match(lastCall().headers.Authorization, /^Bearer atok5b$/)
  api.endSession('admin')
})

test('setArmyDedication PUTs scope=army as admin', async () => {
  reset()
  api.endSession('admin')
  mock({
    'POST /admin/login': { body: { token: 'atok6', expiresIn: 43200, admin: { kind: 'super' } } },
    'PUT /dedication': { body: { dedication: { text: 'For the army', year: 5786, month: 'Cheshvan' } } },
  })
  await api.verifyAdmin('hq', 'pw')
  await api.setArmyDedication('For the army')
  assert.equal(lastCall().method, 'PUT')
  assert.equal(lastCall().body.scope, 'army')
  assert.equal(lastCall().body.text, 'For the army')
  assert.match(lastCall().headers.Authorization, /^Bearer atok6$/)
  api.endSession('admin')
})

test('overrideQuota posts the soldier, month, and reason as admin', async () => {
  reset()
  api.endSession('admin')
  mock({
    'POST /admin/login': { body: { token: 'atok7', expiresIn: 43200, admin: { kind: 'school', schoolId: 89 } } },
    'POST /admin/quota-override': { body: { ok: true, quota: 5, met: true, quotaAdjusted: true } },
  })
  await api.verifyAdmin('base', 'pw')
  const saved = await api.overrideQuota({ kidId: 42, year: 5787, month: 'Cheshvan', reason: 'short entry' })
  assert.equal(saved.quota, 5)
  assert.equal(lastCall().method, 'POST')
  assert.equal(lastCall().apiPath, '/admin/quota-override')
  assert.deepEqual(lastCall().body, { kidId: 42, year: 5787, month: 'Cheshvan', reason: 'short entry' })
  assert.match(lastCall().headers.Authorization, /^Bearer atok7$/)
  api.endSession('admin')
})

test('undoQuotaOverride posts to the undo route as admin', async () => {
  reset()
  api.endSession('admin')
  mock({
    'POST /admin/login': { body: { token: 'atok8', expiresIn: 43200, admin: { kind: 'super' } } },
    'POST /admin/quota-override/undo': { body: { ok: true, quotaAdjusted: false } },
  })
  await api.verifyAdmin('hq', 'pw')
  const saved = await api.undoQuotaOverride({ kidId: 42, year: 5787, month: 'Cheshvan' })
  assert.equal(saved.quotaAdjusted, false)
  assert.equal(lastCall().apiPath, '/admin/quota-override/undo')
  assert.deepEqual(lastCall().body, { kidId: 42, year: 5787, month: 'Cheshvan' })
  api.endSession('admin')
})

test('setCustomLadder posts the soldier, target, and finish grade as admin', async () => {
  reset()
  api.endSession('admin')
  mock({
    'POST /admin/login': { body: { token: 'atok9', expiresIn: 43200, admin: { kind: 'school', schoolId: 89 } } },
    'POST /admin/custom-ladder': { body: { ok: true, customLadder: { targetKapitlach: 150, finishGrade: '8' } } },
  })
  await api.verifyAdmin('base', 'pw')
  const saved = await api.setCustomLadder({ kidId: 42, targetKapitlach: 150, finishGrade: '8', reason: 'longer ramp' })
  assert.equal(saved.customLadder.targetKapitlach, 150)
  assert.equal(lastCall().method, 'POST')
  assert.equal(lastCall().apiPath, '/admin/custom-ladder')
  assert.deepEqual(lastCall().body, { kidId: 42, targetKapitlach: 150, finishGrade: '8', reason: 'longer ramp' })
  assert.match(lastCall().headers.Authorization, /^Bearer atok9$/)
  api.endSession('admin')
})
