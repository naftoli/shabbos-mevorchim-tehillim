import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

function read(path) {
  return readFileSync(new URL(path, import.meta.url), 'utf8')
}

test('army dedication and custom ladder success notes clear on a timer and when the month or selection changes', () => {
  const admin = read('../../src/pages/AdminDashboard.jsx')
  const ladder = read('../../src/components/CustomLadderTool.jsx')

  assert.match(admin, /holdAdminShareNote/)
  assert.match(admin, /Saved for this month\./)
  assert.match(admin, /seenPeriod\.current === periodKey/)
  assert.match(admin, /HqTools year=\{clock\.year\} month=\{clock\.currentMonth\} monthPick=\{monthPick\}/)
  assert.match(admin, /onMonthPick\?\.\(\)/)
  assert.match(admin, /CustomLadderTool schoolId=\{school\.id\} monthPick=\{monthPick\}/)

  assert.match(ladder, /holdAdminShareNote/)
  assert.match(ladder, /Saved\. \$\{kid\.name\} finishes/)
  assert.match(ladder, /function pick\(soldier\) \{\s*clearNote\(\)/)
  assert.match(ladder, /seenSelection\.current === selectionKey/)
  assert.match(ladder, /\$\{periodKey\}\|\$\{schoolId \|\| ''\}\|\$\{kidId\}\|\$\{monthPick\}/)
})
