import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { REGISTER, ALARMSTATUSSEN, CONTROLES, DOELGROEPEN, TELMETHODEN, telAlarmen, TESTKAARTEN, type Invoer, type Uitslag } from "../spel/validatie";
import type { PaneelNr } from "../spel/panelen";
import type { Sessie } from "../spel/sessie";
import { METER } from "./meter";

interface Props<N extends PaneelNr> { invoer: Invoer[N]; zet: (deel: Partial<Invoer[N]>) => void; klaar: boolean; sessie: Sessie; uitslag: (Uitslag & { poging: number }) | null }
type Puzzel<N extends PaneelNr> = { Bewijs: ComponentType<Props<N>>; Velden: ComponentType<Props<N>> };

// ---------- bouwstenen ----------
function Tabel({ koppen, rijen, titel }: { koppen: string[]; rijen: string[][]; titel: string }) {
  return <div className="tabel"><table><caption>{titel}</caption><thead><tr>{koppen.map((k) => <th key={k} scope="col">{k}</th>)}</tr></thead><tbody>{rijen.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;
}
const Leeg = (u: Uitslag | null, waarde: string) => (u?.leeg && !waarde.trim() ? true : undefined);
function Tekst({ id, label, waarde, zet, fout, numeriek, uit }: { id: string; label: string; waarde: string; zet: (v: string) => void; fout?: true; numeriek?: boolean; uit?: boolean }) {
  return <div className="veld"><label htmlFor={id}>{label}</label><input id={id} value={waarde} onChange={(e) => zet(e.target.value)} disabled={uit} aria-invalid={fout} inputMode={numeriek ? "numeric" : "text"} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} /></div>;
}
function Kies({ id, label, waarde, opties, zet, fout, uit }: { id: string; label: string; waarde: string; opties: string[]; zet: (v: string) => void; fout?: true; uit?: boolean }) {
  return <div className="veld"><label htmlFor={id}>{label}</label><select id={id} value={waarde} onChange={(e) => zet(e.target.value)} disabled={uit} aria-invalid={fout}><option value="">Maak een keuze</option>{opties.map((o) => <option key={o}>{o}</option>)}</select></div>;
}
function Opties({ legenda, naam, soort = "radio", opties, aan, kies }: { legenda: string; naam: string; soort?: "radio" | "checkbox"; opties: string[]; aan: (o: string) => boolean; kies: (o: string) => void }) {
  return <fieldset className="opties"><legend>{legenda}</legend>{opties.map((o) => <label key={o}><input type={soort} name={naam} checked={aan(o)} onChange={() => kies(o)} /><span>{o}</span></label>)}</fieldset>;
}
const Display = ({ label, children, alarm }: { label: string; children: ReactNode; alarm?: boolean }) => <div className="display" data-alarm={alarm}><span>{label}</span><output>{children}</output></div>;

// ---------- 01 SQL ----------
const sql: Puzzel<1> = {
  Bewijs: () => <>
    <p>De teller geeft vijf actieve alarmen aan. Sinds de laatste update leest hij een register met één regel per sensor. Herstel het statusfilter en de telmethode.</p>
    <Tabel titel="Sensorregister" koppen={["Alarmcode", "Sensor", "Status"]} rijen={REGISTER.map((r) => [r.alarm, r.sensor, r.status])} />
    <aside className="memo"><p>De ploeg naast jullie weet wanneer een alarm van het bord mag.</p></aside>
  </>,
  Velden: ({ invoer, zet, uitslag }) => <>
    <Opties legenda="Welke statussen tellen mee als actief?" naam="status" soort="checkbox" opties={ALARMSTATUSSEN} aan={(o) => invoer.statussen.includes(o as never)}
      kies={(o) => zet({ statussen: ALARMSTATUSSEN.filter((s) => (s === o) !== invoer.statussen.includes(s)) })} />
    <Opties legenda="Hoe wordt er geteld?" naam="methode" opties={TELMETHODEN} aan={(o) => invoer.methode === o} kies={(o) => zet({ methode: o as never })} />
    <pre className="query" aria-label="Samengestelde query">{`SELECT ${invoer.methode}\nFROM sensorregister\nWHERE status IN (${invoer.statussen.map((s) => `'${s}'`).join(", ")})`}</pre>
    <Display label="Actieve alarmen" alarm={!uitslag?.goed}>{uitslag && !uitslag.leeg ? telAlarmen(invoer.statussen, invoer.methode) : "–"}</Display>
  </>,
};

// ---------- 02 API ----------
const api: Puzzel<2> = {
  Bewijs: () => <>
    <p>Console C-02 ontvangt een succesvolle response, maar haar display blijft leeg. Herstel het contractprofiel en het statusveld.</p>
    <h3>Oude opname: C-02 accepteerde het bericht</h3>
    <pre>{'{"alarm_code":"A-17","alarm_state":"OPEN"}'}</pre>
    <h3>Nieuwe opname: C-02 toont een leeg scherm</h3>
    <pre>{'{"code":"A-17","state":"OPEN"}'}</pre>
  </>,
  Velden: ({ invoer, zet, klaar, uitslag }) => <>
    <Tekst id="profiel" label="Contractprofiel van C-02" waarde={invoer.profiel} zet={(profiel) => zet({ profiel })} fout={Leeg(uitslag, invoer.profiel)} />
    <Tekst id="veld" label="Veldnaam die de status bevat" waarde={invoer.veld} zet={(veld) => zet({ veld })} fout={Leeg(uitslag, invoer.veld)} />
    <Display label="Display C-02, status" alarm={!klaar}>{klaar ? "OPEN" : <i className="cursor" />}</Display>
  </>,
};

// ---------- 03 Firewall ----------
const AANSLUITINGEN = ["POMP-1", "POMP-2", "CONSOLE-03"];
const firewall: Puzzel<3> = {
  Bewijs: () => <>
    <p>De controleconsole mist de pompstatus. Herstel de gesimuleerde verbinding voor de juiste pomp.</p>
    <h3>Firewalllog</h3>
    <pre>{"GEWEIGERD  POMP-1 → CONSOLE-03  8443\nGEWEIGERD  POMP-2 → CONSOLE-03  8443"}</pre>
    <aside className="memo"><h3>Onderhoudsbericht</h3><p>De aansluitkaart ligt achter het enige in deze kamer dat water krijgt zonder leiding.</p></aside>
  </>,
  Velden: ({ invoer, zet, klaar, uitslag }) => <>
    <Kies id="bron" label="Bron" waarde={invoer.bron} opties={AANSLUITINGEN} zet={(bron) => zet({ bron })} fout={Leeg(uitslag, invoer.bron)} />
    <Kies id="bestemming" label="Bestemming" waarde={invoer.bestemming} opties={AANSLUITINGEN} zet={(bestemming) => zet({ bestemming })} fout={Leeg(uitslag, invoer.bestemming)} />
    <Tekst id="poort" label="Bestemmingspoort" waarde={invoer.poort} zet={(poort) => zet({ poort })} numeriek fout={Leeg(uitslag, invoer.poort)} />
    <Display label="Pompstatus" alarm={!klaar}>{klaar ? "POMP-2 DRAAIT" : "GEEN SIGNAAL"}</Display>
  </>,
};

// ---------- 04 SonarCloud ----------
const sonar: Puzzel<4> = {
  Bewijs: ({ klaar }) => <>
    <p>De pipeline meldt geslaagde tests. De gesimuleerde SonarCloud-quality gate blijft rood.</p>
    <pre>{`Tests              geslaagd\nQuality gate       ${klaar ? "passed" : "failed"}\n\nCoverage on New Code: ${klaar ? "passed" : "failed"}`}</pre>
    <Tabel titel="Dekkingsrapport van de noodpatch" koppen={["Geval", "Door tests uitgevoerd"]} rijen={[["Druk onder de limiet", "Ja"], ["Druk gelijk aan de limiet", "Ja"], ["Druk boven de limiet", klaar ? "Ja" : "Nee"]]} />
  </>,
  Velden: ({ invoer, zet, klaar, uitslag }) => <>
    <Kies id="controle" label="Welke controle faalt?" waarde={invoer.controle} opties={CONTROLES} zet={(controle) => zet({ controle })} fout={Leeg(uitslag, invoer.controle)} />
    <Opties legenda="Welke testkaart voeg je toe?" naam="test" opties={TESTKAARTEN} aan={(o) => invoer.test === o} kies={(test) => zet({ test })} />
    <Display label="Quality gate" alarm={!klaar}>{klaar ? "GROEN" : "ROOD"}</Display>
  </>,
};

// ---------- 05 Frontend ----------
const AFLOOP = [
  { waarde: 46, tekst: "14:02:03, response #22 komt binnen: 46" },
  { waarde: 42, tekst: "14:02:04, response #21 komt binnen: 42" },
];
function Drukmeter({ klaar, poging }: { klaar: boolean; poging: number }) {
  const [stap, zet] = useState(1), klok = useRef(0);
  const speel = () => { clearTimeout(klok.current); zet(0); klok.current = window.setTimeout(() => zet(1), 1400); };
  useEffect(() => { if (poging && !klaar) speel(); return () => clearTimeout(klok.current); }, [poging, klaar]);
  const waarde = klaar ? 46 : AFLOOP[stap].waarde;
  return <div className="drukmeter">
    <svg viewBox="-60 -60 120 104" role="img" aria-label={`Drukmeter staat op ${waarde}`}>
      <circle r="57" fill="#e2dabe" stroke="#1c1b16" strokeWidth="4" />
      {Array.from({ length: 31 }, (_, i) => { const a = METER.hoek(30 + i), vijf = i % 5 === 0; return <g key={i} transform={`rotate(${a})`}><path d={`M0-50V${vijf ? -40 : -45}`} stroke={i > 20 ? "#a82418" : "#1c1b16"} strokeWidth={vijf ? 2 : 1} />{vijf && <text y="-30" textAnchor="middle" fontSize="8" fill="#1c1b16" transform={`rotate(${-a} 0 -32)`}>{30 + i}</text>}</g>; })}
      <g className="naald" style={{ transform: `rotate(${METER.hoek(waarde)}deg)` }}><path d="M-2 10L0-46 2 10z" fill="#a82418" /></g><circle r="5" fill="#1c1b16" />
    </svg>
    <div><Display label="Druk" alarm={!klaar}>{waarde}</Display><p>{klaar ? "De meter blijft staan." : AFLOOP[stap].tekst}</p>
      {!klaar && <button type="button" className="knop" onClick={speel}>Herhaal de storing</button>}</div>
  </div>;
}
const frontend: Puzzel<5> = {
  Bewijs: () => <>
    <p>Na twee snelle verversingen springt de drukmeter van 46 terug naar 42. Bepaal welk verzoek de meter mag bijwerken.</p>
    <Tabel titel="Tijdlijn van de meter" koppen={["Gebeurtenis", "Verzoek", "Waarde"]} rijen={[["Verzonden om 14:02:01", "#21", "—"], ["Verzonden om 14:02:02", "#22", "—"], ["Ontvangen om 14:02:03", "#22", "46"], ["Ontvangen om 14:02:04", "#21", "42"]]} />
  </>,
  Velden: ({ invoer, zet, klaar, uitslag }) => <>
    <Drukmeter klaar={klaar} poging={uitslag && !uitslag.leeg ? uitslag.poging : 0} />
    <Opties legenda="Welk verzoek mag de meter bijwerken?" naam="verzoek" opties={["#21", "#22"]} aan={(o) => invoer.verzoek === o} kies={(verzoek) => zet({ verzoek })} />
    <Tekst id="waarde" label="Welke waarde moet zichtbaar blijven?" waarde={invoer.waarde} zet={(waarde) => zet({ waarde })} numeriek fout={Leeg(uitslag, invoer.waarde)} />
  </>,
};

// ---------- 06 Feature toggle ----------
const toggle: Puzzel<6> = {
  Bewijs: ({ sessie }) => <>
    <p>De noodweergave is uitgerold, maar de operators zien haar nergens. Achterhaal wat er bij dit paneelnummer hoort en schakel de weergave in.</p>
    <p className="typeplaat"><span>Paneelnummer</span><b>NOOD-06</b></p>
    {sessie.dienstkaart
      ? <aside className="memo memo--dienst" data-testid="dienstkaart"><h3>Digitale dienstkaart</h3><p>Vrijgave in handen van dienstdoende beheerder Bart Bakker. Zijn tijdelijke code staat op het label op zijn laptop.</p></aside>
      : <aside className="memo memo--dicht"><h3>Digitale dienstkaart</h3><p>Geblokkeerd. Eerst moet de combinatie van toggle en doelgroep kloppen.</p></aside>}
  </>,
  Velden: ({ invoer, zet, sessie, klaar, uitslag }) => <>
    <Tekst id="toggle" label="Togglenaam" waarde={invoer.toggle} zet={(toggle) => zet({ toggle })} uit={sessie.dienstkaart} fout={Leeg(uitslag, invoer.toggle)} />
    <Kies id="doelgroep" label="Doelgroep" waarde={invoer.doelgroep} opties={DOELGROEPEN} zet={(doelgroep) => zet({ doelgroep })} uit={sessie.dienstkaart} fout={Leeg(uitslag, invoer.doelgroep)} />
    <Tekst id="code" label={sessie.dienstkaart ? "Tijdelijke vrijgavecode" : "Tijdelijke vrijgavecode (geblokkeerd)"} waarde={invoer.code} zet={(code) => zet({ code })} uit={!sessie.dienstkaart} fout={sessie.dienstkaart ? Leeg(uitslag, invoer.code) : undefined} />
    <Display label="Noodweergave" alarm={!klaar}>{klaar ? "ACTIEF" : "VERBORGEN"}</Display>
  </>,
};

export const PUZZELS = { 1: sql, 2: api, 3: firewall, 4: sonar, 5: frontend, 6: toggle } as unknown as Record<PaneelNr, Puzzel<PaneelNr>>;
