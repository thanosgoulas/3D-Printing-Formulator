import * as React from "react";
import { Plus, Trash2, Eraser, FlaskConical, Download, Upload, GitMerge, Search, TriangleAlert, Copy } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { ComboInput } from "@/components/combo-input";
import { useConfirm } from "@/components/confirm";
import { cleanDb, isValidDbFile, sortDb, upgradeDb, type Material } from "@/lib/materials";
import { blendDensity } from "@/lib/engine";
import { copyText, downloadJson, pickFile, saveFailure, EXT } from "@/lib/files";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function MaterialsDialog({ open, onOpenChange, db, setDb }: { open: boolean; onOpenChange: (o: boolean) => void; db: Material[]; setDb: (d: Material[]) => void }) {
  const t = useT(); const confirm = useConfirm();
  const [q, setQ] = React.useState("");
  const [sel, setSel] = React.useState<string | null>(null);
  const [f, setF] = React.useState({ acronym: "", name: "", density: "", ri: "", mw: "", fn: "" });
  const [blendOpen, setBlendOpen] = React.useState(false);
  const shown = React.useMemo(() => { const s = q.trim().toLowerCase();
    if (!s) return db;
    // exact acronym first, then acronyms starting with the search, then the rest
    const rank = (m: Material) => { const a = m.acronym.toLowerCase(); return a === s ? 0 : a.startsWith(s) ? 1 : 2; };
    return db.filter(m => m.acronym.toLowerCase().includes(s) || m.name.toLowerCase().includes(s)).sort((x, y) => rank(x) - rank(y)); }, [db, q]);

  const pick = (m: Material) => { setSel(m.acronym); setF({ acronym: m.acronym, name: m.name, density: String(m.density), ri: m.ri != null ? String(m.ri) : "", mw: m.mw != null ? String(m.mw) : "", fn: m.functionality != null ? String(m.functionality) : "" }); };
  const clear = () => { setSel(null); setF({ acronym: "", name: "", density: "", ri: "", mw: "", fn: "" }); };
  const addUpdate = () => {
    const acronym = f.acronym.trim();
    if (!acronym) return toast.warning(t("Check the input"), { description: t("Acronym cannot be empty.") });
    const density = Number(f.density.trim().replace(",", "."));
    if (!f.density.trim() || !isFinite(density) || density <= 0) return toast.warning(t("Check the input"), { description: t("Density must be a number above zero.") });
    const num = (s: string) => (s.trim() ? Number(s.trim().replace(",", ".")) : null);
    const ri = num(f.ri), mw = num(f.mw), functionality = num(f.fn);
    if (ri != null && !isFinite(ri)) return toast.warning(t("Check the input"), { description: t("RI must be a number or left blank.") });
    if (mw != null && !isFinite(mw)) return toast.warning(t("Check the input"), { description: t("MW must be a number or left blank.") });
    if (functionality != null && !(Number.isInteger(functionality) && functionality >= 0 && functionality <= 20)) return toast.warning(t("Check the input"), { description: t("Functionality must be a whole number (0 for non-reactive) or left blank.") });
    const existing = db.find(m => m.acronym === acronym);
    const next = existing ? db.map(m => m.acronym === acronym ? { ...m, name: f.name.trim(), density, ri, mw, functionality } : m)
      : [...db, { acronym, name: f.name.trim(), density, ri, mw, functionality }];
    setDb(sortDb(next)); setSel(acronym);
    toast.success(existing ? t("Updated {name}.", { name: acronym }) : t("Added {name}.", { name: acronym }));
  };
  const del = async () => {
    if (!sel) return toast.info(t("Select a material first."));
    if (!(await confirm({ title: t("Delete {name}?", { name: sel }), description: t("It will be removed from the materials database."), confirmLabel: t("Delete"), destructive: true }))) return;
    setDb(db.filter(m => m.acronym !== sel)); clear();
  };
  const exportDb = async () => {
    const res = await downloadJson(db, `Materials database${EXT.database}`);
    if (res === "saved") toast.success(t("Database file saved."));
    else if (res === "failed") { const f = saveFailure(t, "Use Copy as JSON instead."); toast.error(f.title, { description: f.description }); }
  };
  const copyDb = async () => { if (await copyText(JSON.stringify(db, null, 2))) toast.success(t("Database copied as JSON."), { description: t("Paste into a text file and save it as .json.") }); };
  const readDbFile = async () => {
    try { const file = await pickFile("database"); if (!file) return null; let data: unknown; try { data = JSON.parse(file.text); } catch { data = null; }
      const clean = isValidDbFile(data) ? cleanDb(data) : [];
      if (!clean.length) throw new Error(t("This file is not a valid materials database.")); return clean; }
    catch (e) { toast.error(t("Import DB"), { description: e instanceof Error ? e.message : String(e) }); return null; }
  };
  const importDb = async () => {
    const data = await readDbFile(); if (!data) return;
    const known = new Set(db.map(m => m.acronym));
    const nNew = data.filter(m => !known.has(m.acronym)).length, nUpd = data.length - nNew;
    if (!(await confirm({ title: t("Import DB"), description: t("The file has {total} materials: {new} new ones will be added and {upd} existing ones will be updated.", { total: data.length, new: nNew, upd: nUpd }), confirmLabel: t("Import") }))) return;
    const map = new Map(db.map(m => [m.acronym, m] as const));
    for (const m of data) { const e = map.get(m.acronym); map.set(m.acronym, e ? { ...e, density: m.density, name: m.name, ri: m.ri, mw: m.mw,
      functionality: m.functionality ?? e.functionality, ...(m.blend_components ? { blend_components: m.blend_components } : {}) } : m); }
    setDb(sortDb(upgradeDb([...map.values()]))); toast.success(t("Import complete: {new} added, {upd} updated.", { new: nNew, upd: nUpd }));
  };
  const mergeDb = async () => {
    const data = await readDbFile(); if (!data) return;
    const known = new Set(db.map(m => m.acronym));
    const fresh = data.filter(m => !known.has(m.acronym));
    if (!fresh.length) return toast.info(t("No new materials found."), { description: t("Every material in that file is already in your database.") });
    const list = fresh.slice(0, 15).map(m => `• ${m.acronym}`).join("\n") + (fresh.length > 15 ? "\n" + t("… and {n} more", { n: fresh.length - 15 }) : "");
    if (!(await confirm({ title: t("Merge DB"), description: t("{n} new materials will be added:", { n: fresh.length }) + "\n\n" + list + "\n\n" + t("Your existing materials will not be changed."), confirmLabel: t("Merge") }))) return;
    setDb(sortDb(upgradeDb([...db, ...fresh]))); toast.success(t("{n} new materials added.", { n: fresh.length }), { description: t("Your existing materials were not changed.") });
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="flex max-h-[92vh] flex-col gap-4 sm:max-w-5xl">
      <DialogHeader>
        <DialogTitle>{t("Materials database")}</DialogTitle>
        <DialogDescription>{t("{n} materials. Changes are saved automatically.", { n: db.length })}</DialogDescription>
      </DialogHeader>
      <div className="bg-brand-soft/60 text-brand flex items-start gap-2 rounded-md border border-brand/20 px-3 py-2 text-sm">
        <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />{t("Always check density values against your supplier's datasheet before use.")}
      </div>
      <div className="relative">
        <Search className="text-muted-foreground absolute top-2.5 left-3 size-4" />
        <Input className="pl-9" placeholder={t("Search acronym or full name…")} value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <ScrollArea className="h-[38vh] min-h-48 rounded-md border">
        <table className="w-full text-sm">
          <thead className="bg-muted sticky top-0 z-10 text-sm">
            <tr className="text-muted-foreground text-left">
              <th className="px-3 py-2 font-medium">{t("Acronym")}</th><th className="px-3 py-2 font-medium">{t("Full name")}</th>
              <th className="px-3 py-2 text-right font-medium">{t("Density (g/cm³)")}</th><th className="px-3 py-2 text-right font-medium">{t("RI")}</th><th className="px-3 py-2 text-right font-medium">{t("MW (g/mol)")}</th><th className="px-3 py-2 text-right font-medium" title={t("Functionality: reactive C=C groups per molecule")}>f</th>
            </tr>
          </thead>
          <tbody>
            {shown.map(m => <tr key={m.acronym} onClick={() => pick(m)}
              className={cn("hover:bg-muted/50 cursor-pointer border-t", sel === m.acronym && "bg-brand-soft hover:bg-brand-soft")}>
              <td className="px-3 py-1.5 font-medium">{m.acronym}{m.blend_components && <Badge variant="brand" className="ml-2 text-xs">{t("blend")}</Badge>}</td>
              <td title={m.name} className="text-muted-foreground max-w-[22rem] truncate px-3 py-1.5">{m.name}</td>
              <td className="tabular px-3 py-1.5 text-right">{m.density.toFixed(3)}</td>
              <td className="tabular px-3 py-1.5 text-right">{m.ri != null ? m.ri.toFixed(4) : ""}</td>
              <td className="tabular px-3 py-1.5 text-right">{m.mw != null ? m.mw.toFixed(2) : ""}</td>
              <td className="tabular px-3 py-1.5 text-right">{m.functionality ?? ""}</td>
            </tr>)}
            {!shown.length && <tr><td colSpan={6} className="text-muted-foreground py-8 text-center">{t("No materials match “{q}”.", { q })}</td></tr>}
          </tbody>
        </table>
      </ScrollArea>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-12">
        <F label={t("Acronym")} className="sm:col-span-3"><Input value={f.acronym} onChange={e => setF({ ...f, acronym: e.target.value })} /></F>
        <F label={t("Full name")} className="col-span-2 sm:col-span-3"><Input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></F>
        <F label={t("Density (g/cm³)")} className="sm:col-span-2"><Input className="tabular text-right" inputMode="decimal" value={f.density} onChange={e => setF({ ...f, density: e.target.value })} /></F>
        <F label={t("RI")} className="sm:col-span-1"><Input className="tabular text-right" inputMode="decimal" value={f.ri} onChange={e => setF({ ...f, ri: e.target.value })} /></F>
        <F label={t("MW (g/mol)")} className="sm:col-span-2"><Input className="tabular text-right" inputMode="decimal" value={f.mw} onChange={e => setF({ ...f, mw: e.target.value })} /></F>
        <F label="f (C=C)" className="sm:col-span-1"><Input className="tabular text-right" inputMode="numeric" title={t("Functionality: reactive C=C groups per molecule")} value={f.fn} onChange={e => setF({ ...f, fn: e.target.value })} /></F>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="brand" onClick={addUpdate}><Plus />{t("Add / Update")}</Button>
        <Button size="sm" variant="outline" onClick={del} disabled={!sel}><Trash2 />{t("Delete")}</Button>
        <Button size="sm" variant="ghost" onClick={clear}><Eraser />{t("Clear fields")}</Button>
        <Button size="sm" variant="outline" className="sm:ml-auto" onClick={() => setBlendOpen(true)}><FlaskConical />{t("Create blend")}</Button>
      </div>
      <Separator />
      <DialogFooter className="items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={exportDb}><Download />{t("Export DB")}</Button>
          <Button size="sm" variant="outline" onClick={copyDb}><Copy />{t("Copy as JSON")}</Button>
          <Button size="sm" variant="outline" onClick={importDb}><Upload />{t("Import DB")}</Button>
          <Button size="sm" variant="outline" onClick={mergeDb}><GitMerge />{t("Merge DB")}</Button>
        </div>
        <Button onClick={() => onOpenChange(false)}>{t("Close")}</Button>
      </DialogFooter>
      <BlendDialog open={blendOpen} onOpenChange={setBlendOpen} db={db} setDb={setDb} />
    </DialogContent>
  </Dialog>;
}

function F({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return <Label className={cn("flex flex-col items-stretch gap-1.5 font-normal", className)}><span className="text-muted-foreground truncate text-sm">{label}</span>{children}</Label>;
}

const MAX = 6;
function BlendDialog({ open, onOpenChange, db, setDb }: { open: boolean; onOpenChange: (o: boolean) => void; db: Material[]; setDb: (d: Material[]) => void }) {
  const t = useT(); const confirm = useConfirm();
  const [rows, setRows] = React.useState([{ n: "", w: "" }, { n: "", w: "" }]);
  const [name, setName] = React.useState("");
  const [rho, setRho] = React.useState<number | null>(null);
  React.useEffect(() => { if (open) { setRows([{ n: "", w: "" }, { n: "", w: "" }]); setName(""); setRho(null); } }, [open]);
  const items = React.useMemo(() => db.map(m => ({ value: m.acronym, detail: m.name || undefined, hint: `${m.density.toFixed(3)} g/cm³` })), [db]);
  const total = rows.reduce((s, r) => s + (Number(String(r.w).trim().replace(",", ".")) || 0), 0);

  const parse = () => {
    const parts: { acronym: string; density: number; wt: number }[] = [];
    for (const [i, r] of rows.entries()) {
      const n = r.n.trim(), w = r.w.trim();
      if (!n && !w) continue;
      if (!n) throw new Error(t("Row {n}: the material is missing.", { n: i + 1 }));
      if (!w) throw new Error(t("Row {n}: enter the wt.% of {name}.", { n: i + 1, name: n }));
      const mat = db.find(m => m.acronym === n);
      if (!mat) throw new Error(t("{name} is not in the database. Pick a material from the list.", { name: n }));
      const wt = Number(String(w).trim().replace(",", "."));
      if (!isFinite(wt)) throw new Error(t("Row {n}: “{value}” is not a number.", { n: i + 1, value: w }));
      if (wt <= 0) throw new Error(t("Row {n}: wt.% must be above zero.", { n: i + 1 }));
      parts.push({ acronym: n, density: mat.density, wt });
    }
    if (parts.length < 2) throw new Error(t("A blend needs at least 2 components."));
    const tot = parts.reduce((s, p) => s + p.wt, 0);
    if (Math.abs(tot - 100) > 0.01) throw new Error(t("The wt.% values add up to {sum}. They must add up to 100.", { sum: tot.toFixed(2) }));
    return parts;
  };
  const calc = () => {
    try { const parts = parse(); const d = blendDensity(parts); setRho(d);
      if (!name.trim()) setName(parts.map(p => `${p.acronym} ${rows.find(r => r.n.trim() === p.acronym)!.w.trim()}%`).join(" / ")); return { parts, d }; }
    catch (e) { setRho(null); toast.warning(t("Check the input"), { description: (e as Error).message }); return null; }
  };
  const saveBlend = async () => {
    const r = calc(); if (!r) return;
    const nm = name.trim() || r.parts.map(p => `${p.acronym} ${p.wt}%`).join(" / ");
    if (!nm) return toast.warning(t("Check the input"), { description: t("Please enter a name for the blend.") });
    const comps = r.parts.map(p => ({ acronym: p.acronym, wt_pct: p.wt }));
    const exists = db.some(m => m.acronym === nm);
    if (exists && !(await confirm({ title: t("Replace {name}?", { name: nm }), description: t("A material with this name is already in the database."), confirmLabel: t("Replace") }))) return;
    const entry: Material = { acronym: nm, name: "", density: Math.round(r.d * 1e4) / 1e4, ri: null, mw: null, blend_components: comps };
    setDb(sortDb(exists ? db.map(m => m.acronym === nm ? { ...m, density: entry.density, blend_components: comps } : m) : [...db, entry]));
    toast.success(t("{name} saved to the database.", { name: nm }), { description: t("Density: {value} g/cm³", { value: r.d.toFixed(3) }) });
    onOpenChange(false);
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{t("Create blend")}</DialogTitle>
        <DialogDescription>{t("Mix up to six materials by wt.% (they must add up to 100). The density is calculated by ideal mixing.")}</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-2">
        <div className="text-muted-foreground grid grid-cols-[1fr_6.5rem] gap-2 text-sm"><span>{t("Material")}</span><span>wt.%</span></div>
        {rows.map((r, i) => <div key={i} className="grid grid-cols-[1fr_6.5rem] gap-2">
          <ComboInput value={r.n} items={items} placeholder={t("Component {n}", { n: i + 1 })} listWidth="w-[340px]"
            onChange={v => { setRows(rows.map((x, j) => j === i ? { ...x, n: v } : x)); setRho(null); }} />
          <Input aria-label={`${t("Component {n}", { n: i + 1 })} wt.%`} className="tabular text-right" inputMode="decimal" value={r.w} onChange={e => { setRows(rows.map((x, j) => j === i ? { ...x, w: e.target.value } : x)); setRho(null); }} />
        </div>)}
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" disabled={rows.length >= MAX} onClick={() => setRows([...rows, { n: "", w: "" }])}><Plus />{t("Add")}</Button>
          <Button size="sm" variant="ghost" disabled={rows.length <= 2} onClick={() => setRows(rows.slice(0, -1))}>{t("Remove last")}</Button>
          <span className={cn("tabular ml-auto text-sm", Math.abs(total - 100) <= 0.01 ? "text-good" : "text-muted-foreground")}>{t("Sum: {value} wt.%", { value: total.toFixed(2) })}</span>
        </div>
      </div>
      <Separator />
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={calc}>{t("Calculate density")}</Button>
        <span className="text-muted-foreground text-sm">{t("Blend density")}:</span>
        <span className="text-brand tabular text-lg font-semibold">{rho != null ? `${rho.toFixed(2)} g/cm³` : "—"}</span>
      </div>
      <div className="flex flex-col gap-1.5"><Label htmlFor="blend-name" className="text-muted-foreground text-sm">{t("Blend name")}</Label>
        <Input id="blend-name" value={name} onChange={e => setName(e.target.value)} placeholder={t("Suggested automatically when you calculate")} /></div>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>{t("Cancel")}</Button>
        <Button variant="brand" onClick={saveBlend}>{t("Save to database")}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
