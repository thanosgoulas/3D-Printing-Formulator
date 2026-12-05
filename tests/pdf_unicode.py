import asyncio, json, base64, subprocess
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx, pg = await fresh(b)
        db = json.load(open(ROOT / "app/src/data/materials.json"))
        db.append({"acronym": "모노머 50% / HDDA 50%", "name": "", "density": 1.05, "ri": None, "mw": None, "blend_components": [{"acronym": "모노머", "wt_pct": 50}, {"acronym": "HDDA", "wt_pct": 50}]})
        db.append({"acronym": "모노머", "name": "", "density": 1.1, "ri": None, "mw": None})
        await pg.evaluate("d => localStorage.setItem('3dpf.materials.v1', d)", json.dumps(db)); await pg.reload(); await pg.wait_for_timeout(400)
        comps = [{"name": "酸化アルミニウム", "density": 3.98, "rel_mode": "Primary", "value": 200, "ref_name": "", "anchor_mode": "Mass (g)"},
                 {"name": "모노머 50% / HDDA 50%", "density": 1.05, "rel_mode": "Balance", "value": 0, "ref_name": ""},
                 {"name": "Диспергатор", "density": 1.16, "rel_mode": "wt.% to Reference", "value": 2, "ref_name": "酸化アルミニウム"},
                 {"name": "फोटो", "density": 1.19, "rel_mode": "wt.% to Reference", "value": 0.5, "ref_name": "모노머 50% / HDDA 50%"}]
        long = "Very long recipe name that goes on and on " * 6 + "酸化"
        await pg.evaluate("t => window.__openQueue.push({name:'u.json', text:t})", json.dumps({"mode": "inverse", "target_mode": "vol.%", "target_value": 45, "components": comps}))
        await pg.keyboard.press("Control+o"); await pg.wait_for_timeout(500)
        await pg.locator("#recipe-name").fill(long)
        await pg.keyboard.press("Control+p"); await pg.wait_for_timeout(900)
        s = [x for x in await pg.evaluate("window.__saved") if x["name"].endswith(".pdf")][-1]
        open(f"{OUT}/u.pdf", "wb").write(base64.b64decode(s["b64"]))
        imgs = subprocess.run(["pdfimages", "-list", f"{OUT}/u.pdf"], capture_output=True, text=True).stdout.strip().split("\n")[2:]
        rec("non-Latin names are drawn into the PDF (as images)", len(imgs) >= 6 and not pg.errs, f"{len(imgs)} images, errors {pg.errs[:2]}")
        subprocess.run(["pdftoppm", "-r", "110", "-png", "-f", "1", "-l", "1", f"{OUT}/u.pdf", f"{OUT}/pdf_u"])
asyncio.run(main())
