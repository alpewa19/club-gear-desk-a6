// Runs T1-T10 and S1-S4 through the Node-RED Dashboard 2.0 page in headless Chrome.
// Every case starts with a click on "Reset demo stock", which also clears this client's result card,
// so a result left over from the previous case can never be counted for the next one.
import { readFileSync, writeFileSync } from 'node:fs'
import { launch } from './browser.mjs'
const [base, shotDir, outJson] = process.argv.slice(2)
const url = `${base}/dashboard/gear`
const contract = JSON.parse(readFileSync(new URL('../contract/test-cases.json', import.meta.url), 'utf8'))
const expand = (v) => (v === 'LONG_5000' ? 'A'.repeat(5000) : v)
const b = await launch(9346)
await b.viewport(1100, 820)
await b.open(url, 2500)
await b.waitFor(`document.querySelectorAll('input[type=text]').length === 2 && document.querySelectorAll('tr[data-code]').length === 4`)
const resultText = `(document.querySelector('.result')?.textContent ?? '')`
const read = () => b.eval(`({
  verdict: document.querySelector('.result .verdict')?.textContent ?? null, code: document.querySelector('.result .reason')?.textContent ?? null,
  message: document.querySelector('.result .message')?.textContent ?? null, rid: document.querySelector('.result .rid')?.textContent ?? null,
  stock: Object.fromEntries([...document.querySelectorAll('tr[data-code]')].map(tr => [tr.dataset.code, Number(tr.querySelector('.left').textContent)])),
  imgs: document.querySelectorAll('.result img, img[src="x"]').length })`)
const step = (item, qty) => b.eval(`(() => {
  const [i, q] = document.querySelectorAll('input[type=text]')
  const set = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })) }
  set(i, ${JSON.stringify(item)}); set(q, ${JSON.stringify(qty)})
  document.querySelector('button[type=submit]').click()
})()`)
const rows = []
for (const c of [...contract.cases, ...contract.securityCases, ...contract.regressionCases]) {
  await b.eval(`[...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Reset demo stock').click()`)
  await b.waitFor(`${resultText} === '' && document.querySelector('tr[data-code="CAM-01"] .left')?.textContent === '4' && document.querySelector('tr[data-code="MIC-03"] .left')?.textContent === '1'`)
  const seen = []
  for (const [item, qty] of c.steps) {
    const before = await b.eval(resultText)
    await step(expand(item), qty)
    // Wait for the card to change. Two identical results in a row (T10 steps 1 and 2) cannot be told apart in the DOM,
    // so that wait times out after 1.5 s; the API test checks those steps separately.
    await b.waitFor(`${resultText} !== ${JSON.stringify(before)}`, 1500).catch(() => {})
    await b.sleep(250)
    seen.push(await read())
  }
  const last = seen.at(-1); const e = c.expect
  let pass = last.verdict === (e.reasonCode === 'RESERVED' ? 'Reserved' : 'Rejected') && last.code === e.reasonCode && last.rid === (e.reservationId ?? '—') && last.imgs === 0
  if (e.message) pass &&= last.message === e.message
  if (e.stock) pass &&= JSON.stringify(last.stock) === JSON.stringify(e.stock)
  ;(c.intermediate ?? []).forEach((x, i) => { pass &&= seen[i].code === x.reasonCode && seen[i].message === x.message })
  rows.push({ id: c.id, expected: e.reasonCode, observed: last, pass })
  await b.shot(`${shotDir}/lowcode-${c.id}.png`, false)
}
const dialogs = b.consoleLog.filter((l) => l.startsWith('DIALOG'))
await b.viewport(375, 812, true)
await b.open(url, 2500)
await b.waitFor(`document.querySelectorAll('input[type=text]').length === 2`)
const overflow = await b.eval(`document.documentElement.scrollWidth > window.innerWidth`)
await b.eval(`[...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Reset demo stock').click()`)
await b.sleep(500)
await step('MIC-03', '1'); await b.sleep(900)
await b.shot(`${shotDir}/lowcode-mobile.png`)
await b.close()
const summary = { passed: dialogs.length ? 0 : rows.filter((r) => r.pass).length, total: rows.length, dialogs, mobileHorizontalOverflow: overflow, rows }
writeFileSync(outJson, JSON.stringify(summary, null, 2))
for (const r of rows) console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.id} expected=${r.expected} observed=${r.observed.code} ${r.observed.rid} "${String(r.observed.message).slice(0, 70)}"`)
console.log(`passed ${summary.passed}/${summary.total}; dialogs=${dialogs.length}; mobileOverflow=${overflow}`)
