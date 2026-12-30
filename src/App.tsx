import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Dialoog } from "./Dialoog";
import { Kamer, Lijst } from "./Kamer";
import { ONDERSCHEPT, PANELEN, statusVanPaneel, TICKER, type PaneelNr } from "./spel/panelen";
import { ploegVan } from "./spel/ploegen";
import { bewaar, huidige, koppel, laad, nieuweCode, openSessies, sleutel, verwijder } from "./spel/opslag";
import { klok, nieuweSessie, opende, test, verstreken, type Sessie } from "./spel/sessie";
import type { Uitslag } from "./spel/validatie";
import { Spelleider } from "./Spelleider";
import { Start } from "./Start";
import { Plaat } from "./puzzels/Plaat";
import { juisteInvoer, ONTWIKKEL } from "./ontwikkel";
import { HINT_NA, wachttijd } from "./spel/hints";

/** Elk paneel tekent in een eigen element, zodat het zonder verlies van invoer tussen de 3D-console en het platte beeld kan wisselen. */
const HOSTS = Object.fromEntries(PANELEN.map((p) => { const d = document.createElement("div"); d.className = "host"; return [p.nr, d]; })) as unknown as Record<PaneelNr, HTMLElement>;
const HOUDERS = Object.fromEntries(PANELEN.map((p) => { const d = document.createElement("div"); d.append(HOSTS[p.nr]); return [p.nr, d]; })) as unknown as Record<PaneelNr, HTMLElement>;

function useHash() {
  const [h, zet] = useState(location.hash);
  useEffect(() => { const f = () => zet(location.hash); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  return h;
}

function Klok({ sessie }: { sessie: Sessie }) {
  const [nu, zet] = useState(Date.now);
  useEffect(() => { if (sessie.eind) return; const t = setInterval(() => zet(Date.now()), 500); return () => clearInterval(t); }, [sessie.eind]);
  return <span className="klok" role="timer" aria-label="Verstreken speeltijd">{klok(verstreken(sessie, nu))}</span>;
}

export function App() {
  const spelleider = useHash() === "#spelleider";
  const [sessie, zetSessie] = useState<Sessie | null>(huidige);
  const [open, zetOpen] = useState<PaneelNr | null>(() => (huidige()?.eind ? 6 : null));
  const [reset, zetReset] = useState(false), [intro, zetIntro] = useState(false);   // intro: de binnenkomst in de kamer, waarbij de speler alleen kijkt
  const [kamerUit, zetKamerUit] = useState(false), [krap, zetKrap] = useState(false), vloer = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null);
  const [wijs, zetWijs] = useState<{ nr: PaneelNr } | null>(null), opener = useRef<HTMLElement | null>(null);
  const ref = useRef(sessie); ref.current = sessie;

  // Tijdens de succesanimatie, het uitzoomen en het doordraaien kan de speler niets doen.
  const [feest, zetFeest] = useState<PaneelNr | null>(null), [bezet, zetBezet] = useState(false), bezetRef = useRef(false), naRust = useRef<(() => void) | null>(null);
  const vrij = useCallback(() => { if (!naRust.current) return; const f = naRust.current; naRust.current = null; bezetRef.current = false; zetBezet(false); requestAnimationFrame(f); }, []);

  useEffect(() => { if (intro && kamerUit) vrij(); }, [intro, kamerUit, vrij]);

  const wijzig = useCallback((s: Sessie) => { ref.current = s; bewaar(s); zetSessie(s); }, []);
  /** De binnenkomst: niets reageert, en de klok begint pas te lopen als je voor paneel 01 staat. */
  const betreed = () => { bezetRef.current = true; zetBezet(true); zetIntro(true); naRust.current = () => { zetIntro(false); if (ref.current) wijzig({ ...ref.current, start: Date.now() }); }; };
  const begin = (s: Sessie) => { koppel(s.id); wijzig(s); if (s.eind) zetOpen(6); };

  // Zelfde sessie open in een ander tabblad: neem de voortgang over.
  useEffect(() => {
    const f = (e: StorageEvent) => { const s = ref.current; if (s && e.key === sleutel(s.id)) { const n = laad(s.id); if (n && e.newValue) { ref.current = n; zetSessie(n); } } };
    addEventListener("storage", f); return () => removeEventListener("storage", f);
  }, []);

  // Te weinig ruimte om een heel paneel leesbaar te tonen: dan vult het paneel het beeld en kun je scrollen.
  useEffect(() => {
    const el = vloer.current; if (!el) return; const o = new ResizeObserver(() => zetKrap(el.clientWidth < 940 || el.clientHeight < 400)); o.observe(el); return () => o.disconnect();
  }, [spelleider]);
  const vlak = kamerUit || krap;
  useLayoutEffect(() => { if (!open || !vlak || !stage.current) return; const h = HOSTS[open], thuis = HOUDERS[open]; stage.current.append(h); stage.current.scrollTop = 0; h.dataset.vlak = "true"; h.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true }); return () => { delete h.dataset.vlak; thuis.append(h); }; }, [open, vlak]);
  const sluitRef = useRef<() => void>(() => {});
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) sluitRef.current(); }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);

  if (spelleider) return <Spelleider />;

  const opgelost = sessie?.opgelost ?? 0;
  const toets = (nr: PaneelNr): Uitslag => { const r = test(ref.current!, nr, Date.now()); if (r.sessie !== ref.current) wijzig(r.sessie); return r.uitslag; };
  const kies = (nr: PaneelNr) => { if (statusVanPaneel(nr, ref.current?.opgelost ?? 0) !== "geblokkeerd" && ref.current) { wijzig(opende(ref.current, nr, Date.now())); opener.current = document.activeElement as HTMLElement | null; zetOpen(nr); } };
  const vier = (nr: PaneelNr) => { bezetRef.current = true; zetBezet(true); zetFeest(nr); };
  const sluit = (volgende = false) => {
    if (!open || (bezetRef.current && !volgende)) return; zetFeest(null);
    if (volgende && open === 6) { naRust.current = () => HOSTS[6].querySelector<HTMLElement>("h2")?.focus({ preventScroll: true }); vrij(); return; }   /* het eindscherm staat op paneel 06 */
    const nr = ref.current?.opgelost ?? 0; zetOpen(null);
    if (volgende && nr < 6) zetWijs({ nr: (nr + 1) as PaneelNr }); const o = opener.current, terug = volgende && nr < 6 ? nr : (open ?? 1) - 1;
    const focus = () => (o?.isConnected ? o : document.querySelectorAll<HTMLElement>(".lijst button")[terug])?.focus();
    if (!volgende) { requestAnimationFrame(focus); return; }
    naRust.current = focus; setTimeout(vrij, kamerUit ? 0 : 5000);   // de kamer meldt zich eerder, zodra het beeld stilstaat
  };

  sluitRef.current = sluit;
  const bezig = sessie && open && open > opgelost ? { s: sessie, nr: open } : null;

  return (<>
    {ONTWIKKEL && intro && sessie?.dev && <button className="knop knop--ontwikkel overslaan" onClick={vrij}>Intro overslaan</button>}
    <div inert={bezet} data-bezet={bezet} className={`app ${sessie ? (intro ? "app--intro" : "") : "app--start"} ${open ? "app--paneel" : ""}`}>
      {sessie && <header className="balk">
        <h1 className="merk">{ploegVan(sessie.ploeg)?.naam ?? "Controlekamer 1977"}{sessie.dev && ", dev mode"}</h1>
          <div className="voortgang">
            <span className="voortgang__lampen" aria-hidden="true">{PANELEN.map((p) => <i key={p.nr} data-status={statusVanPaneel(p.nr, opgelost)} />)}</span>
            <span data-testid="voortgang">{opgelost} van 6 panelen opgelost</span>
          </div>
          <Klok sessie={sessie} />
          <nav className="balk__knoppen" aria-label="Spel">
            {ONTWIKKEL && sessie.dev && bezig && <>
              <button className="knop knop--ontwikkel" onClick={() => wijzig({ ...bezig.s, invoer: { ...bezig.s.invoer, [bezig.nr]: { ...bezig.s.invoer[bezig.nr], ...juisteInvoer(bezig.nr, bezig.s) } } })}>Vul juiste oplossing in</button>
              {(wachttijd(bezig.nr, bezig.s, Date.now()) > 0 || bezig.s.wachtTot > Date.now()) && <button className="knop knop--ontwikkel" onClick={() => wijzig({ ...bezig.s, wachtTot: 0, geopend: { ...bezig.s.geopend, [bezig.nr]: Date.now() - HINT_NA } })}>Wachttijd overslaan</button>}
            </>}
            {open && <button className="knop knop--terug" onClick={() => sluit()}>Stap terug <kbd>Esc</kbd></button>}
            {sessie.eind && !open && <button className="knop" onClick={() => kies(6)}>Eindscherm</button>}
            {!open && <button className="knop" onClick={() => zetReset(true)}>Opnieuw beginnen</button>}
          </nav>
      </header>}

      <main ref={vloer} className={`vloer ${kamerUit && sessie && !open ? "vloer--lijst" : ""}`}>
        <Kamer sessieId={sessie?.id ?? null} opgelost={opgelost} houders={HOUDERS} hosts={HOSTS} pauze={reset} verborgen={kamerUit && !!sessie} zoom={open} wijs={wijs} feest={feest} bezet={bezet} intro={intro} opRust={vrij} kies={kies} opFout={() => zetKamerUit(true)} />
        {sessie && PANELEN.map(({ nr }) => <Plaat key={sessie.id + nr} nr={nr} host={HOSTS[nr]} open={open === nr} sessie={sessie} wijzig={wijzig} toets={toets} vier={vier} sluit={sluit} />)}
        <div ref={stage} className="stage" hidden={!open || !vlak} />
        {sessie && kamerUit && !open && <Lijst opgelost={opgelost} kies={kies} />}
        {!sessie && <Start hervat={openSessies()} begin={(p, dev, zonderIntro) => { begin(nieuweSessie(nieuweCode(), Date.now(), { ploeg: p.id, dev })); if (!zonderIntro && !kamerUit && !matchMedia("(prefers-reduced-motion: reduce)").matches) betreed(); }} kies={begin} />}
      </main>

      {sessie && <footer className="ticker">
        <p role="status"><b>Centrale</b> <span data-testid="ticker">{TICKER[opgelost]}</span></p>
        <p className="ticker__vijand"><b>Onderschept</b> <span>«{ONDERSCHEPT[opgelost]}»</span></p>
        <p className="ticker__sessie">Sessie {sessie.id}</p>
      </footer>}

      {sessie && reset && <Dialoog titel="Opnieuw beginnen?" klasse="dialoog--klein" sluit={() => zetReset(false)}>
        <p>Alle herstelde panelen, invoer en speeltijd worden gewist en jullie kiezen opnieuw een ploeg. Dit kan niet ongedaan gemaakt worden.</p>
        <div className="rij">
          <button className="knop knop--groot" onClick={() => zetReset(false)}>Verder spelen</button>
          <button className="knop knop--groot knop--gevaar" onClick={() => { verwijder(sessie.id); ref.current = null; zetSessie(null); zetOpen(null); zetReset(false); }}>Wis en begin opnieuw</button>
        </div>
      </Dialoog>}
    </div>
  </>);
}
