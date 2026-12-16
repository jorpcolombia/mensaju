import { expect, test } from "@playwright/test";

test("la portada tiene una sola entrada, para personas y organizaciones", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sabes quién te escribe.");
  await page.getByRole("main").getByRole("link", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByRole("button", { name: "Entrar con Google o correo" })).toBeVisible();
});

test("la portada tiene una sección para organizaciones y otra para personas", async ({ page }) => {
  await page.goto("/");
  const sections = page.getByRole("navigation", { name: "Secciones" });

  await sections.getByRole("link", { name: "Organizaciones" }).click();
  const organizations = page.getByRole("region", { name: /^Para organizaciones/ });
  await expect(organizations.getByRole("heading", { level: 2 })).toBeInViewport();
  await organizations.getByRole("button", { name: "Crear mi organización" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.goto("/");
  await sections.getByRole("link", { name: "Personas" }).click();
  const people = page.getByRole("region", { name: /^Para personas/ });
  await expect(people.getByRole("heading", { level: 2 })).toBeInViewport();
  await people.getByRole("link", { name: "Entrar con mi teléfono" }).click();
  await expect(page.getByRole("button", { name: "Entrar con Google o correo" })).toBeVisible();
});

test("la página de precios muestra los planes y envía los datos de la empresa", async ({ page }) => {
  // Answered here: the real one sends an email.
  let failing = true;
  let sent: unknown;
  await page.route("**/api/contact/sales", async (route) => {
    sent = route.request().postDataJSON();
    if (failing) await route.fulfill({ status: 502, json: { error: "contact_not_sent" } });
    else await route.fulfill({ status: 202, json: { ok: true } });
  });

  await page.goto("/");
  await page.getByRole("navigation", { name: "Secciones" }).getByRole("link", { name: "Precios" }).click();
  await expect(page.getByRole("region", { name: "Gratis" })).toContainText(/500 contactos al mes.*100 mensajes por día.*1 cuenta por organización/s);
  const premium = page.getByRole("region", { name: "Premium" });
  await expect(premium).toContainText(/5\.000 contactos al mes.*1\.000 mensajes por día.*5 cuentas por organización/s);

  await premium.getByRole("link", { name: "Pedir Premium" }).click();
  await expect(page.getByLabel("Plan")).toHaveValue("premium");
  await page.getByRole("link", { name: "Contáctanos" }).click();
  await expect(page.getByLabel("Plan")).toHaveValue("enterprise");
  await expect(page.getByRole("heading", { name: "Cuéntanos de tu empresa" })).toBeInViewport();

  await page.getByRole("textbox", { name: "Empresa" }).fill("E2E-Clínica");
  await page.getByLabel("Tu nombre").fill("Ana");
  await page.getByLabel("Correo").fill("ana@example.com");
  await page.getByRole("button", { name: "Enviar datos" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "No pudimos enviar tus datos" })).toBeVisible();

  failing = false;
  await page.getByRole("button", { name: "Enviar datos" }).click();
  await expect(page.getByText("Recibimos tus datos.")).toBeVisible();
  expect(sent).toEqual({ plan: "enterprise", company: "E2E-Clínica", contactName: "Ana", email: "ana@example.com" });
});

test("una ONG pide su plan contando su impacto social", async ({ page }) => {
  let sent: unknown;
  await page.route("**/api/contact/sales", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ status: 202, json: { ok: true } });
  });

  await page.goto("/precios");
  await page.getByRole("link", { name: "Solicitar plan de impacto social" }).click();
  await expect(page.getByLabel("Somos una ONG u organización de impacto social")).toBeChecked();
  await page.getByRole("textbox", { name: "Empresa" }).fill("E2E-Fundación");
  await page.getByLabel("Tu nombre").fill("Ana");
  await page.getByLabel("Correo").fill("ana@example.com");
  await page.getByLabel("Tipo de organización").selectOption("foundation");
  await page.getByLabel("¿Qué impacto generan?").fill("Comedores para 300 niños.");
  await page.getByRole("button", { name: "Enviar datos" }).click();
  await expect(page.getByText("Recibimos tus datos.")).toBeVisible();
  expect(sent).toEqual({
    plan: "enterprise",
    company: "E2E-Fundación",
    contactName: "Ana",
    email: "ana@example.com",
    socialImpact: { kind: "foundation", description: "Comedores para 300 niños." },
  });
});

test("cada quien ve la página en el idioma de su navegador, o en el que elija", async ({ browser }) => {
  const context = await browser.newContext({ locale: "pt-BR", storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto("/");
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText("Você sabe quem está escrevendo.");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt");

  await page.getByRole("button", { name: "Idioma: Português" }).click();
  await page.getByRole("button", { name: "English" }).click();
  await expect(title).toHaveText("You know who's writing to you.");
  await page.reload();
  await expect(title).toHaveText("You know who's writing to you.");
  await context.close();
});

test("sin sesión no se entra a las páginas del equipo ni a los mensajes", async ({ page }) => {
  for (const path of ["/panel", "/admin/organizations"]) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: "Entrar o crear usuario" })).toBeVisible();
  }
  // Messages, of people and of teams, have one door; the old address of the customers' still leads there.
  for (const path of ["/conversations", "/c/conversations", "/c"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/entrar$/);
  }
});
