// Where the window should go after a client-side navigation.
// Push and replace open the new page at the top. A link that names a
// #section goes to that section instead. Back and forward restore the
// scroll position saved for that history entry. A same-page search change
// (a month filter, the demo flag) leaves the reader where they are.

const STORAGE_KEY = 'wwtc-scroll-positions'

export function scrollStorageId({ key, pathname }) {
  return `${key}:${pathname}`
}

// '#' and a broken escape sequence mean "top of the page", not a section.
export function hashTarget(hash) {
  if (!hash || hash === '#') return ''
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  if (!raw) return ''
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

function savedTop(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

export function scrollDecision({
  navigationType,
  pathname,
  hash,
  prevPathname,
  prevHash,
  savedY,
}) {
  const id = hashTarget(hash)

  if (navigationType === 'POP') {
    // A fresh load of a #section URL (a pasted or shared link, or a refresh
    // of one) opens that section. A saved offset from an earlier visit to
    // the same path must not cover the section the link named.
    if (prevPathname == null && id) return { type: 'hash', id }
    if (savedTop(savedY)) return { type: 'restore', top: savedY }
    if (id) return { type: 'hash', id }
    // The first load of a page with no hash. Leave a scroll the browser
    // already restored on refresh where it is.
    if (prevPathname == null) return { type: 'stay' }
    return { type: 'top' }
  }

  if (prevPathname != null && pathname === prevPathname && hash === (prevHash || '')) {
    return { type: 'stay' }
  }
  if (id) return { type: 'hash', id }
  return { type: 'top' }
}

export function readScrollPositions() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return {}
    const positions = {}
    for (const [id, top] of Object.entries(parsed)) {
      if (savedTop(top)) positions[id] = top
    }
    return positions
  } catch {
    return {}
  }
}

export function writeScrollPositions(positions) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(positions))
  } catch {
    // Private browsing and a full quota can reject the write. Back and
    // forward still restore from memory until the tab closes.
  }
}
