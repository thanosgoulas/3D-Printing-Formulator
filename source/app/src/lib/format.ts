import type { Result } from "./engine";
/** Two decimals; very large amounts (a million or more) switch to scientific notation so they still fit their column. */
export const f2 = (x: number) => (Math.abs(x) >= 1e6 ? x.toExponential(3).replace("e+", "e") : x.toFixed(2));
const full2 = (x: number) => x.toFixed(2);
export const f3 = (x: number) => x.toFixed(3);
/** Tab-separated table — pastes straight into Excel */
export function resultToTsv(result: Result, recipe: string) {
  const lines = [`Recipe\t${recipe}`, "", ["Component", "Density (g/cm3)", "Mass (g)", "Volume (cm3)", "wt.%", "vol.%"].join("\t")];
  for (const r of result.rows) lines.push([r.name, f3(r.density), full2(r.mass), full2(r.volume), full2(r.wt_pct), full2(r.vol_pct)].join("\t"));
  lines.push(["TOTAL", "", full2(result.total_mass), full2(result.total_volume), "100.00", "100.00"].join("\t"));
  lines.push("", `Theoretical density (g/cm3)\t${result.theoretical_density.toFixed(4)}`);
  if (result.solids_loading_wt != null) lines.push(`Primary wt.%\t${f2(result.solids_loading_wt)}`, `Primary vol.%\t${f2(result.solids_loading_vol!)}`);
  return lines.join("\n");
}
