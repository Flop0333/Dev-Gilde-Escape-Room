import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Dienstknop } from "./Dienstknop";
import { ONTWIKKEL } from "./ontwikkel";
import { PLOEGEN, type Ploeg } from "./spel/ploegen";
import type { Sessie } from "./spel/sessie";
import { telex } from "./telex";

interface Props { hervat: Sessie[]; begin: (ploeg: Ploeg, dev: boolean, zonderIntro?: boolean) => void; kies: (s: Sessie) => void }
const rustig = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const tijd = (d: Date) => d.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });

/** De opstart: prik in met de kaart van je ploeg en lees het bericht dat de telex voor jullie uitspuugt. */
export function Start({ hervat, begin, kies }: Props) {
  const [ploeg, zetPloeg] = useState<Ploeg | null>(null), [stap, zetStap] = useState<"kiezen" | "prikken" | "telex">("kiezen"), timers = useRef<number[]>([]), [dev, zetDev] = useState(false);
  const straks = (f: () => void, ms: number) => timers.current.push(window.setTimeout(f, rustig() ? 0 : ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const [boven, zetBoven] = useState<string | null>(null), [lekt, zetLekt] = useState<string[]>([]), dooft = useRef<Record<string, number>>({});
  // de tekens doven eerst uit voordat ze verdwijnen
  const over = (id: string) => { clearTimeout(dooft.current[id]); zetBoven(id); zetLekt((l) => (l.includes(id) ? l : [...l, id])); };
  const eraf = (id: string) => { zetBoven((b) => (b === id ? null : b)); clearTimeout(dooft.current[id]); dooft.current[id] = window.setTimeout(() => zetLekt((l) => l.filter((x) => x !== id)), 1300); };
  const lopend = (p: Ploeg) => hervat.find((s) => !s.dev && s.ploeg === p.id);
  const prik = (p: Ploeg, alsDev = false) => { zetDev(alsDev); zetPloeg(p); zetStap("prikken"); if (alsDev || !lopend(p)) straks(() => zetStap("telex"), 2700); };
  if (stap === "telex" && ploeg) return <Telex ploeg={ploeg} start={() => begin(ploeg, dev)} sla={ONTWIKKEL && dev ? () => begin(ploeg, dev, true) : undefined} />;
  const vorige = ploeg && !dev && lopend(ploeg);
  return <section className="prik" data-stap={stap} aria-labelledby="start-kop">
    <header className="prik__kop"><h1 id="start-kop">Controlekamer 1977</h1><p>Nachtdienst. Pak de kaart van jullie ploeg en klok in.</p></header>
    <div className="rek" role="group" aria-label="Ploegen" inert={stap !== "kiezen"}>
      {PLOEGEN.map((p, i) => { const s = lopend(p); return <div className="vak" key={p.id} data-boven={boven === p.id} style={{ "--k": p.kleur, "--i": i, ...sleet(i) } as CSSProperties}>
        {lekt.includes(p.id) && <Lek zaad={i + 1} />}
        <button className="kaart" data-weg={ploeg?.id === p.id} onPointerEnter={(e) => e.pointerType === "mouse" && over(p.id)} onPointerLeave={() => eraf(p.id)} onFocus={(e) => e.currentTarget.matches(":focus-visible") && over(p.id)} onBlur={() => eraf(p.id)} onClick={() => prik(p)}><Kaart p={p} nr={i + 1} />{s && <em className="kaart__stempel">Bezig, {s.opgelost} van 6</em>}</button><i className="vak__lip" aria-hidden="true">{String(i + 1).padStart(2, "0")}</i></div>; })}
    </div>
    <div className="klokkast">
      {["lb", "rb", "lo", "ro"].map((h) => <i key={h} className={`bout bout--${h}`} aria-hidden="true" />)}
      <Klokplaat />
      <p className="klokkast__merk" aria-hidden="true">Проходная № 1</p>
      <div className="gleuf" aria-hidden="true"><i data-aan={stap === "prikken"} />
        {ploeg && <div className="gleuf__raam"><div className="kaart kaart--prik" style={{ "--k": ploeg.kleur, ...sleet(PLOEGEN.indexOf(ploeg)) } as CSSProperties}><Kaart p={ploeg} nr={PLOEGEN.indexOf(ploeg) + 1} /><strong className="stempel">Ingeklokt {tijd(new Date())}</strong></div></div>}
      </div>
      <div className="klokkast__onder">
        {vorige ? <div className="klokkast__keuze"><button className="druk druk--groen" autoFocus onClick={() => kies(vorige)}>Hervat dienst, {vorige.opgelost} van 6</button><button className="druk" onClick={() => zetStap("telex")}>Nieuwe dienst</button><button className="druk druk--klein" onClick={() => { zetStap("kiezen"); zetPloeg(null); }}>Andere kaart</button></div>
          : <p className="klokkast__regel" role="status">{ploeg ? `${ploeg.naam} klokt in` : "Steek kaart in"}</p>}
        {ONTWIKKEL && !vorige && <button className="sleutel" disabled={stap !== "kiezen"} data-om={dev} onClick={() => { zetDev(true); straks(() => prik(PLOEGEN[0], true), 550); }}>
          <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="35" className="sleutel__rand" /><circle cx="40" cy="40" r="25" className="sleutel__slot" /><g className="sleutel__baard"><rect x="35" y="6" width="10" height="44" rx="3" /><circle cx="40" cy="14" r="12" /><circle cx="40" cy="11" r="4" className="sleutel__oog" /></g></svg><span><b>Dev mode</b>Onderhoudssleutel</span></button>}
      </div>
    </div>
  </section>;
}

/** Plek van een kaart in de atlas met versleten kaarten. */
const sleet = (i: number) => ({ "--sx": `${i % 5 * 25}%`, "--sy": `${Math.floor(i / 5) * 100}%` });

const FLARDEN = ["ЖДЯ 01", "0x3F", "ДОСТУП", "7Ф//", "null", "ЩЮ{}", "01101", "ШУМ", "Ы;", "ШИФР", "<Я/>", "ЭЙ"];
/** Rode Ruis lekt langzaam achter de kaart vandaan: een paar flarden tekst die wegdrijven en onderweg verspringen. */
function Lek({ zaad }: { zaad: number }) {
  const [n, zet] = useState(0); useEffect(() => { const t = setInterval(() => zet((x) => x + 1), 420); return () => clearInterval(t); }, []);
  return <div className="lek" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => {
    const r = (k: number) => (Math.sin(zaad * 91.7 + i * 47.3 + k * 13.1) * 43758.5 % 1 + 1) % 1, t = FLARDEN[(zaad * 5 + i * 7) % FLARDEN.length], kant = i % 3, rij = Math.floor(i / 3) - 1, d = kant === 0 ? [rij * 44 + r(1) * 16 - 8, -(130 + r(2) * 40)] : [(kant === 1 ? -1 : 1) * (112 + r(1) * 40), rij * 58 + r(2) * 24 - 12];
    return <span key={i} style={{ "--dx": `${d[0].toFixed(0)}px`, "--dy": `${d[1].toFixed(0)}px`, "--w": `${(i * .7).toFixed(2)}s`, fontSize: `${13 + Math.floor(r(3) * 9)}px` } as CSSProperties}>{[...t].map((c, k) => ((n + k * 3 + i) % 11 === 0 && c !== " " ? CYR[(n + k + i * 3) % CYR.length] : c)).join("")}</span>;
  })}</div>;
}

function Kaart({ p, nr }: { p: Ploeg; nr: number }) {
  return <><span className="kaart__strook"><span>Ploeg {String(nr).padStart(2, "0")}</span><span aria-hidden="true">Nacht</span></span><svg className="kaart__teken" viewBox="0 0 48 48" aria-hidden="true"><path d={p.teken} /></svg><b>{p.naam}</b><span className="kaart__spreuk">{p.spreuk}</span><span className="kaart__datum" aria-hidden="true"><i>{`${String((nr * 7) % 28 + 1).padStart(2, "0")} ${["nov", "dec", "okt"][nr % 3]}`}</i><i>{`21:${(nr * 13) % 20 + 40}`}</i></span></>;
}

function Klokplaat() {
  const [nu, zet] = useState(() => new Date()); useEffect(() => { const t = setInterval(() => zet(new Date()), 1000); return () => clearInterval(t); }, []);
  const s = nu.getSeconds(), m = nu.getMinutes() + s / 60, u = nu.getHours() % 12 + m / 60;
  return <svg className="klokplaat" viewBox="0 0 200 200" role="img" aria-label={`Het is ${tijd(nu)}`}>
    <defs><radialGradient id="vuil" cx=".42" cy=".4"><stop offset=".45" stopColor="#8a5a1c" stopOpacity=".05" /><stop offset=".8" stopColor="#7a4614" stopOpacity=".34" /><stop offset="1" stopColor="#2f1806" stopOpacity=".85" /></radialGradient></defs><circle cx="100" cy="100" r="97" className="klokplaat__rand" /><circle cx="100" cy="100" r="86" className="klokplaat__vlak" />
    {Array.from({ length: 60 }, (_, i) => <line key={i} x1="100" x2="100" y1="18" y2={i % 5 ? 23 : 31} transform={`rotate(${i * 6} 100 100)`} strokeWidth={i % 5 ? 1.5 : 4} />)}
    {[12, 3, 6, 9].map((n, i) => <text key={n} x={100 + [0, 54, 0, -54][i]} y={100 + [-46, 9, 64, 9][i]}>{n}</text>)}
    <path d="M100 106V54" strokeWidth="8" transform={`rotate(${u * 30} 100 100)`} /><path d="M100 110V32" strokeWidth="5" transform={`rotate(${m * 6} 100 100)`} /><path d="M100 118V28" className="klokplaat__sec" transform={`rotate(${s * 6} 100 100)`} /><circle cx="100" cy="100" r="6" className="klokplaat__as" /><circle cx="100" cy="100" r="86" className="klokplaat__vuil" /><path className="klokplaat__barst" d="M171 51L148 78L152 92L121 113M148 78L128 74M152 92L176 104M121 113L118 128" />
  </svg>;
}

const Toetsen = ({ n, van }: { n: number; van: number }) => <div className="telex__toetsen" aria-hidden="true">{Array.from({ length: 15 }, (_, i) => <i key={i} data-neer={n >= 0 && Math.floor(n * .8) * 7 % 30 === i + van} />)}</div>;

const CYR = "АБВГДЖЗИКЛПФЦЧШЩЫЭЮЯ";
/** De telex typt het bericht. Halverwege breekt Rode Ruis in: rode letters rollen van cyrillisch naar leesbaar. */
function Telex({ ploeg, start, sla }: { ploeg: Ploeg; start: () => void; sla?: () => void }) {
  const regels = useMemo(() => telex(ploeg.naam), [ploeg]), totaal = useMemo(() => regels.reduce((s, r) => s + r.t.length + (r.pauze ?? 6), 0), [regels]);
  const [n, zetN] = useState(() => (rustig() ? 1e6 : 0)), rol = useRef<HTMLDivElement>(null), klaar = n >= totaal + 14, kop = useRef<HTMLHeadingElement>(null), knop = useRef<HTMLButtonElement>(null), [weg, zetWeg] = useState(false);
  useEffect(() => { if (klaar) return; let vorig = performance.now(); const t = setInterval(() => { const nu = performance.now(), d = nu - vorig; vorig = nu; zetN((x) => x + d * .042); }, 33); return () => clearInterval(t); }, [klaar]);
  useEffect(() => { const r = rol.current; if (r) r.scrollTop = r.scrollHeight; }, [n]);
  useEffect(() => { (klaar ? knop : kop).current?.focus({ preventScroll: true }); }, [klaar]);
  // De knop gaat diep in de kast, het beeld wordt zwart en dan begint de binnenkomst.
  const startRef = useRef(start); startRef.current = start; useEffect(() => { if (!weg) return; const t = setTimeout(() => startRef.current(), rustig() ? 0 : 620); return () => clearTimeout(t); }, [weg]);
  let over = Math.floor(n), inbraak = false;
  const zicht = regels.map((r, i) => {
    const op = over; over -= r.t.length + (r.pauze ?? 6); if (op <= 0) return null; const bezig = op < r.t.length + (r.pauze ?? 6); if (r.rood && bezig) inbraak = true;
    // rode letters staan er eerst in het cyrillisch en vallen enkele tellen later op hun plek
    const tekst = !r.rood ? r.t.slice(0, op) : [...r.t].slice(0, op).map((c, k) => (op - k > 13 || c === " " ? c : CYR[(k * 7 + Math.floor(n / 2) + i) % CYR.length])).join("");
    return <p key={i} data-soort={r.rood ? "rood" : r.kop ? "kop" : undefined}>{tekst}{bezig && op <= r.t.length && <i className="cursor" />}{r.t === "" && " "}</p>;
  });
  return <section className="telex" data-inbraak={inbraak} data-klaar={klaar} data-weg={weg} aria-labelledby="telex-kop">
    <h1 id="telex-kop" ref={kop} tabIndex={-1} className="onzichtbaar">Telex voor {ploeg.naam}</h1><div className="onzichtbaar">{regels.map((r, i) => r.t && <p key={i}>{r.t}</p>)}</div>
    {ONTWIKKEL && sla && !weg && <button className="knop knop--ontwikkel overslaan" onClick={sla}>Intro overslaan</button>}
    <div className="telex__papier" ref={rol} aria-hidden="true"><div>{zicht}</div></div>
    <div className="telex__kast">
      <div className="telex__rol" aria-hidden="true"><i data-loopt={!klaar} style={{ "--x": `${(n * 1.9) % 96}%` } as CSSProperties} /></div>
      <div className="telex__voor">
        <p className="telex__lampen" aria-hidden="true"><i data-aan={!klaar && !inbraak} />Ontvangst <i data-aan={inbraak} className="rood" />Storing op de lijn</p>
      </div>
      <div className="telex__bord">
        <Toetsen n={klaar ? -1 : n} van={0} />
        {/* onder het luik zit de knop; hij komt pas omhoog als het hele bericht er staat */}
        <div className="schacht">
          {klaar && <Dienstknop knop={knop} weg={weg} druk={() => zetWeg(true)} />}
          <i className="schacht__deur" aria-hidden="true" /><i className="schacht__deur" aria-hidden="true" />
        </div>
        <Toetsen n={klaar ? -1 : n} van={15} />
      </div>
    </div>
  </section>;
}
