// Settings, the materials database and the saved-recipe list.
// In the Windows app they are kept as files in %APPDATA%\3DPF (materials.3dpfdb, settings.json, …);
// the browser's storage is used as a quick copy, and as the only store when running in a browser.
import { native } from "./files";

export const KEYS = { db: "3dpf.materials.v1", settings: "3dpf.settings.v1", session: "3dpf.session.v1", library: "3dpf.recipes.v1", v11: "3dpf.v11-offered" };
/** File name in %APPDATA%\3DPF for each stored item. */
export const FILES: Record<string, string> = {
  [KEYS.db]: "materials.3dpfdb", [KEYS.settings]: "settings.json", [KEYS.library]: "saved-recipes.json",
  [KEYS.v11]: "upgrade-from-1.1.json",
};
const mem: Record<string, string> = {};

export function load<T>(key: string, fallback: T): T {
  try {
    let raw: string | null | undefined = mem[key];
    if (raw === undefined) { try { raw = localStorage.getItem(key); } catch { raw = null; } }
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}
export function save(key: string, value: unknown) {
  const text = JSON.stringify(value);
  mem[key] = text;
  if (native?.storeWrite && FILES[key]) { try { native.storeWrite(FILES[key], JSON.stringify(value, null, 2)); } catch { /* reported by the app's own checks */ } }
  try { localStorage.setItem(key, text); return true; } catch { return !!native?.storeWrite; }
}

/** Windows app: read the data files before the app starts. Anything not yet saved as a file is written out now. */
export async function loadDataFiles() {
  if (!native?.storeRead) return;
  const names = Object.values(FILES);
  const files = await Promise.race([native.storeRead(names).catch(() => null), new Promise<null>(r => setTimeout(() => r(null), 6000))]);
  if (!files) return; // file helper not available: the browser's copy is used, and the app says so when saving
  for (const [key, name] of Object.entries(FILES)) {
    const raw = files[name];
    if (raw !== undefined) {
      try { const v = JSON.parse(raw); mem[key] = JSON.stringify(v); try { localStorage.setItem(key, mem[key]); } catch { /* ignore */ } continue; }
      catch { native.storeWrite!(name + ".damaged", raw); } // keep a copy of a damaged file, then fall through
    }
    let cur: string | null = null; try { cur = localStorage.getItem(key); } catch { /* ignore */ }
    if (cur) { try { native.storeWrite!(name, JSON.stringify(JSON.parse(cur), null, 2)); } catch { /* ignore */ } }
  }
}
