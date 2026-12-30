import { describe, expect, it } from "vitest";
import { statusVan } from "../../src/config";
import { PANELEN, statusVanPaneel, type PaneelNr } from "../../src/spel/panelen";
import { HINT_NA, hintsVoor, wachttijd } from "../../src/spel/hints";
import { klok, nieuweSessie, opende, test as toets, verstreken, type Sessie } from "../../src/spel/sessie";
import { ALARMSTATUSSEN, CONTROLES, DOELGROEPEN, telAlarmen, TELMETHODEN, TESTKAARTEN, toetsApi, toetsCode, toetsFirewall, toetsMeter, toetsSonar, toetsSql, toetsToggle, type AlarmStatus } from "../../src/spel/validatie";

const deelverzamelingen = [0, 1, 2, 3, 4, 5, 6, 7].map((m) => ALARMSTATUSSEN.filter((_, i) => m & (1 << i)));

describe("01 SQL", () => {
  it("begint op de foute stand met vijf alarmen", () => expect(telAlarmen(["OPEN", "ACK", "CLOSED"], "COUNT(*)")).toBe(5));
  it("keurt van alle zestien combinaties er precies één goed", () => {
    const goed = deelverzamelingen.flatMap((s) => TELMETHODEN.map((methode) => ({ s, methode }))).filter(({ s, methode }) => toetsSql({ statussen: s, methode }).goed);
    expect(goed).toEqual([{ s: ["OPEN", "ACK"], methode: "COUNT(DISTINCT alarm_id)" }]);
  });
  it("trapt niet in de valstrik OPEN met COUNT(*)", () => {
    const u = toetsSql({ statussen: ["OPEN"], methode: "COUNT(*)" });
    expect(u.aantal).toBe(2); expect(u.goed).toBe(false); expect(u.melding).toBe("Uitkomst: 2. Deze meting klopt niet.");
  });
  it("is ongevoelig voor de volgorde van statussen", () => expect(toetsSql({ statussen: ["ACK", "OPEN"] as AlarmStatus[], methode: "COUNT(DISTINCT alarm_id)" }).goed).toBe(true));
});

describe("02 tot en met 06", () => {
  it("API: alleen LEGACY_V1 met alarm_state", () => {
    expect(toetsApi({ profiel: " legacy_v1 ", veld: "ALARM_STATE " }).goed).toBe(true);
    for (const [profiel, veld] of [["LEGACY_V1", "alarm_code"], ["LEGACY_V1", "state"], ["STANDARD_V2", "state"], ["STANDARD_V2", "alarm_state"]]) {
      const u = toetsApi({ profiel, veld }); expect(u.goed).toBe(false); expect(u.melding).toContain("Bericht ontvangen. De status blijft leeg.");
    }
  });
  it("Firewall: alleen POMP-2 naar CONSOLE-03 op 8443", () => {
    const namen = ["POMP-1", "POMP-2", "CONSOLE-03"];
    const goed = namen.flatMap((bron) => namen.flatMap((bestemming) => ["8443", "443"].map((poort) => ({ bron, bestemming, poort })))).filter((i) => toetsFirewall(i).goed);
    expect(goed).toEqual([{ bron: "POMP-2", bestemming: "CONSOLE-03", poort: "8443" }]);
  });
  it("SonarCloud: alleen dekking met de ontbrekende test", () => {
    const goed = CONTROLES.flatMap((controle) => TESTKAARTEN.map((test) => ({ controle, test }))).filter((i) => toetsSonar(i).goed);
    expect(goed).toEqual([{ controle: "Coverage on New Code", test: "Boven de limiet" }]);
    expect(toetsSonar({ controle: "Coverage on New Code", test: "Onder de limiet" }).melding).toBe("De nieuwe test is groen. De quality gate blijft rood.");
  });
  it("Meter: alleen #22 met 46", () => {
    const goed = ["#21", "#22"].flatMap((verzoek) => ["42", "46"].map((waarde) => ({ verzoek, waarde }))).filter((i) => toetsMeter(i).goed);
    expect(goed).toEqual([{ verzoek: "#22", waarde: "46" }]);
  });
  it("Toggle: alleen emergency-display voor Operators", () => {
    const goed = ["emergency-display", "emergency-display-preview"].flatMap((toggle) => DOELGROEPEN.map((doelgroep) => ({ toggle, doelgroep, code: "" }))).filter((i) => toetsToggle(i).goed);
    expect(goed).toEqual([{ toggle: "emergency-display", doelgroep: "Operators", code: "" }]);
    expect(toetsToggle({ toggle: "emergency-display", doelgroep: "Iedereen", code: "" }).melding).toBe("De noodweergave blijft donker.");
  });
  it("Code: alleen TURBINE-73", () => { expect(toetsCode(" turbine-73 ").goed).toBe(true); expect(toetsCode("TURBINE-37").goed).toBe(false); });
});

describe("sessie", () => {
  const GOED: Sessie["invoer"] = { 1: { statussen: ["OPEN", "ACK"], methode: "COUNT(DISTINCT alarm_id)" }, 2: { profiel: "LEGACY_V1", veld: "alarm_state" }, 3: { bron: "POMP-2", bestemming: "CONSOLE-03", poort: "8443" }, 4: { controle: "Coverage on New Code", test: "Boven de limiet" }, 5: { verzoek: "#22", waarde: "46" }, 6: { toggle: "emergency-display", doelgroep: "Operators", code: "TURBINE-73" } };
  it("weigert een geblokkeerd paneel, ook met de juiste invoer", () => {
    const s = { ...nieuweSessie("T", 0), invoer: GOED };
    for (const nr of [2, 3, 4, 5, 6] as PaneelNr[]) { const r = toets(s, nr, 1); expect(r.uitslag.goed).toBe(false); expect(r.sessie).toBe(s); }
  });
  it("opent steeds uitsluitend het volgende paneel en bevriest de eindtijd", () => {
    let s: Sessie = { ...nieuweSessie("T", 1000), invoer: GOED };
    for (const nr of [1, 2, 3, 4, 5] as PaneelNr[]) {
      s = toets(s, nr, 2000).sessie;
      expect(PANELEN.map((p) => statusVanPaneel(p.nr, s.opgelost)).filter((x) => x === "beschikbaar")).toHaveLength(1);
      expect(statusVanPaneel((nr + 1) as PaneelNr, s.opgelost)).toBe("beschikbaar");
    }
    s = toets(s, 6, 3000).sessie; expect(s.dienstkaart).toBe(true); expect(s.eind).toBeNull(); expect(s.opgelost).toBe(5);
    s = toets(s, 6, 61_000).sessie; expect(s.opgelost).toBe(6); expect(verstreken(s, 9e9)).toBe(60_000);
  });
  it("laat na een foute poging twintig seconden wachten", () => {
    let s = nieuweSessie("T", 0); s = toets(s, 1, 1000).sessie; expect(s.wachtTot).toBe(21_000); s = { ...s, invoer: GOED };
    const vroeg = toets(s, 1, 20_999); expect(vroeg.uitslag.goed).toBe(false); expect(vroeg.sessie).toBe(s); expect(toets(s, 1, 21_000).sessie.opgelost).toBe(1);
    const leeg = { ...nieuweSessie("T", 0), opgelost: 1 as const }; expect(toets(leeg, 2, 1000).sessie.wachtTot).toBe(0);
  });
  it("toont de klok ook na een uur", () => { expect(klok(61_000)).toBe("01:01"); expect(klok(3_661_000)).toBe("1:01:01"); });
});

it("herkent ontbrekende en ongeldige adressen", () => {
  expect(statusVan("")).toBe("ontbreekt"); expect(statusVan(undefined)).toBe("ontbreekt"); expect(statusVan("javascript:alert(1)")).toBe("ongeldig"); expect(statusVan("https://voorbeeld.sharepoint.com/sites/x")).toBe("ingesteld");
});

describe("hints", () => {
  it("komen vijf minuten na de eerste keer openen, ook als het paneel opnieuw wordt geopend", () => {
    let s = nieuweSessie("T", 0); expect(wachttijd(1, s, 9e9)).toBe(HINT_NA);
    s = opende(s, 1, 10_000); s = opende(s, 1, 200_000);
    expect(wachttijd(1, s, 10_000)).toBe(300_000); expect(wachttijd(1, s, 309_999)).toBe(1); expect(wachttijd(1, s, 310_000)).toBe(0); expect(wachttijd(2, s, 310_000)).toBe(HINT_NA);
  });
  it("verklappen geen kennisbank, geen Bart en geen antwoord", () => {
    const s = nieuweSessie("T", 0), alle = [...PANELEN.flatMap((p) => hintsVoor(p.nr, s)), ...hintsVoor(6, { ...s, dienstkaart: true })];
    expect(alle).toHaveLength(13); expect(alle.join(" ")).not.toMatch(/kennisbank|sharepoint|Bart|TURBINE|LEGACY_V1|emergency|DISTINCT|POMP-2|8443|Operators|#22|46/i);
  });
});
