// localStorage wrappers — always inside try/catch (storage can be unavailable)
export function load<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
export function save(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
export const KEYS = { db: "3dpf.materials.v1", settings: "3dpf.settings.v1", session: "3dpf.session.v1", library: "3dpf.recipes.v1", v11: "3dpf.v11-offered" };
