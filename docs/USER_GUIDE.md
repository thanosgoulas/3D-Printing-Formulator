# User guide: The 3D Printing Formulator 2.0

Press **F1** in the app for the built-in Help, which has the formulae and a worked example. This page covers the rest.

## What the app does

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
- **Recipe files** (`.3dpf`) you can keep anywhere and share; version 1.1 `.json` recipes open too. You can also drag a recipe file onto the window to open it.
- **11 languages:** English, Ελληνικά, Français, Deutsch, Español, Italiano, Nederlands, 中文, 日本語, 한국어, हिन्दी.
- **Dark mode**, four text sizes, a colour-blind safe palette and larger click targets.
- **Keyboard shortcuts** for everything (press **F1** for Help).
- **Help** with the formulae written out properly and a worked example.

| | |
|---|---|
| ![Blend breakdown](screenshots/blend-breakdown.png) | ![Materials database](screenshots/materials-database.png) |
| ![Help with typeset formulae](screenshots/help-formulae.png) | ![Dark mode](screenshots/dark-mode.png) |

<p align="center"><img src="docs/screenshots/pdf-report.png" alt="PDF report" width="420"></p>

## Your data

**Recipes** are `.3dpf` files saved wherever you choose. They work on any computer. (Inside, they are plain JSON text.)

**Everything else** is kept in one folder on each computer, **`%APPDATA%\3DPF`** (type it into the File Explorer address bar to open it):

| File | What it holds |
|---|---|
| `materials.3dpfdb` | Your materials database: built-in materials, your own materials, blends and edits |
| `saved-recipes.json` | The **Open → Saved recipes** list |
| `settings.json` | Language, dark mode, text size and other settings |
| `.tmp\` | The window's size and position |

- **Back up** everything by copying the `3DPF` folder, or just `materials.3dpfdb`.
- **New computer, or the app on a USB stick on several computers?** Use **Materials DB → Export DB** on one and **Import DB** on the other, or copy `materials.3dpfdb` into the other computer's `3DPF` folder while the app is closed.
- The app writes nothing next to the `.exe`, so it stays tidy on a USB stick, and you can rename or move the `.exe` without losing anything.
- Windows' built-in browser engine, which draws the app's window, also keeps a folder of temporary files named after the `.exe` (`%APPDATA%\3D Printing Formulator 2.0.exe`). Nothing of yours is kept there.

### Backing up the materials database

In **Materials DB**:

| Button | What it does |
|---|---|
| **Export DB** | Saves the whole database as a `.3dpfdb` file: your materials, blends, edits and functionality values. |
| **Import DB** | Loads a database file (`.3dpfdb`, or `.json` from version 1.1): adds new materials **and updates** existing ones with the file's values. |
| **Merge DB** | Adds only the materials you don't have yet. Nothing you already have is changed. |
| **Copy as JSON** | Copies the database as text. |

Export your database now and then, especially before moving to a new computer.

### Upgrading from version 1.1

- **Recipes:** version 1.1 `.json` recipe files open as they are. Saving them again stores them as `.3dpf`.
- **Materials database:** version 1.1 kept it in `%APPDATA%\3DPrintingFormulator\3dpformulator_materialsdatabase.json`. The first time version 2.0 starts, it looks for that file. If you added materials or blends in 1.1, it lists them and offers to add them. It asks only once.
- **Values you changed in 1.1:** if you changed the values of built-in materials in 1.1 (for example a different density), the automatic offer leaves those alone. Bring them across with **Import DB** on the old file.
- **Doing it by hand:** you can also use **Merge DB** on that file at any time.

## What's new in 2.0

The 2.0 release is a complete redesign. The calculations are **unchanged from version 1.1**: every result was checked against 1.1 on 20,000 random recipes. See [CHANGELOG.md](../CHANGELOG.md) for the full list.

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
- **More than one window:** you can open the app more than once, for example to compare two recipes. Changes to the materials database or settings made in one window reach the others the next time they are opened, and if two windows both change the database, the most recent change replaces the other window's.
- **Check your densities:** database values come from Sigma-Aldrich, PubChem, NIST, the CRC Handbook and manufacturer datasheets. Always check them against your supplier's datasheet.
