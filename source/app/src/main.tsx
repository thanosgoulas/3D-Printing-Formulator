import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { ErrorBoundary } from "./components/error-boundary";
import { loadDataFiles } from "./lib/storage";
// The Windows app reads its data files first; in a browser this returns at once.
loadDataFiles().catch(() => {}).finally(() => {
  createRoot(document.getElementById("root")!).render(<StrictMode><ErrorBoundary><App /></ErrorBoundary></StrictMode>);
});
