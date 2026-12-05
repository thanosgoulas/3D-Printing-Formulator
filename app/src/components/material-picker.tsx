import * as React from "react";
import { ChevronsUpDown, Check, PenLine } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import type { Material } from "@/lib/materials";
import { rankMatches } from "@/components/combo-input";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";

/** Table-cell picker: shows the full name (wrapping if needed); click to search the database or type a custom name. */
export function MaterialPicker({ value, db, onPick, onCustom, autoOpen }:
  { value: string; db: Material[]; onPick: (m: Material) => void; onCustom: (name: string) => void; autoOpen?: boolean; isBlend?: boolean }) {
  const t = useT();
  const [open, setOpen] = React.useState(!!autoOpen);
  const [q, setQ] = React.useState("");
  const list = React.useMemo(() => {
    const s = q.trim().toLowerCase();
    return rankMatches(db, s, m => m.acronym, m => m.name).slice(0, 250);
  }, [db, q]);
  const exact = db.some(m => m.acronym.toLowerCase() === q.trim().toLowerCase());
  return <Popover open={open} onOpenChange={o => { setOpen(o); if (o) setQ(""); }}>
    <PopoverTrigger asChild>
      <button type="button" data-row-name=""
        onKeyDown={e => {
          // Start typing on the box to search straight away
          if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== " ") { e.preventDefault(); setOpen(true); setQ(e.key); }
          else if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); setOpen(true); setQ(""); }
        }}
        className={cn("border-input dark:bg-input/30 hover:bg-accent/50 focus-visible:border-ring focus-visible:ring-ring/50 flex min-h-9 w-full items-center gap-2 rounded-md border bg-transparent px-3 py-1.5 text-left text-sm shadow-xs outline-none focus-visible:ring-[3px]",
          !value && "text-muted-foreground")}>
<span className="min-w-0 flex-1 break-words">{value || t("Pick a material")}</span>
        <ChevronsUpDown className="text-muted-foreground size-4 shrink-0" />
      </button>
    </PopoverTrigger>
    <PopoverContent className="w-[400px] max-w-[calc(100vw-1rem)] p-0" align="start" collisionPadding={8} aria-label={t("Pick a material")}
      onOpenAutoFocus={e => { e.preventDefault(); const inp = (e.currentTarget as HTMLElement)?.querySelector("input"); if (inp) { inp.focus(); const n = inp.value.length; inp.setSelectionRange(n, n); } }}>
      <Command shouldFilter={false}>
        <CommandInput value={q} onValueChange={setQ} placeholder={t("Search acronym or full name…")} />
        <CommandList className="max-h-[min(300px,calc(var(--radix-popover-content-available-height)-3.25rem))]">
          <CommandEmpty>{t("Not in the database.")}</CommandEmpty>

          <CommandGroup>
            {list.map(m => <CommandItem key={m.acronym} value={m.acronym} onSelect={() => { onPick(m); setOpen(false); }}>
              <Check className={cn("size-4", m.acronym === value ? "opacity-100" : "opacity-0")} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{m.acronym}</span>
                {m.name && <span className="text-muted-foreground truncate text-xs">{m.name}</span>}
              </div>
              <span className="text-muted-foreground tabular shrink-0 text-xs">{m.density.toFixed(3)} g/cm³</span>
            </CommandItem>)}
          </CommandGroup>
          {q.trim() && !exact && <CommandGroup heading={list.length ? t("Not in the list?") : undefined}>
            <CommandItem value={`__custom__${q}`} onSelect={() => { onCustom(q.trim()); setOpen(false); }}>
              <PenLine className="text-muted-foreground" />{t("Use “{name}” (enter the density yourself)", { name: q.trim() })}
            </CommandItem>
          </CommandGroup>}
        </CommandList>
      </Command>
    </PopoverContent>
  </Popover>;
}
