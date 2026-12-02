import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext.jsx'
import { Band, Button, Card, Field, Input } from '@/components/ui.jsx'
import { IS_DEMO } from '@/lib/liveMode.js'
import { armVoice } from '@/lib/speech.js'
import { VIRTUAL_COMMANDER_ENABLED } from '@/lib/virtualCommander.js'
import {
  applySoldierLogin,
  eventTargetIsLoginField,
  initialSoldierLogin,
  isoToDisplay,
  shouldFinishEntry,
  soldierLoginError,
  toISO,
} from '@/lib/soldierLogin.js'
import { demoKidCredentials } from '@/services/api.js'
import { asset } from '@/lib/asset.js'

// Small circled-i info mark shown beside the serial-number label.
function InfoIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className={`h-4 w-4 ${className}`}>
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="11" x2="12" y2="16" />
      <circle cx="12" cy="8" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  )
}

function isPlainEditKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.nativeEvent?.isComposing) return false
  if (e.key === 'Tab' || e.key === 'Enter' || e.key === 'Unidentified' || e.key === 'Process') return false
  if (e.key === 'Backspace' || e.key === 'Delete') return true
  return e.key.length === 1
}

export default function KidLogin() {
  const { kid, loginKid } = useAuth()
  const navigate = useNavigate()
  const [entry, setEntry] = useState(initialSoldierLogin)
  const entryRef = useRef(entry)
  const serialRef = useRef(null)
  const dobRef = useRef(null)
  const pointerOnFieldRef = useRef(false)
  const pendingFresh = useRef(false)

  // Drops the "this keystroke was already taken" flag after paint, so a
  // key the browser never turns into a change still lets the next one through.
  // It does not clear the serial number or the date of birth.
  useEffect(() => {
    pendingFresh.current = false
  })

  function put(next) {
    entryRef.current = next
    setEntry(next)
    return next
  }

  if (kid) return <Navigate to="/me" replace />

  function startFresh(field, keystroke) {
    if (!entryRef.current.sealed) return
    pendingFresh.current = true
    put(applySoldierLogin(entryRef.current, { type: 'fresh', field, keystroke }))
  }

  function onKeyDown(field) {
    return (e) => {
      if (!entryRef.current.sealed || !isPlainEditKey(e)) return
      e.preventDefault()
      const keystroke = e.key === 'Backspace' || e.key === 'Delete' ? '' : e.key
      startFresh(field, keystroke)
    }
  }

  function onBeforeInput(field) {
    return (e) => {
      if (!entryRef.current.sealed) return
      const inputType = e.nativeEvent?.inputType || e.inputType || ''
      const data = e.nativeEvent?.data ?? e.data
      if (pendingFresh.current) {
        if (typeof data === 'string' || inputType.startsWith('delete')) e.preventDefault()
        return
      }
      if (inputType.startsWith('delete')) {
        e.preventDefault()
        startFresh(field, '')
        return
      }
      if (typeof data !== 'string') return
      e.preventDefault()
      startFresh(field, data)
    }
  }

  function onPaste(field) {
    return (e) => {
      if (!entryRef.current.sealed) return
      e.preventDefault()
      startFresh(field, e.clipboardData?.getData('text') ?? '')
    }
  }

  function onChange(field) {
    return (e) => {
      if (pendingFresh.current) {
        pendingFresh.current = false
        return
      }
      put(applySoldierLogin(entryRef.current, { type: 'change', field, value: e.target.value }))
    }
  }

  function onFormPointerDown(e) {
    pointerOnFieldRef.current = eventTargetIsLoginField(e.target, serialRef.current, dobRef.current)
  }

  function onFormPointerUp() {
    pointerOnFieldRef.current = false
  }

  function onFieldBlur(e) {
    const finish = shouldFinishEntry({
      relatedIsField: e.relatedTarget === serialRef.current || e.relatedTarget === dobRef.current,
      pointerOnField: pointerOnFieldRef.current,
    })
    pointerOnFieldRef.current = false
    if (!finish) return
    put(applySoldierLogin(entryRef.current, { type: 'leave' }))
  }

  async function submit(e) {
    e.preventDefault()
    // Unlock speech and the mic on this click, before login awaits. The
    // greeting is spoken a moment later, when the dashboard is up.
    // While the commander is off, skip the unlock so login does not start the voice.
    if (VIRTUAL_COMMANDER_ENABLED) armVoice()
    const snapshot = entryRef.current
    const problem = soldierLoginError(snapshot.serial, snapshot.dob)
    if (problem) {
      put(applySoldierLogin(snapshot, { type: 'submit', error: problem }))
      return
    }
    put(applySoldierLogin(snapshot, { type: 'submit', error: '' }))
    try {
      await loginKid(snapshot.serial, toISO(snapshot.dob))
      navigate('/me', { replace: true })
    } catch (err) {
      const current = entryRef.current
      if (current.serial !== snapshot.serial || current.dob !== snapshot.dob) return
      put(applySoldierLogin(current, { type: 'submit', error: err.message }))
    }
  }

  const demo = IS_DEMO ? demoKidCredentials() : null
  const { serial, dob, error } = entry

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <Card className="login-card">
        <Band />
        <form
          onSubmit={submit}
          onPointerDown={onFormPointerDown}
          onPointerUp={onFormPointerUp}
          onPointerCancel={onFormPointerUp}
          className="p-6 sm:p-8"
        >
          <h1 className="font-display text-2xl font-black text-navy">Soldier Sign In</h1>
          <p className="mt-1 text-sm text-muted">
            Sign in with your serial number and date of birth to record your Tehillim.
          </p>

          <div className="mt-6 space-y-4">
            <Field label={<span className="inline-flex items-center gap-1.5">Serial number <InfoIcon className="text-sky" /></span>}>
              <div className="mb-2 rounded-xl bg-track/50 px-3 py-2 text-xs text-muted ring-1 ring-line">
                You can find your serial number on your account at mashpia.com.
              </div>
              <img
                src={asset('design/serial-card.jpg')}
                alt="Where to find your serial number"
                className="mb-3 w-full rounded-xl ring-1 ring-line"
              />
              <Input
                ref={serialRef}
                inputMode="numeric"
                value={serial}
                onChange={onChange('serial')}
                onKeyDown={onKeyDown('serial')}
                onBeforeInput={onBeforeInput('serial')}
                onPaste={onPaste('serial')}
                onBlur={onFieldBlur}
                placeholder="e.g. 100001"
                autoFocus
              />
            </Field>
            <Field label="Date of birth" hint="Type the date — MM/DD/YYYY">
              <Input
                ref={dobRef}
                type="text"
                inputMode="numeric"
                value={dob}
                onChange={onChange('dob')}
                onKeyDown={onKeyDown('dob')}
                onBeforeInput={onBeforeInput('dob')}
                onPaste={onPaste('dob')}
                onBlur={onFieldBlur}
                placeholder="MM/DD/YYYY"
                maxLength={10}
              />
            </Field>
          </div>

          {error ? (
            <p className="mt-4 rounded-xl bg-race-red/12 px-3 py-2 text-sm font-semibold text-red ring-1 ring-race-red/40">
              {error}
            </p>
          ) : null}

          <Button type="submit" variant="navy" className="mt-6 w-full">Sign In</Button>

          {demo ? (
            <button
              type="button"
              onClick={() => put(applySoldierLogin(entryRef.current, {
                type: 'fill',
                serial: demo.serial,
                dob: isoToDisplay(demo.dob),
              }))}
              className="mt-4 w-full rounded-xl border border-dashed border-line bg-track/40 px-3 py-2 text-xs text-muted hover:bg-track"
            >
              Demo soldier — tap to fill: serial {demo.serial} · DOB {isoToDisplay(demo.dob)}
            </button>
          ) : null}
        </form>
      </Card>
    </div>
  )
}
