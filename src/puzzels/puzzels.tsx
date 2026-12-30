import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { REGISTER, ALARMSTATUSSEN, CONTROLES, DOELGROEPEN, TELMETHODEN, telAlarmen, TESTKAARTEN, type Invoer, type Uitslag } from "../spel/validatie";
import type { PaneelNr } from "../spel/panelen";
import type { Sessie } from "../spel/sessie";
import { METER } from "./meter";

interface Props<N extends PaneelNr> { invoer: Invoer[N]; zet: (deel: Partial<Invoer[N]>) => void; klaar: boolean; sessie: Sessie; uitslag: (Uitslag & { poging: number }) | null; /** Net hersteld: de console komt tot leven. */ leeft: boolean }
type Puzzel<N extends PaneelNr> = { Bewijs: ComponentType<Props<N>>; Velden: ComponentType<Props<N>> };

/** Speelt beelden af zolang `loopt`; daarna, en bij rustige beelden, blijft `eind` staan. */
function useReeks<T>(loopt: boolean, beelden: [ms: number, T][], eind: T): T {
  const [i, zet] = useState(0), stil = matchMedia("(prefers-reduced-motion: reduce)").matches, ref = useRef(beelden);
  useEffect(() => { if (!loopt || stil) return; const t = ref.current.map(([ms], k) => setTimeout(() => zet(k), ms)); return () => { t.forEach(clearTimeout); zet(0); }; }, [loopt, stil]);
  return loopt && !stil ? beelden[i][1] : eind;
}
const RATEL: [number, number][] = [...[5, 38, 71, 14, 90, 57, 26, 83, 49, 12, 65, 8, 30, 4].map((n, i): [number, number] => [i * 85, n]), [1190, 3], [1500, 2]];
const HAPER: [number, boolean][] = [[0, false], [220, true], [320, false], [700, true], [800, false], [1200, true]];

// ---------- bouwstenen ----------
function Tabel({ koppen, rijen, titel }: { koppen: string[]; rijen: string[][]; titel: string }) {
  return <div className="scherm tabel" data-k="kader"><table><caption>{titel}</caption><thead><tr>{koppen.map((k) => <th key={k} scope="col">{k}</th>)}</tr></thead><tbody>{rijen.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;
}
const Leeg = (u: Uitslag | null, waarde: string) => (u?.leeg && !waarde.trim() ? true : undefined);
function Tekst({ id, label, waarde, zet, fout, numeriek, uit }: { id: string; label: string; waarde: string; zet: (v: string) => void; fout?: true; numeriek?: boolean; uit?: boolean }) {
  return <div className="veld"><label htmlFor={id}>{label}</label><input data-k="kader" id={id} value={waarde} onChange={(e) => zet(e.target.value)} disabled={uit} aria-invalid={fout} inputMode={numeriek ? "numeric" : "text"} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} /></div>;
}
function Opties({ legenda, naam, soort = "radio", opties, aan, kies, fout, uit, jack }: { legenda: string; naam: string; soort?: "radio" | "checkbox"; opties: string[]; aan: (o: string) => boolean; kies: (o: string) => void; fout?: true; uit?: boolean; jack?: boolean }) {
  return <fieldset className={`opties opties--${soort}`} disabled={uit} data-fout={fout}><legend>{legenda}</legend>{opties.map((o) => <label key={o}><input type={soort} name={naam} checked={aan(o)} onChange={() => kies(o)} />{soort === "checkbox" ? <span className="tuimel"><i data-k="tuimel" data-aan={aan(o)} />{o}</span> : jack ? <span className="toets jack"><i data-k="jack" data-groep={naam} data-aan={aan(o)} />{o}</span> : <span className="toets" data-k="druk" data-aan={aan(o)}>{o}</span>}</label>)}</fieldset>;
}
const Display = ({ label, children, alarm }: { label: string; children: ReactNode; alarm?: boolean }) => <div className="display" data-k="kader" data-alarm={alarm}><span>{label}</span><output>{children}</output></div>;

// ---------- 01 SQL ----------
const sql: Puzzel<1> = {
  Bewijs: () => <>
    <p className="opdracht">De teller geeft vijf actieve alarmen aan. Dat klopt niet.</p>
    <Tabel titel="Sensorregister" koppen={["Alarmcode", "Sensor", "Status"]} rijen={REGISTER.map((r) => [r.alarm, r.sensor, r.status])} />
    <aside className="memo"><p>De ploeg naast jullie weet wanneer een alarm van het bord mag.</p></aside>
  </>,
  Velden: ({ invoer, zet, uitslag, klaar, leeft }) => { const ratel = useReeks(leeft, RATEL, 0), teller = leeft && ratel ? ratel : klaar || (uitslag && !uitslag.leeg) ? telAlarmen(invoer.statussen, invoer.methode) : 5; return <>
    <Opties legenda="Status" naam="status" soort="checkbox" opties={ALARMSTATUSSEN} aan={(o) => invoer.statussen.includes(o as never)}
      kies={(o) => zet({ statussen: ALARMSTATUSSEN.filter((s) => (s === o) !== invoer.statussen.includes(s)) })} />
    <Opties legenda="Telling" naam="methode" opties={TELMETHODEN} aan={(o) => invoer.methode === o} kies={(o) => zet({ methode: o as never })} />
    <pre className="query" data-k="kader" aria-label="Samengestelde query">{`SELECT ${invoer.methode}\nFROM sensorregister\nWHERE status IN (${invoer.statussen.map((s) => `'${s}'`).join(", ")})`}</pre>
    <div className="display nixie" data-alarm={!klaar}><span>Actieve alarmen</span><output data-k="nixie" data-w={teller}>{teller}</output></div>
  </>; },
};

// ---------- 02 API ----------
const api: Puzzel<2> = {
  Bewijs: ({ klaar, leeft }) => <>
    <p className="opdracht">Console C-02 krijgt antwoord, maar haar display blijft leeg.</p>
    <div className="scherm" data-k="kader"><h3>Oude opname, C-02 werkte</h3><pre>{'{\n  "alarm_code": "A-17",\n  "alarm_state": "OPEN"\n}'}</pre></div>
    <div className="scherm" data-k="kader"><h3>Nieuwe opname, C-02 blijft leeg</h3><pre>{'{\n  "code": "A-17",\n  "state": "OPEN"\n}'}</pre></div>
    <div className="spoelen" aria-hidden="true"><i data-k="spoel" data-aan={klaar} data-gier={leeft} /><i data-k="spoel" data-aan={klaar} data-gier={leeft} /></div>
  </>,
  Velden: ({ invoer, zet, klaar, uitslag, leeft }) => { const getypt = useReeks(leeft, [[0, ""], [450, "O"], [750, "OP"], [1050, "OPE"], [1350, "OPEN"]], "OPEN"); return <>
    <Tekst id="profiel" label="Contractprofiel" waarde={invoer.profiel} zet={(profiel) => zet({ profiel })} fout={Leeg(uitslag, invoer.profiel)} />
    <Tekst id="veld" label="Statusveld" waarde={invoer.veld} zet={(veld) => zet({ veld })} fout={Leeg(uitslag, invoer.veld)} />
    <Display label="Display C-02, status" alarm={!klaar}>{klaar && getypt}{(!klaar || getypt !== "OPEN") && <i className="cursor" />}</Display>
  </>; },
};

// ---------- 03 Firewall ----------
const AANSLUITINGEN = ["POMP-1", "POMP-2", "CONSOLE-03"];
const firewall: Puzzel<3> = {
  Bewijs: () => <>
    <p className="opdracht">De controleconsole mist de pompstatus.</p>
    <div className="scherm" data-k="kader"><h3>Firewalllog</h3><pre>{"GEWEIGERD  POMP-1 → CONSOLE-03  8443\nGEWEIGERD  POMP-2 → CONSOLE-03  8443"}</pre></div>
    <aside className="memo"><p><b>Onderhoudsbericht</b> De aansluitkaart ligt achter het enige in deze kamer dat water krijgt zonder leiding.</p></aside>
  </>,
  Velden: ({ invoer, zet, klaar, uitslag, leeft }) => { const status = useReeks(leeft, [[0, "GEEN SIGNAAL"], [300, ""], [450, "GEEN SIGNAAL"], [750, ""], [950, "POMP-2"], [1300, "POMP-2 DRAAIT"]], "POMP-2 DRAAIT"); return <>
    <Opties legenda="Bron" naam="bron" jack opties={AANSLUITINGEN} aan={(o) => invoer.bron === o} kies={(bron) => zet({ bron })} fout={Leeg(uitslag, invoer.bron)} />
    <Opties legenda="Bestemming" naam="bestemming" jack opties={AANSLUITINGEN} aan={(o) => invoer.bestemming === o} kies={(bestemming) => zet({ bestemming })} fout={Leeg(uitslag, invoer.bestemming)} />
    <Tekst id="poort" label="Poort" waarde={invoer.poort} zet={(poort) => zet({ poort })} numeriek fout={Leeg(uitslag, invoer.poort)} />
    <Display label="Pompstatus" alarm={!klaar || status === "GEEN SIGNAAL"}>{klaar ? status : "GEEN SIGNAAL"}</Display>
  </>; },
};

// ---------- 04 SonarCloud ----------
const sonar: Puzzel<4> = {
  Bewijs: ({ klaar }) => <>
    <p className="opdracht">Alle tests slagen. Toch houdt SonarCloud de noodpatch tegen.</p>
    <div className="scherm" data-k="kader"><pre>{`Tests          geslaagd\nQuality gate   ${klaar ? "passed" : "failed"}`}</pre></div>
    <Tabel titel="Dekkingsrapport van de noodpatch" koppen={["Geval", "Door tests uitgevoerd"]} rijen={[["Druk onder de limiet", "Ja"], ["Druk gelijk aan de limiet", "Ja"], ["Druk boven de limiet", klaar ? "Ja" : "Nee"]]} />
  </>,
  Velden: ({ invoer, zet, klaar, uitslag, leeft }) => { const groen = useReeks(leeft, HAPER, klaar); return <>
    <Opties legenda="Falende controle" naam="controle" opties={CONTROLES} aan={(o) => invoer.controle === o} kies={(controle) => zet({ controle })} fout={Leeg(uitslag, invoer.controle)} />
    <Opties legenda="Nieuwe test" naam="test" opties={TESTKAARTEN} aan={(o) => invoer.test === o} kies={(test) => zet({ test })} />
    <div className="display stoplicht" data-alarm={!groen}><span>Quality gate</span><output data-k="stoplicht" data-aan={groen}>{groen ? "GROEN" : "ROOD"}</output></div>
  </>; },
};

// ---------- 05 Frontend ----------
const AFLOOP = [
  { waarde: 46, tekst: "14:02:03, response #22 komt binnen: 46" },
  { waarde: 42, tekst: "14:02:04, response #21 komt binnen: 42" },
];
function Drukmeter({ klaar, poging, leeft }: { klaar: boolean; poging: number; leeft: boolean }) {
  const zwiep = useReeks(leeft, [[0, 42], [120, 59], [370, 32], [620, 56], [860, 36], [1080, 51], [1280, 43], [1450, 46]], 46);
  const [stap, zet] = useState(1), klok = useRef(0);
  const speel = () => { clearTimeout(klok.current); zet(0); klok.current = window.setTimeout(() => zet(1), 1400); };
  useEffect(() => { if (poging && !klaar) speel(); return () => clearTimeout(klok.current); }, [poging, klaar]);
  const waarde = klaar ? zwiep : AFLOOP[stap].waarde;
  return <div className="drukmeter">
    <div className="wijzerplaat" data-k="manometer" data-w={waarde}><svg viewBox="-60 -60 120 120" role="img" aria-label={`Drukmeter staat op ${waarde}`}>
      <circle r="57" fill="#f4f1e4" stroke="#1d2622" strokeWidth="4" />
      {Array.from({ length: 31 }, (_, i) => { const a = METER.hoek(30 + i), vijf = i % 5 === 0; return <g key={i} transform={`rotate(${a})`}><path d={`M0-50V${vijf ? -40 : -45}`} stroke={i > 20 ? "#d8412f" : "#1d2622"} strokeWidth={vijf ? 2 : 1} />{vijf && <text y="-30" textAnchor="middle" fontSize="8" fill="#1d2622" transform={`rotate(${-a} 0 -32)`}>{30 + i}</text>}</g>; })}
      <g className="naald" style={{ transform: `rotate(${METER.hoek(waarde)}deg)` }}><path d="M-2 10L0-46 2 10z" fill="#d8412f" /></g><circle r="5" fill="#1d2622" />
    </svg></div>
    <div><Display label="Druk" alarm={!klaar}>{waarde}</Display><p>{leeft ? "De naald zoekt zijn plek." : klaar ? "De meter blijft staan." : AFLOOP[stap].tekst}</p>
      {!klaar && <button type="button" className="hendel hendel--klein" data-k="druk" data-kap="klein" onClick={speel}>Herhaal de storing</button>}</div>
  </div>;
}
const frontend: Puzzel<5> = {
  Bewijs: () => <>
    <p className="opdracht">Na twee snelle verversingen springt de drukmeter van 46 terug naar 42.</p>
    <Tabel titel="Tijdlijn van de meter" koppen={["Gebeurtenis", "Verzoek", "Waarde"]} rijen={[["Verzonden om 14:02:01", "#21", "—"], ["Verzonden om 14:02:02", "#22", "—"], ["Ontvangen om 14:02:03", "#22", "46"], ["Ontvangen om 14:02:04", "#21", "42"]]} />
  </>,
  Velden: ({ invoer, zet, klaar, uitslag, leeft }) => <>
    <Drukmeter klaar={klaar} leeft={leeft} poging={uitslag && !uitslag.leeg ? uitslag.poging : 0} />
    <Opties legenda="Geldig verzoek" naam="verzoek" opties={["#21", "#22"]} aan={(o) => invoer.verzoek === o} kies={(verzoek) => zet({ verzoek })} />
    <Tekst id="waarde" label="Juiste waarde" waarde={invoer.waarde} zet={(waarde) => zet({ waarde })} numeriek fout={Leeg(uitslag, invoer.waarde)} />
  </>,
};

// ---------- 06 Feature toggle ----------
const toggle: Puzzel<6> = {
  Bewijs: ({ sessie }) => <>
    <p className="opdracht">De noodweergave is uitgerold, maar de operators zien haar nergens.</p>
    <p className="typeplaat"><span>Paneelnummer</span><b>NOOD-06</b></p>
    {sessie.dienstkaart
      ? <aside className="scherm dienstkaart" data-k="kader" data-testid="dienstkaart"><h3>Digitale dienstkaart</h3><p>Vrijgave in handen van dienstdoende beheerder Bart Bakker. Zijn tijdelijke code staat op het label op zijn laptop.</p></aside>
      : <aside className="scherm dienstkaart dienstkaart--dicht" data-k="kader"><h3>Digitale dienstkaart</h3><p>Geblokkeerd.</p></aside>}
  </>,
  Velden: ({ invoer, zet, sessie, klaar, uitslag, leeft }) => { const actief = useReeks(leeft, HAPER, klaar); return <>
    <Tekst id="toggle" label="Togglenaam" waarde={invoer.toggle} zet={(toggle) => zet({ toggle })} uit={sessie.dienstkaart} fout={Leeg(uitslag, invoer.toggle)} />
    <Opties legenda="Doelgroep" naam="doelgroep" opties={DOELGROEPEN} aan={(o) => invoer.doelgroep === o} kies={(doelgroep) => zet({ doelgroep })} uit={sessie.dienstkaart} fout={Leeg(uitslag, invoer.doelgroep)} />
    <Tekst id="code" label={sessie.dienstkaart ? "Tijdelijke vrijgavecode" : "Tijdelijke vrijgavecode (geblokkeerd)"} waarde={invoer.code} zet={(code) => zet({ code })} uit={!sessie.dienstkaart} fout={sessie.dienstkaart ? Leeg(uitslag, invoer.code) : undefined} />
    <Display label="Noodweergave" alarm={!actief}>{actief ? "ACTIEF" : "VERBORGEN"}</Display>
  </>; },
};

export const PUZZELS = { 1: sql, 2: api, 3: firewall, 4: sonar, 5: frontend, 6: toggle } as unknown as Record<PaneelNr, Puzzel<PaneelNr>>;
