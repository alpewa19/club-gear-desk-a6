import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normaliseItem, parseQuantity } from '../src/validation.js'
import { messageFor } from '../src/messages.js'
import { CATALOG } from '../src/catalog.js'

test('normaliseItem trims and upper-cases text, rejects other types', () => {
  assert.equal(normaliseItem('  tri-02 '), 'TRI-02')
  assert.equal(normaliseItem(42), null)
  assert.equal(normaliseItem(undefined), null)
})

test('parseQuantity accepts whole numbers 1-5 as text or number', () => {
  for (const ok of ['1', '5', ' 3 ', 2]) assert.ok(parseQuantity(ok) !== null, String(ok))
  for (const bad of ['0', '6', '2.5', '1e1', '-1', '', '  ', 'two', 2.5, null, undefined, true, '０３'])
    assert.equal(parseQuantity(bad), null, String(bad))
})

test('catalog data is frozen', () => {
  assert.ok(Object.isFrozen(CATALOG))
  assert.ok(CATALOG.every(Object.isFrozen))
})

test('messageFor throws on an unknown reason code', () => {
  assert.throws(() => messageFor('NOPE', {}), /Unknown reason code/)
})
