import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mock, lastCall, reset } from './harness.mjs'

const grade = await import('@/lib/platoonGrade.js')
const graphics = await import('@/lib/platoonGraphics.js')
const demo = await import('@/lib/platoonGraphicsDemo.js')
const office = await import('@/lib/platoonGraphicsOfficeDemo.js')
const api = await import('@/services/api.js')
const staff = await import('@/services/platoonOffice.js')

const memory = new Map()
globalThis.sessionStorage = {
  getItem: (key) => (memory.has(key) ? memory.get(key) : null),
  setItem: (key, value) => memory.set(key, String(value)),
  removeItem: (key) => memory.delete(key),
}

test('grades 1–8 use the eight Kitah names, and Adar I is not Adar II', () => {
  assert.deepEqual(grade.KITAH_BY_GRADE, {
    1: 'Kitah Alef',
    2: 'Kitah Beis',
    3: 'Kitah Gimmel',
    4: 'Kitah Daled',
    5: 'Kitah Hei',
    6: 'Kitah Vov',
    7: 'Kitah Zayin',
    8: 'Kitah Ches',
  })
  assert.equal(grade.kitahLabel('Grade 1'), 'Kitah Alef')
  assert.equal(grade.kitahLabel('Alef'), 'Kitah Alef')
  assert.equal(grade.kitahLabel('pre1a'), null)
  assert.equal(grade.kitahLabel('9'), null)
  assert.equal(grade.platoonClassLabel('5', '5-B'), 'Kitah Hei-B')
  assert.equal(grade.platoonClassLabel('4', '4-Boys'), 'Kitah Daled-Boys')
  assert.equal(grade.platoonClassLabel('1', '1-Minis'), 'Kitah Alef-Minis')
  assert.equal(grade.platoonClassLabel('Pre1a', 'Pre1a-Boys'), 'pre1a-Boys')
  assert.equal(grade.normalizeClassParts('Kitah Hei-B', '').className, '5-B')
  assert.equal(grade.normalizeClassParts('1-A', '1').className, '1-A')
  assert.equal(grade.normalizeClassParts('4-Boys', '4').className, '4-Boys')
  assert.equal(grade.platoonClassLabel('1', '1-Minis 1'), 'Kitah Alef · Minis')
  assert.equal(grade.platoonClassLabel('2', '2-Boys 2'), 'Kitah Beis · Boys')
  assert.equal(grade.platoonClassLabel('2', '2-Minis 2'), 'Kitah Beis · Minis')
  assert.equal(grade.platoonClassLabel('3', '3-Minis 3'), 'Kitah Gimmel · Minis')
  assert.equal(grade.platoonClassLabel('5', '5-Juniors 5'), 'Kitah Hei · Juniors')
  assert.equal(grade.platoonClassLabel('6', '6-Juniors 6'), 'Kitah Vov · Juniors')
  assert.equal(grade.platoonClassLabel('7', '7-Boys 7'), 'Kitah Zayin · Boys')
  assert.equal(grade.platoonClassLabel('Pre1a', 'Pre1a-Kindergarten Boys'), 'Kindergarten Boys')
  assert.equal(grade.normalizeClassParts('1-Minis 1', '1').className, '1-Minis')
  assert.equal(grade.normalizeClassParts('Pre1a-Kindergarten Boys', 'Pre1a').section, 'Kindergarten Boys')
  assert.equal(grade.platoonClassLabel('5', 'הרב גולד'), 'הרב גולד')
  assert.equal(grade.platoonClassLabel('5', '5-הרב גולד'), 'Kitah Hei · הרב גולד')
  assert.equal(grade.ledgerClassName('Kitah Hei-B', ''), '5-B')
  assert.equal(grade.ledgerClassName('1-Minis 1', '1'), '1-Minis 1')
  const boysKey = graphics.graphicKey({ schoolId: 61, className: '2-Boys 2', grade: '2', year: 5786, month: 'Kislev' })
  const minisKey = graphics.graphicKey({ schoolId: 61, className: '2-Minis 2', grade: '2', year: 5786, month: 'Kislev' })
  assert.notEqual(boysKey, minisKey)
  assert.equal(
    graphics.graphicKey({ schoolId: 61, className: '2-Boys 2', grade: '2', year: 5786, month: 'Kislev' }),
    graphics.graphicKey({ schoolId: 61, className: '2-Boys', grade: '2', year: 5786, month: 'Kislev' }),
  )
  assert.notEqual(
    graphics.graphicKey({ schoolId: 61, className: '5-הרב א', grade: '5', year: 5786, month: 'Kislev' }),
    graphics.graphicKey({ schoolId: 61, className: '5-הרב ב', grade: '5', year: 5786, month: 'Kislev' }),
  )
  assert.equal(grade.normalizeCampaignMonth('Adar 1'), 'Adar I')
  assert.equal(grade.normalizeCampaignMonth('Adar 2'), 'Adar II')
  assert.equal(grade.normalizeCampaignMonth('Adar'), 'Adar')
  assert.notEqual(grade.normalizeCampaignMonth('Adar I'), grade.normalizeCampaignMonth('Adar II'))
})

test('a new platoon at an already-sent school is NEW, and the tabs follow that', () => {
  const rows = graphics.decorateGraphics([
    { schoolId: 1, sent: true, className: '3-B', grade: '3' },
    { schoolId: 1, sent: false, className: '1-A', grade: '1' },
    { schoolId: 2, sent: false, className: '2', grade: '2' },
  ])
  assert.equal(rows[1].isNew, true)
  assert.equal(rows[0].isNew, false)
  assert.equal(rows[2].isNew, false)
  const schools = [
    { id: 1, graphics: [rows[0], rows[1]] },
    { id: 2, graphics: [rows[2]] },
    { id: 3, graphics: [{ sent: true, isNew: false }] },
  ]
  assert.equal(graphics.filterOfficeTab(schools, 'to-send').length, 2)
  assert.equal(graphics.filterOfficeTab(schools, 'sent').length, 1)
  assert.equal(graphics.filterOfficeTab(schools, 'all').length, 3)
  assert.equal(graphics.officeCounts(schools).newGraphics, 1)
})

test('the public shape drops phones, sent marks, and student names', () => {
  const schools = graphics.toPublicSchools([{
    id: 61,
    name: 'Cheder Menachem (Sample)',
    whatsapp: '17185550101',
    graphics: [{
      id: 9,
      className: '1-A',
      grade: '1',
      fileUrl: '/x.png',
      sent: true,
      student: 'Mendel K.',
      name: 'Mendel K.',
      teacher: 'Rabbi Cohen',
    }],
  }])
  const json = JSON.stringify(schools)
  assert.equal(schools[0].whatsapp, undefined)
  assert.equal(schools[0].graphics[0].classLabel, 'Kitah Alef-A')
  assert.equal(schools[0].graphics[0].sent, undefined)
  assert.equal(json.includes('17185550101'), false)
  assert.equal(json.includes('Mendel'), false)
  assert.equal(json.includes('Rabbi'), false)
})

test('share falls back to download, and a WhatsApp link keeps the country code', () => {
  assert.equal(graphics.chooseShareAction({ hasFile: true, canShareFiles: true, canShareLink: true }), 'share-file')
  assert.equal(graphics.chooseShareAction({ hasFile: true, canShareFiles: false, canShareLink: false }), 'download')
  assert.equal(graphics.chooseShareAction({ hasFile: false, canShareFiles: false, canShareLink: true }), 'share-link')
  assert.equal(graphics.chooseShareAction({ hasFile: false, canShareFiles: false, canShareLink: false }), 'copy-link')
  const url = graphics.whatsAppSchoolUrl('+1 (718) 555-0101', 'Hello')
  assert.equal(url.startsWith('https://wa.me/17185550101?text='), true)
  assert.equal(graphics.whatsAppSchoolUrl('555', 'Hello'), null)
  assert.equal(graphics.normalizeWhatsapp('')?.digits, null)
})

test('the public demo has graphics and no school phone numbers', () => {
  const data = demo.demoPublicPlatoonGraphics()
  assert.ok(data.schools.length >= 4)
  const json = JSON.stringify(data)
  assert.equal(json.includes('17185550101'), false)
  assert.equal(json.includes('17185550102'), false)
  assert.equal(json.includes('13125550103'), false)
  assert.equal(json.includes('whatsapp'), false)
  assert.equal(json.includes('Mendel'), false)
  assert.equal(data.renderer, 'placeholder')
  const cheder = data.schools.find((school) => school.id === 'cheder-menachem-sample')
  assert.equal(cheder.graphics.some((graphic) => graphic.classLabel === 'Kitah Alef-A'), true)
  assert.equal(demo.demoPublicPlatoonGraphics({ month: 'Nissan', year: 5700 }).schools.length, 0)
  assert.equal(demo.demoPublicPlatoonGraphics({ month: 'Adar I', year: 5700 }).schools.length, 0)
  assert.equal(demo.demoPublicPlatoonGraphics({ month: 'Adar II', year: 5700 }).schools.length, 0)
})

test('the office demo marks a new platoon, hides other schools from a school admin, and keeps numbers off a logged-out call', () => {
  memory.clear()
  const hq = office.demoOfficePlatoonGraphics(undefined, { kind: 'super' })
  const cheder = hq.schools.find((school) => school.id === 'cheder-menachem-sample')
  assert.equal(cheder.whatsapp, '17185550101')
  assert.equal(cheder.graphics.find((graphic) => graphic.id === 1).isNew, true)
  assert.equal(graphics.filterOfficeTab(hq.schools, 'sent').length, 1)
  assert.equal(graphics.filterOfficeTab(hq.schools, 'to-send').some((school) => school.whatsapp == null), true)

  const one = office.demoOfficePlatoonGraphics(undefined, { kind: 'school', schoolId: 'cheder-menachem-sample' })
  const oneJson = JSON.stringify(one)
  assert.equal(one.schools.length, 1)
  assert.equal(oneJson.includes('17185550102'), false)
  assert.equal(oneJson.includes('13125550103'), false)

  const loggedOut = office.demoOfficePlatoonGraphics(undefined, null)
  assert.equal(loggedOut.forbidden, true)
  assert.equal(loggedOut.schools.length, 0)

  office.demoMarkSchoolSent('cheder-menachem-sample')
  const after = office.demoOfficePlatoonGraphics(undefined, { kind: 'super' })
  const again = after.schools.find((school) => school.id === 'cheder-menachem-sample')
  assert.equal(again.graphics.every((graphic) => graphic.sent), true)
  assert.equal(again.graphics.some((graphic) => graphic.isNew), false)
})

test('live graphics routes: public has no token, office sends the admin token', async () => {
  reset()
  mock({
    'GET /platoon-graphics': { body: { month: 'Cheshvan', year: 5786, renderer: 'placeholder', schools: [{ id: 61, name: 'Sample', graphics: [] }] } },
    'POST /admin/login': { body: { token: 'admintok', expiresIn: 100, admin: { kind: 'super', name: 'HQ', schoolId: null } } },
    'GET /office/platoon-graphics': { body: { month: 'Cheshvan', schools: [], storage: 'ready' } },
    'PUT /office/platoon-graphics/contact': { body: { ok: true, whatsapp: '17185550101' } },
    'POST /office/platoon-graphics/sent': { body: { ok: true, updated: 2 } },
  })
  const pub = await api.getPublicPlatoonGraphics()
  assert.equal(lastCall().apiPath, '/platoon-graphics')
  assert.equal(lastCall().headers.Authorization, undefined)
  assert.equal(pub.schools[0].name, 'Sample')

  await api.verifyAdmin('hq', 'secret')
  await staff.getOfficePlatoonGraphics()
  assert.equal(lastCall().apiPath, '/office/platoon-graphics')
  assert.equal(lastCall().headers.Authorization, 'Bearer admintok')

  await staff.saveSchoolWhatsapp(61, '17185550101')
  assert.equal(lastCall().method, 'PUT')
  assert.equal(lastCall().apiPath, '/office/platoon-graphics/contact')
  assert.deepEqual(lastCall().body, { schoolId: 61, whatsapp: '17185550101' })

  await staff.markSchoolGraphicsSent(61)
  assert.equal(lastCall().method, 'POST')
  assert.deepEqual(lastCall().body, { schoolId: 61, sent: true })
})

test('the public page source does not mention WhatsApp or a school number', () => {
  const page = readFileSync(new URL('../../src/pages/PlatoonGraphics.jsx', import.meta.url), 'utf8')
  const demoSrc = readFileSync(new URL('../../src/lib/platoonGraphicsDemo.js', import.meta.url), 'utf8')
  const apiSrc = readFileSync(new URL('../../src/services/api.js', import.meta.url), 'utf8')
  assert.equal(page.includes('wa.me'), false)
  assert.equal(page.includes('whatsapp'), false)
  assert.equal(demoSrc.includes('1718555'), false)
  assert.equal(apiSrc.includes('platoonGraphicsOfficeDemo'), false)
})

function noteBox() {
  let note = ''
  const history = []
  const setNote = (value) => {
    note = typeof value === 'function' ? value(note) : value
    history.push(note)
  }
  return {
    get note() { return note },
    history,
    setNote,
  }
}

test('the public Downloading line clears when the graphic finishes or fails', async () => {
  const school = { name: 'Yeshivas Tomchei (Sample)' }
  const graphic = { id: 'g1', classLabel: 'Kitah Alef', className: '1-A' }
  const period = { month: 'Kislev', year: 5787 }

  let release
  const pending = noteBox()
  const running = graphics.runPublicGraphicDownload({
    school,
    graphic,
    ...period,
    setNote: pending.setNote,
    buildPoster: () => new Promise((resolve) => { release = () => resolve(true) }),
  })
  assert.deepEqual(pending.history, ['Downloading Yeshivas Tomchei (Sample).'])
  release()
  await running
  assert.deepEqual(pending.history, ['Downloading Yeshivas Tomchei (Sample).', ''])
  assert.equal(pending.note, '')

  const failed = noteBox()
  await graphics.runPublicGraphicDownload({
    school,
    graphic,
    ...period,
    setNote: failed.setNote,
    buildPoster: async () => { throw new Error('canvas failed') },
  })
  assert.deepEqual(failed.history, ['Downloading Yeshivas Tomchei (Sample).', ''])

  const unposted = noteBox()
  await graphics.runPublicGraphicDownload({
    school,
    graphic,
    ...period,
    setNote: unposted.setNote,
    buildPoster: async () => false,
  })
  assert.deepEqual(unposted.history, [
    'Downloading Yeshivas Tomchei (Sample).',
    'This graphic has not been posted yet.',
  ])

  const posted = noteBox()
  let saved = null
  await graphics.runPublicGraphicDownload({
    school,
    graphic: { ...graphic, fileUrl: '/files/a.png' },
    ...period,
    setNote: posted.setNote,
    downloadFile: (url, name) => { saved = { url, name } },
  })
  assert.equal(saved.url, '/files/a.png')
  assert.match(saved.name, /kitah-alef/)
  assert.deepEqual(posted.history, ['Downloading Yeshivas Tomchei (Sample), Kitah Alef.', ''])

  const postedFail = noteBox()
  await graphics.runPublicGraphicDownload({
    school,
    graphic: { fileUrl: '/files/a.png' },
    ...period,
    setNote: postedFail.setNote,
    downloadFile: () => { throw new Error('blocked') },
  })
  assert.deepEqual(postedFail.history, ['Downloading Yeshivas Tomchei (Sample), Top 10 School.', ''])

  const shared = noteBox()
  let finishShare
  const shareRace = graphics.runPublicGraphicDownload({
    school,
    graphic,
    ...period,
    setNote: shared.setNote,
    buildPoster: () => new Promise((resolve) => { finishShare = resolve }),
  })
  shared.setNote('Link copied.')
  finishShare(true)
  await shareRace
  assert.equal(shared.note, 'Link copied.')

  let current = 1
  const overlap = noteBox()
  let finishOld
  let finishNew
  const older = graphics.runPublicGraphicDownload({
    school,
    graphic,
    ...period,
    setNote: overlap.setNote,
    buildPoster: () => new Promise((resolve) => { finishOld = resolve }),
    isCurrent: () => current === 1,
  })
  current = 2
  const newer = graphics.runPublicGraphicDownload({
    school,
    graphic: { id: 'g2', classLabel: 'Kitah Beis' },
    ...period,
    setNote: overlap.setNote,
    buildPoster: () => new Promise((resolve) => { finishNew = resolve }),
    isCurrent: () => current === 2,
  })
  assert.equal(overlap.note, 'Downloading Yeshivas Tomchei (Sample).')
  finishOld(true)
  await older
  assert.equal(overlap.note, 'Downloading Yeshivas Tomchei (Sample).')
  finishNew(true)
  await newer
  assert.equal(overlap.note, '')

  const page = readFileSync(new URL('../../src/pages/PlatoonGraphics.jsx', import.meta.url), 'utf8')
  assert.match(page, /runPublicGraphicDownload/)
})

test('the public share line clears when the share finishes, is cancelled, or fails', async () => {
  let release
  const pending = noteBox()
  const running = graphics.runPublicGraphicShare({
    setNote: pending.setNote,
    share: (onAction) => new Promise((resolve) => {
      onAction('share-link')
      release = () => resolve('share-link')
    }),
  })
  assert.deepEqual(pending.history, ['Share sheet opened.'])
  release()
  await running
  assert.deepEqual(pending.history, ['Share sheet opened.', ''])
  assert.equal(pending.note, '')

  const copied = noteBox()
  await graphics.runPublicGraphicShare({
    setNote: copied.setNote,
    share: async (onAction) => {
      onAction('copy-link')
    },
  })
  assert.deepEqual(copied.history, ['Link copied.', ''])

  const started = noteBox()
  await graphics.runPublicGraphicShare({
    setNote: started.setNote,
    share: async (onAction) => {
      onAction('download')
    },
  })
  assert.deepEqual(started.history, ['Download started.', ''])

  const cancelled = noteBox()
  await graphics.runPublicGraphicShare({
    setNote: cancelled.setNote,
    share: async (onAction) => {
      onAction('share-link')
      const err = new Error('cancelled')
      err.name = 'AbortError'
      throw err
    },
  })
  assert.deepEqual(cancelled.history, ['Share sheet opened.', ''])

  const failed = noteBox()
  await graphics.runPublicGraphicShare({
    setNote: failed.setNote,
    share: async () => {
      throw new Error('share failed')
    },
  })
  assert.deepEqual(failed.history, ['Could not share. Use Download instead.', ''])

  const failedAfter = noteBox()
  await graphics.runPublicGraphicShare({
    setNote: failedAfter.setNote,
    share: async (onAction) => {
      onAction('share-file')
      throw new Error('sheet failed')
    },
  })
  assert.deepEqual(failedAfter.history, ['Share sheet opened.', 'Could not share. Use Download instead.', ''])
  assert.equal(failedAfter.note, '')

  const downloading = noteBox()
  downloading.setNote('Downloading Yeshivas Tomchei (Sample).')
  await graphics.runPublicGraphicShare({
    setNote: downloading.setNote,
    isCurrent: () => false,
    share: async (onAction) => {
      onAction('copy-link')
    },
  })
  assert.equal(downloading.note, 'Downloading Yeshivas Tomchei (Sample).')

  assert.equal(graphics.publicShareStatus('download'), 'Download started.')
  assert.equal(graphics.publicShareStatus('copy-link'), 'Link copied.')
  assert.equal(graphics.publicShareStatus('share-link'), 'Share sheet opened.')
  assert.equal(graphics.publicShareStatus('share-file'), 'Share sheet opened.')

  const page = readFileSync(new URL('../../src/pages/PlatoonGraphics.jsx', import.meta.url), 'utf8')
  const admin = readFileSync(new URL('../../src/pages/SchoolGraphicsShare.jsx', import.meta.url), 'utf8')
  assert.match(page, /runPublicGraphicShare/)
  assert.equal(admin.includes('runPublicGraphicShare'), false)
  assert.match(admin, /Could not share\. Use Download or copy the link\./)
})

test('admin Share Graphics notes clear after a few seconds, and a month change wins', () => {
  assert.ok(graphics.ADMIN_SHARE_NOTE_MS >= 2000 && graphics.ADMIN_SHARE_NOTE_MS <= 6000)

  const started = noteBox()
  let finishDownload = null
  const cancelDownload = graphics.holdAdminShareNote({
    setNote: started.setNote,
    message: 'Download started.',
    schedule: (fn, ms) => {
      assert.equal(ms, graphics.ADMIN_SHARE_NOTE_MS)
      finishDownload = fn
      return 1
    },
    cancel: () => { finishDownload = null },
  })
  assert.equal(started.note, 'Download started.')
  finishDownload()
  assert.equal(started.note, '')
  cancelDownload()
  assert.equal(finishDownload, null)

  const copied = noteBox()
  let finishCopy = null
  let copyStillCurrent = true
  graphics.holdAdminShareNote({
    setNote: copied.setNote,
    message: 'Link copied.',
    isCurrent: () => copyStillCurrent,
    schedule: (fn, ms) => {
      assert.equal(ms, graphics.ADMIN_SHARE_NOTE_MS)
      finishCopy = fn
      return 2
    },
  })
  assert.equal(copied.note, 'Link copied.')
  copyStillCurrent = false
  finishCopy()
  assert.equal(copied.note, 'Link copied.')

  const replaced = noteBox()
  let finishReplaced = null
  graphics.holdAdminShareNote({
    setNote: replaced.setNote,
    message: 'Link copied.',
    schedule: (fn) => { finishReplaced = fn; return 3 },
  })
  replaced.setNote('Download started.')
  finishReplaced()
  assert.equal(replaced.note, 'Download started.')

  const stale = noteBox()
  stale.setNote('Download started.')
  let scheduled = false
  graphics.holdAdminShareNote({
    setNote: stale.setNote,
    message: 'Link copied.',
    isCurrent: () => false,
    schedule: () => { scheduled = true; return 4 },
  })
  assert.equal(stale.note, 'Download started.')
  assert.equal(scheduled, false)

  const admin = readFileSync(new URL('../../src/pages/SchoolGraphicsShare.jsx', import.meta.url), 'utf8')
  assert.match(admin, /holdAdminShareNote/)
  assert.match(admin, /function clearShareNote\(/)
  assert.match(admin, /writeParams\(next\) \{\s*clearShareNote\(\)/)
  assert.match(admin, /Link copied\./)
  assert.match(admin, /Download started\./)
  assert.equal(admin.includes('runPublicGraphicShare'), false)
})

test('a school with no graphics this month says to pick a different month', async () => {
  const page = readFileSync(new URL('../../src/pages/PlatoonGraphics.jsx', import.meta.url), 'utf8')
  assert.match(page, /No Perfect Platoon graphics for this school this month\./)
  assert.match(page, /<p className="mt-3 text-sm text-navy">Pick a different month\.<\/p>/)
  assert.equal(page.includes('Search for a school'), false)
  assert.equal(page.includes('<Link'), false)
  const i18n = await import('@/lib/i18n.js')
  assert.equal(i18n.lookup('fr', 'Pick a different month.'), 'Pick a different month.')
  assert.equal(i18n.lookup('en', 'Pick a different month.'), 'Pick a different month.')
})
