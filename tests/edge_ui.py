import asyncio, re, json, base64, subprocess
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
async def open_json(pg, obj, name="e.json"):
    await pg.evaluate("t => window.__openQueue.push({name:%s, text:t})" % json.dumps(name), json.dumps(obj))
    await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(500)
    if await pg.get_by_role("alertdialog").count(): await pg.get_by_role("alertdialog").get_by_role("button").nth(1).click(); await pg.wait_for_timeout(400)
async def last_pdf_text(pg):
    s = [x for x in await pg.evaluate("window.__saved") if x["name"].endswith(".pdf")][-1]
    open(f"{OUT}/e.pdf", "wb").write(base64.b64decode(s["b64"]))
    return s["name"], subprocess.run(["pdftotext", f"{OUT}/e.pdf", "-"], capture_output=True, text=True).stdout
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx, pg = await fresh(b)
        # 1 non-Latin names in the PDF
        names = ["Αλουμίνα", "酸化アルミニウム", "Ü-Monomer ß", "Résine é", "Ελληνικό μίγμα"]
        comps = [{"name": names[0], "density": 3.98, "input_mode": "Mass (g)", "value": 100, "ref_name": ""}] + [{"name": n, "density": 1.1, "input_mode": "Mass (g)", "value": 10, "ref_name": ""} for n in names[1:]]
        await open_json(pg, {"mode": "forward", "recipe_name": "Συνταγή δοκιμής", "components": comps}, "Συνταγή.json")
        await pg.keyboard.press("Control+p"); await pg.wait_for_timeout(800)
        fname, txt = await last_pdf_text(pg)
        missing = [n for n in names if n not in txt and n != "酸化アルミニウム"]
        imgs = subprocess.run(["pdfimages", "-list", f"{OUT}/e.pdf"], capture_output=True, text=True).stdout.strip().split("\n")[2:]
        rec("PDF shows Greek and accented names as text, Japanese as a drawn image", not missing and len(imgs) >= 1, f"missing: {missing}, images: {len(imgs)}")
        subprocess.run(["pdftoppm", "-r", "60", "-png", "-f", "1", "-l", "1", f"{OUT}/e.pdf", f"{OUT}/pdf_unicode"])
        # 2 file names
        for nm, want in [("A/B:C*D?E", "ABCDE.pdf"), ("CON", "_CON.pdf"), ("trailing dots...", "trailing dots.pdf"), ("x" * 300, "x" * 120 + ".pdf"), ("   ", None)]:
            await pg.locator("#recipe-name").fill(nm); await pg.keyboard.press("Control+p"); await pg.wait_for_timeout(500)
            got = [x for x in await pg.evaluate("window.__saved") if x["name"].endswith(".pdf")][-1]["name"]
            rec(f"PDF file name for recipe {nm[:20]!r}", got == want if want else got.endswith(".pdf") and len(got) > 4, got[:60])
        # 3 extreme numbers
        comps = [{"name": "Big", "density": 22.5, "input_mode": "Mass (g)", "value": 1e9, "ref_name": ""}, {"name": "Tiny", "density": 0.0001, "input_mode": "Mass (g)", "value": 1e-9, "ref_name": ""},
                 {"name": "Normal", "density": 1, "input_mode": "Mass (g)", "value": 50, "ref_name": ""}]
        await open_json(pg, {"mode": "forward", "components": comps})
        body = await pg.locator("main").inner_text()
        side = await pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
        rec("huge and tiny amounts show without NaN or layout break", "NaN" not in body and "Infinity" not in body and not side, re.sub(r"\s+", " ", body)[:200])
        await pg.screenshot(path=f"{OUT}/extreme.png")
        # 4 zero/negative density in file, empty name rows
        comps = [{"name": "Z", "density": 0, "input_mode": "Mass (g)", "value": 10, "ref_name": ""}, {"name": "N", "density": -1, "input_mode": "Mass (g)", "value": 10, "ref_name": ""}, {"name": "", "density": 1, "input_mode": "Mass (g)", "value": 10, "ref_name": ""}, {"name": "OK", "density": 1, "input_mode": "Mass (g)", "value": 10, "ref_name": ""}]
        await open_json(pg, {"mode": "forward", "components": comps})
        rec("file with zero/negative densities opens without errors", not pg.errs and "NaN" not in await pg.locator("main").inner_text(), (await pg.locator("main").inner_text())[-120:].replace("\n", " "))
        # 5 a recipe file that's 5 MB
        comps = [{"name": f"C{i}", "density": 1.1, "input_mode": "Mass (g)", "value": 1, "ref_name": "", "junk": "x" * 2000} for i in range(2500)]
        await open_json(pg, {"mode": "forward", "components": comps})
        rows = await pg.locator("tbody tr").count()
        rec(f"5 MB / 2,500-row recipe file opens", rows == 2500 and not pg.errs, f"{rows} rows")
        await pg.keyboard.press("Control+n"); await pg.wait_for_timeout(500)
        if await pg.get_by_role("alertdialog").count(): await pg.get_by_role("alertdialog").get_by_role("button").nth(1).click(); await pg.wait_for_timeout(500)
        # 6 storage full
        await pg.evaluate("(() => { Storage.prototype._set = Storage.prototype.setItem; Storage.prototype.setItem = function(){ throw new DOMException('full','QuotaExceededError') }; return 1; })()")
        await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(300); d = pg.get_by_role("dialog"); inp = d.locator("input")
        await inp.nth(1).fill("FullTest"); await inp.nth(3).fill("1.2"); await d.get_by_role("button", name="Add / Update").click(); await pg.wait_for_timeout(400)
        tt = " | ".join(await pg.locator("[data-sonner-toast]").all_inner_texts())
        rec("full browser storage gives a message instead of failing silently", "Could not save" in tt and not pg.errs, tt[:160])
        print(pg.errs[:3])
        print("\nSUMMARY:", sum(1 for r in results if r[1]), "passed,", sum(1 for r in results if not r[1]), "failed")
asyncio.run(main())
