import asyncio, json, time, sys
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
async def run(b, n):
    ctx, pg = await fresh(b)
    comps = [{"name": "Al2O3", "density": 3.98, "rel_mode": "Primary", "value": 500, "ref_name": "", "anchor_mode": "Mass (g)"}, {"name": "HDDA", "density": 1.01, "rel_mode": "Balance", "value": 0, "ref_name": ""}]
    comps += [{"name": f"Additive {i}", "density": 1.1, "rel_mode": "wt.% to Reference", "value": 0.1, "ref_name": "Al2O3"} for i in range(n - 2)]
    await pg.evaluate("t => window.__openQueue.push({name:'big.json', text:t})", json.dumps({"mode": "inverse", "target_mode": "vol.%", "target_value": 45, "components": comps}))
    t0 = time.time(); await pg.keyboard.press("Control+o"); await pg.wait_for_selector(f"tbody tr:nth-child({n})"); t_open = (time.time() - t0) * 1000
    inp = pg.locator("tbody tr").nth(1).locator("input[aria-label='Density (g/cm³)']"); await inp.click()
    t0 = time.time()
    for ch in "12345": await pg.keyboard.type(ch)
    await pg.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))"); t_key = (time.time() - t0) * 1000 / 5
    dom = await pg.evaluate("document.getElementsByTagName('*').length")
    mem = await pg.evaluate("Math.round(performance.memory.usedJSHeapSize/1e6)")
    print(f"{n:4d} rows: open {t_open:6.0f} ms | per keystroke {t_key:6.0f} ms | DOM nodes {dom} | heap {mem} MB", flush=True)
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--enable-precise-memory-info"])
        for n in [int(x) for x in sys.argv[1:]]: await run(b, n)
        await b.close()
asyncio.run(main())
