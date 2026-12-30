import { expect, test, type Page } from "@playwright/test";

const kamer = (p: Page, nr: number) => p.locator(".lijst button").nth(nr - 1);
const dialoog = (p: Page) => p.getByRole("dialog");
const paneel = (p: Page) => p.locator('.host[data-open="true"]');
const toets = (p: Page) => paneel(p).locator(".hefboom").click();
const uitslag = (p: Page) => paneel(p).locator(".melding");
/** Na een goede oplossing zoomt het paneel zelf uit. */
const terug = (p: Page) => expect(paneel(p)).toHaveCount(0, { timeout: 10_000 });
/** Slaat de 20 seconden na een foute poging over; vraagt om p.clock.install(). */
const koel = async (p: Page) => { await expect(paneel(p).locator(".hefboom")).toHaveAttribute("aria-disabled", "true"); await p.clock.fastForward(20_000); await expect(paneel(p).locator(".hefboom")).toHaveAttribute("aria-disabled", "false"); };
/** Zonder WebGL valt het spel terug op een lijst met panelen. Dat houdt de puzzeltests snel; de 3D-kamer heeft eigen tests. */
const zonder3d = (p: Page) => p.addInitScript(() => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) { return t.startsWith("webgl") ? null : (f as (...x: unknown[]) => unknown).call(this, t, ...a); } as typeof f; });
/** Met rustige beelden staat de telex er meteen en is er geen binnenkomst; dat scheelt elke test een halve minuut. De echte opstart heeft een eigen test. */
const klokIn = async (p: Page, ploeg = "Kernel Paniek", rustig = false) => { await p.emulateMedia({ reducedMotion: "reduce" }); await p.getByRole("button", { name: new RegExp(ploeg) }).click(); await p.getByRole("button", { name: "Neem de dienst over" }).click(); await expect(p.locator(".telex")).toHaveCount(0); if (!rustig) await p.emulateMedia({ reducedMotion: null }); };
const start = async (p: Page, ploeg?: string) => { await zonder3d(p); await p.goto("/"); await klokIn(p, ploeg); };
const optie = (p: Page, naam: string) => paneel(p).locator(".opties label").filter({ hasText: naam });

const groep = (p: Page, groep: string, naam: string) => paneel(p).getByRole("group", { name: groep, exact: true }).locator("label").filter({ hasText: naam }).click();

async function los1(p: Page) { await kamer(p, 1).click(); await optie(p, "CLOSED").click(); await optie(p, "DISTINCT").click(); await toets(p); await terug(p); }
async function los2(p: Page) { await kamer(p, 2).click(); await p.getByLabel("Contractprofiel").fill("legacy_v1 "); await p.getByLabel("Statusveld").fill("alarm_state"); await toets(p); await terug(p); }
async function los3(p: Page) { await kamer(p, 3).click(); await groep(p, "Bron", "POMP-2"); await groep(p, "Bestemming", "CONSOLE-03"); await p.getByLabel("Poort").fill("8443"); await toets(p); await terug(p); }
async function los4(p: Page) { await kamer(p, 4).click(); await groep(p, "Falende controle", "Coverage on New Code"); await optie(p, "Boven").click(); await toets(p); await terug(p); }
async function los5(p: Page) { await kamer(p, 5).click(); await optie(p, "#22").click(); await p.getByLabel("Juiste waarde").fill("46"); await toets(p); await terug(p); }

/** Zet de lopende sessie op een aantal opgeloste panelen. */
const zetStand = async (p: Page, n: number) => { await p.evaluate((n) => { const k = Object.keys(localStorage).find((k) => k.startsWith("ck77.sessie."))!; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)!), opgelost: n })); }, n); await p.reload(); };

test("volledige ronde met valstrikken, vergrendeling en eindscherm", async ({ page: p }) => {
  test.setTimeout(120_000);
  const fouten: string[] = []; p.on("pageerror", (e) => fouten.push(e.message)); p.on("console", (m) => m.type() === "error" && !/WebGL/.test(m.text()) && fouten.push(m.text()));
  await p.clock.install(); await start(p);
  await expect(p.getByTestId("voortgang")).toHaveText("0 van 6 panelen opgelost");
  await expect(p.locator('.lijst button[data-status="geblokkeerd"]')).toHaveCount(5);
  await kamer(p, 2).click({ force: true }); await expect(paneel(p)).toHaveCount(0);

  // 01: valstrik OPEN + COUNT(*) geeft ook 2
  await kamer(p, 1).click();
  await toets(p); await expect(uitslag(p)).toContainText("Uitkomst: 5"); await koel(p);
  await optie(p, "ACK").click(); await optie(p, "CLOSED").click(); await toets(p);
  await expect(uitslag(p)).toContainText("Uitkomst: 2"); await expect(uitslag(p)).toContainText("Afgekeurd");
  await expect(p.getByTestId("voortgang")).toHaveText("0 van 6 panelen opgelost"); await koel(p);
  await optie(p, "ACK").click(); await optie(p, "DISTINCT").click(); await toets(p);
  await expect(uitslag(p)).toContainText("Vrijgegeven"); await terug(p);
  await expect(p.getByTestId("ticker")).toHaveText("Console C-02 meldt een onbekend bericht.");
  await expect(p.locator('.lijst button[data-status="beschikbaar"]')).toHaveCount(1);

  // 02
  await kamer(p, 2).click(); await toets(p); await expect(uitslag(p)).toContainText("Vul het contractprofiel");
  await p.getByLabel("Contractprofiel").fill("LEGACY_V1"); await p.getByLabel("Statusveld").fill("alarm_code"); await toets(p);
  await expect(uitslag(p)).toContainText("Bericht ontvangen. De status blijft leeg."); await koel(p);
  await p.getByLabel("Statusveld").fill("alarm_state"); await toets(p); await terug(p);

  // 03: omgekeerde richting
  await kamer(p, 3).click(); await groep(p, "Bron", "CONSOLE-03"); await groep(p, "Bestemming", "POMP-2"); await p.getByLabel("Poort").fill("8443"); await toets(p);
  await expect(uitslag(p)).toContainText("De bedoelde pomp blijft onbereikbaar"); await koel(p); await p.getByRole("button", { name: /Stap terug/ }).click();
  await los3(p); await expect(p.getByTestId("ticker")).toContainText("Noodpatch wacht op vrijgave");

  // 04: dubbele test
  await kamer(p, 4).click(); await groep(p, "Falende controle", "Coverage on New Code"); await optie(p, "Gelijk").click(); await toets(p);
  await expect(uitslag(p)).toContainText("quality gate blijft rood"); await koel(p); await optie(p, "Boven").click(); await toets(p); await terug(p);

  // 05: oude response
  await kamer(p, 5).click(); await optie(p, "#21").click(); await p.getByLabel("Juiste waarde").fill("42"); await toets(p);
  await expect(uitslag(p)).toContainText("terug van 46 naar 42");
  await expect(paneel(p).locator(".drukmeter [role=img]")).toHaveAttribute("aria-label", /42/); await koel(p);
  await optie(p, "#22").click(); await p.getByLabel("Juiste waarde").fill("46"); await toets(p);
  await expect(paneel(p).locator(".drukmeter [role=img]")).toHaveAttribute("aria-label", /46/); await terug(p);

  // 06: Bart pas na stap 1
  await kamer(p, 6).click(); await expect(p.getByText(/Bart/)).toHaveCount(0); await expect(p.locator("#code")).toBeDisabled();
  await p.getByLabel("Togglenaam").fill("emergency-display"); await groep(p, "Doelgroep", "Iedereen"); await toets(p);
  await expect(uitslag(p)).toContainText("noodweergave blijft donker"); await expect(p.getByText(/Bart/)).toHaveCount(0); await koel(p);
  await groep(p, "Doelgroep", "Operators"); await toets(p);
  await expect(p.getByTestId("dienstkaart")).toContainText("Bart Bakker"); await expect(p.locator("#code")).toBeFocused();
  await expect(paneel(p).locator(".hefboom i")).toHaveAttribute("data-aan", "false");   // de schakelaar veert eerst terug
  await p.locator("#code").fill("TURBINE-37"); await toets(p); await expect(uitslag(p)).toContainText("niet geaccepteerd");
  await expect(p.getByTestId("voortgang")).toHaveText("5 van 6 panelen opgelost"); await koel(p);
  await p.locator("#code").fill("turbine-73"); await toets(p); await expect(dialoog(p)).toHaveCount(0);

  await expect(p.getByRole("heading", { name: "Controlekamer stabiel" })).toBeVisible({ timeout: 10_000 });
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
  await expect(p.getByTestId("voortgang")).toHaveText("1 van 6 panelen opgelost"); expect((await lees()).start).toBe(voor.start);
  await kamer(p, 2).click(); await expect(p.getByLabel("Contractprofiel")).toHaveValue("half werk"); await p.keyboard.press("Escape");
  await p.getByRole("button", { name: "Opnieuw beginnen" }).click(); await dialoog(p).getByRole("button", { name: "Verder spelen" }).click();
  await expect(p.getByTestId("voortgang")).toHaveText("1 van 6 panelen opgelost");
  await p.getByRole("button", { name: "Opnieuw beginnen" }).click(); await dialoog(p).getByRole("button", { name: "Wis en begin opnieuw" }).click();
  await expect(p.getByText("Pak de kaart van jullie ploeg")).toBeVisible(); await expect(p.getByText(/Bezig/)).toHaveCount(0);
  await klokIn(p); await expect(p.getByTestId("voortgang")).toHaveText("0 van 6 panelen opgelost");
});

test("twee ploegen in één browser hebben elk een eigen sessie", async ({ page: a, context }) => {
  await start(a); await los1(a);
  const b = await context.newPage(); await zonder3d(b); await b.goto("/");
  await b.getByRole("button", { name: /Kernel Paniek.*Bezig, 1 van 6/ }).click(); await expect(b.getByRole("button", { name: "Hervat dienst, 1 van 6" })).toBeVisible(); await b.getByRole("button", { name: "Andere kaart" }).click();
  await klokIn(b, "Nul Becquerel"); await expect(b.getByRole("heading", { level: 1 })).toHaveText("Nul Becquerel");
  await expect(b.getByTestId("voortgang")).toHaveText("0 van 6 panelen opgelost"); await expect(a.getByTestId("voortgang")).toHaveText("1 van 6 panelen opgelost");
});

test("volledig met het toetsenbord via de lijst", async ({ page: p }) => {
  await zonder3d(p); await p.emulateMedia({ reducedMotion: "reduce" }); await p.goto("/"); await p.getByRole("button", { name: /De Geigertikkers/ }).focus(); await p.keyboard.press("Enter");
  await expect(p.getByRole("button", { name: "Neem de dienst over" })).toBeFocused(); await p.keyboard.press("Enter"); await expect(p.locator(".telex")).toHaveCount(0); await p.emulateMedia({ reducedMotion: null });
  const eerste = p.locator(".lijst button").first(); await eerste.focus(); await p.keyboard.press("Enter");
  await expect(paneel(p).getByRole("heading", { level: 2 })).toBeFocused();
  await p.keyboard.press("Escape"); await expect(paneel(p)).toHaveCount(0); await expect(eerste).toBeFocused(); await p.keyboard.press("Enter");
  await paneel(p).getByLabel("CLOSED").focus(); await p.keyboard.press("Space");
  await paneel(p).getByLabel("COUNT(*)").focus(); await p.keyboard.press("ArrowDown"); await p.keyboard.press("Enter");
  await expect(uitslag(p)).toContainText("Vrijgegeven"); await expect(p.locator(".lijst button").nth(1)).toBeFocused(); await expect(p.locator(".lijst button").nth(1)).toHaveAttribute("data-status", "beschikbaar");
});

test("kennisbank blijft ongenoemd tijdens het spel", async ({ page: p }) => {
  test.setTimeout(75_000);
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

test("ronddraaien, wegwijzer volgen, inzoomen en doorgaan in de kamer", async ({ page: p }) => {
  test.setTimeout(90_000); await p.setViewportSize({ width: 1100, height: 640 }); await p.emulateMedia({ reducedMotion: "reduce" });
  await p.clock.install(); await p.goto("/"); await klokIn(p, undefined, true);
  const open = (nr: string) => p.getByRole("button", { name: new RegExp(`Open paneel ${nr}`) }), wijzer = p.locator(".wijzer");
  await expect(open("01")).toBeVisible({ timeout: 40_000 }); await expect(wijzer).toHaveCount(0);   // je begint voor paneel 01
  const plek = () => p.evaluate(() => JSON.parse(sessionStorage.getItem("ck77.plek") ?? "null")?.plek as { x: number; z: number });
  await p.keyboard.down("ArrowRight"); await expect(wijzer).toContainText("Paneel 01", { timeout: 20_000 }); await p.keyboard.up("ArrowRight");
  await wijzer.click(); await expect(open("01")).toBeVisible({ timeout: 20_000 }); await expect(wijzer).toHaveCount(0);
  await p.keyboard.down("KeyW"); await p.waitForTimeout(3000); await p.keyboard.up("KeyW"); await p.waitForTimeout(900);
  const q = await plek(); expect(Math.hypot(q.x, q.z)).toBeGreaterThan(.3); expect(Math.hypot(q.x, q.z)).toBeLessThan(2.41);   // je loopt niet door de lessenaars
  await p.keyboard.press("e"); await expect(paneel(p).getByRole("heading", { level: 2 })).toContainText("De alarmteller slaat op hol"); await expect(dialoog(p)).toHaveCount(0); await expect(p.locator(".kamer__doek")).toBeVisible();
  await expect(p.locator(".kamer__panelen .host[data-open=true]")).toHaveCount(1);   // het vlak zit op de 3D-console
  // de messchakelaar slaat dicht en veert terug na een foute poging; bij de goede oplossing blijft hij dicht
  const hef = paneel(p).locator(".hefboom i"); await toets(p); await expect(uitslag(p)).toContainText("Afgekeurd"); await expect(hef).toHaveAttribute("data-aan", "false"); await koel(p);
  await optie(p, "CLOSED").click(); await optie(p, "DISTINCT").click(); await expect(paneel(p).locator('.tuimel i[data-aan="true"]')).toHaveCount(2); await toets(p);
  // tijdens de animatie, het uitzoomen en het draaien doet geen enkele toets of klik iets
  await expect(paneel(p).locator(".merkteken")).toContainText("Kernel Paniek", { timeout: 15_000 }); await expect(p.locator(".app")).toHaveAttribute("data-bezet", "true"); await p.keyboard.press("Escape"); await p.waitForTimeout(200); await expect(paneel(p)).toHaveCount(1);
  await expect(paneel(p)).toHaveCount(0, { timeout: 20_000 }); await p.keyboard.press("e"); await expect(p.locator(".app")).toHaveAttribute("data-bezet", "false", { timeout: 20_000 }); await expect(paneel(p)).toHaveCount(0);
  await expect(open("02")).toBeVisible({ timeout: 20_000 });
  // klikken op een paneel zoomt ook in
  await p.locator(".kamer__doek").click({ position: { x: 550, y: 200 } }); await expect(paneel(p).getByRole("heading", { level: 2 })).toContainText("De oude console");
});

test("hintknop komt vijf minuten na openen vrij en overleeft een refresh", async ({ page: p }) => {
  await p.clock.install(); await start(p); await kamer(p, 1).click();
  const hint = paneel(p).locator(".hintknop");
  await expect(hint).toHaveAttribute("aria-disabled", "true"); await expect(hint).toContainText(/0[45]:\d\d/); await hint.click({ force: true }); await expect(uitslag(p)).toBeEmpty();
  await p.clock.fastForward("04:00"); await expect(hint).toHaveAttribute("aria-disabled", "true");
  await p.reload(); await kamer(p, 1).click(); await expect(hint).toContainText(/00:\d\d|01:00/);
  await p.clock.fastForward("01:05"); await expect(hint).toHaveAttribute("aria-disabled", "false"); await hint.click();
  await expect(uitslag(p)).toContainText("Hint 1"); await hint.click(); await expect(uitslag(p)).toContainText("Hint 2"); await expect(dialoog(p)).toHaveCount(0);
});

for (const [naam, width, height] of [["laptop", 1366, 768], ["tablet", 820, 1100], ["telefoon", 375, 720]] as const) {
  test(`bediening past en is bereikbaar op ${naam}`, async ({ page: p }) => {
    test.setTimeout(75_000);
    await p.setViewportSize({ width, height }); await start(p);
    const breed = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(await breed()).toBeLessThanOrEqual(0);
    await los1(p); await los2(p);
    await kamer(p, 3).click(); await toets(p); await expect(uitslag(p)).toContainText("Vul bron");
    expect(await paneel(p).evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0); expect(await breed()).toBeLessThanOrEqual(0);
    await p.keyboard.press("Escape"); await los3(p); await los4(p); await los5(p);
    await expect(p.getByTestId("voortgang")).toHaveText("5 van 6 panelen opgelost");
  });
}

test("elk paneel past volledig op de console, zonder afsnijden of overlap", async ({ page: p }) => {
  test.setTimeout(90_000); await p.setViewportSize({ width: 1280, height: 660 }); await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto("/"); await klokIn(p); await expect(p.getByRole("button", { name: /Open paneel 01/ })).toBeVisible({ timeout: 40_000 });
  await zetStand(p, 5); await expect(p.getByRole("button", { name: /paneel 0/ }).first()).toBeVisible({ timeout: 40_000 });
  // De verborgen vlakken hebben dezelfde maat, dus alle zes zijn in één keer te meten.
  const over = await p.locator(".plaat").evaluateAll((l) => l.map((e) => { const v = e.querySelector(".plaat__voet") as HTMLElement | null, k = [...e.querySelectorAll<HTMLElement>(".plaat__meting, .plaat__velden")];
    const onder = (x: HTMLElement) => Math.max(0, ...[...x.children].filter((c) => !c.classList.contains("onzichtbaar")).map((c) => (c as HTMLElement).offsetTop + (c as HTMLElement).offsetHeight)); const hef = e.querySelector(".hefboom") as HTMLElement | null; return Math.max(e.scrollHeight - e.clientHeight, (hef ? hef.offsetTop + hef.offsetHeight : 0) - e.offsetTop - e.offsetHeight, ...k.map((x) => onder(x) - (v?.offsetTop ?? 9999))); }));
  expect(over).toHaveLength(6); for (const o of over) expect(o).toBeLessThanOrEqual(0);
});

test("rustige variant heeft geen lopende animaties", async ({ page: p }) => {
  await p.emulateMedia({ reducedMotion: "reduce" }); await start(p); await los1(p);
  expect(await p.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length)).toBe(0);
});

test("na een foute poging twintig seconden wachten, ook na een refresh", async ({ page: p }) => {
  await p.clock.install(); await start(p); await kamer(p, 1).click(); const hef = paneel(p).locator(".hefboom");
  await toets(p); await expect(uitslag(p)).toContainText("Uitkomst: 5"); await expect(hef).toContainText(/Opnieuw over (20|19|18) s/);
  await optie(p, "CLOSED").click(); await optie(p, "DISTINCT").click(); await hef.click({ force: true }); await p.clock.fastForward(5000); await expect(p.getByTestId("voortgang")).toHaveText("0 van 6 panelen opgelost");
  await p.reload(); await kamer(p, 1).click(); await expect(hef).toHaveAttribute("aria-disabled", "true");
  await p.clock.fastForward(16_000); await expect(hef).toHaveAttribute("aria-disabled", "false"); await toets(p); await terug(p); await expect(p.getByTestId("voortgang")).toHaveText("1 van 6 panelen opgelost");
  // onvolledig invullen kost geen wachttijd, en een opgelost paneel blijft open als je het terugkijkt
  await kamer(p, 2).click(); await toets(p); await expect(uitslag(p)).toContainText("Vul het contractprofiel"); await expect(hef).toHaveAttribute("aria-disabled", "false"); await p.keyboard.press("Escape");
  await kamer(p, 1).click(); await p.clock.fastForward(5000); await p.waitForTimeout(300); await expect(paneel(p)).toHaveCount(1); await paneel(p).getByRole("button", { name: "Terug naar de kamer" }).click(); await terug(p);
});

test("een geblokkeerd paneel noemt niet welk paneel eerst moet", async ({ page: p }) => { await start(p); await expect(p.getByText(/Herstel eerst/)).toHaveCount(0); });

test("opstart: tien ploegen, een telex op naam en een sleutel voor dev mode", async ({ page: p }) => {
  await zonder3d(p); await p.goto("/"); await expect(p.locator(".rek button")).toHaveCount(10); await expect(p.getByRole("button", { name: /Dev mode/ })).toBeVisible(); await expect(p.locator(".klok")).toHaveCount(0);
  await p.getByRole("button", { name: /Halfwaardetijd/ }).click(); await expect(p.locator(".gleuf .stempel")).toContainText("Ingeklokt"); await expect(p.getByRole("heading", { level: 1 })).toHaveText("Telex voor Halfwaardetijd");
  // het bericht is niet over te slaan; de knop komt pas als alles er staat
  test.setTimeout(75_000); await expect(p.locator(".telex button")).toHaveCount(0); await expect(p.locator(".telex__papier")).toContainText("WIJ ZIJN RODE RUIS.", { timeout: 25_000 }); await expect(p.locator(".telex button")).toHaveCount(0);
  const knop = p.locator(".telex button"); await expect(knop).toHaveAccessibleName("Neem de dienst over", { timeout: 30_000 }); await expect(p.locator(".telex__papier")).toContainText("zodra jullie de dienst overnemen."); await expect(knop).toBeFocused(); await p.keyboard.press("Enter");
  await expect(p.locator(".klok")).toHaveText(/00:0\d/); await expect(p.getByRole("button", { name: "Lijstweergave" })).toHaveCount(0);
});

test("binnenkomst: alle zes consoles in beeld, niets reageert en de klok begint daarna", async ({ page: p }) => {
  test.setTimeout(100_000); await p.setViewportSize({ width: 700, height: 420 });
  await p.goto("/"); await expect(p.locator(".kamer__melding")).toHaveCount(0, { timeout: 40_000 });
  await p.emulateMedia({ reducedMotion: "reduce" }); await p.getByRole("button", { name: /Kernel Paniek/ }).click(); await expect(p.locator(".dienstknop")).toBeVisible(); await p.emulateMedia({ reducedMotion: null });
  // onthoud welke letters oplichten, los van hoe snel de testcomputer tekent
  await p.evaluate(() => { const w = window as unknown as { gezien: Set<string> }; w.gezien = new Set(); new MutationObserver((l) => l.forEach((m) => { const e = m.target as HTMLElement; if (e.matches(".gijzel[data-raak]")) w.gezien.add(e.dataset.nr!); })).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-raak"] }); });
  await p.locator(".dienstknop").click(); await expect(p.locator(".app--intro")).toHaveCount(1); const t0 = Date.now();
  await expect(p.locator(".app")).toHaveAttribute("data-bezet", "true"); await expect(p.locator(".gijzel")).toHaveCount(6); await p.keyboard.press("e"); await p.keyboard.press("Escape"); await p.locator(".kamer__doek").click({ force: true, position: { x: 350, y: 150 } }); await expect(paneel(p)).toHaveCount(0);
  await expect(p.locator(".app--intro")).toHaveCount(0, { timeout: 40_000 }); expect(Date.now() - t0).toBeGreaterThan(8_000);
  expect(await p.evaluate(() => [...(window as unknown as { gezien: Set<string> }).gezien].length)).toBe(6); await expect(p.locator(".gijzel")).toHaveCount(0);
  await expect(p.locator(".klok")).toHaveText(/00:0[0-3]/); await expect(p.locator(".app")).toHaveAttribute("data-bezet", "false"); await expect(p.getByRole("button", { name: /Open paneel 01/ })).toBeVisible({ timeout: 10_000 });
});
