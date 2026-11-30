// Sends the same unusual inputs to the low-code API (own 127.0.0.1 instance) and to the code-based core, side by side.
import { createState, reserve } from '../code-based/src/inventory.js'
const base = process.argv[2]
const post = async (path, body) => (await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) })).json()
const inputs = [
  ['P5 item as array', { item: ['CAM-01'], quantity: '1' }],
  ['P6 quantity as number 2', { item: 'TRI-02', quantity: 2 }],
  ['P7 quantity true', { item: 'TRI-02', quantity: true }],
  ['P8 item with no-break space', { item: ' cam-01 ', quantity: '1' }],
  ['P9 item with tab and newline', { item: '\tTRI-02\n', quantity: '1' }],
  ['P10 quantity with no-break space', { item: 'TRI-02', quantity: '1 ' }],
  ['P11 quantity "007"', { item: 'CAM-01', quantity: '007' }],
  ['P12 quantity "03"', { item: 'CAM-01', quantity: '03' }],
  ['P13 item lowercase with inner space "cam -01"', { item: 'cam -01', quantity: '1' }],
]
let diff = 0
for (const [label, body] of inputs) {
  await post('/api/reset')
  const low = await post('/api/reserve', body)
  const code = reserve(createState(), body).decision
  const same = low.reasonCode === code.reasonCode && low.message === code.message
  if (!same) diff++
  console.log(`${same ? 'SAME' : 'DIFF'} ${label}: code-based=${code.reasonCode} low-code=${low.reasonCode}`)
}
await post('/api/reset')
console.log(`${diff} input(s) behave differently`)
