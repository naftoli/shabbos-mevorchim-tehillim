// French is the static sheet. Hebrew, Russian, and Italian use POST /translate.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (path) => readFileSync(join(root, path), 'utf8')

const {
  TARGET_LANGS,
  LANG_STORAGE_KEY,
  htmlAttrsFor,
  looksLikeSecret,
  shouldTranslateText,
  splitEdges,
  readStoredLang,
  writeStoredLang,
  lookup,
} = await import('../../src/lib/pageTranslate.js')
const { FRENCH_ENTRY_COUNT } = await import('../../src/lib/i18n.js')

test('french is left to right and hebrew is right to left', () => {
  assert.deepEqual(htmlAttrsFor('fr'), { dir: 'ltr', lang: 'fr' })
  assert.deepEqual(htmlAttrsFor('en'), { dir: 'ltr', lang: 'en' })
  assert.deepEqual(htmlAttrsFor('he'), { dir: 'rtl', lang: 'he' })
  assert.deepEqual(TARGET_LANGS.map((item) => item.code), ['he', 'ru', 'it', 'fr'])
})

test('the language choice is remembered for the site languages', () => {
  const box = new Map()
  const storage = {
    getItem: (key) => (box.has(key) ? box.get(key) : null),
    setItem: (key, value) => box.set(key, value),
  }
  assert.equal(LANG_STORAGE_KEY, 'wwtc.lang')
  assert.equal(readStoredLang(storage), 'en')
  writeStoredLang(storage, 'fr')
  assert.equal(readStoredLang(storage), 'fr')
  writeStoredLang(storage, 'he')
  assert.equal(readStoredLang(storage), 'he')
  writeStoredLang(storage, 'ru')
  assert.equal(readStoredLang(storage), 'ru')
  writeStoredLang(storage, 'it')
  assert.equal(readStoredLang(storage), 'it')
  writeStoredLang(storage, 'es')
  assert.equal(readStoredLang(storage), 'en')
  writeStoredLang(storage, 'pt')
  assert.equal(readStoredLang(storage), 'en')
})

test('secrets and hebrew are not treated as copy to translate', () => {
  assert.equal(shouldTranslateText('Home'), true)
  assert.equal(shouldTranslateText('2015-05-05'), false)
  assert.equal(looksLikeSecret('123456'), true)
  assert.equal(shouldTranslateText('שַׁבָּת מְבָרְכִים'), false)
  const { lead, core, tail } = splitEdges('  Home  ')
  assert.equal(core, 'Home')
  assert.equal(`${lead}${core}${tail}`, '  Home  ')
})

test('the approved french sheet is used exactly', () => {
  assert.equal(FRENCH_ENTRY_COUNT, 1048)
  assert.equal(lookup('fr', 'Kapitelach'), 'Chapitres')
  assert.equal(lookup('fr', 'Minutes'), 'Minutes')
  assert.equal(lookup('fr', 'Pre 1A'), 'Pre-1A')
  assert.equal(lookup('fr', 'Train by 12th'), "D'ici la 12e")
  assert.equal(lookup('fr', 'Train by 5th'), "D'ici la 5e")
  assert.equal(lookup('fr', '120 Min'), '120 min')
  assert.equal(lookup('en', 'Home'), 'Home')
  assert.equal(lookup('fr', 'Home'), 'Accueil')
  assert.equal(lookup('fr', 'How It Works'), 'Comment ça marche')
  assert.equal(lookup('fr', 'Quota reached!'), 'Quota atteint !')
  assert.equal(lookup('fr', 'Menu'), 'Menu')
  assert.equal(lookup('fr', 'Graphics'), 'Graphismes')
  assert.equal(lookup('fr', 'Since 5778'), 'Depuis 5778')
  assert.equal(lookup('fr', 'Yes, submit'), 'Oui, envoyer')
  assert.equal(lookup('fr', 'Yes, that’s correct'), "Oui, c'est exact")
  assert.equal(lookup('fr', 'Language'), 'Langue')
  assert.equal(lookup('fr', '42% of goal'), "42 % de l'objectif")
  assert.equal(
    lookup('fr', 'Saved. Rivka Cohen finishes 80 kapitlach by 5th grade.'),
    "Enregistré. Rivka Cohen termine 80 chapitres d'ici 5th grade.",
  )
  assert.equal(
    lookup('fr', 'תשרי — your school in the world, your platoon in your base, and you among the Chayolim in your base.'),
    'תשרי — votre école dans le monde, votre peloton dans votre base, et vous parmi les Chayolim de votre base.',
  )
  assert.equal(lookup('fr', 'This string is not on the sheet.'), 'This string is not on the sheet.')
  assert.equal(lookup('fr', 'Open'), 'Ouvrir')
  assert.equal(lookup('fr', '1st'), '1re')
  assert.equal(lookup('fr', 'Pre-1A'), 'Pre-1A')
  assert.equal(lookup('fr', '8th grade'), '8e année')
  assert.equal(lookup('fr', 'Ladder 12'), 'Échelle 12')
  assert.equal(lookup('fr', "Hi Rivka, I'm your virtual commander."), 'Salut Rivka, je suis votre commandant virtuel.')
  assert.equal(lookup('fr', 'Mute Your Virtual Commander'), 'Couper le son de Your Virtual Commander')
  assert.equal(lookup('fr', '12 Min'), '12 min')
  assert.equal(
    lookup('fr', 'Give one soldier their own finish: how many kapitlach (1–150), and by which grade.'),
    'Donnez à un soldat son propre but : combien de chapitres (1–150), et en quelle classe.',
  )
  assert.equal(
    lookup('fr', "Mazel tov from the Tzivos Hashem Worldwide Tehillim Club! Sample Cheder's graphics for Kislev 5787 are ready: https://example.com"),
    'Mazel tov de la part du Worldwide Tehillim Club de Tzivos Hashem ! Les graphics de Sample Cheder pour Kislev 5787 sont prêts : https://example.com',
  )
  assert.equal(lookup('he', 'Home'), 'Home')
  assert.equal(lookup('ru', 'Home'), 'Home')
})

test('the header offers every site language', () => {
  const layout = read('src/components/Layout.jsx')
  const buttons = read('src/components/LanguageSwitch.jsx') + read('src/lib/pageTranslate.js')
  assert.equal(layout.split('<LanguageSwitch').length - 1, 2)
  for (const label of ['English', 'Hebrew', 'Russian', 'Italian', 'French']) {
    assert.match(buttons, new RegExp(`label: '${label}'`))
  }
})

test('french copy comes from the static sheet', () => {
  const source = read('src/lib/pageTranslate.js')
  const apply = source.slice(source.indexOf('export function applyLocale'))
  const remoteAt = apply.indexOf('export function uniqueMissing')
  const frenchOnly = remoteAt === -1 ? apply : apply.slice(0, remoteAt)
  assert.equal(frenchOnly.includes('fetch('), false)
  assert.equal(frenchOnly.includes('/translate'), false)
  assert.match(source, /if \(!root \|\| lang !== 'fr'\) return/)
  assert.equal(read('src/lib/i18n.js').includes('WWTC_AI_KEY'), false)
})
