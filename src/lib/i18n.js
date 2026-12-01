// Static site copy for the Netlify demo. English is the key. Hebrew, Russian,
// Italian, and French are pre-written. The French sheet fills French strings
// the other lists do not. School names, soldier names, and numbers stay as written.

import { MONTH_HEB } from '../data/ladders.js'
import { FR_ENTRIES, FR_TEMPLATES } from '../locales/fr.js'
import { LANG_TEMPLATES } from '../locales/langTemplates.js'
import { MORE_PHRASES } from '../locales/morePhrases.js'
import { PHRASES } from '../locales/phrases.js'

export function norm(text) {
  return String(text ?? '')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

const TABLES = { he: new Map(), ru: new Map(), it: new Map(), fr: new Map() }
const LANGS = ['he', 'ru', 'it', 'fr']

function addRow(english, he, ru, it, fr) {
  const key = norm(english)
  if (!key) return
  const values = { he, ru, it, fr }
  for (const lang of LANGS) {
    const value = values[lang]
    if (value != null && value !== '' && !TABLES[lang].has(key)) TABLES[lang].set(key, value)
  }
}

for (const row of PHRASES) addRow(...row)
for (const row of MORE_PHRASES) addRow(...row)

const MONTH_NAMES = {
  ru: {
    Tishrei: 'Тишрей',
    Cheshvan: 'Хешван',
    Kislev: 'Кислев',
    Teves: 'Тевес',
    Shvat: 'Шват',
    Adar: 'Адар',
    'Adar I': 'Адар I',
    'Adar II': 'Адар II',
    Nissan: 'Нисан',
    Iyar: 'Ияр',
    Sivan: 'Сиван',
    Tammuz: 'Тамуз',
    Av: 'Ав',
    Elul: 'Элул',
    'Rosh Hashana': 'Рош ѓа-Шана',
    'Rosh Hashanah': 'Рош ѓа-Шана',
    'Rosh Hashona': 'Рош ѓа-Шана',
    'Yom Kippur': 'Йом Кипур',
  },
  it: {
    Tishrei: 'Tishrei',
    Cheshvan: 'Cheshvan',
    Kislev: 'Kislev',
    Teves: 'Tevès',
    Shvat: 'Shvat',
    Adar: 'Adar',
    'Adar I': 'Adar I',
    'Adar II': 'Adar II',
    Nissan: 'Nissan',
    Iyar: 'Iyar',
    Sivan: 'Sivan',
    Tammuz: 'Tammuz',
    Av: 'Av',
    Elul: 'Elul',
    'Rosh Hashana': 'Rosh Hashana',
    'Rosh Hashanah': 'Rosh Hashana',
    'Rosh Hashona': 'Rosh Hashana',
    'Yom Kippur': 'Yom Kippur',
  },
  fr: {
    Tishrei: 'Tichri',
    Cheshvan: 'Hechvan',
    Kislev: 'Kislev',
    Teves: 'Tévès',
    Shvat: 'Chevat',
    Adar: 'Adar',
    'Adar I': 'Adar I',
    'Adar II': 'Adar II',
    Nissan: 'Nissan',
    Iyar: 'Iyar',
    Sivan: 'Sivan',
    Tammuz: 'Tamouz',
    Av: 'Av',
    Elul: 'Eloul',
    'Rosh Hashana': 'Roch Hachana',
    'Rosh Hashanah': 'Roch Hachana',
    'Rosh Hashona': 'Roch Hachana',
    'Yom Kippur': 'Yom Kippour',
  },
}

for (const name of Object.keys(MONTH_HEB)) {
  addRow(name, MONTH_HEB[name], MONTH_NAMES.ru[name], MONTH_NAMES.it[name], MONTH_NAMES.fr[name])
}
for (const [english, french] of FR_ENTRIES) {
  const key = norm(english)
  if (key && french != null && french !== '' && !TABLES.fr.has(key)) TABLES.fr.set(key, french)
}

const COLORS = {
  White: ['לבן', 'Белый', 'Bianco', 'Blanc'],
  Red: ['אדום', 'Красный', 'Rosso', 'Rouge'],
  Orange: ['כתום', 'Оранжевый', 'Arancione', 'Orange'],
  Yellow: ['צהוב', 'Жёлтый', 'Giallo', 'Jaune'],
  Green: ['ירוק', 'Зелёный', 'Verde', 'Vert'],
  Blue: ['כחול', 'Синий', 'Blu', 'Bleu'],
  Purple: ['סגול', 'Фиолетовый', 'Viola', 'Violet'],
  Brown: ['חום', 'Коричневый', 'Marrone', 'Marron'],
  Gray: ['אפור', 'Серый', 'Grigio', 'Gris'],
  Black: ['שחור', 'Чёрный', 'Nero', 'Noir'],
  Bronze: ['ארד', 'Бронза', 'Bronzo', 'Bronze'],
  Silver: ['כסף', 'Серебро', 'Argento', 'Argent'],
  Gold: ['זהב', 'Золото', 'Oro', 'Or'],
}
const LANG_INDEX = { he: 0, ru: 1, it: 2, fr: 3 }

const COMMANDER = 'Your Virtual Commander'
const COMMANDER_TITLE = {
  he: 'המפקד הווירטואלי',
  ru: 'Ваш виртуальный командир',
  it: 'Il vostro comandante virtuale',
  fr: 'votre commandant virtuel',
}

function monthName(lang, value) {
  if (lang === 'he' && MONTH_HEB[value]) return MONTH_HEB[value]
  if ((lang === 'ru' || lang === 'it' || lang === 'fr') && MONTH_NAMES[lang]?.[value]) return MONTH_NAMES[lang][value]
  return value
}

function commanderSlot(lang, value) {
  if (norm(value) === norm(COMMANDER) && COMMANDER_TITLE[lang]) return COMMANDER_TITLE[lang]
  return value
}

function applyCommander(lang, text) {
  if (!text || !lang || lang === 'en') return text
  const title = COMMANDER_TITLE[lang]
  if (!title) return text
  return String(text).replace(/Your Virtual Commander/g, title)
}

function fromTemplate(lang, key) {
  const index = LANG_INDEX[lang]
  if (index == null) return null
  let match = key.match(/^(\d[\d,]*) this month$/)
  if (match) {
    const word = ['החודש', 'в этом месяце', 'questo mese', 'ce mois-ci'][index]
    return `${match[1]} ${word}`
  }
  match = key.match(/^(\S+) this year$/)
  if (match) {
    const word = ['השנה', 'в этом году', "quest'anno", 'cette année'][index]
    return `${monthName(lang, match[1])} ${word}`
  }
  match = key.match(/^(\d+) - ([A-Za-z]+)$/)
  if (match && COLORS[match[2]]) return `${match[1]} - ${COLORS[match[2]][index]}`
  match = key.match(/^Ladder (\d+) → finish training by (.+)$/)
  if (match) {
    const line = [
      `סולם ${match[1]} → סיום האימון עד ${match[2]}`,
      `Лестница ${match[1]} → закончить подготовку к ${match[2]}`,
      `Scala ${match[1]} → finire l'allenamento entro ${match[2]}`,
      `Échelle ${match[1]} → finir l'entraînement en ${match[2]}`,
    ]
    return line[index]
  }
  return null
}

function escapeReg(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const MONTH_PATTERN = 'January|February|March|April|May|June|July|August|September|October|November|December|Tishrei|Tishri|Cheshvan|Heshvan|Marcheshvan|Kislev|Teves|Tevet|Shevat|Adar(?: I| II| 1| 2)?|Nissan|Nisan|Iyar|Sivan|Tammuz|Tamuz|Av|Elul'
const NAME_PATTERN = '[\\p{L}][\\p{L}\\p{M}-]*(?:\\s+[\\p{L}][\\p{L}\\p{M}-]*){0,7}(?:\\s+\\([^)]{1,40}\\))?'

function slotPattern(name) {
  if (name === 'n') return '(\\d[\\d,]*(?:\\.\\d+)?(?:st|nd|rd|th)?)'
  if (name === 'year') return '(\\d{3,4}|[\\u0590-\\u05FF][\\u0590-\\u05FF\\u0022\\u0027\\u05F3\\u05F4]{1,8})'
  if (name === 'month') return `(${MONTH_PATTERN})`
  if (name === 'hebrew month') return '([\\u0590-\\u05FF][\\u0590-\\u05FF\\s\\u0022\\u0027\\u05F3\\u05F4]{0,20})'
  if (name === 'grade') return '(Pre-1A|Pre-1a|\\d{1,2}(?:st|nd|rd|th)?(?: grade)?)'
  if (name === 'name') return `(${NAME_PATTERN})`
  return '(.+?)'
}

function compileTemplate(english, text) {
  const source = norm(english)
  const parts = source.split(/\{([^{}]+)\}/)
  if (parts.length < 3) return null
  const names = []
  let pattern = '^'
  let literalLen = 0
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      pattern += escapeReg(parts[i])
      literalLen += parts[i].length
      continue
    }
    names.push(parts[i])
    pattern += slotPattern(parts[i])
  }
  pattern += '$'
  return { re: new RegExp(pattern, 'u'), names, text, literalLen, sourceLen: source.length }
}

function bySpecificity(a, b) {
  return b.literalLen - a.literalLen || b.sourceLen - a.sourceLen
}

const MULTI = LANG_TEMPLATES.map((row) => compileTemplate(row.en, { he: row.he, ru: row.ru, it: row.it, fr: row.fr })).filter(Boolean).sort(bySpecificity)
const FRENCH = FR_TEMPLATES.map((row) => compileTemplate(row.en, { fr: row.fr })).filter(Boolean).sort(bySpecificity)

function fill(template, lang, names, groups) {
  const queues = new Map()
  names.forEach((name, i) => {
    if (!queues.has(name)) queues.set(name, [])
    const value = name === 'month' ? monthName(lang, groups[i]) : commanderSlot(lang, groups[i])
    queues.get(name).push(value)
  })
  return template.replace(/\{([^{}]+)\}/g, (token, name) => {
    const queue = queues.get(name)
    if (!queue || queue.length === 0) return token
    return queue.shift()
  })
}

function fromTemplates(lang, key) {
  for (const tpl of MULTI) {
    const translated = tpl.text[lang]
    if (!translated) continue
    const match = key.match(tpl.re)
    if (match) return fill(translated, lang, tpl.names, match.slice(1))
  }
  if (lang === 'fr') {
    for (const tpl of FRENCH) {
      const translated = tpl.text.fr
      if (!translated) continue
      const match = key.match(tpl.re)
      if (match) return fill(translated, lang, tpl.names, match.slice(1))
    }
  }
  return fromTemplate(lang, key)
}

function changed(value, key) {
  return value != null && norm(value) !== key
}

function translateOne(lang, table, original) {
  const key = norm(original)
  if (!key) return null
  const exact = table.get(key)
  if (exact != null) return applyCommander(lang, exact)
  const simple = fromTemplate(lang, key)
  if (changed(simple, key)) return applyCommander(lang, simple)
  const templated = fromTemplates(lang, key)
  if (changed(templated, key)) return applyCommander(lang, templated)
  return null
}

function translateParagraphs(lang, table, original) {
  if (!/\n/.test(original)) return null
  let any = false
  const parts = original.split(/(\n+)/).map((part) => {
    if (!part || /^\n+$/.test(part)) return part
    const hit = translateOne(lang, table, part)
    if (hit == null) return part
    any = true
    return hit
  })
  return any ? parts.join('') : null
}

/** The static translation of one English string, or the English when none exists. */
export function lookup(lang, text, options = {}) {
  const original = String(text ?? '')
  if (!lang || lang === 'en') return original
  const table = TABLES[lang]
  if (!table) return original
  const hit = translateOne(lang, table, original)
  if (hit != null) return hit
  if (options.paragraphs) {
    const paragraph = translateParagraphs(lang, table, original)
    if (paragraph != null) return paragraph
  }
  return original
}

export const FRENCH_ENTRY_COUNT = FR_ENTRIES.length
