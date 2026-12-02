import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const home = readFileSync(join(root, 'src/pages/Home.jsx'), 'utf8')

function cardSource() {
  const start = home.indexOf('function RunningTotalCard')
  const end = home.indexOf('function chipsFor')
  assert.ok(start > -1 && end > start)
  return home.slice(start, end)
}

test('kapitlach said cards keep Open and Close and drop the faint watermark', () => {
  const card = cardSource()
  assert.match(card, /\{open \? 'Close' : 'Open'\}/)
  assert.match(card, /btn btn-o/)
  assert.match(card, /aria-expanded=\{open\}/)
  assert.match(card, /dir="ltr"/)
  assert.equal(card.includes('opacity-[0.07]'), false)
  assert.equal(card.includes('📖'), false)
  assert.equal(card.includes('🌍'), false)
  assert.equal(home.includes('emoji='), false)
})
