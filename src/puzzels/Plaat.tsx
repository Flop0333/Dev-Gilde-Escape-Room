import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Afsluiting } from "../Afsluiting";
import { hintsVoor, wachttijd } from "../spel/hints";
import { PANELEN, STATUS_TEKST, statusVanPaneel, type PaneelNr } from "../spel/panelen";
import { klok, type Sessie } from "../spel/sessie";
import type { Invoer, Uitslag } from "../spel/validatie";
import { FEEST } from "../kamer3d/sfeer";
import { ploegVan } from "../spel/ploegen";
import { PUZZELS } from "./puzzels";

interface Props { nr: PaneelNr; host: HTMLElement; open: boolean; sessie: Sessie; wijzig: (s: Sessie) => void; toets: (nr: PaneelNr) => Uitslag; vier: (nr: PaneelNr) => void; sluit: (volgende?: boolean) => void }

/**
 * Succesanimatie. Fase 1: Rode Ruis wordt naar de testschakelaar gezogen. Fase 2: de console komt tot leven.
 * Fase 3: het stempel slaat erop. Op paneel 06 kijkt de camera in fase 2 de hele kamer rond. Tijden lopen gelijk met FEEST in kamer3d/sfeer.ts.
 */
const RUST = matchMedia("(prefers-reduced-motion: reduce)");
let zaad = 1977; const w = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;
const RUIS = Array.from({ length: 46 }, () => ({ t: "ЖДЯФЩЮБГЛПЦЧШЫЭИ"[Math.floor(w() * 16)], s: { "--x": (4 + w() * 92).toFixed(1), "--y": (6 + w() * 88).toFixed(1), "--r": `${(w() * 60 - 30).toFixed(0)}deg`, "--d": `${(w() * .28).toFixed(2)}s`, fontSize: `${(34 + w() * 62).toFixed(0)}px` } as CSSProperties }));

/**
 * Het bedieningsvlak van één console. Alles van de puzzel staat hierop: opdracht, meetgegevens, knoppen, uitslag en hints.
 * `host` zit vast op de console in de 3D-kamer, dus het vlak is ook van een afstand te zien; op kleine schermen vult het het beeld.
 */
export function Plaat({ nr, host, open, sessie, wijzig, toets, vier, sluit }: Props) {
  const [fase, zetFase] = useState<0 | 1 | 2 | 3>(0), feest = fase > 0;
  const paneel = PANELEN[nr - 1], P = PUZZELS[nr], status = statusVanPaneel(nr, sessie.opgelost), klaar = status === "opgelost", stap2 = nr === 6 && sessie.dienstkaart, einde = nr === 6 && !!sessie.eind && !feest, id = useId();
  const [trek, zetTrek] = useState(false), klok1 = useRef(0);
  const [uitslag, zetUitslag] = useState<(Uitslag & { poging: number }) | null>(null), [hint, zetHint] = useState<number | null>(null);
  const kop = useRef<HTMLHeadingElement>(null), form = useRef<HTMLFormElement>(null);
  const invoer = sessie.invoer[nr], hints = hintsVoor(nr, sessie);

  useEffect(() => { host.toggleAttribute("inert", !open); host.dataset.open = String(open); if (open) kop.current?.focus({ preventScroll: true }); }, [open, host]);
  useEffect(() => { zetUitslag((u) => (u?.goed ? u : null)); }, [invoer]);
  useEffect(() => zetHint(null), [stap2]);
  // Na succes: focus naar de knop verder, na stap 1 van paneel 06 naar het codeveld.
  const net = useRef({ klaar, stap2 });
  useEffect(() => {
    if (open) { if (stap2 && !net.current.stap2) form.current?.querySelector<HTMLInputElement>("#code")?.focus({ preventScroll: true }); }
    net.current = { klaar, stap2 };
  }, [klaar, stap2, open, einde]);

  // Na een goede oplossing: succesanimatie, dan zelf uitzoomen en doordraaien. Op paneel 06 verschijnt daarna het eindscherm.
  const sluitRef = useRef(sluit); sluitRef.current = sluit;
  useEffect(() => {
    if (!feest) return; const lang = nr === 6 && !host.dataset.vlak ? FEEST.rondje : 0, slot = () => { zetFase(0); zetUitslag(null); sluitRef.current(true); };
    const t = (RUST.matches ? [[() => zetFase(3), 0], [slot, 1.8]] as const : [[() => zetFase(2), FEEST.leeft], [() => zetFase(3), FEEST.stempel + lang], [slot, FEEST.eind + lang]] as const).map(([f, s]) => setTimeout(f, s * 1000));
    return () => t.forEach(clearTimeout);
  }, [feest, nr, host]);
  // Op een klein scherm staat het stempel bovenaan het paneel.
  useEffect(() => { if (fase === 3) host.closest(".stage")?.scrollTo({ top: 0, behavior: RUST.matches ? "auto" : "smooth" }); }, [fase, host]);
  // Aftellen na een foute poging.
  const [, tik] = useState(0), afkoelen = klaar ? 0 : Math.max(0, sessie.wachtTot - Date.now()), koud = afkoelen > 0;
  useEffect(() => { if (!koud || !open) return; const t = setInterval(() => tik((n) => n + 1), 250); return () => clearInterval(t); }, [koud, open]);

  const zet = (deel: Partial<Invoer[PaneelNr]>) => wijzig({ ...sessie, invoer: { ...sessie.invoer, [nr]: { ...invoer, ...deel } } });
  // De uitslag komt op het moment dat de messchakelaar dichtslaat; daarna veert hij terug als het niet goed is.
  const actueel = useRef({ toets, uitslag, open, stap2 }); actueel.current = { toets, uitslag, open, stap2 };
  useEffect(() => () => clearTimeout(klok1.current), []);
  const verstuur = () => {
    if (klaar || trek || afkoelen > 0) return; zetTrek(true);
    klok1.current = window.setTimeout(() => { const { toets: f, uitslag: oud, open: kijkt, stap2: tweede } = actueel.current; if (!kijkt) { zetTrek(false); return; } const u = f(nr); zetHint(null); zetUitslag({ ...u, poging: (oud?.poging ?? 0) + 1 }); if (u.goed && (nr !== 6 || tweede)) { zetFase(1); vier(nr); } klok1.current = window.setTimeout(() => zetTrek(false), 450); }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 320);
  };
  // Geen echte formulierverzending: een afgeschermd venster (zoals een artifact) blokkeert die.
  const enter = (e: KeyboardEvent) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) { e.preventDefault(); verstuur(); } };
  const toonHint = () => { const n = hint === null ? 0 : (hint + 1) % hints.length; zetHint(n); if ((sessie.hints[nr] ?? 0) <= n) wijzig({ ...sessie, hints: { ...sessie.hints, [nr]: n + 1 } }); };

  const toont = klaar && fase !== 1, moment = sessie.hersteld?.[nr], stempel = klaar && (fase === 0 || fase === 3);
  const props = { invoer: invoer as never, zet: zet as never, klaar: toont, sessie, uitslag: fase === 1 ? null : uitslag, leeft: fase === 2 };
  const soort = hint !== null ? "hint" : fase === 1 ? "geen" : klaar || uitslag?.goed ? "goed" : uitslag ? (uitslag.leeg ? "leeg" : "fout") : "geen";
  const vlak = <section className="plaat" data-nr={nr} data-status={status} data-fase={fase || undefined} aria-labelledby={id}>
    <header className="plaat__kop">
      <span className="plaat__nr">{paneel.code}</span>
      <h2 id={id} ref={kop} tabIndex={-1}><small>{paneel.onderwerp}</small> {einde ? "Controlekamer stabiel" : status === "geblokkeerd" ? "Geen spanning" : paneel.titel}</h2>
      <span className="plaat__status"><i data-k="lamp" data-aan={toont} />{einde ? "Noodweergave actief" : toont ? "Hersteld" : klaar ? "Storing" : status === "beschikbaar" ? "Storing" : STATUS_TEKST[status]}</span>
      {stempel && <p className="merkteken" data-vers={fase === 3}><b>Vrijgegeven</b><span>{[ploegVan(sessie.ploeg)?.naam, moment && new Date(moment).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })].filter(Boolean).join(", ") || paneel.onderwerp}</span></p>}
      {fase === 3 && <span className="stempelblok" aria-hidden="true" />}
    </header>
    {status === "geblokkeerd" ? null
      : einde ? <Afsluiting tijd={klok(sessie.eind! - sessie.start)} ploeg={ploegVan(sessie.ploeg)?.naam} sluit={() => sluit()} />
      : <form ref={form} className="plaat__werk" onKeyDown={enter} onSubmit={(e) => e.preventDefault()} noValidate>
        <div className="plaat__meting"><P.Bewijs {...props} /></div>
        <fieldset disabled={klaar} className="plaat__velden"><legend className="onzichtbaar">Bediening</legend><P.Velden {...props} /></fieldset>
        <div className="plaat__voet">
          <div className="melding" data-k="kader" role="status" data-soort={soort} data-testid="melding">
            {hint !== null ? <p key={`h${hint}`}><b>Hint {hint + 1}</b>{hints[hint]}</p>
              : soort === "geen" ? null
              : <p key={uitslag?.poging ?? 0}>{!uitslag?.leeg && <b>{soort === "goed" ? "Vrijgegeven" : "Afgekeurd"}</b>}{uitslag?.melding ?? "Dit paneel is hersteld."}</p>}
          </div>
          {!klaar ? <Hintknop nr={nr} sessie={sessie} actief={hint !== null} open={open} druk={toonHint} />
          : !feest && <button type="button" data-k="druk" data-kap="verder" className="hendel hendel--verder" onClick={() => sluit()}>Terug naar de kamer</button>}
        </div>
        <button type="button" onClick={verstuur} disabled={klaar} aria-disabled={koud} className="hefboom"><i data-k="hefboom" data-aan={trek || klaar} /><span>{koud ? <>Opnieuw over <b>{Math.ceil(afkoelen / 1000)} s</b></> : nr === 1 ? "Voer proefmeting uit" : stap2 ? "Geef vrij met code" : "Test de oplossing"}</span></button>
      </form>}
    {(fase === 1 || fase === 2) && <div className="feest" data-fase={fase} aria-hidden="true">{fase === 1 && RUIS.map((r, i) => <span key={i} style={r.s}>{r.t}</span>)}<i /></div>}
  </section>;
  return createPortal(vlak, host);
}

function Hintknop({ nr, sessie, actief, open, druk }: { nr: PaneelNr; sessie: Sessie; actief: boolean; open: boolean; druk: () => void }) {
  const [, tik] = useState(0), rest = wachttijd(nr, sessie, Date.now()), wacht = rest > 0;
  useEffect(() => { if (!wacht || !open) return; const t = setInterval(() => tik((n) => n + 1), 500); return () => clearInterval(t); }, [wacht, open]);
  return <button type="button" className="hintknop" data-k="druk" data-kap="hint" data-aan={actief} data-actief={actief} aria-disabled={wacht} onClick={() => !wacht && druk()}>{wacht ? <>Hint over <span>{klok(rest + 999)}</span></> : actief && !(nr === 6 && sessie.dienstkaart) ? "Andere hint" : "Hint"}</button>;
}
