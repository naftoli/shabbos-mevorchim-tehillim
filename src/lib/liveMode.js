// Live Mashpia data is the default. Append ?demo=1 to a URL to switch the whole
// tab to the anonymized demo roster (fake soldiers), ?demo=0 to go back to live.
// The SPA keeps ?demo=1 in the URL while a demo session is active (see
// KeepDemoQuery in App.jsx), so a reload or a shared link stays in the demo.
//
// Mirrors Mivtza Lulav's liveMode: the older ?real=1 / ?real=0 links still work
// (real=0 is the demo, real=1 is live).

function readDemoFlag() {
  if (typeof window === 'undefined') return false
  const params = new URLSearchParams(window.location.search)
  // A handoff code is a live credential: the parent site's link means live
  // data even in a tab that asked for the demo earlier.
  if (params.get('handoff')) {
    try { sessionStorage.setItem('wwtc.demo', '0') } catch { /* private mode */ }
    return false
  }
  if (params.has('demo')) {
    const v = params.get('demo')
    const on = v === '1' || v === 'true' || v === ''
    try { sessionStorage.setItem('wwtc.demo', on ? '1' : '0') } catch { /* private mode */ }
    return on
  }
  if (params.has('real')) {
    const on = params.get('real') === '0'
    try { sessionStorage.setItem('wwtc.demo', on ? '1' : '0') } catch { /* private mode */ }
    return on
  }
  try {
    const saved = sessionStorage.getItem('wwtc.demo')
    if (saved !== null) return saved === '1'
  } catch { /* private mode */ }
  // The Netlify demo has no PHP API. It stays on the anonymized roster
  // unless the visitor asks for live data with ?demo=0.
  return typeof window !== 'undefined' && /\.netlify\.app$/.test(window.location.hostname)
}

export const IS_DEMO = readDemoFlag()
