import { BijdrageKnop } from "./Bijdrage";

/** Eindscherm. Verschijnt op de noodweergave van paneel 06. */
export function Afsluiting({ tijd, ploeg, sluit }: { tijd: string; ploeg?: string; sluit: () => void }) {
  return <div className="einde">
    <div className="scherm einde__tijd" data-k="kader">
      <p>{ploeg ? `Eindtijd van ${ploeg}` : "Eindtijd"}</p>
      <output data-testid="eindtijd">{tijd}</output>
      <p>Zes van zes panelen hersteld. Rode Ruis is uit het netwerk verdreven en de kamer is weer van jullie.</p>
    </div>
    <div className="einde__opdracht">
      <h3>Laatste opdracht: laat iets achter voor de volgende ploeg</h3>
      <p>Voeg samen één echte tip, tool of workflow uit jullie eigen werk toe aan de kennisbank. Beantwoord daarbij:</p>
      <ul>
        <li><b>Wanneer</b> gebruik je het?</li>
        <li><b>Wat</b> levert het op?</li>
        <li><b>Voorbeeld</b> of link waarmee een ander direct verder kan.</li>
      </ul>
      <p>De klok staat al stil. Deze opdracht telt niet mee voor jullie eindtijd.</p>
      <div className="einde__knoppen"><BijdrageKnop /><button className="hendel" data-k="druk" data-kap="klein" onClick={sluit}>Bekijk de kamer</button></div>
    </div>
  </div>;
}
