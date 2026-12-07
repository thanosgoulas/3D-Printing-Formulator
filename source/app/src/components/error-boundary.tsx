import * as React from "react";

/** Last line of defence: if anything in the page crashes, show a way back instead of a blank window. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error("Formulator crashed:", error); }
  render() {
    if (!this.state.error) return this.props.children;
    return <div className="flex min-h-svh items-center justify-center p-6">
      <div className="bg-card max-w-md rounded-xl border p-6 shadow-sm">
        <h1 className="mb-2 text-lg font-semibold">Something went wrong</h1>
        <p className="text-muted-foreground mb-4 text-sm">The Formulator hit an unexpected problem. Your saved recipes and materials database are safe.</p>
        <pre className="bg-muted mb-4 max-h-32 overflow-auto rounded p-2 text-xs">{String(this.state.error.message || this.state.error)}</pre>
        <button className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-medium" onClick={() => location.reload()}>Restart the Formulator</button>
      </div>
    </div>;
  }
}
