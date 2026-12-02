// Soldier Login field rules.
// The serial number and date of birth stay on screen after submit and after
// the soldier leaves a field. Nothing here clears them on a timer.
// The next keystroke is a new entry: both fields clear, and that keystroke
// is what remains. An error clears as soon as either field is edited.

export function initialSoldierLogin() {
  return { serial: '', dob: '', error: '', sealed: false }
}

// Auto-format typed digits as MM/DD/YYYY so the numeric keypad can be used
// (type="date" opens a date-picker instead of the keyboard).
export function formatDob(raw) {
  const d = String(raw).replace(/\D/g, '').slice(0, 8)
  let out = d.slice(0, 2)
  if (d.length >= 3) out += '/' + d.slice(2, 4)
  if (d.length >= 5) out += '/' + d.slice(4, 8)
  return out
}

// MM/DD/YYYY -> YYYY-MM-DD (the stored/compared format). '' if incomplete/invalid.
export function toISO(display) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(display)
  if (!m) return ''
  const [, mm, dd, yyyy] = m
  if (+mm < 1 || +mm > 12 || +dd < 1 || +dd > 31) return ''
  return `${yyyy}-${mm}-${dd}`
}

export const isoToDisplay = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '')
  return m ? `${m[2]}/${m[3]}/${m[1]}` : ''
}

export function soldierLoginError(serial, dob) {
  if (!String(serial ?? '').trim()) return 'Enter your serial number'
  if (!toISO(dob)) return 'Enter your date of birth as MM/DD/YYYY.'
  return ''
}

// What a sealed field just received, taken from the browser's next value.
// "100001" -> "1000017" is the keystroke "7". A shorter value is a deletion.
export function keystrokeAfter(previous, next) {
  const before = String(previous ?? '')
  const after = String(next ?? '')
  if (after.startsWith(before)) return after.slice(before.length)
  if (before.startsWith(after)) return ''
  if (after.length === before.length + 1) {
    for (let i = 0; i < after.length; i++) {
      if (after.slice(0, i) + after.slice(i + 1) === before) return after[i]
    }
  }
  return after
}

function freshEntry(state, field, keystroke) {
  const raw = keystroke ?? ''
  return {
    serial: field === 'serial' ? raw : '',
    dob: field === 'dob' ? formatDob(raw) : '',
    error: '',
    sealed: false,
  }
}

export function applySoldierLogin(state, event) {
  switch (event.type) {
    case 'change': {
      const previous = event.field === 'dob' ? state.dob : state.serial
      if (state.sealed) {
        if (event.value === previous) return state
        return freshEntry(state, event.field, keystrokeAfter(previous, event.value))
      }
      return {
        ...state,
        error: '',
        serial: event.field === 'serial' ? event.value : state.serial,
        dob: event.field === 'dob' ? formatDob(event.value) : state.dob,
      }
    }
    case 'fresh':
      if (!state.sealed) return state
      return freshEntry(state, event.field, event.keystroke)
    case 'leave':
      return { ...state, sealed: true }
    case 'submit':
      return { ...state, sealed: true, error: event.error }
    case 'fill':
      return { serial: event.serial, dob: event.dob, error: '', sealed: false }
    case 'wait':
      return state
    default:
      return state
  }
}

// Focus left the pair of login fields (submit and clicking away both count).
// Moving from the serial number to the date of birth does not.
export function shouldFinishEntry({ relatedIsField, pointerOnField }) {
  return !relatedIsField && !pointerOnField
}

export function eventTargetIsLoginField(target, serialInput, dobInput) {
  if (!target) return false
  if (target === serialInput || target === dobInput) return true
  const label = typeof target.closest === 'function' ? target.closest('label') : null
  if (!label || typeof label.contains !== 'function') return false
  return label.contains(serialInput) || label.contains(dobInput)
}
