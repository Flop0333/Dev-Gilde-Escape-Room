import type { PaneelNr } from "./panelen";
import type { Sessie } from "./sessie";

/** Hints komen pas vijf minuten nadat een ploeg een paneel voor het eerst opent. */
export const HINT_NA = 5 * 60_000;

const HINTS: Record<PaneelNr, string[]> = {
  1: ["De teller telt sensorregels. Eén alarm kan aan meerdere sensoren hangen.", "Alleen OPEN is niet genoeg. Vraag een andere ploeg welke statussen op het bord horen."],
  2: ["C-02 begreep alleen de oude opname. Vergelijk de veldnamen.", "Bij die veldnamen hoort een profiel met een naam. Een andere developer heeft dat vast ooit opgeschreven."],
  3: ["De pomp stuurt haar status, de console ontvangt.", "De aansluitkaart ligt in de echte ruimte, achter de plant."],
  4: ["Geslaagde tests zeggen niets over code die nooit is uitgevoerd.", "Eén geval in het rapport staat op Nee. Welke controle let op dekking van nieuwe code?"],
  5: ["Let op het moment van verzenden, niet op het moment van ontvangen.", "Alleen het antwoord op het laatst gestarte verzoek telt."],
  6: ["Er bestaat meer dan één noodweergave. Het paneelnummer vertelt welke hier hoort.", "Niet iedereen hoort deze weergave te zien. Wie bedient dit paneel?"],
};
const HINT_CODE = ["De code staat niet op het scherm. Zoek de beheerder in het echt op."];

/** Paneel 06 heeft voor de tweede stap een eigen hint. */
export const hintsVoor = (nr: PaneelNr, s: Sessie) => (nr === 6 && s.dienstkaart ? HINT_CODE : HINTS[nr]);
/** Milliseconden tot de hintknop beschikbaar komt; 0 is beschikbaar. */
export const wachttijd = (nr: PaneelNr, s: Sessie, nu: number) => (s.geopend[nr] === undefined ? HINT_NA : Math.max(0, s.geopend[nr]! + HINT_NA - nu));
