# Testing

The tests run the **built app** in Chromium, which is the same engine as Windows WebView2, using [Playwright](https://playwright.dev). They replace the Windows layer with a stand-in, so everything except the `.exe` itself is exercised automatically.

## Setup

Build first (`node source/tools/build-windows.mjs`, see [BUILDING.md](BUILDING.md)), then:

```
cd source/tests
npm ci                                   # axe-core (accessibility) and tsx (maths check)
pip install -r requirements.txt          # Playwright for Python
python -m playwright install chromium
```

The PDF checks also need **poppler-utils** (`pdftotext`, `pdfinfo`, `pdfimages`, `pdftoppm`) on the PATH.

## Run everything

```
python run_all.py            # all suites + maths check + random clicking  (about 15 minutes)
python run_all.py --quick    # suites only
```

Run from inside `source/tests/`. Failing suites write a log to `source/tests/out/`, together with screenshots and PDFs.

## What is covered

| Suite | Checks |
|---|---|
| `ui_suite.py` | The main workflows: building inverse and forward recipes, renaming and reordering rows, duplicate names, saving and reopening, version 1.1 recipe files, damaged files, materials database, blends, close prompt, shortcuts, dark mode, settings surviving a restart, PDF content, reference loops, blocked browser storage. |
| `ui_controls.py` | Every control: export menu, clipboard, email link, saved-recipe list, row menu, odd target values, wt.% targets, Primary by volume, every setting, all 11 languages, every Help section, the sidebar, text-size shortcuts. |
| `ui_deep.py` | Every screen and popup in light and dark mode, three window sizes and three text sizes: cut-off text, popups off-screen, sideways scrolling, plus an **axe-core** accessibility scan. |
| `kb_test.py` | Building and saving a recipe with the keyboard only; visible focus rings. |
| `picker_test.py` | Changing components and blends on the fly, typing to search, blend breakdown icon, blend dialog search. |
| `bridge_test.py` | The Windows layer (`source/desktop/resources/js/bridge.js`) with a simulated Neutralinojs: Save/Open dialogs, file extensions, cancelling, locked files, unreadable files, links, close prompt, blocked reload keys and right-click menu, drag-and-drop, and behaviour if the native side never starts. |
| `storage_test.py` | The data files in `%APPDATA%\3DPF` with a simulated disk: first start, saving a change, restarting with the browser copy wiped, a damaged `materials.3dpfdb`, damaged settings, `.3dpf`/`.3dpfdb` dialogs, closing while a file is being written. |
| `db_upgrade.py` | Backup and restore between computers, Merge/Import with a version 1.1 database, and the one-time offer to bring in 1.1 materials. |
| `db_func.py`, `fn_test.py` | Adding, editing and searching materials; comma decimals; the functionality column; upgrading a stored database. |
| `shrink_test.py` | The experimental shrinkage figures against the equation, in English, German and dark mode. |
| `nobal.py` | The message for an inverse recipe without a Balance. |
| `examples_test.py` | Every recipe in `examples/` opens, hits its target, shows its blend breakdown and matches version 1.1. |
| `edge_ui.py` | Non-Latin names in the PDF, unsafe file names (`CON`, `A/B:C`), very large and very small amounts, zero or negative densities, a 5 MB / 2,500-row recipe file, full browser storage. |
| `pdf_unicode.py` | Japanese, Korean, Russian and Hindi names drawn into the PDF, and a long title. |
| `stress.py` | 150-row recipes (open time, typing speed, memory, 8-page PDF); every screen in every language checked for leftover English, placeholders and cut-off text; the smallest window. |
| `memleak.py` | 60 cycles of every dialog, tooltip, PDF, tab and theme change, watching memory and page size. |
| `monkey.py` | Hundreds of random clicks, key presses and junk input, watching for any error. |
| `gen.py`, `run_py.py`, `run_ts.ts`, `compare.py` | **Maths check:** 20,000 random recipes, including nasty edge cases, solved by the original version 1.1 Python code (`source/legacy/formulator_1.1.py`) and by the 2.0 engine (`source/app/src/lib/engine.ts`), then compared. |
| `perf.py` | Opening and typing speed for 10, 30, 60 and 150 rows. |

## Results for the 2.0 release

All 259 checks passed. The maths check gave identical numbers to version 1.1 on all 20,000 recipes. The only differences were in internal error wording ("-0.0000" against "0.0000"), which users don't see.

| Rows | Open | Per keystroke |
|---|---|---|
| 10 | about 0.1 s | about 30 ms |
| 60 | about 0.2 s | about 100 ms |
| 150 | about 0.5 s | about 140 ms |

## Not automated

These need a real Windows PC. Check them before each release:

1. Unzip and run the `.exe`. No `.tmp` folder should appear next to it.
2. Save a recipe, export a PDF and reopen the recipe.
3. Close the window with unsaved changes: it should ask first.
4. Drag a recipe `.3dpf` onto the window: it should open.
5. Press F5 and right-click an empty area: nothing should happen.
6. On a PC with version 1.1 and some of your own materials, the first start should offer to bring them in.
7. `%APPDATA%\3DPF` should contain `materials.3dpfdb`, `settings.json` and (after saving a recipe) `saved-recipes.json`; rename the `.exe` and check your materials are still there.
