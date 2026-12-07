"""Runs every test suite and prints a summary.  Usage (from inside tests/):  python run_all.py [--quick]

Before running:  build the app (node tools/build-windows.mjs, or `npm run build` in app/ and copy
app/dist/index.html to desktop/resources/index.html), then in tests/:
    npm ci  ·  pip install -r requirements.txt  ·  python -m playwright install chromium
PDF checks also need poppler-utils (pdftotext, pdfinfo, pdfimages, pdftoppm) on the PATH.
"""
import subprocess, sys, re, time, os

SUITES = ["ui_suite", "ui_controls", "ui_deep", "kb_test", "picker_test", "bridge_test", "storage_test", "db_upgrade", "db_func", "fn_test",
          "shrink_test", "nobal", "examples_test", "edge_ui", "pdf_unicode", "stress", "memleak"]
quick = "--quick" in sys.argv
total_p = total_f = 0; t0 = time.time(); bad = []
for s in SUITES:
    r = subprocess.run([sys.executable, f"{s}.py"], capture_output=True, text=True, timeout=1800)
    p = len(re.findall(r"^PASS", r.stdout, re.M)); f = len(re.findall(r"^FAIL", r.stdout, re.M))
    crashed = r.returncode != 0 or "Traceback" in r.stderr + r.stdout
    total_p += p; total_f += f
    print(f"{s:14} {p:4} passed  {f:3} failed" + ("   (stopped with an error)" if crashed else ""), flush=True)
    if f or crashed: bad.append(s); open(os.path.join("out", f"{s}.log"), "w").write(r.stdout + r.stderr)
if not quick:
    print("\nMaths check against version 1.1 (20,000 random recipes)…", flush=True)
    subprocess.run([sys.executable, "gen.py", "20000"], check=True)
    subprocess.run([sys.executable, "run_py.py"], check=True)
    subprocess.run(["npx", "tsx", "run_ts.ts"], check=True, shell=(os.name == "nt"))
    print(subprocess.run([sys.executable, "compare.py"], capture_output=True, text=True).stdout.splitlines()[0])
    r = subprocess.run([sys.executable, "monkey.py", "3", "300"], capture_output=True, text=True)
    print("random clicking:", r.stdout.strip().splitlines()[-1] if r.stdout.strip() else r.stderr[-300:])
print(f"\n{total_p} passed, {total_f} failed in {time.time() - t0:.0f} s" + (f"  — see tests/out/*.log for: {', '.join(bad)}" if bad else ""))
sys.exit(1 if total_f or bad else 0)
