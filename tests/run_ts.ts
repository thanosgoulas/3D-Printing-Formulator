import { calculateFormulation, solveInverse } from "../app/src/lib/engine.ts";
import { readFileSync, writeFileSync } from "node:fs";
const cases = JSON.parse(readFileSync("cases.json", "utf8"));
const t0 = performance.now();
const out = cases.map((c: any) => { try {
  if (c.kind === "fwd") return calculateFormulation(c.comps);
  const anc = c.comps.find((x: any) => x.rel_mode === "Primary");
  return solveInverse(c.comps, c.target[0], c.target[1], anc.name, anc.anchor_mode ?? "Mass (g)", anc.value);
} catch (e: any) { return { error: e.message, crash: !(e && e.constructor && e.constructor.name === "SolverError") ? String(e) : undefined }; } });
writeFileSync("ts.json", JSON.stringify(out));
console.error(`TS engine: ${cases.length} cases in ${(performance.now() - t0).toFixed(0)} ms`);
