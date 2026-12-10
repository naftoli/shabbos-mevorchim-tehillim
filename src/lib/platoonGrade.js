// Grade → Kitah labels for Perfect Platoon graphics.
// Grades 1–8 are the labels Sholem specified. Pre-1A and grades 9–12 have
// no Kitah name here. Keep this list in step with api/platoonGrade.php.

export const KITAH_BY_GRADE = {
  1: 'Kitah Alef',
  2: 'Kitah Beis',
  3: 'Kitah Gimmel',
  4: 'Kitah Daled',
  5: 'Kitah Hei',
  6: 'Kitah Vov',
  7: 'Kitah Zayin',
  8: 'Kitah Ches',
}

const KITAH_WORD = {
  alef: '1', aleph: '1',
  beis: '2', bais: '2', bet: '2', vet: '2',
  gimmel: '3', gimel: '3',
  daled: '4', dalet: '4',
  hei: '5', hey: '5', hay: '5',
  vov: '6', vav: '6',
  zayin: '7', zain: '7', zayen: '7',
  ches: '8', chet: '8', het: '8',
}

/** "1", "Grade 1", "1st", "Kitah Alef", "Alef" → "1". Unknown → null. */
export function parseGrade(raw) {
  const text = String(raw ?? '').trim()
  if (!text) return null
  if (/pre\s*-?\s*1\s*-?\s*a/i.test(text)) return 'pre1a'
  const stripped = text.replace(/^(kitah|kita|grade|class)\s+/i, '').trim()
  const numeric = stripped.match(/^(\d{1,2})(?:st|nd|rd|th)?$/i)
  if (numeric) return String(Number(numeric[1]))
  const token = stripped.toLowerCase().replace(/[^a-z]/g, '')
  return KITAH_WORD[token] || null
}

export function kitahLabel(grade) {
  const parsed = parseGrade(grade)
  if (!parsed) return null
  return KITAH_BY_GRADE[parsed] || null
}

function applyStem(stem, suffix, state) {
  const stemGrade = stemIsGrade(stem)
  if (!stemGrade || parseGrade(suffix)) return false
  state.grade = state.grade || stemGrade
  state.section = suffix
  state.legacy = true
  return true
}

/** The whole string is one grade, or null. Mirrors wwtcStemIsGrade. */
function stemIsGrade(stem) {
  const text = String(stem ?? '').trim()
  if (!text) return null
  if (/^pre\s*-?\s*1\s*-?\s*a$/i.test(text)) return 'pre1a'
  const match = text.match(/^(?:(?:kitah|kita|grade|class)\s+)?(\S+)$/i)
  if (!match) return null
  const token = match[1]
  const numeric = token.match(/^(\d{1,2})(?:st|nd|rd|th)?$/i)
  if (numeric) return String(Number(numeric[1]))
  if (!/^[A-Za-z]+$/.test(token)) return null
  const parsed = parseGrade(token)
  if (!parsed || parsed === 'pre1a') return null
  return parsed
}

/** "Minis 1" at grade 1 → "Minis". Any other trailing number stays. */
function stripRepeatedGrade(section, grade) {
  const text = String(section ?? '').trim()
  if (!/^\d{1,2}$/.test(String(grade ?? ''))) return text
  const match = text.match(/^(.*?)(?:\s+|-)+(\d{1,2})$/)
  if (!match || String(Number(match[2])) !== String(Number(grade))) return text
  return match[1].trim()
}

/** Grade prefix plus the rest. "1-Minis 1" → { grade: "1", section: "Minis 1" }. */
function splitClassSection(name) {
  const hyphens = []
  const re = /\s*-\s*/g
  let found = re.exec(name)
  while (found) {
    hyphens.push({ index: found.index, length: found[0].length })
    found = re.exec(name)
  }
  for (let i = hyphens.length - 1; i >= 0; i -= 1) {
    const left = name.slice(0, hyphens[i].index).trim()
    const right = name.slice(hyphens[i].index + hyphens[i].length).trim()
    const stemGrade = stemIsGrade(left)
    if (stemGrade && right) return { grade: stemGrade, section: right }
  }
  const words = name ? name.split(' ') : []
  for (let n = 1; n < words.length; n += 1) {
    const stemGrade = stemIsGrade(words.slice(0, n).join(' '))
    if (!stemGrade) continue
    const right = words.slice(n).join(' ').trim()
    if (!right) continue
    return { grade: stemGrade, section: right }
  }
  return null
}

/**
 * Canonical class name is "{grade}" or "{grade}-{section}", the same string
 * GET /perfect-platoons builds. "Kitah Hei-B" and "5-B" are one class.
 * "1-Minis 1" keeps "Minis". "Pre1a-Kindergarten Boys" keeps both words.
 * A name that is not a grade plus a section stays whole.
 */
export function normalizeClassParts(className, gradeRaw = '') {
  const name = String(className ?? '').trim().replace(/[–—]/g, '-').replace(/\s+/g, ' ')
  const state = { grade: parseGrade(gradeRaw), section: '', legacy: false, sawGradePrefix: false, sameGradeRemainder: false }
  const hyphen = name.match(/^(.*?)\s*-\s*([A-Za-z0-9]+)$/)
  if (hyphen) applyStem(hyphen[1], hyphen[2], state)
  if (!state.section) {
    const spaced = name.match(/^(.*)\s+([A-Za-z0-9]{1,12})$/)
    if (spaced) applyStem(spaced[1], spaced[2], state)
  }
  if (!state.section) {
    const split = splitClassSection(name)
    if (split) {
      state.sawGradePrefix = true
      state.grade = state.grade || split.grade
      const candidate = stripRepeatedGrade(split.section, state.grade || split.grade)
      const candidateGrade = stemIsGrade(candidate)
      if (candidate && !candidateGrade) state.section = candidate
      else if (candidateGrade && candidateGrade === (state.grade || split.grade)) state.sameGradeRemainder = true
    }
  }
  if (!state.grade) state.grade = stemIsGrade(name)
  if (!state.grade) {
    const fallbackGrade = String(gradeRaw ?? '').trim() || name
    const fallbackClass = name || fallbackGrade
    return { grade: fallbackGrade, className: fallbackClass, section: '', legacy: false, unparsed: false }
  }
  if (!state.section && name && !stemIsGrade(name) && /^[A-Za-z0-9]+$/.test(name)) {
    state.section = name
    state.legacy = true
  }
  if (!state.sawGradePrefix && !state.section && name && !stemIsGrade(name)) {
    const candidate = stripRepeatedGrade(name, state.grade)
    if (candidate && candidate !== name && !stemIsGrade(candidate)) state.section = candidate
  }
  if (!state.sameGradeRemainder && !state.section && name && !stemIsGrade(name) && name !== state.grade) {
    return { grade: state.grade, className: name, section: '', legacy: false, unparsed: true }
  }
  const classOut = state.section ? `${state.grade}-${state.section}` : state.grade
  return {
    grade: state.grade,
    className: classOut,
    section: state.section,
    legacy: state.legacy && !!state.section,
    unparsed: false,
  }
}

/**
 * "Kitah Hei-B" keeps its hyphen. A section that used to be dropped joins
 * with " · " ("Kitah Alef · Minis"). "Pre1a-Kindergarten Boys" keeps
 * "Kindergarten Boys". Anything that is not a grade plus a section is
 * printed as written.
 */
export function platoonClassLabel(grade, className) {
  const parts = normalizeClassParts(className, grade)
  if (parts.unparsed) return parts.className || parts.grade
  const kitah = kitahLabel(parts.grade)
  if (!kitah) {
    if (parts.section && !parts.legacy) return parts.section
    return parts.className || parts.grade
  }
  if (!parts.section) return kitah
  return parts.legacy ? `${kitah}-${parts.section}` : `${kitah} · ${parts.section}`
}

/**
 * Name to store so the page reprints the label the poster used.
 * "Kitah Hei-B" stays "5-B". "1-Minis 1" stays whole.
 */
export function ledgerClassName(className, gradeRaw = '') {
  const parts = normalizeClassParts(className, gradeRaw)
  const gradeForLabel = String(gradeRaw ?? '').trim() || parts.grade
  const fromOriginal = platoonClassLabel(gradeForLabel, className)
  const fromCanonical = platoonClassLabel(parts.grade, parts.className)
  if (fromOriginal === fromCanonical) return parts.className
  const original = String(className ?? '').trim()
  return original || parts.className
}

/**
 * Adar I and Adar II stay distinct. "Adar 1" / "Adar 2" are those two months.
 * A plain "Adar" is the non-leap month.
 */
export function normalizeCampaignMonth(month) {
  const raw = String(month ?? '').trim().replace(/\s+/g, ' ')
  const key = raw.toLowerCase().replace(/[_.]/g, ' ').replace(/\s+/g, ' ').trim()
  const compact = key.replace(/ /g, '')
  const map = {
    'adar i': 'Adar I',
    'adar 1': 'Adar I',
    adari: 'Adar I',
    adar1: 'Adar I',
    'adar ii': 'Adar II',
    'adar 2': 'Adar II',
    adarii: 'Adar II',
    adar2: 'Adar II',
    adar: 'Adar',
    shevat: 'Shvat',
    shvat: 'Shvat',
    cheshvon: 'Cheshvan',
    cheshvan: 'Cheshvan',
    kisleiv: 'Kislev',
    kislev: 'Kislev',
    tevet: 'Teves',
    teves: 'Teves',
    tamuz: 'Tammuz',
    tammuz: 'Tammuz',
    tishrei: 'Tishrei',
    tishri: 'Tishrei',
    nissan: 'Nissan',
    nisan: 'Nissan',
    iyar: 'Iyar',
    iyyar: 'Iyar',
    sivan: 'Sivan',
    av: 'Av',
    elul: 'Elul',
  }
  return map[key] || map[compact] || raw
}
