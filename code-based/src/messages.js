// User-facing text for every reason code. Both implementations must produce these strings byte for byte.
import { CATALOG, MAX_PER_REQUEST } from './catalog.js'

const CODES = CATALOG.map((i) => i.code).join(', ')

export function messageFor(code, d) {
  switch (code) {
    case 'RESERVED': return `Reserved ${d.qty} x ${d.name}. Reservation ${d.id}. ${d.left} left.`
    case 'INSUFFICIENT_STOCK': return `Not enough stock: ${d.left} x ${d.name} available, ${d.qty} requested.`
    case 'ITEM_UNAVAILABLE': return `${d.name} is under maintenance and cannot be reserved.`
    case 'INVALID_ITEM': return `Unknown item code. Use one of: ${CODES}.`
    case 'INVALID_QUANTITY': return `Quantity must be a whole number from 1 to ${MAX_PER_REQUEST}.`
    default: throw new Error(`Unknown reason code: ${code}`)
  }
}
