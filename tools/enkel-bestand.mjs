// Maakt van de productiebuild één los HTML-bestand (dist-los/index.html) voor een deelbare prototype-link.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "vite";

process.env.VITE_ONTWIKKEL = "1"; // prototype-link: met de knop die antwoorden invult
await build({ logLevel: "warn", build: { outDir: "dist-los", assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false } });
const lees = (pad) => readFileSync(new URL(`../dist-los/${pad}`, import.meta.url), "utf8");
const veilig = (js) => js.replace(/<\/script/gi, "<\\/script");
let html = lees("index.html"), script = "";
html = html.replace(/<script src="\.\/workshop-config\.js"><\/script>/, () => `<script>${veilig(lees("workshop-config.js"))}</script>`);
html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/, (_, p) => `<style>${lees(p)}</style>`);
html = html.replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/, (_, p) => { script = veilig(lees(p)); return ""; });
html = html.replace(/<link rel="icon"[^>]*>/, "");
html = html.replace("</title>", `</title>\n    <meta name="claude:search" content="Nederlandstalige escape room voor developers in een brandende controlekamer uit 1977. Spelers lopen in 3D door de kamer en herstellen zes verspreide panelen over SQL, API, firewall, SonarCloud, frontend en feature toggles terwijl hackers meekijken. Grimmige retro puzzelgame met analoge meters, vuur, rook en een speelklok.">`);
html = html.replace("</body>", () => `<script type="module">${script}</script>\n  </body>`);
if (/(src|href)="\.\//.test(html)) throw new Error("Er staat nog een los bestand in de HTML.");
mkdirSync("dist-los", { recursive: true }); writeFileSync("dist-los/index.html", html);
console.log(`dist-los/index.html: ${(html.length / 1024).toFixed(0)} kB`);
