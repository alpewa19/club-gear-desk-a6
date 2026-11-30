// Screenshot of the flow in the Node-RED editor with the palette and sidebar hidden.
import { launch } from './browser.mjs'
const [base, out] = process.argv.slice(2)
const b = await launch(9347)
await b.viewport(1600, 900)
await b.open(base + '/', 4000)
await b.waitFor(`document.querySelectorAll('g.red-ui-flow-node').length > 10`, 15000)
await b.eval(`(() => {
  document.querySelectorAll('.red-ui-notification, .red-ui-tourGuide-popover').forEach(e => e.remove())
  // The editor remembers panel state between visits, so toggle only what is currently shown.
  if (!document.body.classList.contains('red-ui-sidebar-closed') && $('#red-ui-sidebar').is(':visible')) RED.actions.invoke('core:toggle-sidebar')
  if ($('#red-ui-palette').is(':visible')) RED.actions.invoke('core:toggle-palette')
  RED.actions.invoke('core:zoom-out')
})()`)
await b.sleep(500)
await b.shot(out, false)
await b.close()
