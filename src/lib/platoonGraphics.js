// Office tabs, the public shape, and share/download for Perfect Platoon graphics.
// Phone numbers are an office concern: toPublicSchools drops them.

import { normalizeCampaignMonth, normalizeClassParts, platoonClassLabel, kitahLabel } from './platoonGrade.js'
import { compareSchoolGraphics, graphicSharePath } from './monthGraphics.js'

export function graphicKey(row, year, month) {
  const schoolId = String(row.schoolId ?? row.school_id ?? '')
  const parts = normalizeClassParts(row.className ?? row.class_name ?? '', row.grade ?? '')
  const y = String(row.year ?? row.campaign_year ?? year ?? '')
  const m = normalizeCampaignMonth(row.month ?? row.month_name ?? month ?? '')
  return [schoolId, parts.className, parts.grade, y, m].join('\n').toLowerCase()
}

/** Unsent graphics whose school already has a sent one this month are NEW. */
export function decorateGraphics(graphics) {
  const sentSchools = new Set(
    graphics.filter((graphic) => graphic.sent).map((graphic) => String(graphic.schoolId)),
  )
  return graphics.map((graphic) => ({
    ...graphic,
    sent: !!graphic.sent,
    isNew: !graphic.sent && sentSchools.has(String(graphic.schoolId)),
    classLabel: graphic.classLabel || platoonClassLabel(graphic.grade, graphic.className),
    gradeLabel: graphic.gradeLabel || kitahLabel(graphic.grade) || '',
  }))
}

export function schoolSendState(school) {
  const graphics = school.graphics || []
  if (!graphics.length) return 'none'
  return graphics.some((graphic) => !graphic.sent) ? 'to-send' : 'sent'
}

export function filterOfficeTab(schools, tab) {
  const name = tab === 'sent' || tab === 'all' ? tab : 'to-send'
  if (name === 'all') return schools
  const want = name === 'sent' ? 'sent' : 'to-send'
  return schools.filter((school) => schoolSendState(school) === want)
}

export function officeCounts(schools) {
  return {
    toSend: filterOfficeTab(schools, 'to-send').length,
    sent: filterOfficeTab(schools, 'sent').length,
    all: schools.length,
    newGraphics: schools.reduce(
      (n, school) => n + (school.graphics || []).filter((graphic) => graphic.isNew).length,
      0,
    ),
  }
}

const PUBLIC_GRAPHIC_KEYS = ['id', 'kind', 'rank', 'className', 'grade', 'gradeLabel', 'classLabel', 'fileUrl', 'madeAt']

export function toPublicGraphic(graphic) {
  const kind = graphic.kind === 'top10' ? 'top10' : 'platoon'
  const label = kind === 'top10'
    ? (graphic.classLabel || 'Top 10 School')
    : (graphic.classLabel || platoonClassLabel(graphic.grade, graphic.className))
  const rank = Number(graphic.rank)
  const row = {
    id: graphic.id,
    kind,
    rank: kind === 'top10' && Number.isInteger(rank) && rank >= 1 && rank <= 10 ? rank : undefined,
    className: kind === 'top10' ? '' : graphic.className,
    grade: kind === 'top10' ? '' : graphic.grade,
    gradeLabel: kind === 'top10' ? '' : (graphic.gradeLabel || kitahLabel(graphic.grade) || ''),
    classLabel: label,
    fileUrl: graphic.fileUrl || null,
    madeAt: graphic.madeAt || null,
  }
  const out = {}
  for (const key of PUBLIC_GRAPHIC_KEYS) out[key] = row[key]
  return out
}

export function toPublicSchool(school) {
  return {
    id: school.id,
    name: school.name,
    logo: school.logo || null,
    color: school.color || null,
    graphics: (school.graphics || []).slice().sort(compareSchoolGraphics).map(toPublicGraphic),
  }
}

export function toPublicSchools(schools) {
  return (schools || []).map(toPublicSchool)
}

/**
 * Empty clears the number. A usable number comes back as digits with the
 * country code kept. Anything else is an error string.
 */
export function normalizeWhatsapp(raw) {
  const text = String(raw ?? '').trim()
  if (!text) return { digits: null }
  if (!/^[0-9+\s().-]{8,24}$/.test(text)) {
    return { error: 'Use digits and a country code, for example +1 718 555 0100.' }
  }
  const digits = text.replace(/\D/g, '')
  if (digits.length < 8 || digits.length > 15) {
    return { error: 'That number does not look like a full WhatsApp number with a country code.' }
  }
  return { digits }
}

export function whatsAppSchoolUrl(phone, message) {
  const parsed = normalizeWhatsapp(phone)
  if (!parsed.digits) return null
  return `https://wa.me/${parsed.digits}?text=${encodeURIComponent(message)}`
}

export function platoonGraphicsShareMessage({ schoolName, month, year, link }) {
  return `Mazel tov from the Tzivos Hashem Worldwide Tehillim Club! ${schoolName}'s Perfect Platoon graphics for ${month} ${year} are ready: ${link}`
}

export function schoolSetShareMessage({ schoolName, month, year, link, graphics }) {
  const list = graphics || []
  const hasTop = list.some((graphic) => graphic.kind === 'top10')
  const hasPlatoon = list.some((graphic) => graphic.kind !== 'top10')
  const what = hasTop && hasPlatoon
    ? 'Top 10 and Perfect Platoon graphics'
    : hasTop
      ? 'Top 10 School graphic'
      : 'Perfect Platoon graphics'
  return `Mazel tov from the Tzivos Hashem Worldwide Tehillim Club! ${schoolName}'s ${what} for ${month} ${year} are ready: ${link}`
}

export function schoolGraphicsPath(schoolId) {
  return `/platoon-graphics/${encodeURIComponent(schoolId)}`
}

function periodSearch(period) {
  if (!period) return ''
  const params = new URLSearchParams()
  if (period.year) params.set('year', String(period.year))
  if (period.month) params.set('month', String(period.month))
  const text = params.toString()
  return text ? `?${text}` : ''
}

function siteUrl(pathAndQuery) {
  const base = (import.meta.env?.BASE_URL || '/shabbos-mevorchim-tehillim/').replace(/\/?$/, '/')
  const path = `${base}${String(pathAndQuery).replace(/^\//, '')}`.replace(/([^:])\/{2,}/g, '$1/')
  if (typeof window === 'undefined') return path
  return new URL(path, window.location.origin).href
}

export function absoluteSchoolGraphicsUrl(schoolId, period) {
  return siteUrl(`platoon-graphics/${encodeURIComponent(schoolId)}${periodSearch(period)}`)
}

export function absoluteGraphicShareUrl(schoolId, graphicId, period) {
  return siteUrl(graphicSharePath(schoolId, graphicId, period))
}

export function graphicDownloadName(graphic) {
  const month = normalizeCampaignMonth(graphic.month || '').toLowerCase().replace(/\s+/g, '-')
  const label = graphic.kind === 'top10'
    ? `top-${graphic.rank || '10'}`
    : String(graphic.classLabel || graphic.className || 'platoon')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  return `${month || 'month'}-${graphic.year || 'year'}-${label || 'platoon'}.png`
}

/** What the Share button should do. The page calls this, then the browser. */
export function chooseShareAction({ hasFile, canShareFiles, canShareLink }) {
  if (hasFile && canShareFiles) return 'share-file'
  if (canShareLink) return 'share-link'
  if (hasFile) return 'download'
  return 'copy-link'
}

export function publicShareStatus(action) {
  if (action === 'download') return 'Download started.'
  if (action === 'copy-link') return 'Link copied.'
  return 'Share sheet opened.'
}

export async function shareOrDownload({ title, text, url, fileUrl, filename, onAction }) {
  let file = null
  if (fileUrl && typeof fetch === 'function' && typeof File === 'function') {
    try {
      const response = await fetch(fileUrl)
      if (response.ok) {
        const blob = await response.blob()
        file = new File([blob], filename || 'perfect-platoon.png', { type: blob.type || 'image/png' })
      }
    } catch { /* the link share and the download fallback still work */ }
  }
  const canShareFiles = !!(file && typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] }))
  const canShareLink = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  const action = chooseShareAction({ hasFile: !!file, canShareFiles, canShareLink })
  if (typeof onAction === 'function') onAction(action)
  if (action === 'share-file') {
    await navigator.share({ files: [file], title, text })
    return action
  }
  if (action === 'share-link') {
    await navigator.share({ title, text, url })
    return action
  }
  if (action === 'download' && fileUrl) {
    downloadUrl(fileUrl, filename)
    return action
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard && url) {
    await navigator.clipboard.writeText(url)
    return 'copy-link'
  }
  if (url) downloadUrl(url, filename || 'perfect-platoon.txt')
  return 'download'
}

export function downloadUrl(url, filename) {
  const link = document.createElement('a')
  link.href = url
  link.download = filename || ''
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
}

/**
 * Public Graphics search and school page. "Downloading …" is only the
 * in-progress line. When this save finishes, or throws, that line is cleared.
 * A poster that could not be built keeps the existing "not posted" line.
 * isCurrent false means a newer download owns the note. A different line
 * (the Share message) is left as it is.
 */
export async function runPublicGraphicDownload({
  school,
  graphic,
  month,
  year,
  setNote,
  downloadFile,
  buildPoster,
  isCurrent = () => true,
}) {
  const started = graphic?.fileUrl
    ? `Downloading ${school.name}, ${graphic.classLabel || 'Top 10 School'}.`
    : `Downloading ${school.name}.`
  setNote(started)
  let outcome = true
  try {
    if (graphic?.fileUrl) {
      downloadFile(graphic.fileUrl, graphicDownloadName({ ...graphic, month, year }))
    } else {
      outcome = await buildPoster({ school, graphic, month, year })
    }
  } catch {
    outcome = 'error'
  }
  if (!isCurrent()) return
  const next = outcome === false ? 'This graphic has not been posted yet.' : ''
  setNote((current) => (current === started ? next : current))
}

/** How long an admin Share Graphics status line stays after the action finishes. */
export const ADMIN_SHARE_NOTE_MS = 4000

/**
 * Admin Share Graphics. The page already chose the line ("Download started.",
 * "Link copied.", and the other action notes). This shows that line, then
 * clears it a few seconds later. A month change, a school change, or a newer
 * action sets isCurrent false first, so this line does not come back.
 * schedule is injectable so a test does not wait on a real timer.
 * Returns a cancel function.
 */
export function holdAdminShareNote({
  setNote,
  message,
  isCurrent = () => true,
  holdMs = ADMIN_SHARE_NOTE_MS,
  schedule = (fn, ms) => setTimeout(fn, ms),
  cancel = clearTimeout,
}) {
  if (!isCurrent()) return () => {}
  setNote(message)
  if (!message) return () => {}
  const timer = schedule(() => {
    if (!isCurrent()) return
    setNote((current) => (current === message ? '' : current))
  }, holdMs)
  return () => cancel(timer)
}

/**
 * Public Graphics search and school page. The existing share line is shown
 * while the sheet, copy, or fallback download is in progress, then cleared.
 * Cancel and failure clear it too. Another note (the Downloading line) is left alone.
 */
export async function runPublicGraphicShare({ setNote, share, isCurrent = () => true }) {
  let started = ''
  try {
    await share((action) => {
      if (!isCurrent()) return
      started = publicShareStatus(action)
      setNote(started)
    })
  } catch (err) {
    if (!isCurrent()) return
    if (err?.name === 'AbortError') {
      setNote((current) => (current === started ? '' : current))
      return
    }
    started = 'Could not share. Use Download instead.'
    setNote(started)
  }
  if (!isCurrent()) return
  setNote((current) => (current === started ? '' : current))
}
