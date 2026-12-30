import { expect, test } from "@playwright/test";

test("ontwikkelknop vult elk paneel goed in, de ontwikkelaar test zelf", async ({ page: p }) => {
  test.setTimeout(60_000);
  await p.goto("/"); await p.getByRole("button", { name: "Start", exact: true }).click(); await p.getByRole("button", { name: "Lijstweergave" }).click();
  const d = p.locator('.host[data-open="true"]'), vul = p.getByRole("button", { name: "Vul juiste oplossing in" }), test1 = d.locator(".hendel--test");
  for (let nr = 1; nr <= 6; nr++) {
    await p.locator(".lijst button").nth(nr - 1).click(); await vul.click();
    await expect(p.getByTestId("voortgang")).toHaveText(`${nr - 1} van 6 panelen opgelost`);   // invullen alleen lost niets op
    await test1.click();
    if (nr === 6) { await expect(d.getByTestId("dienstkaart")).toContainText("Bart Bakker"); await vul.click(); await test1.click(); }
    await expect(vul).toHaveCount(0); if (nr < 6) await d.getByRole("button", { name: /Door naar paneel/ }).click();
  }
  await expect(p.getByRole("heading", { name: "Controlekamer stabiel" })).toBeVisible();
});
