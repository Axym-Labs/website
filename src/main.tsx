import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { preloadRoute } from "./lazyPages";
// Self-hosted fonts: no requests to Google Fonts (see the privacy notice on /legal/).
import "@fontsource-variable/inter";
import "@fontsource-variable/source-serif-4/opsz.css";
import "@fontsource-variable/source-serif-4/opsz-italic.css";
import "@fontsource/jetbrains-mono/400.css";
import "./index.css";

// A prerendered page (scripts/prerender.mjs) stays on screen until the route's code has loaded; then
// createRoot replaces it with the live page.
preloadRoute(window.location.pathname)
  .catch(() => {})
  .finally(() => createRoot(document.getElementById("root")!).render(<App />));
