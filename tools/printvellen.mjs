// Zet docs/printvellen.html om naar docs/printvellen.pdf (A4, drie vellen).
import { existsSync } from "node:fs";
import { chromium } from "@playwright/test";
const pad = "/opt/pw-browsers/chromium";
const b = await chromium.launch(existsSync(pad) ? { executablePath: pad } : {});
const p = await b.newPage(); await p.goto(new URL("../docs/printvellen.html", import.meta.url).href);
await p.pdf({ path: "docs/printvellen.pdf", format: "A4", printBackground: true, preferCSSPageSize: true }); await b.close();
