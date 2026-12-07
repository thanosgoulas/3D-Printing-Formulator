import asyncio, re, json
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
BR = open(ROOT / "desktop/resources/js/bridge.js").read()
DESK = (ROOT / "desktop/resources/index.html").as_uri()
src = open(ROOT / "legacy/formulator_1.1.py", encoding='utf-8').read().split('\n'); ns = {}; exec('\n'.join(src[133:399]), ns)
V11 = [dict(m) for m in ns['DEFAULT_MATERIALS']]
V11 += [{"acronym": "MyResin", "name": "Lab resin", "density": 1.08, "ri": None, "mw": 250.0},
        {"name": "OldStyle (Old-format entry)", "density": 1.2, "ri": None, "mw": None},
        {"acronym": "HDDA 70% / IBOA 30%", "name": "", "density": 1.002, "ri": None, "mw": None, "blend_components": [{"acronym": "HDDA", "wt_pct": 70}, {"acronym": "IBOA", "wt_pct": 30}]}]
for m in V11:
    if m.get("acronym") == "HDDA": m["density"] = 1.02   # a value the user edited in 1.1
V11 = sorted(V11, key=lambda m: (m.get("acronym") or m["name"]).lower())
V11TXT = json.dumps(V11, indent=2)
FAKE = """window.NL_PORT = 1; window.__nl = {exited:0, writes:[]}; (function(){ const h = {};
 window.Neutralino = { init(){ setTimeout(() => (h.ready||[]).forEach(f => f()), 30); }, events: { on(e, f){ (h[e] = h[e] || []).push(f); } },
  os: { getEnv: async (k) => k === 'APPDATA' ? 'C:\\\\Users\\\\T\\\\AppData\\\\Roaming' : '', getPath: async () => 'C:/D', showSaveDialog: async () => '', showOpenDialog: async () => [], open: async () => {} },
  filesystem: { readFile: async (p) => { window.__nl.readPath = p; if (window.__OLD === undefined) throw {code:'NE_FS_NOPATHE'}; return window.__OLD; }, writeBinaryFile: async () => {} },
  app: { exit(){ window.__nl.exited++; } } }; })();"""
async def page(b, old, ctx=None):
    ctx = ctx or await b.new_context(viewport={"width": 1360, "height": 860}); pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.add_init_script(f"window.__OLD = {json.dumps(old) if old is not None else 'undefined'};"); await pg.add_init_script(FAKE); await pg.add_init_script(BR)
    await pg.goto(DESK); await pg.wait_for_timeout(900); pg.errs = errs; return ctx, pg
async def dbcount(pg): return await pg.evaluate("JSON.parse(localStorage.getItem('3dpf.materials.v1') || 'null')")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # first start on a PC that had 1.1
        ctx, pg = await page(b, V11TXT)
        ad = pg.get_by_role("alertdialog"); shown = await ad.count() == 1; txt = await ad.inner_text() if shown else ""
        rec("first start finds the 1.1 database and offers the 3 materials you added", shown and "3 materials" in txt and "MyResin" in txt and "OldStyle" in txt, txt.replace("\n", " ")[:200])
        rec("…reading it from %APPDATA%\\3DPrintingFormulator", (await pg.evaluate("window.__nl.readPath")) == r"C:\Users\T\AppData\Roaming\3DPrintingFormulator\3dpformulator_materialsdatabase.json", await pg.evaluate("window.__nl.readPath"))
        if shown: await ad.get_by_role("button", name="Add them").click(); await pg.wait_for_timeout(400)
        db = {m["acronym"]: m for m in await dbcount(pg)}
        rec("after 'Add them': 205 materials, built-in values untouched, blend kept", len(db) == 205 and db["HDDA"]["density"] == 1.01 and db["HDDA"]["functionality"] == 2 and db["HDDA 70% / IBOA 30%"].get("blend_components") and db["OldStyle"]["name"] == "Old-format entry", f"{len(db)}")
        await pg.reload(); await pg.wait_for_timeout(1000)
        rec("the offer only appears once", await pg.get_by_role("alertdialog").count() == 0)
        await ctx.close()
        for label, old in [("no 1.1 on this PC", None), ("corrupt 1.1 file", "{not json"), ("1.1 file with nothing new", json.dumps(ns['DEFAULT_MATERIALS']))]:
            ctx, pg = await page(b, old)
            rec(f"{label}: no prompt, no errors", await pg.get_by_role("alertdialog").count() == 0 and not pg.errs, str(pg.errs[:2])); await ctx.close()
        # backup round trip in the browser version: export → new computer → import
        ctx, pg = await fresh(b)
        await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(300); d = pg.get_by_role("dialog"); inp = d.locator("input")
        await inp.nth(1).fill("Backup test"); await inp.nth(3).fill("1.33"); await inp.nth(6).fill("2"); await d.get_by_role("button", name="Add / Update").click(); await pg.wait_for_timeout(200)
        await inp.nth(0).fill("HDDA"); await d.locator("tbody tr").first.click(); await inp.nth(6).fill("3"); await d.get_by_role("button", name="Add / Update").click(); await pg.wait_for_timeout(200)
        await d.get_by_role("button", name="Export DB").click(); await pg.wait_for_timeout(400)
        backup = [x for x in await pg.evaluate("window.__saved") if x["name"].endswith(".3dpfdb")][-1]["text"]
        await ctx.close()
        ctx, pg = await fresh(b)
        await pg.evaluate("t => window.__openQueue.push({name:'Materials database.3dpfdb', text:t})", backup)
        await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(300); d = pg.get_by_role("dialog")
        await d.get_by_role("button", name="Import DB").click(); await pg.wait_for_timeout(300)
        await pg.get_by_role("alertdialog").get_by_role("button", name="Import").click(); await pg.wait_for_timeout(300)
        db = {m["acronym"]: m for m in await dbcount(pg)}
        rec("backup restored on a new computer: own material and edited f come back", db.get("Backup test", {}).get("density") == 1.33 and db["Backup test"].get("functionality") == 2 and db["HDDA"]["functionality"] == 3, str(db.get("Backup test")))
        # Merge DB with a 1.1 file by hand
        await pg.evaluate("t => window.__openQueue.push({name:'3dpformulator_materialsdatabase.json', text:t})", V11TXT)
        await d.get_by_role("button", name="Merge DB").click(); await pg.wait_for_timeout(300)
        ad = pg.get_by_role("alertdialog"); t = await ad.inner_text()
        rec("Merge DB with the 1.1 file offers only the 3 new materials", "3 new materials" in t, t.replace("\n", " ")[:160])
        await ad.get_by_role("button", name="Merge").click(); await pg.wait_for_timeout(300)
        db = {m["acronym"]: m for m in await dbcount(pg)}
        rec("…and leaves everything else as it was", db["HDDA"]["density"] == 1.01 and db["HDDA"]["functionality"] == 3 and "MyResin" in db and db["MPDDA"]["mw"] == 198.22)
        # Import DB with the 1.1 file: updates values but keeps functionality, doesn't bring back the MPDDA typo
        await pg.evaluate("t => window.__openQueue.push({name:'old.json', text:t})", V11TXT)
        await d.get_by_role("button", name="Import DB").click(); await pg.wait_for_timeout(300); await pg.get_by_role("alertdialog").get_by_role("button", name="Import").click(); await pg.wait_for_timeout(300)
        db = {m["acronym"]: m for m in await dbcount(pg)}
        rec("Import DB with the 1.1 file takes your 1.1 values, keeps functionality, keeps the MPDDA fix", db["HDDA"]["density"] == 1.02 and db["HDDA"]["functionality"] == 3 and db["MPDDA"]["mw"] == 198.22, f'HDDA {db["HDDA"]}, MPDDA mw {db["MPDDA"]["mw"]}')
        rec("no page errors", not pg.errs, str(pg.errs[:2]))
        print("\nSUMMARY:", sum(1 for r in results if r[1]), "passed,", sum(1 for r in results if not r[1]), "failed")
asyncio.run(main())
