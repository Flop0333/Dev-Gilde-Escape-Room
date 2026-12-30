import type { PaneelNr } from "./spel/panelen";
import type { Sessie } from "./spel/sessie";
import type { Invoer } from "./spel/validatie";

/** Dev mode is te kiezen bij `npm run dev` en in de prototype-link (VITE_ONTWIKKEL=1). Ontbreekt volledig in de gewone productiebuild. */
export const ONTWIKKEL = import.meta.env.DEV || import.meta.env.VITE_ONTWIKKEL === "1";

/** De juiste invoer per paneel. Paneel 06 vult per stap alleen wat op dat moment bedienbaar is. */
export function juisteInvoer(nr: PaneelNr, s: Sessie): Partial<Invoer[PaneelNr]> {
  switch (nr) {
    case 1: return { statussen: ["OPEN", "ACK"], methode: "COUNT(DISTINCT alarm_id)" };
    case 2: return { profiel: "LEGACY_V1", veld: "alarm_state" };
    case 3: return { bron: "POMP-2", bestemming: "CONSOLE-03", poort: "8443" };
    case 4: return { controle: "Coverage on New Code", test: "Boven de limiet" };
    case 5: return { verzoek: "#22", waarde: "46" };
    case 6: return s.dienstkaart ? { code: "TURBINE-73" } : { toggle: "emergency-display", doelgroep: "Operators" };
  }
}
