import type { Sessie } from "./spel/sessie";

export function Start({ hervat, start, kies }: { hervat: Sessie[]; start: () => void; kies: (s: Sessie) => void }) {
  return (
    <section className="start papier" aria-labelledby="start-kop">
      <p className="start__stempel" aria-hidden="true">Dringend</p>
      <p className="start__dienst">Dienstbevel, nachtploeg 1977</p>
      <h2 id="start-kop">Houd de centrale draaiend</h2>
      <p>De controlekamer staat in brand en de telex ratelt. De Russische hackersgroep Rode Ruis is binnengedrongen in zes systemen. Zolang zij meekijken, vertrouwt niemand de meters.</p>
      <p>Herstel de panelen één voor één. Iedere reparatie zet de indringers een systeem uit en opent het volgende paneel. De kennis die je nodig hebt staat in de kennisbank van het Developers Gilde. Zoek zelf, vraag rond en kijk goed om je heen.</p>
      <p>Een verkeerde poging kost geen voortgang. De klok loopt vanaf Start, zonder tijdslimiet.</p>
      <div className="rij">
        <button className="knop knop--groot knop--start" onClick={start}>Start</button>
        {hervat.slice(0, 3).map((s) => <button key={s.id} className="knop knop--groot" onClick={() => kies(s)}>Hervat sessie {s.id} ({s.opgelost} van 6)</button>)}
      </div>
    </section>
  );
}
