export type PaneelNr = 1 | 2 | 3 | 4 | 5 | 6;
export type Status = "geblokkeerd" | "beschikbaar" | "opgelost";

export interface Paneel { nr: PaneelNr; code: string; onderwerp: string; titel: string }

export const PANELEN: Paneel[] = [
  { nr: 1, code: "01", onderwerp: "SQL", titel: "De alarmteller slaat op hol" },
  { nr: 2, code: "02", onderwerp: "API", titel: "De oude console begrijpt het bericht niet" },
  { nr: 3, code: "03", onderwerp: "Firewall", titel: "De pompstatus komt niet binnen" },
  { nr: 4, code: "04", onderwerp: "SonarCloud", titel: "De noodpatch blijft hangen" },
  { nr: 5, code: "05", onderwerp: "Frontend", titel: "De meter loopt achteruit" },
  { nr: 6, code: "06", onderwerp: "Feature toggle", titel: "De noodweergave blijft verborgen" },
];

export const STATUS_TEKST: Record<Status, string> = { geblokkeerd: "Geblokkeerd", beschikbaar: "Beschikbaar", opgelost: "Opgelost" };

export function statusVanPaneel(nr: PaneelNr, opgelost: number): Status {
  if (nr <= opgelost) return "opgelost";
  return nr === opgelost + 1 ? "beschikbaar" : "geblokkeerd";
}

/** Tickermelding per aantal opgeloste panelen. */
export const TICKER = [
  "Alarmteller op hol. Begin bij paneel 01.",
  "Console C-02 meldt een onbekend bericht.",
  "C-02 toont de status weer. De pompstatus valt uit.",
  "Pompstatus ontvangen. Noodpatch wacht op vrijgave.",
  "Noodpatch vrijgegeven. Live meter ingeschakeld.",
  "Meetwaarden stabiel. Noodweergave uitgeschakeld.",
  "Controlekamer stabiel.",
];

/** Onderschepte berichten van de indringers. Bevatten bewust geen aanwijzingen. */
export const ONDERSCHEPT = [
  "Привет. Zes systemen zijn van ons.",
  "Eén teller terug. Dan gaat het licht uit.",
  "Jullie zien weer iets? Dan gaan nu de kranen open.",
  "Die verbinding was dicht. Nu zien wij rood.",
  "Wie heeft die patch doorgelaten? Dan maar vuur.",
  "Deze kamer is nu van ons. Dat scherm blijft donker.",
  "Verbinding verbroken.",
];
