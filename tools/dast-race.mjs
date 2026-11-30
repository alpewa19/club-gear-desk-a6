// DAST probe (own localhost instance only): N concurrent reservations of the single MIC-03 unit.
// Correct behaviour: exactly one RESERVED, every other request INSUFFICIENT_STOCK, final stock 0, next id R-002.
const [base, nArg] = process.argv.slice(2)
const n = Number(nArg ?? 20)
const post = async (path, body) => (await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) })).json()
await post('/api/reset')
const results = await Promise.all(Array.from({ length: n }, () => post('/api/reserve', { item: 'MIC-03', quantity: '1' })))
const reserved = results.filter((r) => r.reasonCode === 'RESERVED')
const state = await (await fetch(base + '/api/stock')).json()
console.log(`concurrent requests: ${n}`)
console.log(`RESERVED: ${reserved.length} -> ids ${reserved.map((r) => r.reservationId).join(', ')}`)
console.log(`INSUFFICIENT_STOCK: ${results.filter((r) => r.reasonCode === 'INSUFFICIENT_STOCK').length}`)
console.log(`final state: ${JSON.stringify(state)}`)
console.log(reserved.length === 1 ? 'RESULT: correct (no oversell)' : `RESULT: OVERSOLD (${reserved.length} reservations for 1 unit)`)
