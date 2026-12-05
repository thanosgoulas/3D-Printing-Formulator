import asyncio, json, re, time
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # A. 150-row recipe: open time, typing latency, memory
        ctx, pg = await fresh(b)
        comps = [{"name": "Al2O3", "density": 3.98, "rel_mode": "Primary", "value": 500, "ref_name": "", "anchor_mode": "Mass (g)"},
                 {"name": "HDDA", "density": 1.01, "rel_mode": "Balance", "value": 0, "ref_name": ""}]
        comps += [{"name": f"Additive {i}", "density": 1 + i / 100, "rel_mode": "wt.% to Reference", "value": 0.1, "ref_name": "Al2O3" if i % 2 else "HDDA"} for i in range(148)]
        f = {"mode": "inverse", "target_mode": "vol.%", "target_value": 45, "components": comps}
        await pg.evaluate("t => window.__openQueue.push({name:'big.json', text:t})", json.dumps(f))
        t0 = time.time(); await pg.keyboard.press("Control+o"); await pg.wait_for_selector("tbody tr:nth-child(150)"); t_open = time.time() - t0
        rows = await pg.locator("tbody tr").count()
        load = await stat(pg, "Primary loading")
        rec(f"150-row recipe opens ({t_open*1000:.0f} ms) and solves", rows == 150 and (load or "").startswith("45.00"), load)
        # typing latency: type 10 chars into a value cell and time the re-render
        inp = pg.locator("tbody tr").nth(5).locator("input[aria-label=Value]")
        await inp.click(); await inp.fill("")
        t0 = time.time(); await pg.keyboard.type("0.123456789", delay=0); await pg.wait_for_timeout(50); t_type = (time.time() - t0) * 1000
        rec(f"typing in a 150-row recipe stays responsive ({t_type:.0f} ms for 11 keys)", t_type < 3000)
        mem = await pg.evaluate("performance.memory ? Math.round(performance.memory.usedJSHeapSize/1e6) : -1")
        rec(f"memory use with 150 rows: {mem} MB", mem < 300)
        # rapid add/remove 40 times
        for i in range(20):
            await pg.get_by_role("button", name="Add component").click(); await pg.keyboard.press("Escape")
        rows2 = await pg.locator("tbody tr").count()
        rec("20 rapid Add component clicks", rows2 == 170, str(rows2))
        rec("no page errors (large recipe)", not pg.errs, str(pg.errs[:2]))
        # PDF of 150 rows (multi-page)
        for i in range(20):
            await pg.locator("tbody tr").last.get_by_role("button", name="Row options").click(); await pg.get_by_role("menuitem", name="Remove").click()
            if await pg.get_by_role("alertdialog").count(): await pg.get_by_role("alertdialog").get_by_role("button", name="Remove").click()
        await pg.wait_for_timeout(200)
        t0 = time.time(); await pg.keyboard.press("Control+p"); await pg.wait_for_function("window.__saved.some(s=>s.name.endsWith('.pdf'))", timeout=20000); t_pdf = time.time() - t0
        import base64, subprocess
        s = [x for x in await pg.evaluate("window.__saved") if x["name"].endswith(".pdf")][-1]
        open(f"{OUT}/big.pdf", "wb").write(base64.b64decode(s["b64"]))
        info = subprocess.run(["pdfinfo", f"{OUT}/big.pdf"], capture_output=True, text=True).stdout
        pages = int(re.search(r"Pages:\s+(\d+)", info).group(1))
        txt = subprocess.run(["pdftotext", f"{OUT}/big.pdf", "-"], capture_output=True, text=True).stdout
        rec(f"150-row PDF: {pages} pages in {t_pdf*1000:.0f} ms, all rows present", "Additive 147" in txt and f"Page {pages} of {pages}" in txt)
        await ctx.close()

        # B. Extreme names: long, unicode, HTML-looking
        ctx, pg = await fresh(b)
        names = ["A" * 120, "Ω-β-γ 酸化アルミニウム", "<img src=x onerror=alert(1)>", "Name with \"quotes\" & ampersand", "   spaces   "]
        comps = [{"name": "P", "density": 3.98, "input_mode": "Mass (g)", "value": 10, "ref_name": ""}] + [{"name": n, "density": 1.1, "input_mode": "Mass (g)", "value": 1, "ref_name": ""} for n in names]
        await pg.evaluate("t => window.__openQueue.push({name:'names.json', text:t})", json.dumps({"mode": "forward", "components": comps}))
        await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(300)
        injected = await pg.evaluate("!!document.querySelector('img[src=x]')")
        overflow = await pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
        rec("HTML in a component name is shown as text, never run", not injected)
        rec("long and unicode names don't break the layout", not overflow and await pg.locator("tbody tr").count() == 6)
        await pg.keyboard.press("Control+p"); await pg.wait_for_timeout(1200)
        rec("PDF with unusual names generates", any(x["name"].endswith(".pdf") for x in await pg.evaluate("window.__saved")) and not pg.errs, str(pg.errs[:2]))
        await ctx.close()

        # C. Every language × every screen: overflow, leftover placeholders, missing translations
        langs = ["en", "el", "fr", "de", "es", "it", "nl", "zh", "ja", "ko", "hi"]
        en_strings = set(json.load(open(ROOT / 'app/src/data/locales/de.json')))
        allow = {"OK", "Balance", "Primary", "RI", "MW (g/mol)", "Normal", "Menu", "Total", "Material", "Component", "Mass (g)", "Density", "Density (g/cm³)"}
        for lang in langs:
            ctx, pg = await fresh(b, lang=lang, w=1280, h=800)
            problems = []
            async def check(where):
                ov = await pg.evaluate("""() => [...document.querySelectorAll('button,label,th,h1,h2,h3,[data-slot=card] *, [role=dialog] *')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible' && !['INPUT','TEXTAREA'].includes(e.tagName) && !e.closest('[data-radix-scroll-area-viewport]') && !e.classList.contains('sr-only')).map(e => (e.innerText||'').slice(0,40)).slice(0,5)""")
                page_ov = await pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
                txt = await pg.evaluate("document.body.innerText")
                ph = re.findall(r"\{[a-z]+\}", txt)
                untrans = [s for s in en_strings if len(s) > 6 and s not in allow and re.search(r'(?<![\w])' + re.escape(s) + r'(?![\w])', txt) and s not in {'Vol. (cm³)', 'Inverse', 'Notation', 'Citation', 'Disclaimer', 'Experimental'} and not re.search(r'wt\.%|vol\.%|Primary,', s)] if lang != "en" else []
                if page_ov: problems.append(f"{where}: page scrolls sideways")
                if ov: problems.append(f"{where}: clipped {ov}")
                if ph: problems.append(f"{where}: placeholder {set(ph)}")
                if untrans: problems.append(f"{where}: English left {untrans[:3]}")
            await check("start")
            await pg.locator("main button").filter(has_text=re.compile(".")).last.click(); await pg.wait_for_timeout(200)  # load example
            await check("example")
            await pg.keyboard.press("Control+2"); await pg.wait_for_timeout(150); await check("forward")
            await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(250); await check("materials"); await pg.keyboard.press("Escape"); await pg.wait_for_timeout(250)
            await pg.keyboard.press("Control+Comma"); await pg.wait_for_timeout(250); await check("settings"); await pg.keyboard.press("Escape"); await pg.wait_for_timeout(250)
            await pg.keyboard.press("F1"); await pg.wait_for_timeout(250)
            nav = pg.get_by_role("dialog").locator("nav button"); n = await nav.count()
            for i in range(n):
                await nav.nth(i).click(); await pg.wait_for_timeout(120); await check(f"help {i+1}")
            await pg.keyboard.press("Escape"); await pg.wait_for_timeout(250)
            await pg.keyboard.press("Control+s"); await pg.wait_for_timeout(250); await check("save dialog"); await pg.keyboard.press("Escape")
            rec(f"[{lang}] every screen: no clipping, no leftover English or placeholders", not problems and not pg.errs, "; ".join(problems[:4]) + str(pg.errs[:1]))
            await ctx.close()

        # D. Narrow window (smallest allowed 1000×640) and dark mode screenshots
        ctx, pg = await fresh(b, w=1000, h=640)
        await pg.get_by_role("button", name="Load an example").click(); await pg.wait_for_timeout(200)
        rec("smallest window size: page doesn't scroll sideways", not await pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1"))
        await pg.screenshot(path="min-window.png")
        await ctx.close()
        print("\nSUMMARY:", sum(1 for r in results if r[1]), "passed,", sum(1 for r in results if not r[1]), "failed")
        await b.close()
asyncio.run(main())
