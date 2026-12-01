// Static site copy for the Netlify demo. English is the key. Hebrew, Russian,
// Italian, and French are pre-written. The approved French sheet fills any
// French string the four-language tables do not already have. School names,
// soldier names, and numbers are not translated.

import { FR_ENTRIES, FR_TEMPLATES } from '../locales/fr.js'
import { MONTH_HEB } from '../data/ladders.js'
import MULTI_EXACT from '../locales/multi-exact.json' with { type: 'json' }
import MULTI_TEMPLATES from '../locales/multi-templates.json' with { type: 'json' }

export function norm(text) {
  return String(text ?? '')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

const TABLES = { he: new Map(), ru: new Map(), it: new Map(), fr: new Map() }

function remember(english, he, ru, it, fr) {
  const key = norm(english)
  if (!key) return
  if (he != null && he !== '' && !TABLES.he.has(key)) TABLES.he.set(key, he)
  if (ru != null && ru !== '' && !TABLES.ru.has(key)) TABLES.ru.set(key, ru)
  if (it != null && it !== '' && !TABLES.it.has(key)) TABLES.it.set(key, it)
  if (fr != null && fr !== '' && !TABLES.fr.has(key)) TABLES.fr.set(key, fr)
}

for (const row of MULTI_EXACT) remember(row[0], row[1], row[2], row[3], row[4])

// Month names shown on the chips. English and Hebrew keep the Hebrew label.
export const MONTH_I18N = {
  ru: {
    Tishrei: 'Тишрей', Cheshvan: 'Хешван', Kislev: 'Кислев', Teves: 'Тевес', Shvat: 'Шват',
    Adar: 'Адар', 'Adar I': 'Адар I', 'Adar II': 'Адар II', Nissan: 'Нисан', Iyar: 'Ияр',
    Sivan: 'Сиван', Tammuz: 'Тамуз', Av: 'Ав', Elul: 'Элул',
    'Rosh Hashana': 'Рош ѓа-Шана', 'Rosh Hashanah': 'Рош ѓа-Шана', 'Rosh Hashona': 'Рош ѓа-Шана',
    'Yom Kippur': 'Йом Кипур',
  },
  it: {
    Tishrei: 'Tishrei', Cheshvan: 'Cheshvan', Kislev: 'Kislev', Teves: 'Tevès', Shvat: 'Shvat',
    Adar: 'Adar', 'Adar I': 'Adar I', 'Adar II': 'Adar II', Nissan: 'Nissan', Iyar: 'Iyar',
    Sivan: 'Sivan', Tammuz: 'Tammuz', Av: 'Av', Elul: 'Elul',
    'Rosh Hashana': 'Rosh Hashana', 'Rosh Hashanah': 'Rosh Hashana', 'Rosh Hashona': 'Rosh Hashana',
    'Yom Kippur': 'Yom Kippur',
  },
  fr: {
    Tishrei: 'Tichri', Cheshvan: 'Hechvan', Kislev: 'Kislev', Teves: 'Tévès', Shvat: 'Chevat',
    Adar: 'Adar', 'Adar I': 'Adar I', 'Adar II': 'Adar II', Nissan: 'Nissan', Iyar: 'Iyar',
    Sivan: 'Sivan', Tammuz: 'Tamouz', Av: 'Av', Elul: 'Eloul',
    'Rosh Hashana': 'Roch Hachana', 'Rosh Hashanah': 'Roch Hachana', 'Rosh Hashona': 'Roch Hachana',
    'Yom Kippur': 'Yom Kippour',
  },
}

for (const name of Object.keys(MONTH_HEB)) {
  remember(name, MONTH_HEB[name], MONTH_I18N.ru[name], MONTH_I18N.it[name], MONTH_I18N.fr[name])
}

for (const [english, french] of FR_ENTRIES) {
  const key = norm(english)
  if (key && !TABLES.fr.has(key)) TABLES.fr.set(key, french)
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

export function monthLabel(month, lang) {
  if (month == null || month === '') return ''
  if (lang === 'ru' || lang === 'it' || lang === 'fr') return MONTH_I18N[lang][month] || month
  return MONTH_HEB[month] || month
}

export function monthClass(lang) {
  return lang === 'ru' || lang === 'it' || lang === 'fr' ? '' : 'font-heb'
}

function translatedMonth(lang, month) {
  if (lang === 'he' && MONTH_HEB[month]) return MONTH_HEB[month]
  if ((lang === 'ru' || lang === 'it' || lang === 'fr') && MONTH_I18N[lang][month]) return MONTH_I18N[lang][month]
  return month
}

function fromTemplate(lang, key) {
  const i = LANG_INDEX[lang]
  if (i == null) return null
  let match = key.match(/^(\d[\d,]*) this month$/)
  if (match) {
    const word = ['החודש', 'в этом месяце', 'questo mese', 'ce mois-ci'][i]
    return `${match[1]} ${word}`
  }
  match = key.match(/^(\S+) this year$/)
  if (match) {
    const word = ['השנה', 'в этом году', "quest'anno", 'cette année'][i]
    return `${translatedMonth(lang, match[1])} ${word}`
  }
  match = key.match(/^(\d+) - ([A-Za-z]+)$/)
  if (match && COLORS[match[2]]) return `${match[1]} - ${COLORS[match[2]][i]}`
  match = key.match(/^Ladder (\d+) → finish training by (.+)$/)
  if (match) {
    const line = [
      `סולם ${match[1]} → סיום האימון עד ${match[2]}`,
      `Лестница ${match[1]} → закончить подготовку к ${match[2]}`,
      `Scala ${match[1]} → finire l'allenamento entro ${match[2]}`,
      `Échelle ${match[1]} → finir l'entraînement en ${match[2]}`,
    ]
    return line[i]
  }
  return null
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

function escapeReg(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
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

const COMMANDER = 'Your Virtual Commander'
const COMMANDER_NAME = {
  he: 'המפקד הווירטואלי',
  ru: 'Ваш виртуальный командир',
  it: 'Il vostro comandante virtuale',
  fr: 'votre commandant virtuel',
}

function slotValue(lang, name, value) {
  if (name === 'month') return translatedMonth(lang, value)
  if (norm(value) === norm(COMMANDER) && COMMANDER_NAME[lang]) return COMMANDER_NAME[lang]
  return value
}

function fill(template, lang, names, groups) {
  const queues = new Map()
  names.forEach((name, i) => {
    if (!queues.has(name)) queues.set(name, [])
    queues.get(name).push(slotValue(lang, name, groups[i]))
  })
  return template.replace(/\{([^{}]+)\}/g, (token, name) => {
    const queue = queues.get(name)
    if (!queue || queue.length === 0) return token
    return queue.shift()
  })
}

const MULTI_COMPILED = MULTI_TEMPLATES.map((row) => compileTemplate(row.en, { he: row.he, ru: row.ru, it: row.it, fr: row.fr }))
  .filter(Boolean)
  .sort((a, b) => b.literalLen - a.literalLen || b.sourceLen - a.sourceLen)

const FRENCH_COMPILED = FR_TEMPLATES.map((row) => compileTemplate(row.en, { fr: row.fr }))
  .filter(Boolean)
  .sort((a, b) => b.literalLen - a.literalLen || b.sourceLen - a.sourceLen)

function fromCompiled(lang, key) {
  for (const tpl of MULTI_COMPILED) {
    const template = tpl.text[lang]
    if (!template) continue
    const match = key.match(tpl.re)
    if (match) return fill(template, lang, tpl.names, match.slice(1))
  }
  if (lang === 'fr') {
    for (const tpl of FRENCH_COMPILED) {
      const template = tpl.text.fr
      if (!template) continue
      const match = key.match(tpl.re)
      if (match) return fill(template, lang, tpl.names, match.slice(1))
    }
  }
  return fromTemplate(lang, key)
}

function changed(value, key) {
  return value != null && norm(value) !== key
}

function replaceCommander(lang, value) {
  if (!value || !lang || lang === 'en') return value
  const name = COMMANDER_NAME[lang]
  return name ? String(value).replaceAll(COMMANDER, name) : value
}

function lookupCore(lang, key) {
  const table = TABLES[lang]
  if (!table) return null
  const exact = table.get(key)
  if (exact != null) return replaceCommander(lang, exact)
  const shaped = fromTemplate(lang, key)
  if (changed(shaped, key)) return replaceCommander(lang, shaped)
  const filled = fromCompiled(lang, key)
  if (changed(filled, key)) return replaceCommander(lang, filled)
  return null
}

function lookupParagraphs(lang, text) {
  if (!/\n/.test(text)) return null
  const table = TABLES[lang]
  let any = false
  const parts = text.split(/(\n+)/).map((part) => {
    if (!part || /^\n+$/.test(part)) return part
    const hit = lookupCore(lang, norm(part))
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
  const key = norm(original)
  if (!key) return original
  const hit = lookupCore(lang, key)
  if (hit != null) return hit
  if (options.paragraphs) {
    const paragraphs = lookupParagraphs(lang, original)
    if (paragraphs != null) return paragraphs
  }
  return original
}

export const FRENCH_ENTRY_COUNT = FR_ENTRIES.length
