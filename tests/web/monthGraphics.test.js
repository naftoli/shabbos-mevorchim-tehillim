import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { topTenFromRace, rankRace } from '../../src/lib/schoolRace.js'
import { topBaseArt } from '../../src/lib/baseRank.js'
import {
  TEACHER_GRAPHICS_CHANNEL,
  compareSchoolGraphics,
  graphicMonthChoices,
  graphicSharePath,
  previousCampaignMonth,
  teacherPacketMessage,
} from '../../src/lib/monthGraphics.js'
import { fitGraphicSize, wrapGraphicLines } from '../../src/lib/graphicFit.js'
import { graphicNameBox, packGraphicWords } from '../../src/lib/graphicWords.js'
import layout from '../../src/lib/graphicLayout.json' with { type: 'json' }
import { toPublicSchools } from '../../src/lib/platoonGraphics.js'
import {
  demoArchiveRows,
  demoPublicPlatoonGraphics,
  isDemoArchivePeriod,
} from '../../src/lib/platoonGraphicsDemo.js'
import { demoOfficePlatoonGraphics, demoMarkSchoolSent } from '../../src/lib/platoonGraphicsOfficeDemo.js'
import { demoRaceSchools } from '../../src/services/api.js'
import { CAMPAIGN_YEAR, CURRENT_MONTH } from '../../src/data/demo.js'
import { MONTH_HEB } from '../../src/data/ladders.js'
import { fitGraphicMonth } from '../../src/lib/graphicMonth.js'

const memory = new Map()
globalThis.sessionStorage = globalThis.sessionStorage || {
  getItem: (key) => (memory.has(key) ? memory.get(key) : null),
  setItem: (key, value) => memory.set(key, String(value)),
  removeItem: (key) => memory.delete(key),
}

test('top 10 uses the finished Race place, and 11+ is left out', () => {
  const rows = []
  for (let n = 1; n <= 9; n += 1) {
    rows.push({ id: n, name: `School ${String(n).padStart(2, '0')}`, pctMet: 100 - n, metMonth: 10 })
  }
  rows.push({ id: 10, name: 'Tied B', pctMet: 90, metMonth: 5 })
  rows.push({ id: 11, name: 'Tied A', pctMet: 90, metMonth: 5 })
  rows.push({ id: 12, name: 'After', pctMet: 89, metMonth: 50 })
  const ranked = rankRace(rows, 'finished')
  const top = topTenFromRace(rows)
  assert.deepEqual(top.map((row) => row.rank), ranked.filter((row) => row.rank <= 10).map((row) => row.rank))
  assert.equal(top.find((row) => row.name === 'Tied A').rank, 10)
  assert.equal(top.find((row) => row.name === 'Tied B').rank, 10)
  assert.equal(top.some((row) => row.name === 'After'), false)
  assert.equal(topBaseArt(top[0].rank), 'design/top-base-1.webp')
  assert.equal(topBaseArt(11), null)
})

test('the public shape keeps a Top 10 badge and drops phones and student names', () => {
  const schools = toPublicSchools([{
    id: 61,
    name: 'Cheder Menachem (Sample)',
    whatsapp: '17185550101',
    graphics: [
      {
        id: 'top-61',
        kind: 'top10',
        rank: 3,
        classLabel: 'Top 10 School',
        student: 'Mendel K.',
        teacher: 'Rabbi Cohen',
        sent: true,
      },
      { id: 9, className: '1-A', grade: '1', fileUrl: '/x.png' },
    ],
  }])
  const json = JSON.stringify(schools)
  assert.equal(schools[0].graphics[0].kind, 'top10')
  assert.equal(schools[0].graphics[0].rank, 3)
  assert.equal(schools[0].graphics[0].classLabel, 'Top 10 School')
  assert.equal(schools[0].graphics[1].kind, 'platoon')
  assert.equal(schools[0].graphics[1].classLabel, 'Kitah Alef-A')
  assert.equal(schools[0].whatsapp, undefined)
  assert.equal(json.includes('17185550101'), false)
  assert.equal(json.includes('Mendel'), false)
  assert.equal(json.includes('Rabbi'), false)
  assert.equal(json.includes('"sent"'), false)
})

test('demo graphics follow The Race for this month and keep last month’s set', () => {
  const race = demoRaceSchools()
  const data = demoPublicPlatoonGraphics(undefined, race)
  const json = JSON.stringify(data)
  assert.equal(json.includes('Mendel'), false)
  assert.equal(json.includes('whatsapp'), false)
  assert.equal(json.includes('1718555'), false)
  const tops = data.schools.flatMap((school) => school.graphics.filter((graphic) => graphic.kind === 'top10'))
  const expected = topTenFromRace(race)
  assert.equal(tops.length, expected.length)
  assert.deepEqual(
    tops.map((graphic) => graphic.rank).sort((a, b) => a - b),
    expected.map((row) => row.rank).sort((a, b) => a - b),
  )
  assert.ok(tops.every((graphic) => graphic.rank >= 1 && graphic.rank <= 10))
  const cheder = data.schools.find((school) => school.id === 'cheder-menachem-sample')
  assert.equal(cheder.graphics.some((graphic) => graphic.kind === 'top10'), true)
  assert.equal(cheder.graphics.some((graphic) => graphic.classLabel === 'Kitah Alef-A'), true)

  const prev = previousCampaignMonth(CAMPAIGN_YEAR, CURRENT_MONTH)
  assert.equal(isDemoArchivePeriod({ month: prev.month, year: prev.year }), true)
  const archived = demoPublicPlatoonGraphics({ month: prev.month, year: prev.year })
  assert.equal(archived.month, prev.month)
  assert.notEqual(JSON.stringify(archived.schools), JSON.stringify(data.schools))
  const archivedCheder = archived.schools.find((school) => school.id === 'cheder-menachem-sample')
  assert.equal(archivedCheder.graphics.some((graphic) => graphic.classLabel === 'Kitah Ches-A'), true)
  assert.equal(archivedCheder.graphics.some((graphic) => graphic.classLabel === 'Kitah Alef-A'), false)
  assert.equal(demoArchiveRows().some((row) => row.kind === 'top10' && row.rank === 6), true)
  assert.equal(demoPublicPlatoonGraphics({ month: 'Nissan', year: 5700 }).schools.length, 0)
})

test('the office demo shows Top 10 with the platoons and hides other schools from a school admin', () => {
  memory.clear()
  const race = demoRaceSchools()
  const hq = demoOfficePlatoonGraphics(undefined, { kind: 'super' }, race)
  const cheder = hq.schools.find((school) => school.id === 'cheder-menachem-sample')
  assert.equal(cheder.graphics.some((graphic) => graphic.kind === 'top10' && !graphic.sent), true)
  assert.equal(cheder.whatsapp, '17185550101')
  const bais = hq.schools.find((school) => school.id === 'bais-chaya-mushka-sample')
  assert.equal(bais.graphics.every((graphic) => graphic.sent), true)

  const one = demoOfficePlatoonGraphics(undefined, { kind: 'school', schoolId: 'cheder-menachem-sample' }, race)
  const oneJson = JSON.stringify(one)
  assert.equal(one.schools.length, 1)
  assert.equal(oneJson.includes('17185550102'), false)
  assert.equal(oneJson.includes('Mendel'), false)

  demoMarkSchoolSent('cheder-menachem-sample')
  const after = demoOfficePlatoonGraphics(undefined, { kind: 'super' }, race)
  const again = after.schools.find((school) => school.id === 'cheder-menachem-sample')
  assert.equal(again.graphics.every((graphic) => graphic.sent), true)
})

test('long school names wrap on spaces and shrink to stay inside the poster', () => {
  const width = (text) => text.length
  const lines = wrapGraphicLines(['CHEDER', 'CHABAD', 'PHILADELPHIA'], 'PHILADELPHIA'.length, width)
  assert.deepEqual(lines, ['CHEDER', 'CHABAD', 'PHILADELPHIA'])
  const short = fitGraphicSize({
    words: ['OHR'],
    maxWidth: 100,
    maxHeight: 80,
    maxSize: 40,
    minSize: 8,
    measure: (size, text) => text.length * size * 0.5,
    capHeight: (size) => size * 0.7,
    linePitch: (size) => size * 0.7 * 1.176,
  })
  const long = fitGraphicSize({
    words: ['THIS', 'SCHOOL', 'NAME', 'IS', 'MUCH', 'TOO', 'LONG', 'FOR', 'ONE', 'LINE'],
    maxWidth: 100,
    maxHeight: 80,
    maxSize: 40,
    minSize: 8,
    measure: (size, text) => text.length * size * 0.5,
    capHeight: (size) => size * 0.7,
    linePitch: (size) => size * 0.7 * 1.176,
  })
  assert.ok(long.size < short.size)
  assert.ok(long.lines.length > 1)
  assert.ok(long.height <= 80.5)
})

test('a parent link is one graphic, and teachers are not texted from this page', () => {
  assert.equal(
    graphicSharePath('cheder-menachem-sample', 'top-cheder-menachem-sample', { year: 5787, month: 'Kislev' }),
    '/platoon-graphics/cheder-menachem-sample/share/top-cheder-menachem-sample?year=5787&month=Kislev',
  )
  assert.equal(TEACHER_GRAPHICS_CHANNEL.deliversToTeachers, false)
  assert.match(teacherPacketMessage({ schoolName: 'Cheder', month: 'Kislev', year: 5787, link: 'https://example.test/g' }), /teachers/)
  const choices = graphicMonthChoices(5787, 'Tishrei')
  assert.equal(choices[0].month, 'Elul')
  assert.equal(choices[0].year, 5786)
  assert.equal(compareSchoolGraphics({ kind: 'top10', classLabel: 'Top 10 School' }, { kind: 'platoon', classLabel: 'Kitah Alef' }) < 0, true)

  const share = readFileSync(new URL('../../src/pages/GraphicShare.jsx', import.meta.url), 'utf8')
  const schoolPage = readFileSync(new URL('../../src/pages/SchoolGraphicsShare.jsx', import.meta.url), 'utf8')
  const office = readFileSync(new URL('../../src/pages/PlatoonGraphicsOffice.jsx', import.meta.url), 'utf8')
  for (const src of [share, schoolPage]) {
    assert.equal(src.includes('wa.me'), false)
    assert.equal(src.includes('student'), false)
    assert.equal(src.includes('teacherName'), false)
  }
  assert.match(TEACHER_GRAPHICS_CHANNEL.summary, /does not text or email teachers/)
  assert.match(schoolPage, /TEACHER_GRAPHICS_CHANNEL\.summary/)
  assert.match(schoolPage, /Share with all teachers/)
  assert.match(share, /getPublicPlatoonGraphics/)
  assert.equal(share.includes('getOfficePlatoonGraphics'), false)
  assert.match(office, /Send to school/)
})

// Soldier #26: the school name on the picture was cut off at the top and bottom.
test('long school names are fitted inside their box on the 1080 square', () => {
  const fake = {
    font: '',
    measureText(text) {
      const size = Number.parseFloat(this.font)
      return {
        width: text.length * size * 0.45,
        actualBoundingBoxAscent: text === 'H' ? size * 0.7 : 0,
        actualBoundingBoxDescent: 0,
      }
    },
  }
  const side = 1080
  const names = [
    'Cheder Menachem (Sample)',
    'Bais Chaya Mushka Of The Greater Metropolitan Area Girls Division',
    'Yeshiva Tomchei Tmimim Lubavitch of Crown Heights Brooklyn New York Elementary',
    'Supercalifragilisticexpialidocious',
  ]
  const spots = [
    { box: layout.top.name, opts: { fontFamily: '"Bebas Neue"', scaleX: layout.displayScaleX, upper: true, capFraction: layout.top.cap } },
    { box: layout.top.nameColumn, opts: { fontFamily: '"Bebas Neue"', scaleX: layout.displayScaleX, upper: true, capFraction: layout.top.cap } },
    { box: layout.platoon.name, opts: { fontFamily: '"Montserrat ExtraBold Italic"', scaleX: layout.italicScaleX, upper: false, capFraction: layout.platoon.nameCap } },
    { box: layout.platoon.nameColumn, opts: { fontFamily: '"Montserrat ExtraBold Italic"', scaleX: layout.italicScaleX, upper: false, capFraction: layout.platoon.nameCap } },
    { box: layout.platoon.className, opts: { fontFamily: '"Bebas Neue"', scaleX: layout.displayScaleX, upper: true, capFraction: layout.platoon.classCap } },
  ]
  for (const { box, opts } of spots) {
    for (const name of names) {
      const packed = packGraphicWords(box, name, opts, fake)
      assert.ok(packed.lines.length >= 1, name)
      const cap = packed.size * 0.7
      const top = packed.lines[0].y - cap
      const bottom = packed.lines[packed.lines.length - 1].y
      const block = bottom - top
      assert.ok(top >= box.y * side - 0.6, `${name}: top ${top} is above the box`)
      assert.ok(bottom <= (box.y + box.h) * side + 0.6, `${name}: bottom ${bottom} is below the box`)
      const boxMid = (box.y + box.h / 2) * side
      const mid = (top + bottom) / 2
      if (block <= box.h * side + 0.6) {
        assert.ok(Math.abs(mid - boxMid) <= 1.5, `${name}: center ${mid} is off the box center ${boxMid}`)
      }
      for (const line of packed.lines) {
        assert.ok(fake.measureText.call({ font: `${packed.size}px x` }, line.text).width * opts.scaleX <= box.w * side + 0.6, `${name}: line too wide`)
      }
    }
  }
  const longName = 'Bais Chaya Mushka of the Greater Los Angeles Girls Elementary School (Sample)'
  const topOpts = spots[0].opts
  const platoonOpts = spots[2].opts
  assert.equal(graphicNameBox('top10', longName, topOpts, false, fake), layout.top.nameColumn)
  assert.equal(graphicNameBox('top10', 'Cheder Menachem (Sample)', topOpts, false, fake), layout.top.nameColumn)
  assert.equal(graphicNameBox('top10', longName, topOpts, true, fake), layout.top.name)
  assert.equal(graphicNameBox('platoon', longName, platoonOpts, false, fake), layout.platoon.nameColumn)
  assert.equal(graphicNameBox('platoon', 'Cheder Menachem (Sample)', platoonOpts, false, fake), layout.platoon.name)
  assert.equal(graphicNameBox('platoon', longName, platoonOpts, true, fake), layout.platoon.name)
  assert.ok(layout.top.nameColumn.w < layout.top.name.w)
  assert.ok(layout.top.nameColumn.h > layout.top.name.h)
  assert.ok(Math.abs((layout.top.nameColumn.y + layout.top.nameColumn.h / 2) - 0.53) < 0.02)
  assert.ok(layout.platoon.nameColumn.w < layout.platoon.name.w)
  assert.ok(layout.platoon.nameColumn.y + 0.01 >= layout.platoon.className.y + layout.platoon.className.h)
  const column = packGraphicWords(layout.top.nameColumn, longName, topOpts, fake)
  const wide = packGraphicWords(layout.top.name, longName, topOpts, fake)
  assert.ok(column.lines.length > wide.lines.length, 'the column wraps a long name onto more lines')
  // The card draws words through the same function as the download, by baseline, and clips nothing.
  const art = readFileSync(new URL('../../src/components/MonthGraphicArt.jsx', import.meta.url), 'utf8')
  const poster = readFileSync(new URL('../../src/lib/graphicPoster.js', import.meta.url), 'utf8')
  assert.match(art, /packGraphicWords/)
  assert.match(art, /graphicNameBox/)
  assert.match(poster, /packGraphicWords/)
  assert.match(poster, /graphicNameBox/)
  const php = readFileSync(new URL('../../api/graphicArt.php', import.meta.url), 'utf8')
  assert.match(php, /wwtcSchoolNameBox/)
  assert.equal(art.includes('overflow-hidden'), false)
})

test('the poster header uses the Hebrew month the app already has', () => {
  assert.equal(fitGraphicMonth('Kislev').text, MONTH_HEB.Kislev)
  assert.equal(fitGraphicMonth('Teves').text, MONTH_HEB.Teves)
  assert.equal(fitGraphicMonth('Shvat').text, MONTH_HEB.Shvat)
  assert.equal(fitGraphicMonth('Shevat').text, MONTH_HEB.Shvat)
  assert.equal(fitGraphicMonth('Adar I').text, MONTH_HEB['Adar I'])
  assert.equal(fitGraphicMonth('Adar II').text, MONTH_HEB['Adar II'])
  assert.equal(fitGraphicMonth('Adar 2').text, MONTH_HEB['Adar II'])
  assert.equal(fitGraphicMonth(''), null)
  assert.equal(MONTH_HEB['Adar II'], 'אדר ב׳')
  const php = readFileSync(new URL('../../api/graphicArt.php', import.meta.url), 'utf8')
  for (const heb of Object.values(MONTH_HEB)) {
    assert.ok(php.includes(heb), heb)
  }
  const art = readFileSync(new URL('../../src/components/MonthGraphicArt.jsx', import.meta.url), 'utf8')
  const poster = readFileSync(new URL('../../src/lib/graphicPoster.js', import.meta.url), 'utf8')
  assert.match(art, /fitGraphicMonth/)
  assert.match(poster, /fitGraphicMonth/)
  assert.match(php, /wwtcDrawGraphicMonth/)
  assert.ok(layout.month.right > layout.month.minLeft)
  assert.ok(layout.month.baseline > 0 && layout.month.size > 0)
})
