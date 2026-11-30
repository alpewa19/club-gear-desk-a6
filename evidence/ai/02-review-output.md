# Read-only reviewer output (verbatim)

Unedited text returned by the Claude Code Explore subagent (tools: Read, Grep, Glob, Bash; no Edit or Write). My verification of each finding is in the report, section 6.

---

# Code review: Club Gear Desk, code-based implementation

**Scope:** I read every listed file in full, plus `tools/browser.mjs`, the evidence logs and the rule nodes in `low-code/flows.json`. I changed no files. To check some edge cases I ran `reserve()` and Node-RED's bundled JSONata with `node -e`, which writes nothing. Paths below are relative to `/Users/ruslanalpenov/kbtu/kbtu/output/assignment06_gear_desk/`.

**Overall:** the core logic is small, pure and passes all 14 contract cases at both the logic level (20/20 node tests) and the UI level (14/14). The real problems are edge cases the contract does not cover, and tests that prove less than they appear to.

## Findings

### F1. Correctness / parity, medium. Whitespace trimming differs from the low-code version
- **Where:** `code-based/src/validation.js:6` (`raw.trim()`) and `:12`; compare the "Load state + parse input" node in `low-code/flows.json` (`$trim(req.item)`).
- **What (SAW, confirmed by running it):** JS `String.prototype.trim` also removes Unicode whitespace such as NBSP (U+00A0) and U+3000. JSONata `$trim` (`low-code/node_modules/@node-red/util/lib/jsonata.js:1632`) only handles `[ \t\n\r]`. I ran both:
  - `reserve(createState(), {item:'\u00a0CAM-01\u3000', quantity:'1'})` returns `RESERVED R-001` in code-based.
  - `$uppercase($trim('\u00a0CAM-01'))` returns `" CAM-01"` in JSONata, so low-code would give `INVALID_ITEM`.
  - Quantity `' 1\u00a0'` behaves the same way.
- **Why it matters:** the contract says both versions follow it "exactly" and must produce identical messages. Pasted text with an NBSP now gets opposite results. The contract only says "spaces", which is ambiguous, so neither side is clearly right. They do disagree, though.
- **Verify:** add shared cases `["\u00a0CAM-01","1"]` and `["CAM-01","\u00a01"]` to `test-cases.json` and run both `npm test` and `tools/api-test-lowcode.mjs`.

### F2. Correctness, low. Non-ASCII letters can become valid item codes
- **Where:** `code-based/src/validation.js:6` (`toUpperCase()`).
- **What (SAW, confirmed by running it):** `'trı-02'` (Turkish dotless ı, U+0131) upper-cases to `TRI-02`, and the reservation succeeds (`RESERVED R-001`). The long s `ſ` maps to `S` the same way. Low-code `$uppercase` does the same, so the two versions agree. Still, an item code that looks different on screen gets reserved. This might be acceptable under "letters are upper-cased"; you decide whether the contract intended it.
- **Verify:** `node --input-type=module -e "import {createState,reserve} from './src/inventory.js'; console.log(reserve(createState(),{item:'trı-02',quantity:'1'}).decision)"` from `code-based/`. If ASCII-only is intended, check `/^[A-Z0-9-]+$/` after normalising and add a test.

### F3. Correctness against the contract, low. Quantities with 4+ digits are rejected even when the value is 1–5
- **Where:** `code-based/src/validation.js:14` (`/^[0-9]{1,3}$/`).
- **What (SAW, confirmed):** the contract (`requirements.md:33`) says "only digits and a whole number from 1 to 5". `'0005'` meets that, but returns `INVALID_QUANTITY`; `'005'` is accepted. The `{1,3}` limit is an extra, undocumented rule. Its likely purpose is to stop huge numbers from going through `Number()`. Low-code copies the same regex, so the two versions match each other but not the contract.
- **Verify:** `parseQuantity('0005')` returns `null`. Either change the contract wording or use `/^[0-9]+$/` plus a length cap, and add `'0005'` and `'005'` to `units.test.js`.

### F4. Testing, medium. Nothing tests the "checked in this order, first match wins" rule
- **Where:** `contract/test-cases.json` (every case fails at most one rule); `code-based/src/inventory.js:21-27`.
- **What (SAW for the test gap; the code itself is correct today):** no case breaks two rules at once. For example:
  - Unknown item plus bad quantity should give `INVALID_ITEM`.
  - Maintenance item plus bad quantity should give `INVALID_QUANTITY`.
  - Maintenance item plus a quantity above its stock should give `ITEM_UNAVAILABLE`.

  I checked by hand that `('XYZ','0')` gives `INVALID_ITEM` and `('PRJ-04','9')` gives `INVALID_QUANTITY`. Swapping lines 23–25 in `inventory.js`, or swapping the low-code switch outputs, would still pass every test.
- **Verify:** add shared cases `[["XYZ-99","0"]]`, `[["PRJ-04","0"]]` and `[["PRJ-04","2"]]` to `test-cases.json`. Then do a mutation check: swap the maintenance and quantity checks and confirm the suite now fails.

### F5. Testing / security, medium. The XSS checks (S1/AC5) cannot fail
- **Where:** `tools/ui-test-code.mjs:28` (`last.imgs === 0`), `:35` (dialogs collected but not part of `pass`); `code-based/src/ui.js:23-30`.
- **What:**
  - **SAW:** the UI never shows the user's input. The output is only fixed message text, the reason code and the ID. So S1 never puts the payload into the DOM, whatever escaping is used, and `imgs === 0` would hold even if `showDecision` used `innerHTML`.
  - **SAW:** `dialogs` is reported but never fails a case.
  - **INFERRING:** `browser.mjs` never answers `Page.javascriptDialogOpening` with `Page.handleJavaScriptDialog`. A real `alert()` would most likely block the page, so `b.eval` would hang rather than produce a FAIL.
- **Why it matters:** the claim "HTML input is shown as plain text" is not shown by this test. It only shows that the input is not shown at all.
- **Verify:** temporarily change `ui.js:26` to `$('message').innerHTML = decision.message + ' (' + $('item').value + ')'` and run the UI test. I expect S1 to still pass (since `img-src 'self'` blocks `x`), or the run to hang. Then fix the test: make `dialogs.length === 0` part of `pass`, auto-dismiss dialogs, and use a payload that would show up if rendered (e.g. `<b id=pwn>`, then assert `!document.getElementById('pwn')`).

### F6. Testing, medium. The UI test skips parts of the contract and does not use the UI like a user
- **Where:** `tools/ui-test-code.mjs:10-20, 25, 28-31`.
- **What (SAW):**
  1. `verdict` is read but never asserted, so a wrong "Reserved"/"Rejected" label passes. `reserved` is not visible in the UI at all.
  2. Values are set through `el.value` and the button is clicked with `.click()`. Typing, pressing Enter and focus are never exercised.
  3. It waits a fixed `sleep(60)` after each step instead of `waitFor`, which could be flaky on a slow machine (inferred).
  4. For S1–S4, stock and message are not checked (`e.stock` and `e.message` are absent), even though AC4 says "stock does not change".
  5. Stock is compared with `JSON.stringify`, which depends on key order.
  6. The mobile check only tests horizontal overflow.
- **Verify:** change `showDecision` to always write 'Reserved'; the UI test will still report 14/14.

### F7. Testing, low. The AC6 reset test does not test reset, and the "red" step is not a real red
- **Where:** `code-based/tests/contract.test.js:46-52`; `evidence/logs/01-code-red.log`.
- **What (SAW):**
  - The AC6 test calls `createState()` twice. That only proves a new object is new; the Reset button handler (`ui.js:41-45`) is never unit-tested. It is covered only indirectly because the UI tool clicks Reset before each case and T2+ expect `R-001`.
  - The security unit tests (`:38-44`) check neither stock nor message.
  - The "red" log fails with `ERR_MODULE_NOT_FOUND`, not with failing assertions, so it does not show the tests can detect wrong behaviour.
- **Verify:** add a UI test that reserves TRI-02 ×2, clicks Reset, then asserts TRI-02 stock is 2, `#result` is hidden, and the next ID is `R-001`. Also run a deliberate mutation (e.g. `nextId: state.nextId + 2`) to show the tests catch it.

### F8. Failure handling, medium. No error path in the UI, and nothing shown if the script fails to load
- **Where:** `code-based/src/ui.js:33-39`; `code-based/src/messages.js:13`; `code-based/index.html:49`.
- **What:**
  - **SAW:** the submit handler has no `try/catch`. If `reserve`/`messageFor` throws (e.g. the default branch in `messages.js:13` after someone adds a reason code), the previous decision stays on screen, which is a misleading stale result.
  - **INFERRING:** if `src/ui.js` does not load, there is no `<noscript>` or fallback message. That happens when the page is opened via `file://` (module scripts are blocked there) or served with a wrong JS MIME type. With `novalidate` and CSP `form-action 'none'`, pressing Reserve then does nothing, silently.
- **Verify:**
  - Open `code-based/index.html` directly with `file://` and check the console for the module/CORS error.
  - In the console, override `messageFor` (or stub `reserve` to throw), submit, and see the old result still shown.
  - Fix: wrap the handler, show a generic error, and hide the stale result.

### F9. Security / hosting, low. The CSP is only a meta tag, and the dev server is the only hosting story
- **Where:** `code-based/index.html:6`; `code-based/package.json:9`.
- **What:**
  - **SAW:** the CSP is set by `<meta>`, so `frame-ancestors` cannot be set and clickjacking is not prevented. There are no `X-Content-Type-Options` or `Referrer-Policy` headers, since `python3 -m http.server` sends none.
  - **SAW:** that server also serves `tests/` and `package.json`, with directory listing turned on. Binding to `127.0.0.1` is good. The CSP itself is tight (no `unsafe-inline`, `object-src 'none'`, `base-uri 'none'`).
  - **INFERRING:** none of this matters on localhost. It would matter once the page is hosted, and nothing documents how it should be deployed.
- **Verify:** `curl -sI http://127.0.0.1:8016/` shows no security headers. `curl -s http://127.0.0.1:8016/tests/` returns a listing. Framing the page from another origin works.

### F10. Maintainability, low. The same rules are written in several places
- **Where:** `code-based/src/messages.js:12` (hardcodes "1 to 5" while `catalog.js:8` defines `MAX_PER_REQUEST`); `validation.js:14` (magic `{1,3}`); `tools/ui-test-code.mjs:6` and `tests/contract.test.js:8` (both re-implement the `LONG_5000` sentinel, which `requirements.md` never defines); `contract.test.js:7` (reaches `../../contract`, tying the package to the repository layout).
- **What (SAW):** changing `MAX_PER_REQUEST` to 3 would silently leave the message saying "1 to 5". All messages are written twice, once in JS and once in the JSONata "Build decision + message" node, and only the shared exact-string tests keep them in sync.
- **Verify:** set `MAX_PER_REQUEST = 3`, run `npm test`, and see that no unit test flags the stale message. T6 still passes because 6 > 3.

### F11. Accessibility / UX, low. Results may not be announced, and Reset leaves the old input in the form
- **Where:** `code-based/index.html:42`; `code-based/src/ui.js:26, 30, 41-45`.
- **What:**
  - **INFERRING:** the `role="status"` region is un-hidden in the same update that fills its text, and some screen readers miss the first announcement. A repeated identical message (T9's second step, or the same rejection twice) may not be re-announced.
  - **SAW:** Reset does not clear `#item`/`#quantity`, so pressing Enter after a reset repeats the last request.
- **Verify:** test with VoiceOver: submit `MIC-03/1` twice and listen for the second announcement.

## Assumptions that look unsupported

1. **"Stock that goes down" fixes the double-booking problem.** The stated problem (`requirements.md:9`) is two people being promised the last tripod. State lives only in one browser tab (`ui.js:6`, `index.html:15`), so two members on two devices still both get `R-001` for the last tripod. The contract puts persistence out of scope, but the feature does not solve the stated problem, and nothing says so.
2. **The UI never displaying input counts as passing the XSS acceptance criterion.** AC5 and S1 are reported as passing, but no output path for input exists to be tested (F5).
3. **"Spaces" means JS `trim()` whitespace**, and "letters are upper-cased" means full Unicode case mapping (F1, F2). This is not stated anywhere, and the low-code version reads it differently.
4. **A 3-digit cap on quantity matches the contract.** It does not (F3).
5. **14/14 UI passes and 20/20 unit passes are independent evidence.** Both read the same `test-cases.json`. Neither covers combined rule failures (F4) or checks the verdict label (F6), so they share blind spots.
6. **`python3 -m http.server` is a valid way to run it.** It is fine for a local demo, but nothing describes a real hosting setup or the security headers it would need (F9).
7. **`LONG_5000` is a defined part of the contract.** Only the two test harnesses define it.

## Verdict

The code-based version is clean and correct on every case the contract lists. The logic is pure, layered and immutable, catalog lookup uses `find` (so `__proto__` is safe), all rendering uses `textContent`, and the CSP is strict. The weaknesses are not in the happy path. They are in:
- **Behaviour the contract leaves unclear and that differs between versions:** NBSP trimming (F1), Unicode upper-casing (F2) and the `{1,3}` digit cap (F3).
- **Tests that look stronger than they are:** rule ordering is untested (F4), the XSS check cannot fail (F5), and the verdict label is never asserted (F6).
- **A missing failure path in the UI** (F8).

None is a high-severity defect for a localhost demo. F1, F4 and F5 are the ones most worth fixing before calling the two versions equivalent and "secure by test". F5's claim that the test could hang is inferred and should be confirmed with the mutation I suggested.
