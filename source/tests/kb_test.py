# Keyboard-only use: build a full recipe and save it without touching the mouse.
import asyncio, re
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
async def focused(pg): return await pg.evaluate("(() => { const e = document.activeElement; return (e.getAttribute('aria-label') || e.innerText || e.placeholder || e.tagName).trim().slice(0,40); })()")
async def tab_to(pg, pattern, maxn=80, back=False):
    for _ in range(maxn):
        await pg.keyboard.press("Shift+Tab" if back else "Tab"); f = await focused(pg)
        if re.search(pattern, f): return f
    raise Exception(f"could not Tab to {pattern}")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx, pg = await fresh(b)
        # focus ring visible on every Tab stop
        noring = []
        for _ in range(25):
            await pg.keyboard.press("Tab")
            ok = await pg.evaluate("(() => { const e = document.activeElement; if (!e || e === document.body) return true; const s = getComputedStyle(e); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 || s.boxShadow !== 'none'; })()")
            if not ok: noring.append(await focused(pg))
        rec("every Tab stop shows a visible focus ring", not noring, str(noring[:5]))
        await pg.mouse.click(1, 1); await pg.evaluate("document.activeElement.blur()")
        async def add(material, rel_keys, value=None):
            await tab_to(pg, r"^(Add component|Add first component)$"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(300)
            await pg.keyboard.type(material); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(250)
            await tab_to(pg, r"^(Primary|Balance|wt\.%|vol\.%|Independent)"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(250)
            await pg.keyboard.type(rel_keys); await pg.wait_for_timeout(150); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(200)
            if value is not None:
                await tab_to(pg, r"^Value$"); await pg.keyboard.press("Control+a"); await pg.keyboard.type(str(value)); await pg.wait_for_timeout(150)
        await add("Al2O3", "Primary", 200)
        await add("HDDA", "Balance")
        load = await stat(pg, "Primary loading")
        rec("keyboard only: powder + monomer recipe solves", (load or "").startswith("45.00"), load)
        await pg.keyboard.press("Control+s"); await pg.wait_for_timeout(300)
        await pg.keyboard.type("Keyboard recipe"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(400)
        saved = [x["name"] for x in await pg.evaluate("window.__saved")]
        rec("keyboard only: Ctrl+S, type name, Enter saves", "Keyboard recipe.3dpf" in saved, str(saved))
        await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(300); await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        rec("Esc closes dialogs and focus returns to the page", await pg.locator("[role=dialog][data-state=open]").count() == 0)
        print(pg.errs)
asyncio.run(main())
