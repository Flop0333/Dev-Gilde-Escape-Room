import { createRoot } from "react-dom/client";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/courier-prime/latin-400.css";
import "@fontsource/courier-prime/latin-700.css";
import "@fontsource/vt323/latin-400.css";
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
