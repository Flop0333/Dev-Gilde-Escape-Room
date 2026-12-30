import { createRoot } from "react-dom/client";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/kalam/latin-700.css";
import "@fontsource/ibm-plex-mono/cyrillic-500.css";
import "./stijl.css";
import { App } from "./App";
import { geheugen } from "./spel/opslag";

// In een Claude-artifact blijft de voortgang ook zonder browseropslag behouden bij een nieuwe versie.
interface Hot { ready?: (f: (d: unknown) => void) => void; snapshot?: (f: () => unknown) => void; data?: unknown }
const hot = (window as { claude?: { hot?: Hot } }).claude?.hot;

function start(data: unknown) {
  if (data && typeof data === "object") for (const [k, v] of Object.entries(data)) if (typeof v === "string") geheugen.set(k, v);
  createRoot(document.getElementById("root")!).render(<App />);
}
hot?.snapshot?.(() => Object.fromEntries(geheugen));
if (hot?.ready) hot.ready(start); else start(hot?.data);
