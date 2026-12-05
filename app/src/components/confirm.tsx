import * as React from "react";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n";

type Opts = { title: string; description?: string; confirmLabel?: string; cancelLabel?: string; destructive?: boolean;
  /** optional third choice, e.g. "Don't save" — resolves to "alt" */ altLabel?: string; hideCancel?: boolean };
type Answer = boolean | "alt";
const Ctx = React.createContext<(o: Opts) => Promise<Answer>>(async () => false);
export const useConfirm = () => React.useContext(Ctx);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [state, setState] = React.useState<(Opts & { resolve: (a: Answer) => void }) | null>(null);
  const ask = React.useCallback((o: Opts) => new Promise<Answer>(resolve => setState({ ...o, resolve })), []);
  const done = (a: Answer) => { state?.resolve(a); setState(null); };
  return <Ctx.Provider value={ask}>
    {children}
    <AlertDialog open={!!state} onOpenChange={o => { if (!o) done(false); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{state?.title}</AlertDialogTitle>
          {state?.description && <AlertDialogDescription>{state.description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          {!state?.hideCancel && <AlertDialogCancel onClick={() => done(false)}>{state?.cancelLabel ?? t("Cancel")}</AlertDialogCancel>}
          {state?.altLabel && <Button variant="outline" onClick={() => done("alt")}>{state.altLabel}</Button>}
          <AlertDialogAction className={state?.destructive ? "bg-destructive text-white hover:bg-destructive/90" : undefined}
            onClick={() => done(true)}>{state?.confirmLabel ?? t("OK")}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </Ctx.Provider>;
}
