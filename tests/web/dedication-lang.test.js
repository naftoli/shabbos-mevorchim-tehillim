import test from 'node:test'
import assert from 'node:assert/strict'
import { dedicationForLang, dedicationTexts, normalizeDedicationInput } from '../../src/lib/dedicationText.js'

test('an empty language falls back to the English dedication', () => {
  const dedication = {
    text: 'For the army',
    texts: { en: 'For the army', fr: 'Pour l’armée', he: 'לזכות' },
  }
  assert.equal(dedicationForLang(dedication, 'fr'), 'Pour l’armée')
  assert.equal(dedicationForLang(dedication, 'he'), 'לזכות')
  assert.equal(dedicationForLang(dedication, 'ru'), 'For the army')
  assert.equal(dedicationForLang(dedication, 'en'), 'For the army')
  assert.equal(dedicationForLang({ text: 'The default line' }, 'it'), 'The default line')
})

test('a blank language does not hide the English line', () => {
  const dedication = { text: 'English only', texts: { en: 'English only', fr: '   ' } }
  assert.deepEqual(dedicationTexts(dedication), { en: 'English only' })
  assert.equal(dedicationForLang(dedication, 'fr'), 'English only')
})

test('saving keeps each filled language and drops blanks', () => {
  assert.deepEqual(normalizeDedicationInput({
    en: ' English ',
    he: '',
    fr: 'Français',
    ru: '   ',
  }), { en: 'English', fr: 'Français' })
  assert.deepEqual(normalizeDedicationInput('  For the army  '), { en: 'For the army' })
  assert.deepEqual(normalizeDedicationInput(''), {})
})
