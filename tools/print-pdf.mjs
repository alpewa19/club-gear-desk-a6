// Prints an HTML file to PDF through the DevTools protocol (Page.printToPDF), using the same driver as the UI tests.
import fs from 'node:fs/promises'
import { launch } from './browser.mjs'
const [html, pdf] = process.argv.slice(2)
const b = await launch(9371)
await b.open('file://' + html, 600)
await b.eval(`Promise.all([...document.images].map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r })))`)
const { data } = await b.send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false })
await fs.writeFile(pdf, Buffer.from(data, 'base64'))
await b.close()
console.log(pdf)
