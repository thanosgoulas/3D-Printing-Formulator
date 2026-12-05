import * as React from "react";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";

/** A Select that only builds its option list while open — keeps big recipes fast. */
export function LazySelect({ value, onValueChange, display, placeholder, triggerClassName, contentClassName, title, items }:
  { value: string | undefined; onValueChange: (v: string) => void; display: React.ReactNode; placeholder?: string;
    triggerClassName?: string; contentClassName?: string; title?: string; items: () => React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  return <Select value={value || undefined} onValueChange={onValueChange} open={open} onOpenChange={setOpen}>
    <SelectTrigger className={triggerClassName} title={title} aria-label={title}><SelectValue placeholder={placeholder}>{value ? display : undefined}</SelectValue></SelectTrigger>
    {open && <SelectContent className={contentClassName}>{items()}</SelectContent>}
  </Select>;
}
