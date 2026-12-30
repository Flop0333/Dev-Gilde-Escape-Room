import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { HINT_NA, hintsVoor, wachttijd } from "../spel/hints";
import { juisteInvoer, ONTWIKKEL } from "../ontwikkel";
import { PANELEN, type PaneelNr } from "../spel/panelen";
import { klok, type Sessie } from "../spel/sessie";
import type { Invoer, Uitslag } from "../spel/validatie";
import { PUZZELS } from "./puzzels";

interface Props { nr: PaneelNr; sessie: Sessie; wijzig: (s: Sessie) => void; toets: () => Uitslag; sluit: (volgende?: boolean) => void }

/** De bediening van een ingezoomde console. Geen pop-up: dit is het werkvlak van het paneel waar de camera naartoe beweegt. */
export function Console({ nr, sessie, wijzig, toets, sluit }: Props) {
  const paneel = PANELEN[nr - 1], P = PUZZELS[nr], klaar = sessie.opgelost >= nr, stap2 = nr === 6 && sessie.dienstkaart, id = useId();
  const [uitslag, zetUitslag] = useState<(Uitslag & { poging: number }) | null>(null);
  const kop = useRef<HTMLHeadingElement>(null), terug = useRef<HTMLButtonElement>(null), form = useRef<HTMLFormElement>(null), sluitRef = useRef(sluit); sluitRef.current = sluit;

  useEffect(() => {
    kop.current?.focus({ preventScroll: true });
    const f = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) sluitRef.current(); };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  }, []);
  // Na succes: focus naar de knop verder, na stap 1 van paneel 06 naar het codeveld.
  const net = useRef({ klaar, stap2 });
  useEffect(() => {
    if (klaar && !net.current.klaar) terug.current?.focus();
    else if (stap2 && !net.current.stap2) form.current?.querySelector<HTMLInputElement>("#code")?.focus();
    net.current = { klaar, stap2 };
  }, [klaar, stap2]);

  const zet = (deel: Partial<Invoer[PaneelNr]>) => { wijzig({ ...sessie, invoer: { ...sessie.invoer, [nr]: { ...sessie.invoer[nr], ...deel } } }); if (uitslag && !uitslag.goed) zetUitslag(null); };
  const verstuur = () => { if (klaar) return; const u = toets(); zetUitslag({ ...u, poging: (uitslag?.poging ?? 0) + 1 }); };
  // Geen echte formulierverzending: een afgeschermd venster (zoals een artifact) blokkeert die.
  const enter = (e: KeyboardEvent) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) { e.preventDefault(); verstuur(); } };

  const props = { invoer: sessie.invoer[nr] as never, zet: zet as never, klaar, sessie, uitslag };
  return (
    <section className="console" data-nr={nr} aria-labelledby={id}>
      <header className="console__kop">
        <p className="console__nr">{paneel.code}</p>
        <h2 id={id} ref={kop} tabIndex={-1}><small>{paneel.onderwerp}</small>{paneel.titel}</h2>
        {ONTWIKKEL && !klaar && <button className="knop ontwikkel" onClick={() => zet(juisteInvoer(nr, sessie))}>Vul juiste oplossing in</button>}
        {!klaar && <Hint nr={nr} sessie={sessie} wijzig={wijzig} />}
        <button className="knop" onClick={() => sluit()}>Stap terug <kbd>Esc</kbd></button>
      </header>
      <div className="console__vlak">
        <div className="papier console__blad"><P.Bewijs {...props} /></div>
        <form ref={form} className="bediening" onKeyDown={enter} onSubmit={(e) => e.preventDefault()} noValidate>
          <fieldset disabled={klaar} className="bediening__velden"><legend className="onzichtbaar">Oplossing</legend><P.Velden {...props} /></fieldset>
          <div className="uitslag" role="status" aria-live="polite" data-soort={klaar ? "goed" : uitslag ? (uitslag.goed ? "goed" : uitslag.leeg ? "leeg" : "fout") : "geen"}>
            {(uitslag || klaar) && <div key={uitslag?.poging ?? 0}>
              {!uitslag?.leeg && <b className="stempel">{klaar || uitslag?.goed ? "Vrijgegeven" : "Afgekeurd"}</b>}
              <p>{uitslag?.melding ?? "Dit paneel is hersteld."}</p>
            </div>}
          </div>
          {klaar ? <button type="button" ref={terug} className="knop knop--groot knop--start" onClick={() => sluit(true)}>{nr === 6 ? "Naar het eindscherm" : sessie.opgelost === nr ? `Door naar paneel ${PANELEN[nr].code}` : "Terug naar de kamer"}</button>
            : <button type="button" onClick={verstuur} className="knop knop--groot knop--test">{nr === 1 ? "Voer proefmeting uit" : stap2 ? "Geef vrij met code" : "Test de oplossing"}</button>}
        </form>
      </div>
    </section>
  );
}

function Hint({ nr, sessie, wijzig }: { nr: PaneelNr; sessie: Sessie; wijzig: (s: Sessie) => void }) {
  const [nu, zetNu] = useState(Date.now), [open, zetOpen] = useState(false), id = useId();
  const rest = wachttijd(nr, sessie, nu), hints = hintsVoor(nr, sessie), getoond = Math.min(hints.length, sessie.hints[nr] ?? 0), wacht = rest > 0;
  useEffect(() => { if (!wacht) return; const t = setInterval(() => zetNu(Date.now()), 500); return () => clearInterval(t); }, [wacht]);
  const volgende = () => wijzig({ ...sessie, hints: { ...sessie.hints, [nr]: getoond + 1 } });
  return <div className="hint">
    <button className="knop knop--hint" aria-disabled={wacht} aria-expanded={open} aria-controls={id} onClick={() => { if (wacht) return; if (!getoond) volgende(); zetOpen(!open); }}>{wacht ? <>Hint over <span className="hint__tijd">{klok(rest + 999)}</span></> : "Hint"}</button>
    {ONTWIKKEL && wacht && <button className="knop ontwikkel" onClick={() => { wijzig({ ...sessie, geopend: { ...sessie.geopend, [nr]: Date.now() - HINT_NA } }); zetNu(Date.now()); }}>Wachttijd overslaan</button>}
    <div id={id} className="hint__kaart" hidden={!open || !getoond} role="status">
      {hints.slice(0, getoond).map((h) => <p key={h}>{h}</p>)}
      {getoond < hints.length && <button className="knop" onClick={volgende}>Nog een hint</button>}
    </div>
  </div>;
}
