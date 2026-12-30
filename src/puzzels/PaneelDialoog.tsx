import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Dialoog } from "../Dialoog";
import { juisteInvoer, ONTWIKKEL } from "../ontwikkel";
import { PANELEN, type PaneelNr } from "../spel/panelen";
import type { Sessie } from "../spel/sessie";
import type { Invoer, Uitslag } from "../spel/validatie";
import { PUZZELS } from "./puzzels";

export function PaneelDialoog({ nr, sessie, wijzig, toets, sluit }: { nr: PaneelNr; sessie: Sessie; wijzig: (s: Sessie) => void; toets: () => Uitslag; sluit: () => void }) {
  const paneel = PANELEN[nr - 1], P = PUZZELS[nr], klaar = sessie.opgelost >= nr;
  const [uitslag, zetUitslag] = useState<(Uitslag & { poging: number }) | null>(null);
  const terug = useRef<HTMLButtonElement>(null), form = useRef<HTMLFormElement>(null);
  const stap2 = nr === 6 && sessie.dienstkaart;

  // Na succes: focus naar de knop terug, na stap 1 van paneel 06 naar het codeveld.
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
    <Dialoog titel={paneel.titel} sluit={sluit} kop={<p className="dialoog__nr"><b>{paneel.code}</b> {paneel.onderwerp}</p>}>
      <div className="dossier">
        <div className="papier dossier__blad">
          <P.Bewijs {...props} />
        </div>
        <form ref={form} className="bediening" onKeyDown={enter} onSubmit={(e) => e.preventDefault()} noValidate>
          {ONTWIKKEL && !klaar && <div className="ontwikkel"><span>Ontwikkelmodus</span><button type="button" className="knop" onClick={() => zet(juisteInvoer(nr, sessie))}>Vul juiste oplossing in</button></div>}
          <fieldset disabled={klaar} className="bediening__velden"><legend className="onzichtbaar">Oplossing</legend><P.Velden {...props} /></fieldset>
          <div className="uitslag" role="status" aria-live="polite" data-soort={klaar ? "goed" : uitslag ? (uitslag.goed ? "goed" : uitslag.leeg ? "leeg" : "fout") : "geen"}>
            {(uitslag || klaar) && <div key={uitslag?.poging ?? 0}>
              {!uitslag?.leeg && <b className="stempel">{klaar || uitslag?.goed ? "Vrijgegeven" : "Afgekeurd"}</b>}
              <p>{uitslag?.melding ?? "Dit paneel is hersteld."}</p>
            </div>}
          </div>
          {klaar ? <button type="button" ref={terug} className="knop knop--groot knop--start" onClick={sluit}>{nr === 6 ? "Naar het eindscherm" : "Terug naar de kamer"}</button>
            : <button type="button" onClick={verstuur} className="knop knop--groot knop--test">{nr === 1 ? "Voer proefmeting uit" : stap2 ? "Geef vrij met code" : "Test de oplossing"}</button>}
        </form>
      </div>
    </Dialoog>
  );
}
