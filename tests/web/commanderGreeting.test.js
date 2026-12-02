import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  COMMANDER_FALLBACK_GREETING,
  commanderBarText,
  commanderMessageText,
  openingGreeting,
} from '../../src/lib/general613.js'
import { fillMission, fillWelcome } from '../../src/lib/commanderScripts.js'
import { speak } from '../../src/lib/speech.js'

const chat = readFileSync(new URL('../../src/components/ChatBuddy.jsx', import.meta.url), 'utf8')

test('a soldier with no ladder shows the welcome script, not an empty bar', () => {
  const welcome = fillWelcome('Mushky')
  const text = commanderMessageText({
    scripts: [{ id: 'welcome', text: welcome }],
    greeting: 'This older line stays behind the official script.',
  })
  assert.equal(text, welcome)
  assert.match(text, /Welcome, Mushky/)
  assert.equal(commanderBarText(text), 'Welcome, Mushky')
  assert.equal(commanderBarText(text).includes('\n'), false)
})

test('a picked ladder shows the mission greeting, and a heard month still has the opening line', () => {
  const mission = fillMission({
    name: 'Dovi',
    ladder: 8,
    gradeLabel: '8th grade',
    kapitlach: 14,
    minutes: 20,
  })
  const due = commanderMessageText({ scripts: [{ text: mission }], greeting: 'Hi' })
  assert.match(due, /Hi Dovi, I'm your virtual commander!/)
  assert.match(due, /14 kapitlach/)
  assert.equal(commanderBarText(due), "Hi Dovi, I'm your virtual commander!")

  const greeting = openingGreeting({
    firstName: 'Dovi',
    situation: 'ontrack',
    ladder: 8,
    progress: { current: { quota: 14, minutes: 20 } },
  })
  const heard = commanderMessageText({ scripts: [], greeting })
  assert.equal(heard, greeting)
  assert.match(commanderBarText(heard), /^Hi Dovi, I'm your virtual commander\./)
  assert.match(heard, /New month, new mission!/)
})

test('an empty visit still has the tester greeting', () => {
  assert.equal(commanderMessageText({ scripts: [], greeting: '   ' }), COMMANDER_FALLBACK_GREETING)
  assert.equal(
    COMMANDER_FALLBACK_GREETING,
    'Hi! Welcome to My Tehillim. Your Virtual Commander is ready to assist you!',
  )
  assert.equal(commanderBarText(COMMANDER_FALLBACK_GREETING), COMMANDER_FALLBACK_GREETING)
})

test('the commander bar keeps the greeting on screen and wraps it inside the phone width', () => {
  assert.match(chat, /data-commander-greeting/)
  assert.match(chat, /commanderMessageText\(/)
  assert.match(chat, /max-w-\[calc\(100vw-2rem\)\]/)
  const greetingAt = chat.indexOf('data-commander-greeting')
  const greeting = chat.slice(greetingAt, greetingAt + 280)
  assert.match(greeting, /break-words/)
  assert.match(greeting, /whitespace-pre-line/)
  assert.equal(greeting.includes('Speaking'), false)
  assert.match(chat, /data-commander-message/)
})

test('Speaking… turns on only after audio starts, and turns off when speech ends', () => {
  const sayStart = chat.indexOf('const say = useCallback')
  const sayEnd = chat.indexOf('function keepCall')
  const say = chat.slice(sayStart, sayEnd)
  const onStart = say.indexOf('onStart:')
  const labelOn = say.indexOf('setSpeaking(true)')
  assert.ok(onStart > 0)
  assert.ok(labelOn > onStart)
  assert.match(say, /setSpeaking\(false\)/)
  assert.match(say, /\.finally\(/)
})

test('a 500 from /api/speak finishes without speaking and does not hang', async () => {
  const previousWindow = globalThis.window
  const previousFetch = globalThis.fetch
  let calls = 0
  let started = 0
  globalThis.window = {}
  globalThis.fetch = async () => {
    calls += 1
    return { ok: false, status: 500, arrayBuffer: async () => new ArrayBuffer(0) }
  }
  try {
    const status = await speak('Hi Dovi, I am your virtual commander.', {
      timeoutMs: 200,
      onStart: () => { started += 1 },
    })
    assert.equal(calls, 1)
    assert.equal(started, 0)
    assert.equal(status, 'unavailable')
  } finally {
    restore(previousWindow, previousFetch)
  }
})

test('a hung /api/speak gives up and leaves the text path free', async () => {
  const previousWindow = globalThis.window
  const previousFetch = globalThis.fetch
  let started = 0
  globalThis.window = {}
  globalThis.fetch = (_url, opts) => new Promise((_resolve, reject) => {
    const signal = opts?.signal
    const abort = () => reject(new Error('aborted'))
    if (signal?.aborted) abort()
    else signal?.addEventListener('abort', abort, { once: true })
  })
  try {
    const begun = Date.now()
    const status = await speak('Welcome, soldier.', {
      timeoutMs: 40,
      onStart: () => { started += 1 },
    })
    assert.equal(status, 'unavailable')
    assert.equal(started, 0)
    assert.ok(Date.now() - begun < 2000)
  } finally {
    restore(previousWindow, previousFetch)
  }
})

function restore(previousWindow, previousFetch) {
  if (previousWindow === undefined) delete globalThis.window
  else globalThis.window = previousWindow
  if (previousFetch === undefined) delete globalThis.fetch
  else globalThis.fetch = previousFetch
}
