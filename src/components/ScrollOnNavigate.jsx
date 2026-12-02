import { useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import {
  readScrollPositions,
  scrollDecision,
  scrollStorageId,
  writeScrollPositions,
} from '../lib/scrollOnNavigate.js'

// The document is never unloaded between routes, so the browser keeps the
// scroll offset from the page we just left and also tries to restore it
// onto the next one. Take that over for the life of the app.
if (typeof history !== 'undefined' && 'scrollRestoration' in history) {
  history.scrollRestoration = 'manual'
}

function sameSpot(trail, location) {
  return trail.key === location.key
    && trail.pathname === location.pathname
    && trail.hash === location.hash
    && trail.search === location.search
}

// `leftAt` is the scroll offset of the page we are leaving. It is read while
// that page is still on screen: React has not committed the next page yet,
// so the browser has not clamped the offset to the next page's height.
function leaving(location, trail) {
  return {
    key: location.key,
    pathname: location.pathname,
    hash: location.hash,
    search: location.search,
    prev: { key: trail.key, pathname: trail.pathname, hash: trail.hash },
    leftAt: window.scrollY,
  }
}

// html { scroll-behavior: smooth } would animate the jump and leave the new
// page sliding up from the old offset. Force an instant jump, then put the
// stylesheet back so in-page motion keeps its smooth scroll.
function jump(run) {
  const root = document.documentElement
  const previous = root.style.scrollBehavior
  root.style.scrollBehavior = 'auto'
  try {
    run()
  } finally {
    root.style.scrollBehavior = previous
  }
}

function scrollToTop() {
  jump(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }))
}

function scrollToHash(id) {
  const el = document.getElementById(id)
  if (!el) return false
  jump(() => el.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' }))
  return true
}

export default function ScrollOnNavigate() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const positions = useRef(null)
  const liveId = useRef(null)
  const [trail, setTrail] = useState(() => ({
    key: location.key,
    pathname: location.pathname,
    hash: location.hash,
    search: location.search,
    prev: null,
    leftAt: null,
  }))

  if (!sameSpot(trail, location)) setTrail(leaving(location, trail))

  useLayoutEffect(() => {
    if (positions.current == null) positions.current = readScrollPositions()
    const map = positions.current
    if (trail.prev && trail.leftAt != null) map[scrollStorageId(trail.prev)] = trail.leftAt

    const id = scrollStorageId(trail)
    liveId.current = id
    const decision = scrollDecision({
      navigationType,
      pathname: trail.pathname,
      hash: trail.hash,
      prevPathname: trail.prev?.pathname ?? null,
      prevHash: trail.prev?.hash ?? null,
      savedY: map[id],
    })

    let cancelled = false
    const remember = (top) => {
      map[id] = top
      writeScrollPositions(map)
    }

    if (decision.type === 'stay') {
      remember(window.scrollY)
    } else if (decision.type === 'restore') {
      jump(() => window.scrollTo({ top: decision.top, left: 0, behavior: 'instant' }))
      remember(decision.top)
    } else if (decision.type === 'hash' && scrollToHash(decision.id)) {
      remember(window.scrollY)
    } else if (decision.type === 'hash') {
      // A lazy page may not have painted the section yet. Follow it for a
      // few frames, and open at the top if it never appears.
      let frames = 0
      const tick = () => {
        if (cancelled) return
        if (scrollToHash(decision.id)) {
          remember(window.scrollY)
          return
        }
        if (frames++ < 12) {
          requestAnimationFrame(tick)
          return
        }
        scrollToTop()
        remember(0)
      }
      requestAnimationFrame(tick)
    } else {
      scrollToTop()
      remember(0)
    }

    const onScroll = () => {
      map[id] = window.scrollY
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelled = true
      window.removeEventListener('scroll', onScroll)
    }
  }, [trail, navigationType])

  useLayoutEffect(() => {
    const persist = () => {
      const map = positions.current
      if (!map) return
      if (liveId.current) map[liveId.current] = window.scrollY
      writeScrollPositions(map)
    }
    window.addEventListener('pagehide', persist)
    return () => window.removeEventListener('pagehide', persist)
  }, [])

  return null
}
