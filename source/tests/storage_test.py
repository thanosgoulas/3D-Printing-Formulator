# Windows app data files: %APPDATA%\3DPF\materials.3dpfdb, settings.json, saved-recipes.json, current-recipe.json.
# Uses the real bridge.js with a simulated Neutralino and an in-memory disk that survives "restarts".
import asyncio, re, json
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
BR = open(ROOT / "desktop/resources/js/bridge.js").read()
DESK = (ROOT / "desktop/resources/index.html").as_uri()
FAKE = """window.NL_PORT = 1; (function(){ const h = {};
 const disk = window.__seedDisk || {}; const persist = () => {};
 window.__disk = disk; window.__nl = { exited: 0, dialogs: [], saveAnswer: '' };
 window.Neutralino = { init(){ setTimeout(() => (h.ready||[]).forEach(f => f()), 20); }, events: { on(e, f){ (h[e] = h[e] || []).push(f); }, fire(e){ (h[e]||[]).forEach(f => f()); } },
  os: { getEnv: async (k) => k === 'APPDATA' ? 'C:\\\\Users\\\\T\\\\AppData\\\\Roaming' : '', getPath: async () => 'C:/D',
        showSaveDialog: async (t, o) => { __nl.dialogs.push(o); return __nl.saveAnswer; }, showOpenDialog: async (t, o) => { __nl.dialogs.push(o); return []; }, open: async () => {} },
  filesystem: {
    createDirectory: async (p) => { if (disk['dir:' + p]) throw {code:'NE_FS_DIRCRER'}; disk['dir:' + p] = 1; persist(); },
    readFile: async (p) => { if (!(p in disk)) throw {code:'NE_FS_FILRDER'}; return disk[p]; },
    writeFile: async (p, t) => { await new Promise(r => setTimeout(r, 40)); disk[p] = t; persist(); },
    writeBinaryFile: async (p, d) => { disk[p] = '[binary]'; persist(); },
    move: async (a, b) => { disk[b] = disk[a]; delete disk[a]; persist(); },
    remove: async (p) => { delete disk[p]; persist(); } },
  app: { exit(){ window.__nl.exited++; } } }; })();"""
D = r"C:\Users\T\AppData\Roaming\3DPF" + "\\"
DISK = {}
async def start(ctx):
    pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.add_init_script(f"window.__seedDisk = {json.dumps(DISK)};"); await pg.add_init_script(FAKE); await pg.add_init_script(BR)
    await pg.goto(DESK); await pg.wait_for_timeout(900); pg.errs = errs; return pg
async def disk(pg):
    d = await pg.evaluate("window.__disk"); DISK.clear(); DISK.update(d); return d
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 1360, "height": 860})
        # existing browser-storage data (an earlier test build) is carried into files on first start
        pg = await start(ctx)
        await pg.evaluate("""() => { localStorage.setItem('3dpf.settings.v1', JSON.stringify({font_scale:'Large', high_contrast:true}));
                                     localStorage.setItem('3dpf.recipes.v1', JSON.stringify({'Old one': {mode:'forward', components:[]}})); }""")
        await pg.close()
        pg = await start(ctx); dk = await disk(pg)
        rec("first start writes settings and saved recipes into %APPDATA%\\3DPF", D + "settings.json" in dk and "Large" in dk[D + "settings.json"] and "Old one" in dk.get(D + "saved-recipes.json", ""), str([k for k in dk if not k.startswith("dir:")]))
        rec("the 3DPF folder is created", ("dir:" + D[:-1]) in dk)
        # a database change is written to materials.3dpfdb (readable JSON)
        await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(300); d = pg.get_by_role("dialog"); inp = d.locator("input")
        await inp.nth(1).fill("FileTest"); await inp.nth(3).fill("1.23"); await d.get_by_role("button", name="Add / Update").click(); await pg.wait_for_timeout(400)
        dk = await disk(pg); dbtxt = dk.get(D + "materials.3dpfdb", "")
        rec("adding a material updates materials.3dpfdb", '"FileTest"' in dbtxt and "\n" in dbtxt and not any(k.endswith(".saving") for k in dk), dbtxt[:80].replace("\n", " "))
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)
        # restart with the browser's copy wiped: everything comes back from the files
        await disk(pg); await pg.evaluate("localStorage.clear()"); await pg.close()
        pg = await start(ctx)
        await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(300); d = pg.get_by_role("dialog"); await d.locator("input").first.fill("FileTest"); await pg.wait_for_timeout(200)
        rec("after a restart (browser copy wiped) the database comes back from materials.3dpfdb", "1.230" in await d.locator("tbody tr").first.inner_text())
        rec("…and so do settings", await pg.evaluate("getComputedStyle(document.documentElement).fontSize") == "17.5px" and await pg.evaluate("document.documentElement.classList.contains('dark')"))
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)
        # a damaged database file is kept aside and the app still starts
        await disk(pg); DISK[D + "materials.3dpfdb"] = "{not json"
        await pg.close(); pg = await start(ctx); await pg.wait_for_timeout(300); dk = await disk(pg)
        rec("a damaged materials.3dpfdb is kept as .damaged and replaced by a good copy", dk.get(D + "materials.3dpfdb.damaged") == "{not json" and dk.get(D + "materials.3dpfdb", "").lstrip().startswith("[") and not pg.errs, str(pg.errs[:2]))
        # file types in the dialogs
        await pg.locator("main button").filter(has_text=re.compile("example", re.I)).last.click(); await pg.wait_for_timeout(300)
        await pg.evaluate("__nl.saveAnswer = 'C:/Users/T/Documents/My batch'")
        await pg.keyboard.press("Control+s"); await pg.wait_for_timeout(250); await pg.keyboard.type("My batch"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(500)
        dk = await disk(pg); dl = await pg.evaluate("__nl.dialogs")
        rec("Save offers a .3dpf recipe file and adds the extension", "C:/Users/T/Documents/My batch.3dpf" in dk and dl[-1]["filters"][0]["extensions"] == ["3dpf"], str(dl[-1]))
        await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(300); dl = await pg.evaluate("__nl.dialogs")
        rec("Open accepts .3dpf and older .json recipes", dl[-1]["filters"][0]["extensions"] == ["3dpf", "json"], str(dl[-1]))
        await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(300); d = pg.get_by_role("dialog")
        await pg.evaluate("__nl.saveAnswer = 'C:/Users/T/Documents/Materials database.3dpfdb'")
        await d.get_by_role("button", name="Export DB").click(); await pg.wait_for_timeout(400); dl = await pg.evaluate("__nl.dialogs")
        rec("Export DB saves a .3dpfdb file", dl[-1]["defaultPath"].endswith("Materials database.3dpfdb") and dl[-1]["filters"][0]["extensions"] == ["3dpfdb"], str(dl[-1]))
        await d.get_by_role("button", name="Import DB").click(); await pg.wait_for_timeout(300); dl = await pg.evaluate("__nl.dialogs")
        rec("Import DB accepts .3dpfdb and older .json databases", dl[-1]["filters"][0]["extensions"] == ["3dpfdb", "json"], str(dl[-1]))
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        # dropping a database file onto the window explains what to do
        await pg.evaluate("""() => { const dt = new DataTransfer(); dt.items.add(new File(["[]"], "Materials database.3dpfdb")); window.dispatchEvent(new DragEvent("drop", {dataTransfer: dt, bubbles:true, cancelable:true})); }""")
        await pg.wait_for_timeout(300)
        rec("dropping a .3dpfdb file says to use Import DB", "materials database file" in " ".join(await pg.locator("[data-sonner-toast]").all_inner_texts()))
        # closing waits for pending writes
        await pg.keyboard.press("Control+,"); await pg.wait_for_timeout(300); await pg.get_by_role("dialog").get_by_role("switch").nth(0).click()
        await pg.get_by_role("dialog").get_by_role("button", name="OK").click()
        early = await pg.evaluate("() => { Neutralino.events.fire('windowClose'); return window.__nl.exited; }"); await pg.wait_for_timeout(600)
        ad = pg.get_by_role("alertdialog")
        if await ad.count(): await ad.get_by_role("button", name="Don't save").click(); await pg.wait_for_timeout(600)
        dk = await disk(pg)
        rec("closing the window finishes writing the data files first", early == 0 and await pg.evaluate("__nl.exited") == 1 and '"colorblind_mode": true' in dk.get(D + "settings.json", ""), f"exited early={early}")
        rec("no page errors", not pg.errs, str(pg.errs[:3]))
        # hand-edited or damaged settings / saved-recipe files never stop the app from starting
        await disk(pg)
        for txt in ['{"font_scale": "Huge", "language": "xx", "high_contrast": "yes"}', '[1,2,3]', '"just text"', 'null']:
            DISK[D + "settings.json"] = txt; DISK[D + "saved-recipes.json"] = '{"Bad": {"mode": "forward"}, "": 5, "Good": {"savedAt": 1, "data": {"components": []}}}'
            p2 = await start(ctx); body = await p2.locator("body").inner_text()
            rec(f"starts normally with settings.json = {txt[:30]}", "Something went wrong" not in body and not p2.errs and await p2.evaluate("getComputedStyle(document.documentElement).fontSize") == "16px", str(p2.errs[:2]))
            await p2.close()
        print("\nSUMMARY:", sum(1 for r in results if r[1]), "passed,", sum(1 for r in results if not r[1]), "failed")
asyncio.run(main())
