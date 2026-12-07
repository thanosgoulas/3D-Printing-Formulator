import * as React from "react";
import { ChevronsUpDown } from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";

export interface ComboItem { value: string; label?: string; detail?: string; hint?: string }

/** Rank matches: exact name first, then names starting with the text, then the rest. */
export function rankMatches<T>(items: T[], q: string, key: (i: T) => string, detail: (i: T) => string) {
  const s = q.trim().toLowerCase();
  if (!s) return items;
  const r = (i: T) => { const k = key(i).toLowerCase(); return k === s ? 0 : k.startsWith(s) ? 1 : 2; };
  return items.filter(i => key(i).toLowerCase().includes(s) || detail(i).toLowerCase().includes(s)).sort((a, b) => r(a) - r(b));
}

/** Type straight into the box: the list opens and filters as you type. Arrow keys move, Enter picks, Esc closes. */
export function ComboInput({ value, onChange, onPick, items, placeholder, emptyText, id, className, listWidth = "w-[360px]", invalid, inputProps }:
  { value: string; onChange: (v: string) => void; onPick?: (item: ComboItem) => void; items: ComboItem[]; placeholder?: string;
    searchPlaceholder?: string; emptyText?: string; id?: string; className?: string; listWidth?: string; invalid?: boolean; inputProps?: Record<string, string> }) {
  const t = useT();
  const [open, setOpen] = React.useState(false);
  const [all, setAll] = React.useState(false); // opened with the arrow: show everything
  const [hi, setHi] = React.useState(0);
  const listRef = React.useRef<HTMLDivElement>(null);
  const listId = React.useId();
  const filtered = React.useMemo(() => rankMatches(items, all ? "" : value, i => i.value, i => i.detail ?? "").slice(0, 250), [items, value, all]);
  React.useEffect(() => { setHi(0); }, [value, all]);
  React.useEffect(() => { listRef.current?.querySelector(`[data-i="${hi}"]`)?.scrollIntoView({ block: "nearest" }); }, [hi]);
  const pick = (i: ComboItem) => { onChange(i.value); onPick?.(i); setOpen(false); setAll(false); };
  return <Popover open={open && filtered.length > 0} onOpenChange={o => { if (!o) { setOpen(false); setAll(false); } }}>
    <PopoverAnchor asChild>
      <div className={cn("relative", className)}>
        <Input {...inputProps} title={value || undefined} id={id} value={value} placeholder={placeholder} aria-invalid={invalid || undefined} autoComplete="off" className="h-9 pr-9"
          role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
          onChange={e => { onChange(e.target.value); setAll(false); setOpen(true); }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={e => {
            if (e.key === "ArrowDown") { e.preventDefault(); if (!open) { setOpen(true); return; } setHi(h => Math.min(h + 1, filtered.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setHi(h => Math.max(h - 1, 0)); }
            else if (e.key === "Enter" && open && filtered[hi]) { e.preventDefault(); pick(filtered[hi]); }
            else if (e.key === "Escape" && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
          }} />
        <button type="button" aria-label={t("Show list")} tabIndex={-1}
          className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 flex w-9 items-center justify-center"
          onMouseDown={e => e.preventDefault()}
          onClick={e => { (e.currentTarget.previousElementSibling as HTMLInputElement)?.focus(); setAll(true); setOpen(o => !o); }}>
          <ChevronsUpDown className="size-4" />
        </button>
      </div>
    </PopoverAnchor>
    <PopoverContent className={cn("p-1", listWidth)} align="start" onOpenAutoFocus={e => e.preventDefault()} onCloseAutoFocus={e => e.preventDefault()}
      onInteractOutside={e => { if ((e.target as HTMLElement)?.closest?.("[data-combo-anchor]")) e.preventDefault(); }}>
      <div ref={listRef} id={listId} role="listbox" className="max-h-[min(300px,var(--radix-popover-content-available-height))] overflow-y-auto">
        {!filtered.length && <div className="text-muted-foreground px-2 py-3 text-center text-sm">{emptyText ?? t("No matches.")}</div>}
        {filtered.map((i, n) => <div key={i.value} data-i={n} role="option" aria-selected={n === hi}
          onMouseDown={e => e.preventDefault()} onMouseEnter={() => setHi(n)} onClick={() => pick(i)}
          className={cn("flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm", n === hi && "bg-accent text-accent-foreground")}>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate font-medium">{i.label ?? i.value}</span>
            {i.detail && <span className="text-muted-foreground truncate text-xs">{i.detail}</span>}
          </div>
          {i.hint && <span className="text-muted-foreground tabular ml-2 shrink-0 text-xs">{i.hint}</span>}
        </div>)}
      </div>
    </PopoverContent>
  </Popover>;
}
