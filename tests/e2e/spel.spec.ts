import { expect, test, type Page } from "@playwright/test";

/** De puzzels openen we via de gelijkwaardige lijst; het lopen heeft een eigen test. */
const kamer = (p: Page, nr: number) => p.locator(".lijst button").nth(nr - 1);
const dialoog = (p: Page) => p.getByRole("dialog");
const toets = (p: Page) => dialoog(p).locator(".knop--test").click();
const uitslag = (p: Page) => dialoog(p).locator(".uitslag");
const terug = (p: Page) => dialoog(p).getByRole("button", { name: /Terug naar de kamer|Naar het eindscherm/ }).click();
const start = async (p: Page) => { await p.goto("/"); await p.getByRole("button", { name: "Start", exact: true }).click(); await p.getByRole("button", { name: "Lijstweergave" }).click(); };
const optie = (p: Page, naam: string) => dialoog(p).locator(".opties label").filter({ hasText: naam });

async function los1(p: Page) { await kamer(p, 1).click(); await optie(p, "CLOSED").click(); await optie(p, "DISTINCT").click(); await toets(p); await terug(p); }
async function los2(p: Page) { await kamer(p, 2).click(); await p.getByLabel("Contractprofiel").fill("legacy_v1 "); await p.getByLabel("Veldnaam").fill("alarm_state"); await toets(p); await terug(p); }
async function los3(p: Page) { await kamer(p, 3).click(); await p.getByLabel("Bron", { exact: true }).selectOption("POMP-2"); await p.getByLabel("Bestemming", { exact: true }).selectOption("CONSOLE-03"); await p.getByLabel("Bestemmingspoort").fill("8443"); await toets(p); await terug(p); }
async function los4(p: Page) { await kamer(p, 4).click(); await p.getByLabel("Welke controle faalt?").selectOption("Coverage on New Code"); await optie(p, "Boven").click(); await toets(p); await terug(p); }
async function los5(p: Page) { await kamer(p, 5).click(); await optie(p, "#22").click(); await p.getByLabel("Welke waarde").fill("46"); await toets(p); await terug(p); }

test("volledige ronde met valstrikken, vergrendeling en eindscherm", async ({ page: p }) => {
  test.setTimeout(60_000);
  const fouten: string[] = []; p.on("pageerror", (e) => fouten.push(e.message)); p.on("console", (m) => m.type() === "error" && fouten.push(m.text()));
  await start(p);
  await expect(p.getByTestId("voortgang")).toHaveText("0 van 6 panelen opgelost");
  await expect(p.locator('.lijst button[data-status="geblokkeerd"]')).toHaveCount(5);
  await kamer(p, 2).click({ force: true }); await expect(dialoog(p)).toHaveCount(0);

  // 01: valstrik OPEN + COUNT(*) geeft ook 2
  await kamer(p, 1).click();
  await toets(p); await expect(uitslag(p)).toContainText("Proefmeting: 5");
  await optie(p, "ACK").click(); await optie(p, "CLOSED").click(); await toets(p);
  await expect(uitslag(p)).toContainText("Proefmeting: 2"); await expect(uitslag(p)).toContainText("Afgekeurd");
  await expect(p.getByTestId("voortgang")).toHaveText("0 van 6 panelen opgelost");
  await optie(p, "ACK").click(); await optie(p, "DISTINCT").click(); await toets(p);
  await expect(uitslag(p)).toContainText("Vrijgegeven"); await terug(p);
  await expect(p.getByTestId("ticker")).toHaveText("Console C-02 meldt een onbekend bericht.");
  await expect(p.locator('.lijst button[data-status="beschikbaar"]')).toHaveCount(1);

  // 02
  await kamer(p, 2).click(); await toets(p); await expect(uitslag(p)).toContainText("Vul het contractprofiel");
  await p.getByLabel("Contractprofiel").fill("LEGACY_V1"); await p.getByLabel("Veldnaam").fill("alarm_code"); await toets(p);
  await expect(uitslag(p)).toContainText("Bericht ontvangen. De status blijft leeg.");
  await p.getByLabel("Veldnaam").fill("alarm_state"); await toets(p); await terug(p);

  // 03: omgekeerde richting
  await kamer(p, 3).click(); await p.getByLabel("Bron", { exact: true }).selectOption("CONSOLE-03"); await p.getByLabel("Bestemming", { exact: true }).selectOption("POMP-2"); await p.getByLabel("Bestemmingspoort").fill("8443"); await toets(p);
  await expect(uitslag(p)).toContainText("Controleer de aansluitkaart en richting"); await dialoog(p).getByRole("button", { name: "Sluiten" }).click();
  await los3(p); await expect(p.getByTestId("ticker")).toContainText("Noodpatch wacht op vrijgave");

  // 04: dubbele test
  await kamer(p, 4).click(); await p.getByLabel("Welke controle faalt?").selectOption("Coverage on New Code"); await optie(p, "Gelijk").click(); await toets(p);
  await expect(uitslag(p)).toContainText("nog steeds ongedekt"); await optie(p, "Boven").click(); await toets(p); await terug(p);

  // 05: oude response
  await kamer(p, 5).click(); await optie(p, "#21").click(); await p.getByLabel("Welke waarde").fill("42"); await toets(p);
  await expect(uitslag(p)).toContainText("terug van 46 naar 42");
  await expect(dialoog(p).getByRole("img")).toHaveAttribute("aria-label", /42/);
  await optie(p, "#22").click(); await p.getByLabel("Welke waarde").fill("46"); await toets(p);
  await expect(dialoog(p).getByRole("img")).toHaveAttribute("aria-label", /46/); await terug(p);

  // 06: Bart pas na stap 1
  await kamer(p, 6).click(); await expect(p.getByText(/Bart/)).toHaveCount(0); await expect(p.locator("#code")).toBeDisabled();
  await p.getByLabel("Togglenaam").fill("emergency-display"); await p.getByLabel("Doelgroep").selectOption("Iedereen"); await toets(p);
  await expect(uitslag(p)).toContainText("Uitrol buiten de operatorgroep"); await expect(p.getByText(/Bart/)).toHaveCount(0);
  await p.getByLabel("Doelgroep").selectOption("Operators"); await toets(p);
  await expect(p.getByTestId("dienstkaart")).toContainText("Bart Bakker"); await expect(p.locator("#code")).toBeFocused();
  await p.locator("#code").fill("TURBINE-37"); await toets(p); await expect(uitslag(p)).toContainText("niet geaccepteerd");
  await expect(p.getByTestId("voortgang")).toHaveText("5 van 6 panelen opgelost");
  await p.locator("#code").fill("turbine-73"); await toets(p); await terug(p);

  await expect(p.getByRole("heading", { name: "Controlekamer stabiel" })).toBeVisible();
  const eindtijd = await p.getByTestId("eindtijd").textContent();
  await p.waitForTimeout(1600);
  await expect(p.locator(".klok")).toHaveText(eindtijd!);
  await p.reload(); await expect(p.getByTestId("eindtijd")).toHaveText(eindtijd!);
  expect(fouten).toEqual([]);
});

test("refresh behoudt voortgang, invoer en starttijd; reset vraagt bevestiging", async ({ page: p }) => {
  await start(p); await los1(p);
  await kamer(p, 2).click(); await p.getByLabel("Contractprofiel").fill("half werk");
  const lees = () => p.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith("ck77.sessie."))!)!));
  const voor = await lees();
  await p.reload();
  await expect(p.getByTestId("voortgang")).toHaveText("1 van 6 panelen opgelost"); await p.getByRole("button", { name: "Lijstweergave" }).click(); expect((await lees()).start).toBe(voor.start);
  await kamer(p, 2).click(); await expect(p.getByLabel("Contractprofiel")).toHaveValue("half werk"); await p.keyboard.press("Escape");
  await p.getByRole("button", { name: "Opnieuw beginnen" }).click(); await dialoog(p).getByRole("button", { name: "Verder spelen" }).click();
  await expect(p.getByTestId("voortgang")).toHaveText("1 van 6 panelen opgelost");
  await p.getByRole("button", { name: "Opnieuw beginnen" }).click(); await dialoog(p).getByRole("button", { name: "Wis en begin opnieuw" }).click();
  await expect(p.getByRole("button", { name: "Start", exact: true })).toBeVisible(); await expect(p.getByRole("button", { name: /Hervat/ })).toHaveCount(0);
  await p.getByRole("button", { name: "Start", exact: true }).click(); await expect(p.getByTestId("voortgang")).toHaveText("0 van 6 panelen opgelost");
});

test("twee ploegen in één browser hebben elk een eigen sessie", async ({ page: a, context }) => {
  await start(a); await los1(a);
  const b = await context.newPage(); await b.goto("/");
  await expect(b.getByRole("button", { name: /Hervat sessie .* \(1 van 6\)/ })).toBeVisible();
  await b.getByRole("button", { name: "Start", exact: true }).click();
  await expect(b.getByTestId("voortgang")).toHaveText("0 van 6 panelen opgelost"); await expect(a.getByTestId("voortgang")).toHaveText("1 van 6 panelen opgelost");
});

test("volledig met het toetsenbord via de lijst", async ({ page: p }) => {
  await p.goto("/"); await p.getByRole("button", { name: "Start", exact: true }).focus(); await p.keyboard.press("Enter");
  await p.getByRole("button", { name: "Lijstweergave" }).focus(); await p.keyboard.press("Enter");
  const eerste = p.locator(".lijst button").first(); await eerste.focus(); await p.keyboard.press("Enter");
  await expect(dialoog(p).getByRole("heading", { level: 2 })).toBeFocused();
  for (let i = 0; i < 25; i++) { await p.keyboard.press("Tab"); expect(await p.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest("dialog"))).toBe(true); }
  await dialoog(p).getByLabel("CLOSED").focus(); await p.keyboard.press("Space");
  await dialoog(p).getByLabel("COUNT(*)").focus(); await p.keyboard.press("ArrowDown"); await p.keyboard.press("Enter");
  await expect(uitslag(p)).toContainText("Vrijgegeven"); await expect(dialoog(p).getByRole("button", { name: "Terug naar de kamer" })).toBeFocused();
  await p.keyboard.press("Enter"); await expect(eerste).toBeFocused(); await expect(p.locator(".lijst button").nth(1)).toHaveAttribute("data-status", "beschikbaar");
});

test("kennisbank blijft ongenoemd tijdens het spel", async ({ page: p }) => {
  const schoon = async () => { expect(await p.locator("body").innerText()).not.toMatch(/kennisbank|sharepoint|zoekwoord/i); await expect(p.locator("a")).toHaveCount(0); await expect(p.getByText("Vul juiste oplossing in")).toHaveCount(0); };
  await p.goto("/"); await schoon(); await start(p); await schoon();
  for (const [nr, los] of [los1, los2, los3, los4, los5].entries()) { await kamer(p, nr + 1).click(); await schoon(); await p.keyboard.press("Escape"); await los(p); }
  await kamer(p, 6).click(); await schoon();
});

test("ontbrekende en ingestelde bijdragelink", async ({ page: p }) => {
  await p.goto("/#spelleider"); await expect(p.locator('.leider li[data-status="ontbreekt"]')).toHaveCount(1);
  await p.route("**/workshop-config.js", (r) => r.fulfill({ contentType: "text/javascript", body: 'window.WORKSHOP_CONFIG={bijdrageUrl:"https://voorbeeld.sharepoint.com/tip"}' }));
  await p.reload(); await expect(p.locator('.leider li[data-status="ingesteld"]')).toHaveCount(1);
});

test("lopen met het toetsenbord, botsen en paneel 01 openen in de kamer", async ({ page: p }) => {
  test.setTimeout(90_000); await p.setViewportSize({ width: 640, height: 480 });
  await p.goto("/"); await p.getByRole("button", { name: "Start", exact: true }).click(); await expect(p.locator(".vizier")).toBeVisible({ timeout: 40_000 });
  const plek = () => p.evaluate(() => JSON.parse(sessionStorage.getItem("ck77.plek") ?? "null")?.plek as { x: number; z: number; yaw: number });
  const loop = async (toets: string, klaar: (q: { x: number; z: number; yaw: number }) => boolean) => { await p.keyboard.down(toets); await expect.poll(async () => klaar(await plek()), { timeout: 30_000, intervals: [100] }).toBe(true); await p.keyboard.up(toets); };
  // tussen pilaar en rekenkasten door, dan links om het bureau heen
  await loop("KeyA", (q) => q.x < -2.35); await loop("KeyW", (q) => q.z < .3); await loop("KeyA", (q) => q.x < -3.3); await loop("KeyW", (q) => q.z < -2.6); await loop("KeyD", (q) => q.x > -3);
  const open = p.getByRole("button", { name: /Open paneel 01/ });
  await p.keyboard.down("ArrowUp"); await expect(open).toBeVisible({ timeout: 40_000 }); await p.waitForTimeout(1500); await p.keyboard.up("ArrowUp");
  expect((await plek()).z).toBeGreaterThan(-4.6);   // de kast houdt je tegen
  await p.keyboard.press("e"); await expect(dialoog(p).getByRole("heading", { level: 2 })).toHaveText("De alarmteller slaat op hol");
  await p.keyboard.press("Escape"); const voor = await plek(); await p.reload(); await expect(p.locator(".vizier")).toBeVisible({ timeout: 40_000 }); expect((await plek()).x).toBeCloseTo(voor.x, 0);
});

for (const [naam, width, height] of [["laptop", 1366, 768], ["tablet", 820, 1100], ["telefoon", 375, 720]] as const) {
  test(`bediening past en is bereikbaar op ${naam}`, async ({ page: p }) => {
    await p.setViewportSize({ width, height }); await start(p);
    const breed = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(await breed()).toBeLessThanOrEqual(0);
    await los1(p); await los2(p);
    await kamer(p, 3).click(); await toets(p); await expect(uitslag(p)).toContainText("Vul bron");
    expect(await dialoog(p).evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0); expect(await breed()).toBeLessThanOrEqual(0);
    await p.keyboard.press("Escape"); await los3(p); await los4(p); await los5(p);
    await expect(p.getByTestId("voortgang")).toHaveText("5 van 6 panelen opgelost");
  });
}

test("rustige variant heeft geen lopende animaties", async ({ page: p }) => {
  await p.emulateMedia({ reducedMotion: "reduce" }); await start(p); await los1(p);
  expect(await p.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
});
