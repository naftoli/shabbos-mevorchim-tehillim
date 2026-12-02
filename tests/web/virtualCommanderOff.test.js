import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { VIRTUAL_COMMANDER_ENABLED } from '../../src/lib/virtualCommander.js'

const root = new URL('../../', import.meta.url)
const read = (rel) => readFileSync(new URL(rel, root), 'utf8')

function sourceFiles(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue
    const path = join(dir, name)
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path))
    else if (/\.(jsx?|php)$/.test(name)) out.push(path)
  }
  return out
}

test('the virtual commander switch is off', () => {
  assert.equal(VIRTUAL_COMMANDER_ENABLED, false)
})

test('the commander bar, panel, greeting, and voice stay unmounted', () => {
  const layout = read('src/components/Layout.jsx')
  const login = read('src/pages/KidLogin.jsx')
  const chat = read('src/components/ChatBuddy.jsx')

  assert.match(layout, /\{VIRTUAL_COMMANDER_ENABLED \? <ChatBuddy \/> : null\}/)
  assert.equal(layout.includes('<ChatBuddy />'), true)
  assert.equal((layout.match(/<ChatBuddy/g) || []).length, 1)
  assert.match(layout, /isKid && VIRTUAL_COMMANDER_ENABLED \? 'max-sm:pb-24' : ''/)
  assert.equal(layout.includes("isKid ? 'max-sm:pb-24'"), false)

  assert.match(login, /if \(VIRTUAL_COMMANDER_ENABLED\) armVoice\(\)/)
  assert.equal(login.includes('\n    armVoice()'), false)

  const sayStart = chat.indexOf('const say = useCallback')
  const sayEnd = chat.indexOf('function keepCall')
  const say = chat.slice(sayStart, sayEnd)
  const guard = say.indexOf('if (!VIRTUAL_COMMANDER_ENABLED) return Promise.resolve(\'unavailable\')')
  const call = say.indexOf('speak(')
  assert.ok(guard >= 0)
  assert.ok(call > guard)
  assert.match(chat, /if \(!VIRTUAL_COMMANDER_ENABLED \|\| !kid\) return null/)

  const srcRoot = new URL('src/', root)
  const mounts = []
  for (const file of sourceFiles(srcRoot.pathname)) {
    const text = readFileSync(file, 'utf8')
    if (text.includes('<ChatBuddy')) mounts.push(file)
  }
  assert.deepEqual(mounts.map((file) => file.replace(srcRoot.pathname, '')), ['components/Layout.jsx'])
})
