import { Dialoog } from "./Dialoog";
import { KennisbankKnop } from "./Kennisbank";

export function Afsluiting({ tijd, sluit }: { tijd: string; sluit: () => void }) {
  return (
    <Dialoog titel="Controlekamer stabiel" klasse="dialoog--einde" sluit={sluit}>
      <div className="einde">
        <div className="einde__tijd">
          <p>Eindtijd</p>
          <output data-testid="eindtijd">{tijd}</output>
          <p>Zes van zes panelen hersteld. Rode Ruis is uit het netwerk verdreven en de brand is uit.</p>
        </div>
        <div className="papier einde__opdracht">
          <h3>Laatste opdracht: laat iets achter voor de volgende ploeg</h3>
          <p>Voeg samen één echte tip, tool of workflow uit jullie eigen werk toe aan de kennisbank. Beantwoord daarbij:</p>
          <ul>
            <li><b>Wanneer</b> gebruik je het?</li>
            <li><b>Wat</b> levert het op?</li>
            <li><b>Voorbeeld</b> of link waarmee een ander direct verder kan.</li>
          </ul>
          <p>De klok staat al stil. Deze opdracht telt niet mee voor jullie eindtijd.</p>
          <div className="rij"><KennisbankKnop soort="bijdrageUrl" tekst="Voeg jullie tip toe" groot /><button className="knop knop--groot" onClick={sluit}>Bekijk de kamer</button></div>
        </div>
      </div>
    </Dialoog>
  );
}
