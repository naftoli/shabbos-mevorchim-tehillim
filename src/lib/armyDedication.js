// Army dedication text, one box per site language.
// English is the fallback. An empty language shows the English text.
// Demo saves stay in memory and, when the browser allows it, localStorage.

const KEY = 'wwtc.demo.armyDedication'
const memory = {}
let loaded = false

function storage() {
  try { return globalThis.localStorage } catch { return null }
}

function load() {
  if (loaded) return memory
  loaded = true
  try {
    const raw = storage()?.getItem(KEY)
    if (raw) Object.assign(memory, JSON.parse(raw))
  } catch { /* private mode: the in-memory copy still works */ }
  return memory
}

function persist() {
  try { storage()?.setItem(KEY, JSON.stringify(memory)) } catch { /* in-memory only */ }
}

export function resetArmyDedicationMemory() {
  for (const key of Object.keys(memory)) delete memory[key]
  loaded = true
  try { storage()?.removeItem(KEY) } catch { /* private mode */ }
}

export function normalizeTexts(input) {
  if (typeof input === 'string' || input == null) {
    const text = String(input ?? '').trim()
    return text ? { en: text } : {}
  }
  const out = {}
  for (const [code, value] of Object.entries(input)) {
    if (!/^[a-z]{2}$/.test(code)) continue
    const text = String(value ?? '').trim()
    if (text) out[code] = text
  }
  return out
}

export function packDedication(input, period) {
  const texts = normalizeTexts(input)
  if (Object.keys(texts).length === 0) return null
  return {
    month: period?.month,
    year: period?.year,
    text: texts.en || '',
    texts,
  }
}

/** The line a visitor should read. Empty when this language and English are both blank. */
export function textForLanguage(dedication, lang) {
  if (!dedication) return ''
  const texts = dedication.texts && typeof dedication.texts === 'object' ? dedication.texts : {}
  const code = typeof lang === 'string' && lang ? lang : 'en'
  if (code !== 'en') {
    const chosen = String(texts[code] ?? '').trim()
    if (chosen) return chosen
  }
  return String(texts.en ?? dedication.text ?? '').trim()
}

/** What each HQ box shows. A blank box means "use English", not a copy of the English text. */
export function savedDedicationTexts(dedication, codes) {
  const out = { en: String(dedication?.texts?.en ?? dedication?.text ?? '') }
  for (const code of codes || []) {
    if (code === 'en') continue
    out[code] = String(dedication?.texts?.[code] ?? '')
  }
  return out
}

export function readDemoArmyDedication(period, fallback = null) {
  const all = load()
  const key = `${period?.year}|${period?.month}`
  if (Object.prototype.hasOwnProperty.call(all, key)) return all[key]
  return fallback
}

export function writeDemoArmyDedication(input, period) {
  const all = load()
  const packed = packDedication(input, period)
  all[`${period?.year}|${period?.month}`] = packed
  persist()
  return packed
}
