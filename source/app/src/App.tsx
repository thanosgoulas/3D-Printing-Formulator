import * as React from "react";
import { Pencil, FlaskConical, ArrowRightLeft, Target, Database, CircleHelp, Settings2, FilePlus2, Save, FolderOpen, Share2, FileJson, Trash2, ChevronDown, Table2, MonitorDown, Sun, Moon, FileDown, Mail, Menu } from "lucide-react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmProvider, useConfirm } from "@/components/confirm";
import { FormulationView, compute, type AnyComp, type InvTarget } from "@/components/formulation-view";
import { MaterialsDialog } from "@/components/materials-dialog";
import { SettingsDialog, SETTINGS_DEFAULTS, FONT_SIZES, type Settings } from "@/components/settings-dialog";
import { APP_VERSION } from "@/lib/version";
import { HelpDialog } from "@/components/help-dialog";
import { DEFAULT_MATERIALS, cleanDb, sortDb, upgradeDb, type Material } from "@/lib/materials";
import { KEYS, load, save } from "@/lib/storage";
import { LangContext, translate, type Params, LANGUAGES } from "@/lib/i18n";
import { copyText, downloadBlob, downloadJson, pickFile, safeFilename, stem, native, saveFailure, EXT, isRecipeFile } from "@/lib/files";
import { buildPdf } from "@/lib/pdf";
import { sanitizeComponents } from "@/lib/recipe";
import { resultToTsv } from "@/lib/format";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Tab = "inv" | "fwd";
interface Session { recipeName: string; tab: Tab; inv: AnyComp[]; fwd: AnyComp[]; target: InvTarget }
const EMPTY: Session = { recipeName: "", tab: "inv", inv: [], fwd: [], target: { value: "45", mode: "vol.%" } };
type Library = Record<string, { savedAt: string; data: any }>;
// Stored data may have been edited by hand or damaged: keep only what makes sense, never crash on it.
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);
function cleanSettings(raw: unknown): Settings {
  const s: Settings = { ...SETTINGS_DEFAULTS };
  if (!isObj(raw)) return s;
  for (const k of Object.keys(s) as (keyof Settings)[]) if (typeof raw[k] === typeof s[k]) (s as any)[k] = raw[k];
  if (!(s.font_scale in FONT_SIZES)) s.font_scale = SETTINGS_DEFAULTS.font_scale;
  if (!(s.language in LANGUAGES)) s.language = SETTINGS_DEFAULTS.language;
  return s;
}
function cleanLibrary(raw: unknown): Library {
  const out: Library = {};
  if (!isObj(raw)) return out;
  for (const [name, v] of Object.entries(raw))
    if (name.trim() && isObj(v) && isObj(v.data) && Array.isArray(v.data.components)) out[name] = { savedAt: typeof v.savedAt === "string" ? v.savedAt : "", data: v.data };
  return out;
}

const EXAMPLES = {
  inv: { name: "Al2O3 45 vol% in HDDA", target: { value: "45", mode: "vol.%" } as InvTarget, comps: [
    { name: "Al2O3", density: 3.98, rel_mode: "Primary", value: 200, ref_name: "", anchor_mode: "Mass (g)" },
    { name: "HDDA", density: 1.01, rel_mode: "Balance", value: 0, ref_name: "" },
    { name: "DISPERBYK-111", density: 1.16, rel_mode: "wt.% to Reference", value: 2, ref_name: "Al2O3" },
    { name: "BAPO", density: 1.19, rel_mode: "wt.% to Reference", value: 0.5, ref_name: "HDDA" }] as AnyComp[] },
  fwd: { name: "Al2O3 in HDDA", comps: [
    { name: "Al2O3", density: 3.98, input_mode: "Mass (g)", value: 100, ref_name: "" },
    { name: "HDDA", density: 1.01, input_mode: "Volume (cm3)", value: 40, ref_name: "" },
    { name: "DISPERBYK-111", density: 1.16, input_mode: "wt.% to Reference", value: 2, ref_name: "Al2O3" },
    { name: "BAPO", density: 1.19, input_mode: "wt.% to Reference", value: 0.5, ref_name: "HDDA" }] as AnyComp[] },
};

export default function App() {
  const [settings, setSettings] = React.useState<Settings>(() => cleanSettings(load<unknown>(KEYS.settings, {})));
  const update = (s: Settings) => { setSettings(s); save(KEYS.settings, s); };
  React.useEffect(() => {
    const el = document.documentElement;
    el.classList.toggle("dark", settings.high_contrast); el.classList.toggle("cb", settings.colorblind_mode); el.classList.toggle("lt", settings.large_targets);
    el.style.setProperty("--app-font-size", FONT_SIZES[settings.font_scale] ?? "16px"); el.lang = settings.language;
  }, [settings]);
  return <LangContext.Provider value={settings.language}>
    <TooltipProvider><ConfirmProvider>
      <Shell settings={settings} setSettings={update} />
      <Toaster position="bottom-right" theme={settings.high_contrast ? "dark" : "light"} richColors closeButton />
    </ConfirmProvider></TooltipProvider>
  </LangContext.Provider>;
}

function Shell({ settings, setSettings }: { settings: Settings; setSettings: (s: Settings) => void }) {
  const t = (k: string, p?: Params) => translate(settings.language, k, p);
  const confirm = useConfirm();
  const [db, setDbState] = React.useState<Material[]>(() => { const d = cleanDb(load<unknown>(KEYS.db, null)); return sortDb(d.length ? upgradeDb(d) : DEFAULT_MATERIALS); });
  const dbRef = React.useRef(db); dbRef.current = db;
  const setDb = (d: Material[]) => { setDbState(d); if (!save(KEYS.db, d)) toast.error(t("Could not save the materials database on this computer.")); };
  // Always start with a blank recipe; track unsaved changes
  const [s, setS] = React.useState<Session>(EMPTY);
  const snap = (x: Session) => JSON.stringify([x.recipeName.trim(), x.inv, x.fwd, x.target]);
  const [cleanSnap, setCleanSnap] = React.useState(() => snap(EMPTY));
  const replaceSession = (next: Session) => { setS(next); setCleanSnap(snap(next)); };
  const dirty = (s.inv.length > 0 || s.fwd.length > 0) && snap(s) !== cleanSnap;
  const [dlg, setDlg] = React.useState<null | "db" | "settings" | "help">(null);
  const [library, setLibrary] = React.useState<Library>(() => cleanLibrary(load<unknown>(KEYS.library, {})));
  const tab = s.tab;
  const { result } = React.useMemo(() => compute(tab, s[tab], s.target), [tab, s]);
  const recipeName = s.recipeName.trim() || t("Untitled recipe");

  const recipeFile = () => tab === "fwd"
    ? { recipe_name: recipeName, mode: "forward", components: s.fwd }
    : { recipe_name: recipeName, mode: "inverse", target_mode: s.target.mode, target_value: s.target.value, components: s.inv };
  // Save always asks for the recipe name first
  const [saveAsk, setSaveAsk] = React.useState<null | { resolve: (ok: boolean) => void }>(null);
  const saveRecipe = () => new Promise<boolean>(resolve => setSaveAsk({ resolve }));
  const doSave = async (name: string) => {
    if (library[name] && name !== s.recipeName.trim() &&
      !(await confirm({ title: t("Replace “{name}”?", { name }), description: t("A saved recipe already has this name."), confirmLabel: t("Replace") }))) return false;
    replaceSession({ ...s, recipeName: name });
    const data = { ...recipeFile(), recipe_name: name };
    const lib = { ...library, [name]: { savedAt: new Date().toISOString(), data } }; setLibrary(lib); save(KEYS.library, lib);
    const res = await downloadJson(data, `${safeFilename(name)}${EXT.recipe}`);
    if (res === "failed" && native) { const f = saveFailure(t, ""); toast.warning(t("Saved “{name}”", { name }) + " · " + t("Listed under Open."), { description: f.title + ". " + f.description }); return true; }
    toast.success(t("Saved “{name}”", { name }), { description: res === "saved" ? (native ? t("Saved to the folder you chose, and listed under Open.") : t("Saved as a file and listed under Open.")) : t("Listed under Open.") });
    return true;
  };
  const applyRecipe = (data: any, name: string) => {
    const raw = data && typeof data === "object" && Array.isArray(data.components) ? data.components : null;
    if (!raw) throw new Error(t("This file is not a Formulator recipe."));
    const isInv = data.mode ? data.mode === "inverse" : raw.some((c: any) => c && typeof c === "object" && "rel_mode" in c);
    const { comps, dropped } = sanitizeComponents(raw, isInv);
    if (raw.length && !comps.length) throw new Error(t("This file is not a Formulator recipe."));
    if (dropped) toast.warning(t("{n} rows in the file could not be read and were left out.", { n: dropped }));
    const tv = Number(String(data.target_value ?? "45").replace(",", "."));
    replaceSession(isInv
      ? { ...s, recipeName: String(name || data.recipe_name || ""), tab: "inv", inv: comps, target: { mode: data.target_mode === "wt.%" ? "wt.%" : "vol.%", value: Number.isFinite(tv) ? String(tv) : "45" } }
      : { ...s, recipeName: String(name || data.recipe_name || ""), tab: "fwd", fwd: comps });
  };
  const openFile = async (dropped?: { name: string; text: string }) => {
    if (!(await askToSave(t("Open another recipe?")))) return;
    try { const f = dropped ?? await pickFile(); if (!f) return; let data; try { data = JSON.parse(f.text); } catch { throw new Error(t("This file is not a Formulator recipe.")); }
      applyRecipe(data, stem(f.name)); toast.success(t("Opened “{name}”", { name: stem(f.name) })); }
    catch (e) { toast.error(t("Could not open the file"), { description: e instanceof Error ? e.message : String(e) }); }
  };
  const needResult = () => { if (!result) toast.info(t("Nothing to export yet"), { description: t("Finish the recipe first; results appear in the table.") }); return !!result; };
  const exportPdf = async () => {
    if (!needResult()) return;
    const comps = (s[tab] as any[]).filter(c => result!.rows.some(r => r.name === c.name));
    const res = await downloadBlob(buildPdf({ result: result!, recipe: recipeName, kind: tab, version: APP_VERSION, db, components: comps, target: s.target }), `${safeFilename(recipeName)}.pdf`);
    if (res === "saved") toast.success(t("PDF report saved")); else if (res === "failed") { const f = saveFailure(t, "Use Copy results table instead."); toast.error(f.title, { description: f.description }); }
  };
  const copyResults = async () => { if (needResult() && await copyText(resultToTsv(result!, recipeName))) toast.success(t("Results copied"), { description: t("Paste into Excel, an email or Teams.") }); };
  const emailHref = () => {
    // Email programs reject very long mailto links (about 2,000 characters on Windows), so long tables are cut short.
    let body = result ? resultToTsv(result, recipeName).replace(/\t/g, "   ") : "";
    const subject = encodeURIComponent(`3D Printing Formulator — ${recipeName}`);
    const note = "\n…\n" + t("The table is too long for an email. Attach the PDF report instead.");
    if (encodeURIComponent(body).length + subject.length > 1800) {
      const lines = body.split("\n"); while (lines.length > 3 && encodeURIComponent(lines.join("\n") + note).length + subject.length > 1800) lines.pop();
      body = lines.join("\n") + note;
    }
    return `mailto:?subject=${subject}&body=${encodeURIComponent(body)}`;
  };
  /** Ask to save unsaved work. Resolves true when it's OK to carry on. */
  const askToSave = async (title: string) => {
    if (!dirty) return true;
    const a = await confirm({ title, description: t("“{name}” has unsaved changes. Save them first?", { name: recipeName }), confirmLabel: t("Save"), altLabel: t("Don't save") });
    if (a === false) return false; if (a === true) return await saveRecipe(); return true;
  };
  const newRecipe = async () => { if (await askToSave(t("Start a new recipe?"))) replaceSession({ ...EMPTY, tab: s.tab }); };
  const loadExample = () => { const ex = EXAMPLES[tab];
    const nm = t("Example – {name}", { name: ex.name });
    replaceSession(tab === "inv" ? { ...s, recipeName: nm, inv: ex.comps, target: (ex as typeof EXAMPLES.inv).target } : { ...s, recipeName: nm, fwd: ex.comps }); };
  // Closing the app: desktop builds ask the page first; browsers get their own leave-page warning
  const closeRequest = async () => { if (await askToSave(t("Close the Formulator?"))) native?.confirmClose?.(); };
  React.useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty && !native) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", h); return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);
  const removeFromLibrary = async (name: string) => {
    if (!(await confirm({ title: t("Remove “{name}” from the list?", { name }), description: t("Any file you saved on disk is not deleted."), confirmLabel: t("Delete"), destructive: true }))) return;
    setLibrary(prev => { const lib = { ...prev }; delete lib[name]; save(KEYS.library, lib); return lib; }); };

  // "Install as desktop app" (only offered inside the Claude desktop app)
  const [install, setInstall] = React.useState<null | { state: string; request: () => Promise<unknown>; open?: () => void }>(null);
  React.useEffect(() => {
    const c = (window as any).claude; if (!c?.use) return; let alive = true;
    c.use("desktop").then(async (d: any) => { if (!alive || !d?.install) return;
      try { const st = await d.install.state(); if (alive && (st === "available" || st === "installed")) setInstall({ state: st, request: () => d.install.request(), open: d.install.open }); } catch { /* not offered */ }
    }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const nav = [
    { id: "inv" as Tab, label: t("Inverse Solver"), icon: Target, desc: t("Choose a target loading; the app works out the amounts.") },
    { id: "fwd" as Tab, label: t("Forward Formulator"), icon: ArrowRightLeft, desc: t("Enter the amounts; the app works out the composition.") },
  ];
  const tools = [
    { id: "db" as const, label: t("Materials DB"), icon: Database },
    { id: "help" as const, label: t("Help"), icon: CircleHelp },
    { id: "settings" as const, label: t("Settings"), icon: Settings2 },
  ];
  // Desktop (Electron) menu bar commands
  const menuRef = React.useRef<(cmd: string) => void>(() => {});
  const SIZES = ["Small", "Normal", "Large", "Extra Large"];
  const stepSize = (d: number) => { const i = SIZES.indexOf(settings.font_scale); const n = SIZES[Math.max(0, Math.min(SIZES.length - 1, (i < 0 ? 1 : i) + d))];
    setSettings({ ...settings, font_scale: n }); toast(t("Text size: {size}", { size: t(n === "Extra Large" ? "Extra large" : n) })); };
  menuRef.current = (cmd: string) => ({
    new: newRecipe, open: () => openFile(), save: saveRecipe, pdf: exportPdf, copy: copyResults,
    dark: () => setSettings({ ...settings, high_contrast: !settings.high_contrast }),
    inv: () => setS(p => ({ ...p, tab: "inv" })), fwd: () => setS(p => ({ ...p, tab: "fwd" })),
    db: () => setDlg("db"), help: () => setDlg("help"), settings: () => setDlg("settings"),
    bigger: () => stepSize(1), smaller: () => stepSize(-1), resetsize: () => setSettings({ ...settings, font_scale: "Normal" }),
    "close-request": closeRequest,
  } as Record<string, () => unknown>)[cmd]?.();
  React.useEffect(() => { native?.onMenu(cmd => menuRef.current(cmd)); }, []);
  const openRef = React.useRef(openFile); openRef.current = openFile;
  // Keyboard shortcuts (same as the desktop menu)
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const busy = !!document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]');
      if (e.key === "F1") { e.preventDefault(); if (!busy) menuRef.current("help"); return; }
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      const map: Record<string, string> = { n: "new", o: "open", s: "save", p: "pdf", d: "dark", "1": "inv", "2": "fwd", m: "db", ",": "settings", "=": "bigger", "+": "bigger", "-": "smaller", "0": "resetsize" };
      const cmd = e.shiftKey && k === "c" ? "copy" : map[k];
      // Always stop the browser's own action (print, save page, open file…), even while a dialog is open.
      if (cmd) { e.preventDefault(); if (!busy) menuRef.current(cmd); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Drop a recipe file anywhere on the window to open it (and never let the window navigate away to the file).
  React.useEffect(() => {
    const over = (e: DragEvent) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = "copy"; };
    const drop = async (e: DragEvent) => {
      e.preventDefault();
      const f = e.dataTransfer?.files?.[0]; if (!f) return;
      if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) return;
      if (/\.3dpfdb$/i.test(f.name)) { toast.info(t("That's a materials database file."), { description: t("Open it with {path}.", { path: `${t("Materials DB")} → ${t("Import DB")}` }) }); return; }
      if (!isRecipeFile(f.name) || f.size > 20e6) { toast.error(t("Could not open the file"), { description: t("This file is not a Formulator recipe.") }); return; }
      openRef.current({ name: f.name, text: await f.text() });
    };
    window.addEventListener("dragover", over); window.addEventListener("drop", drop);
    return () => { window.removeEventListener("dragover", over); window.removeEventListener("drop", drop); };
  }, []);
  // Upgrading from 1.1: offer once to bring in the materials the user added to the old app's database.
  React.useEffect(() => {
    if (!native?.readOldDb || load<boolean>(KEYS.v11, false)) return;
    let gone = false;
    native.readOldDb().then(async text => {
      if (gone || !text) return;
      let old: Material[] = []; try { old = cleanDb(JSON.parse(text)); } catch { return; }
      const known = new Set(dbRef.current.map(m => m.acronym));
      const fresh = old.filter(m => !known.has(m.acronym));
      save(KEYS.v11, true);
      if (!fresh.length) return;
      const list = fresh.slice(0, 12).map(m => `• ${m.acronym}`).join("\n") + (fresh.length > 12 ? "\n" + t("… and {n} more", { n: fresh.length - 12 }) : "");
      if (await confirm({ title: t("Bring in your materials from version 1.1?"), confirmLabel: t("Add them"),
        description: t("Your version 1.1 database has {n} materials that aren't in this one:", { n: fresh.length }) + "\n\n" + list + "\n\n" + t("Nothing else is changed. You can also do this later with {path}.", { path: `${t("Materials DB")} → ${t("Merge DB")}` }) })) {
        setDb(sortDb(upgradeDb([...dbRef.current, ...fresh]))); toast.success(t("{n} new materials added.", { n: fresh.length }));
      }
    }).catch(() => {});
    return () => { gone = true; };
  }, []);
  React.useEffect(() => {
    const failed = () => toast.error(t("Saving and opening files isn't working in this window."), { duration: Infinity,
      description: t("Close every copy of the Formulator, then open it again. Your recipes and materials are kept.") });
    window.addEventListener("formulator-native-failed", failed);
    return () => window.removeEventListener("formulator-native-failed", failed);
  }, []);
  const libEntries = Object.entries(library).sort((a, b) => b[1].savedAt.localeCompare(a[1].savedAt));
  const dark = settings.high_contrast;
  const DarkSwitch = <label className="flex cursor-pointer items-center gap-2 text-sm">
    <Sun className={cn("size-4", dark ? "text-muted-foreground" : "text-amber-500")} />
    <Switch aria-label={t("Dark mode")} checked={dark} onCheckedChange={v => setSettings({ ...settings, high_contrast: v })} />
    <Moon className={cn("size-4", dark ? "text-brand" : "text-muted-foreground")} />
  </label>;

  return <div className="flex min-h-svh">
    <aside className="bg-sidebar text-sidebar-foreground border-sidebar-border sticky top-0 hidden h-svh w-52 shrink-0 flex-col border-r md:flex">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="bg-brand text-brand-foreground flex size-9 items-center justify-center rounded-lg"><FlaskConical className="size-5" /></div>
        <div className="text-foreground text-base leading-tight font-semibold">3D Printing<br />Formulator</div>
      </div>
      <nav className="flex flex-col gap-1 px-2 pt-2">
        {nav.map(n => <button key={n.id} onClick={() => setS({ ...s, tab: n.id })}
          className={cn("flex items-center gap-2.5 rounded-md px-2.5 py-2.5 text-left text-[15px] leading-snug transition-colors", tab === n.id ? "bg-sidebar-accent text-foreground font-medium" : "hover:bg-sidebar-accent/60")}>
          <n.icon className={cn("size-5 shrink-0", tab === n.id && "text-brand")} />{n.label}</button>)}
      </nav>
      <div className="mt-auto flex flex-col gap-1 px-3 pb-3">
        {install && <button onClick={async () => { try { if (install.state === "installed") install.open?.(); else { await install.request(); setInstall({ ...install, state: "installed" }); } } catch { toast.error(t("Could not install the desktop app.")); } }}
          className="bg-brand-soft text-brand mb-2 flex items-center gap-3 rounded-md px-3 py-2.5 text-left text-base font-medium">
          <MonitorDown className="size-5" />{install.state === "installed" ? t("Open desktop app") : t("Install as desktop app")}</button>}
        {tools.map(n => <button key={n.id} onClick={() => setDlg(n.id)} className="hover:bg-sidebar-accent/60 flex items-center gap-3 rounded-md px-3 py-2.5 text-left text-base">
          <n.icon className="size-5" />{n.label}</button>)}
      </div>
      <div className="border-sidebar-border flex items-center justify-between border-t px-5 py-4">
        {DarkSwitch}
        <span className="text-muted-foreground text-sm">v{APP_VERSION}</span>
      </div>
    </aside>

    <div className="flex min-w-0 flex-1 flex-col">
      <header className="bg-background/90 sticky top-0 z-20 border-b backdrop-blur">
        <div className="flex items-center gap-2 border-b px-4 py-2 md:hidden">
          <FlaskConical className="text-brand size-5" /><span className="font-semibold">3D Printing Formulator</span>
          <div className="ml-auto flex items-center gap-2">{DarkSwitch}
            <DropdownMenu><DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label={t("Menu")}><Menu /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {nav.map(n => <DropdownMenuItem key={n.id} onSelect={() => setS({ ...s, tab: n.id })}><n.icon />{n.label}</DropdownMenuItem>)}
                <DropdownMenuSeparator />{tools.map(n => <DropdownMenuItem key={n.id} onSelect={() => setDlg(n.id)}><n.icon />{n.label}</DropdownMenuItem>)}
              </DropdownMenuContent></DropdownMenu></div>
        </div>
        <div className="mx-auto flex max-w-[1540px] flex-wrap items-end gap-x-6 gap-y-3 px-5 py-4">
          <div className="flex min-w-[15rem] flex-1 flex-col gap-1.5">
            <label htmlFor="recipe-name" className="text-muted-foreground text-sm">{t("Recipe name")}</label>
            <div className="relative w-full max-w-md">
              <Input id="recipe-name" value={s.recipeName} placeholder={t("Type a name for this recipe")} onChange={e => setS({ ...s, recipeName: e.target.value })}
                className="h-11 pr-10 text-lg font-semibold" />
              <Pencil className="text-muted-foreground pointer-events-none absolute top-3.5 right-3 size-4" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={newRecipe}><FilePlus2 />{t("New")}</Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline"><FolderOpen />{t("Open")}<ChevronDown className="opacity-60" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuItem onSelect={() => openFile()}><FileJson />{t("Open a recipe file…")}</DropdownMenuItem>
                <DropdownMenuSeparator /><DropdownMenuLabel>{t("Saved recipes")}</DropdownMenuLabel>
                {!libEntries.length && <div className="text-muted-foreground px-2 py-1.5 text-sm">{t("None yet")}</div>}
                {libEntries.map(([name, e]) => <DropdownMenuItem key={name} onSelect={async () => { if (await askToSave(t("Open another recipe?"))) applyRecipe(e.data, name); }}>
                  <span className="truncate">{name}</span>
                  <span className="text-muted-foreground ml-auto text-xs">{e.data.mode === "inverse" ? t("Inverse") : t("Forward")}</span>
                  <button aria-label={t("Delete {name}", { name })} className="hover:text-destructive -mr-1 p-1" onClick={ev => { ev.stopPropagation(); ev.preventDefault(); removeFromLibrary(name); }}><Trash2 className="size-3.5" /></button>
                </DropdownMenuItem>)}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" onClick={saveRecipe}><Save />{t("Save")}</Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="brand"><Share2 />{t("Export")}<ChevronDown className="opacity-70" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={exportPdf}><FileDown />{t("PDF report")}</DropdownMenuItem>
                <DropdownMenuItem onSelect={copyResults}><Table2 />{t("Copy results table")}</DropdownMenuItem>
                <DropdownMenuItem asChild><a href={emailHref()} target="_blank" rel="noreferrer"><Mail />{t("Email results…")}</a></DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="flex-1 px-5 py-6">
        <div className="mx-auto max-w-[1500px]">
          <div className="mb-4 flex items-baseline gap-3">
            <h1 className="text-xl font-semibold">{nav.find(n => n.id === tab)!.label}</h1>
            <p className="text-muted-foreground text-sm">{nav.find(n => n.id === tab)!.desc}</p>
          </div>
          {tab === "inv"
            ? <FormulationView key="inv" kind="inv" db={db} components={s.inv} setComponents={c => setS(p => ({ ...p, inv: c }))}
                target={s.target} setTarget={tg => setS(p => ({ ...p, target: tg }))} confirmDestructive={settings.confirm_destructive} onLoadExample={loadExample} />
            : <FormulationView key="fwd" kind="fwd" db={db} components={s.fwd} setComponents={c => setS(p => ({ ...p, fwd: c }))}
                confirmDestructive={settings.confirm_destructive} onLoadExample={loadExample} />}
        </div>
      </main>
      <footer className="text-muted-foreground mx-auto w-full max-w-[1540px] px-5 pb-4 text-sm">Copyright © 2026 Dr Thanos Goulas · v{APP_VERSION}</footer>
    </div>

    <MaterialsDialog open={dlg === "db"} onOpenChange={o => setDlg(o ? "db" : null)} db={db} setDb={setDb} />
    <SettingsDialog open={dlg === "settings"} onOpenChange={o => setDlg(o ? "settings" : null)} settings={settings}
      onApply={ns => setSettings(ns)} />
    <SaveDialog t={t} ask={saveAsk} initial={s.recipeName.trim()} onDone={async name => {
      const ok = name ? await doSave(name) : false;
      if (name && !ok) return; saveAsk?.resolve(ok); setSaveAsk(null); }} />
    <HelpDialog open={dlg === "help"} onOpenChange={o => setDlg(o ? "help" : null)} />
  </div>;
}

function SaveDialog({ t, ask, initial, onDone }: { t: (k: string, p?: Params) => string; ask: unknown; initial: string; onDone: (name: string | null) => void }) {
  const [name, setName] = React.useState("");
  React.useEffect(() => { if (ask) setName(initial); }, [ask, initial]);
  const ok = name.trim().length > 0;
  return <Dialog open={!!ask} onOpenChange={o => { if (!o) onDone(null); }}>
    <DialogContent className="sm:max-w-md">
      <DialogHeader><DialogTitle>{t("Save recipe")}</DialogTitle>
        <DialogDescription>{t("Give this recipe a name. It's used for the file name and the PDF report.")}</DialogDescription></DialogHeader>
      <form className="grid gap-2" onSubmit={e => { e.preventDefault(); if (ok) onDone(name.trim()); }}>
        <Label htmlFor="save-name">{t("Recipe name")}</Label>
        <Input id="save-name" autoFocus value={name} placeholder={t("e.g. {example}", { example: "Al2O3 50 vol.% in HDDA+TMPTA" })} className="h-11 text-base"
          onChange={e => setName(e.target.value)} onFocus={e => e.currentTarget.select()} />
        <DialogFooter className="mt-3">
          <Button type="button" variant="outline" onClick={() => onDone(null)}>{t("Cancel")}</Button>
          <Button type="submit" variant="brand" disabled={!ok}><Save />{t("Save")}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
