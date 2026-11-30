// Runs T1-T10 and S1-S4 against the low-code HTTP endpoints. Each case starts with POST /api/reset.
import { readFileSync, writeFileSync } from 'node:fs'
const [base, outJson] = process.argv.slice(2)
const contract = JSON.parse(readFileSync(new URL('../contract/test-cases.json', import.meta.url), 'utf8'))
const expand = (v) => (v === 'LONG_5000' ? 'A'.repeat(5000) : v)
const post = async (path, body) => (await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) })).json()
const rows = []
for (const c of [...contract.cases, ...contract.securityCases, ...contract.regressionCases]) {
  await post('/api/reset')
  const seen = []
  for (const [item, quantity] of c.steps) seen.push(await post('/api/reserve', { item: expand(item), quantity }))
  const last = seen.at(-1); const e = c.expect
  let pass = last.reasonCode === e.reasonCode && last.reservationId === e.reservationId && last.reserved === (e.reasonCode === 'RESERVED')
  if (e.message) pass &&= last.message === e.message
  if (e.stock) pass &&= JSON.stringify(last.stock) === JSON.stringify(e.stock)
  ;(c.intermediate ?? []).forEach((x, i) => { pass &&= seen[i].reasonCode === x.reasonCode && seen[i].message === x.message && seen[i].reservationId === x.reservationId })
  rows.push({ id: c.id, expected: e.reasonCode, observed: last, pass })
}
writeFileSync(outJson, JSON.stringify({ passed: rows.filter((r) => r.pass).length, total: rows.length, rows }, null, 2))
for (const r of rows) console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.id} expected=${r.expected} observed=${r.observed.reasonCode} ${r.observed.reservationId} "${String(r.observed.message).slice(0, 70)}"`)
console.log(`passed ${rows.filter((r) => r.pass).length}/${rows.length}`)
