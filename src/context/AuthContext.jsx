import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { verifyKid, verifyKidHandoff, verifyAdmin, getKid, setKidLadder, endSession } from '@/services/api.js'
import { IS_DEMO } from '@/lib/liveMode.js'
import {
  CLAIM_KEY,
  SESSION_KEYS,
  claimRole,
  exclusiveSession,
  loadSessions,
  profileExpired,
  readClaim,
  saveProfile,
} from '@/lib/authSession.js'

// One role at a time. The record lives in sessionStorage, so a reload or a
// move around the site keeps the sign-in, and closing the tab or the browser
// drops it. Parent handoff is a soldier sign-in. A bearer that expires under
// the page fires 'wwtc-auth-expired' and we clear that role.

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const restored = useState(loadSessions)[0]
  const [kid, setKid] = useState(restored.kid)
  const [admin, setAdmin] = useState(restored.admin)

  const forgetKid = useCallback(() => {
    setKid(null)
    saveProfile(SESSION_KEYS.kid, null)
  }, [])
  const forgetAdmin = useCallback(() => {
    setAdmin(null)
    saveProfile(SESSION_KEYS.admin, null)
  }, [])

  // Demo only: re-validate a restored kid against the current roster (a stale
  // demo seed shouldn't log a ghost in) and sync the chosen ladder back into the
  // in-memory roster, which rebuilds ladderless on every load. Live mode keeps
  // the ladder server-side, so this hack must NOT run there (it would POST a
  // ladder change on every page load).
  useEffect(() => {
    if (!kid || !IS_DEMO) return
    // eslint-disable-next-line react/set-state-in-effect
    if (!getKid(kid.id)) { setKid(null); saveProfile(SESSION_KEYS.kid, null); return }
    if (kid.ladder) setKidLadder(kid.id, kid.ladder)
  }, [kid])

  // Live: when a bearer token expires mid-session, clear the matching session.
  useEffect(() => {
    if (IS_DEMO) return
    const onExpired = (e) => {
      const role = e.detail?.role
      if (role === 'kid') forgetKid()
      if (role === 'admin') forgetAdmin()
    }
    window.addEventListener('wwtc-auth-expired', onExpired)
    return () => window.removeEventListener('wwtc-auth-expired', onExpired)
  }, [forgetKid, forgetAdmin])

  // Another tab signed in as the other role, or this tab was restored from
  // back-forward cache after that happened. A reload keeps a matching claim.
  useEffect(() => {
    const syncClaim = (event) => {
      if (event?.key && event.key !== CLAIM_KEY) return
      const claim = readClaim()
      if (claim?.role === 'kid') { endSession('admin'); forgetAdmin() }
      else if (claim?.role === 'admin') { endSession('kid'); forgetKid() }
    }
    const onStorage = (event) => syncClaim(event)
    window.addEventListener('storage', onStorage)
    window.addEventListener('pageshow', onStorage)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('pageshow', onStorage)
    }
  }, [forgetKid, forgetAdmin])

  // A tab left open on a shared computer ends when the 8-hour record runs out,
  // even if nobody clicks. Closing the tab ends it immediately (sessionStorage).
  useEffect(() => {
    const tick = window.setInterval(() => {
      if (profileExpired(SESSION_KEYS.kid)) { endSession('kid'); forgetKid() }
      if (profileExpired(SESSION_KEYS.admin)) { endSession('admin'); forgetAdmin() }
    }, 60_000)
    return () => window.clearInterval(tick)
  }, [forgetKid, forgetAdmin])

  const adopt = useCallback((role, data) => {
    const next = exclusiveSession(role, data)
    if (next.kid) {
      setKid(next.kid)
      saveProfile(SESSION_KEYS.kid, next.kid)
    } else {
      endSession('kid')
      forgetKid()
    }
    if (next.admin) {
      setAdmin(next.admin)
      saveProfile(SESSION_KEYS.admin, next.admin)
    } else {
      endSession('admin')
      forgetAdmin()
    }
    claimRole(role)
  }, [forgetKid, forgetAdmin])

  const loginKid = useCallback(async (serial, dob) => {
    const found = await verifyKid(serial, dob)
    if (!found) throw new Error('No soldier matches that serial number and date of birth.')
    adopt('kid', found)
    return found
  }, [adopt])

  // Same session as loginKid(), from the parent site's code instead of the
  // child's serial and date of birth. That is a soldier sign-in, so any staff
  // session is released with it.
  const loginKidWithHandoff = useCallback(async (code) => {
    const found = await verifyKidHandoff(code)
    if (found) adopt('kid', found)
    return found
  }, [adopt])

  const loginAdmin = useCallback(async (username, password) => {
    const found = await verifyAdmin(username, password)
    if (!found) throw new Error('That username or password is not correct.')
    adopt('admin', found)
    return found
  }, [adopt])

  const changeLadder = useCallback(async (ladder) => {
    if (!kid) return null
    const progress = await setKidLadder(kid.id, ladder)
    if (!progress) return null
    const updated = { ...kid, ladder: Number(ladder), hiddenLadders: progress.hiddenLadders || kid.hiddenLadders }
    setKid(updated)
    saveProfile(SESSION_KEYS.kid, updated, { keepExpiry: true })
    return progress
  }, [kid])

  const logoutKid = useCallback(() => { endSession('kid'); forgetKid() }, [forgetKid])
  const logoutAdmin = useCallback(() => { endSession('admin'); forgetAdmin() }, [forgetAdmin])

  const value = useMemo(
    () => ({
      kid,
      admin,
      isKid: !!kid,
      isAdmin: !!admin,
      isSuper: admin?.kind === 'super',
      loginKid,
      loginKidWithHandoff,
      loginAdmin,
      logoutKid,
      logoutAdmin,
      changeLadder,
    }),
    [kid, admin, loginKid, loginKidWithHandoff, loginAdmin, logoutKid, logoutAdmin, changeLadder],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react/only-export-components -- the hook is colocated with its provider; the fast-refresh hint doesn't apply to a context module
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
