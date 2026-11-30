// Runs T1-T10 and S1-S4 through the code-based UI in headless Chrome. Each case starts with a click on Reset.
import { readFileSync, writeFileSync } from 'node:fs'
import { launch } from './browser.mjs'
const [url, shotDir, outJson] = process.argv.slice(2)
const contract = JSON.parse(readFileSync(new URL('../contract/test-cases.json', import.meta.url), 'utf8'))
const expand = (v) => (v === 'LONG_5000' ? 'A'.repeat(5000) : v)
const b = await launch(9341)
await b.viewport(1100, 820)
await b.open(url, 400)
const read = () => b.eval(`({
  verdict: document.getElementById('verdict').textContent, code: document.getElementById('code').textContent,
  message: document.getElementById('message').textContent, rid: document.getElementById('rid').textContent,
  hidden: document.getElementById('result').hidden,
  stock: Object.fromEntries([...document.querySelectorAll('#stock tr')].map(tr => [tr.dataset.code, Number(tr.querySelector('.left').textContent)])),
  imgs: document.querySelectorAll('img').length })`)
const step = (item, qty) => b.eval(`(() => {
  const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })) }
  set('item', ${JSON.stringify(item)}); set('quantity', ${JSON.stringify(qty)})
  document.querySelector('#reserve-form button[type=submit]').click()
})()`)
const rows = []
for (const c of [...contract.cases, ...contract.securityCases, ...contract.regressionCases]) {
  await b.eval(`document.getElementById('reset').click()`)
  const seen = []
  for (const [item, qty] of c.steps) { await step(expand(item), qty); await b.sleep(60); seen.push(await read()) }
  const last = seen.at(-1)
  const e = c.expect
  let pass = !last.hidden && last.verdict === (e.reasonCode === 'RESERVED' ? 'Reserved' : 'Rejected') && last.code === e.reasonCode && last.rid === (e.reservationId ?? '—') && last.imgs === 0
  if (e.message) pass &&= last.message === e.message
  if (e.stock) pass &&= JSON.stringify(last.stock) === JSON.stringify(e.stock)
  ;(c.intermediate ?? []).forEach((x, i) => { pass &&= seen[i].code === x.reasonCode && seen[i].message === x.message && seen[i].rid === (x.reservationId ?? '—') })
  rows.push({ id: c.id, expected: e.reasonCode, observed: last, pass })
  await b.shot(`${shotDir}/code-${c.id}.png`, false)
}
const dialogs = b.consoleLog.filter((l) => l.startsWith('DIALOG'))
await b.viewport(375, 812, true)
await b.open(url, 400)
const overflow = await b.eval(`document.documentElement.scrollWidth > window.innerWidth`)
await step('MIC-03', '1'); await b.sleep(60)
await b.shot(`${shotDir}/code-mobile.png`)
await b.close()
const summary = { passed: dialogs.length ? 0 : rows.filter((r) => r.pass).length, total: rows.length, dialogs, mobileHorizontalOverflow: overflow, rows }
writeFileSync(outJson, JSON.stringify(summary, null, 2))
for (const r of rows) console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.id} expected=${r.expected} observed=${r.observed.code} ${r.observed.rid} "${r.observed.message.slice(0, 70)}"`)
console.log(`passed ${summary.passed}/${summary.total}; dialogs=${dialogs.length}; mobileOverflow=${overflow}`)
