# The 3D Printing Formulator

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.19558281.svg)](https://doi.org/10.5281/zenodo.19558281)

A calculator for ceramic resin and paste formulations used in **vat photopolymerisation (DLP/SLA)** and **direct ink writing**. Tell it the solids loading you want and it works out how much of each material to weigh, or give it your amounts and it works out the composition.

**Version 2.0** · Windows · by Dr Athanasios (Thanos) Goulas

![The Inverse Solver with a 45 vol.% alumina recipe](docs/screenshots/inverse-solver.png)

---

## Download

1. Go to **[Releases](../../releases/latest)** and download **`3D Printing Formulator 2.0 Windows.zip`**.
2. Unzip it anywhere: Desktop, Documents or a USB stick. There is nothing to install.
3. Double-click **`3D Printing Formulator 2.0.exe`**.

**Windows SmartScreen** may say it "protected your PC" the first time, because the app is not code-signed. Click **More info → Run anyway**.

**Requirements:** Windows 10 or 11 with the Microsoft Edge WebView2 Runtime. Windows 11 and up-to-date Windows 10 already have it; if the app asks for it, install it from [Microsoft](https://developer.microsoft.com/microsoft-edge/webview2/).

## What it does

**Inverse Solver**: choose a target loading, get the amounts.
Set your powder as **Primary** (how much you have), your monomer or monomer blend as **Balance**, and add the rest as percentages of other components. The app solves the Balance amount so the powder hits your target, for example 45 vol.% or 80 wt.%.

**Forward Formulator**: enter the amounts, get the composition.
Give each component as a mass, a volume or a percentage of another component or of the whole batch. The app calculates wt.%, vol.% and the mixture density.

Results update as you type; there is no Solve button.

### Features

- **About 200 materials** with density, refractive index, molecular weight and, for monomers, functionality. You can add your own.
- **Monomer blends** saved as one material, with their density calculated by ideal mixing. Hover over or click the blend icon next to a blend in a recipe to see how much of each monomer to weigh.
- **PDF report** with a tick box for each component and the blend breakdown, ready for the lab notebook.
- **Copy results table** for pasting into Excel, or email the results.
- **Saved recipes** as `.json` files, including recipe files from version 1.1. You can also drag a recipe file onto the window to open it.
- **11 languages:** English, Ελληνικά, Français, Deutsch, Español, Italiano, Nederlands, 中文, 日本語, 한국어, हिन्दी.
- **Dark mode**, four text sizes, a colour-blind safe palette and larger click targets.
- **Keyboard shortcuts** for everything (press **F1** for Help).
- **Help** with the formulae written out properly and a worked example.

| | |
|---|---|
| ![Blend breakdown](docs/screenshots/blend-breakdown.png) | ![Materials database](docs/screenshots/materials-database.png) |
| ![Help with typeset formulae](docs/screenshots/help-formulae.png) | ![Dark mode](docs/screenshots/dark-mode.png) |

<p align="center"><img src="docs/screenshots/pdf-report.png" alt="PDF report" width="420"></p>

## Example formulations

The [`examples`](examples) folder holds four ready-to-open recipes. Click one, then **Download raw file** (the ⤓ icon) to save it. Open them with **Open → Open a recipe file…** or drag them onto the window.

| Recipe | Material and process | Source |
|---|---|---|
| `Al2O3 (j.matdes.2025.114601).json` | Alumina, 48 vol.%, vat photopolymerisation (DLP) | Goulas et al. (2025), *Materials & Design*, [10.1016/j.matdes.2025.114601](https://doi.org/10.1016/j.matdes.2025.114601) |
| `3YSZ (j.oceram.2025.100785).json` | 3 mol.% yttria-stabilised zirconia, 46 vol.%, DLP | Goulas et al. (2025), *Open Ceramics*, [10.1016/j.oceram.2025.100785](https://doi.org/10.1016/j.oceram.2025.100785) |
| `BASE (j.apmt.2024.102276).json` | Sodium β″-alumina solid electrolyte, 46 vol.%, DLP | Goulas et al. (2024), *Applied Materials Today*, [10.1016/j.apmt.2024.102276](https://doi.org/10.1016/j.apmt.2024.102276) |
| `DIW - 45 vol.% CY3Z-RS (ZirPro).json` | 3YSZ (Saint-Gobain ZirPro CY3Z-RS), 45 vol.% aqueous paste, direct ink writing | Unpublished |

Each recipe is scaled to a convenient batch size; change the Primary amount to scale it to yours.

## Your data

**Recipes** are ordinary `.json` files saved wherever you choose. They work on any computer.

**The materials database, the "Saved recipes" list and your settings** are kept **on each computer**, in your Windows user profile (`%APPDATA%`):

- Using the app on a new computer or from a USB stick on several computers? Use **Materials DB → Export DB** on one computer and **Import DB** on the other.
- The app keeps these under its own file name. **If you rename the `.exe`, it starts with a fresh database and settings.** Your recipe files are not affected.
- The app writes nothing next to the `.exe`, so it stays tidy on a USB stick. It remembers its window size in `%APPDATA%\3DPrintingFormulator`, the same folder version 1.1 used.

### Backing up the materials database

In **Materials DB**:

| Button | What it does |
|---|---|
| **Export DB** | Saves the whole database as a file: your materials, blends, edits and functionality values. |
| **Import DB** | Loads a database file: adds new materials **and updates** existing ones with the file's values. |
| **Merge DB** | Adds only the materials you don't have yet. Nothing you already have is changed. |
| **Copy as JSON** | Copies the database as text. |

Export your database now and then, especially before moving to a new computer.

### Upgrading from version 1.1

- **Recipes:** version 1.1 recipe files open as they are.
- **Materials database:** version 1.1 kept it in `%APPDATA%\3DPrintingFormulator\3dpformulator_materialsdatabase.json`. The first time version 2.0 starts, it looks for that file. If you added materials or blends in 1.1, it lists them and offers to add them. It asks only once.
- **Values you changed in 1.1:** if you changed the values of built-in materials in 1.1 (for example a different density), the automatic offer leaves those alone. Bring them across with **Import DB** on the old file.
- **Doing it by hand:** you can also use **Merge DB** on that file at any time.

## What's new in 2.0

The 2.0 release is a complete redesign. The calculations are **unchanged from version 1.1**: every result was checked against 1.1 on 20,000 random recipes. See [CHANGELOG.md](CHANGELOG.md) for the full list.

### Experimental: theoretical polymerisation shrinkage

The blend breakdown also shows each monomer's **theoretical maximum volume shrinkage** at full C=C conversion, and the blend's, combined by volume fraction:

```math
S_{\max}\,(\%) = -1.38 + 2668\,\frac{f\,\rho}{M_w}
```

Here $f$ is the functionality (reactive C=C groups per molecule), $\rho$ the density and $M_w$ the molecular weight. The equation is from A. Moeck et al., *Shrinkage of UV Oligomers and Monomers*. Measured shrinkage is usually lower, often about half to three quarters of this, because real conversion is below 100 %. Treat it as an upper limit for comparing resins.

> Moeck, A., Bianchi, R., Petry, V., Weder, R., & Helsby, D. (2014). Shrinkage of UV oligomers and monomers. In *Proceedings of the RadTech 2014 UV & EB Technology Expo & Conference*, Rosemont, IL, USA. RadTech International North America. [radtech.org/proceedings/2014](https://radtech.org/proceedings/2014/papers/Formulation/Moeck%20-%20Shrinkage%20of%20UV%20Oligomers%20and%20Monomers.pdf)

## Good to know

- **Inverse recipes need a Balance component.** This is normally the monomer or monomer blend that is balanced to reach the solids loading. Enter monomer mixtures as a **blend** set as Balance, rather than as separate rows.
- **Photoinitiators** are usually dosed as a percentage of the monomer: choose **wt.% to Ref.** and pick the monomer. Typical values are BAPO 0.5 wt.% and TPO 1 wt.%.
- **Whole-batch percentages:** in the Forward Formulator, using **wt.% of Total** and **vol.% of Total** in the same recipe gives values that are very slightly approximate. This is the same as version 1.1. Either one on its own is exact.
- **One copy at a time:** run only one copy of the app at a time. A second copy may refuse to start, or may not be able to save or open files. If that happens the app shows a message, and closing every copy and reopening fixes it.
- **Check your densities:** database values come from Sigma-Aldrich, PubChem, NIST, the CRC Handbook and manufacturer datasheets. Always check them against your supplier's datasheet.

## Citation

If you use the Formulator in your research, please cite it:

> Goulas, A. (2026). *The 3D Printing Formulator* (Version 2.0) [Software]. https://doi.org/10.5281/zenodo.19558281

The example formulations come from:

- Goulas et al. (2024). Digital light processing of sodium-beta-alumina ceramic electrolytes. *Applied Materials Today*, 102276. https://doi.org/10.1016/j.apmt.2024.102276
- Goulas et al. (2025). Enabling accessible additive manufacturing of alumina ceramics through formulation design. *Materials & Design*, 114601. https://doi.org/10.1016/j.matdes.2025.114601
- Goulas et al. (2025). Formulation-driven additive manufacturing of 3YSZ advanced ceramics via digital light processing. *Open Ceramics*, 100785. https://doi.org/10.1016/j.oceram.2025.100785

GitHub's **"Cite this repository"** button uses [CITATION.cff](CITATION.cff).

## For developers

- [docs/BUILDING.md](docs/BUILDING.md): build the Windows app from source.
- [docs/TESTING.md](docs/TESTING.md): the automated test suites and how to run them.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the code is organised.

## Licence

Copyright © 2026 Dr Athanasios (Thanos) Goulas. All rights reserved. Free for non-commercial academic and research use with attribution; see [LICENCE.md](LICENCE.md). Open-source components keep their own licences; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Feedback

To report a problem, suggest a material or correct a value, open an [issue](../../issues) or email **thanosgoulas@outlook.com**.
