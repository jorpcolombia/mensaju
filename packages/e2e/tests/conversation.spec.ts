import { clerk } from "@clerk/testing/playwright";
import { expect, test, type Page } from "@playwright/test";
import { cleanUp, disconnect, E2E_PREFIX } from "../cleanup.js";
import { openAsCustomer } from "../customer.js";
import { env } from "../env.js";

// 1x1 PNG.
const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

/** A message in the open thread, not its preview in the inbox. Fails if it shows up twice. */
const bubble = (page: Page, text: string) => page.locator("li.burbuja").filter({ hasText: text });

async function send(page: Page, text: string) {
  // Enter does nothing while the previous message is going out (the button reads "Enviando").
  await expect(page.getByRole("button", { name: "Enviar", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Mensaje", exact: true }).fill(text);
  await page.getByRole("textbox", { name: "Mensaje", exact: true }).press("Enter");
}

test.beforeAll(cleanUp);
test.afterAll(async () => {
  await cleanUp();
  await disconnect();
});

/**
 * Avoids the steps that send real email (invites, verification requests) and reaches the
 * customer by document, the only identifier that triggers no SMS or email.
 */
test("una organización y un cliente conversan en tiempo real", async ({ page, browser }) => {
  const runId = Date.now();
  const orgName = `${E2E_PREFIX}Organización ${runId}`;

  await test.step("el equipo entra y crea una organización con una cuenta", async () => {
    await page.goto("/");
    await clerk.signIn({ page, emailAddress: env.userEmail });
    await page.goto("/panel");
    await page.getByLabel("Nombre de la nueva organización").fill(orgName);
    await page.getByRole("button", { name: "Crear organización" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(orgName);

    await page.getByLabel("Nombre de la nueva cuenta").fill("Soporte E2E");
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page.getByRole("link", { name: "Administrar Soporte E2E" })).toBeVisible();
  });

  const customerId = await test.step("el equipo le escribe a un cliente nuevo", async () => {
    await page.goto("/conversations");
    await page.getByRole("button", { name: "Escribir" }).click();
    await page.getByLabel("Desde la cuenta").selectOption({ label: "Soporte E2E" });
    await page.getByLabel("Buscar al cliente por").selectOption("govId");
    await page.getByLabel("Documento del cliente").fill(`${E2E_PREFIX}${runId}`);
    await page.locator("form.nuevo").getByLabel("Mensaje").fill("Hola, tu pedido ya salió.");
    await page.getByRole("button", { name: "Enviar mensaje" }).click();
    await page.waitForURL(/\/conversations\/[0-9a-f]{24}$/);
    await expect(bubble(page, "Hola, tu pedido ya salió.").locator(".pie")).toContainText("Enviado");

    const conversationId = page.url().split("/").pop();
    return page.evaluate(async (id) => {
      const token = await window.Clerk.session?.getToken();
      const res = await fetch("/api/conversations", { headers: { Authorization: `Bearer ${token}` } });
      const { conversations } = (await res.json()) as { conversations: { id: string; customerId: string }[] };
      return conversations.find((c) => c.id === id)!.customerId;
    }, conversationId);
  });

  const customer = await openAsCustomer(browser, customerId);

  await test.step("el cliente lo recibe y el equipo lo ve leído", async () => {
    await customer.goto("/c/conversations");
    await customer.getByRole("link", { name: /Soporte E2E/ }).click();
    await expect(bubble(customer, "Hola, tu pedido ya salió.")).toBeVisible();
    await expect(bubble(page, "Hola, tu pedido ya salió.").locator(".pie")).toContainText("Leído");
  });

  await test.step("la respuesta llega sin recargar", async () => {
    await send(customer, "¡Gracias! ¿A qué hora llega?");
    await expect(bubble(page, "¡Gracias! ¿A qué hora llega?")).toBeVisible();
    await send(page, "Entre 9 y 12.");
    await expect(bubble(customer, "Entre 9 y 12.")).toBeVisible();
  });

  await test.step("lo que se escribe mientras sale un mensaje no se pierde", async () => {
    const box = page.getByRole("textbox", { name: "Mensaje", exact: true });
    // Hold the send until the next message is being typed.
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/api/messages", async (route) => {
      await held;
      await route.continue();
    });
    await send(page, "Ya casi llega.");
    await box.fill("Ya casi llega. Te aviso.");
    release();
    await expect(bubble(customer, "Ya casi llega.")).toBeVisible();
    await expect(box).toHaveValue(" Te aviso.");
    await page.unroute("**/api/messages");
    await box.fill("");
  });

  await test.step("una foto se sube y el cliente la ve", async () => {
    await page.locator('input[type="file"]').setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: PIXEL });
    await expect(page.getByRole("button", { name: "Quitar foto.png" })).toBeVisible();
    await page.getByRole("button", { name: "Enviar", exact: true }).click();
    const photo = customer.getByRole("img", { name: /Imagen adjunta/ });
    await expect(photo).toBeAttached();
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1);
  });

  await customer.context().close();
});
