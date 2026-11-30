// Runs every shared case from contract/test-cases.json against the core logic.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createState, reserve } from '../src/inventory.js'

const contract = JSON.parse(readFileSync(new URL('../../contract/test-cases.json', import.meta.url), 'utf8'))
const expand = (v) => (v === 'LONG_5000' ? 'A'.repeat(5000) : v)

function run(steps) {
  let state = createState()
  const results = []
  for (const [item, quantity] of steps) {
    const out = reserve(state, { item: expand(item), quantity })
    state = out.state
    results.push(out.decision)
  }
  return results
}

for (const c of contract.cases) {
  test(`${c.id} ${c.kind}`, () => {
    const results = run(c.steps)
    const last = results.at(-1)
    assert.equal(last.reasonCode, c.expect.reasonCode)
    assert.equal(last.reservationId, c.expect.reservationId)
    assert.equal(last.message, c.expect.message)
    assert.deepEqual(last.stock, c.expect.stock)
    assert.equal(last.reserved, c.expect.reasonCode === 'RESERVED')
    ;(c.intermediate ?? []).forEach((exp, i) => {
      assert.equal(results[i].reasonCode, exp.reasonCode)
      assert.equal(results[i].reservationId, exp.reservationId)
      assert.equal(results[i].message, exp.message)
    })
  })
}

for (const c of contract.securityCases) {
  test(`${c.id} ${c.kind}`, () => {
    const last = run(c.steps).at(-1)
    assert.equal(last.reasonCode, c.expect.reasonCode)
    assert.equal(last.reservationId, null)
  })
}

test('AC6 reset: a fresh state restores the catalog and the counter', () => {
  const first = reserve(createState(), { item: 'CAM-01', quantity: '3' })
  assert.equal(first.decision.reservationId, 'R-001')
  const again = reserve(createState(), { item: 'CAM-01', quantity: '3' })
  assert.equal(again.decision.reservationId, 'R-001')
  assert.equal(again.decision.stock['CAM-01'], 1)
})

test('reserve never mutates the state it was given', () => {
  const state = createState()
  const snapshot = JSON.stringify(state)
  reserve(state, { item: 'CAM-01', quantity: '2' })
  assert.equal(JSON.stringify(state), snapshot)
})

for (const c of contract.regressionCases) {
  test(`${c.id} (${c.finding}) ${c.kind}`, () => {
    const last = run(c.steps).at(-1)
    assert.equal(last.reasonCode, c.expect.reasonCode)
    assert.equal(last.reservationId, c.expect.reservationId)
    assert.equal(last.message, c.expect.message)
    assert.deepEqual(last.stock, c.expect.stock)
  })
}
