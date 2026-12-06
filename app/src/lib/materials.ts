import defaults from "@/data/materials.json";
export interface Material { acronym: string; name: string; density: number; ri: number | null; mw: number | null; functionality?: number | null; blend_components?: { acronym: string; wt_pct: number }[] }
export const DEFAULT_MATERIALS = defaults as Material[];

export const sortDb = (db: Material[]) => [...db].sort((a, b) => a.acronym.localeCompare(b.acronym, undefined, { numeric: true, sensitivity: "base" }));

/** Convert old single-name entries ("ACR (Full name)") to acronym/name split, as in the desktop app. */
/** Keep only well-formed database entries (used when loading saved data or importing files). */
export function cleanDb(list: unknown): Material[] {
  if (!Array.isArray(list)) return [];
  const out: Material[] = []; const seen = new Set<string>();
  for (const x of list) {
    if (!x || typeof x !== "object") continue;
    let m: Material; try { m = migrateEntry(x); } catch { continue; }
    const fin = (v: unknown) => (v == null || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);
    if (!m.acronym || !(m.density > 0) || !Number.isFinite(m.density) || seen.has(m.acronym)) continue;
    seen.add(m.acronym);
    const fn = fin(m.functionality);
    out.push({ ...m, name: String(m.name ?? ""), ri: fin(m.ri), mw: fin(m.mw), functionality: fn != null && fn >= 0 ? Math.round(fn) : null,
      ...(Array.isArray(m.blend_components) ? { blend_components: m.blend_components.filter(b => b && typeof b.acronym === "string" && Number.isFinite(Number(b.wt_pct))).map(b => ({ acronym: b.acronym, wt_pct: Number(b.wt_pct) })) } : {}) });
  }
  return out;
}
export function migrateEntry(m: any): Material {
  if ("acronym" in m) return { acronym: String(m.acronym ?? "").trim(), name: m.name ?? "", density: Number(m.density), ri: m.ri ?? null, mw: m.mw ?? null, functionality: m.functionality ?? null, ...(m.blend_components ? { blend_components: m.blend_components } : {}) };
  const combined: string = m.name ?? ""; let acronym = combined, name = "";
  const idx = combined.indexOf(" (");
  if (idx >= 0) { acronym = combined.slice(0, idx); name = combined.slice(idx + 2).replace(/\)+$/, ""); }
  return { acronym, name, density: Number(m.density ?? 1), ri: m.ri ?? null, mw: m.mw ?? null };
}
export function isValidDbFile(data: unknown): data is any[] {
  return Array.isArray(data) && data.every(m => m && typeof m === "object" && ("acronym" in m || "name" in m) && "density" in m);
}

/** Blend composition: stored blend_components, else parse "MAT1 X% / MAT2 Y%" names. */
export function resolveBlend(name: string, db: Material[]) {
  // A saved blend first; otherwise read the name ("HDDA 50% / TMPTA 50%"), so recipes shared from another computer still show it
  const mat = db.find(m => m.acronym === name);
  if (mat?.blend_components?.length) return mat.blend_components;
  const acr = new Set(db.map(m => m.acronym));
  const parts = name.split("/").map(p => p.trim());
  if (parts.length < 2) return null;
  const parsed: { acronym: string; wt_pct: number }[] = [];
  for (const p of parts) {
    const m = p.match(/^(.+?)\s+([\d.]+)\s*%\s*$/);
    if (!m) return null;
    const a = m[1].trim();
    if (!acr.has(a)) return null;
    parsed.push({ acronym: a, wt_pct: parseFloat(m[2]) });
  }
  const tot = parsed.reduce((s, p) => s + p.wt_pct, 0);
  return Math.abs(tot - 100) > 1 ? null : parsed;
}

/** Bring a saved database up to date with the built-in data: add functionality where it is missing, fix known typos. */
export function upgradeDb(db: Material[]): Material[] {
  const def = new Map(DEFAULT_MATERIALS.map(m => [m.acronym, m] as const));
  return db.map(m => {
    const d = def.get(m.acronym); if (!d) return m;
    let n = m;
    if (n.functionality == null && d.functionality != null && !n.blend_components) n = { ...n, functionality: d.functionality };
    if (n.acronym === "MPDDA" && n.mw === 226.27) n = { ...n, mw: d.mw };
    return n;
  });
}
