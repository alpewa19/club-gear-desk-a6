# Club Gear Desk: code-based vs low-code (Software Engineering, Assignment #06)

One feature, *Reserve equipment* for a fictional student media club, built twice against one written contract:

- `code-based/`: plain HTML, CSS and JavaScript modules, no dependencies, 28 tests.
- `low-code/`: a Node-RED flow with a FlowFuse Dashboard 2.0 page and a small local HTTP API. It has no function nodes.

Both versions pass the same 20 cases in the browser (10 planned, 4 security, 6 regression). The report with the contract, test table, AI review log, security assessment, comparison matrix and release decision is in [`report/`](report/).

Live demo of the code-based version: https://alpewa19.github.io/club-gear-desk-a6/code-based/ (the same 20 UI cases pass there, `evidence/logs/48-live-demo-ui.log`). The low-code version needs a running Node-RED server, so it runs locally only.

## Layout

| Path | Contents |
|---|---|
| `contract/` | Feature contract (`requirements.md`) and shared cases (`test-cases.json`) |
| `code-based/` | Code-based app and tests |
| `low-code/` | `flows.json` export, `settings.js`, pinned `package.json` and lock file |
| `tools/` | Headless-Chrome UI runners, API runner, DAST probes (localhost only), timing marks, report builder |
| `evidence/logs/` | Every command output: red/green runs, test runs, probes, audits, fix diffs, timings |
| `evidence/screenshots/` | Every case in both versions, the flow editor, security checks |
| `evidence/ai/` | Review prompt and the unedited AI review output |
| `report/` | Report in Markdown and PDF |

Git tags: `baseline` (contract and tests only), `code-v1`, `lowcode-v1`, `code-v2` (after review fixes), `final`.

## Run

```bash
cd code-based && npm test && npm start          # http://127.0.0.1:8016/
cd low-code && npm ci --ignore-scripts && npm start   # http://127.0.0.1:1880/dashboard/gear
node tools/api-test-lowcode.mjs http://127.0.0.1:1880 /tmp/lowcode-api.json
node tools/dast-race.mjs http://127.0.0.1:1880 200
```

All data is fictional. There are no accounts, no personal data and no secrets. The Node-RED editor has no login, so keep it on `127.0.0.1`.

AI assistance: Claude Code with Claude Opus 5.5. The AI-use record is in the report, Appendix A.
