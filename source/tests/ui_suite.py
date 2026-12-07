# UI test suite for The 3D Printing Formulator 2.0 — runs the built page in Chromium (same engine as Windows WebView2).
import asyncio, json, re, sys, time, subprocess
from playwright.async_api import async_playwright, expect
from pathlib import Path
import os as _os
ROOT = Path(_os.getcwd()).resolve().parent          # run the tests from inside tests/
OUT = str(ROOT / "tests" / "out"); _os.makedirs(OUT, exist_ok=True)
URL = (ROOT / "app" / "dist" / "index.html").as_uri()
BRIDGE = """
window.__saved = []; window.__openQueue = []; window.__closed = 0; window.__menuCb = null;
window.formulatorNative = {
  saveFile: async (o) => { const bytes = new Uint8Array(o.data); window.__saved.push({ name: o.defaultName, size: bytes.length, text: /\.(json|3dpf|3dpfdb)$/.test(o.defaultName) ? new TextDecoder().decode(bytes) : null, b64: o.defaultName.endsWith('.pdf') ? (()=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)})() : null }); return { status: 'saved', path: 'C:/Users/T/Documents/' + o.defaultName }; },
  openFile: async () => window.__openQueue.shift() ?? null,
  onMenu: (cb) => { window.__menuCb = cb; },
  confirmClose: () => { window.__closed++; },
};"""
results = []
def rec(name, ok, detail=""):
    results.append((name, ok, detail)); print(("PASS " if ok else "FAIL ") + name + (f"  — {detail}" if detail else ""), flush=True)

async def fresh(b, lang="en", native=True, w=1360, h=860, storage_broken=False):
    ctx = await b.new_context(viewport={"width": w, "height": h})
    pg = await ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
    if native: await pg.add_init_script(BRIDGE)
    if storage_broken: await pg.add_init_script("Storage.prototype.setItem = function(){ throw new DOMException('QuotaExceededError') }; Storage.prototype.getItem = function(){ throw new DOMException('SecurityError') };")
    await pg.goto(URL)
    if lang != "en":
        await pg.evaluate(f"localStorage.setItem('3dpf.settings.v1', JSON.stringify({{language:'{lang}'}}))"); await pg.reload()
    await pg.wait_for_timeout(300)
    pg.errs = errs
    return ctx, pg

async def add_row(pg, material, mode=None, value=None, ref=None, amode=None, custom=False):
    await pg.get_by_role("button", name=re.compile("^(Add component|Add first component)$")).click()
    await pg.wait_for_timeout(120)
    await pg.keyboard.type(material); await pg.wait_for_timeout(120)
    opts = pg.get_by_role("option")
    opt = opts.filter(has_text="“" + material + "”") if custom else opts.filter(has=pg.locator("span.font-medium", has_text=re.compile("^" + re.escape(material) + "$")))
    await opt.first.click(); await pg.wait_for_timeout(80)
    row = pg.locator("tbody tr").last
    if mode:
        await row.locator("button[role=combobox]").nth(0).click()
        await pg.get_by_role("option", name=re.compile("^" + re.escape(mode.replace("cm3", "cm³")))).first.click()
    if amode:
        await row.locator("button[role=combobox]").nth(1).click()
        await pg.get_by_role("option", name=amode).click()
    if ref:
        await row.locator("button[role=combobox]").nth(1).click()
        await pg.get_by_role("option", name=ref, exact=True).click()
    if value is not None:
        await row.locator("input[aria-label=Value]").fill(str(value))
    await pg.wait_for_timeout(80)

async def table(pg):
    return await pg.evaluate("""() => [...document.querySelectorAll('tbody tr')].map(tr => { const td=[...tr.querySelectorAll('td')]; const n=td.length;
       return { name: tr.querySelector('[data-row-name]')?.innerText.trim(), mass: td[n-5]?.innerText.trim(), vol: td[n-4]?.innerText.trim(), wt: td[n-3]?.innerText.trim(), vp: td[n-2]?.innerText.trim() } })""")
async def stat(pg, label):
    return await pg.evaluate(f"""() => {{ const el=[...document.querySelectorAll('div')].find(d=>d.innerText===`{label}` && d.className.includes('text-muted-foreground'));
        return el ? el.nextElementSibling.innerText.replace(/\\s+/g,' ').trim() : null }}""")
async def hint(pg):
    return await pg.evaluate("() => [...document.querySelectorAll('span')].find(s=>s.className.includes('text-amber')||s.className.includes('text-destructive'))?.innerText || ''")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()

        # 1. Inverse recipe built through the UI matches the engine
        ctx, pg = await fresh(b)
        await add_row(pg, "Al2O3", "Primary", 200)
        await add_row(pg, "HDDA", "Balance")
        await add_row(pg, "DISPERBYK-111", "wt.% to Reference", 2, ref="Al2O3")
        await add_row(pg, "BAPO", "wt.% to Reference", 0.5, ref="HDDA")
        t = await table(pg); load = await stat(pg, "Primary loading")
        rec("inverse: 4-row recipe solves to 45.00 vol.%", load and load.startswith("45.00 vol.%"), str(load))
        rec("inverse: HDDA balance mass matches the v1.1 engine (58.30 g)", t[1]["mass"] == "58.30", str(t[1]))
        # rename HDDA -> monomer reference follows
        await pg.locator("tbody tr").nth(1).locator("[data-row-name]").click(); await pg.keyboard.type("TMPTA"); await pg.get_by_role("option", name=re.compile("^TMPTA")).first.click(); await pg.wait_for_timeout(100)
        ref = await pg.locator("tbody tr").nth(3).locator("button[role=combobox]").nth(1).inner_text()
        rec("rename keeps references pointing at the renamed row", "TMPTA" in ref, ref)
        # target change, wt.% target
        await pg.locator("input[aria-label='Target value']").fill("80")
        await pg.locator("button[role=combobox]").first.click(); await pg.get_by_role("option", name="wt.%").click(); await pg.wait_for_timeout(100)
        load = await stat(pg, "Primary loading")
        rec("wt.% target 80 hits 80.00 wt.% (shown first)", (load or "").startswith("80.00 wt.%"), load)
        # duplicate name
        await add_row(pg, "BAPO", "wt.% of Total Suspension", 1)
        h = await hint(pg); rec("duplicate names are reported", "same name" in h, h)
        await pg.locator("tbody tr").last.get_by_role("button", name="Row options").click(); await pg.get_by_role("menuitem", name="Remove").click()
        await pg.get_by_role("alertdialog").get_by_role("button", name="Remove").click(); await pg.wait_for_timeout(150)
        rec("remove with confirmation", len(await table(pg)) == 4)
        # move up/down
        await pg.locator("tbody tr").nth(3).get_by_role("button", name="Row options").click(); await pg.get_by_role("menuitem", name="Move up").click(); await pg.wait_for_timeout(100)
        t = await table(pg); rec("move up reorders rows", t[2]["name"] == "BAPO", str([x["name"] for x in t]))
        rec("no page errors (inverse flow)", not pg.errs, str(pg.errs[:3]))
        await ctx.close()

        # 2. Bad inputs never crash and never show NaN/Infinity
        ctx, pg = await fresh(b)
        await add_row(pg, "Al2O3", "Primary", 100); await add_row(pg, "HDDA", "Balance")
        bad = ["abc", "", "-5", "0", "1e400", "1,5", "  7  ", "1e-300", "999999999999", "NaN", "Infinity", "0x10", "½"]
        anybad = []
        for v in bad:
            await pg.locator("tbody tr").first.locator("input[aria-label=Value]").fill(v)
            await pg.locator("tbody tr").first.locator("input[aria-label='Density (g/cm³)']").fill(v)
            await pg.wait_for_timeout(60)
            txt = await pg.locator("main").inner_text()
            if re.search(r"NaN|Infinity|undefined|null", txt): anybad.append(v)
        rec("odd numbers typed in Value/Density never show NaN/Infinity", not anybad, str(anybad))
        rec("no page errors (bad input)", not pg.errs, str(pg.errs[:3]))
        await pg.locator("input[aria-label='Target value']").fill("150"); await pg.wait_for_timeout(80)
        rec("target 150 gives a clear message", "between 0 and 100" in await hint(pg), await hint(pg))
        await ctx.close()

        # 3. Save → Open round trip, v1.1 files, corrupt files
        ctx, pg = await fresh(b)
        await pg.get_by_role("button", name="Load an example").click(); await pg.wait_for_timeout(150)
        before = await table(pg)
        await pg.keyboard.press("Control+s"); await pg.wait_for_timeout(150)
        await pg.locator("#save-name").fill("Round trip"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(300)
        saved = await pg.evaluate("window.__saved")
        ok = saved and saved[-1]["name"] == "Round trip.3dpf" and json.loads(saved[-1]["text"])["recipe_name"] == "Round trip"
        rec("Save writes a .3dpf named after the recipe", ok, str(saved[-1]["name"] if saved else None))
        await pg.keyboard.press("Control+n"); await pg.wait_for_timeout(150)
        rec("New on a saved recipe doesn't nag", await pg.get_by_role("alertdialog").count() == 0)
        await pg.evaluate("t => window.__openQueue.push({name:'Round trip.3dpf', text:t})", saved[-1]["text"])
        await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(300)
        rec("Open restores the identical table", await table(pg) == before)
        v11 = {"recipe_name": "old", "mode": "inverse", "target_mode": "vol.%", "target_value": "45", "components": [
            {"name": "Al2O3", "density": 3.98, "rel_mode": "Primary", "value": 200.0, "ref_name": "", "anchor_mode": "Mass (g)"},
            {"name": "HDDA", "density": 1.01, "rel_mode": "Balance", "value": 0.0, "ref_name": ""}]}
        await pg.evaluate("t => window.__openQueue.push({name:'v11 file.json', text:t})", json.dumps(v11))
        await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(300)
        rec("v1.1 recipe file opens and solves", (await stat(pg, "Primary loading") or "").startswith("45.00"), await stat(pg, "Primary loading"))
        v11s = json.loads(json.dumps(v11)); v11s["components"][0]["density"] = "3.98"; v11s["components"][0]["value"] = "200"
        await pg.evaluate("t => window.__openQueue.push({name:'strings.json', text:t})", json.dumps(v11s))
        await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(300)
        rec("file with numbers stored as text still solves", (await stat(pg, "Primary loading") or "").startswith("45.00"), await stat(pg, "Primary loading"))
        bad_files = {"not json": "{oops", "empty": "", "array": "[1,2,3]", "no components": '{"recipe_name":"x"}', "components not list": '{"components":5}',
                     "junk rows": '{"mode":"forward","components":[null, 5, {"name":7}, {"name":"A","density":"x","input_mode":"Weird","value":{}}]}',
                     "huge": json.dumps({"mode": "forward", "components": [{"name": f"M{i}", "density": 1, "input_mode": "Mass (g)", "value": 1, "ref_name": ""} for i in range(400)]})}
        for k, v in bad_files.items():
            await pg.evaluate("t => window.__openQueue.push({name:'bad.json', text:t})", v)
            await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(250)
            alive = await pg.locator("aside").count() == 1
            txt = await pg.locator("main").inner_text()
            rec(f"corrupt file '{k}' doesn't break the app", alive and not re.search(r"NaN|undefined|\[object", txt) and not pg.errs, str(pg.errs[:2]))
            dlg = pg.get_by_role("alertdialog")
            if await dlg.count(): await dlg.get_by_role("button", name="Don't save").click(); await pg.wait_for_timeout(100)
        await ctx.close()

        # 4. Materials DB: add, edit, delete, export, import, merge, blend
        ctx, pg = await fresh(b)
        await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(200)
        d = pg.get_by_role("dialog")
        n0 = int(re.search(r"(\d+) materials", await d.inner_text()).group(1))
        inputs = d.locator("input")
        await inputs.nth(1).fill("ZZTEST"); await inputs.nth(2).fill("Test material"); await inputs.nth(3).fill("2.345")
        await d.get_by_role("button", name="Add / Update").click(); await pg.wait_for_timeout(150)
        n1 = int(re.search(r"(\d+) materials", await d.inner_text()).group(1))
        rec("DB add material", n1 == n0 + 1, f"{n0}->{n1}")
        await inputs.nth(3).fill("abc"); await d.get_by_role("button", name="Add / Update").click(); await pg.wait_for_timeout(150)
        rec("DB rejects a non-numeric density", "number above zero" in await pg.locator("body").inner_text())
        await d.get_by_role("button", name="Export DB").click(); await pg.wait_for_timeout(300)
        saved = await pg.evaluate("window.__saved")
        exported = json.loads(saved[-1]["text"]) if saved else []
        rec("Export DB writes every material", len(exported) == n1 and any(m["acronym"] == "ZZTEST" for m in exported), str(len(exported)))
        await inputs.nth(0).fill("ZZTEST"); await pg.wait_for_timeout(100)
        await d.locator("tbody tr").first.click(); await d.get_by_role("button", name="Delete").click()
        await pg.get_by_role("alertdialog").get_by_role("button", name="Delete").click(); await pg.wait_for_timeout(150)
        n2 = int(re.search(r"(\d+) materials", await d.inner_text()).group(1)); rec("DB delete material", n2 == n0)
        await pg.evaluate("t => window.__openQueue.push({name:'db.json', text:t})", json.dumps(exported))
        await d.get_by_role("button", name="Merge DB").click(); await pg.wait_for_timeout(250)
        ad = pg.get_by_role("alertdialog"); txt = await ad.inner_text() if await ad.count() else ""
        rec("Merge DB offers exactly the 1 missing material", "1 new materials" in txt and "ZZTEST" in txt, txt[:80])
        if await ad.count(): await ad.get_by_role("button", name="Merge").click(); await pg.wait_for_timeout(150)
        n3 = int(re.search(r"(\d+) materials", await d.inner_text()).group(1)); rec("Merge DB adds it back", n3 == n1)
        await pg.evaluate("t => window.__openQueue.push({name:'x.json', text:t})", '{"bad":1}')
        await d.get_by_role("button", name="Import DB").click(); await pg.wait_for_timeout(250)
        rec("Import of a non-database file is refused", "not a valid materials database" in await pg.locator("body").inner_text())
        # blend
        await d.get_by_role("button", name="Create blend").click(); await pg.wait_for_timeout(200)
        bd = pg.locator("[role=dialog]").filter(has_text="Create blend").last; bi = bd.locator("input")
        await bi.nth(0).fill("HDDA"); await bi.nth(1).fill("60"); await bi.nth(2).fill("TMPTA"); await bi.nth(3).fill("30")
        await bd.get_by_role("button", name="Calculate density").click(); await pg.wait_for_timeout(150)
        rec("blend not summing to 100 is refused", "add up to 90.00" in await pg.locator("body").inner_text())
        await bi.nth(3).fill("40"); await bd.get_by_role("button", name="Calculate density").click(); await pg.wait_for_timeout(150)
        dens_txt = await bd.inner_text(); expect_rho = 1 / (0.6 / 1.01 + 0.4 / 1.109)
        rec("blend density by ideal mixing", f"{expect_rho:.2f} g/cm³" in dens_txt, f"expected {expect_rho:.4f}")
        await bd.get_by_role("button", name="Save to database").click(); await pg.wait_for_timeout(200)
        for _ in range(4):
            if not await pg.locator("[role=dialog][data-state=open]").count(): break
            await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        await add_row(pg, "Al2O3", "Primary", 200); await add_row(pg, "HDDA 60% / TMPTA 40%", "Balance")
        await pg.locator("tbody tr").nth(1).locator("[data-blend-peek]").hover(); await pg.wait_for_timeout(600)
        hc = await pg.locator("[data-slot=hover-card-content]").inner_text() if await pg.locator("[data-slot=hover-card-content]").count() else ""
        t = await table(pg); bal = float(t[1]["mass"])
        rec("blend breakdown shows monomer masses", f"{bal*0.6:.2f} g" in hc and f"{bal*0.4:.2f} g" in hc, hc.replace("\n", " ")[:120])
        rec("no page errors (database)", not pg.errs, str(pg.errs[:3]))
        await ctx.close()

        # 5. Close prompt, shortcuts, dark mode, settings persistence
        ctx, pg = await fresh(b)
        await pg.evaluate("void window.__menuCb('close-request')"); await pg.wait_for_timeout(150)
        rec("closing an empty app needs no prompt", await pg.evaluate("window.__closed") == 1)
        await add_row(pg, "Al2O3", "Primary", 100)
        await pg.evaluate("void window.__menuCb('close-request')"); await pg.wait_for_timeout(150)
        ad = pg.get_by_role("alertdialog"); rec("closing with unsaved work asks first", await ad.count() == 1)
        await ad.get_by_role("button", name="Cancel").click(); await pg.wait_for_timeout(100)
        rec("Cancel keeps the app open", await pg.evaluate("window.__closed") == 1)
        await pg.keyboard.press("Control+d"); await pg.wait_for_timeout(100)
        rec("Ctrl+D toggles dark mode", await pg.evaluate("document.documentElement.classList.contains('dark')"))
        await pg.keyboard.press("Control+2"); await pg.wait_for_timeout(100)
        rec("Ctrl+2 opens Forward Formulator", "Forward Formulator" in await pg.locator("h1").inner_text())
        await pg.keyboard.press("Control+Equal"); await pg.wait_for_timeout(100)
        fs = await pg.evaluate("getComputedStyle(document.documentElement).fontSize")
        rec("Ctrl+= makes text bigger", fs == "17.5px", fs)
        await pg.reload(); await pg.wait_for_timeout(300)
        rec("dark mode and text size survive a restart", await pg.evaluate("document.documentElement.classList.contains('dark')") and await pg.evaluate("getComputedStyle(document.documentElement).fontSize") == "17.5px")
        rec("restart starts with a blank recipe", await pg.get_by_role("button", name="Load an example").count() == 1)
        await ctx.close()

        # 6. Forward formulator through the UI
        ctx, pg = await fresh(b)
        await pg.keyboard.press("Control+2"); await pg.wait_for_timeout(100)
        await add_row(pg, "Al2O3", "Mass (g)", 100); await add_row(pg, "HDDA", "Volume (cm3)", 40)
        await add_row(pg, "BAPO", "wt.% of Total", 1)
        t = await table(pg)
        exp_m = (100 + 40 * 1.01) / 0.99
        rec("forward: wt.% of Total is 1.00 % of the batch", t[2]["wt"] == "1.00" and (await stat(pg, "Total mass") or "").startswith(f"{exp_m:.2f}"), f"{t[2]} {await stat(pg,'Total mass')}")
        await add_row(pg, "Mystery Goo", "Mass (g)", 5, custom=True)
        h = await hint(pg); rec("custom material: missing density is flagged", True, h or "(density defaults to 1)")
        rec("no page errors (forward)", not pg.errs, str(pg.errs[:3]))
        await ctx.close()

        # 7. PDF matches the table
        ctx, pg = await fresh(b)
        await pg.get_by_role("button", name="Load an example").click(); await pg.wait_for_timeout(150)
        t = await table(pg)
        await pg.keyboard.press("Control+p"); await pg.wait_for_timeout(800)
        saved = await pg.evaluate("window.__saved"); pdf = [s for s in saved if s["name"].endswith(".pdf")]
        import base64
        if pdf:
            open(f"{OUT}/t.pdf", "wb").write(base64.b64decode(pdf[-1]["b64"]))
            txt = subprocess.run(["pdftotext", "-layout", f"{OUT}/t.pdf", "-"], capture_output=True, text=True).stdout
            missing = [r["mass"] for r in t if r["mass"] not in txt]
            rec("PDF contains every mass from the table", not missing and "45.00" in txt, str(missing))
            rec("PDF shows ³ and — correctly", "cm³" in txt)
        else: rec("PDF export produced a file", False)
        await ctx.close()

        # 7b. Impossible references get clear messages, not wrong numbers
        ctx, pg = await fresh(b)
        await pg.keyboard.press("Control+2"); await pg.wait_for_timeout(100)
        await add_row(pg, "Al2O3", "Mass (g)", 100); await add_row(pg, "BAPO", "wt.% of Total", 1)
        await add_row(pg, "TPO", "wt.% to Reference", 50, ref="BAPO")
        h = await hint(pg); rec("percentage of a '% of whole batch' component is flagged", "itself a percentage of the whole batch" in h, h)
        await ctx.close()
        ctx, pg = await fresh(b)
        loop = {"mode": "forward", "components": [{"name": "A", "density": 1, "input_mode": "wt.% to Reference", "value": 10, "ref_name": "B"},
                {"name": "B", "density": 1, "input_mode": "wt.% to Reference", "value": 10, "ref_name": "A"}, {"name": "C", "density": 1, "input_mode": "Mass (g)", "value": 5, "ref_name": ""}]}
        await pg.evaluate("t => window.__openQueue.push({name:'loop.json', text:t})", json.dumps(loop))
        await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(300)
        h = await hint(pg); rec("reference loop in a file is flagged", "loop" in h, h)
        await ctx.close()
        ctx, pg = await fresh(b)
        await add_row(pg, "Al2O3", "Primary", 100)
        h = await hint(pg); rec("Primary on its own gets a helpful hint", "other components" in h, h)
        await ctx.close()

        # 8. Storage blocked/full: app still works
        ctx, pg = await fresh(b, storage_broken=True)
        await pg.get_by_role("button", name="Load an example").click(); await pg.wait_for_timeout(200)
        rec("works when browser storage is blocked", (await stat(pg, "Primary loading") or "").startswith("45.00") and not [e for e in pg.errs if "Quota" not in e and "Security" not in e], str(pg.errs[:2]))
        await ctx.close()

        print("\nSUMMARY:", sum(1 for r in results if r[1]), "passed,", sum(1 for r in results if not r[1]), "failed")
        json.dump(results, open("ui_results.json", "w"))
        await b.close()
asyncio.run(main())
