// Faithful port of calculate_formulation() and solve_inverse() from formulator_1.1.py

export const FWD_MODES = ["Mass (g)", "Volume (cm3)", "wt.% to Reference", "vol.% to Reference", "wt.% of Total", "vol.% of Total"] as const;
export const INV_MODES = ["Primary", "Balance", "wt.% to Reference", "vol.% to Reference", "wt.% of Total Suspension", "vol.% of Total Suspension", "Independent Mass (g)", "Independent Vol (cm3)"] as const;
export type FwdMode = (typeof FWD_MODES)[number];
export type InvMode = (typeof INV_MODES)[number];

export interface FwdComponent { name: string; density: number; input_mode: FwdMode; value: number; ref_name: string }
export interface InvComponent { name: string; density: number; rel_mode: InvMode; value: number; ref_name: string; anchor_mode?: "Mass (g)" | "Volume (cm3)" }

export interface ResultRow { name: string; density: number; mass: number; volume: number; wt_pct: number; vol_pct: number }
export interface Result {
  rows: ResultRow[]; total_mass: number; total_volume: number; theoretical_density: number;
  solids_loading_wt?: number; solids_loading_vol?: number; scale_factor?: number;
}

class SolverError extends Error {}
export { SolverError };
const fmt4 = (x: number) => x.toFixed(4);

type W = { name: string; density: number; mode: string; value: number; ref_name: string; mass: number; volume: number };

export function calculateFormulation(components: FwdComponent[]): Result {
  const cs: W[] = components.map(c => ({ name: c.name, density: +c.density, mode: c.input_mode, value: +c.value, ref_name: c.ref_name ?? "", mass: 0, volume: 0 }));
  const comps = new Map(cs.map(c => [c.name, c] as const));
  for (const c of cs) {
    if (c.mode === "Mass (g)") { c.mass = c.value; c.volume = c.mass / c.density; }
    else if (c.mode === "Volume (cm3)") { c.volume = c.value; c.mass = c.volume * c.density; }
  }
  for (let i = 0; i < 20; i++) {
    for (const c of cs) {
      if (c.mode === "wt.% to Reference" || c.mode === "vol.% to Reference") {
        const ref = comps.get(c.ref_name);
        if (!ref) throw new SolverError(`Ref '${c.ref_name}' not found for '${c.name}'.`);
        if (!(ref.mass || ref.volume)) continue;
        if (c.mode === "wt.% to Reference") { c.mass = (c.value / 100) * ref.mass; c.volume = c.mass / c.density; }
        else { c.volume = (c.value / 100) * ref.volume; c.mass = c.volume * c.density; }
      }
    }
  }
  const pctM = cs.filter(c => c.mode === "wt.% of Total");
  const pctV = cs.filter(c => c.mode === "vol.% of Total");
  const abs = cs.filter(c => c.mode !== "wt.% of Total" && c.mode !== "vol.% of Total");
  if (pctM.length) {
    const am = sum(abs.map(c => c.mass)), ps = sum(pctM.map(c => c.value));
    if (ps >= 100) throw new SolverError("Sum of 'wt.% of Total' >= 100%.");
    const tm = am / (1 - ps / 100);
    for (const c of pctM) { c.mass = (c.value / 100) * tm; c.volume = c.mass / c.density; }
  }
  if (pctV.length) {
    const av = sum(abs.map(c => c.volume)), ps = sum(pctV.map(c => c.value));
    if (ps >= 100) throw new SolverError("Sum of 'vol.% of Total' >= 100%.");
    const tv = av / (1 - ps / 100);
    for (const c of pctV) { c.volume = (c.value / 100) * tv; c.mass = c.volume * c.density; }
  }
  const tm = sum(cs.map(c => c.mass)), tv = sum(cs.map(c => c.volume));
  if (tm === 0 || tv === 0) throw new SolverError("Total mass or volume is zero.");
  return { rows: rowsOf(cs, tm, tv), total_mass: tm, total_volume: tv, theoretical_density: tm / tv };
}

function depMassFactor(bal: string, all: W[]) {
  let fac = 0; const q: [string, number][] = [[bal, 1]]; const vis = new Set<string>();
  while (q.length) { const [rn, m] = q.shift()!;
    for (const c of all) if (c.mode === "wt.% to Reference" && c.ref_name === rn && !vis.has(c.name)) {
      vis.add(c.name); const cm = m * (c.value / 100); fac += cm; q.push([c.name, cm]); } }
  return fac;
}
function depVolFactor(bal: string, all: W[]) {
  let fac = 0; const q: [string, number][] = [[bal, 1]]; const vis = new Set<string>();
  while (q.length) { const [rn, m] = q.shift()!;
    for (const c of all) if (c.mode === "wt.% to Reference" && c.ref_name === rn && !vis.has(c.name)) {
      vis.add(c.name); const cm = m * (c.value / 100); fac += cm / c.density; q.push([c.name, cm]); } }
  return fac;
}

const SUSP = ["wt.% of Total Suspension", "vol.% of Total Suspension"];

export function solveInverse(inv: InvComponent[], targetMode: "vol.%" | "wt.%", targetValue: number,
  anchorName: string, anchorMode: string, anchorValue: number): Result {
  const cs: W[] = inv.map(c => ({ name: c.name, density: +c.density, mode: c.rel_mode, value: +c.value, ref_name: c.ref_name ?? "", mass: 0, volume: 0 }));
  const comps = new Map(cs.map(c => [c.name, c] as const));
  const T = targetValue / 100;
  if (!(T > 0 && T < 1)) throw new SolverError("Target must be 0–100.");
  const balances = cs.filter(c => c.mode === "Balance");
  if (balances.length > 1) throw new SolverError(`Only one Balance allowed. Found ${balances.length}.`);
  const anchor = comps.get(anchorName);
  if (!anchor) throw new SolverError(`Primary component '${anchorName}' not found.`);
  if (anchorMode === "Mass (g)") { anchor.mass = anchorValue; anchor.volume = anchor.mass / anchor.density; }
  else { anchor.volume = anchorValue; anchor.mass = anchor.volume * anchor.density; }
  for (const c of cs) {
    if (c.mode === "Independent Mass (g)") { c.mass = c.value; c.volume = c.mass / c.density; }
    else if (c.mode === "Independent Vol (cm3)") { c.volume = c.value; c.mass = c.volume * c.density; }
  }
  const resolveRef = (c: W) => {
    const ref = comps.get(c.ref_name);
    if (!(ref && (ref.mass || ref.volume))) return;
    if (c.mode === "wt.% to Reference") { c.mass = (c.value / 100) * ref.mass; c.volume = c.mass / c.density; }
    else if (c.mode === "vol.% to Reference") { c.volume = (c.value / 100) * ref.volume; c.mass = c.volume * c.density; }
  };
  for (let i = 0; i < 30; i++) for (const c of cs) {
    if (["Balance", "Independent Mass (g)", "Independent Vol (cm3)", ...SUSP].includes(c.mode)) continue;
    resolveRef(c);
  }
  const pgM = cs.filter(c => c.mode === "wt.% of Total Suspension");
  const pgV = cs.filter(c => c.mode === "vol.% of Total Suspension");
  if (pgM.length && sum(pgM.map(c => c.value)) >= 100) throw new SolverError("Sum of 'wt.% of Total Suspension' >= 100%.");
  if (pgV.length && sum(pgV.map(c => c.value)) >= 100) throw new SolverError("Sum of 'vol.% of Total Suspension' >= 100%.");
  const dep = new Set<string>();
  for (const bal of balances) {
    const q = [bal.name];
    while (q.length) { const rn = q.pop()!;
      for (const c of cs) if ((c.mode === "wt.% to Reference" || c.mode === "vol.% to Reference") && c.ref_name === rn && !dep.has(c.name)) { dep.add(c.name); q.push(c.name); } }
  }
  for (const c of cs) {
    if (["Balance", "Primary", ...SUSP].includes(c.mode) || dep.has(c.name)) continue;
    if (c.mass === 0 && c.volume === 0) throw new SolverError(`'${c.name}' could not be resolved. Check its Ref name.`);
  }
  let k = 1;
  if (balances.length) {
    const bal = balances[0];
    const Fm = depMassFactor(bal.name, cs), Fv = depVolFactor(bal.name, cs);
    const known = cs.filter(c => c.name !== bal.name && !dep.has(c.name) && !SUSP.includes(c.mode));
    const bsv = sum(known.filter(c => c.name === anchorName).map(c => c.volume));
    const bsm = sum(known.filter(c => c.name === anchorName).map(c => c.mass));
    const blv = sum(known.filter(c => c.name !== anchorName).map(c => c.volume));
    const blm = sum(known.filter(c => c.name !== anchorName).map(c => c.mass));
    const alv = 1 / bal.density + Fv, alm = 1 + Fm;
    const Fpv = sum(pgV.map(c => c.value / 100)), Fpm = sum(pgM.map(c => c.value / 100));
    let Mbal: number;
    if (targetMode === "vol.%") {
      const numer = bsv * ((1 - Fpv) / T - 1) - blv, denom = alv;
      if (Math.abs(denom) < 1e-12) throw new SolverError("Cannot solve: system already at target.");
      Mbal = numer / denom;
    } else {
      const numer = bsm * ((1 - Fpm) / T - 1) - blm, denom = alm;
      if (Math.abs(denom) < 1e-12) throw new SolverError("Cannot solve: system already at target.");
      Mbal = numer / denom;
    }
    if (Mbal <= 0) throw new SolverError(`No positive solution for '${bal.name}' (M=${fmt4(Mbal)} g).`);
    bal.mass = Mbal; bal.volume = Mbal / bal.density;
    for (let i = 0; i < 30; i++) for (const c of cs) { if (dep.has(c.name)) resolveRef(c); }
    k = 1;
  } else {
    const fixed = cs.filter(c => c.mode === "Independent Mass (g)" || c.mode === "Independent Vol (cm3)");
    const scalable = cs.filter(c => !fixed.includes(c));
    const anc = comps.get(anchorName)!;
    let A: number, B: number, C: number, D: number;
    if (targetMode === "vol.%") {
      A = scalable.includes(anc) ? anc.volume : 0; B = sum(scalable.map(c => c.volume));
      C = fixed.includes(anc) ? anc.volume : 0; D = sum(fixed.map(c => c.volume));
    } else {
      A = scalable.includes(anc) ? anc.mass : 0; B = sum(scalable.map(c => c.mass));
      C = fixed.includes(anc) ? anc.mass : 0; D = sum(fixed.map(c => c.mass));
    }
    const denom = T * B - A;
    if (Math.abs(denom) < 1e-12) throw new SolverError("Cannot solve: already at target.");
    k = (C - T * D) / denom;
    if (k <= 0) throw new SolverError(`No positive solution (k=${fmt4(k)}).`);
    for (const c of scalable) { c.mass *= k; c.volume *= k; }
  }
  if (pgM.length || pgV.length) {
    const non = cs.filter(c => !SUSP.includes(c.mode));
    if (pgM.length) { const am = sum(non.map(c => c.mass)), ps = sum(pgM.map(c => c.value)), gt = am / (1 - ps / 100);
      for (const c of pgM) { c.mass = (c.value / 100) * gt; c.volume = c.mass / c.density; } }
    if (pgV.length) { const av = sum(non.map(c => c.volume)), ps = sum(pgV.map(c => c.value)), gt = av / (1 - ps / 100);
      for (const c of pgV) { c.volume = (c.value / 100) * gt; c.mass = c.volume * c.density; } }
  }
  const tm = sum(cs.map(c => c.mass)), tv = sum(cs.map(c => c.volume));
  const anc = comps.get(anchorName)!;
  return { rows: rowsOf(cs, tm, tv), total_mass: tm, total_volume: tv, theoretical_density: tm / tv,
    solids_loading_wt: (anc.mass / tm) * 100, solids_loading_vol: (anc.volume / tv) * 100,
    scale_factor: balances.length ? 1 : k };
}

function sum(xs: number[]) { let s = 0; for (const x of xs) s += x; return s; }
function rowsOf(cs: W[], tm: number, tv: number): ResultRow[] {
  return cs.map(c => ({ name: c.name, density: c.density, mass: c.mass, volume: c.volume, wt_pct: (c.mass / tm) * 100, vol_pct: (c.volume / tv) * 100 }));
}

// Ideal mixing used by Create Blend: 1/rho = sum(w_i/rho_i)
export function blendDensity(parts: { density: number; wt: number }[]) {
  return 1 / sum(parts.map(p => p.wt / 100 / p.density));
}
