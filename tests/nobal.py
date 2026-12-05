import asyncio, json
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx, pg = await fresh(b)
        comps=[{"name":"Al2O3","density":3.98,"rel_mode":"Primary","value":200,"ref_name":"","anchor_mode":"Mass (g)"},{"name":"HDDA","density":1.01,"rel_mode":"Independent Mass (g)","value":50,"ref_name":""}]
        await pg.evaluate("t => window.__openQueue.push({name:'nb.json', text:t})", json.dumps({"mode":"inverse","target_mode":"vol.%","target_value":45,"components":comps}))
        await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(500)
        rec("recipe without a Balance asks for one", "Set your binder (monomer) as Balance" in await pg.locator("body").inner_text())
asyncio.run(main())
