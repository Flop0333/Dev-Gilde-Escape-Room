/**
 * Spelvalidatie. Combinaties worden op betekenis beoordeeld, niet op een toevallig juist eindgetal.
 * Let op: dit draait in de browser en is dus zichtbaar voor wie de broncode opent.
 */
export interface Uitslag { goed: boolean; melding: string; leeg?: boolean }

const gelijk = (invoer: string, verwacht: string) => invoer.trim().toLowerCase() === verwacht.toLowerCase();
const LEEG = (melding: string): Uitslag => ({ goed: false, melding, leeg: true });

export type AlarmStatus = "OPEN" | "ACK" | "CLOSED";
export type Telmethode = "COUNT(*)" | "COUNT(DISTINCT alarm_id)";
export const ALARMSTATUSSEN: AlarmStatus[] = ["OPEN", "ACK", "CLOSED"];
export const TELMETHODEN: Telmethode[] = ["COUNT(*)", "COUNT(DISTINCT alarm_id)"];
export const REGISTER: { alarm: string; sensor: string; status: AlarmStatus }[] = [
  { alarm: "A-17", sensor: "S-01", status: "OPEN" },
  { alarm: "A-17", sensor: "S-02", status: "OPEN" },
  { alarm: "A-24", sensor: "S-03", status: "ACK" },
  { alarm: "A-24", sensor: "S-04", status: "ACK" },
  { alarm: "A-31", sensor: "S-05", status: "CLOSED" },
];

/** Voert de gekozen telling echt uit op het register. */
export function telAlarmen(statussen: AlarmStatus[], methode: Telmethode): number {
  const regels = REGISTER.filter((r) => statussen.includes(r.status));
  return methode === "COUNT(*)" ? regels.length : new Set(regels.map((r) => r.alarm)).size;
}

export interface SqlInvoer { statussen: AlarmStatus[]; methode: Telmethode }
export function toetsSql({ statussen, methode }: SqlInvoer): Uitslag & { aantal: number } {
  const aantal = telAlarmen(statussen, methode);
  if (!statussen.length) return { ...LEEG("Kies minstens één status om mee te tellen."), aantal };
  const fouten: string[] = [];
  if (methode === "COUNT(*)") fouten.push("De teller telt sensorregels, geen alarmen.");
  if (!statussen.includes("OPEN") || !statussen.includes("ACK")) fouten.push("Er ontbreekt een status die nog op het bord hoort.");
  if (statussen.includes("CLOSED")) fouten.push("Er telt een status mee die van het bord mag.");
  const meting = `Proefmeting: ${aantal} ${aantal === 1 ? "actief alarm" : "actieve alarmen"}.`;
  return fouten.length
    ? { goed: false, aantal, melding: `${meting} ${fouten.join(" ")}` }
    : { goed: true, aantal, melding: `${meting} De teller klopt weer.` };
}

export interface ApiInvoer { profiel: string; veld: string }
export function toetsApi({ profiel, veld }: ApiInvoer): Uitslag {
  if (!profiel.trim() || !veld.trim()) return LEEG("Vul het contractprofiel en het statusveld in.");
  if (gelijk(profiel, "LEGACY_V1") && gelijk(veld, "alarm_state")) return { goed: true, melding: "C-02 toont de status weer: A-17 staat op OPEN. De pompstatus valt uit." };
  const extra = gelijk(veld, "alarm_code") || gelijk(veld, "code") ? " Dit veld bevat de alarmcode, niet de status." : "";
  return { goed: false, melding: `Bericht ontvangen. De status blijft leeg.${extra}` };
}

export interface FirewallInvoer { bron: string; bestemming: string; poort: string }
export function toetsFirewall({ bron, bestemming, poort }: FirewallInvoer): Uitslag {
  if (!bron || !bestemming || !poort.trim()) return LEEG("Vul bron, bestemming en poort in.");
  return bron === "POMP-2" && bestemming === "CONSOLE-03" && poort.trim() === "8443"
    ? { goed: true, melding: "Verbinding toegestaan. De console ontvangt de pompstatus. Noodpatch wacht op vrijgave." }
    : { goed: false, melding: "De bedoelde pomp blijft onbereikbaar. Controleer de aansluitkaart en richting van de verbinding." };
}

export const CONTROLES = ["Coverage on New Code", "Duplicated Lines on New Code", "Maintainability Rating on New Code", "Security Hotspots Reviewed"];
export const TESTKAARTEN = ["Onder de limiet", "Gelijk aan de limiet", "Boven de limiet"];
export interface SonarInvoer { controle: string; test: string }
export function toetsSonar({ controle, test }: SonarInvoer): Uitslag {
  if (!controle || !test) return LEEG("Kies de controle die faalt en één testkaart.");
  if (controle !== "Coverage on New Code") return { goed: false, melding: "Die controle is niet de oorzaak. De quality gate blijft rood." };
  return test === "Boven de limiet"
    ? { goed: true, melding: "Alle gewijzigde code is gedekt. De noodpatch is vrijgegeven en de live meter schakelt in." }
    : { goed: false, melding: "De nieuwe test is groen, maar het gemarkeerde pad is nog steeds ongedekt." };
}

export interface MeterInvoer { verzoek: string; waarde: string }
export function toetsMeter({ verzoek, waarde }: MeterInvoer): Uitslag {
  if (!verzoek || !waarde.trim()) return LEEG("Kies een verzoek en vul de waarde in die zichtbaar moet blijven.");
  return verzoek === "#22" && waarde.trim() === "46"
    ? { goed: true, melding: "De meter blijft op 46 staan. Meetwaarden stabiel. Noodweergave uitgeschakeld." }
    : { goed: false, melding: "De meter springt opnieuw terug van 46 naar 42. Een oude response overschrijft de nieuwe." };
}

export const DOELGROEPEN = ["Iedereen", "Operators", "Testploeg"];
export interface ToggleInvoer { toggle: string; doelgroep: string; code: string }
export function toetsToggle({ toggle, doelgroep }: ToggleInvoer): Uitslag {
  if (!toggle.trim() || !doelgroep) return LEEG("Vul de togglenaam en de doelgroep in.");
  if (doelgroep === "Iedereen") return { goed: false, melding: "Uitrol buiten de operatorgroep." };
  return gelijk(toggle, "emergency-display") && doelgroep === "Operators"
    ? { goed: true, melding: "Combinatie klopt. De dienstkaart is ontgrendeld." }
    : { goed: false, melding: "De noodweergave blijft donker. Controleer welke toggle en doelgroep bij dit paneelnummer horen." };
}
export function toetsCode(code: string): Uitslag {
  if (!code.trim()) return LEEG("Vul de tijdelijke code in.");
  return gelijk(code, "TURBINE-73") ? { goed: true, melding: "Vrijgave akkoord." } : { goed: false, melding: "Deze code wordt niet geaccepteerd. Lees het label nog eens na." };
}

export interface Invoer { 1: SqlInvoer; 2: ApiInvoer; 3: FirewallInvoer; 4: SonarInvoer; 5: MeterInvoer; 6: ToggleInvoer }
/** Beginstand. Paneel 01 start op de foute query die de vijf alarmen veroorzaakt. */
export const LEGE_INVOER: Invoer = {
  1: { statussen: ["OPEN", "ACK", "CLOSED"], methode: "COUNT(*)" },
  2: { profiel: "", veld: "" },
  3: { bron: "", bestemming: "", poort: "" },
  4: { controle: "", test: "" },
  5: { verzoek: "", waarde: "" },
  6: { toggle: "", doelgroep: "", code: "" },
};
