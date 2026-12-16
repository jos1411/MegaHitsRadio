import { expect, test } from "@playwright/test";

// Note: full e2e requires `npx playwright install` (browsers) and either a real
// AzuraCast backend or Playwright route mocks for the BFF endpoints.

test("player page renders the shell and controls", async ({ page }) => {
  await page.route("**/api/now-playing**", (route) => route.abort());
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Mega Hits Radio", exact: true }),
  ).toBeVisible();

  const listener = page.getByRole("region", { name: "Reproductor de radio" });
  const listenButton = listener.getByRole("button", {
    name: "Escuchar en vivo",
    exact: true,
  });
  await expect(listenButton).toBeVisible();
  await expect(listenButton).toBeEnabled();

  await expect(
    listener.getByText("Información de canciones temporalmente no disponible.", { exact: true }),
  ).toBeVisible();

  const fallbackLogo = listener.getByRole("img", { name: "Logo de Mega Hits Radio" });
  await expect(fallbackLogo).toBeVisible();
  await expect.poll(() => fallbackLogo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByText("Radio por internet", { exact: true })).toHaveCount(0);
  await expect(listener.locator("span:has(+ h1)")).toHaveCount(0);
});

test("offline page renders a branded message", async ({ page }) => {
  await page.goto("/offline");

  await expect(
    page.getByRole("heading", { name: "Sin conexión" }),
  ).toBeVisible();
});
