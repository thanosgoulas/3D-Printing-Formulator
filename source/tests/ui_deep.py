# Visits every screen/popup in several themes, sizes and text sizes: accessibility scan (axe), clipping, sideways scroll, screenshots.
import asyncio, re, json, sys, os
from playwright.async_api import async_playwright
exec(open('ui_suite.py').read().split("async def main():")[0])
AXE = open('node_modules/axe-core/axe.min.js').read()
SHOT = f"{OUT}/screens"; os.makedirs(SHOT, exist_ok=True)
FONT = {"Small": "Small", "XL": "Extra Large"}
async def esc_all(pg):
    for _ in range(5):
        if not await pg.locator("[role=dialog][data-state=open],[role=alertdialog][data-state=open],[role=menu],[role=listbox],[data-slot=popover-content],[data-slot=hover-card-content]").count(): return
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)
async def example(pg):
    await esc_all(pg); await pg.keyboard.press("Control+n"); await pg.wait_for_timeout(200)
    if await pg.get_by_role("alertdialog").count(): await pg.get_by_role("alertdialog").get_by_role("button").nth(1).click(); await pg.wait_for_timeout(200)
    await pg.locator("main button").filter(has_text=re.compile(".")).last.click(); await pg.wait_for_timeout(300)
async def S_empty(pg): await esc_all(pg); await pg.keyboard.press("Control+n"); await pg.wait_for_timeout(200)
async def S_example(pg): await example(pg)
async def S_forward(pg): await pg.keyboard.press("Control+2"); await pg.wait_for_timeout(200); await pg.locator("main button").filter(has_text=re.compile(".")).last.click(); await pg.wait_for_timeout(300)
async def S_open_menu(pg): await pg.keyboard.press("Control+1"); await example(pg); await pg.locator("header button").filter(has=pg.locator("svg.lucide-folder-open")).click(); await pg.wait_for_timeout(250)
async def S_export_menu(pg): await esc_all(pg); await pg.locator("header button").filter(has=pg.locator("svg.lucide-share-2")).click(); await pg.wait_for_timeout(250)
async def S_row_menu(pg): await esc_all(pg); await pg.locator("tbody tr").nth(1).locator("td").last.get_by_role("button").click(); await pg.wait_for_timeout(250)
async def S_rel_select(pg): await esc_all(pg); await pg.locator("tbody tr").nth(2).locator("td").nth(2).get_by_role("combobox").click(); await pg.wait_for_timeout(300)
async def S_picker(pg): await esc_all(pg); await pg.locator("tbody tr").nth(1).locator("[data-row-name]").click(); await pg.wait_for_timeout(300)
async def S_db(pg): await esc_all(pg); await pg.keyboard.press("Control+m"); await pg.wait_for_timeout(400)
async def S_blend(pg): await pg.get_by_role("dialog").locator("button").filter(has=pg.locator("svg.lucide-flask-conical")).click(); await pg.wait_for_timeout(300)
async def S_settings(pg): await esc_all(pg); await pg.keyboard.press("Control+,"); await pg.wait_for_timeout(300)
async def S_help(pg): await esc_all(pg); await pg.keyboard.press("F1"); await pg.wait_for_timeout(300)
async def S_help_theory(pg):
    btns = pg.get_by_role("dialog").locator("nav button, aside button")
    n = await btns.count()
    if n: await btns.nth(n - 2).click(); await pg.wait_for_timeout(300)
async def S_save(pg): await esc_all(pg); await pg.keyboard.press("Control+s"); await pg.wait_for_timeout(300)
async def S_confirm(pg): await esc_all(pg); await pg.keyboard.press("Control+n"); await pg.wait_for_timeout(300)
SCREENS = [("empty", S_empty), ("example", S_example), ("forward", S_forward), ("open-menu", S_open_menu), ("export-menu", S_export_menu), ("row-menu", S_row_menu),
           ("relationship-list", S_rel_select), ("material-picker", S_picker), ("materials", S_db), ("blend", S_blend), ("settings", S_settings), ("help", S_help),
           ("help-theory", S_help_theory), ("save", S_save), ("unsaved-prompt", S_confirm)]
async def check(pg, tag, shot):
    if shot: await pg.screenshot(path=f"{SHOT}/{tag}.png")
    clipped = await pg.evaluate("""() => [...document.querySelectorAll('button,label,th,td,h1,h2,h3,[role=menuitem],[role=option],[role=dialog] *')].filter(e => e.offsetParent && !e.classList.contains('sr-only') && !e.closest('[data-radix-scroll-area-viewport]') && !e.matches('input,textarea,.truncate,.truncate *') && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'visible').map(e => (e.innerText||e.tagName).trim().slice(0,30)).slice(0,4)""")
    side = await pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
    offscreen = await pg.evaluate("""() => [...document.querySelectorAll('[role=dialog],[role=alertdialog],[role=menu],[role=listbox],[data-slot=hover-card-content]')].filter(e => { const r = e.getBoundingClientRect(); return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1; }).map(e => e.getAttribute('role') || 'popup')""")
    await pg.evaluate(AXE)
    ax = await pg.evaluate("""async () => { const r = await axe.run(document, { resultTypes: ['violations'], rules: { 'region': { enabled: false } } });
        return r.violations.filter(v => ['serious','critical'].includes(v.impact)).map(v => v.id + ' x' + v.nodes.length + ' e.g. ' + (v.nodes[0].target.join(' ')).slice(0,80)); }""")
    return clipped, side, offscreen, ax
async def main():
    combos = [("light", "Normal", 1360, 860), ("dark", "Normal", 1360, 860), ("light", "XL", 1000, 640), ("dark", "Small", 1920, 1080), ("light", "XL", 1920, 1080)]
    if len(sys.argv) > 1: combos = combos[:int(sys.argv[1])]
    issues = {}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for theme, font, w, h in combos:
            ctx, pg = await fresh(b, w=w, h=h)
            st = {"high_contrast": theme == "dark"}
            if font != "Normal": st["font_scale"] = FONT[font]
            await pg.evaluate(f"localStorage.setItem('3dpf.settings.v1', JSON.stringify({json.dumps(st)}))"); await pg.reload(); await pg.wait_for_timeout(400)
            for name, go in SCREENS:
                try: await go(pg)
                except Exception as e: rec(f"[{theme}/{font}/{w}] reach {name}", False, str(e).split("\n")[0][:120]); continue
                c, s, o, ax = await check(pg, f"{name}_{theme}_{font}_{w}", True)
                bad = []
                if c: bad.append(f"clipped {c}")
                if s: bad.append("page scrolls sideways")
                if o: bad.append(f"popup off-screen {o}")
                for a in ax: issues.setdefault(a.split(' e.g.')[0].split(' x')[0], set()).add(f"{name}: {a}")
                rec(f"[{theme}/{font}/{w}x{h}] {name}", not bad, "; ".join(bad))
            rec(f"[{theme}/{font}] no page errors", not pg.errs, str(pg.errs[:2]))
            await ctx.close()
    print("\nACCESSIBILITY (serious/critical):")
    for k, v in issues.items(): print(" ", k, "->", sorted(v)[:4])
    print("\nSUMMARY:", sum(1 for r in results if r[1]), "passed,", sum(1 for r in results if not r[1]), "failed")
asyncio.run(main())
