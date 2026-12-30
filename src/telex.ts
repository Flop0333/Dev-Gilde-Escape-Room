export interface Regel { t: string; kop?: boolean; rood?: boolean; /** Extra wachttijd na de regel, gemeten in tekens. */ pauze?: number }

/** Het openingsbericht. Bevat bewust geen aanwijzingen voor de puzzels. */
export const telex = (ploeg: string): Regel[] => [
  { t: `AAN ${ploeg.toUpperCase()}`, kop: true }, { t: "VAN DE DAGPLOEG, CENTRALE 1977", kop: true, pauze: 16 }, { t: "" },
  { t: "Rustige dag gehad. De kern gloeit netjes blauw." }, { t: "De koffie is van vanochtend. Niet meer drinken." }, { t: "Verder niets bijzonders te mel", pauze: 26 }, { t: "", pauze: 4 },
  { t: "GOEDENAVOND, NACHTPLOEG.", rood: true, pauze: 22 }, { t: "WIJ ZIJN RODE RUIS.", rood: true, pauze: 18 }, { t: "ZES VAN JULLIE SYSTEMEN LUISTEREN NU NAAR ONS.", rood: true, pauze: 18 }, { t: "PAK ER EEN TERUG, EN DE KAMER ZAL HET VOELEN.", rood: true, pauze: 30 }, { t: "", pauze: 4 },
  { t: "DIENSTBEVEL", kop: true }, { t: "Herstel de zes panelen, één voor één." }, { t: "Zoek zelf uit hoe. Praat met elkaar en kijk ook" }, { t: "buiten het scherm goed om je heen." }, { t: "Na een foute poging ligt de schakelaar 20 seconden stil." }, { t: "De klok loopt zodra jullie de dienst overnemen.", pauze: 14 },
];
