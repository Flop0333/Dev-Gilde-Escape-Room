import { useCallback, useEffect, useRef, useState } from "react";
import { Afsluiting } from "./Afsluiting";
import { Dialoog } from "./Dialoog";
import { Kamer, Lijst } from "./Kamer";
import { ONDERSCHEPT, PANELEN, statusVanPaneel, TICKER, type PaneelNr } from "./spel/panelen";
import { bewaar, huidige, koppel, laad, nieuweCode, openSessies, sleutel, verwijder } from "./spel/opslag";
import { klok, nieuweSessie, opende, test, verstreken, type Sessie } from "./spel/sessie";
import type { Uitslag } from "./spel/validatie";
import { Spelleider } from "./Spelleider";
import { Start } from "./Start";
import { Console } from "./puzzels/Console";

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
  const [open, zetOpen] = useState<PaneelNr | null>(null);
  const [lijst, zetLijst] = useState(false);
  const [reset, zetReset] = useState(false);
  const [einde, zetEinde] = useState(() => !!huidige()?.eind);
  const [wijs, zetWijs] = useState<{ nr: PaneelNr } | null>(null), opener = useRef<HTMLElement | null>(null);
  const ref = useRef(sessie); ref.current = sessie;

  const wijzig = useCallback((s: Sessie) => { ref.current = s; bewaar(s); zetSessie(s); }, []);
  const begin = (s: Sessie) => { koppel(s.id); wijzig(s); zetEinde(false); };

  // Zelfde sessie open in een ander tabblad: neem de voortgang over.
  useEffect(() => {
    const f = (e: StorageEvent) => { const s = ref.current; if (s && e.key === sleutel(s.id)) { const n = laad(s.id); if (n && e.newValue) { ref.current = n; zetSessie(n); } } };
    addEventListener("storage", f); return () => removeEventListener("storage", f);
  }, []);

  if (spelleider) return <Spelleider />;

  const opgelost = sessie?.opgelost ?? 0;
  const toets = (nr: PaneelNr): Uitslag => { const r = test(ref.current!, nr, Date.now()); if (r.sessie !== ref.current) wijzig(r.sessie); return r.uitslag; };
  const kies = (nr: PaneelNr) => { if (statusVanPaneel(nr, ref.current?.opgelost ?? 0) !== "geblokkeerd" && ref.current) { wijzig(opende(ref.current, nr, Date.now())); opener.current = document.activeElement as HTMLElement | null; zetOpen(nr); } };
  const sluit = (volgende = false) => {
    const klaar = open === 6 && ref.current?.eind, nr = ref.current?.opgelost ?? 0; zetOpen(null); if (klaar) { zetEinde(true); return; }
    if (volgende && nr < 6) zetWijs({ nr: (nr + 1) as PaneelNr }); const o = opener.current, terug = volgende && nr < 6 ? nr : (open ?? 1) - 1;
    requestAnimationFrame(() => (o?.isConnected ? o : document.querySelectorAll<HTMLElement>(".lijst button")[terug])?.focus());
  };

  return (
    <div className={`app ${sessie ? "" : "app--start"}`}>
      <header className="balk">
        <h1 className="merk">Controlekamer 1977</h1>
        {sessie && <>
          <div className="voortgang">
            <span className="voortgang__lampen" aria-hidden="true">{PANELEN.map((p) => <i key={p.nr} data-status={statusVanPaneel(p.nr, opgelost)} />)}</span>
            <span data-testid="voortgang">{opgelost} van 6 panelen opgelost</span>
          </div>
          <Klok sessie={sessie} />
          <nav className="balk__knoppen" aria-label="Spel">
            <button className="knop knop--weergave" aria-pressed={lijst} onClick={() => { zetOpen(null); zetLijst(!lijst); }}>Lijstweergave</button>
            {sessie.eind && <button className="knop" onClick={() => zetEinde(true)}>Eindscherm</button>}
            <button className="knop" onClick={() => zetReset(true)}>Opnieuw beginnen</button>
          </nav>
        </>}
      </header>

      <main className={`vloer ${lijst && !open ? "vloer--lijst" : ""}`}>
        <Kamer sessieId={sessie?.id ?? null} opgelost={opgelost} pauze={reset || (einde && !!sessie?.eind)} verborgen={lijst && !!sessie && !open} zoom={open} wijs={wijs} kies={kies} />
        {sessie && open && <Console key={open} nr={open} sessie={sessie} wijzig={wijzig} toets={() => toets(open)} sluit={sluit} />}
        {sessie && !open && <Lijst opgelost={opgelost} kies={kies} />}
        {!sessie && <Start hervat={openSessies()} start={() => begin(nieuweSessie(nieuweCode(), Date.now()))} kies={begin} />}
      </main>

      {sessie && <footer className="ticker">
        <p role="status"><b>Centrale</b> <span data-testid="ticker">{TICKER[opgelost]}</span></p>
        <p className="ticker__vijand"><b>Onderschept</b> <span>«{ONDERSCHEPT[opgelost]}»</span></p>
        <p className="ticker__sessie">Sessie {sessie.id}</p>
      </footer>}

      {sessie?.eind && einde && <Afsluiting tijd={klok(verstreken(sessie, 0))} sluit={() => zetEinde(false)} />}
      {sessie && reset && <Dialoog titel="Opnieuw beginnen?" klasse="dialoog--klein" sluit={() => zetReset(false)}>
        <p>Alle herstelde panelen, invoer en speeltijd van sessie {sessie.id} worden gewist. Dit kan niet ongedaan gemaakt worden.</p>
        <div className="rij">
          <button className="knop knop--groot" onClick={() => zetReset(false)}>Verder spelen</button>
          <button className="knop knop--groot knop--gevaar" onClick={() => { verwijder(sessie.id); ref.current = null; zetSessie(null); zetOpen(null); zetReset(false); zetEinde(false); }}>Wis en begin opnieuw</button>
        </div>
      </Dialoog>}
    </div>
  );
}
