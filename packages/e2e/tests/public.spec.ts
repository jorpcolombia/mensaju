import { expect, test } from "@playwright/test";

test("la portada lleva a cada quien a su entrada", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sabes quién te escribe.");
  await expect(page.getByRole("button", { name: "Entrar como organización" })).toBeVisible();
  await page.getByRole("link", { name: "Ver mis mensajes como cliente" }).click();
  await expect(page.getByLabel("Número de teléfono")).toBeVisible();
});

test("sin sesión no se entra a las páginas del equipo ni del cliente", async ({ page }) => {
  for (const path of ["/panel", "/conversations", "/admin/organizations"]) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: "Entrar o crear usuario" })).toBeVisible();
  }
  await page.goto("/c/conversations");
  await expect(page).toHaveURL(/\/c$/);
});

test("la documentación de la API se lee sin sesión y muestra la dirección de este sitio", async ({ page, baseURL }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "API", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Documentación de la API");
  await expect(page.locator("pre").first()).toContainText(`${new URL(baseURL!).origin}/api/messages`);
});
