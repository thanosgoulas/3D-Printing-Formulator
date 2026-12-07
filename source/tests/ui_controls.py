# Exercises every control in the app and checks the outcome.
import asyncio, re, json
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
def openbtn(pg): return pg.locator("header button").filter(has=pg.locator("svg.lucide-folder-open"))
def exportbtn(pg): return pg.locator("header button").filter(has=pg.locator("svg.lucide-share-2"))
async def example(pg):
    await pg.locator("main button").filter(has_text=re.compile("example", re.I)).last.click(); await pg.wait_for_timeout(300)

async def open_settings(pg):
    # wait for any closing dialog (and its fade-out overlay) to be fully gone first
    await pg.wait_for_function("!document.querySelector('[data-slot=dialog-overlay]')", timeout=10000)
    await pg.keyboard.press("Control+,")
    await pg.get_by_role("dialog").wait_for(state="visible")
    await pg.wait_for_timeout(250)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx, pg = await fresh(b); await ctx.grant_permissions(["clipboard-read", "clipboard-write"])
        await example(pg)
        # Export menu
        await exportbtn(pg).click(); await pg.get_by_role("menuitem", name="Copy results table").click(); await pg.wait_for_timeout(300)
        clip = await pg.evaluate("navigator.clipboard.readText()")
        rec("Copy results table puts a tab-separated table on the clipboard", "\t" in clip and "HDDA" in clip and "TOTAL" in clip, clip.split("\n")[0][:80])
        await exportbtn(pg).click(); href = await pg.get_by_role("menuitem", name=re.compile("Email")).get_attribute("href"); await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        rec("Email link carries the results", href.startswith("mailto:") and "HDDA" in href and len(href) < 2000, f"{len(href)} chars")
        # Save → library → open from library → delete from library
        await pg.keyboard.press("Control+s"); await pg.wait_for_timeout(250); await pg.keyboard.type("Lib test"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(400)
        dlgs = await pg.evaluate("[...document.querySelectorAll('[role=dialog][data-state=open],[role=alertdialog][data-state=open]')].map(e=>e.innerText.slice(0,80))")
        rec("Save dialog closes after Enter", not dlgs, str(dlgs))
        await pg.keyboard.press("Control+n"); await pg.wait_for_timeout(300)
        dlgs = await pg.evaluate("[...document.querySelectorAll('[role=dialog][data-state=open],[role=alertdialog][data-state=open]')].map(e=>e.innerText.slice(0,80))")
        rec("New right after saving doesn't ask to save again", not dlgs, str(dlgs))
        if dlgs: await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        await openbtn(pg).click(); await pg.wait_for_timeout(250)
        await pg.get_by_role("menuitem").filter(has_text="Lib test").click(); await pg.wait_for_timeout(400)
        rec("saved recipe re-opens from the Open list", await pg.locator("#recipe-name").input_value() == "Lib test" and await pg.locator("tbody tr").count() == 4)
        await openbtn(pg).click(); await pg.wait_for_timeout(250)
        await pg.get_by_role("button", name="Delete Lib test").click(); await pg.wait_for_timeout(300)
        asked = await pg.get_by_role("alertdialog").count() == 1
        rec("deleting a saved recipe from the list asks first", asked)
        if asked: await pg.get_by_role("alertdialog").get_by_role("button", name="Delete").click(); await pg.wait_for_timeout(300)
        await pg.keyboard.press("Escape"); await openbtn(pg).click(); await pg.wait_for_timeout(250)
        rec("…and then removes it", await pg.get_by_role("menuitem").filter(has_text="Lib test").count() == 0); await pg.keyboard.press("Escape")
        # Row menu ends
        await pg.locator("tbody tr").first.locator("td").last.get_by_role("button").click(); await pg.wait_for_timeout(200)
        rec("Move up is disabled on the first row", await pg.get_by_role("menuitem", name="Move up").get_attribute("data-disabled") is not None); await pg.keyboard.press("Escape")
        await pg.locator("tbody tr").last.locator("td").last.get_by_role("button").click(); await pg.wait_for_timeout(200)
        rec("Move down is disabled on the last row", await pg.get_by_role("menuitem", name="Move down").get_attribute("data-disabled") is not None); await pg.keyboard.press("Escape")
        # Target edge values
        tgt = pg.get_by_label("Target value"); outs = {}
        for v in ["", "abc", "0", "100", "-5", "99.99", "0.01", "45,5", "1e2", " 45 "]:
            await tgt.fill(v); await pg.wait_for_timeout(120); outs[v] = (await stat(pg, "Primary loading")) or (await pg.locator("main").inner_text()).split("\n")[-1][:40]
        rec("odd target values never crash or show NaN", not pg.errs and not any("NaN" in str(x) or "Infinity" in str(x) for x in outs.values()), json.dumps(outs, ensure_ascii=False)[:300])
        await tgt.fill("45")
        # wt.% target and Primary by volume
        await pg.get_by_role("combobox", name="Target").click(); await pg.get_by_role("option", name="wt.%").click(); await pg.wait_for_timeout(200)
        rec("wt.% target is hit", (await stat(pg, "Primary loading") or "").startswith("45.00 wt.%"), await stat(pg, "Primary loading"))
        await pg.get_by_role("combobox", name="Of / basis").click(); await pg.get_by_role("option", name="by volume").click(); await pg.wait_for_timeout(200)
        t = await table(pg); rec("Primary by volume: 200 cm³ of Al2O3 = 796.00 g", t[0]["vol"] == "200.00" and t[0]["mass"] == "796.00", str(t[0]))
        # Settings: colour-blind, large targets, confirm off, apply/cancel/restore
        await open_settings(pg); d = pg.get_by_role("dialog")
        sw = d.get_by_role("switch")
        await sw.nth(0).click(); await d.get_by_role("button", name="Cancel").click(); await pg.wait_for_timeout(200)
        rec("Cancel in Settings discards changes", not await pg.evaluate("document.documentElement.classList.contains('cb')"))
        await open_settings(pg); d = pg.get_by_role("dialog"); sw = d.get_by_role("switch")
        await sw.nth(0).click(); await sw.nth(2).click(); await sw.nth(1).click(); await d.get_by_role("button", name="Apply").click(); await pg.wait_for_timeout(200)
        cls = await pg.evaluate("document.documentElement.className")
        rec("Apply turns on colour-blind palette and larger targets, dialog stays open", "cb" in cls and "lt" in cls and await d.count() == 1, cls)
        await d.get_by_role("button", name="OK").click(); await pg.wait_for_timeout(200)
        n0 = await pg.locator("tbody tr").count()
        await pg.locator("tbody tr").last.locator("td").last.get_by_role("button").click(); await pg.get_by_role("menuitem", name="Remove").click(); await pg.wait_for_timeout(250)
        rec("with 'Confirm before removing' off, Remove is immediate", await pg.locator("tbody tr").count() == n0 - 1 and not await pg.get_by_role("alertdialog").count())
        await pg.screenshot(path=f"{OUT}/cb_large.png")
        await open_settings(pg); d = pg.get_by_role("dialog")
        await d.get_by_role("button", name="Restore defaults").click(); await d.get_by_role("button", name="OK").click(); await pg.wait_for_timeout(200)
        cls = await pg.evaluate("document.documentElement.className")
        rec("Restore defaults turns everything back", "cb" not in cls.split() and "lt" not in cls.split(), cls)
        # every language via Settings, then back to English
        bad = []
        for lang in ["Ελληνικά", "Français", "Deutsch", "Español", "Italiano", "Nederlands", "中文", "日本語", "한국어", "हिन्दी", "English"]:
            await open_settings(pg); d = pg.get_by_role("dialog")
            await d.get_by_role("combobox").first.click(); await pg.wait_for_timeout(150)
            opt = pg.get_by_role("option").filter(has_text=lang)
            if not await opt.count(): bad.append(f"no {lang}"); await pg.keyboard.press("Escape"); await pg.keyboard.press("Escape"); continue
            await opt.first.click(); await pg.wait_for_timeout(150)
            await d.locator("button").last.click(); await pg.wait_for_timeout(250)
        rec("switching through every language from Settings works and returns to English", not bad and "Inverse Solver" in await pg.locator("body").inner_text() and not pg.errs, str(bad))
        # Help: every section
        await pg.keyboard.press("F1"); await pg.wait_for_timeout(300); hd = pg.get_by_role("dialog")
        secs = hd.locator("nav button, aside button"); n = await secs.count(); seen = set()
        for i in range(n):
            await secs.nth(i).click(); await pg.wait_for_timeout(150); seen.add((await hd.locator("h2, h1").last.inner_text())[:30])
        katex_err = await hd.locator(".katex-error").count()
        rec(f"Help: all {n} sections open, formulas render", n >= 8 and len(seen) >= n - 1 and katex_err == 0 and not pg.errs, f"{sorted(seen)}, katex errors {katex_err}")
        await pg.keyboard.press("Escape")
        # sidebar, dark switch, text size shortcuts
        await pg.get_by_role("button", name="Forward Formulator").first.click(); await pg.wait_for_timeout(200)
        rec("sidebar switches to Forward Formulator", "Forward Formulator" in await pg.locator("main h1").inner_text())
        await pg.get_by_role("switch").first.click(); await pg.wait_for_timeout(150)
        rec("dark switch in the sidebar works", await pg.evaluate("document.documentElement.classList.contains('dark')"))
        fs = []
        for k in ["Control+=", "Control+=", "Control+=", "Control+=", "Control+-", "Control+-", "Control+-", "Control+-", "Control+-", "Control+0"]:
            await pg.keyboard.press(k); await pg.wait_for_timeout(80); fs.append(await pg.evaluate("getComputedStyle(document.documentElement).fontSize"))
        rec("text size shortcuts stay within Small–Extra large and Ctrl+0 resets", fs[3] == "19px" and min(float(x[:-2]) for x in fs) == 14 and fs[-1] == "16px", str(fs))
        rec("no page errors (controls)", not pg.errs, str(pg.errs[:3]))
        await ctx.close()

        # Forward formulator: every input mode at once
        ctx, pg = await fresh(b); await pg.keyboard.press("Control+2"); await pg.wait_for_timeout(200)
        comps = [{"name": "Al2O3", "density": 3.98, "input_mode": "Mass (g)", "value": 100, "ref_name": ""},
                 {"name": "HDDA", "density": 1.01, "input_mode": "Volume (cm3)", "value": 40, "ref_name": ""},
                 {"name": "DISPERBYK-111", "density": 1.16, "input_mode": "wt.% to Reference", "value": 2, "ref_name": "Al2O3"},
                 {"name": "TMPTA", "density": 1.109, "input_mode": "vol.% to Reference", "value": 25, "ref_name": "HDDA"},
                 {"name": "BAPO", "density": 1.19, "input_mode": "wt.% of Total", "value": 0.5, "ref_name": ""},
                 {"name": "PEG200", "density": 1.124, "input_mode": "vol.% of Total", "value": 5, "ref_name": ""}]
        await pg.evaluate("t => window.__openQueue.push({name:'f.json', text:t})", json.dumps({"mode": "forward", "components": comps}))
        await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(500)
        t = await table(pg); by = {r["name"]: r for r in t}
        ok = by["Al2O3"]["mass"] == "100.00" and by["HDDA"]["vol"] == "40.00" and by["DISPERBYK-111"]["mass"] == "2.00" and abs(float(by["TMPTA"]["vol"]) - 10) < 0.01 and by["BAPO"]["wt"] == "0.49" and by["PEG200"]["vp"] == "4.96"
        rec("forward: all six input modes together match v1.1 (mixing wt.% and vol.% of Total is approximate, as in v1.1)", ok, str({k: (v["mass"], v["vol"], v["wt"], v["vp"]) for k, v in by.items()}))
        rec("no page errors (forward)", not pg.errs, str(pg.errs[:3]))
        await ctx.close()
        print("\nSUMMARY:", sum(1 for r in results if r[1]), "passed,", sum(1 for r in results if not r[1]), "failed")
asyncio.run(main())
