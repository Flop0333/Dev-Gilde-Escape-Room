import type { PaneelNr } from "./panelen";
import { LEGE_INVOER, toetsApi, toetsCode, toetsFirewall, toetsMeter, toetsSonar, toetsSql, toetsToggle, type Invoer, type Uitslag } from "./validatie";

export interface Sessie {
  versie: 1;
  id: string;
  start: number;
  eind: number | null;
  opgelost: number;
  /** Paneel 06, stap 1 geslaagd: pas dan mag de dienstkaart zichtbaar worden. */
  dienstkaart: boolean;
  invoer: Invoer;
  /** Eerste keer openen per paneel; daarna loopt de wachttijd van de hintknop. */
  geopend: Partial<Record<PaneelNr, number>>;
  /** Aantal getoonde hints per paneel. */
  hints: Partial<Record<PaneelNr, number>>;
  /** Tot dit moment kan er na een foute poging niet opnieuw worden getest. */
  wachtTot: number;
  /** Moment waarop elk paneel is hersteld, voor het stempel op de console. */
  hersteld?: Partial<Record<PaneelNr, number>>;
  /** Gekozen ploeg, zie ploegen.ts. */
  ploeg?: string;
  /** Dev mode: antwoorden invullen en wachttijden overslaan. */
  dev?: boolean;
}

/** Wachttijd na een foute poging. */
export const POGING_NA = 20_000;

export function nieuweSessie(id: string, nu: number, wie: Pick<Sessie, "ploeg" | "dev"> = {}): Sessie {
  return { versie: 1, id, start: nu, eind: null, opgelost: 0, dienstkaart: false, invoer: structuredClone(LEGE_INVOER), geopend: {}, hints: {}, wachtTot: 0, ...wie };
}

/** Onthoudt wanneer een paneel voor het eerst is geopend. */
export const opende = (s: Sessie, nr: PaneelNr, nu: number): Sessie => (s.geopend[nr] === undefined ? { ...s, geopend: { ...s.geopend, [nr]: nu } } : s);

export const verstreken = (s: Sessie, nu: number) => Math.max(0, (s.eind ?? nu) - s.start);

export function klok(ms: number): string {
  const sec = Math.floor(ms / 1000), u = Math.floor(sec / 3600);
  const mm = String(Math.floor(sec / 60) % 60).padStart(2, "0"), ss = String(sec % 60).padStart(2, "0");
  return u ? `${u}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Test een paneel. Geeft de (eventueel bijgewerkte) sessie en de uitslag terug. */
export function test(s: Sessie, nr: PaneelNr, nu: number): { sessie: Sessie; uitslag: Uitslag } {
  if (nr !== s.opgelost + 1) return { sessie: s, uitslag: { goed: false, melding: nr <= s.opgelost ? "Dit paneel is al hersteld." : "Dit paneel is nog geblokkeerd." } };
  if (nu < s.wachtTot) return { sessie: s, uitslag: { goed: false, leeg: true, melding: "Wacht tot de schakelaar weer vrijkomt." } };
  const i = s.invoer, fout = (u: Uitslag): Sessie => (u.leeg ? s : { ...s, wachtTot: nu + POGING_NA });   // een onvolledige invoer telt niet als poging
  if (nr === 6) {
    if (!s.dienstkaart) {
      const uitslag = toetsToggle(i[6]);
      return { sessie: uitslag.goed ? { ...s, dienstkaart: true } : fout(uitslag), uitslag };
    }
    const uitslag = toetsCode(i[6].code);
    return { sessie: uitslag.goed ? { ...s, opgelost: 6, eind: nu, hersteld: { ...s.hersteld, 6: nu } } : fout(uitslag), uitslag };
  }
  const uitslag = nr === 1 ? toetsSql(i[1]) : nr === 2 ? toetsApi(i[2]) : nr === 3 ? toetsFirewall(i[3]) : nr === 4 ? toetsSonar(i[4]) : toetsMeter(i[5]);
  return { sessie: uitslag.goed ? { ...s, opgelost: nr, hersteld: { ...s.hersteld, [nr]: nu } } : fout(uitslag), uitslag };
}
