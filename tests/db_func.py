import asyncio, re, json
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx, pg = await fresh(b)
        await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(400)
        d = pg.get_by_role("dialog"); inp = d.locator("input")
        # inputs: 0 search,1 acronym,2 name,3 density,4 RI,5 MW
        await inp.nth(1).fill("TestMono"); await inp.nth(2).fill("Test monomer"); await inp.nth(3).fill("1,05"); await inp.nth(4).fill("1,46"); await inp.nth(5).fill("226,27")
        await d.get_by_role("button", name="Add / Update").click(); await pg.wait_for_timeout(300)
        await inp.nth(0).fill("TestMono"); await pg.wait_for_timeout(200)
        row = (await d.locator("tbody tr").first.inner_text()).split("\t")
        rec("comma decimals accepted in the database form", "1.050" in " ".join(row) and "226.27" in " ".join(row), str(row))
        rec("count goes up to 203", "203 materials" in await d.inner_text())
        # edit
        await d.locator("tbody tr").first.click(); await inp.nth(3).fill("1.07"); await d.get_by_role("button", name="Add / Update").click(); await pg.wait_for_timeout(300)
        rec("editing a material updates it (no duplicate)", "1.070" in await d.locator("tbody tr").first.inner_text() and await d.locator("tbody tr").count() == 1)
        # survives restart
        await pg.reload(); await pg.wait_for_timeout(500); await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(400)
        d = pg.get_by_role("dialog"); await d.locator("input").nth(0).fill("TestMono"); await pg.wait_for_timeout(200)
        rec("new material survives closing the app", "1.070" in await d.locator("tbody tr").first.inner_text())
        # use in recipe
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        await pg.get_by_role("button", name=re.compile("^(Add component|Add first component)$")).click(); await pg.wait_for_timeout(300)
        await pg.keyboard.type("TestMono"); await pg.wait_for_timeout(300); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(300)
        rec("new material is offered in the recipe with its density", await pg.locator("tbody tr").first.locator("input").first.input_value() == "1.07")
        print(pg.errs)
asyncio.run(main())
