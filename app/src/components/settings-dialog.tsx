import * as React from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { LANGUAGES, tk, useT } from "@/lib/i18n";
import { APP_VERSION } from "@/lib/version";

export interface Settings { font_scale: string; confirm_destructive: boolean; colorblind_mode: boolean; high_contrast: boolean; large_targets: boolean; language: string }
export const SETTINGS_DEFAULTS: Settings = { font_scale: "Normal", confirm_destructive: true, colorblind_mode: false, high_contrast: false, large_targets: false, language: "en" };
export const FONT_SIZES: Record<string, string> = { Small: "14px", Normal: "16px", Large: "17.5px", "Extra Large": "19px" };
const SIZE_LABEL: Record<string, string> = { Small: tk("Small"), Normal: tk("Normal"), Large: tk("Large"), "Extra Large": tk("Extra large") };

export function SettingsDialog({ open, onOpenChange, settings, onApply }: { open: boolean; onOpenChange: (o: boolean) => void; settings: Settings; onApply: (s: Settings) => void }) {
  const t = useT();
  const [s, setS] = React.useState(settings);
  React.useEffect(() => { if (open) setS(settings); }, [open, settings]);
  const row = (label: string, desc: string, key: keyof Settings) =>
    <div className="flex items-center justify-between gap-4 py-2">
      <div className="flex min-w-0 flex-col gap-0.5"><Label htmlFor={`s-${key}`}>{label}</Label><span className="text-muted-foreground text-sm">{desc}</span></div>
      <Switch className="shrink-0" id={`s-${key}`} checked={!!s[key]} onCheckedChange={v => setS({ ...s, [key]: v })} />
    </div>;
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="sm:max-w-xl">
      <DialogHeader><DialogTitle>{t("Settings")}</DialogTitle><DialogDescription>{t("Saved on this computer.")}</DialogDescription></DialogHeader>
      <div className="flex flex-col gap-1">
        <h4 className="mb-1 text-sm font-semibold">{t("Appearance")}</h4>
        <div className="flex items-center justify-between gap-4 py-2"><Label>{t("Language")}</Label>
          <Select value={s.language} onValueChange={v => setS({ ...s, language: v })}>
            <SelectTrigger className="w-56" aria-label={t("Language")}><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(LANGUAGES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select></div>
        <div className="flex items-center justify-between gap-4 py-2"><Label>{t("Text size")}</Label>
          <Select value={s.font_scale} onValueChange={v => setS({ ...s, font_scale: v })}>
            <SelectTrigger className="w-56" aria-label={t("Text size")}><SelectValue /></SelectTrigger>
            <SelectContent>{Object.keys(FONT_SIZES).map(k => <SelectItem key={k} value={k}>{t(SIZE_LABEL[k])}</SelectItem>)}</SelectContent>
          </Select></div>
        {row(t("Colour-blind safe palette"), t("Swaps red and green for blue and orange"), "colorblind_mode")}
        <Separator className="my-2" />
        <h4 className="mb-1 text-sm font-semibold">{t("Behaviour")}</h4>
        {row(t("Confirm before removing"), t("Ask before removing a component"), "confirm_destructive")}
        {row(t("Larger click targets"), t("Bigger buttons and fields, easier on touch screens"), "large_targets")}
        <Separator className="my-2" />
        <div className="bg-muted text-muted-foreground rounded-md px-3 py-3 text-sm leading-relaxed">
          The 3D Printing Formulator · v{APP_VERSION}<br />© 2026 Dr Thanos Goulas · thanosgoulas@outlook.com
        </div>
      </div>
      <DialogFooter className="flex-wrap gap-2 sm:justify-between">
        <Button variant="ghost" onClick={() => setS({ ...SETTINGS_DEFAULTS, high_contrast: s.high_contrast })}>{t("Restore defaults")}</Button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("Cancel")}</Button>
          <Button variant="outline" onClick={() => onApply({ ...settings, ...s })}>{t("Apply")}</Button>
          <Button onClick={() => { onApply({ ...settings, ...s }); onOpenChange(false); }}>{t("OK")}</Button>
        </div>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
