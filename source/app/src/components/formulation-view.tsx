import * as React from "react";
import { MoreHorizontal, Plus, ArrowUp, ArrowDown, Trash2, CircleAlert, Info, Sparkles, Layers } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MaterialPicker } from "@/components/material-picker";
import { LazySelect } from "@/components/lazy-select";
import { useConfirm } from "@/components/confirm";
import { FWD_MODES, INV_MODES, type FwdComponent, type InvComponent, type Result, calculateFormulation, solveInverse } from "@/lib/engine";
import { resolveBlend, type Material } from "@/lib/materials";
import { useT, translate, tk, type T } from "@/lib/i18n";
import { f2 } from "@/lib/format";
import { blendShrinkage } from "@/lib/shrinkage";
import { cn } from "@/lib/utils";

export type Kind = "fwd" | "inv";
export type AnyComp = FwdComponent | InvComponent;
export const modeOf = (c: AnyComp) => ("input_mode" in c ? c.input_mode : c.rel_mode) as string;
export interface InvTarget { value: string; mode: "vol.%" | "wt.%" }

const HINT: Record<string, string> = {
  "Primary": tk("The material whose loading you target (one only)"),
  "Balance": tk("Amount the solver works out to hit the target"),
  "wt.% to Reference": tk("% of another component's mass"),
  "vol.% to Reference": tk("% of another component's volume"),
  "wt.% of Total Suspension": tk("% of the whole batch mass"),
  "vol.% of Total Suspension": tk("% of the whole batch volume"),
  "Independent Mass (g)": tk("Fixed grams, never scaled"),
  "Independent Vol (cm3)": tk("Fixed cm³, never scaled"),
  "Mass (g)": tk("Grams you weigh out"),
  "Volume (cm3)": tk("cm³ you measure out"),
  "wt.% of Total": tk("% of the whole batch mass"),
  "vol.% of Total": tk("% of the whole batch volume"),
};
const pretty = (m: string) => m.replace("cm3", "cm³");
/** Short label shown in the table cell; the full name stays in the list. */
const short = (m: string) => pretty(m).replace("to Reference", "to Ref.").replace("of Total Suspension", "of Total").replace("Independent Mass (g)", "Indep. mass").replace("Independent Vol (cm³)", "Indep. vol.");
const unitOf = (m: string) => m === "Balance" ? "" : m.includes("Mass") ? "g" : m.includes("Vol") || m.startsWith("Volume") ? "cm³" : "%";
const ID: T = (k, p) => translate("en", k, p);

/** Turn the solver's technical messages into plain, translatable ones. */
function friendly(msg: string, t: T): string {
  let m: RegExpMatchArray | null;
  if ((m = msg.match(/^Sum of '(.+)' >= 100%/))) return t("The ‘{mode}’ percentages add up to 100% or more.", { mode: m[1] });
  if (/^Only one Balance/.test(msg)) return t("Only one component can be Balance.");
  if ((m = msg.match(/^No positive solution for '(.+?)'/))) return t("The target can't be reached: {name} would need a negative amount. Lower the target or the other additions.", { name: m[1] });
  if (/^No positive solution/.test(msg)) return t("The target can't be reached with these amounts. Lower the target.");
  if (/^Total mass or volume is zero/.test(msg)) return t("Enter some amounts to see results.");
  if ((m = msg.match(/^'(.+)' could not be resolved/))) return t("{name} could not be calculated. Check what it is a percentage of.", { name: m[1] });
  if (/^Cannot solve/.test(msg)) return t("The recipe is already at the target. Change the target or the amounts.");
  if (/^Target must be/.test(msg)) return t("Enter a target between 0 and 100.");
  return msg;
}

/** Runs the calculation live; returns a result or a plain-language message. */
export function compute(kind: Kind, comps: AnyComp[], target?: InvTarget, t: T = ID): { result: Result | null; msg: string | null; tone: "hint" | "error" } {
  if (!comps.length) return { result: null, msg: null, tone: "hint" };
  const named = comps.map(c => c.name.trim()).filter(Boolean);
  if (new Set(named).size !== named.length) return { result: null, msg: t("Two rows have the same name. Names must be unique."), tone: "error" };
  // Leave out rows that aren't finished yet, so the rest still calculates
  let ready = comps.filter(c => c.name.trim() && c.density > 0);
  for (let k = 0; k < comps.length; k++) {
    const ok = new Set(ready.map(c => c.name));
    const next = ready.filter(c => !modeOf(c).includes("to Reference") || ok.has(c.ref_name));
    if (next.length === ready.length) break; ready = next;
  }
  const skipped = comps.filter(c => !ready.includes(c));
  const note = skipped.length ? (() => { const c = skipped[0];
    return !c.name.trim() ? t("Not included yet: pick a material for the empty row.")
      : !(c.density > 0) ? t("Not included yet: enter a density for {name}.", { name: c.name })
      : t("Not included yet: choose what {name} is a percentage of.", { name: c.name }); })() : null;
  const out = (o: { result: Result | null; msg: string | null; tone: "hint" | "error" }) => ({ ...o, msg: o.msg ?? note, tone: o.msg ? o.tone : "hint" as const });
  if (!ready.length) return out({ result: null, msg: null, tone: "hint" });
  // References that can't be calculated: loops, and percentages of a "% of the whole batch" component
  const byName = new Map(ready.map(c => [c.name, c] as const));
  for (const c of ready) {
    if (!modeOf(c).includes("to Reference")) continue;
    const ref = byName.get(c.ref_name)!;
    if (modeOf(ref).includes("of Total")) return { result: null, tone: "error", msg: t("{name} is a percentage of {ref}, which is itself a percentage of the whole batch. Choose a component with a fixed amount instead.", { name: c.name, ref: ref.name }) };
    const seen = new Set([c.name]); let cur = ref;
    while (cur && modeOf(cur).includes("to Reference")) {
      if (seen.has(cur.name)) return { result: null, tone: "error", msg: t("{name} and {ref} refer to each other in a loop. One of them needs a fixed amount.", { name: c.name, ref: ref.name }) };
      seen.add(cur.name); cur = byName.get(cur.ref_name)!;
    }
  }
  if (kind === "inv" && ready.length === 1 && modeOf(ready[0]) === "Primary") return out({ result: null, msg: t("Add the other components, for example the monomer as Balance."), tone: "hint" });
  if (kind === "inv" && ready.length > 1 && !ready.some(c => modeOf(c) === "Balance")) return out({ result: null, msg: t("Set your binder (monomer) as Balance. Its amount is solved to reach the target solids loading."), tone: "hint" });
  return out(run(kind, ready, target, t));
}

function run(kind: Kind, comps: AnyComp[], target: InvTarget | undefined, t: T): { result: Result | null; msg: string | null; tone: "hint" | "error" } {
  try {
    if (kind === "fwd") return { result: calculateFormulation(comps as FwdComponent[]), msg: null, tone: "hint" };
    const inv = comps as InvComponent[];
    const prim = inv.filter(c => c.rel_mode === "Primary");
    if (prim.length === 0) return { result: null, msg: t("Set one component as Primary (usually the ceramic powder)."), tone: "hint" };
    if (prim.length > 1) return { result: null, msg: t("Only one component can be Primary. You have {n}.", { n: prim.length }), tone: "error" };
    const tv = Number(String(target!.value).trim().replace(",", "."));
    if (!(tv > 0 && tv < 100)) return { result: null, msg: t("Enter a target between 0 and 100."), tone: "hint" };
    const p = prim[0];
    if (!(p.value > 0)) return { result: null, msg: t("Enter how much {name} you are using.", { name: p.name }), tone: "hint" };
    return { result: solveInverse(inv, target!.mode, tv, p.name, p.anchor_mode ?? "Mass (g)", p.value), msg: null, tone: "hint" };
  } catch (e) { return { result: null, msg: friendly(e instanceof Error ? e.message : String(e), t), tone: "error" }; }
}

/** Number field that lets you type freely and only commits valid numbers. */
function NumField({ value, onCommit, unit, disabled, placeholder, label }: { value: number; onCommit: (n: number) => void; unit?: string; disabled?: boolean; placeholder?: string; label: string }) {
  const [text, setText] = React.useState(String(value));
  React.useEffect(() => { if (Number(text) !== value) setText(String(value)); }, [value]); // eslint-disable-line
  return <div className="relative">
    <Input aria-label={label} inputMode="decimal" disabled={disabled} placeholder={placeholder} value={disabled ? "" : text}
      className={cn("tabular h-9 pl-2 text-right", unit ? (unit.length > 1 ? "pr-10" : "pr-7") : "pr-2.5")}
      onChange={e => { setText(e.target.value); const n = Number(e.target.value.replace(",", ".")); if (e.target.value.trim() !== "" && isFinite(n)) onCommit(n); }}
      onBlur={() => setText(String(value))} />
    {unit && !disabled && <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-sm">{unit}</span>}
  </div>;
}

interface Props {
  kind: Kind; db: Material[]; components: AnyComp[]; setComponents: (c: AnyComp[]) => void;
  target?: InvTarget; setTarget?: (t: InvTarget) => void;
  confirmDestructive: boolean; onLoadExample: () => void;
}

export function FormulationView(p: Props) {
  const t = useT(); const confirm = useConfirm();
  const inv = p.kind === "inv";
  const modes = (inv ? INV_MODES : FWD_MODES) as readonly string[];
  const { result: r, msg, tone } = React.useMemo(() => compute(p.kind, p.components, p.target, t), [p.kind, p.components, p.target, t]);
  const resMap = new Map(r?.rows.map(x => [x.name, x]) ?? []);
  const primary = inv ? (p.components as InvComponent[]).find(c => c.rel_mode === "Primary") : undefined;

  const patch = (i: number, ch: Partial<FwdComponent & InvComponent>) => {
    const old = p.components[i];
    const next = p.components.map((c, j) => {
      if (j === i) return { ...c, ...ch } as AnyComp;
      if (ch.name !== undefined && ch.name !== old.name && c.ref_name === old.name) return { ...c, ref_name: ch.name };
      return c;
    });
    p.setComponents(next);
  };
  const setMode = (i: number, m: string) => {
    const c = p.components[i];
    const ch: any = inv ? { rel_mode: m } : { input_mode: m };
    if (!m.includes("to Reference")) ch.ref_name = "";
    if (m === "Primary" && !(c as InvComponent).anchor_mode) ch.anchor_mode = "Mass (g)";
    if (m === "Balance") ch.value = 0;
    patch(i, ch);
  };
  const justAdded = React.useRef(false);
  const addRow = () => {
    justAdded.current = true;
    const base = { name: "", density: 1, value: 0, ref_name: "" };
    const row: AnyComp = inv
      ? { ...base, rel_mode: p.components.some(c => modeOf(c) === "Primary") ? (p.components.some(c => modeOf(c) === "Balance") ? "wt.% to Reference" : "Balance") : "Primary", anchor_mode: "Mass (g)" } as InvComponent
      : { ...base, input_mode: "Mass (g)" } as FwdComponent;
    p.setComponents([...p.components, row]);
  };
  const remove = async (i: number) => {
    const n = p.components[i].name;
    if (p.confirmDestructive && p.components[i].name && !(await confirm({ title: t("Remove {name}?", { name: n }), confirmLabel: t("Remove"), destructive: true }))) return;
    p.setComponents(p.components.filter((_, j) => j !== i));
  };
  const move = (i: number, d: -1 | 1) => { const j = i + d; if (j < 0 || j >= p.components.length) return;
    const next = [...p.components]; [next[i], next[j]] = [next[j], next[i]]; p.setComponents(next); };

  const empty = p.components.length === 0;

  return <div className="flex flex-col gap-5">
    {/* Summary: target (inverse) + results */}
    <Card className="flex-row flex-wrap items-center gap-x-10 gap-y-4 px-6 py-5">
      {!inv && <span className="text-base font-medium">{t("Results")}</span>}
      {inv && p.target && <div className="flex flex-wrap items-center gap-2 text-base">
        <span className="font-medium">{t("Target")}</span>
        <Input aria-label={t("Target value")} inputMode="decimal" className="tabular h-10 w-24 text-right text-base font-semibold"
          value={p.target.value} onChange={e => p.setTarget!({ ...p.target!, value: e.target.value })} />
        <Select value={p.target.mode} onValueChange={v => p.setTarget!({ ...p.target!, mode: v as InvTarget["mode"] })}>
          <SelectTrigger className="h-10 w-24 text-base" aria-label={t("Target")}><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="vol.%">vol.%</SelectItem><SelectItem value="wt.%">wt.%</SelectItem></SelectContent>
        </Select>
        <span className="text-muted-foreground">{primary?.name ? (() => { const [pre, post] = t("of {name}", { name: "\u0000" }).split("\u0000");
          return <>{pre}<span className="text-foreground font-medium">{primary.name}</span>{post}</>; })() : t("of the Primary component")}</span>
      </div>}
      <div className="flex flex-1 flex-wrap items-center justify-end gap-x-8 gap-y-3">
        <Stat label={t("Total mass")} value={r ? f2(r.total_mass) : null} unit="g" />
        <Stat label={t("Total volume")} value={r ? f2(r.total_volume) : null} unit="cm³" />
        <Stat label={t("Density")} value={r ? f2(r.theoretical_density) : null} unit="g/cm³" />
        {inv && (() => { const wtFirst = p.target?.mode === "wt.%";
          return <Stat label={t("Primary loading")} accent
            value={r ? (wtFirst ? `${f2(r.solids_loading_wt!)} wt.%` : `${f2(r.solids_loading_vol!)} vol.%`) : null}
            sub={r ? (wtFirst ? `${f2(r.solids_loading_vol!)} vol.%` : `${f2(r.solids_loading_wt!)} wt.%`) : undefined} />; })()}
        {inv && r && r.scale_factor != null && Math.abs(r.scale_factor - 1) > 1e-9 && <Stat label={t("Scale factor k")} value={r.scale_factor.toFixed(4)} unit="" />}
      </div>
    </Card>

    {/* Recipe table — edit directly */}
    <Card className="gap-0 overflow-hidden py-0">
      {empty ? <EmptyState t={t} inv={inv} onAdd={addRow} onExample={p.onLoadExample} /> : <>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] table-fixed text-sm">
            <colgroup>
              <col /><col className="w-[5.25rem]" /><col className="w-[10rem]" /><col className="w-[6.5rem]" /><col className="w-[max(11rem,21%)]" />
              <col className="w-[5.25rem]" /><col className="w-[5.25rem]" /><col className="w-[4.5rem]" /><col className="w-[4rem]" /><col className="w-[2.5rem]" />
            </colgroup>
            <thead>
              <tr className="text-muted-foreground border-b text-left whitespace-nowrap [&>th]:px-1.5 [&>th]:py-3 [&>th]:font-medium">
                <th className="pl-4">{t("Component")}</th>
                <th className="text-right">{t("Density")}</th>
                <th className="">{inv ? t("Relationship") : t("Amount given as")}</th>
                <th className="text-right">{t("Value")}</th>
                <th className="">{t("Of / basis")}</th>
                <th className="bg-muted/50 text-right">{t("Mass (g)")}</th>
                <th className="bg-muted/50 text-right">{t("Vol. (cm³)")}</th>
                <th className="bg-muted/50 text-right">wt.%</th>
                <th className="bg-muted/50 text-right">vol.%</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {p.components.map((c, i) => {
                const m = modeOf(c); const res = resMap.get(c.name);
                const blend = c.name ? resolveBlend(c.name, p.db) : null;
                return <tr key={i} className="hover:bg-muted/30 border-b last:border-0 [&>td]:px-1.5 [&>td]:py-2">
                  <td className="pl-4">
                    <div className="flex items-center gap-1">
                      <div className="min-w-0 flex-1"><MaterialPicker value={c.name} db={p.db} autoOpen={!c.name && i === p.components.length - 1 && justAdded.current}
                        onPick={mat => patch(i, { name: mat.acronym, density: mat.density })} onCustom={n => patch(i, { name: n })} /></div>
                      {blend && <BlendPeek blend={blend} mass={res?.mass} db={p.db} />}
                    </div>
                  </td>
                  <td><NumField label={t("Density (g/cm³)")} value={c.density} onCommit={n => patch(i, { density: n })} /></td>
                  <td>
                    <LazySelect value={m} onValueChange={v => setMode(i, v)} title={pretty(m)} display={short(m)}
                      triggerClassName="h-9 w-full" contentClassName="w-80"
                      items={() => modes.map(x => <SelectItem key={x} value={x} hint={t(HINT[x])}>{pretty(x)}</SelectItem>)} />
                  </td>
                  <td><NumField label={t("Value")} value={c.value} unit={m === "Primary" ? ((c as InvComponent).anchor_mode === "Volume (cm3)" ? "cm³" : "g") : unitOf(m)}
                    disabled={m === "Balance"} placeholder={m === "Balance" ? t("solved") : undefined} onCommit={n => patch(i, { value: n })} /></td>
                  <td>
                    {m.includes("to Reference") ? <LazySelect value={c.ref_name} onValueChange={v => patch(i, { ref_name: v })} title={c.ref_name} display={c.ref_name} placeholder={t("Choose…")}
                      triggerClassName={cn("h-auto min-h-9 w-full py-1.5 text-left *:data-[slot=select-value]:whitespace-normal *:data-[slot=select-value]:overflow-visible", !c.ref_name && "border-amber-500/60")}
                      items={() => { const others = p.components.filter((_, j) => j !== i && p.components[j].name).map(x => x.name);
                        return others.length ? others.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>) : <div className="text-muted-foreground px-2 py-1.5 text-sm">{t("Add another component first")}</div>; }} />
                    : m === "Primary" ? <LazySelect value={(c as InvComponent).anchor_mode ?? "Mass (g)"} onValueChange={v => patch(i, { anchor_mode: v as InvComponent["anchor_mode"] })}
                      display={(c as InvComponent).anchor_mode === "Volume (cm3)" ? t("by volume") : t("by mass")} triggerClassName="h-9 w-full" title={t("Of / basis")}
                      items={() => [<SelectItem key="m" value="Mass (g)">{t("by mass")}</SelectItem>, <SelectItem key="v" value="Volume (cm3)">{t("by volume")}</SelectItem>]} />
                    : <span className="text-muted-foreground px-1">{m.includes("Total") ? t("whole batch") : "—"}</span>}
                  </td>
                  <Res v={res?.mass} bold /><Res v={res?.volume} /><Res v={res?.wt_pct} /><Res v={res?.vol_pct} />
                  <td className="pr-1">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={t("Row options")}><MoreHorizontal /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem disabled={i === 0} onSelect={() => move(i, -1)}><ArrowUp />{t("Move up")}</DropdownMenuItem>
                        <DropdownMenuItem disabled={i === p.components.length - 1} onSelect={() => move(i, 1)}><ArrowDown />{t("Move down")}</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive [&_svg]:!text-destructive" onSelect={() => remove(i)}><Trash2 />{t("Remove")}</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>;
              })}
            </tbody>
            {r && <tfoot><tr className="bg-muted/50 border-t font-semibold [&>td]:px-2 [&>td]:py-3">
              <td className="pl-4" colSpan={5}>{t("Total")}</td>
              <td className="tabular text-right">{f2(r.total_mass)}</td><td className="tabular text-right">{f2(r.total_volume)}</td>
              <td className="tabular text-right">100.00</td><td className="tabular text-right">100.00</td><td />
            </tr></tfoot>}
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t px-5 py-3">
          <Button variant="outline" onClick={addRow}><Plus />{t("Add component")}</Button>
          {msg && <span className={cn("flex items-center gap-2 text-sm", tone === "error" ? "text-destructive" : "text-amber-600 dark:text-amber-400")}>
            {tone === "error" ? <CircleAlert className="size-4" /> : <Info className="size-4" />}{msg}</span>}
          {!msg && r && <span className="text-muted-foreground text-sm">{t("Results update as you type.")}</span>}
        </div>
      </>}
    </Card>
  </div>;
}

function Stat({ label, value, unit, sub, accent }: { label: string; value: string | null; unit?: string; sub?: string; accent?: boolean }) {
  return <div className="min-w-28">
    <div className="text-muted-foreground text-sm">{label}</div>
    <div className={cn("tabular text-2xl font-semibold tracking-tight", !value && "text-muted-foreground/40", value && accent && "text-good")}>
      {value ?? "—"}{value && unit ? <span className="text-muted-foreground ml-1 text-base font-normal">{unit}</span> : null}
    </div>
    {sub && <div className="text-muted-foreground tabular text-sm">{sub}</div>}
  </div>;
}
function Res({ v, bold }: { v?: number; bold?: boolean }) {
  return <td className={cn("bg-muted/50 tabular text-right", bold && "font-semibold")}>{v != null ? f2(v) : <span className="text-muted-foreground/40">—</span>}</td>;
}
/** Small blend icon next to the component name: hover (or click/tap) to see the breakdown. Kept off the name itself so it never covers the picker. */
function BlendPeek({ blend, mass, db }: { blend: { acronym: string; wt_pct: number }[]; mass?: number; db: Material[] }) {
  const t = useT();
  const sh = blendShrinkage(blend, db);
  const pct = (v: number | null | undefined) => v == null ? "—" : `${v.toFixed(1)} %`;
  const [open, setOpen] = React.useState(false);
  return <HoverCard open={open} onOpenChange={setOpen} openDelay={150} closeDelay={80}>
    <HoverCardTrigger asChild>
      <button type="button" data-blend-peek="" aria-label={t("Blend breakdown")} aria-expanded={open} onClick={() => setOpen(o => !o)}
        className="text-brand hover:bg-brand-soft focus-visible:ring-ring/50 flex size-7 shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-[3px]">
        <Layers className="size-4" />
      </button>
    </HoverCardTrigger>
    <HoverCardContent side="right" align="start" sideOffset={8} collisionPadding={8} className="w-[26rem] max-w-[calc(100vw-1rem)] p-4" onEscapeKeyDown={() => setOpen(false)}>
      <div className="mb-2 text-sm font-semibold">{t("Blend breakdown")}</div>
      <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-4 gap-y-1.5 text-sm">
        <span /><span className="text-muted-foreground text-right text-xs">wt.%</span><span className="text-muted-foreground text-right text-xs">{t("Mass")}</span>
        <span className="text-muted-foreground text-right text-xs" title={t("Theoretical maximum volumetric shrinkage at full C=C conversion")}>{t("Max. shrinkage")}</span>
        {blend.map(b => <React.Fragment key={b.acronym}>
          <span className="truncate">{b.acronym}</span>
          <span className="text-muted-foreground tabular text-right">{b.wt_pct.toFixed(1)}</span>
          <span className="tabular text-right font-medium">{mass != null ? `${f2(mass * b.wt_pct / 100)} g` : "—"}</span>
          <span className="text-muted-foreground tabular text-right">{pct(sh.perComponent.get(b.acronym))}</span>
        </React.Fragment>)}
        <span className="col-span-4 my-1 border-t" />
        <span className="font-semibold">{t("Total")}</span><span className="text-muted-foreground tabular text-right">100.0</span>
        <span className="tabular text-right font-semibold">{mass != null ? `${f2(mass)} g` : "—"}</span>
        <span className="tabular text-right font-semibold">{pct(sh.total)}</span>
      </div>
      <div className="text-muted-foreground mt-3 border-t pt-2 text-xs leading-relaxed">
        <span className="bg-brand-soft text-brand mr-1.5 rounded px-1.5 py-0.5 font-medium">{t("Experimental")}</span>
        {sh.missing.length
          ? t("Shrinkage needs the functionality and MW of every component. Missing for: {names}.", { names: sh.missing.join(", ") })
          : t("Theoretical maximum at full C=C conversion. Measured shrinkage is usually lower, often about half to three quarters of this.")}
      </div>
    </HoverCardContent>
  </HoverCard>;
}
function EmptyState({ t, inv, onAdd, onExample }: { t: T; inv: boolean; onAdd: () => void; onExample: () => void }) {
  const steps = inv
    ? [[tk("Add your powder"), tk("Set it as Primary and enter how much you have.")], [tk("Add your monomer"), tk("Set it as Balance. Its amount is solved for you.")], [tk("Add additives"), tk("Dispersant, photoinitiator… as a % of another component.")]]
    : [[tk("Add each material"), tk("Pick it from the database. Density fills in.")], [tk("Say how much"), tk("In grams, cm³, or as a % of another component.")], [tk("Read the result"), tk("Composition and density update as you type.")]];

  return <div className="flex flex-col items-center gap-6 px-6 py-12 text-center">
    <ol className="grid w-full max-w-3xl gap-4 sm:grid-cols-3">
      {steps.map(([h, d], i) => <li key={h} className="flex flex-col items-center gap-2">
        <span className="bg-brand-soft text-brand flex size-9 items-center justify-center rounded-full text-base font-semibold">{i + 1}</span>
        <span className="text-base font-medium">{t(h)}</span><span className="text-muted-foreground text-sm">{t(d)}</span>
      </li>)}
    </ol>
    <div className="flex gap-3">
      <Button variant="brand" size="lg" onClick={onAdd}><Plus />{t("Add first component")}</Button>
      <Button variant="outline" size="lg" onClick={onExample}><Sparkles />{t("Load an example")}</Button>
    </div>
  </div>;
}
