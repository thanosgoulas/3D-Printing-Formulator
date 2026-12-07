# Changelog

## 2.0 — December 2026

A complete redesign of the app. **The calculations are unchanged from 1.1:** the new engine was checked against the 1.1 code on 20,000 random recipes and gives the same numbers.

### New look and simpler workflow
- A new interface: a sidebar, one consistent text size and a clean recipe table.
- **Live results:** everything recalculates as you type, and there is no Solve button. Rows that aren't finished yet are skipped instead of causing errors.
- **Always starts with a blank recipe.** An empty recipe shows three steps to get started and a **Load an example** button.
- **Save asks for the recipe name** and warns before replacing a saved recipe with the same name. **New**, **Open** and closing the window all ask before discarding unsaved changes.
- **Dark mode** switch in the sidebar, four text sizes, a colour-blind safe palette and larger click targets.
- **Plain-language messages** instead of solver errors, for example "Set your binder (monomer) as Balance".
- Keyboard shortcuts for every action; **F1** opens Help.
- The File/Edit menu bar and the "Register your copy" feature are gone.

### Materials and blends
- **Type to search:** in any component box, start typing and the list filters as you type; exact names come first.
- **Blend breakdown** appears from a small blend icon next to the blend's name, so it never covers the name while you change it.
- New **functionality (f)** column. It is filled in for 50 monomers, oligomers and other reactive materials, and you can edit it.
- **Experimental:** the theoretical maximum polymerisation shrinkage of each monomer and of the blend, shown in the blend breakdown.
- The list is always sorted A–Z, with numbers in natural order (3YSZ before 10YSZ). Comma decimals such as "1,05" are accepted.
- MPDDA molecular weight corrected (226.27 → 198.22 g/mol).
- **Backup and moving computers:** Export DB, Import DB (adds and updates) and Merge DB (adds only new) keep your functionality values and blends.
- **Upgrading from 1.1:** on first start, the app offers once to add the materials you created in version 1.1.
- Blends are also recognised from their name (for example "HDDA 50% / TMPTA 50%"), so a shared recipe shows its blend breakdown even if the blend isn't saved on that computer.
- **Example formulations:** four ready-to-open recipes: alumina, 3YSZ and sodium β″-alumina from the published papers, plus an unpublished 3YSZ paste for direct ink writing.

### Files and reports
- **New PDF report:** key figures, tick boxes for weighing out, the basis of each component and blend breakdowns. Chinese, Japanese, Korean, Hindi and Cyrillic names now print correctly.
- **Copy results table** (pastes into Excel) and **Email results**.
- Recipes are saved as **`.3dpf`** files and materials databases as **`.3dpfdb`** (both plain JSON inside); version 1.1 `.json` files still open.
- **Saved recipes** list under **Open**. Drag a recipe file onto the window to open it.
- Version 1.1 recipe files open unchanged. Damaged or unusual files are handled gracefully: unreadable rows are skipped and reported.

### Help and languages
- Rewritten Help with typeset formulae and a worked example.
- 11 languages, all checked: English, Greek, French, German, Spanish, Italian, Dutch, Chinese, Japanese, Korean and Hindi.

### Windows app
- One small `.exe` (about 5 MB). No installer; it runs from any folder or a USB stick.
- Nothing is written next to the `.exe`. The materials database (`materials.3dpfdb`), saved-recipe list and settings are ordinary files in **`%APPDATA%\3DPF`**: easy to back up, and safe if the `.exe` is renamed or moved. Damaged or hand-edited data files never stop the app from starting.
- Native Save and Open dialogs. Links open in your browser.
- Clear messages if a file is open in another program, such as a PDF open in Acrobat.
- Several copies of the app can be open at once. If the app's native side ever fails to start, a plain explanation replaces Neutralino's technical error page.

### Quality
- About 260 automated checks: every screen in every language, light and dark, three window sizes and four text sizes. They also cover accessibility, keyboard-only use, Windows file handling, damaged files, extreme values, 150-component recipes, long-session memory use and random-click testing.

## 1.1 — 2026
- Desktop app (Python/tkinter) with the Inverse Solver and the Forward Formulator.
- About 200-material database with blends; blend breakdown tooltip.
- New recipe button with save prompt.
- Author and contact details standardised; Zenodo DOI and paper citations added.

## 1.0
- First release.
