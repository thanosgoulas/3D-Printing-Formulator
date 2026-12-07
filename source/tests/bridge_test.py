import asyncio, json, re
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
BR0 = None
BR = open(ROOT / "desktop/resources/js/bridge.js").read()
DESK = (ROOT / "desktop/resources/index.html").as_uri()
FAKE = """
window.NL_PORT = 51791; window.__nl = {writes: [], opened: [], exited: 0, saveAnswer: 'C:/Users/T/Documents/report', openAnswer: [], readText: '', writeFail: null, readFail: null, ready: %s};
(function(){ const h = {};
 window.Neutralino = {
  init(){ if (__nl.ready) setTimeout(() => (h.ready||[]).forEach(f => f()), 50); },
  events: { on(e, f){ (h[e] = h[e] || []).push(f); }, fire(e){ (h[e]||[]).forEach(f => f()); } },
  os: { getPath: async () => 'C:/Users/T/Documents', showSaveDialog: async (t, o) => { __nl.lastSave = o; return __nl.saveAnswer; },
        showOpenDialog: async () => __nl.openAnswer, open: async (u) => { __nl.opened.push(u); } },
  filesystem: { writeBinaryFile: async (p, d) => { if (__nl.writeFail) throw __nl.writeFail; __nl.writes.push({p, n: d.byteLength, text: /\.(json|3dpf|3dpfdb)$/i.test(p) ? new TextDecoder().decode(d) : null}); },
                readFile: async (p) => { if (__nl.readFail) throw __nl.readFail; return __nl.readText; } },
  app: { exit(){ __nl.exited++; } } };
})();
"""
async def page(b, ready=True):
    ctx = await b.new_context(viewport={"width": 1360, "height": 860}); pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.add_init_script(FAKE % ("true" if ready else "false")); await pg.add_init_script(BR)
    await pg.goto(DESK); await pg.wait_for_timeout(400); pg.errs = errs; return ctx, pg
toasts = lambda pg: pg.locator("[data-sonner-toast]").all_inner_texts()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx, pg = await page(b)
        rec("desktop build loads with the bridge", await pg.evaluate("!!window.formulatorNative") and not pg.errs, str(pg.errs[:2]))
        await pg.locator("main button").filter(has_text=re.compile("example", re.I)).last.click(); await pg.wait_for_timeout(300)
        # PDF: missing extension gets added, filter is PDF, default folder is Documents
        await pg.keyboard.press("Control+p"); await pg.wait_for_timeout(600)
        w = await pg.evaluate("__nl.writes"); ls = await pg.evaluate("__nl.lastSave")
        rec("PDF save adds .pdf when the name has none", w and w[-1]["p"].endswith("report.pdf") and w[-1]["n"] > 10000, str(w[-1:]))
        rec("Save dialog starts in Documents with a PDF filter", ls["defaultPath"].startswith("C:/Users/T/Documents/") and ls["filters"][0]["extensions"] == ["pdf"], str(ls))
        # cancel
        await pg.evaluate("__nl.saveAnswer = ''"); n = len(w); await pg.keyboard.press("Control+p"); await pg.wait_for_timeout(500)
        rec("cancelling the Save dialog writes nothing and shows no error", len(await pg.evaluate("__nl.writes")) == n and not any("save" in x.lower() and "couldn" in x.lower() for x in await toasts(pg)))
        # locked file
        await pg.evaluate("__nl.saveAnswer = 'C:/x/locked.pdf'; __nl.writeFail = {code:'NE_FS_FILWRER', message:'Unable to write file: C:/x/locked.pdf'}")
        await pg.keyboard.press("Control+p"); await pg.wait_for_timeout(600)
        tt = " | ".join(await toasts(pg))
        rec("a locked/open PDF gives a clear message", "Couldn't save the file" in tt and "Acrobat" in tt, tt[:160])
        await pg.evaluate("__nl.writeFail = null; __nl.saveAnswer = 'C:/x/My recipe.3DPF'")
        # Save recipe natively
        await pg.keyboard.press("Control+s"); await pg.wait_for_timeout(200)
        dlg = pg.get_by_role("dialog"); await dlg.locator("input").fill("Bridge test"); await dlg.locator("input").press("Enter"); await pg.wait_for_timeout(500)
        w = await pg.evaluate("__nl.writes"); ok = w and w[-1]["p"] == "C:/x/My recipe.3DPF" and json.loads(w[-1]["text"])["recipe_name"] == "Bridge test"
        rec("recipe saved as JSON (upper-case extension kept, not doubled)", ok, str(w[-1:])[:160])
        # Open
        rec_json = json.dumps({"mode": "forward", "recipe_name": "x", "components": [{"name": "Al2O3", "density": 3.98, "input_mode": "Mass (g)", "value": 100, "ref_name": ""}, {"name": "HDDA", "density": 1.01, "input_mode": "Mass (g)", "value": 30, "ref_name": ""}]})
        await pg.evaluate(f"__nl.openAnswer = ['C:\\\\Users\\\\T\\\\Opened one.json']; __nl.readText = {json.dumps(rec_json)}")
        await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(500)
        rec("Open reads the chosen file (Windows backslash path)", await pg.locator("tbody tr").count() == 2 and "Opened one" in await pg.locator("body").inner_text())
        await pg.evaluate("__nl.openAnswer = []"); await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(300)
        rec("cancelling Open keeps the recipe", await pg.locator("tbody tr").count() == 2)
        await pg.evaluate("__nl.openAnswer = ['C:/gone.json']; __nl.readFail = {code:'NE_FS_FILRDER', message:'File not found'}")
        await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(400)
        tt = " | ".join(await toasts(pg))
        rec("an unreadable file gives a clear message", "Could not open the file" in tt and "File not found" in tt, tt[:160])
        await pg.evaluate("__nl.readFail = null")
        # links
        await pg.keyboard.press("F1"); await pg.wait_for_timeout(300)
        await pg.get_by_role("dialog").get_by_role("button", name=re.compile("About")).first.click(); await pg.wait_for_timeout(300)
        links = pg.get_by_role("dialog").locator("a[href^=http]")
        if await links.count():
            url = pg.url; await links.first.click(); await pg.wait_for_timeout(300)
            rec("Help links open in the user's browser, the app stays put", pg.url == url and len(await pg.evaluate("__nl.opened")) == 1, str(await pg.evaluate("__nl.opened")))
        else: rec("Help links present", False)
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)
        # close button: dirty → ask; Don't save → exit
        await add_row(pg, "TMPTA", None, 5); await pg.wait_for_timeout(200)
        await pg.evaluate("Neutralino.events.fire('windowClose')"); await pg.wait_for_timeout(300)
        ad = pg.get_by_role("alertdialog"); asked = await ad.count() == 1
        rec("window X with unsaved work asks first", asked and await pg.evaluate("__nl.exited") == 0)
        if asked: await ad.get_by_role("button", name="Don't save").click(); await pg.wait_for_timeout(300)
        rec("Don't save closes the app", await pg.evaluate("__nl.exited") == 1)
        prevented = await pg.evaluate("""() => { const r = {}; for (const [n, o] of [["F5", {key:"F5"}], ["Ctrl+R", {key:"r", ctrlKey:true}], ["Alt+Left", {key:"ArrowLeft", altKey:true}], ["Ctrl+F", {key:"f", ctrlKey:true}], ["Ctrl+P", {key:"p", ctrlKey:true}], ["plain a", {key:"a"}]]) {
            const e = new KeyboardEvent("keydown", {...o, bubbles:true, cancelable:true}); document.body.dispatchEvent(e); r[n] = e.defaultPrevented; } return r; }""")
        rec("reload/back/find keys are blocked, normal typing isn't", all(prevented[k] for k in ["F5", "Ctrl+R", "Alt+Left", "Ctrl+F", "Ctrl+P"]) and not prevented["plain a"], str(prevented))
        cm = await pg.evaluate("""() => { const t = (el) => { const e = new MouseEvent("contextmenu", {bubbles:true, cancelable:true}); el.dispatchEvent(e); return e.defaultPrevented; };
            return { page: t(document.querySelector("main")), input: t(document.querySelector("#recipe-name")) }; }""")
        rec("no browser right-click menu on the page; text boxes keep theirs", cm["page"] and not cm["input"], str(cm))
        # Ctrl+P while a dialog is open must not reach the browser either
        await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(300)
        pp = await pg.evaluate("""() => { const e = new KeyboardEvent("keydown", {key:"p", ctrlKey:true, bubbles:true, cancelable:true}); document.activeElement.dispatchEvent(e); return e.defaultPrevented; }""")
        rec("Ctrl+P / Ctrl+S inside a dialog don't open the browser's print/save", pp)
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        # drag and drop a recipe file onto the window
        await pg.evaluate("""(txt) => { const dt = new DataTransfer(); dt.items.add(new File([txt], "Dropped recipe.json", {type: "application/json"}));
            window.dispatchEvent(new DragEvent("dragover", {dataTransfer: dt, bubbles:true, cancelable:true})); window.dispatchEvent(new DragEvent("drop", {dataTransfer: dt, bubbles:true, cancelable:true})); }""", rec_json)
        await pg.wait_for_timeout(500)
        if await pg.get_by_role("alertdialog").count(): await pg.get_by_role("alertdialog").get_by_role("button", name="Don't save").click(); await pg.wait_for_timeout(400)
        rec("dropping a recipe file on the window opens it", await pg.locator("#recipe-name").input_value() == "Dropped recipe" and await pg.locator("tbody tr").count() == 2, await pg.locator("#recipe-name").input_value())
        await pg.evaluate("""() => { const dt = new DataTransfer(); dt.items.add(new File(["hello"], "notes.txt")); window.dispatchEvent(new DragEvent("drop", {dataTransfer: dt, bubbles:true, cancelable:true})); }""")
        await pg.wait_for_timeout(300)
        rec("dropping some other file just says it isn't a recipe", "not a Formulator recipe" in " ".join(await toasts(pg)))
        rec("no page errors (bridge)", not pg.errs, str(pg.errs[:3]))
        await pg.wait_for_timeout(max(0, 16500 - int(await pg.evaluate("performance.now()"))))
        rec("a working window never shows the 'not working' warning", not any("isn't working" in x for x in await toasts(pg)))
        await ctx.close()
        # helper never connects
        ctx, pg = await page(b, ready=False)
        # the app waits up to 6 s for its data files, then starts with the browser's copy
        await pg.locator("main button").filter(has_text=re.compile("example", re.I)).last.click(timeout=15000); await pg.wait_for_timeout(300)
        await pg.keyboard.press("Control+p"); await pg.wait_for_timeout(max(500, 15800 - int(await pg.evaluate("performance.now()"))))
        tt = " | ".join(await toasts(pg))
        rec("if the native helper never starts, Save fails with a message instead of hanging", "Couldn't save the file" in tt, tt[:200])
        rec("…and a lasting warning tells the user what to do", "isn't working in this window" in tt and "Close every copy" in tt, tt[:200])
        await pg.evaluate("Neutralino.events.fire('windowClose')"); await pg.wait_for_timeout(300)
        rec("closing still works without the helper", await pg.evaluate("__nl.exited") == 1)
        # what Neutralino does when it can't connect (e.g. a second copy on the same port): it replaces the page with a code
        await pg.evaluate("""() => { document.body.replaceChildren(); const d = document.createElement('div'); d.innerHTML = '<code>NE_CL_IVCTOKN</code>: Neutralinojs application cannot connect with the framework core using <code>NL_TOKEN</code>.'; document.body.appendChild(d); }""")
        await pg.wait_for_timeout(200); body = await pg.locator("body").inner_text()
        rec("a failed connection shows a plain explanation instead of Neutralino's error code", "could not start properly" in body and "Task Manager" in body and "NE_CL_IVCTOKN" in body, body[:160].replace("\n", " "))
        await ctx.close()
        print(f"\nSUMMARY: {sum(r[1] for r in results)} passed, {sum(not r[1] for r in results)} failed")
asyncio.run(main())
