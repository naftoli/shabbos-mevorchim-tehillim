import { useEffect, useId, useRef, useState } from 'react'
import { useAuth } from '@/context/AuthContext.jsx'
import { Button } from './ui.jsx'

// Soldier sign-out asks first. Yes runs the existing logout. Cancel, Escape,
// and a click outside the box close it and leave the soldier signed in.
function LogoutConfirm({ onYes, onCancel }) {
  const titleId = useId()
  const dialogRef = useRef(null)
  const onCancelRef = useRef(onCancel)

  useEffect(() => {
    onCancelRef.current = onCancel
  }, [onCancel])

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.querySelector('[data-logout-cancel]')?.focus()
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onCancelRef.current()
        return
      }
      if (event.key !== 'Tab' || !dialog) return
      const buttons = [...dialog.querySelectorAll('button')]
      if (buttons.length === 0) return
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      const active = document.activeElement
      const outside = !dialog.contains(active)
      if (event.shiftKey && (active === first || outside)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (active === last || outside)) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [])

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-navy/75 p-4" onClick={onCancel}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="animate-pop w-full max-w-sm rounded-3xl bg-card p-5 text-center shadow-card sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id={titleId} className="font-display text-xl font-black text-navy">Log out?</h2>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Button type="button" variant="navy" onClick={onYes}>Yes</Button>
          <Button type="button" variant="outline" data-logout-cancel onClick={onCancel}>Cancel</Button>
        </div>
      </div>
    </div>
  )
}

// The soldier Sign out control. `variant` uses the shared button; otherwise
// `className` styles the plain header button. Admin sign-out does not use this.
export default function SoldierSignOut({ variant, className = '' }) {
  const { logoutKid } = useAuth()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef(null)
  const wasOpen = useRef(false)
  const close = () => setOpen(false)

  useEffect(() => {
    if (open) {
      wasOpen.current = true
      return undefined
    }
    const trigger = triggerRef.current
    if (wasOpen.current && trigger?.isConnected) trigger.focus()
    return undefined
  }, [open])

  function ask(event) {
    triggerRef.current = event.currentTarget
    setOpen(true)
  }

  const trigger = variant ? (
    <Button type="button" variant={variant} className={className} aria-haspopup="dialog" aria-expanded={open} onClick={ask}>Sign out</Button>
  ) : (
    <button type="button" className={className} aria-haspopup="dialog" aria-expanded={open} onClick={ask}>Sign out</button>
  )

  return (
    <>
      {trigger}
      {open ? <LogoutConfirm onYes={logoutKid} onCancel={close} /> : null}
    </>
  )
}
