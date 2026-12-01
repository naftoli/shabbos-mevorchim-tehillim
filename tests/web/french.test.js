// French is a static locale. The page does not call POST /translate.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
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

test('hebrew is right to left and the other locales stay left to right', () => {
  assert.deepEqual(htmlAttrsFor('fr'), { dir: 'ltr', lang: 'fr' })
  assert.deepEqual(htmlAttrsFor('en'), { dir: 'ltr', lang: 'en' })
  assert.deepEqual(htmlAttrsFor('he'), { dir: 'rtl', lang: 'he' })
  assert.deepEqual(htmlAttrsFor('ru'), { dir: 'ltr', lang: 'ru' })
  assert.deepEqual(htmlAttrsFor('it'), { dir: 'ltr', lang: 'it' })
  assert.deepEqual(TARGET_LANGS.map((item) => item.code), ['he', 'ru', 'it', 'fr'])
})

test('the language choice is remembered for each site language', () => {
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
  assert.equal(FRENCH_ENTRY_COUNT, 1038)
  assert.equal(lookup('en', 'Home'), 'Home')
  assert.equal(lookup('fr', 'Home'), 'Accueil')
  assert.equal(lookup('fr', 'How It Works'), 'Comment ça marche')
  assert.equal(lookup('fr', 'Quota reached!'), 'Quota atteinte !')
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
  // {month} matches an English month name. A Hebrew month stays as written.
  assert.equal(
    lookup('fr', 'תשרי — your school in the world, your platoon in your base, and you among the Chayolim in your base.'),
    'תשרי — your school in the world, your platoon in your base, and you among the Chayolim in your base.',
  )
  assert.equal(
    lookup('fr', 'Tishrei — your school in the world, your platoon in your base, and you among the Chayolim in your base.'),
    'Tichri — votre école dans le monde, votre peloton dans votre base, et vous parmi les Chayolim de votre base.',
  )
  assert.equal(lookup('fr', 'This string is not on the sheet.'), 'This string is not on the sheet.')
  assert.equal(lookup('fr', 'Open'), 'Ouvrir')
  assert.equal(lookup('fr', '1st'), '1re')
  assert.equal(lookup('fr', 'Pre-1A'), 'Pre-1A')
  assert.equal(lookup('fr', '8th grade'), '8e année')
  assert.equal(lookup('fr', 'Ladder 12'), 'Échelle 12')
  assert.equal(lookup('fr', "Hi Rivka, I'm your virtual commander."), 'Salut Rivka, je suis votre commandant virtuel.')
  assert.equal(lookup('fr', 'Mute Your Virtual Commander'), 'Couper le son de votre commandant virtuel')
  assert.equal(lookup('fr', '12 Min'), '12 min')
  assert.equal(
    lookup('fr', 'Give one soldier their own finish: how many kapitlach (1–150), and by which grade.'),
    'Donnez à un soldat son propre but : combien de chapitres (1–150), et en quelle classe.',
  )
  // {n} is a number slot, so "graphics" does not fill it. The sentence stays English.
  assert.equal(
    lookup('fr', "Mazel tov from the Tzivos Hashem Worldwide Tehillim Club! Sample Cheder's graphics for Kislev 5787 are ready: https://example.com"),
    "Mazel tov from the Tzivos Hashem Worldwide Tehillim Club! Sample Cheder's graphics for Kislev 5787 are ready: https://example.com",
  )
  assert.equal(lookup('he', 'Home'), 'בית')
  assert.equal(lookup('ru', 'Home'), 'Главная')
  assert.equal(lookup('it', 'Home'), 'Inizio')
})

test('the header offers every site language', () => {
  const layout = read('src/components/Layout.jsx')
  const buttons = read('src/components/LanguageSwitch.jsx') + read('src/lib/pageTranslate.js')
  assert.equal(layout.split('<LanguageSwitch').length - 1, 2)
  assert.match(buttons, /label: 'French'/)
  assert.match(buttons, /label: 'English'/)
  assert.match(buttons, /label: 'Hebrew'/)
  assert.match(buttons, /label: 'Russian'/)
  assert.match(buttons, /label: 'Italian'/)
  assert.doesNotMatch(buttons, /label: 'Spanish'|label: 'Portuguese'/)
})

test('the frontend does not call a translation service', () => {
  const files = []
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name === 'dist') continue
      const path = join(dir, name)
      if (statSync(path).isDirectory()) walk(path)
      else if (/\.(js|jsx|php|mjs)$/.test(name)) files.push(path)
    }
  }
  walk(join(root, 'src'))
  walk(join(root, 'api'))
  const bundled = files.map((path) => readFileSync(path, 'utf8')).join('\n')
  assert.equal(bundled.includes('/translate'), false)
  assert.equal(bundled.includes('translate.php'), false)
  assert.equal(read('src/lib/i18n.js').includes('WWTC_AI_KEY'), false)
  assert.equal(read('src/lib/pageTranslate.js').includes('fetch('), false)
  assert.equal(read('src/context/LanguageContext.jsx').includes('fetch('), false)
  assert.equal(read('src/services/api.js').includes("'/translate'"), false)
})
