import asyncio, re, json
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
db = json.load(open(ROOT / "app/src/data/materials.json"))
db += [{"acronym": "HDDA 60% / TMPTA 40%", "name": "", "density": 1.047, "ri": None, "mw": None, "blend_components": [{"acronym": "HDDA", "wt_pct": 60}, {"acronym": "TMPTA", "wt_pct": 40}]},
       {"acronym": "HDDA 50% / IBOA 50%", "name": "", "density": 0.998, "ri": None, "mw": None, "blend_components": [{"acronym": "HDDA", "wt_pct": 50}, {"acronym": "IBOA", "wt_pct": 50}]}]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx, pg = await fresh(b)
        await pg.evaluate("d => localStorage.setItem('3dpf.materials.v1', d)", json.dumps(db)); await pg.reload(); await pg.wait_for_timeout(400)
        comps = [{"name": "Al2O3", "density": 3.98, "rel_mode": "Primary", "value": 200, "ref_name": "", "anchor_mode": "Mass (g)"}, {"name": "HDDA 60% / TMPTA 40%", "density": 1.047, "rel_mode": "Balance", "value": 0, "ref_name": ""}]
        await pg.evaluate("t => window.__openQueue.push({name:'b.json', text:t})", json.dumps({"mode": "inverse", "target_mode": "vol.%", "target_value": 45, "components": comps}))
        await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(500)
        row = pg.locator("tbody tr").nth(1)
        # hovering the name no longer pops the breakdown over it
        await row.locator("[data-row-name]").hover(); await pg.wait_for_timeout(700)
        rec("hovering the blend's name doesn't cover it with the breakdown", await pg.locator("[data-slot=hover-card-content]").count() == 0)
        # change the blend straight away: click name, type, Enter
        await row.locator("[data-row-name]").click(); await pg.wait_for_timeout(250); await pg.keyboard.type("HDDA 50"); await pg.wait_for_timeout(200)
        await pg.screenshot(path=f"{OUT}/picker_change.png"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(300)
        rec("switching the Balance blend on the fly: click, type, Enter", (await row.locator("[data-row-name]").inner_text()).strip() == "HDDA 50% / IBOA 50%", await row.locator("[data-row-name]").inner_text())
        # hover the icon shows the breakdown beside, not on top of, the name
        await row.locator("[data-blend-peek]").hover(); await pg.wait_for_timeout(500)
        card = pg.locator("[data-slot=hover-card-content]"); ok = await card.count() == 1
        if ok:
            cb = await card.bounding_box(); nb = await row.locator("[data-row-name]").bounding_box()
            overlap = not (cb["x"] >= nb["x"] + nb["width"] - 1 or cb["y"] >= nb["y"] + nb["height"] or cb["y"] + cb["height"] <= nb["y"])
            rec("hovering the blend icon shows the breakdown beside the name", not overlap and "IBOA" in await card.inner_text(), str(cb))
        else: rec("hovering the blend icon shows the breakdown", False)
        await pg.screenshot(path=f"{OUT}/peek_icon.png")
        await pg.mouse.move(5, 5); await pg.wait_for_timeout(300)
        await row.locator("[data-blend-peek]").click(); await pg.wait_for_timeout(300)
        rec("clicking the icon also opens it (touch screens)", await pg.locator("[data-slot=hover-card-content]").count() == 1)
        await pg.keyboard.press("Escape"); await pg.mouse.move(5, 5); await pg.wait_for_timeout(300)
        # keyboard: Tab onto a picker and just start typing
        await pg.locator("tbody tr").nth(0).locator("[data-row-name]").focus(); await pg.keyboard.type("ZrO2"); await pg.wait_for_timeout(250); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(300)
        rec("typing on a focused component box searches straight away (letters stay in order)", (await pg.locator("tbody tr").nth(0).locator("[data-row-name]").inner_text()).strip() == "ZrO2", await pg.locator("tbody tr").nth(0).locator("[data-row-name]").inner_text())
        # exact match ranks first: typing TMPTA picks TMPTA, not DiTMPTA
        await pg.locator("tbody tr").nth(0).locator("[data-row-name]").click(); await pg.wait_for_timeout(200); await pg.keyboard.type("TMPTA"); await pg.wait_for_timeout(200); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(300)
        rec("exact name is offered first (TMPTA, not DiTMPTA)", (await pg.locator("tbody tr").nth(0).locator("[data-row-name]").inner_text()).strip() == "TMPTA")
        # Blend dialog: type in the box, list appears, Enter picks
        await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(300)
        await pg.get_by_role("dialog").get_by_role("button", name="Create blend").click(); await pg.wait_for_timeout(300)
        bd = pg.get_by_role("dialog").last; box = bd.get_by_role("combobox").first
        await box.click(); await pg.keyboard.type("HDD"); await pg.wait_for_timeout(250)
        lst = pg.get_by_role("listbox"); shown = await lst.count() == 1
        first = (await lst.get_by_role("option").first.inner_text()).split("\n")[0] if shown else ""
        await pg.screenshot(path=f"{OUT}/blend_typing.png")
        rec("blend dialog: typing in the box opens a filtered list at once", shown and first == "HDDA", first)
        await pg.keyboard.press("Enter"); await pg.wait_for_timeout(200)
        rec("…Enter picks the highlighted material", await box.input_value() == "HDDA", await box.input_value())
        box2 = bd.get_by_role("combobox").nth(1)
        await box2.click(); await pg.keyboard.type("trimethylolpropane tri"); await pg.wait_for_timeout(250)
        await pg.keyboard.press("ArrowDown"); await pg.keyboard.press("ArrowDown"); await pg.wait_for_timeout(100)
        sel = await pg.get_by_role("option", selected=True).inner_text()
        await pg.keyboard.press("Enter"); await pg.wait_for_timeout(200)
        rec("…searching by full name and choosing with the arrow keys works", await box2.input_value() == sel.split("\n")[0], f"{await box2.input_value()} / {sel.split(chr(10))[0]}")
        await box2.fill(""); await pg.keyboard.type("TMP"); await pg.wait_for_timeout(200)
        await pg.get_by_role("option").filter(has_text="TMPTA").first.click(); await pg.wait_for_timeout(200)
        rec("…clicking an item in the list picks it", await box2.input_value() == "TMPTA", await box2.input_value())
        await box2.fill(""); await pg.keyboard.type("TMP"); await pg.wait_for_timeout(200); await pg.keyboard.press("Escape"); await pg.wait_for_timeout(250)
        rec("…Esc closes only the list, not the dialog", await box2.count() == 1 and await box2.input_value() == "TMP" and await pg.get_by_role("listbox").count() == 0)
        await box2.fill("My own monomer"); await pg.wait_for_timeout(150)
        rec("…a name that's not in the database can still be typed", await box2.input_value() == "My own monomer")
        rec("no page errors", not pg.errs, str(pg.errs[:2]))
asyncio.run(main())
