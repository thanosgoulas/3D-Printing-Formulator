// In a published artifact, downloads go through the platform's "downloads" capability.
// Elsewhere (opened as a local file / desktop app) a normal browser download is used.
type DL = { save: (r: { filename: string; data: Blob | string }) => Promise<{ status: string }> } | null;
let dl: Promise<DL> | null = null;
function getDownloads(): Promise<DL> {
  if (!dl) {
    const c = (window as any).claude;
    dl = c?.use ? Promise.race([c.use("downloads") as Promise<DL>, new Promise<DL>(r => setTimeout(() => r(null), 10000))]).catch(() => null) : Promise.resolve(null);
  }
  return dl;
}
if (typeof window !== "undefined") setTimeout(() => { getDownloads(); }, 0);

/** Offer a file to the viewer. Resolves "saved", "declined" or "failed". */
/** Present only inside the Electron desktop build (native dialogs and menus). */
export const native: undefined | {
  saveFile: (o: { defaultName: string; data: ArrayBuffer }) => Promise<{ status: "saved" | "cancelled"; path?: string }>;
  openFile: (kind?: "recipe" | "database") => Promise<{ name: string; text: string } | null>;
  onMenu: (cb: (cmd: string) => void) => void;
  confirmClose?: () => void;
  /** Desktop only: the materials database file of version 1.1, if it is on this computer. */
  readOldDb?: () => Promise<string | null>;
  /** Desktop only: the app's data files in %APPDATA%\3DPF. */
  storeRead?: (names: string[]) => Promise<Record<string, string>>;
  storeWrite?: (name: string, text: string) => void;
} = typeof window !== "undefined" ? (window as any).formulatorNative : undefined;

/** Why the last native save failed (shown to the user). */
export let lastSaveError = "";
export async function downloadBlob(blob: Blob, filename: string): Promise<"saved" | "declined" | "failed"> {
  if (native) {
    try { const r = await native.saveFile({ defaultName: filename, data: await blob.arrayBuffer() }); return r.status === "saved" ? "saved" : "declined"; }
    catch (e: any) { lastSaveError = (e && (e.message || e.code)) ? String(e.message || e.code) : String(e); return "failed"; }
  }
  const ns = await getDownloads();
  if (ns) {
    try { await ns.save({ filename, data: blob }); return "saved"; }
    catch (e: any) { return e?.code === "declined" ? "declined" : "failed"; }
  }
  if ((window as any).claude?.use) return "failed"; // inside the artifact viewer without the capability
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return "saved";
  } catch { return "failed"; }
}
export const downloadJson = (obj: unknown, filename: string) =>
  downloadBlob(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }), filename);

export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    try {
      const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); return ok;
    } catch { return false; }
  }
}
/** File types: recipes are .3dpf, materials databases .3dpfdb (both JSON inside); older .json files still open. */
export const EXT = { recipe: ".3dpf", database: ".3dpfdb" } as const;
export const isRecipeFile = (n: string) => /\.(3dpf|json)$/i.test(n);
export const isDatabaseFile = (n: string) => /\.(3dpfdb|json)$/i.test(n);
export function pickFile(kind: "recipe" | "database" = "recipe"): Promise<{ name: string; text: string } | null> {
  const accept = kind === "recipe" ? ".3dpf,.json" : ".3dpfdb,.json";
  if (native) return native.openFile(kind).catch((e: any) => { throw new Error(e && (e.message || e.code) ? String(e.message || e.code) : String(e)); });
  return new Promise(resolve => {
    const input = document.createElement("input"); input.type = "file"; input.accept = accept;
    input.onchange = async () => { const f = input.files?.[0]; if (!f) return resolve(null); resolve({ name: f.name, text: await f.text() }); };
    input.click();
  });
}
/** A file name Windows accepts: no reserved characters or names, no trailing dots/spaces, not too long. */
export const safeFilename = (name: string) => {
  let s = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 120).replace(/[. ]+$/, "");
  if (/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i.test(s)) s = "_" + s;
  return s || "formulation";
};
export const stem = (fname: string) => fname.replace(/\.[^.]+$/, "");

/** Title + description for a failed save, in the user's language. */
export function saveFailure(t: (k: string, p?: Record<string, string | number>) => string, fallback: string) {
  if (!native) return { title: t("Saving files isn't available here."), description: t(fallback) };
  return { title: t("Couldn't save the file"), description: t("If it's open in another program (such as Acrobat or Excel), close it there and try again.") + (lastSaveError ? ` (${lastSaveError})` : "") };
}
