// Input validation layer: turns raw form values into clean values or null. No business rules here.
import { MAX_PER_REQUEST } from './catalog.js'

export function normaliseItem(raw) {
  if (typeof raw !== 'string') return null
  return raw.trim().toUpperCase()
}

export function parseQuantity(raw) {
  let text
  if (typeof raw === 'number') text = String(raw)
  else if (typeof raw === 'string') text = raw.trim()
  else return null
  if (!/^[0-9]{1,3}$/.test(text)) return null
  const n = Number(text)
  return n >= 1 && n <= MAX_PER_REQUEST ? n : null
}
