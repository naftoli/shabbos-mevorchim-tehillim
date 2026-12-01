import test from 'node:test'
import assert from 'node:assert/strict'
import { hashTarget, scrollDecision, scrollStorageId } from '../../src/lib/scrollOnNavigate.js'

test('a new page opens at the top', () => {
  assert.deepEqual(scrollDecision({
    navigationType: 'PUSH',
    pathname: '/login',
    hash: '',
    prevPathname: '/how-to',
    prevHash: '',
    savedY: 1800,
  }), { type: 'top' })
})

test('a replaced page opens at the top', () => {
  assert.deepEqual(scrollDecision({
    navigationType: 'REPLACE',
    pathname: '/me',
    hash: '',
    prevPathname: '/login',
    prevHash: '',
  }), { type: 'top' })
})

test('a hash link scrolls to that section', () => {
  assert.deepEqual(scrollDecision({
    navigationType: 'PUSH',
    pathname: '/how-to',
    hash: '#army',
    prevPathname: '/',
    prevHash: '',
  }), { type: 'hash', id: 'army' })
})

test('a same-page hash change scrolls to the new section', () => {
  assert.deepEqual(scrollDecision({
    navigationType: 'PUSH',
    pathname: '/how-to',
    hash: '#medals',
    prevPathname: '/how-to',
    prevHash: '#goal',
    savedY: 400,
  }), { type: 'hash', id: 'medals' })
})

test('an encoded hash is decoded', () => {
  assert.equal(hashTarget('#mark%20what'), 'mark what')
  assert.deepEqual(scrollDecision({
    navigationType: 'PUSH',
    pathname: '/how-to',
    hash: '#mark%20what',
    prevPathname: '/',
    prevHash: '',
  }), { type: 'hash', id: 'mark what' })
})

test('a bare or broken hash opens at the top', () => {
  assert.equal(hashTarget(''), '')
  assert.equal(hashTarget('#'), '')
  assert.equal(hashTarget('#%'), '%')
  assert.deepEqual(scrollDecision({
    navigationType: 'PUSH',
    pathname: '/login',
    hash: '#',
    prevPathname: '/how-to',
    prevHash: '',
  }), { type: 'top' })
})

test('back and forward restore the position saved for that page', () => {
  assert.deepEqual(scrollDecision({
    navigationType: 'POP',
    pathname: '/how-to',
    hash: '',
    prevPathname: '/login',
    prevHash: '',
    savedY: 2400,
  }), { type: 'restore', top: 2400 })
})

test('back to a hash url restores where the reader left, ahead of the anchor', () => {
  assert.deepEqual(scrollDecision({
    navigationType: 'POP',
    pathname: '/how-to',
    hash: '#army',
    prevPathname: '/login',
    prevHash: '',
    savedY: 900,
  }), { type: 'restore', top: 900 })
})

test('opening a hash url with nothing saved scrolls to the section', () => {
  assert.deepEqual(scrollDecision({
    navigationType: 'POP',
    pathname: '/how-to',
    hash: '#report',
    prevPathname: null,
    prevHash: null,
  }), { type: 'hash', id: 'report' })
})

test('a fresh visit to a hash url scrolls to the section even if that path was saved scrolled', () => {
  assert.deepEqual(scrollDecision({
    navigationType: 'POP',
    pathname: '/how-to',
    hash: '#ladders',
    prevPathname: null,
    prevHash: null,
    savedY: 3710,
  }), { type: 'hash', id: 'ladders' })
})

test('the first load with no hash leaves a restored refresh in place', () => {
  assert.deepEqual(scrollDecision({
    navigationType: 'POP',
    pathname: '/how-to',
    hash: '',
    prevPathname: null,
    prevHash: null,
  }), { type: 'stay' })
})

test('back with nothing saved opens at the top', () => {
  assert.deepEqual(scrollDecision({
    navigationType: 'POP',
    pathname: '/login',
    hash: '',
    prevPathname: '/how-to',
    prevHash: '',
  }), { type: 'top' })
})

test('a same-page search change does not move the window', () => {
  assert.deepEqual(scrollDecision({
    navigationType: 'REPLACE',
    pathname: '/how-to',
    hash: '',
    prevPathname: '/how-to',
    prevHash: '',
    savedY: 1500,
  }), { type: 'stay' })
  assert.deepEqual(scrollDecision({
    navigationType: 'PUSH',
    pathname: '/reports',
    hash: '',
    prevPathname: '/reports',
    prevHash: '',
    savedY: 600,
  }), { type: 'stay' })
})

test('history entries are stored apart per page', () => {
  assert.equal(scrollStorageId({ key: 'default', pathname: '/how-to' }), 'default:/how-to')
  assert.notEqual(
    scrollStorageId({ key: 'default', pathname: '/' }),
    scrollStorageId({ key: 'default', pathname: '/how-to' }),
  )
})
