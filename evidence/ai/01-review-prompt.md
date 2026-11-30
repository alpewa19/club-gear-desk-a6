# Agentic review prompt (sent verbatim to a read-only Claude Code Explore subagent)

You are reviewing a small student project. Do NOT edit, create or delete any file and do NOT run commands that change anything. Read only.

Project root: `~/kbtu/kbtu/output/assignment06_gear_desk`. Review the **code-based implementation** in `code-based/` (src/catalog.js, src/validation.js, src/inventory.js, src/messages.js, src/ui.js, index.html, style.css, package.json, tests/). The contract it must follow is `contract/requirements.md` and `contract/test-cases.json`. The UI test runner is `tools/ui-test-code.mjs`. You may read the low-code `low-code/flows.json` only to compare behaviour.

Review five areas: correctness against the contract, security (input/output handling, XSS, CSP, hosting), maintainability, testing (what the tests do not prove), and failure handling.

Return at least eight candidate findings. For each one give:
- an ID (F1, F2, ...), area and severity (high/medium/low);
- the exact file and line(s);
- what you observed, and whether you SAW it in the code or are INFERRING it;
- a concrete way to verify it (a command, a test input, or a test to add).

Then list assumptions in the project that look unsupported, and end with a short verdict. Be specific; do not pad the list with generic advice. It is fine to say a finding might be wrong.
