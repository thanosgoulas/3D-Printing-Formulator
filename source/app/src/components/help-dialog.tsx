import * as React from "react";
import katex from "katex";
import "@/katex-woff2.css";
import { Lightbulb, TriangleAlert } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { HELP, type Block } from "@/data/help-content";
import { useT, type T } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const tex = (s: string, display = false) => katex.renderToString(s, { displayMode: display, throwOnError: false, output: "html" });

/** Inline text with **bold** and $math$ markers. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\$[^$]+\$|\*\*[^*]+\*\*|https?:\/\/[^\s)]+[^\s).,;])/g).filter(Boolean);
  return <>{parts.map((p, i) => /^https?:/.test(p) ? <a key={i} href={p} target="_blank" rel="noreferrer" className="text-primary break-all underline underline-offset-2">{p}</a>
    : p.startsWith("$") ? <span key={i} dangerouslySetInnerHTML={{ __html: tex(p.slice(1, -1)) }} />
    : p.startsWith("**") ? <strong key={i} className="font-semibold">{p.slice(2, -2)}</strong> : <React.Fragment key={i}>{p}</React.Fragment>)}</>;
}

function BlockView({ b, t }: { b: Block; t: T }) {
  if ("h" in b) return <h3 className="mt-6 mb-2 text-base font-semibold">{t(b.h)}</h3>;
  if ("p" in b) return <p className="my-2"><Rich text={t(b.p)} /></p>;
  if ("ul" in b) return <ul className="my-2 list-disc space-y-1.5 pl-5">{b.ul.map(x => <li key={x}><Rich text={t(x)} /></li>)}</ul>;
  if ("ol" in b) return <ol className="my-2 list-decimal space-y-1.5 pl-5">{b.ol.map(x => <li key={x}><Rich text={t(x)} /></li>)}</ol>;
  if ("tip" in b) return <div className="bg-good/10 text-foreground my-3 flex gap-2 rounded-md px-3 py-2"><Lightbulb className="text-good mt-0.5 size-4 shrink-0" /><span><Rich text={t(b.tip)} /></span></div>;
  if ("warn" in b) return <div className="my-3 flex gap-2 rounded-md bg-amber-500/10 px-3 py-2"><TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" /><span><Rich text={t(b.warn)} /></span></div>;
  if ("eq" in b) return <div className="bg-muted/50 my-3 overflow-x-auto rounded-md px-4 py-3">
    <div dangerouslySetInnerHTML={{ __html: tex(b.eq, true) }} />
    {b.note && <p className="text-muted-foreground mt-1 text-sm"><Rich text={t(b.note)} /></p>}
  </div>;
  if ("dl" in b) return <dl className="my-2 grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-6 gap-y-2">{b.dl.map(([k, v]) =>
    <React.Fragment key={k}><dt className="font-medium"><Rich text={k} /></dt><dd className="text-muted-foreground"><Rich text={t(v)} /></dd></React.Fragment>)}</dl>;
  if ("keys" in b) return <dl className="my-2 grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2">{b.keys.map(([k, v]) =>
    <React.Fragment key={k}><dt><kbd className="bg-muted rounded border px-1.5 py-0.5 font-mono text-xs whitespace-nowrap">{k}</kbd></dt><dd>{t(v)}</dd></React.Fragment>)}</dl>;
  return null;
}

export function HelpDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useT();
  const [idx, setIdx] = React.useState(0);
  const vp = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { vp.current?.scrollTo({ top: 0 }); }, [idx]);
  const sec = HELP[idx];
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="flex h-[88vh] flex-col gap-0 p-0 sm:max-w-5xl">
      <DialogHeader className="border-b px-6 py-4"><DialogTitle>{t("Help")}</DialogTitle></DialogHeader>
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <nav className="bg-sidebar flex shrink-0 gap-1 overflow-x-auto border-b p-2 sm:w-56 sm:flex-col sm:overflow-visible sm:border-r sm:border-b-0">
          {HELP.map((s, i) => <button key={s.id} onClick={() => setIdx(i)}
            className={cn("rounded-md px-3 py-2 text-left text-sm whitespace-nowrap sm:whitespace-normal", i === idx ? "bg-sidebar-accent text-foreground font-medium" : "text-sidebar-foreground hover:bg-sidebar-accent/60")}>{t(s.title)}</button>)}
        </nav>
        <ScrollArea className="min-h-0 flex-1" viewportRef={vp}>
          <article className="mx-auto max-w-3xl px-7 py-6 text-[15px] leading-relaxed">
            <h2 className="mb-3 text-2xl font-semibold">{t(sec.title)}</h2>
            {sec.blocks.map((b, i) => <BlockView key={i} b={b} t={t} />)}
          </article>
        </ScrollArea>
      </div>
    </DialogContent>
  </Dialog>;
}
