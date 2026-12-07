# Opens every recipe in examples/, checks it solves to its target, shows its blend breakdown,
# and gives the same amounts as the version 1.1 engine.
import asyncio, json, glob, os
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
src = open(ROOT / "legacy/formulator_1.1.py", encoding='utf-8').read().split('\n'); ns = {}; exec('\n'.join(src[2495:2687]), ns)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        files = sorted(glob.glob(str(ROOT.parent / "examples" / "*.3dpf")))
        rec("example recipes found", len(files) >= 1, str(len(files)))
        for f in files:
            d = json.load(open(f, encoding="utf-8")); name = os.path.basename(f)
            ctx, pg = await fresh(b)
            await pg.evaluate("([n,t]) => window.__openQueue.push({name:n, text:t})", [name, open(f, encoding="utf-8").read()])
            await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(600)
            load = await stat(pg, "Primary loading") or ""; t = await table(pg)
            anc = [c for c in d["components"] if c["rel_mode"] == "Primary"][0]
            objs = [ns['InvComponent'](**{k: v for k, v in c.items() if k in ('name','density','rel_mode','value','ref_name')}) for c in d["components"]]
            r = ns['solve_inverse'](objs, d["target_mode"], float(d["target_value"]), anc["name"], anc.get("anchor_mode", "Mass (g)"), anc["value"])
            py = {x["name"]: f'{x["mass"]:.2f}' for x in r["rows"]}
            blends = [c["name"] for c in d["components"] if " / " in c["name"]]
            rec(f"{name}: hits {d['target_value']} {d['target_mode']}", load.startswith(f'{float(d["target_value"]):.2f} {d["target_mode"]}'), load)
            rec(f"{name}: same amounts as version 1.1", all(py[row["name"]] == row["mass"] for row in t), str([(row["name"], row["mass"]) for row in t]))
            rec(f"{name}: blend breakdown available", await pg.locator("[data-blend-peek]").count() == len(blends), str(blends))
            rec(f"{name}: no errors", not pg.errs, str(pg.errs[:2]))
            await ctx.close()
        print("\nSUMMARY:", sum(1 for r in results if r[1]), "passed,", sum(1 for r in results if not r[1]), "failed")
asyncio.run(main())
