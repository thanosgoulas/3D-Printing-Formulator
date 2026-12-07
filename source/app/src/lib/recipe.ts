import { FWD_MODES, INV_MODES } from "./engine";

/** Clean up a recipe read from a file: numbers stored as text, unknown modes, junk rows. */
export function sanitizeComponents(raw: unknown[], inverse: boolean): { comps: any[]; dropped: number } {
  const modes = (inverse ? INV_MODES : FWD_MODES) as readonly string[];
  const key = inverse ? "rel_mode" : "input_mode";
  const num = (v: unknown) => { const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(",", ".")) : NaN; return Number.isFinite(n) ? n : NaN; };
  let dropped = 0; const seen = new Set<string>(); const comps: any[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") { dropped++; continue; }
    const o = r as Record<string, unknown>;
    const name = typeof o.name === "string" ? o.name.trim() : typeof o.name === "number" ? String(o.name) : "";
    const mode = String(o[key] ?? "");
    const density = num(o.density), value = num(o.value);
    if (!name || !modes.includes(mode) || !(density > 0) || seen.has(name)) { dropped++; continue; }
    seen.add(name);
    const c: any = { name, density, value: Number.isFinite(value) ? value : 0, ref_name: typeof o.ref_name === "string" ? o.ref_name : "", [key]: mode };
    if (inverse && mode === "Primary") c.anchor_mode = o.anchor_mode === "Volume (cm3)" ? "Volume (cm3)" : "Mass (g)";
    comps.push(c);
  }
  // A reference to a row that no longer exists is cleared, so the user picks a new one
  const names = new Set(comps.map(c => c.name));
  for (const c of comps) if (c.ref_name && (!names.has(c.ref_name) || c.ref_name === c.name)) c.ref_name = "";
  return { comps, dropped };
}
