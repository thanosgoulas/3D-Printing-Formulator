import asyncio, re, json
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx, pg = await fresh(b)
        await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(400)
        d = pg.get_by_role("dialog"); inp = d.locator("input")
        await inp.nth(0).fill("HDDA"); await pg.wait_for_timeout(200)
        rec("HDDA shows f = 2", (await d.locator("tbody tr").first.inner_text()).strip().endswith("2"), await d.locator("tbody tr").first.inner_text())
        await inp.nth(0).fill("TMPTA"); await pg.wait_for_timeout(200); await pg.screenshot(path=f"{OUT}/fn_db.png")
        await d.locator("tbody tr").first.click(); await pg.wait_for_timeout(200)
        rec("selected material loads f into the form", await inp.nth(6).input_value() == "3")
        await inp.nth(6).fill("2.5"); await d.get_by_role("button", name="Add / Update").click(); await pg.wait_for_timeout(300)
        rec("f = 2.5 is refused", "whole number" in " ".join(await pg.locator("[data-sonner-toast]").all_inner_texts()))
        await inp.nth(0).fill("MPDDA"); await pg.wait_for_timeout(200)
        rec("MPDDA MW corrected to 198.22", "198.22" in await d.locator("tbody tr").first.inner_text())
        # export includes functionality
        await d.get_by_role("button", name="Export DB").click(); await pg.wait_for_timeout(400)
        saved = [x for x in await pg.evaluate("window.__saved") if x["name"].endswith(".3dpfdb")][-1]
        exp = {m["acronym"]: m for m in json.loads(saved["text"])}
        rec("exported file includes functionality", exp["HDDA"].get("functionality") == 2 and exp["Al2O3"].get("functionality") is None)
        await ctx.close()
        # an older saved database (no functionality, old MPDDA) gets upgraded, user's own edits kept
        ctx, pg = await fresh(b)
        old = json.load(open(ROOT / "app/src/data/materials.json"))
        for m in old: m.pop("functionality", None)
        for m in old:
            if m["acronym"] == "MPDDA": m["mw"] = 226.27
            if m["acronym"] == "HDDA": m["density"] = 1.02
        old.append({"acronym": "MyResin", "name": "", "density": 1.1, "ri": None, "mw": None})
        await pg.evaluate("d => localStorage.setItem('3dpf.materials.v1', d)", json.dumps(old))
        keys = await pg.evaluate("Object.keys(localStorage)"); print("storage keys:", keys)
        await pg.reload(); await pg.wait_for_timeout(500)
        await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(400)
        d = pg.get_by_role("dialog"); inp = d.locator("input")
        await inp.nth(0).fill("HDDA"); await pg.wait_for_timeout(200); row = await d.locator("tbody tr").first.inner_text()
        rec("old saved database gets f filled in, your own density kept", "1.020" in row and row.strip().endswith("2"), row)
        await inp.nth(0).fill("MyResin"); await pg.wait_for_timeout(200)
        rec("your own materials kept", "MyResin" in await d.locator("tbody tr").first.inner_text())
        print(pg.errs)
asyncio.run(main())
