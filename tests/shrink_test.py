import asyncio, re, json
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
db = json.load(open(ROOT / "app/src/data/materials.json"))
D = {m["acronym"]: m for m in db}
rho = 1 / (0.6 / D["HDDA"]["density"] + 0.4 / D["TMPTA"]["density"])
DB2 = db + [{"acronym": "HDDA 60% / TMPTA 40%", "name": "", "density": round(rho, 4), "ri": None, "mw": None, "blend_components": [{"acronym": "HDDA", "wt_pct": 60}, {"acronym": "TMPTA", "wt_pct": 40}]},
            {"acronym": "HDDA 95% / DISPERBYK-111 5%", "name": "", "density": 1.02, "ri": None, "mw": None, "blend_components": [{"acronym": "HDDA", "wt_pct": 95}, {"acronym": "DISPERBYK-111", "wt_pct": 5}]}]
async def show(pg, blendname, shot):
    comps = [{"name": "Al2O3", "density": 3.98, "rel_mode": "Primary", "value": 200, "ref_name": "", "anchor_mode": "Mass (g)"}, {"name": blendname, "density": 1.05, "rel_mode": "Balance", "value": 0, "ref_name": ""}]
    await pg.evaluate("t => window.__openQueue.push({name:'s.json', text:t})", json.dumps({"mode": "inverse", "target_mode": "vol.%", "target_value": 45, "components": comps}))
    await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(500)
    if await pg.get_by_role("alertdialog").count(): await pg.get_by_role("alertdialog").get_by_role("button").nth(1).click(); await pg.wait_for_timeout(400)
    await pg.mouse.move(5, 5); await pg.wait_for_timeout(300)
    await pg.locator("tbody tr").nth(1).locator("[data-blend-peek]").hover(); await pg.wait_for_timeout(700)
    await pg.screenshot(path=shot)
    return await pg.locator("[data-slot=hover-card-content]").inner_text()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang, dark in (("en", False), ("en", True), ("de", False)):
            ctx, pg = await fresh(b, lang=lang)
            await pg.evaluate("d => localStorage.setItem('3dpf.materials.v1', d)", json.dumps(DB2)); await pg.reload(); await pg.wait_for_timeout(400)
            if dark: await pg.keyboard.press("Control+d")
            hc = await show(pg, "HDDA 60% / TMPTA 40%", f"{OUT}/shrink_{lang}_{'dark' if dark else 'light'}.png")
            if lang == "en" and not dark:
                S = lambda a: -1.38 + 2668 * D[a]["functionality"] * D[a]["density"] / D[a]["mw"]
                v1, v2 = 60 / D["HDDA"]["density"], 40 / D["TMPTA"]["density"]
                exp = (v1 * S("HDDA") + v2 * S("TMPTA")) / (v1 + v2)
                print(f"expected HDDA {S('HDDA'):.2f} TMPTA {S('TMPTA'):.2f} blend {exp:.2f}")
                rec("blend tooltip: monomer and blend max shrinkage correct", f"{S('HDDA'):.1f} %" in hc and f"{S('TMPTA'):.1f} %" in hc and f"{exp:.1f} %" in hc, hc.replace("\n", " | ")[:260])
                hc2 = await show(pg, "HDDA 95% / DISPERBYK-111 5%", f"{OUT}/shrink_missing.png")
                rec("component without functionality is named, no made-up number", "Missing for: DISPERBYK-111" in hc2, hc2.replace("\n", " | ")[-160:])
            rec(f"[{lang}{' dark' if dark else ''}] no errors", not pg.errs, str(pg.errs[:2]))
            await ctx.close()
asyncio.run(main())
