// User-facing output layer: reads the form, calls the core logic, renders text. No business rules here.
import { CATALOG } from './catalog.js'
import { createState, reserve } from './inventory.js'

const $ = (id) => document.getElementById(id)
let state = createState()

function renderStock() {
  const rows = CATALOG.map((item) => {
    const tr = document.createElement('tr')
    for (const [text, cls] of [[item.code], [item.name], [String(state.stock[item.code]), 'left'], [item.maintenance ? 'maintenance' : 'available']]) {
      const td = document.createElement('td')
      td.textContent = text
      if (cls) td.className = cls
      tr.append(td)
    }
    tr.dataset.code = item.code
    return tr
  })
  $('stock').replaceChildren(...rows)
}

function showDecision(decision) {
  // textContent only: user input and messages are never parsed as HTML.
  $('verdict').textContent = decision.reserved ? 'Reserved' : 'Rejected'
  $('message').textContent = decision.message
  $('code').textContent = decision.reasonCode
  $('rid').textContent = decision.reservationId ?? '—'
  $('result').dataset.state = decision.reserved ? 'ok' : 'no'
  $('result').hidden = false
}

$('reserve-form').addEventListener('submit', (event) => {
  event.preventDefault()
  const out = reserve(state, { item: $('item').value, quantity: $('quantity').value })
  state = out.state
  renderStock()
  showDecision(out.decision)
})

$('reset').addEventListener('click', () => {
  state = createState()
  renderStock()
  $('result').hidden = true
})

renderStock()
