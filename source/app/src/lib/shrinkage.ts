import type { Material } from "@/lib/materials";

/**
 * Theoretical maximum volumetric shrinkage at 100 % C=C conversion
 * (Moeck, Bianchi, Petry, Weder, Helsby — "Shrinkage of UV Oligomers and Monomers", RadLab/Rahn):
 *   S_max (%) = −1.38 + 2668 × f × ρ / MW
 * Returns 0 for non-reactive materials (f = 0) and null when f, ρ or MW is missing.
 */
export function maxShrinkage(m: Pick<Material, "functionality" | "density" | "mw"> | undefined): number | null {
  if (!m || m.functionality == null) return null;
  if (m.functionality === 0) return 0;
  if (!(m.mw && m.mw > 0 && m.density > 0)) return null;
  return Math.max(0, -1.38 + 2668 * m.functionality * m.density / m.mw);
}

/** Blend shrinkage by the additive rule, weighting each monomer by its volume fraction in the blend. */
export function blendShrinkage(blend: { acronym: string; wt_pct: number }[], db: Material[]) {
  const rows = blend.map(b => { const m = db.find(x => x.acronym === b.acronym); return { ...b, m, s: maxShrinkage(m) }; });
  const missing = rows.filter(r => r.s == null).map(r => r.acronym);
  const vols = rows.map(r => (r.m && r.m.density > 0 ? r.wt_pct / r.m.density : 0));
  const vt = vols.reduce((a, b) => a + b, 0);
  const total = missing.length || !(vt > 0) ? null : rows.reduce((a, r, i) => a + (vols[i] / vt) * (r.s as number), 0);
  return { perComponent: new Map(rows.map(r => [r.acronym, r.s] as const)), total, missing };
}
