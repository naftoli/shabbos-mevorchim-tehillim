// Browser sign-in for a shared school computer.
//
// The session record and the bearer token live in sessionStorage. That store
// survives a reload and in-site navigation, and the browser drops it when the
// tab or the browser closes. localStorage is only a leftover from the old
// 30-day session: we move a still-fresh record across once, then delete it, so
// closing the tab cannot bring the sign-in back.
//
// A soldier and a staff sign-in cannot both be active. Parent handoff is a
// soldier sign-in (there is no separate parent session in this app). A login
// also writes wwtc.auth.claim so other open tabs of the opposite role sign out.

export const SESSION_KEYS = { kid: 'wwtc_session_kid', admin: 'wwtc_session_admin' }
export const TOKEN_KEYS = { kid: 'wwtc_token_kid', admin: 'wwtc_token_admin' }
export const CLAIM_KEY = 'wwtc.auth.claim'

// Matches the server default (WWTC_DEFAULT_TOKEN_TTL): one school day.
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000
const LEGACY_TTL_MS = 30 * 24 * 60 * 60 * 1000

function store(kind) {
  try {
    const box = globalThis[kind]
    if (!box || typeof box.getItem !== 'function') return null
    return box
  } catch {
    return null
  }
}

function removeKey(key) {
  for (const box of [store('sessionStorage'), store('localStorage')]) {
    try { box?.removeItem(key) } catch { /* private mode */ }
  }
}

function readJson(box, key) {
  if (!box) return null
  try {
    const raw = box.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

function writeSession(key, value) {
  removeKey(key)
  const box = store('sessionStorage')
  if (!box) return
  try { box.setItem(key, JSON.stringify(value)) } catch { /* private mode */ }
}

function legacyStillFresh(record, now) {
  if (!record || !(record.exp > now)) return null
  // The old client set exp = issuedAt + 30 days. Reconstruct that and refuse
  // anything older than the new lifetime. A future exp alone is not enough.
  const issuedAt = record.exp - LEGACY_TTL_MS
  if (now - issuedAt > SESSION_TTL_MS) return null
  const exp = Math.min(record.exp, issuedAt + SESSION_TTL_MS)
  if (!(exp > now)) return null
  return { ...record, exp }
}

function readProfileRecord(key, now) {
  const session = store('sessionStorage')
  const legacy = store('localStorage')
  const current = readJson(session, key)
  if (current) {
    try { legacy?.removeItem(key) } catch { /* private mode */ }
    if (current.exp > now && current.data && typeof current.data === 'object') return current
    removeKey(key)
    return null
  }
  const old = readJson(legacy, key)
  if (!old) return null
  const accepted = legacyStillFresh(old, now)
  try { legacy.removeItem(key) } catch { /* private mode */ }
  if (!accepted) return null
  writeSession(key, accepted)
  return accepted
}

export function saveProfile(key, data, { keepExpiry = false, now = Date.now() } = {}) {
  if (!data) {
    removeKey(key)
    return
  }
  let exp = now + SESSION_TTL_MS
  if (keepExpiry) {
    const existing = readJson(store('sessionStorage'), key)
    if (existing?.exp > now) exp = existing.exp
  }
  writeSession(key, { exp, data })
}

export function loadProfile(key, now = Date.now()) {
  const record = readProfileRecord(key, now)
  return record?.data ?? null
}

function peekSession(key) {
  return readJson(store('sessionStorage'), key)
}

// True only when a stored record exists and its clock has run out.
// A missing record is not "expired": private mode keeps the page in memory.
export function profileExpired(key, now = Date.now()) {
  const row = peekSession(key)
  return !!row && !(row.exp > now)
}

export function saveBearer(key, token, expiresIn, now = Date.now()) {
  const expiresAt = now + Number(expiresIn || 0) * 1000
  if (!token || !(expiresAt > now)) {
    removeKey(key)
    return
  }
  writeSession(key, { token, expiresAt })
}

export function loadBearer(key, now = Date.now()) {
  const session = store('sessionStorage')
  const legacy = store('localStorage')
  const current = readJson(session, key)
  const record = current || readJson(legacy, key)
  if (!record) return null
  if (record.token && record.expiresAt > now) {
    if (!current) writeSession(key, { token: record.token, expiresAt: record.expiresAt })
    else {
      try { legacy?.removeItem(key) } catch { /* private mode */ }
    }
    return record.token
  }
  removeKey(key)
  return null
}

export function clearBearer(key) {
  removeKey(key)
}

export function clearRoleStorage(role) {
  if (SESSION_KEYS[role]) removeKey(SESSION_KEYS[role])
  if (TOKEN_KEYS[role]) removeKey(TOKEN_KEYS[role])
}

export function claimRole(role) {
  const box = store('localStorage')
  if (!box) return
  try {
    box.setItem(CLAIM_KEY, JSON.stringify({ role, at: Date.now() }))
  } catch { /* private mode: this tab still drops the other role itself */ }
}

export function readClaim() {
  try {
    const claim = readJson(store('localStorage'), CLAIM_KEY)
    if (claim?.role === 'kid' || claim?.role === 'admin') return claim
  } catch { /* ignore */ }
  return null
}

// One role per browser. Parent handoff signs in as a soldier ('kid').
export function exclusiveSession(role, data) {
  if (role !== 'kid' && role !== 'admin') throw new Error('Unknown sign-in role.')
  return {
    kid: role === 'kid' ? data : null,
    admin: role === 'admin' ? data : null,
  }
}

export function loadSessions(now = Date.now()) {
  let kid = readProfileRecord(SESSION_KEYS.kid, now)
  let admin = readProfileRecord(SESSION_KEYS.admin, now)
  const claim = readClaim()
  if (kid && admin) {
    if (claim?.role === 'admin') kid = null
    else if (claim?.role === 'kid') admin = null
    else if ((kid.exp || 0) >= (admin.exp || 0)) admin = null
    else kid = null
  } else if (claim?.role === 'kid') {
    admin = null
  } else if (claim?.role === 'admin') {
    kid = null
  }
  if (!kid) clearRoleStorage('kid')
  if (!admin) clearRoleStorage('admin')
  return { kid: kid?.data ?? null, admin: admin?.data ?? null }
}
