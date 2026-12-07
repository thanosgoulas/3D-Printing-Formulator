# How the code is organised

```
source/app/               the Formulator (React + TypeScript, Vite)
  src/lib/engine.ts       the calculations: a line-by-line port of version 1.1 (forward + inverse)
  src/lib/materials.ts    materials database helpers: clean/migrate/upgrade stored data, blends
  src/lib/shrinkage.ts    experimental polymerisation shrinkage
  src/lib/pdf.ts          PDF report (jsPDF + autoTable, embedded Inter font; text the font
                          can't draw, such as CJK, is drawn as an image)
  src/lib/files.ts        save/open: Windows bridge → browser download fallback; safe file names
  src/lib/recipe.ts       reads recipe files defensively (numbers as text, broken rows)
  src/lib/i18n.ts         translations; English text is the key, src/data/locales/*.json hold the rest
  src/data/materials.json built-in materials database (with functionality)
  src/data/help-content.ts Help pages (KaTeX formulae)
  src/components/         screens and dialogs; ui/ holds the shadcn/ui building blocks
  src/App.tsx             layout, menus, shortcuts, save/open, settings, drag-and-drop
source/desktop/           Windows wrapper (Neutralinojs)
  neutralino.config.json  window, security and data-location settings
  resources/js/bridge.js  native Save/Open dialogs, close prompt, links, version 1.1 database
                          import, blocks browser reload/back keys and right-click menu
source/tools/             build-windows.mjs (one-command release build), set-exe-info.mjs
source/tests/             automated tests (see docs/TESTING.md)
source/legacy/formulator_1.1.py version 1.1, kept as the reference for the maths check
```

## Where data lives

| What | Browser version | Windows app |
|---|---|---|
| Recipes | `.3dpf` files the user saves (JSON inside) | `.3dpf` files the user saves (JSON inside) |
| Materials database, saved-recipe list, settings | browser `localStorage` | `%APPDATA%\3DPF\materials.3dpfdb`, `saved-recipes.json`, `settings.json` (browser storage keeps a quick copy) |
| Window size/position | — | `%APPDATA%\3DPF\.tmp\` |

`localStorage` keys: `3dpf.materials.v1`, `3dpf.recipes.v1`, `3dpf.settings.v1`, `3dpf.v11-offered`.

## Recipe file format (`.3dpf`; same JSON as 1.1's `.json` recipes)

```json
{
  "recipe_name": "Al2O3 45 vol% in HDDA",
  "mode": "inverse",
  "target_mode": "vol.%",
  "target_value": 45,
  "components": [
    { "name": "Al2O3", "density": 3.98, "rel_mode": "Primary", "value": 200, "ref_name": "", "anchor_mode": "Mass (g)" },
    { "name": "HDDA",  "density": 1.01, "rel_mode": "Balance", "value": 0,   "ref_name": "" }
  ]
}
```

Forward recipes use `"mode": "forward"` and `input_mode` instead of `rel_mode`.

## Materials database format (`.3dpfdb`)

A JSON list. Version 1.1 files load as they are; `functionality` and `blend_components` are optional.

```json
[{ "acronym": "HDDA", "name": "1,6-Hexanediol Diacrylate", "density": 1.01, "ri": 1.456, "mw": 226.27, "functionality": 2 },
 { "acronym": "HDDA 60% / TMPTA 40%", "name": "", "density": 1.047, "ri": null, "mw": null,
   "blend_components": [{ "acronym": "HDDA", "wt_pct": 60 }, { "acronym": "TMPTA", "wt_pct": 40 }] }]
```
