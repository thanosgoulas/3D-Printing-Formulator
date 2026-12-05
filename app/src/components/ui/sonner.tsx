import { Toaster as Sonner, type ToasterProps } from "sonner";
function Toaster({ theme, ...props }: ToasterProps) {
  return <Sonner theme={theme} className="toaster group" style={{ "--normal-bg": "var(--popover)", "--normal-text": "var(--popover-foreground)", "--normal-border": "var(--border)" } as React.CSSProperties} {...props} />;
}
export { Toaster };
