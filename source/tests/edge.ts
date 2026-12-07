import { calculateFormulation, solveInverse } from "../app/src/lib/engine.ts";
const P = (v = 100) => ({ name: "P", density: 3.98, rel_mode: "Primary", value: v, ref_name: "", anchor_mode: "Mass (g)" } as any);
const cases: [string, () => any][] = [
  ["fwd circular A<->B", () => calculateFormulation([{ name: "A", density: 1, input_mode: "wt.% to Reference", value: 10, ref_name: "B" }, { name: "B", density: 1, input_mode: "wt.% to Reference", value: 10, ref_name: "A" }] as any)],
  ["fwd self-ref", () => calculateFormulation([{ name: "A", density: 1, input_mode: "Mass (g)", value: 10, ref_name: "" }, { name: "B", density: 1, input_mode: "wt.% to Reference", value: 10, ref_name: "B" }] as any)],
  ["inv circular", () => solveInverse([P(), { name: "B", density: 1, rel_mode: "Balance", value: 0, ref_name: "" }, { name: "X", density: 1, rel_mode: "wt.% to Reference", value: 5, ref_name: "Y" }, { name: "Y", density: 1, rel_mode: "wt.% to Reference", value: 5, ref_name: "X" }] as any, "vol.%", 45, "P", "Mass (g)", 100)],
  ["inv balance refs itself chain", () => solveInverse([P(), { name: "B", density: 1, rel_mode: "Balance", value: 0, ref_name: "" }, { name: "X", density: 1, rel_mode: "wt.% to Reference", value: 5, ref_name: "B" }, { name: "Y", density: 1, rel_mode: "wt.% to Reference", value: 5, ref_name: "X" }] as any, "vol.%", 45, "P", "Mass (g)", 100)],
  ["inv only primary", () => solveInverse([P()] as any, "vol.%", 45, "P", "Mass (g)", 100)],
  ["inv primary + balance huge", () => solveInverse([P(1e12), { name: "B", density: 1, rel_mode: "Balance", value: 0, ref_name: "" }] as any, "vol.%", 45, "P", "Mass (g)", 1e12)],
  ["inv primary tiny", () => solveInverse([P(1e-12), { name: "B", density: 1, rel_mode: "Balance", value: 0, ref_name: "" }] as any, "vol.%", 45, "P", "Mass (g)", 1e-12)],
  ["inv target 99.999", () => solveInverse([P(), { name: "B", density: 1, rel_mode: "Balance", value: 0, ref_name: "" }] as any, "vol.%", 99.999, "P", "Mass (g)", 100)],
  ["inv ref to suspension comp", () => solveInverse([P(), { name: "B", density: 1, rel_mode: "Balance", value: 0, ref_name: "" }, { name: "S", density: 1, rel_mode: "wt.% of Total Suspension", value: 1, ref_name: "" }, { name: "Z", density: 1, rel_mode: "wt.% to Reference", value: 10, ref_name: "S" }] as any, "vol.%", 45, "P", "Mass (g)", 100)],
  ["fwd ref to wt% of total", () => calculateFormulation([{ name: "A", density: 1, input_mode: "Mass (g)", value: 10, ref_name: "" }, { name: "S", density: 1, input_mode: "wt.% of Total", value: 10, ref_name: "" }, { name: "Z", density: 1, input_mode: "wt.% to Reference", value: 50, ref_name: "S" }] as any)],
];
for (const [n, f] of cases) { try { const r = f(); console.log(n.padEnd(34), "OK", "M=", r.total_mass, r.rows.map((x: any) => `${x.name}:${x.mass.toFixed(4)}`).join(" "), r.solids_loading_vol ?? ""); } catch (e: any) { console.log(n.padEnd(34), "ERR", e.message); } }
