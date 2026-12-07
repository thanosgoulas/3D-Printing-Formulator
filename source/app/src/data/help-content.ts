import { tk } from "@/lib/i18n";

// Help text. Plain strings are translated; **bold** and $math$ are kept as markers.
export type Block =
  | { p: string } | { h: string } | { ul: string[] } | { ol: string[] }
  | { tip: string } | { warn: string } | { eq: string; note?: string }
  | { dl: [string, string][] } | { keys: [string, string][] };
export interface Section { id: string; title: string; blocks: Block[] }

export const HELP: Section[] = [
  { id: "start", title: tk("Getting started"), blocks: [
    { p: tk("The Formulator works out how much of each material to weigh for a ceramic resin or paste, in grams and cm³.") },
    { ul: [
      tk("**Inverse Solver**: you choose the loading you want (for example 45 vol.% alumina) and the app works out the amounts."),
      tk("**Forward Formulator**: you enter the amounts and the app works out the composition and density."),
    ] },
    { h: tk("Your first recipe") },
    { ol: [
      tk("Type a name in the **Recipe name** box at the top."),
      tk("Press **Add first component** and pick your powder from the list. Its density fills in automatically."),
      tk("Set the powder as **Primary** and enter how much you have, in grams or cm³."),
      tk("Add your monomer, or a monomer blend, and set it as **Balance**."),
      tk("Add the dispersant and the photoinitiator as a percentage of another component (**wt.% to Ref.**)."),
      tk("Read the amounts in the table. Results update as you type."),
      tk("Press **Save** to keep the recipe, or **Export** for a PDF report."),
    ] },
    { tip: tk("On a blank recipe, press **Load an example** to see a complete one.") },
  ] },
  { id: "inverse", title: tk("Inverse Solver"), blocks: [
    { p: tk("Use it when you know the solids loading you want and need the amounts.") },
    { h: tk("Target") },
    { p: tk("Enter the target and choose vol.% or wt.%. The target is the share of the Primary component in the whole batch.") },
    { h: tk("Rules") },
    { ul: [
      tk("Exactly one component must be **Primary**."),
      tk("At most one component can be **Balance**. The solver works out its amount."),
      tk("Without a Balance, every component that can scale is multiplied by one scale factor, **k**, shown next to the results."),
      tk("Component names must be unique."),
    ] },
    { h: tk("Typical recipe") },
    { dl: [
      ["Al2O3", tk("Primary, 200 g")],
      ["HDDA", tk("Balance")],
      ["DISPERBYK-111", tk("2 wt.% to Ref. Al2O3")],
      ["BAPO", tk("0.5 wt.% to Ref. HDDA")],
    ] },
    { p: tk("Target: 45 vol.%") },
    { tip: tk("Dose photoinitiators as **wt.% to Ref.** of the monomer or monomer blend. The target is then met exactly.") },
    { warn: tk("With a vol.% target, additives set as **wt.% of Total** leave the Primary slightly below the target, because their volume is added after the Balance is solved.") },
  ] },
  { id: "forward", title: tk("Forward Formulator"), blocks: [
    { p: tk("Use it when you already know the amounts and want the composition.") },
    { p: tk("Give each component in one of these ways:") },
    { dl: [
      ["Mass (g)", tk("The grams you weigh out.")],
      ["Volume (cm³)", tk("The cm³ you measure out.")],
      ["wt.% to Ref.", tk("A percentage of another component's mass.")],
      ["vol.% to Ref.", tk("A percentage of another component's volume.")],
      ["wt.% of Total", tk("A percentage of the whole batch mass.")],
      ["vol.% of Total", tk("A percentage of the whole batch volume.")],
    ] },
    { p: tk("The ways can be mixed freely. The order of the rows does not change the results.") },
  ] },
  { id: "relationships", title: tk("Relationships"), blocks: [
    { p: tk("In the Inverse Solver, each component relates to the others in one of these ways:") },
    { dl: [
      ["Primary", tk("The component whose loading you target, usually the ceramic powder. Enter its mass or volume.")],
      ["Balance", tk("The component the solver adjusts to hit the target, usually the monomer. Leave its value empty.")],
      ["wt.% to Ref.", tk("A percentage of another component's mass, for example 2 wt.% dispersant on the powder.")],
      ["vol.% to Ref.", tk("A percentage of another component's volume.")],
      ["wt.% of Total", tk("A percentage of the whole batch mass. It is added after the Balance is solved.")],
      ["vol.% of Total", tk("A percentage of the whole batch volume. It is added after the Balance is solved.")],
      ["Indep. mass", tk("A fixed mass in grams that never scales.")],
      ["Indep. vol.", tk("A fixed volume in cm³ that never scales.")],
    ] },
    { p: tk("For percentages of another component, choose that component in the **Of / basis** column.") },
  ] },
  { id: "materials", title: tk("Materials and blends"), blocks: [
    { p: tk("The database holds about 200 materials with density, refractive index (RI) and molecular weight (MW). Picking a material in the Component box fills in its density.") },
    { ul: [
      tk("Open **Materials DB** in the sidebar to add, edit or delete materials."),
      tk("**Create blend** mixes up to six materials by wt.%. Its density is calculated by ideal mixing, and the blend is saved as one material."),
      tk("In a recipe, hover over a blend's name to see how much of each material to weigh."),
      tk("The **f** column is the functionality: the number of reactive C=C groups per molecule (0 for non-reactive materials)."),
      tk("Experimental: the blend tooltip also shows the theoretical maximum volume shrinkage at full C=C conversion, $S_{max} = -1.38 + 2668\\,f\\rho/M_w$ %, combined by volume fraction. Measured shrinkage is usually lower."),
      tk("**Export DB** saves your database as a file. **Import DB** adds or updates materials from a file. **Merge DB** adds only new materials."),
      tk("In the Windows app, your materials database (**materials.3dpfdb**), saved recipes and settings are kept in **%APPDATA%\\3DPF**. Copy that folder to back everything up."),
      tk("Back up your database regularly with **Export DB**; the file can be loaded on any computer with **Import DB** or **Merge DB**."),
      tk("Coming from version 1.1? On first start the app offers to add the materials you created there. The old file is in **%APPDATA%\\3DPrintingFormulator**, so you can also use **Merge DB** on it yourself."),
    ] },
    { warn: tk("Density depends on grade, purity and temperature. Check values against your supplier's datasheet before critical use.") },
  ] },
  { id: "files", title: tk("Saving and exporting"), blocks: [
    { ul: [
      tk("**Save** asks for the recipe name, saves a .3dpf file where you choose and lists the recipe under **Open → Saved recipes**."),
      tk("**Open** loads a recipe file (.3dpf), including .json recipes from version 1.1."),
      tk("You can also drag a recipe file onto the window to open it."),
      tk("**Export → PDF report** creates an A4 report with a tick box for each component and the blend breakdown."),
      tk("**Export → Copy results table** copies the table so you can paste it into Excel."),
      tk("The app always starts with a blank recipe and asks before discarding unsaved changes."),
    ] },
  ] },
  { id: "settings", title: tk("Settings and shortcuts"), blocks: [
    { ul: [
      tk("**Dark mode**: the switch at the bottom of the sidebar."),
      tk("**Settings**: language, text size, colour-blind palette, confirmation before removing, larger click targets."),
    ] },
    { h: tk("Keyboard shortcuts") },
    { keys: [
      ["Ctrl+N", tk("New recipe")], ["Ctrl+O", tk("Open a recipe file")], ["Ctrl+S", tk("Save")],
      ["Ctrl+P", tk("PDF report")], ["Ctrl+Shift+C", tk("Copy results table")], ["Ctrl+D", tk("Dark mode")],
      ["Ctrl+1", tk("Inverse Solver")], ["Ctrl+2", tk("Forward Formulator")], ["Ctrl+M", tk("Materials database")],
      ["Ctrl+,", tk("Settings")], ["Ctrl+ +  /  Ctrl+ −", tk("Bigger / smaller text")], ["Ctrl+0", tk("Normal text size")], ["F1", tk("Help")],
    ] },
  ] },
  { id: "theory", title: tk("Formulae and theory"), blocks: [
    { p: tk("All calculations assume ideal mixing: volumes add up with no change on mixing.") },
    { h: tk("Notation") },
    { dl: [
      ["$m_i,\\ V_i,\\ \\rho_i$", tk("mass (g), volume (cm³) and density (g/cm³) of component i")],
      ["$M,\\ V$", tk("total mass and total volume of the batch")],
      ["$x_i$", tk("the percentage entered for component i")],
      ["$T$", tk("the target as a fraction, for example 45 % → 0.45")],
    ] },
    { h: tk("Mass, volume and composition") },
    { eq: "V_i = \\dfrac{m_i}{\\rho_i} \\qquad M = \\sum_i m_i \\qquad V = \\sum_i V_i \\qquad \\rho_{\\text{mix}} = \\dfrac{M}{V}" },
    { eq: "\\text{wt.\\%}_i = 100\\,\\dfrac{m_i}{M} \\qquad \\text{vol.\\%}_i = 100\\,\\dfrac{V_i}{V}" },
    { h: tk("Percentage of another component") },
    { eq: "m_i = \\dfrac{x_i}{100}\\, m_{\\text{ref}} \\qquad\\text{or}\\qquad V_i = \\dfrac{x_i}{100}\\, V_{\\text{ref}}" },
    { h: tk("Percentage of the whole batch") },
    { eq: "M = \\dfrac{M_{\\text{rest}}}{1 - S}, \\qquad S = \\sum_j \\dfrac{x_j}{100}, \\qquad m_i = \\dfrac{x_i}{100}\\, M", note: tk("The same applies to volumes for vol.% of Total.") },
    { h: tk("Inverse Solver with a Balance") },
    { p: tk("The Balance mass $M_B$ is found so that the Primary meets the target:") },
    { eq: "M_B\\left(\\dfrac{1}{\\rho_B} + F_v\\right) = V_P\\left(\\dfrac{1 - F_{pv}}{T} - 1\\right) - V_{\\text{kn}} \\qquad (\\text{vol.\\% target})" },
    { eq: "M_B\\,(1 + F_m) = M_P\\left(\\dfrac{1 - F_{pm}}{T} - 1\\right) - M_{\\text{kn}} \\qquad (\\text{wt.\\% target})" },
    { dl: [
      ["$V_P,\\ M_P$", tk("volume and mass of the Primary")],
      ["$V_{\\text{kn}},\\ M_{\\text{kn}}$", tk("volume and mass of the other components already known")],
      ["$F_m,\\ F_v$", tk("mass and volume of the components set as a percentage of the Balance, per gram of Balance")],
      ["$F_{pv},\\ F_{pm}$", tk("sum of the vol.% of Total fractions, and of the wt.% of Total fractions")],
    ] },
    { h: tk("Inverse Solver without a Balance") },
    { p: tk("Every component that can scale is multiplied by $k$:") },
    { eq: "k = \\dfrac{C - T\\,D}{T\\,B - A}" },
    { p: tk("$A$ and $B$ are the Primary and the total amount of the scalable components, $C$ and $D$ the same for the fixed components (volumes for a vol.% target, masses for a wt.% target).") },
    { h: tk("Blend density") },
    { eq: "\\dfrac{1}{\\rho_{\\text{blend}}} = \\sum_i \\dfrac{w_i}{\\rho_i}", note: tk("where $w_i$ is the weight fraction of each material in the blend.") },
    { h: tk("Worked example") },
    { p: tk("200 g Al2O3 ($\\rho$ = 3.98 g/cm³) in HDDA ($\\rho$ = 1.01 g/cm³), target 45 vol.%:") },
    { eq: "V_P = \\dfrac{200}{3.98} = 50.25\\ \\text{cm}^3 \\qquad V_B = V_P\\left(\\dfrac{1}{0.45} - 1\\right) = 61.42\\ \\text{cm}^3" },
    { eq: "m_B = 61.42 \\times 1.01 = 62.03\\ \\text{g} \\qquad \\dfrac{50.25}{50.25 + 61.42} = 45.0\\ \\text{vol.\\%}" },
  ] },
  { id: "about", title: tk("About"), blocks: [
    { p: "The 3D Printing Formulator 2.0 · © 2026 Dr Thanos Goulas · thanosgoulas@outlook.com" },
    { h: tk("Citation") },
    { p: tk("If you use this software in your research, please cite it:") },
    { p: "Goulas, A. (2026). The 3D Printing Formulator [Software]. https://doi.org/10.5281/zenodo.19558281" },
    { p: tk("Example formulations come from:") },
    { ul: [
      "Goulas et al. (2025). Enabling accessible additive manufacturing of alumina ceramics through formulation design. Materials & Design, 114601. https://doi.org/10.1016/j.matdes.2025.114601",
      "Goulas et al. (2025). Formulation-driven additive manufacturing of 3YSZ advanced ceramics via digital light processing. Open Ceramics, 100785. https://doi.org/10.1016/j.oceram.2025.100785",
    ] },
    { h: tk("Disclaimer") },
    { p: tk("Densities come from Sigma-Aldrich, PubChem, NIST, the CRC Handbook and manufacturer datasheets. They can vary with grade, purity, temperature and supplier. The developer accepts no responsibility for errors arising from unverified values.") },
    { p: tk("To report an error or suggest a material, email thanosgoulas@outlook.com.") },
  ] },
];
