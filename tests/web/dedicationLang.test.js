import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  normalizeTexts,
  packDedication,
  readDemoArmyDedication,
  resetArmyDedicationMemory,
  savedDedicationTexts,
  textForLanguage,
  writeDemoArmyDedication,
} from '../../src/lib/armyDedication.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (path) => readFileSync(join(root, path), 'utf8')

test('a language with text is shown, and an empty language uses English', () => {
  const dedication = packDedication({
    en: ' For the army ',
    he: ' לזכות ',
    fr: '',
    ru: '  ',
  }, { year: 5786, month: 'Kislev' })
  assert.equal(dedication.text, 'For the army')
  assert.deepEqual(dedication.texts, { en: 'For the army', he: 'לזכות' })
  assert.equal(textForLanguage(dedication, 'he'), 'לזכות')
  assert.equal(textForLanguage(dedication, 'fr'), 'For the army')
  assert.equal(textForLanguage(dedication, 'ru'), 'For the army')
  assert.equal(textForLanguage(dedication, 'en'), 'For the army')
  assert.equal(textForLanguage(dedication, 'it'), 'For the army')
})

test('an older dedication that only has text still reads as English', () => {
  const legacy = { month: 'Cheshvan', year: 5786, text: 'In memory of the shluchim.' }
  assert.equal(textForLanguage(legacy, 'fr'), 'In memory of the shluchim.')
  assert.equal(textForLanguage(legacy, 'he'), 'In memory of the shluchim.')
  assert.deepEqual(savedDedicationTexts(legacy, ['en', 'he', 'fr']), {
    en: 'In memory of the shluchim.',
    he: '',
    fr: '',
  })
})

test('clearing every language removes the dedication', () => {
  assert.equal(packDedication({ en: '  ', he: '' }, { year: 5786, month: 'Kislev' }), null)
  assert.equal(textForLanguage(null, 'fr'), '')
  assert.deepEqual(normalizeTexts('  For the army  '), { en: 'For the army' })
})

test('French-only text shows in French and nowhere else', () => {
  const dedication = packDedication({ fr: 'Pour l’armée' }, { year: 5786, month: 'Kislev' })
  assert.equal(dedication.text, '')
  assert.equal(textForLanguage(dedication, 'fr'), 'Pour l’armée')
  assert.equal(textForLanguage(dedication, 'en'), '')
  assert.equal(textForLanguage(dedication, 'he'), '')
})

test('demo storage keeps each language in memory', () => {
  resetArmyDedicationMemory()
  const period = { year: 5786, month: 'Kislev' }
  assert.deepEqual(readDemoArmyDedication(period, { text: 'default' }), { text: 'default' })
  writeDemoArmyDedication({ en: 'English line', he: 'עברית', fr: '' }, period)
  const saved = readDemoArmyDedication(period, { text: 'default' })
  assert.equal(textForLanguage(saved, 'he'), 'עברית')
  assert.equal(textForLanguage(saved, 'it'), 'English line')
  writeDemoArmyDedication({ en: '', he: '', fr: '', ru: '', it: '' }, period)
  assert.equal(readDemoArmyDedication(period, { text: 'default' }), null)
  resetArmyDedicationMemory()
})

test('HQ types one dedication box per site language, and the home page reads the visitor language', () => {
  const admin = read('src/pages/AdminDashboard.jsx')
  const home = read('src/pages/Home.jsx')
  assert.match(admin, /DEDICATION_LANGS/)
  assert.match(admin, /Falls back to English/)
  assert.match(admin, /setArmyDedication\(texts\)/)
  assert.match(home, /textForLanguage\(dedication, lang\)/)
  assert.match(home, /data-no-translate/)
})
