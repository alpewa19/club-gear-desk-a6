"""Builds the Assignment 06 PDF from report/Assignment06_Report.md via headless Chrome.
The test table is generated from the final JSON logs, so the report cannot drift from the evidence."""
import json, os, re, subprocess
from pathlib import Path
import markdown

ROOT = Path(__file__).resolve().parent.parent
REPORT = ROOT / "report"
LOGS = ROOT / "evidence" / "logs"
md = (REPORT / "Assignment06_Report.md").read_text(encoding="utf-8")
# STUDENT_ID=... builds the emailed copy with the student ID; the public repository copy has no ID.
STUDENT_ID = os.environ.get("STUDENT_ID", "").strip()
if STUDENT_ID:
    md = md.replace("- **Student:** Ruslan Alpenov\n", f"- **Student:** Ruslan Alpenov · **ID:** {STUDENT_ID}\n", 1)

contract = json.loads((ROOT / "contract" / "test-cases.json").read_text())
code = {r["id"]: r for r in json.loads((LOGS / "41-final-code-ui.json").read_text())["rows"]}
lowui = {r["id"]: r for r in json.loads((LOGS / "43-final-lowcode-ui.json").read_text())["rows"]}
api = {r["id"]: r for r in json.loads((LOGS / "42-final-lowcode-api.json").read_text())["rows"]}
show = lambda v: "`LONG_5000` (5000 x A)" if v == "LONG_5000" else "`" + repr(v).replace("\\xa0", "\\u00a0") + "`"
def obs(r):
    o = r["observed"]
    rid = o.get("rid") or o.get("reservationId") or "none"
    rid = "none" if rid == "—" else rid
    return f'{o.get("code") or o.get("reasonCode")}, {rid}'
rows = ["| Case | Type | Input (item, qty) per step | Expected | Code-based observed | Low-code observed (UI) | Pass/Fail |", "|---|---|---|---|---|---|---|"]
for c in contract["cases"] + contract["securityCases"] + contract["regressionCases"]:
    e = c["expect"]
    exp = f'{e["reasonCode"]}, {e["reservationId"] or "none"}' + (f'; stock {e["stock"]}'.replace("'", "") if "stock" in e and c["id"].startswith("T") else "")
    steps = " → ".join(f"{show(i)}, {show(q)}" for i, q in c["steps"])
    ok = code[c["id"]]["pass"] and lowui[c["id"]]["pass"] and api[c["id"]]["pass"]
    rows.append(f'| {c["id"]} | {c["kind"]} | {steps} | {exp} | {obs(code[c["id"]])} | {obs(lowui[c["id"]])} | {"Pass / Pass" if ok else "**FAIL**"} |')
md = md.replace("{{TEST_TABLE}}", "\n".join(rows))

cases = [c["id"] for c in contract["cases"] + contract["securityCases"]]
shots = "\n".join(f"| {c} | ![](../evidence/screenshots/code/code-{c}.png) | ![](../evidence/screenshots/lowcode/lowcode-{c}.png) |" for c in cases)
md += ("\n\n## Appendix B. Screenshots (final run)\n\nEach screenshot is the screen after the last step of the case. R1–R6 are recorded in the logs.\n\n"
       "| Case | Code-based | Low-code |\n|---|---|---|\n" + shots + "\n\n"
       "| Mobile, code-based (375 px) | Mobile, low-code (375 px) |\n|---|---|\n| ![](../evidence/screenshots/code/code-mobile.png) | ![](../evidence/screenshots/lowcode/lowcode-mobile.png) |\n\n"
       "| F8 fix: error state after a thrown error | L2: client B before the fix (stock 4) | L2: client B after the fix (stock 2) |\n|---|---|---|\n"
       "| ![](../evidence/screenshots/code/fix-F8-error-state.png) | ![](../evidence/screenshots/lowcode/dast-two-clients-B.png) | ![](../evidence/screenshots/lowcode/dast-two-clients-B-after.png) |\n")
demote = lambda t, n: re.sub(r"^(#+) ", lambda m: "#" * min(len(m.group(1)) + n, 6) + " ", t, flags=re.M)
prompt = (ROOT / "evidence" / "ai" / "01-review-prompt.md").read_text(encoding="utf-8")
raw = (ROOT / "evidence" / "ai" / "02-review-output.md").read_text(encoding="utf-8")
md += "\n\n## Appendix C. Review prompt (verbatim)\n\n" + demote(prompt.split("\n", 1)[1], 2)
md += "\n\n## Appendix D. Raw AI review output (verbatim)\n\n" + demote(raw.split("---", 1)[1].strip(), 2) + "\n"

body = markdown.markdown(md, extensions=["tables", "fenced_code", "sane_lists"])
body = body.replace("<h1>", '<h1 class="title">', 1)
body = re.sub(r'(<h2>Appendix B\..*?<table>)', r'\1<colgroup><col style="width:6%"><col style="width:47%"><col style="width:47%"></colgroup>', body, count=1, flags=re.S)
css = """
@page { size: A4; margin: 14mm 13mm 14mm 13mm; }
body { font-family: -apple-system, "Helvetica Neue", Arial, sans-serif; font-size: 9.4pt; line-height: 1.4; color: #1a1a1a; }
h1.title { font-size: 18pt; margin: 0 0 3mm; }
h2 { font-size: 12.5pt; margin: 6mm 0 2.5mm; border-bottom: 1.5px solid #333; padding-bottom: 1mm; break-after: avoid; }
h3 { font-size: 10.8pt; margin: 4.5mm 0 2mm; break-after: avoid; }
h4, h5, h6 { font-size: 9.8pt; margin: 3.5mm 0 1.5mm; break-after: avoid; }
p { margin: 1.5mm 0; }
ul, ol { margin: 1.4mm 0; padding-left: 6mm; }
table { border-collapse: collapse; width: 100%; margin: 2.5mm 0 3.5mm; font-size: 7.9pt; }
tr { break-inside: avoid; }
th, td { border: 1px solid #b9b9b9; padding: 1.1mm 1.5mm; vertical-align: top; text-align: left; }
th { background: #ececec; }
code { font-family: Menlo, monospace; font-size: 7.9pt; background: #f2f2f2; padding: 0 .6mm; border-radius: 1mm; word-break: break-word; }
pre { background: #f5f5f5; border: 1px solid #ddd; padding: 2.5mm; font-size: 7.6pt; white-space: pre-wrap; word-break: break-word; break-inside: avoid; }
pre code { background: none; padding: 0; }
img { max-width: 100%; border: 1px solid #ccc; }
td img { display: block; max-height: 95mm; width: auto; max-width: 100%; margin: auto; }
p > img { display: block; max-height: 105mm; margin: 2mm auto; }
"""
html = f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Software Engineering - Assignment #06 - Alpenov Ruslan</title><style>{css}</style></head><body>{body}</body></html>'
out_html = REPORT / "Assignment06_Report.html"
out_html.write_text(html, encoding="utf-8")
pdf = (ROOT / "submission" / f"A6_Alpenov_Ruslan_{STUDENT_ID}_Report.pdf") if STUDENT_ID else (REPORT / "A6_Alpenov_Ruslan_Report.pdf")
pdf.parent.mkdir(exist_ok=True)
subprocess.run(["node", str(ROOT / "tools" / "print-pdf.mjs"), str(out_html), str(pdf)], check=True, capture_output=True, timeout=120)
print(pdf)
