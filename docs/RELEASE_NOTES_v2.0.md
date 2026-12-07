# The 3D Printing Formulator 2.0

A complete redesign of the Formulator. It looks new, but the calculations are exactly those of version 1.1: they were checked against 1.1 on 20,000 random recipes.

## Download

**`3D Printing Formulator v2.0.zip`** (below, under *Assets*): unzip it anywhere, Desktop, Documents or a USB stick, and run `3D Printing Formulator 2.0.exe`. There is nothing to install.

- **Windows SmartScreen** may warn the first time, because the app is not code-signed. Click **More info → Run anyway**.
- **Requirements:** Windows 10 or 11 with the Microsoft Edge WebView2 Runtime, which up-to-date Windows already has.

## Highlights

- **New, simpler interface:** results update as you type, there is a dark mode, and every new recipe starts blank with a three-step guide.
- **Type to search** any component, and see the blend breakdown from a small icon next to the blend.
- **New PDF report** with tick boxes for weighing out and blend breakdowns.
- **Functionality column** in the materials database, plus an **experimental** estimate of polymerisation shrinkage for monomer blends.
- **11 languages**, rewritten Help with typeset formulae, and keyboard shortcuts.
- **Drag a recipe file** onto the window to open it. Version 1.1 recipe files work as they are.

## Coming from version 1.1?

On first start, 2.0 finds your version 1.1 materials database and offers to add any materials and blends you created there. You can also use **Materials DB → Merge DB** on `%APPDATA%\3DPrintingFormulator\3dpformulator_materialsdatabase.json` at any time.

## Please note

- Recipes are saved as **`.3dpf`** files and databases as **`.3dpfdb`**; version 1.1 `.json` files still open.
- Your materials database, saved-recipe list and settings are kept in **`%APPDATA%\3DPF`** on each computer. Copy that folder to back them up, or use **Export DB / Import DB** to move your materials to another computer.
- You can open the app more than once; database or settings changes made in one window reach the others when they are next opened.

Full details are in CHANGELOG.md in the repository. How to cite: CITATION.cff, or the DOI [10.5281/zenodo.19558281](https://doi.org/10.5281/zenodo.19558281)
