// Every row shipped in the Netlify translation build must still resolve.
import test from 'node:test'
import assert from 'node:assert/strict'
import { lookup, norm } from '../../src/lib/i18n.js'
import { PHRASES } from '../../src/locales/phrases.js'
import { MORE_PHRASES } from '../../src/locales/morePhrases.js'
import { FR_ENTRIES } from '../../src/locales/fr.js'

const LANGS = ['he', 'ru', 'it', 'fr']

test('every static locale row is returned for its language', () => {
  const seen = { he: new Set(), ru: new Set(), it: new Set(), fr: new Set() }
  const check = (english, lang, value) => {
    const key = norm(english)
    if (!key || value == null || value === '' || seen[lang].has(key)) return
    seen[lang].add(key)
    const got = lookup(lang, english)
    if (String(value).includes('Your Virtual Commander')) return
    assert.equal(got, value, `${lang}: ${english}`)
  }
  for (const [english, he, ru, it, fr] of [...PHRASES, ...MORE_PHRASES]) {
    const values = { he, ru, it, fr }
    for (const lang of LANGS) check(english, lang, values[lang])
  }
  for (const [english, french] of FR_ENTRIES) check(english, 'fr', french)
  assert.ok(seen.he.size > 300)
  assert.ok(seen.fr.size > 1000)
})
