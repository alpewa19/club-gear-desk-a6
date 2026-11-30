# Software Engineering · Assignment #06

- **Student:** Ruslan Alpenov
- **Group:** Tuesday 16:00–19:00
- **Assignment:** #06, code-based vs low-code with agentic review and security assessment
- **Chosen application:** Club Gear Desk, equipment reservation for a fictional student media club (Smart Campus was not used)
- **AI assistant:** Claude (Claude Code, model Claude Opus 5.5). The AI-use record is in Appendix A.
- **Repository (supplementary):** https://github.com/alpewa19/club-gear-desk-a6. It holds the source of both versions, the `flows.json` export, the contract, logs and screenshots. A live demo of the code-based version is at https://alpewa19.github.io/club-gear-desk-a6/code-based/ (the same 20 UI cases pass there: `48-live-demo-ui.log`). Everything required for grading is in this PDF; the repository and the demo are only extra sources.

## 1. Summary

I built one feature, *Reserve equipment*, twice against the same written contract: once as plain HTML/JavaScript modules and once in Node-RED with FlowFuse Dashboard 2.0. Both versions pass all 20 shared cases (10 planned cases, 4 security cases and 6 regression cases added after the review) in the browser. The low-code version also passes them through its HTTP API. A read-only AI agent reviewed the code-based version and proposed 11 findings. I checked each one with a command or a mutation. 8 were confirmed, 2 were partly confirmed, and 1 is still unverified. Two of the agent's predictions turned out to be wrong. I fixed six issues in the code-based version and two defects that the security tests found in the low-code version. The worst of those was a race that let 20 concurrent requests reserve the only microphone 4 times.

**Recommendation:** code-based. **Release decision:** code-based *Ready with conditions* (classroom demo on one device); low-code *Not ready* beyond a single-user local demo (section 10.4).

### Where each requirement is covered

| Requirement from the brief | Section |
|---|---|
| Full name, group, assignment number, chosen application, AI assistant | Header |
| Task 1: user, problem, feature and scope (150–250 words); 4–6 acceptance criteria; inputs, outputs, example data; baseline, tools and environment | 2.1–2.4 |
| Feature contract and architecture/workflow overview | 2, 3 |
| Task 2: code-based implementation, separated layers, run instructions, AI prompts and my decisions | 3, 4, Appendix A |
| Task 3: low-code implementation, platform restrictions and workarounds, labelled incomplete or mocked parts | 5 |
| Screenshots or demo evidence of both implementations | 3, 4, 5, Appendix B |
| Task 4: at least eight identical test cases with expected, code-based observed, low-code observed and Pass/Fail | 6 |
| Task 5: agentic review log, at least five findings classified and verified, at least two fixes | 7, Appendices C–D |
| Task 6: threat model, SAST/DAST/SCA, input/output and secrets, agent permissions and prompt injection, security checklist | 8 |
| Task 7: time per phase and measured comparison matrix with a recommendation | 9 |
| Task 8: defects and fixes, limitations, residual risks, release decision, 150–200 word reflection, next improvement | 10 |
| AI-use record: tool and date, prompt summary, output used, problems found, changes made, verification sources | Appendix A |
| Source and export files | Attached `flows.json`; the key source code is shown in sections 4 and 7.3, and the full source of both versions is in the repository |

## 2. Task 1: baseline and requirements

### 2.1 User, problem, feature and scope (210 words)

**User.** A member of a fictional student media club who needs to borrow a camera, tripod or microphone for a class project.

**Problem.** Today the club keeps its gear list in a chat. Members ask "is the camera free?", wait for a reply, and two people sometimes get promised the last tripod. Nobody can see how many items are left, and mistakes in item codes or quantities are only found later by hand.

**Feature.** One screen where a member types an item code and a quantity and presses *Reserve*. The app checks the request against the club catalog and either confirms it with a reservation number and the remaining stock, or rejects it with one clear reason. A confirmed reservation lowers the stock, so a repeated request for the last unit is rejected. A *Reset demo stock* action restores the starting catalog for testing.

**In scope.** Four fictional catalog items, quantity limits, maintenance status, stock that goes down after each reservation, sequential reservation numbers, and error messages for every rejected input.

**Out of scope.** Accounts and login, member names, returning items, dates and time slots, payment, email notifications, real databases and persistence after a restart or page reload. No real student records are used. The feature has no LLM component.

### 2.2 Inputs, outputs, example data and rules

| Code | Name | Starting stock | Status |
|---|---|---|---|
| CAM-01 | Camera kit | 4 | available |
| TRI-02 | Tripod | 2 | available |
| MIC-03 | Wireless microphone | 1 | available |
| PRJ-04 | Mini projector | 1 | maintenance |

**Inputs.** `item`: text. Leading and trailing whitespace is removed (space, tab, CR, LF only), letters are upper-cased, and the result must equal one of the four codes. `quantity`: text or number, 1 to 3 digits after the same trimming, whole number from 1 to 5.

**Outputs.** `reserved` (true/false), `reasonCode`, `message`, `reservationId` (`R-001`, `R-002`, ... or null), `stock` (units left per item).

| Order | Reason code | When | Message |
|---|---|---|---|
| 1 | `INVALID_ITEM` | code not in catalog | Unknown item code. Use one of: CAM-01, TRI-02, MIC-03, PRJ-04. |
| 2 | `INVALID_QUANTITY` | quantity breaks the rule | Quantity must be a whole number from 1 to 5. |
| 3 | `ITEM_UNAVAILABLE` | item in maintenance | `<Name>` is under maintenance and cannot be reserved. |
| 4 | `INSUFFICIENT_STOCK` | quantity > units left | Not enough stock: `<left>` x `<Name>` available, `<qty>` requested. |
| 5 | `RESERVED` | otherwise, stock goes down | Reserved `<qty>` x `<Name>`. Reservation `<id>`. `<left>` left. |

A rejected request never changes the stock or the reservation counter.

### 2.3 Acceptance criteria

| ID | Observable criterion | Covered by |
|---|---|---|
| AC1 | Normal: reserving 1 x TRI-02 from the starting catalog shows `RESERVED`, `R-001`, TRI-02 stock 1 | T1, T2 |
| AC2 | Boundary: reserving exactly the units left succeeds and leaves 0; one more is `INSUFFICIENT_STOCK` and stock is unchanged | T3, T4 |
| AC3 | Repeated operation: a second request for the only MIC-03 is `INSUFFICIENT_STOCK`, and the next success gets `R-002` | T9 |
| AC4 | Invalid input: unknown codes give `INVALID_ITEM`; 0, 6, `2.5`, `1e1` give `INVALID_QUANTITY`; the message is shown and stock does not change | T5, T6, T7, T10 |
| AC5 | Failure handling: an item in maintenance gives `ITEM_UNAVAILABLE`; HTML in input is never executed | T8, S1 |
| AC6 | Reset restores the catalog and the next reservation is `R-001` again | every case starts with Reset |

### 2.4 Baseline, tools and environment

The starting version is the git tag `baseline` (commit `6b5e0d3`): the brief, the contract (`contract/requirements.md`) and the ten planned test cases (`contract/test-cases.json`), written before either implementation. A check in `evidence/logs/38-contract-unchanged-check.log` confirms that T1–T10, S1–S4 and the catalog are byte-for-byte the same at the end.

| Item | Version |
|---|---|
| OS | macOS 26.5 |
| Runtime | Node.js 26.13.0, npm 11.20.0, Python 3.14.6 (static server only) |
| Browser for UI tests | Google Chrome 158, headless, driven over the DevTools protocol (`tools/browser.mjs`, no npm packages) |
| Low-code platform | Node-RED 5.0.9 + @flowfuse/node-red-dashboard 1.36.0, self-hosted, free |
| AI | Claude Code with Claude Opus 5.5; review by a separate read-only Explore subagent |
| Version control | git; tags `baseline`, `code-v1`, `lowcode-v1`, `code-v2`, `final` |

## 3. Architecture and workflow overview

**Workflow.** Contract and test cases first (`baseline`) → code-based version, tests red then green (`code-v1`) → low-code version (`lowcode-v1`) → same cases on both → AI review of the code-based version → verification of every finding → fixes with new tests → security checks on both (SAST, DAST, SCA) → final regression on both. Each step is a commit; every command output is in `evidence/logs/`.

**Code-based (`code-based/`).** Four layers with one job each:

| Layer | File | Job |
|---|---|---|
| Data | `src/catalog.js` | Frozen fictional catalog and the per-request limit |
| Input validation | `src/validation.js` | `normaliseItem`, `parseQuantity`: raw text to clean value or `null` |
| Core logic | `src/inventory.js` | Pure `reserve(state, request)` returns a new state and a decision; never mutates |
| Output | `src/messages.js`, `src/ui.js` | Message text per reason code; rendering with `textContent` only |

State lives in the browser tab. `index.html` has a strict CSP (`script-src 'self'`, no inline scripts or styles).

**Low-code (`low-code/flows.json`).** 38 nodes, no function nodes. The dashboard form and the local HTTP API both call one shared "Reserve" sub-flow through *link call* nodes:

1. *Load state + parse input* (change node): reads `flow.state`, or builds it from the read-only environment variable `CATALOG` on first use, then normalises the item and quantity with JSONata.
2. *Rules in order* (switch node): one output per reason code, first match wins.
3. *Re-check + commit (atomic)* (change node): for a candidate reservation, it repeats the stock check and writes `flow.state` in one node (fix L1, section 8.4).
4. *Build decision + message* (change node): the same output object and messages as the code-based version.

![Node-RED flow in the visual editor](../evidence/screenshots/lowcode/editor-flow.png)

## 4. Task 2: code-based implementation

The core rule is a short pure function. Validation and text are imported, not mixed in:

```js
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
    decision: { reserved: true, reasonCode: 'RESERVED', reservationId: id /* + message, stock */ },
  }
}
```

**Build and run.** No dependencies and no build step.

```bash
cd code-based
npm test     # 28 tests: 20 shared cases + 8 unit tests
npm start    # http://127.0.0.1:8016/
node ../tools/ui-test-code.mjs http://127.0.0.1:8016/ /tmp/shots /tmp/code-ui.json   # 20 cases in headless Chrome
```

**Demo evidence.** Screenshots of every case are in Appendix B; the mobile view (375 px) has no horizontal scroll.

![Code-based version after T9 (repeated operation)](../evidence/screenshots/code/code-T9.png)

**AI prompts, edits and my decisions.** The prompts are summarised in Appendix A. Decisions I made myself:

- I chose a pure `reserve(state, request)` that returns a new state instead of a class with mutable stock. Repeated operations can then be tested by chaining calls, and the AC "rejection does not change state" is a one-line assertion.
- I kept item lookup as `CATALOG.find(...)` and not an object map, so codes like `__proto__` cannot hit object prototype keys (S2).
- I rejected the first test runner, which did not check the *Reserved/Rejected* label. A mutation proved the gap (F6, section 7).
- After the review I chose to trim only ASCII whitespace (F1). The friendlier fix, trimming Unicode spaces, would have needed custom JSONata in the low-code version. Keeping both versions identical was worth more than accepting a pasted no-break space.

## 5. Task 3: low-code implementation

**Platform.** Node-RED 5.0.9 with FlowFuse Dashboard 2.0 1.36.0, installed from npm with pinned versions (`npm ci --ignore-scripts`, 3.2 s). It runs locally on `127.0.0.1:1880`. No subscription was bought. Dashboard page: `http://127.0.0.1:1880/dashboard/gear`.

**Inputs, rules, outputs and sample data.**

- The form has two text fields, so invalid input can be typed, as in the code-based version.
- The catalog is the flow environment variable `CATALOG` (JSON) and the limit is `MAX_PER_REQUEST`.
- Changing stock and the counter are stored in flow context `state`.
- Rules are 21 short JSONata expressions in 14 change nodes and one switch node. The expressions are needed for parsing the quantity, looking up items, padding `R-001` and building messages.

![Low-code version after T9](../evidence/screenshots/lowcode/lowcode-T9.png)

**Platform restrictions and workarounds.**

| Restriction | Workaround or consequence |
|---|---|
| Public hosting of Node-RED needs a server or a paid FlowFuse plan | Runs locally only; no live demo of the low-code version |
| Messages between nodes are delivered asynchronously, so a check in one node and a write in a later node can interleave with other requests | Stock re-check and write moved into one change node (L1) |
| With per-client results switched on, the stock table was also sent only to the client that made the change | Delete `msg._client` before the stock table so it is broadcast (L2) |
| No unit-test runner for flows | Behaviour can only be tested against a running server (API test + UI test) |
| JSONata `$trim` treats whitespace differently from JavaScript `trim()` | Contract clarified; code-based version aligned (F1) |
| The editor and admin API have no login by default | Bound to `127.0.0.1`; `adminAuth` not configured (residual risk R1) |

**Incomplete, mocked or simulated parts (labelled).**

- The flow was written by the AI as JSON, then loaded, deployed and inspected in the Node-RED editor. It was not assembled by drag and drop.
- The catalog is fictional sample data. *Reset demo stock* and `POST /api/reset` are test aids, not a real feature.
- Stock is kept only in memory and is lost when Node-RED restarts.
- Nothing is simulated in the test results: every PASS below is an observed response from a running implementation.

## 6. Task 4: common test suite

T1–T10 and S1–S4 were fixed in `baseline` before either version existed. R1–R6 were added after the review (findings F1, F3, F4) and run on both versions. Every case starts with *Reset*; multi-step cases check every step. Code-based results come from the browser UI; low-code results come from the dashboard UI and, separately, from the HTTP API. The API column matches the UI column in all 20 cases (`42-final-lowcode-api.log`). All three runs produced byte-identical messages (`46-final-message-parity.log`).

{{TEST_TABLE}}

**Totals (final run).**

| Run | Result | Log |
|---|---|---|
| Code-based unit + contract tests | 28/28 | `40-final-code-unit.log` |
| Code-based UI, headless Chrome | 20/20, 0 dialogs, no mobile overflow | `41-final-code-ui.log` |
| Low-code HTTP API | 20/20 | `42-final-lowcode-api.log` |
| Low-code dashboard UI, headless Chrome | 20/20, 0 dialogs, no mobile overflow | `43-final-lowcode-ui.log` |
| First runs before any fix (T1–T10, S1–S4) | code 14/14, low-code API 14/14, low-code UI 14/14 | `03-…`, `12-…`, `13-…` |

The shared cases passed on the first run of both versions. They still missed four real problems: the concurrency race (L1), the stale stock table on other clients (L2), whitespace parity (F1) and untested rule order (F4). Those were found by the review and the security probes, not by the planned suite.

## 7. Task 5: agentic code review

### 7.1 Setup

The review was run by a separate Claude Code *Explore* subagent. Its tools are Read, Grep, Glob and Bash; it has no Edit or Write tools. I instructed it not to change anything (prompt in Appendix C). It ran a few `node -e` checks, which it reported. A `git diff` after the review showed no changes in `code-based/` apart from mine. The raw answer is in Appendix D. I verified each finding myself: mutations were run on a scratch copy, never on the real code (`30-verify-findings.log`, `34-verify-fixes-mutations.log`).

### 7.2 Findings and classification

| ID | Area | Finding (short) | My verification | Status |
|---|---|---|---|---|
| F1 | Correctness | JS `trim()` removes a no-break space, JSONata `$trim` does not, so the two versions disagree | Same input to both: code-based `RESERVED`, low-code `INVALID_ITEM` (`22-dast-inputs-both.log`, P8, P10) | **Confirmed → fixed** |
| F2 | Correctness | Unicode upper-casing: `trı-02` (dotless ı) becomes `TRI-02` | `trı-02` → `RESERVED` in code-based; low-code agrees | Confirmed, accepted (both versions agree, low risk) |
| F3 | Contract | Regex allows 1–3 digits, contract said "only digits" | `005` → 5, `0005` → null | **Confirmed → contract clarified**, case R6 |
| F4 | Testing | No case breaks two rules, so rule order is untested | Mutation: maintenance check moved above quantity check → suite still 20/20 | **Confirmed → fixed** (R3–R5) |
| F5 | Testing / security | XSS check cannot fail: the UI never echoes input, dialogs do not fail a case; predicted that an `innerHTML` mutation would still pass S1 or hang | Input is indeed never echoed (seen). The reviewer's mutation made S1 **fail** (an `<img>` appeared, 3/14 passed) and caused no hang, because the CSP blocked the inline `onerror` | Partly confirmed; the prediction is **unsupported**. Dialogs now fail the run |
| F6 | Testing | UI test never checks the Reserved/Rejected label | Mutation: label always "Reserved" → still 14/14 | **Confirmed → fixed** |
| F7 | Testing | AC6 unit test only builds two fresh states; the "red" log failed with a missing module, not assertions | Seen in the code and log | Confirmed; covered by the UI reset step and by real red runs (mutations) |
| F8 | Failure handling | No error path: a thrown error leaves the old result on screen; opening via `file://` shows a dead page | Thrown error: old "Reserved ... R-001" stayed visible; `file://`: no rows, no message | **Confirmed → fixed** |
| F9 | Security / hosting | CSP only in a meta tag; dev server sends no security headers and lists `tests/` | `curl -I`: no headers; `/tests/` returns a listing (`28-dast-code-static.log`) | Confirmed; residual (release condition) |
| F10 | Maintainability | Message hard-codes "1 to 5" while the limit is a constant; "would change silently" | Mutation `MAX=3`: message still says "1 to 5". The suite did **not** stay green (T3, T4 failed), so "silently" is unsupported | Partly confirmed → fixed |
| F11 | UX / accessibility | Reset leaves old input; repeated identical results may not be re-announced by screen readers | Reset keeps `TRI-02 / 2` (seen). Screen-reader behaviour not tested | Reset part confirmed (not fixed); announcement **plausible/unverified** |
| A1 | Assumption | Per-tab stock does not stop two devices from taking the last unit, which is the stated problem | Two browser profiles both got `RESERVED R-001` for the single MIC-03 | Confirmed; main limitation of the code-based version |

### 7.3 Fixes (code-based)

Each fix started with a failing test (`31-code-fixes-red.log`: 4 failures; `32-code-fixes-green.log`: 28/28). The diff is in `35-code-fixes.diff`.

1. **F1 parity.** `validation.js` trims only `[ \t\r\n]`. Unit test plus shared cases R1 and R2.
2. **F4 rule order.** Shared cases R3–R5. Re-running the same mutation now fails R4.
3. **F6/F5 test strength.** UI runners assert the verdict label. Any JavaScript dialog fails the run, and the driver dismisses dialogs so a run cannot hang. The verdict mutation now gives 5/20.
4. **F8 failure handling.** `try/catch` around the submit handler shows *Error · Nothing was reserved* instead of the old result. A visible warning explains that the page must be served; JavaScript hides it on load. After the fix the thrown error shows `UNEXPECTED_ERROR` and stock stays unchanged; under `file://` the warning is visible.
5. **F10.** The message is built from `MAX_PER_REQUEST`. With `MAX=3` it now says "from 1 to 3".
6. **F3.** The contract wording now states the 1–3 digit rule; R6 checks `0005`.

## 8. Task 6: security assessment

### 8.1 Threat model

| Element | Description |
|---|---|
| Assets | Stock counts and reservation numbers (integrity); availability of the app; the Node-RED process, which can run code on the host; the public repository (must hold no secrets or personal data) |
| Trust boundaries | Browser ↔ static file server (code-based); browser or any HTTP client ↔ Node-RED endpoints and dashboard websocket; Node-RED editor/admin API ↔ host OS; developer machine ↔ AI agent running shell commands; local repo ↔ public GitHub |
| Attack surfaces | Two form fields; `POST /api/reserve`, `POST /api/reset`, `GET /api/stock`; dashboard socket; editor `/flows` and `/settings`; 538 npm packages in the low-code install; directory listing of the static server |
| Likely misuse | Concurrent requests to take the last unit twice; anyone resetting or draining stock (no accounts); HTML/script in the item field; a local process deploying an `exec` node through the unauthenticated editor; large bodies against the JSON parser |

### 8.2 SAST, DAST and SCA

- **SAST** (static analysis) reads the source without running it.
- **DAST** (dynamic analysis) sends safe requests to a running instance.
- **SCA** (software composition analysis) checks third-party dependencies for known vulnerabilities.

All runtime checks were made only against my own instances on `127.0.0.1`.

| Type | What I ran | Result |
|---|---|---|
| SAST | `grep` for HTML sinks (`innerHTML`, `document.write`, `eval`, inline handlers) in code-based; for `v-html` and triple braces in flow templates; node types in `flows.json`; secrets and personal-data patterns in all tracked files (`27-sast.log`) | No HTML sinks; output only via `textContent` (7 places) and Vue `{{ }}`; 0 function/exec nodes; no secrets (3 false positives: an npm package name); no emails or student IDs |
| DAST | Concurrency probe, 20/50/200 parallel requests for the single MIC-03 (`20-…`, `25-…`, `44-…`) | **Before fix: 4 reservations, all numbered R-001.** After fix L1: exactly 1 at 20, 50 and 200 |
| DAST | Two browser clients (`29-…`, `37-…`) | Private result card not leaked to client B. **Stock table on client B stayed at 4 after A reserved 2 (L2).** After the fix B shows 2 |
| DAST | Malformed JSON, type confusion, whitespace variants, form-encoded body, headers, bind address (`21-…`, `22-…`, `45-…`) | `400 Bad Request` without stack trace; arrays/booleans rejected; 2 whitespace inputs differed (F1), 0 after the fix; listens on 127.0.0.1 only; `/flows` and `/settings` return 200 without login; dashboard sends no CSP/X-Frame headers |
| DAST | Static server (`28-…`) | No security headers; `/tests/` directory listing; path traversal returns 404 |
| SCA | `npm audit` on the low-code install (`23-…`) | 43 advisories (6 high, 37 moderate), incl. body-parser and multer; all fixed in node-red **5.0.10**, released on 17 November 2026; I kept 5.0.9 because I install only versions at least 14 days old. Code-based: 0 dependencies |

### 8.3 Input/output, XSS, permissions, public sharing, secrets

- **Input/output and XSS.** Both versions validate input against an allow-list (exact catalog codes, 1–3 digits) before any rule runs. Neither echoes user input; output uses `textContent` or Vue text interpolation. S1 (`<img src=x onerror=alert(1)>`) creates no element and no dialog in either version, and the strengthened runner would now fail on a dialog.
- **Permissions.** The app has no roles or accounts, so anyone who can reach it can reserve or reset. That is acceptable only for a demo. The Node-RED editor has full control of the host process and no login.
- **Public sharing.** The repository is public. It contains no secrets, no personal data and no student ID (checked with `grep`). The emailed PDF is the only copy with the ID.
- **Secrets.** None exist: no API keys, no credentials (`credentialSecret: false`, no credentialed nodes).

### 8.4 Low-code defects found by the security checks

| ID | Defect | Fix | Evidence |
|---|---|---|---|
| L1 | Concurrent requests oversold the last unit: 4 reservations for 1 microphone, all numbered `R-001` | Final stock check and write moved into one change node; Node-RED finishes one node's rules before delivering the next message | `20-dast-race-before.log` → `25-…`, `44-final-race.log`; diff `24-…` |
| L2 | Stock table updated only on the browser that reserved; other members saw stale stock | Delete `msg._client` before the stock table so it is broadcast | `29-…` → `37-…`; diff `36-…` |

### 8.5 Agent tool permissions and prompt-injection exposure

- **The main Claude Code session** ran with permission prompts turned off. It could run any shell command on my machine without asking. This was the largest agent-side risk. I limited it by working only in the project folder, committing after each step so every change can be seen and reverted, and running runtime probes only against `127.0.0.1`. No secrets exist on the project path.
- **The review agent** had no write tools but did have Bash. "Read-only" was enforced by its tool set together with the instruction, not by a sandbox. It did run commands (`node -e`), which it reported. I checked with `git diff` that nothing in `code-based/` changed.
- **Prompt injection.** The agents read repository files, including test data with HTML payloads and the free-text `info` fields in `flows.json`. Any of these could hide instructions. I did not see any. The control I relied on is that no finding was accepted without my own check: one of the agent's predictions (F5) turned out to be wrong.
- **The product** has no LLM feature, so it has no prompt-injection surface of its own.

### 8.6 Security checklist

| Check | Code-based | Low-code |
|---|---|---|
| Input validated by allow-list before rules | ✔ | ✔ |
| Output rendered as text, no HTML sinks | ✔ | ✔ |
| XSS payload S1 inert | ✔ | ✔ |
| CSP | ✔ meta tag (no `frame-ancestors`) | ✘ none on dashboard |
| Security headers from server | ✘ dev server | Partial (only error responses) |
| Concurrency safe | ✔ single-threaded, per tab | ✔ after L1 |
| Results private per user | ✔ (per tab) | ✔ |
| Admin/editor protected | n/a | ✘ no `adminAuth` (localhost only) |
| Write endpoints need auth | n/a | ✘ `POST /api/reset` open |
| Known-vulnerable dependencies | ✔ none | ✘ 6 high (fix: 5.0.10) |
| Secrets / personal data in repo | ✔ none | ✔ none |
| Bound to localhost | ✔ | ✔ |

## 9. Task 7: comparison of the approaches

### 9.1 Time per phase

All times come from timestamps written by `tools/mark.sh` at the start and end of each phase (`evidence/timing.csv`). They are wall-clock times of a session with an AI agent, so they are much shorter than manual work would take. The useful information is the comparison between the two versions. For the low-code version the flow JSON was written in the same step that closed the setup phase, so setup and implementation are reported together.

| Phase | Code-based | Low-code |
|---|---|---|
| Setup (project, dependencies) | 14 s | 61 s (setup + implementation) |
| Implementation | 44 s | (included above) |
| Testing (first full run) | 10 s (run only; the runner was written in the implementation step) | 50 s (incl. writing the API and UI runners) |
| Debugging (fixing confirmed defects) | 65 s (6 fixes) | 79 s (2 fixes) |
| **Total** | **133 s** | **190 s** |
| AI review + my verification (code-based only) | 186 s + 89 s | not reviewed by AI |

### 9.2 Comparison matrix

| Criterion | Code-based | Low-code | Evidence |
|---|---|---|---|
| Shared tests (final) | 20/20 UI, 28/28 unit | 20/20 UI, 20/20 API | Section 6 |
| Defects missed by the planned suite | 4 (F1, F4, F6, F8) | 2 (L1, L2) + F1 parity | Sections 7–8 |
| Customisation | Any rule, any UI, CSP and error states under my control | Rules fit JSONata well; the UI is limited to widgets plus Vue templates; per-client vs broadcast needed hidden `_client` handling | L2 fix, `flows.json` |
| Maintainability | 132 lines of source in 5 files, pure core, unit-testable without a server | 38 nodes / 894-line JSON, 21 expressions; order lives in switch wiring; needs a running server to test | `47-metrics.log` |
| Reviewability of a fix | Code fixes: 42 changed lines of readable JS, HTML and contract text | Race fix: 61 changed lines of JSON with node coordinates mixed into the diff | `35-…`, `24-…` |
| Security controls | Strict CSP, 0 dependencies; no server headers | Shared state that is concurrency-safe after L1; no editor login, open reset, 6 high advisories | Section 8 |
| Concurrency semantics | Not applicable (per tab) | Non-obvious: interleaving between nodes caused L1 | `20-…` |
| Solves the multi-device problem | **No** (per-tab state, A1) | **Yes** (server-side shared stock) | `30-…` A1, `37-…` |
| Portability / versioning | Static files, runs anywhere, git-friendly | Needs Node.js + 517 packages (234 MB); `flows.json` diffs are noisy; pinned versions | `47-metrics.log` |
| Cost | Free; can be hosted on any static host | Free self-hosted; managed hosting needs a paid plan | Section 5 |

### 9.3 Recommendation

**For this feature I would choose the code-based approach.** It was faster at every stage. Its logic can be tested without a server and mutated, its fixes are small readable diffs, and it has no dependency risk. The low-code version was quick to wire and naturally gives shared server-side stock. But its two worst defects came from platform behaviour: message interleaving between nodes, and per-client routing. Neither was visible in the flow, and the planned tests did not find them. The one real advantage of the low-code version, shared stock, is also the code-based version's main gap. The next step should close that gap in code, not in Node-RED (section 10.6).

## 10. Task 8: final engineering decision

### 10.1 Confirmed defects and fixes

- **Code-based, fixed:** F1 whitespace parity, F3 contract wording, F4 rule-order tests, F5/F6 test strength, F8 failure handling, F10 limit in the message.
- **Low-code, fixed:** L1 concurrency oversell, L2 stale stock on other clients, plus the F10 parity change.
- **Confirmed, not fixed:** F2 Unicode upper-casing (accepted), F7 weak AC6 unit test (covered elsewhere), the Reset part of F11, F9 hosting headers, A1 per-tab state.

### 10.2 Remaining limitations

- Code-based stock lives in one browser tab and resets on reload, so two devices can both reserve the last unit (A1).
- Low-code stock is lost when Node-RED restarts.
- Neither version has accounts, so there is no per-member limit and anyone can reset.
- Screen-reader announcements were not tested (F11).
- The low-code version has no public demo.

### 10.3 Residual security risks

| Risk | Version | Level for a local demo | What closes it |
|---|---|---|---|
| R1 Editor and admin API without login | Low-code | Medium (local processes, DNS rebinding) | `adminAuth`, separate `httpAdminRoot` |
| R2 43 advisories, 6 high | Low-code | Medium | Upgrade to node-red 5.0.10 after it is 14 days old, re-run all tests |
| R3 Open `POST /api/reset` and no accounts | Both | Low (demo) / high (real use) | Remove reset from production, add accounts |
| R4 No server security headers, directory listing | Code-based | Low on localhost | Static host with CSP + `frame-ancestors` headers |
| R5 Agent ran with permission prompts off | Process | Low here (no secrets) | Keep prompts on, or run agents in a sandbox or container |

### 10.4 Release decision

- **Code-based: Ready with conditions.** Fit for a classroom demo on one device. Conditions: serve it from a host that sends CSP and `frame-ancestors` headers, keep the on-screen notice that stock lives in one tab, and do not present it as a shared booking system until A1 is solved.
- **Low-code: Not ready**, except as a single-user demo on `127.0.0.1`. Blocking: R1 and R2. It also needs persistence before real use.

### 10.5 Reflection on AI use (191 words)

The AI was most useful for speed and for breadth. It produced the contract layout, both implementations and the test runners quickly, and its review found real gaps I had missed. Examples: whitespace that only one platform trims, rule order that no test exercised, and a test that never checked the verdict label. It was also wrong in ways that sounded convincing. It predicted that an `innerHTML` mutation would still pass the XSS test. When I ran that mutation, the test failed. It also claimed a limit change would go unnoticed, yet the suite turned red. The AI wrote the low-code flow too, and that flow contained the worst defect of the project, the oversell race, which neither the AI nor the shared tests caught. A concurrency probe found it. My conclusion is that AI output is a list of hypotheses. Every finding needs a command, a test or a mutation before it counts. I kept the raw review output and the logs of invalid or surprising runs so the evidence can be checked. Running agents without permission prompts made the work faster. It also moved the safety burden onto me.

### 10.6 One improvement to prioritise next

Move `reserve()` behind a small server endpoint with one writer and a persistent store, so stock is shared across devices. This closes A1, the gap between the stated problem and the code-based version. The pure function and all 28 tests can be reused unchanged, and the concurrency probe from section 8 becomes a regression test.

## Appendix A. AI-use record

| Field | Record |
|---|---|
| Tool | Claude Code (Anthropic) with Claude Opus 5.5 (`claude-opus-5-5`); review by a Claude Code Explore subagent |
| Date | 30 November 2026 |
| Prompt summary | (1) Write a feature contract for an equipment-reservation feature with 4–6 acceptance criteria and ≥8 shared tests, fictional data only. (2) Implement it as plain HTML/JS with separate validation, core logic and output, tests first. (3) Build the same feature in Node-RED + Dashboard 2.0 without function nodes. (4) Write browser and API runners for the shared cases. (5) Review the code-based version read-only: correctness, security, maintainability, testing, failure handling (Appendix C). (6) Write safe DAST probes against localhost only |
| Output used | Contract text, both implementations, test runners, flow JSON, probe scripts, review findings F1–F11, draft report text |
| Problems found in AI output | First UI runner did not check the verdict (F6); rule order untested (F4); whitespace handling differed between versions (F1); the AI-written flow had the oversell race (L1) and the stale stock table (L2); two review predictions were wrong (F5 outcome, "silently" in F10); one SAST grep pattern gave false positives that I corrected in the log |
| Changes made | Fixes in section 7.3 and 8.4; contract clarified for F1/F3; six regression cases; dialog handling in the browser driver |
| Verification sources | `node --test` output; headless-Chrome UI runs; HTTP API runs; mutation runs on a scratch copy; concurrency and two-client probes; `npm audit`; `git diff` between tags; all logs in `evidence/logs/` |
