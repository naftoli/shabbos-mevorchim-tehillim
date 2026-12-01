// The army dedication is one text per site language. An empty language
// shows the English text, then the original single-language text.

export function dedicationTexts(dedication) {
  const texts = {}
  const saved = dedication?.texts
  if (saved && typeof saved === 'object') {
    for (const [code, value] of Object.entries(saved)) {
      const text = String(value ?? '').trim()
      if (text) texts[code] = text
    }
  }
  const legacy = String(dedication?.text ?? '').trim()
  if (legacy && !texts.en) texts.en = legacy
  return texts
}

export function dedicationForLang(dedication, lang) {
  const texts = dedicationTexts(dedication)
  const code = lang && lang !== 'en' ? lang : 'en'
  if (code !== 'en' && texts[code]) return texts[code]
  return texts.en || ''
}

export function normalizeDedicationInput(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const texts = {}
    for (const [code, raw] of Object.entries(value)) {
      const text = String(raw ?? '').trim()
      if (text) texts[code] = text
    }
    return texts
  }
  const text = String(value ?? '').trim()
  return text ? { en: text } : {}
}
