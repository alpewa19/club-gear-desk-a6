# Code-based version

Layers: `src/catalog.js` (frozen fictional data), `src/validation.js` (input validation), `src/inventory.js` (pure core logic: `reserve(state, request)` returns a new state and a decision), `src/messages.js` and `src/ui.js` (user-facing output, `textContent` only).

```bash
npm test    # node --test: 20 shared cases + 8 unit tests
npm start   # python3 static server on http://127.0.0.1:8016/ (opening index.html via file:// does not work)
```

Stock lives in the browser tab and resets on reload. That is a known limitation (report, section 10.2).
