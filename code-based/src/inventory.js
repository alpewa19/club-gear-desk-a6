// Core logic: pure functions. reserve() takes a state and a request and returns a new state plus a decision.
import { CATALOG } from './catalog.js'
import { normaliseItem, parseQuantity } from './validation.js'
import { messageFor } from './messages.js'

export function createState() {
  return { stock: Object.fromEntries(CATALOG.map((i) => [i.code, i.stock])), nextId: 1 }
}

const findItem = (code) => CATALOG.find((i) => i.code === code) ?? null
const formatId = (n) => `R-${String(n).padStart(3, '0')}`

function reject(state, code, details) {
  return {
    state,
    decision: { reserved: false, reasonCode: code, message: messageFor(code, details), reservationId: null, stock: { ...state.stock } },
  }
}

export function reserve(state, request) {
  const item = findItem(normaliseItem(request.item))
  if (!item) return reject(state, 'INVALID_ITEM', {})
  const qty = parseQuantity(request.quantity)
  if (qty === null) return reject(state, 'INVALID_QUANTITY', {})
  if (item.maintenance) return reject(state, 'ITEM_UNAVAILABLE', { name: item.name })
  const left = state.stock[item.code]
  if (qty > left) return reject(state, 'INSUFFICIENT_STOCK', { name: item.name, qty, left })

  const id = formatId(state.nextId)
  const next = { stock: { ...state.stock, [item.code]: left - qty }, nextId: state.nextId + 1 }
  return {
    state: next,
    decision: {
      reserved: true,
      reasonCode: 'RESERVED',
      message: messageFor('RESERVED', { qty, name: item.name, id, left: left - qty }),
      reservationId: id,
      stock: { ...next.stock },
    },
  }
}
