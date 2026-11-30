# Low-code version (Node-RED 5.0.9 + FlowFuse Dashboard 2.0 1.36.0)

```bash
npm ci --ignore-scripts
npm start   # editor http://127.0.0.1:1880/ · dashboard http://127.0.0.1:1880/dashboard/gear
```

- `flows.json`: the whole app, 38 nodes, no function nodes. Rules are JSONata expressions in change and switch nodes.
- The catalog is the flow environment variable `CATALOG`; stock and the reservation counter are in flow context `state` (memory only, lost on restart).
- Local API used by the tests: `POST /api/reserve` `{item, quantity}`, `POST /api/reset`, `GET /api/stock`.
- The editor has no login (`adminAuth` not set). Keep `uiHost: 127.0.0.1`.
- The flow was written as JSON with AI help, then loaded, deployed and inspected in the editor.
