import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Zaal, type Kant } from "./kamer3d/zaal";
import { ONTWIKKEL } from "./ontwikkel";
import { PANELEN, STATUS_TEKST, statusVanPaneel, type PaneelNr, type Status } from "./spel/panelen";

export function StatusIcoon({ status }: { status: Status }) {
  return <svg className="icoon" viewBox="0 0 16 16" aria-hidden="true">{
    status === "opgelost" ? <path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.6" />
    : status === "beschikbaar" ? <path d="M8 1l7 13H1zM8 5.5v4M8 11v1.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
    : <path d="M3 7h10v7H3zM5 7V5a3 3 0 016 0v2" fill="none" stroke="currentColor" strokeWidth="1.8" />}</svg>;
}

const PLEK = "ck77.plek";
interface Props { sessieId: string | null; opgelost: number; houders: Record<PaneelNr, HTMLElement>; hosts: Record<PaneelNr, HTMLElement>; opFout: () => void; pauze: boolean; verborgen: boolean; zoom: PaneelNr | null; wijs: { nr: PaneelNr } | null; feest: PaneelNr | null; bezet: boolean; intro: boolean; opRust: () => void; kies: (nr: PaneelNr) => void }

export function Kamer({ sessieId, opgelost, houders, hosts, opFout, pauze, verborgen, zoom, wijs, feest, bezet, intro, opRust, kies }: Props) {
  const rustRef = useRef(opRust); rustRef.current = opRust;
  const doek = useRef<HTMLCanvasElement>(null), laag = useRef<HTMLDivElement>(null), zaal = useRef<Zaal | null>(null), kiesRef = useRef(kies); kiesRef.current = kies;
  const [staat, zetStaat] = useState<"laden" | "klaar" | "fout">("laden"), [doel, zetDoel] = useState<PaneelNr | null>(null), [kant, zetKant] = useState<Kant>(null), [gelopen, zetGelopen] = useState(false);
  const actief = !!sessieId;

  useEffect(() => {
    let z: Zaal; const mis = () => { zetStaat("fout"); opFout(); };
    try { z = new Zaal(doek.current!, laag.current!, houders, hosts, { opDoel: zetDoel, opKies: (nr) => kiesRef.current(nr), opKant: zetKant, opLoop: () => zetGelopen(true), opRust: () => rustRef.current() }); } catch { mis(); return; }
    zaal.current = z; if (ONTWIKKEL) (window as { __zaal?: Zaal }).__zaal = z;
    z.laad().then(() => zetStaat("klaar"), (e) => { console.warn(e); mis(); });
    return () => { zaal.current = null; z.stop(); };
  }, [houders, hosts]);
  // Plek onthouden, zodat een refresh je niet terugzet.
  useEffect(() => {
    const z = zaal.current; if (!z) return;
    if (!sessieId) { z.naarStart(); zetGelopen(false); return; }
    try { const p = JSON.parse(sessionStorage.getItem(PLEK) ?? "null"); if (p?.id === sessieId) Object.assign(z.plek, p.plek); else z.naarStart(); } catch { z.naarStart(); }
    const t = setInterval(() => { try { sessionStorage.setItem(PLEK, JSON.stringify({ id: sessieId, plek: z.plek })); } catch { /* geen opslag */ } }, 700); return () => clearInterval(t);
  }, [sessieId]);
  useEffect(() => { const z = zaal.current; if (!z) return; z.opgelost = opgelost; z.actief = actief; z.pauze = pauze || verborgen; z.zoom = zoom; z.bezet = bezet; z.ververs(); }, [opgelost, actief, pauze, verborgen, zoom, staat, bezet]);
  useEffect(() => { if (intro) zaal.current?.intro(); else zaal.current?.stopIntro(); }, [intro]);
  useEffect(() => { if (feest) zaal.current?.feest(feest); }, [feest]);
  useEffect(() => { if (wijs) zaal.current?.draaiNaar(wijs.nr); }, [wijs]);

  const status = doel && statusVanPaneel(doel, opgelost), p = doel && PANELEN[doel - 1], nu = opgelost < 6 ? PANELEN[opgelost] : null;
  return (
    <div className="kamer" hidden={verborgen}>
      <canvas ref={doek} className="kamer__doek" role="img" aria-label="Ronde controlekamer met zes panelen om je heen. Draai met de pijltjestoetsen en open een paneel met E." />
      <div ref={laag} className="kamer__panelen" />
      {staat === "laden" && <p className="kamer__melding" role="status">De controlekamer wordt opgestart…</p>}
      {staat === "fout" && actief && !zoom && <p className="kamer__melding" role="alert">De 3D-kamer kan hier niet worden getoond. </p>}
      {staat === "klaar" && actief && !zoom && !intro && <>
        {kant && nu && <button className={`wijzer wijzer--${kant}`} onClick={() => zaal.current?.draaiNaar(nu.nr)} aria-label={`Draai naar ${kant}, naar paneel ${nu.code}`}><Pijl /><span>Paneel {nu.code}</span></button>}
        <div className="aanwijzer" role="status">
          {p && status !== "geblokkeerd" ? <button className={`knop knop--groot ${status === "opgelost" ? "" : "knop--open"}`} onClick={() => kies(p.nr)}><kbd>E</kbd>{status === "opgelost" ? "Bekijk" : "Open"} paneel {p.code}, {p.onderwerp}</button>
            : p ? <span className="aanwijzer__tekst"><StatusIcoon status="geblokkeerd" />Paneel {p.code} is nog geblokkeerd{nu && `. Ga naar paneel ${nu.code}`}</span> : null}
          {!gelopen && <span className="aanwijzer__tekst besturing"><span className="besturing__muis">Sleep om rond te kijken, klik op een paneel om in te zoomen. Lopen: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> of pijltjes.</span><span className="besturing__touch">Sleep om rond te kijken. Tik op een paneel.</span></span>}
        </div>
        <Stick zet={(x, y) => { const z = zaal.current; if (z) { z.stick.x = x; z.stick.y = y; } if (x || y) zetGelopen(true); }} />
      </>}
    </div>
  );
}

const Pijl = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 3 2 12l9 9v-6h11V9H11z" fill="currentColor" /></svg>;

function Stick({ zet }: { zet: (x: number, y: number) => void }) {
  const [p, zetP] = useState<{ x: number; y: number } | null>(null);
  const beweeg = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } zetP({ x, y }); zet(x, y); };
  const los = () => { zetP(null); zet(0, 0); };
  return <div className="stick" aria-hidden="true" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); beweeg(e); }} onPointerMove={(e) => p && beweeg(e)} onPointerUp={los} onPointerCancel={los}><i style={{ transform: `translate(${(p?.x ?? 0) * 34}px, ${(p?.y ?? 0) * 34}px)` }} /></div>;
}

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
