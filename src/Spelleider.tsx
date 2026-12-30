import { configStatus, link, type WorkshopConfig } from "./config";

const VELDEN: { sleutel: keyof WorkshopConfig; naam: string; doel: string }[] = [
  { sleutel: "kennisbankUrl", naam: "Kennisbank, startpagina", doel: "Knop ‘Open de kennisbank’ tijdens het spel" },
  { sleutel: "bijdrageUrl", naam: "Kennisbank, bijdragen", doel: "Knop ‘Voeg jullie tip toe’ op het eindscherm" },
];
const TEKST = { ingesteld: "Ingesteld", ontbreekt: "Ontbreekt", ongeldig: "Ongeldig adres, begin met https://" };

export function Spelleider() {
  const klaar = VELDEN.every((v) => configStatus(v.sleutel) === "ingesteld");
  return (
    <main className="leider">
      <section className="papier">
        <h1>Workshopconfiguratie</h1>
        <p>{klaar ? "Beide adressen zijn ingesteld. Test ze hieronder met een deelnemersaccount." : "Het spel is speelbaar, maar de workshop is nog niet compleet ingesteld."}</p>
        <ul className="leider__lijst">
          {VELDEN.map((v) => { const s = configStatus(v.sleutel), url = link(v.sleutel); return (
            <li key={v.sleutel} data-status={s}>
              <h2>{v.naam}</h2><p>{v.doel}</p>
              <p><b>{TEKST[s]}</b> {url ? <a href={url} target="_blank" rel="noopener noreferrer">Test deze link</a> : <>Vul <code>{v.sleutel}</code> in <code>workshop-config.js</code> in.</>}</p>
            </li>); })}
        </ul>
        <p>Antwoordkaart, printvellen en draaiboek staan in de map <code>docs</code> van het project, zodat spelers ze hier niet tegenkomen.</p>
        <p><a href="#">Naar het spel</a></p>
      </section>
    </main>
  );
}
