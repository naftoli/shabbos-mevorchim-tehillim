import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  applySoldierLogin,
  eventTargetIsLoginField,
  formatDob,
  initialSoldierLogin,
  keystrokeAfter,
  shouldFinishEntry,
  soldierLoginError,
  toISO,
} from '@/lib/soldierLogin.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (path) => readFileSync(join(root, path), 'utf8')

function typeSerial(state, serial) {
  let next = state
  let shown = ''
  for (const ch of serial) {
    shown += ch
    next = applySoldierLogin(next, { type: 'change', field: 'serial', value: shown })
  }
  return next
}

function typeDob(state, digits) {
  let next = state
  let shown = ''
  for (const ch of digits) {
    shown = formatDob(shown + ch)
    next = applySoldierLogin(next, { type: 'change', field: 'dob', value: shown })
  }
  return next
}

test('the first entry keeps each keystroke and does not clear the other field', () => {
  let state = initialSoldierLogin()
  state = typeSerial(state, '100001')
  assert.equal(state.serial, '100001')
  assert.equal(state.dob, '')
  assert.equal(state.sealed, false)

  state = typeDob(state, '01152015')
  assert.equal(state.serial, '100001')
  assert.equal(state.dob, '01/15/2015')
  assert.equal(state.error, '')
  assert.equal(state.sealed, false)

  state = applySoldierLogin(state, { type: 'change', field: 'serial', value: '10000' })
  assert.equal(state.serial, '10000')
  assert.equal(state.dob, '01/15/2015')

  const openWithError = { ...state, error: 'Enter your date of birth as MM/DD/YYYY.' }
  state = applySoldierLogin(openWithError, { type: 'change', field: 'dob', value: '02/02/2016' })
  assert.equal(state.error, '')
  assert.equal(state.serial, '10000')
  assert.equal(state.dob, '02/02/2016')
})

test('the attempt-limit message stays on the sign-in form', () => {
  const message = 'Too many tries. Please wait a few minutes and try again.'
  let state = typeDob(typeSerial(initialSoldierLogin(), '100001'), '01152015')
  state = applySoldierLogin(state, { type: 'submit', error: '' })
  state = applySoldierLogin(state, { type: 'submit', error: message })
  assert.equal(state.error, message)
  assert.equal(state.serial, '100001')
  assert.equal(state.dob, '01/15/2015')
  assert.equal(state.sealed, true)

  const page = read('src/pages/KidLogin.jsx')
  const auth = read('src/context/AuthContext.jsx')
  assert.match(page, /error: err\.message/)
  assert.match(page, /\{error\}/)
  assert.match(auth, /await verifyKid\(serial, dob\)/)
  assert.equal(auth.includes('catch'), false)
})

test('submit and waiting leave the serial number and date of birth on screen', () => {
  let state = typeDob(typeSerial(initialSoldierLogin(), '100001'), '01152015')
  state = applySoldierLogin(state, {
    type: 'submit',
    error: 'No soldier matches that serial number and date of birth.',
  })
  assert.equal(state.serial, '100001')
  assert.equal(state.dob, '01/15/2015')
  assert.equal(state.sealed, true)
  assert.equal(state.error, 'No soldier matches that serial number and date of birth.')

  const later = applySoldierLogin(state, { type: 'wait', ms: 30_000 })
  assert.deepEqual(later, state)

  const page = read('src/pages/KidLogin.jsx')
  const rules = read('src/lib/soldierLogin.js')
  assert.equal(page.includes('setTimeout'), false)
  assert.equal(page.includes('setInterval'), false)
  assert.equal(rules.includes('setTimeout'), false)
  assert.equal(rules.includes('setInterval'), false)
  assert.equal(page.includes('type="password"'), false)
  assert.match(page, /value=\{serial\}/)
  assert.match(page, /value=\{dob\}/)
})

test('the first keystroke of a new entry clears both fields and keeps that keystroke', () => {
  let state = typeDob(typeSerial(initialSoldierLogin(), '100001'), '01152015')
  state = applySoldierLogin(state, { type: 'submit', error: 'Enter your serial number' })

  const fromSerial = applySoldierLogin(state, { type: 'fresh', field: 'serial', keystroke: '7' })
  assert.equal(fromSerial.serial, '7')
  assert.equal(fromSerial.dob, '')
  assert.equal(fromSerial.error, '')
  assert.equal(fromSerial.sealed, false)

  const keptTyping = applySoldierLogin(fromSerial, { type: 'change', field: 'serial', value: '78' })
  assert.equal(keptTyping.serial, '78')
  assert.equal(keptTyping.dob, '')

  const fromDob = applySoldierLogin(state, { type: 'fresh', field: 'dob', keystroke: '4' })
  assert.equal(fromDob.dob, '4')
  assert.equal(fromDob.serial, '')
  assert.equal(fromDob.error, '')

  const appended = applySoldierLogin(state, { type: 'change', field: 'serial', value: '1000018' })
  assert.equal(appended.serial, '8')
  assert.equal(appended.dob, '')
  assert.equal(appended.error, '')

  const replaced = applySoldierLogin(state, { type: 'change', field: 'dob', value: '3' })
  assert.equal(replaced.dob, '3')
  assert.equal(replaced.serial, '')

  assert.equal(keystrokeAfter('100001', '1000017'), '7')
  assert.equal(keystrokeAfter('100001', '1007001'), '7')
  assert.equal(keystrokeAfter('100001', '7'), '7')
  assert.equal(keystrokeAfter('01/15/2015', '01/15/20159'), '9')
  assert.equal(keystrokeAfter('100001', '10000'), '')
})

test('leaving the field finishes the entry and the next keystroke clears both fields', () => {
  const serial = { closest() { return null } }
  const dob = { closest() { return null } }
  const dobLabel = { contains(node) { return node === dob } }
  const dobLabelText = { closest(sel) { return sel === 'label' ? dobLabel : null } }
  const outside = { closest() { return null } }

  assert.equal(eventTargetIsLoginField(dob, serial, dob), true)
  assert.equal(eventTargetIsLoginField(dobLabelText, serial, dob), true)
  assert.equal(eventTargetIsLoginField(outside, serial, dob), false)
  assert.equal(shouldFinishEntry({ relatedIsField: true, pointerOnField: false }), false)
  assert.equal(shouldFinishEntry({ relatedIsField: false, pointerOnField: true }), false)
  assert.equal(shouldFinishEntry({ relatedIsField: false, pointerOnField: false }), true)

  let state = typeDob(typeSerial(initialSoldierLogin(), '100001'), '01152015')
  state = applySoldierLogin(state, { type: 'leave' })
  assert.equal(state.serial, '100001')
  assert.equal(state.dob, '01/15/2015')
  assert.equal(state.sealed, true)

  const waited = applySoldierLogin(state, { type: 'wait', ms: 10_000 })
  assert.deepEqual(waited, state)

  const next = applySoldierLogin(waited, { type: 'fresh', field: 'dob', keystroke: '9' })
  assert.equal(next.dob, '9')
  assert.equal(next.serial, '')
  assert.equal(next.error, '')
})

test('a validation message clears as soon as a field is edited', () => {
  assert.equal(soldierLoginError('', ''), 'Enter your serial number')
  assert.equal(soldierLoginError('   ', '01/15/2015'), 'Enter your serial number')
  assert.equal(soldierLoginError('100001', ''), 'Enter your date of birth as MM/DD/YYYY.')
  assert.equal(soldierLoginError('100001', '13/40/2015'), 'Enter your date of birth as MM/DD/YYYY.')
  assert.equal(soldierLoginError('100001', '01/15/2015'), '')
  assert.equal(toISO('01/15/2015'), '2015-01-15')

  let state = typeSerial(initialSoldierLogin(), '100001')
  state = applySoldierLogin(state, { type: 'submit', error: soldierLoginError(state.serial, state.dob) })
  assert.equal(state.error, 'Enter your date of birth as MM/DD/YYYY.')
  assert.equal(state.serial, '100001')
  assert.equal(state.dob, '')

  state = applySoldierLogin(state, { type: 'fresh', field: 'dob', keystroke: '0' })
  assert.equal(state.error, '')
  assert.equal(state.dob, '0')
  assert.equal(state.serial, '')

  const page = read('src/pages/KidLogin.jsx')
  assert.match(page, /soldierLoginError/)
  assert.match(page, /applySoldierLogin/)
  assert.equal(read('src/pages/AdminLogin.jsx').includes('soldierLogin'), false)
  assert.equal(read('src/pages/AdminLogin.jsx').includes('applySoldierLogin'), false)
})
