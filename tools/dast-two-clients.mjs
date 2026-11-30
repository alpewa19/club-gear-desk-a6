// DAST probe (own 127.0.0.1 instance): does client B see client A's private result card? Does B see the shared stock?
import { launch } from './browser.mjs'
const [base, shot] = process.argv.slice(2)
const url = `${base}/dashboard/gear`
await fetch(base + '/api/reset', { method: 'POST' })
const a = await launch(9351), b = await launch(9352)
for (const x of [a, b]) { await x.viewport(1100, 760); await x.open(url, 2500); await x.waitFor(`document.querySelectorAll('tr[data-code]').length === 4`) }
await a.eval(`(() => { const [i, q] = document.querySelectorAll('input[type=text]'); const set = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })) }; set(i, 'CAM-01'); set(q, '2'); document.querySelector('button[type=submit]').click() })()`)
await a.waitFor(`document.querySelector('.result .reason')?.textContent === 'RESERVED'`)
await b.sleep(1200)
const bResult = await b.eval(`document.querySelector('.result')?.textContent ?? null`)
const bStock = await b.eval(`document.querySelector('tr[data-code="CAM-01"] .left').textContent`)
await b.shot(shot, false)
console.log(`client A result: ${await a.eval(`document.querySelector('.result .message').textContent`)}`)
console.log(`client B result card: ${bResult === null ? 'none (private result not leaked)' : 'LEAKED: ' + bResult}`)
console.log(`client B stock table CAM-01 left: ${bStock} (shared stock is expected to update for everyone)`)
await a.close(); await b.close()
await fetch(base + '/api/reset', { method: 'POST' })
