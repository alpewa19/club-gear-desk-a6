// Input validation layer: turns raw form values into clean values or null. No business rules here.
import { MAX_PER_REQUEST } from './catalog.js'

// F1: trim only space, tab, CR and LF. String.prototype.trim() also removes no-break and other Unicode
// spaces, which made the code-based and low-code (JSONata $trim) versions disagree on the same input.
const asciiTrim = (s) => s.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '')

export function normaliseItem(raw) {
  if (typeof raw !== 'string') return null
  return asciiTrim(raw).toUpperCase()
}

export function parseQuantity(raw) {
  let text
  if (typeof raw === 'number') text = String(raw)
  else if (typeof raw === 'string') text = asciiTrim(raw)
  else return null
  if (!/^[0-9]{1,3}$/.test(text)) return null
  const n = Number(text)
  return n >= 1 && n <= MAX_PER_REQUEST ? n : null
}
