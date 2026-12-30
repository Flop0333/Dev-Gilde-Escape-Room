import type { CSSProperties, ReactNode } from "react";
import kalm from "./assets/kamer-kalm.webp";
import crisis from "./assets/kamer-crisis.webp";
import { Effecten } from "./Effecten";
import { PANELEN, STATUS_TEKST, statusVanPaneel, type PaneelNr, type Status } from "./spel/panelen";
import { METER } from "./puzzels/meter";

/**
 * De render in tools/scene/room.py kijkt recht op de panelen. Daardoor is een plek in de kamer
 * (meters) met deze lineaire projectie om te zetten naar procenten van het beeld.
 */
const B = 10.6, H = 5.05, OOG = 1.75, BOVEN = 3.9;
export const midden = (nr: number) => (nr - 3.5) * 1.62;
export const naarX = (x: number, diepte = 2.2) => 50 + (x * 9.2 / (diepte + 7)) / B * 100;
export const naarY = (z: number, diepte = 2.2) => (BOVEN - (OOG + (z - OOG) * 9.2 / (diepte + 7))) / H * 100;
function vlak(x0: number, x1: number, z0: number, z1: number, diepte = 2.2): CSSProperties {
  const l = naarX(x0, diepte), t = naarY(z1, diepte);
  return { left: `${l}%`, top: `${t}%`, width: `${naarX(x1, diepte) - l}%`, height: `${naarY(z0, diepte) - t}%` };
}

export function StatusIcoon({ status }: { status: Status }) {
  return <svg className="icoon" viewBox="0 0 16 16" aria-hidden="true">{
    status === "opgelost" ? <path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.6" />
    : status === "beschikbaar" ? <path d="M8 1l7 13H1zM8 5.5v4M8 11v1.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
    : <path d="M3 7h10v7H3zM5 7V5a3 3 0 016 0v2" fill="none" stroke="currentColor" strokeWidth="1.8" />}</svg>;
}

function Scherm({ nr, z0, z1, b, klasse = "", children }: { nr: number; z0: number; z1: number; b: number; klasse?: string; children: ReactNode }) {
  return <div className={`scherm ${klasse}`} style={vlak(midden(nr) - b, midden(nr) + b, z0, z1)}>{children}</div>;
}

export function Kamer({ opgelost, actief, kies }: { opgelost: number; actief: boolean; kies: (nr: PaneelNr) => void }) {
  return (
    <div className="kamer" data-opgelost={opgelost}>
      <div className="kamer__beeld">
        <img src={crisis} alt="Controlekamer met zes grijsgroene bedieningspanelen, rook en alarmlicht" draggable={false} />
        <img className="kalm" src={kalm} alt="" draggable={false} style={{ "--grens": `${opgelost === 0 ? -5 : opgelost === 6 ? 105 : naarX(midden(opgelost) + .81)}%` } as CSSProperties} />
        <div aria-hidden="true" className="schermen">
          <Scherm nr={1} z0={1.25} z1={1.41} b={.26} klasse={opgelost >= 1 ? "" : "scherm--rood"}><b>{opgelost >= 1 ? "02" : "05"}</b></Scherm>
          <Scherm nr={2} z0={1.49} z1={2.04} b={.47} klasse="scherm--buis">{opgelost >= 2 ? <span>C-02<br />A-17<br />STATUS OPEN</span> : opgelost === 1 ? <span>C-02<br />1 BERICHT<br />STATUS<i className="cursor" /></span> : <span>C-02<br /><i className="cursor" /></span>}</Scherm>
          <Scherm nr={3} z0={1.29} z1={1.43} b={.17} klasse={opgelost >= 3 ? "" : "scherm--rood"}>{opgelost >= 3 ? "OK" : "UIT"}</Scherm>
          <Scherm nr={4} z0={1.25} z1={1.41} b={.36} klasse={opgelost >= 4 ? "" : "scherm--rood"}>{opgelost >= 4 ? "PATCH VRIJ" : "GATE ROOD"}</Scherm>
          <div className={`wijzer ${opgelost >= 5 ? "" : "wijzer--onrustig"}`} style={{ ...vlak(midden(5) - .42, midden(5) + .42, 1.32, 2.16), "--hoek": `${METER.hoek(46)}deg`, "--terug": `${METER.hoek(42)}deg` } as CSSProperties}><i /></div>
          {opgelost >= 6 && <Scherm nr={6} z0={1.52} z1={2.1} b={.56} klasse="scherm--buis"><span>NOODWEERGAVE<br />ACTIEF</span></Scherm>}
        </div>
        <Effecten opgelost={opgelost} bronnen={BRONNEN} />
        {actief && <div className="hotspots">{PANELEN.map((p) => { const s = statusVanPaneel(p.nr, opgelost), v = vlak(midden(p.nr) - .79, midden(p.nr) + .79, .06, 2.3); return (
          <button key={p.nr} className="hotspot" data-status={s} style={v} aria-disabled={s === "geblokkeerd"} onClick={() => s !== "geblokkeerd" && kies(p.nr)}
            aria-label={`Paneel ${p.code}, ${p.onderwerp}: ${p.titel}. ${STATUS_TEKST[s]}`}>
            <span className="bordje"><span className="bordje__nr">{p.code}</span><span className="bordje__naam">{p.onderwerp}</span><span className="bordje__status"><StatusIcoon status={s} /><span>{STATUS_TEKST[s]}</span></span></span>
          </button>); })}</div>}
      </div>
    </div>
  );
}

/** Brandhaarden boven op de panelen: elke reparatie dooft er één. Zelfde plekken als het vuurlicht in de render. */
const BRONNEN = ([[-4.3, .6], [-2.25, 1], [-.95, .5], [.95, .8], [2.3, .55], [4.2, .95]] as const).map(([x, k]) => ({ x: naarX(x) / 100, y: naarY(2.3) / 100, kracht: k }));

export function Lijst({ opgelost, kies }: { opgelost: number; kies: (nr: PaneelNr) => void }) {
  return (
    <ol className="lijst" aria-label="Panelen">
      {PANELEN.map((p) => { const s = statusVanPaneel(p.nr, opgelost); return (
        <li key={p.nr}><button data-status={s} aria-disabled={s === "geblokkeerd"} onClick={() => s !== "geblokkeerd" && kies(p.nr)}>
          <span className="lijst__nr">{p.code}</span>
          <span className="lijst__tekst"><b>{p.onderwerp}</b><span>{p.titel}</span></span>
          <span className="lijst__status"><StatusIcoon status={s} />{STATUS_TEKST[s]}</span>
        </button></li>); })}
    </ol>
  );
}
