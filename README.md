# The 3D Printing Formulator

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.19558281.svg)](https://doi.org/10.5281/zenodo.19558281)

Work out ceramic resin and paste formulations for **vat photopolymerisation (DLP/SLA)** and **direct ink writing**. Choose the solids loading you want and the app tells you how much of each material to weigh.

![The 3D Printing Formulator](docs/screenshots/inverse-solver.png)

## Download

1. Go to **[Releases](../../releases/latest)** and download **`3D Printing Formulator v2.0.zip`**.
2. Unzip it anywhere, even on a USB stick. There is nothing to install.
3. Double-click **`3D Printing Formulator 2.0.exe`**.

Windows 10 or 11. If Windows SmartScreen warns you the first time, click **More info → Run anyway**.

## Example formulations

Ready-to-open recipes in the [`examples`](examples) folder:

- [Alumina, 48 vol.%, DLP](examples/Al2O3%20(j.matdes.2025.114601).3dpf): Goulas et al. (2025), *Materials & Design*
- [3YSZ, 46 vol.%, DLP](examples/3YSZ%20(j.oceram.2025.100785).3dpf): Goulas et al. (2025), *Open Ceramics*
- [Sodium β″-alumina, 46 vol.%, DLP](examples/BASE%20(j.apmt.2024.102276).3dpf): Goulas et al. (2024), *Applied Materials Today*
- [3YSZ (ZirPro CY3Z-RS), 45 vol.% paste, direct ink writing](examples/DIW%20-%2045%20vol.%25%20CY3Z-RS%20(ZirPro).3dpf)

## Materials database

The [`materials database`](materials%20database) folder has the latest database to download: [December 2026](materials%20database/December%202026.3dpfdb) (202 materials). In the app, open the materials database and click **Import DB**.

## More

- **[User guide](docs/USER_GUIDE.md)**: features, where your data is kept, backups, upgrading from 1.1
- **[What's new in 2.0](CHANGELOG.md)**
- For developers: [building](docs/BUILDING.md), [testing](docs/TESTING.md), [code layout](docs/ARCHITECTURE.md)

## How to cite

If you use the Formulator in your research, please cite it:

> Goulas, A. (2026). *The 3D Printing Formulator* (Version 2.0) [Software]. https://doi.org/10.5281/zenodo.19558281

The example formulations come from:

- Goulas et al. (2024). Digital light processing of sodium-beta-alumina ceramic electrolytes. *Applied Materials Today*, 102276. https://doi.org/10.1016/j.apmt.2024.102276
- Goulas et al. (2025). Enabling accessible additive manufacturing of alumina ceramics through formulation design. *Materials & Design*, 114601. https://doi.org/10.1016/j.matdes.2025.114601
- Goulas et al. (2025). Formulation-driven additive manufacturing of 3YSZ advanced ceramics via digital light processing. *Open Ceramics*, 100785. https://doi.org/10.1016/j.oceram.2025.100785

GitHub's **"Cite this repository"** button uses [CITATION.cff](CITATION.cff).

## Licence

© 2026 Dr Athanasios (Thanos) Goulas. Free for non-commercial academic and research use with attribution; see [LICENCE.md](LICENCE.md).

Questions or corrections: **thanosgoulas@outlook.com**
