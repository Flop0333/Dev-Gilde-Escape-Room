import { expect, test } from "@playwright/test";

test("dev mode vult elk paneel goed in, een ploeg krijgt die knoppen niet", async ({ page: p }) => {
  test.setTimeout(90_000);
  await p.addInitScript(() => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) { return t.startsWith("webgl") ? null : (f as (...x: unknown[]) => unknown).call(this, t, ...a); } as typeof f; });
  const d = p.locator('.host[data-open="true"]'), vul = p.getByRole("button", { name: "Vul juiste oplossing in" }), sla = p.getByRole("button", { name: "Wachttijd overslaan" }), test1 = d.locator(".hefboom"), rij = p.locator(".lijst button");
  await p.goto("/"); await p.getByRole("button", { name: /Tsjerenkov/ }).click(); await p.getByRole("button", { name: "Doorspoelen" }).click(); await p.getByRole("button", { name: "Neem de dienst over" }).click();
  await rij.first().click(); await expect(d).toHaveCount(1); await expect(vul).toHaveCount(0); await expect(sla).toHaveCount(0); await p.keyboard.press("Escape");
  await p.getByRole("button", { name: "Opnieuw beginnen" }).click(); await p.getByRole("button", { name: "Wis en begin opnieuw" }).click();
  await p.getByRole("button", { name: /Dev mode/ }).click(); await expect(p.getByRole("heading", { level: 1 })).toHaveText("Dev mode");
  for (let nr = 1; nr <= 6; nr++) {
    await rij.nth(nr - 1).click();
    if (nr === 1) { await test1.click(); await expect(test1).toHaveAttribute("aria-disabled", "true"); await sla.click(); await expect(test1).toHaveAttribute("aria-disabled", "false"); }
    await vul.click(); await expect(p.getByTestId("voortgang")).toHaveText(`${nr - 1} van 6 panelen opgelost`);   // invullen alleen lost niets op
    await test1.click();
    if (nr === 6) { await expect(d.getByTestId("dienstkaart")).toContainText("Bart Bakker"); await vul.click(); await test1.click(); }
    await expect(vul).toHaveCount(0); if (nr < 6) await expect(d).toHaveCount(0);
  }
  await expect(p.getByRole("heading", { name: "Controlekamer stabiel" })).toBeVisible();
});
