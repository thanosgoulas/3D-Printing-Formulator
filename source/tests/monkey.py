# Random "monkey" testing: thousands of random clicks, key presses and odd text, watching for crashes.
import asyncio, random, sys
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
JUNK = ["", "0", "-5", "1e308", "NaN", "abc", "3,5", "  12 ", "0.0000001", "99999999", "💥", "<b>x</b>", "Al2O3", "HDDA", "=1+1", "∞"]
async def run(seed, steps):
    random.seed(seed)
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx, pg = await fresh(b)
        await pg.evaluate("window.__menuCb = window.__menuCb || (()=>{})")
        for i in range(steps):
            r = random.random()
            try:
                if r < 0.55:
                    els = pg.locator("button:visible, [role=menuitem]:visible, [role=option]:visible, [role=switch]:visible, [role=tab]:visible")
                    n = await els.count()
                    if n:
                        el = els.nth(random.randrange(n)); txt = (await el.inner_text(timeout=500)).strip()
                        if re.search(r"Language|Taal|Sprache|Langue", txt): continue
                        await el.click(timeout=800)
                elif r < 0.85:
                    els = pg.locator("input:visible, textarea:visible"); n = await els.count()
                    if n: el = els.nth(random.randrange(n)); await el.fill(random.choice(JUNK), timeout=800)
                else:
                    await pg.keyboard.press(random.choice(["Escape", "Enter", "Tab", "Control+n", "Control+1", "Control+2", "Control+d", "Control+m", "F1", "Control+=", "Control+-", "ArrowDown"]))
            except Exception: pass
            if pg.errs: break
        body = await pg.locator("body").inner_text()
        crashed = "Something went wrong" in body
        await b.close()
        return pg.errs, crashed
async def main():
    seeds = int(sys.argv[1]); steps = int(sys.argv[2])
    for s in range(seeds):
        errs, crashed = await run(s, steps)
        rec(f"monkey run {s}: {steps} random actions, no errors or crash screen", not errs and not crashed, str(errs[:2]))
    print("\nSUMMARY:", sum(1 for r in results if r[1]), "passed,", sum(1 for r in results if not r[1]), "failed")
asyncio.run(main())
