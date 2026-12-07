import asyncio, re
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
async def heap(pg, cdp):
    await cdp.send("HeapProfiler.collectGarbage"); await pg.wait_for_timeout(200)
    return round(await pg.evaluate("performance.memory.usedJSHeapSize") / 1e6, 1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--enable-precise-memory-info"]); ctx, pg = await fresh(b); cdp = await ctx.new_cdp_session(pg)
        await pg.locator("main button").filter(has_text=re.compile("example", re.I)).last.click(); await pg.wait_for_timeout(300)
        async def cycle():
            for k in ["Control+m", "Control+,", "F1", "Control+s"]:
                await pg.keyboard.press(k); await pg.wait_for_timeout(60); await pg.keyboard.press("Escape"); await pg.wait_for_timeout(60)
            await pg.locator("tbody tr").nth(1).locator("[data-row-name]").hover(); await pg.wait_for_timeout(350); await pg.mouse.move(2, 2)
            await pg.keyboard.press("Control+p"); await pg.wait_for_timeout(120)
            await pg.keyboard.press("Control+2"); await pg.wait_for_timeout(40); await pg.keyboard.press("Control+1"); await pg.wait_for_timeout(40)
            await pg.keyboard.press("Control+d"); await pg.wait_for_timeout(40)
            await pg.evaluate("window.__saved.length = 0")
        for _ in range(5): await cycle()
        h0 = await heap(pg, cdp)
        for i in range(60): await cycle()
        h1 = await heap(pg, cdp)
        rec(f"memory after 60 more full cycles (dialogs, tooltip, PDF, tabs, theme): {h0} → {h1} MB", h1 - h0 < 8, f"growth {h1-h0:.1f} MB")
        dom0 = await pg.evaluate("document.getElementsByTagName('*').length")
        rec("no leftover popups piling up in the page", dom0 < 1500, f"{dom0} elements")
        rec("no page errors (long session)", not pg.errs, str(pg.errs[:2]))
asyncio.run(main())
