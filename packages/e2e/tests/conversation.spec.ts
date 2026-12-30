import { clerk } from "@clerk/testing/playwright";
import { expect, test, type Page } from "@playwright/test";
import { addReport, cleanUp, disconnect, E2E_PREFIX, setPremium } from "../cleanup.js";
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
  // Up to about four minutes on a computer doing little else.
  test.setTimeout(360_000);
  const runId = Date.now();
  const orgName = `${E2E_PREFIX}Organización ${runId}`;

  await test.step("el equipo entra y crea una organización con una cuenta", async () => {
    await page.goto("/");
    await clerk.signIn({ page, emailAddress: env.userEmail });
    await page.goto("/panel");
    await page.getByLabel("Nombre de la nueva organización").fill(orgName);
    await page.getByRole("button", { name: "Crear organización" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(orgName);
    // It starts with an account of its own name.
    await expect(page.getByRole("link", { name: `Configuración de la cuenta ${orgName}` })).toBeVisible();

    await page.getByLabel("Nombre de la nueva cuenta").fill("Soporte E2E");
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Tu plan no permite más cuentas" })).toBeVisible();
    await setPremium(orgName);
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page.getByRole("link", { name: "Configuración de la cuenta Soporte E2E" })).toBeVisible();
  });

  await test.step("la foto de la organización la usan sus cuentas hasta que tengan una propia", async () => {
    const photo = { name: "logo.png", mimeType: "image/png", buffer: PIXEL };
    const shown = page.locator(".foto img");
    const loaded = () => shown.evaluate((img: HTMLImageElement) => img.naturalWidth);
    const sections = page.getByRole("navigation", { name: "Configuración" });
    await sections.getByRole("link", { name: "Perfil" }).click();
    // Unsaved edits must survive the upload.
    await page.getByLabel("Descripción").fill("Sin guardar");
    await page.getByLabel("Subir foto").setInputFiles(photo);
    await expect(page.getByRole("status")).toHaveText("Foto actualizada.");
    await expect.poll(loaded).toBe(1);
    await expect(page.getByLabel("Descripción")).toHaveValue("Sin guardar");

    await sections.getByRole("link", { name: "Cuentas" }).click();
    await page.getByRole("link", { name: "Configuración de la cuenta Soporte E2E" }).click();
    await expect(page.getByText("Usa la foto de la organización.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Quitar foto" })).toHaveCount(0);
    await page.getByLabel("Subir foto").setInputFiles(photo);
    await expect(page.getByRole("button", { name: "Quitar foto" })).toBeVisible();
    await expect.poll(loaded).toBe(1);

    // Up to five websites, and the language of those who use the account.
    for (let i = 1; i <= 5; i++) {
      await page.getByLabel(`Sitio web ${i}`, { exact: true }).fill(`e2e${i}.example.com`);
      if (i < 5) await page.getByRole("button", { name: "Agregar otro sitio web" }).click();
    }
    await expect(page.getByRole("button", { name: "Agregar otro sitio web" })).toHaveCount(0);
    await page.getByRole("button", { name: "Guardar perfil" }).click();
    await expect(page.getByRole("status")).toHaveText("Perfil guardado.");
    await page.reload();
    await expect(page.getByLabel("Sitio web 5", { exact: true })).toHaveValue("https://e2e5.example.com/");

    for (const [link, heading] of [
      ["Verificación", "Verificación"],
      ["Quién la usa", "Quién puede usar esta cuenta"],
      ["Claves de API", "Claves de API"],
      ["IA y MCP", "IA y MCP"],
    ] as const) {
      await sections.getByRole("link", { name: link }).click();
      await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
    }
  });

  await test.step("la organización sube sus propios stickers", async () => {
    await page.getByRole("link", { name: /Volver a/ }).click();
    const sections = page.getByRole("navigation", { name: "Configuración" });
    await sections.getByRole("link", { name: "Stickers" }).click();
    await page.getByLabel("Nombre del nuevo paquete").fill("Propios");
    await page.getByRole("button", { name: "Crear paquete" }).click();
    const pack = page.getByRole("region", { name: "Paquete Propios" });
    await pack
      .getByLabel("Agregar stickers")
      .setInputFiles({ name: "muy-bien.png", mimeType: "image/png", buffer: PIXEL });
    await expect(page.getByRole("status")).toHaveText("Sticker agregado.");
    const sticker = pack.getByRole("img", { name: "muy bien" });
    await expect.poll(() => sticker.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(512);
  });

  await test.step("desde la portada se cambia de cuenta y se llega a su configuración", async () => {
    await page.goto("/");
    const menu = page.getByRole("button", { name: /^Cambiar de cuenta/ });
    await menu.click();
    await page.getByRole("link", { name: "Configuración de la cuenta Soporte E2E" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Soporte E2E");
    // From one settings page to another: the second one must load its own data.
    await menu.click();
    await page.getByRole("link", { name: `Configuración de la organización ${orgName}` }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(orgName);
    await page.getByRole("link", { name: "Documentación de la API" }).click();
    await expect(page.locator("pre").first()).toContainText(`${new URL(page.url()).origin}/api/messages`);

    await menu.click();
    await page.getByRole("button", { name: /^Soporte E2E/ }).click();
    await page.waitForURL("**/conversations");
    await expect(menu).toContainText("Soporte E2E");
  });

  await test.step("la foto de la cuenta personal es la del usuario en Clerk", async () => {
    await page.goto("/panel");
    await expect(page.getByRole("heading", { name: "Cuenta personal" })).toBeVisible();
    const hasPhoto = await page.evaluate(() => window.Clerk.user?.hasImage);
    const create = page.getByRole("button", { name: "Crear cuenta personal" });
    // Never touch a photo or an account that this suite did not create.
    if (hasPhoto || !(await create.isVisible())) return;

    await page.getByLabel("Nombre que verán tus clientes").fill(`${E2E_PREFIX}Personal`);
    await create.click();
    await page
      .getByLabel("Subir foto")
      .setInputFiles({ name: "yo.png", mimeType: "image/png", buffer: PIXEL });
    await expect(page.getByRole("status")).toHaveText("Foto actualizada.");
    const shown = page.locator(".foto img");
    expect(await shown.getAttribute("src")).toBe(await page.evaluate(() => window.Clerk.user?.imageUrl));

    // Changed from Clerk's own menu: the account follows without a reload of the session.
    await page.evaluate(() => window.Clerk.user?.setProfileImage({ file: null }));
    const ours = () =>
      page.evaluate(async () => {
        const token = await window.Clerk.session?.getToken();
        const res = await fetch("/api/users/me", { headers: { Authorization: `Bearer ${token}` } });
        return ((await res.json()) as { user: { imageUrl?: string } }).user.imageUrl ?? null;
      });
    await expect.poll(ours).toBeNull();
  });

  const customerId = await test.step("el equipo le escribe a un cliente nuevo", async () => {
    await page.goto("/conversations");
    await page.getByRole("button", { name: "Escribir" }).click();
    // It writes from the account chosen in the menu, so it doesn't ask which.
    await expect(page.getByLabel("Buscar al cliente por")).toBeVisible();
    await expect(page.getByLabel("Desde la cuenta")).toHaveCount(0);
    await page.getByLabel("Buscar al cliente por").selectOption("govId");
    await page.getByLabel("Documento de identidad del cliente").fill(`${E2E_PREFIX}${runId}`);
    await page.getByLabel("Nombre (opcional)").fill("José Peña");
    await page.locator(".nuevo form").getByLabel("Mensaje").fill("Hola, tu pedido ya salió.");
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
  const options = async (on: Page, text: string) => {
    const target = bubble(on, text);
    await target.hover();
    await target.getByRole("button", { name: "Opciones del mensaje" }).click();
  };

  await test.step("al cliente le llega como solicitud, aparte de sus chats", async () => {
    const inbox = page.getByRole("complementary", { name: "Conversaciones" });
    await expect(inbox.getByRole("link", { name: /José Peña/ })).toContainText("Sin aceptar");
    await expect(page.getByText(/^Esta persona aún no acepta tus mensajes/)).toBeVisible();

    await customer.goto("/conversations");
    const requests = customer.getByRole("tab", { name: /^Solicitudes/ });
    await expect(requests).toContainText("1");
    await expect(customer.getByRole("link", { name: /Soporte E2E/ })).toHaveCount(0);
    await requests.click();
    await customer.getByRole("link", { name: /Soporte E2E/ }).click();
    await expect(bubble(customer, "Hola, tu pedido ya salió.")).toBeVisible();
    await expect(customer.getByRole("region", { name: "Solicitud de mensaje" })).toBeVisible();
    // Opening a request tells the account nothing.
    await expect(bubble(page, "Hola, tu pedido ya salió.").locator(".pie")).toContainText("Entregado");
  });

  await test.step("al aceptarla, el equipo la ve leída y puede seguir escribiendo", async () => {
    await customer.getByRole("button", { name: "Aceptar", exact: true }).click();
    await expect(customer.getByRole("region", { name: "Solicitud de mensaje" })).toHaveCount(0);
    await expect(customer.getByRole("tab", { name: /^Solicitudes/ })).toHaveCount(0);
    await expect(bubble(page, "Hola, tu pedido ya salió.").locator(".pie")).toContainText("Leído");
    const inbox = page.getByRole("complementary", { name: "Conversaciones" });
    await expect(inbox.getByRole("link", { name: /José Peña/ })).not.toContainText("Sin aceptar");
    await expect(page.getByText(/^Esta persona aún no acepta tus mensajes/)).toHaveCount(0);
  });

  await test.step("un mensaje llega sin abrir la conversación: entregado, pero no leído", async () => {
    await customer.goto("/conversations");
    await expect(customer.getByRole("link", { name: /Soporte E2E/ })).toBeVisible();
    await send(page, "¿Sigues ahí?");
    const status = bubble(page, "¿Sigues ahí?").locator(".pie");
    await expect(status).toContainText("Entregado");
    await customer.getByRole("link", { name: /Soporte E2E/ }).click();
    await expect(status).toContainText("Leído");
  });

  await test.step("la respuesta llega sin recargar", async () => {
    await send(customer, "¡Gracias! ¿A qué hora llega?");
    await expect(bubble(page, "¡Gracias! ¿A qué hora llega?")).toBeVisible();
    await send(page, "Entre 9 y 12.");
    await expect(bubble(customer, "Entre 9 y 12.")).toBeVisible();
  });

  await test.step("los mensajes se ven al instante y salen en orden aunque el primero tarde", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/api/messages", async (route) => {
      await held;
      await route.continue();
    });
    await send(page, "Ya casi llega.");
    await send(page, "Te aviso al llegar.");
    await expect(bubble(page, "Ya casi llega.").locator(".pie")).toContainText("Enviando");
    await expect(bubble(page, "Te aviso al llegar.").locator(".pie")).toContainText("Enviando");
    release();
    await expect(bubble(customer, "Te aviso al llegar.")).toBeVisible();
    await page.unroute("**/api/messages");
    const texts = await customer.locator("li.burbuja p").allInnerTexts();
    expect(texts.slice(-2)).toEqual(["Ya casi llega.", "Te aviso al llegar."]);
  });

  await test.step("un mensaje que falla se puede reintentar, sin duplicarse", async () => {
    // The API stores it but the answer is lost: the retry must not create another.
    await page.route("**/api/messages", async (route) => {
      await route.fetch();
      await route.abort();
    });
    await send(page, "Se cortó internet.");
    const mine = bubble(page, "Se cortó internet.");
    // Realtime may bring it back first, which settles it as well.
    await expect(mine.getByRole("button", { name: "Reintentar" }).or(mine.getByTitle("Leído"))).toBeVisible();
    await page.unroute("**/api/messages");
    const retry = mine.getByRole("button", { name: "Reintentar" });
    if (await retry.isVisible()) await retry.click();
    await expect(mine.getByTitle("Leído")).toBeVisible();
    await expect(mine).toHaveCount(1);
    await expect(bubble(customer, "Se cortó internet.")).toHaveCount(1);
  });

  await test.step("cada uno ve que el otro está en línea y escribiendo", async () => {
    const header = page.locator(".hilo-cabeza");
    await expect(header.getByText("En línea")).toBeVisible();
    await customer.getByRole("textbox", { name: "Mensaje", exact: true }).pressSequentially("Un momento");
    await expect(header.getByText("escribiendo…")).toBeVisible();
    const inbox = page.getByRole("complementary", { name: "Conversaciones" });
    await expect(inbox.getByText("escribiendo…")).toBeVisible();
    await customer.getByRole("textbox", { name: "Mensaje", exact: true }).fill("");
    await expect(header.getByText("En línea")).toBeVisible();
  });

  await test.step("el cliente responde citando y reacciona, y el equipo lo ve", async () => {
    await options(customer, "Te aviso al llegar.");
    await customer.getByRole("button", { name: "Responder" }).click();
    await customer.getByRole("textbox", { name: "Mensaje", exact: true }).pressSequentially("Perfecto, gracias");
    await customer.keyboard.press("Enter");
    const reply = page.locator("li.burbuja", { has: page.getByText("Perfecto, gracias", { exact: true }) });
    await expect(reply.getByRole("button", { name: /En respuesta a .*Te aviso al llegar\./ })).toBeVisible();

    await options(customer, "Ya casi llega.");
    await customer.getByRole("button", { name: "Reaccionar con ❤️" }).click();
    const reacted = bubble(page, "Ya casi llega.").getByRole("button", { name: "Reacciones: ❤️" });
    await expect(reacted).toBeVisible();
    await options(customer, "Ya casi llega.");
    await customer.getByRole("button", { name: "Quitar reacción ❤️" }).click();
    await expect(reacted).toHaveCount(0);
  });

  await test.step("se buscan emojis en español y se envían stickers de ambos paquetes", async () => {
    await customer.getByRole("button", { name: "Emojis, stickers y GIFs" }).click();
    await customer.getByRole("searchbox", { name: "Buscar emoji" }).fill("corazon rojo");
    await customer.getByRole("button", { name: "corazón rojo", exact: true }).click();
    await expect(customer.getByRole("textbox", { name: "Mensaje", exact: true })).toHaveValue("❤️");
    await customer.keyboard.press("Enter");

    await customer.getByRole("button", { name: "Stickers", exact: true }).click();
    for (const label of ["¡Hola!", "muy bien"]) {
      await customer.getByRole("button", { name: `Enviar sticker ${label}` }).first().click();
      const received = page.locator("li.burbuja").getByRole("img", { name: `Sticker: ${label}` });
      await expect(received).toBeVisible();
      await expect.poll(() => received.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(512);
    }
    const inbox = page.getByRole("complementary", { name: "Conversaciones" });
    await expect(inbox.getByText("Sticker: muy bien")).toBeVisible();

    const favorites = customer.getByRole("region", { name: "Favoritos" });
    await expect(favorites).toHaveCount(0);
    const sent = customer.locator("li.burbuja", { has: customer.getByRole("img", { name: "Sticker: ¡Hola!" }) });
    await sent.hover();
    await sent.getByRole("button", { name: "Opciones del mensaje" }).click();
    await customer.getByRole("button", { name: "Agregar a favoritos" }).click();
    await expect(favorites.getByRole("button", { name: "Enviar sticker ¡Hola!" })).toBeVisible();
    await customer.getByRole("button", { name: "Emojis, stickers y GIFs" }).click();
  });

  await test.step("una foto se sube y el cliente la ve", async () => {
    await page.locator('input[type="file"]').setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: PIXEL });
    await expect(page.getByRole("button", { name: "Quitar foto.png" })).toBeVisible();
    await page.getByRole("button", { name: "Enviar", exact: true }).click();
    const photo = customer.getByRole("img", { name: /Imagen adjunta/ });
    await expect(photo).toBeAttached();
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1);

    await photo.click();
    const viewer = customer.getByRole("dialog", { name: "Fotos y videos" });
    await expect(viewer.getByRole("img")).toBeVisible();
    await customer.keyboard.press("Escape");
    await expect(viewer).toHaveCount(0);
  });

  await test.step("una nota de voz se graba, se envía y se escucha", async () => {
    await customer.getByRole("button", { name: "Grabar nota de voz" }).click();
    await expect(page.locator(".hilo-cabeza").getByText("grabando audio…")).toBeVisible();
    await expect(customer.getByRole("timer")).toHaveText("0:02");
    await customer.getByRole("button", { name: "Enviar nota de voz" }).click();
    const note = page.locator("li.burbuja", { has: page.locator(".con-onda") });
    await expect(note.getByText(/^0:0[23]$/)).toBeVisible();
    await note.getByRole("button", { name: "Reproducir" }).click();
    await expect(note.getByRole("button", { name: "Pausar" })).toBeVisible();
    await expect
      .poll(() => note.locator("audio").evaluate((audio: HTMLAudioElement) => audio.currentTime))
      .toBeGreaterThan(0);
  });

  await test.step("un documento llega con su nombre y se descarga", async () => {
    await page.locator('input[type="file"]').setInputFiles([
      { name: "Factura 001.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 prueba") },
      { name: "programa.exe", mimeType: "application/x-msdownload", buffer: Buffer.from("no") },
    ]);
    await expect(page.getByRole("alert").filter({ hasText: "programa.exe" })).toBeVisible();
    await page.getByRole("button", { name: "Enviar", exact: true }).click();
    const link = customer.locator("li.burbuja").getByRole("link", { name: /Factura 001\.pdf/ });
    await expect(link).toBeVisible();
    const [download] = await Promise.all([customer.waitForEvent("download"), link.click()]);
    expect(download.suggestedFilename()).toBe("Factura 001.pdf");
  });

  await test.step("los enlaces se abren y el formato se ve", async () => {
    await send(page, "Mira *esto*: https://example.com/a_b.");
    const received = bubble(customer, "Mira esto");
    await expect(received.locator("strong")).toHaveText("esto");
    await expect(received.getByRole("link")).toHaveAttribute("href", "https://example.com/a_b");
  });

  await test.step("un mensaje se edita, se reenvía y se elimina, y el otro lado lo ve", async () => {
    await send(page, "Llega el martez");
    await expect(bubble(page, "Llega el martez").getByTitle("Leído")).toBeVisible();
    await options(page, "Llega el martez");
    await page.getByRole("button", { name: "Editar", exact: true }).click();
    const box = page.getByRole("textbox", { name: "Mensaje", exact: true });
    await expect(box).toHaveValue("Llega el martez");
    await box.fill("Llega el martes");
    await page.getByRole("button", { name: "Guardar cambio" }).click();
    await expect(bubble(customer, "Llega el martes")).toContainText("Editado");
    await expect(box).toHaveValue("");

    await options(page, "Llega el martes");
    await page.getByRole("button", { name: "Reenviar", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Reenviar a…" });
    await dialog.getByRole("checkbox", { name: /José Peña/ }).check();
    await dialog.getByRole("button", { name: "Reenviar a 1" }).click();
    await expect(page.getByText("Mensaje reenviado.")).toBeVisible();
    const forwarded = bubble(customer, "Reenviado");
    await expect(forwarded).toContainText("Llega el martes");

    await options(page, "Reenviado");
    await page.getByRole("button", { name: "Eliminar", exact: true }).click();
    await page.getByRole("button", { name: "Eliminar para todos" }).click();
    await expect(bubble(page, "Eliminaste este mensaje")).toBeVisible();
    await expect(bubble(customer, "Se eliminó este mensaje")).toBeVisible();
    await expect(forwarded).toHaveCount(0);
  });

  await test.step("se busca dentro de la conversación", async () => {
    await customer.getByRole("button", { name: "Buscar en esta conversación" }).click();
    await customer.getByRole("searchbox", { name: "Buscar en esta conversación" }).fill("LLEGA");
    const status = customer.getByRole("search").getByRole("status");
    await expect(status).toHaveText(/^1 de \d+$/);
    await customer.getByRole("button", { name: "Resultado más antiguo" }).click();
    await expect(status).toHaveText(/^2 de \d+$/);
    await customer.getByRole("button", { name: "Cerrar la búsqueda" }).click();
  });

  await test.step("una conversación se fija, se silencia y se archiva", async () => {
    const inbox = page.getByRole("complementary", { name: "Conversaciones" });
    const row = inbox.getByRole("link", { name: /José Peña/ });
    const choose = async (option: string) => {
      await row.hover();
      await inbox.getByRole("button", { name: "Opciones de José Peña" }).click();
      await page.getByRole("button", { name: option, exact: true }).click();
    };
    await choose("Fijar");
    await expect(row.getByTitle("Fijada")).toBeVisible();
    await choose("Silenciar");
    await expect(row.getByTitle("Silenciada")).toBeVisible();
    await choose("Archivar");
    await expect(row).toHaveCount(0);
    await inbox.getByRole("button", { name: /^Archivados/ }).click();
    await choose("Desarchivar");
    await inbox.getByRole("button", { name: "Volver a los mensajes" }).click();
    await expect(row).toBeVisible();
  });

  await test.step("al volver se ve desde dónde falta leer", async () => {
    // The inbox loads its list once more when realtime starts listening; after that, no message does.
    const listening = customer
      .waitForResponse((r) => new URL(r.url()).pathname === "/api/ably/token")
      .then(() => customer.waitForRequest((r) => r.method() === "GET" && new URL(r.url()).pathname === "/api/conversations"))
      .then((r) => r.response());
    await customer.goto("/conversations");
    const row = customer.getByRole("link", { name: /Soporte E2E/ });
    await expect(row).toBeVisible();
    await listening;
    await send(page, "Primero pendiente");
    await expect(row).toContainText("Primero pendiente");
    // From here on the message itself must be enough: loading the list with each one does not scale.
    const loads: string[] = [];
    customer.on("request", (r) => {
      if (r.method() === "GET" && new URL(r.url()).pathname.startsWith("/api/conversations")) loads.push(r.url());
    });
    await send(page, "Segundo pendiente");
    await expect(row).toContainText("Segundo pendiente");
    await expect(bubble(page, "Segundo pendiente").locator(".pie")).toContainText("Entregado");
    await expect(customer).toHaveTitle(/^\(2\) /);
    expect(loads).toEqual([]);
    await row.click();
    await expect(customer.getByText("2 mensajes sin leer")).toBeVisible();
    await expect(customer).not.toHaveTitle(/^\(/);
  });

  await test.step("el equipo busca la conversación por nombre y por mensaje, y cambia el nombre", async () => {
    const inbox = page.getByRole("complementary", { name: "Conversaciones" });
    const search = page.getByRole("searchbox", { name: "Buscar conversaciones" });
    await search.fill("jose pena");
    await expect(inbox.getByRole("link", { name: /José Peña/ })).toBeVisible();
    await search.fill("ENTRE 9 Y 12");
    await expect(inbox.getByRole("link", { name: /Entre 9 y 12\./ })).toBeVisible();
    await search.fill("zzz nada");
    await expect(inbox.getByText("No hay conversaciones con «zzz nada».")).toBeVisible();
    // The open thread keeps its name although the search left it out of the list.
    await expect(page.getByRole("heading", { level: 2, name: "José Peña" })).toBeVisible();

    await search.fill("");
    await page.getByRole("button", { name: "Editar contacto" }).click();
    await page.getByLabel("Nombre del cliente, solo lo ve tu equipo").fill("Laura Gómez");
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Laura Gómez" })).toBeVisible();
    await expect(inbox.getByRole("link", { name: /Laura Gómez/ })).toBeVisible();
  });

  await test.step("la cuenta elige país, zona horaria y enlace, y el cliente le escribe desde él", async () => {
    await page.goto("/panel");
    await page.getByRole("link", { name: `Configuración de la organización ${orgName}` }).click();
    await page.getByRole("link", { name: "Configuración de la cuenta Soporte E2E" }).click();
    const country = page.getByRole("combobox", { name: "País" });
    const timeZone = page.getByRole("combobox", { name: "Zona horaria" });
    await country.fill("mexico");
    await country.press("Enter");
    await expect(country).toHaveValue("México");
    await timeZone.fill("tijuana");
    await page.getByRole("option", { name: /^Tijuana/ }).click();
    // The only zone of a country comes with it.
    await country.fill("COLOM");
    await page.getByRole("option", { name: "Colombia" }).click();
    await expect(timeZone).toHaveValue("Bogotá");
    await timeZone.fill("japon");
    await timeZone.press("Enter");
    await expect(timeZone).toHaveValue("Tokio");
    await page.getByRole("button", { name: "Guardar perfil" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Perfil guardado." })).toBeVisible();
    await page.reload();
    await expect(country).toHaveValue("Colombia");
    await expect(timeZone).toHaveValue("Tokio");

    await page.getByRole("navigation", { name: "Configuración" }).getByRole("link", { name: "Enlace" }).click();
    // Random, with no name to choose, until the organization is verified.
    await expect(page.getByRole("link", { name: "Verificar la organización" })).toBeVisible();
    await expect(page.getByLabel("Nombre del enlace")).toHaveCount(0);
    await page.getByLabel("Mensaje ya escrito (opcional)").fill("Hola, ¿tienen cita?");
    const link = await page.getByRole("link", { name: "Abrir" }).getAttribute("href");
    expect(link).toMatch(/\/m\/[a-z0-9]+\?text=/);

    await customer.goto(link!);
    await expect(customer).toHaveTitle(/^Escríbele a Soporte E2E/);
    await expect(customer.getByText("Todavía no hemos verificado quién es.")).toBeVisible();
    await expect(customer.getByText(/^Hora local allá/)).toBeVisible();
    await customer.getByRole("button", { name: "Escribirle a Soporte E2E" }).click();
    await customer.waitForURL("**/conversations/received/*");
    await expect(customer.getByRole("textbox", { name: "Mensaje", exact: true })).toHaveValue("Hola, ¿tienen cita?");
    await customer.getByRole("textbox", { name: "Mensaje", exact: true }).press("Enter");
    await expect(bubble(customer, "Hola, ¿tienen cita?")).toBeVisible();

    // Someone new is asked to sign in there.
    const visitor = await browser.newPage();
    await visitor.goto(link!);
    await expect(visitor.getByRole("heading", { name: "Entra para escribirle" })).toBeVisible();
    await expect(visitor.getByRole("button", { name: "Entrar con Google o correo" })).toBeVisible();
    await visitor.goto(`${new URL(link!).origin}/m/nadie-${runId}`);
    await expect(visitor.getByRole("heading", { name: "Este enlace no está disponible" })).toBeVisible();
    await visitor.close();

    // Whoever is signed in to Clerk continues with one click, but has to give a phone first.
    await page.goto(link!);
    await page.getByRole("button", { name: /^Continuar como / }).click();
    await expect(page.getByRole("heading", { name: "Confirma tu teléfono" })).toBeVisible();
    await page.getByLabel("Tu número de celular").fill("300 123 4567");
    // Not sent: the number could be someone's.
    await expect(page.getByRole("button", { name: /^Recibir código por / }).first()).toBeEnabled();
  });

  await test.step("quien administra ve el plan y lo que ha usado", async () => {
    await page.goto("/panel");
    await page.getByRole("link", { name: `Configuración de la organización ${orgName}` }).click();
    await page.getByRole("navigation", { name: "Configuración" }).getByRole("link", { name: "Plan" }).click();
    await expect(page.getByRole("heading", { name: "Plan Premium" })).toBeVisible();
    await expect(page.getByText("1 de 5.000")).toBeVisible();
    await expect(page.getByText(/^\d+ de 1\.000$/)).toBeVisible();
    await expect(page.getByText("2 de 5", { exact: true })).toBeVisible();

    // From the panel, straight to the messages of one account.
    await page.goto("/panel");
    await page.getByRole("link", { name: "Ver los mensajes de Soporte E2E" }).click();
    await expect(page.getByRole("button", { name: "Cambiar de cuenta. Ahora: Soporte E2E" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Laura Gómez/ }).first()).toBeVisible();
  });

  await test.step("la cuenta agrega un webhook, lo prueba y ve la entrega fallida", async () => {
    await page.goto("/panel");
    await page.getByRole("link", { name: `Configuración de la organización ${orgName}` }).click();
    await page.getByRole("link", { name: "Configuración de la cuenta Soporte E2E" }).click();
    await page.getByRole("navigation", { name: "Configuración" }).getByRole("link", { name: "Webhooks" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Webhooks" })).toBeVisible();
    const address = page.getByLabel("Dirección de tu servidor");
    await address.fill("https://10.0.0.5/hook");
    await page.getByRole("button", { name: "Agregar webhook" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "no es pública" })).toBeVisible();

    // A name that never resolves (.invalid), so nothing leaves this computer.
    await address.fill("https://e2e-hook.invalid/mensaju");
    await page.getByRole("button", { name: "Agregar webhook" }).click();
    const secret = page.locator(".secreto");
    await expect(secret.locator("code")).toHaveText(/^whsec_/);
    await secret.getByRole("button", { name: "Ya lo guardé" }).click();
    await expect(secret).toHaveCount(0);

    const hook = page.locator(".webhook").filter({ hasText: "e2e-hook.invalid" });
    await expect(hook.getByText("Activo")).toBeVisible();
    await hook.getByRole("button", { name: "Enviar una prueba" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Tu servidor no aceptó la prueba" })).toBeVisible();
    await hook.getByRole("button", { name: "Ver entregas" }).click();
    await expect(hook.getByRole("cell", { name: "webhook.test" })).toBeVisible();
    await hook.getByRole("button", { name: "Apagar" }).click();
    await expect(hook.getByText("Apagado", { exact: true })).toBeVisible();
    page.once("dialog", (dialog) => void dialog.accept());
    await hook.getByRole("button", { name: "Eliminar" }).click();
    await expect(hook).toHaveCount(0);
  });

  await test.step("el cliente bloquea la cuenta desde el chat y la desbloquea en Tu cuenta", async () => {
    await customer.goto("/conversations");
    await customer.getByRole("link", { name: /Soporte E2E/ }).click();
    await page.goto("/conversations");
    const row = page.getByRole("complementary", { name: "Conversaciones" }).getByRole("link", { name: /Laura Gómez/ });
    await row.click();

    // Reporting opens a form; closed without sending, since it emails the platform admins.
    await customer.getByRole("button", { name: "Más opciones" }).click();
    await customer.getByRole("button", { name: "Reportar a Soporte E2E" }).click();
    const report = customer.getByRole("dialog", { name: "Reportar a Soporte E2E" });
    await expect(report.getByRole("checkbox", { name: "Bloquear también a esta cuenta" })).toBeChecked();
    await report.getByRole("button", { name: "Cancelar" }).click();
    await expect(report).toHaveCount(0);

    await customer.getByRole("button", { name: "Más opciones" }).click();
    await customer.getByRole("button", { name: "Bloquear a Soporte E2E" }).click();
    await expect(customer.getByRole("region", { name: "Cuenta bloqueada" })).toBeVisible();
    await expect(customer.getByRole("textbox", { name: "Mensaje", exact: true })).toHaveCount(0);
    await expect(row).toContainText("Bloqueada");
    await expect(page.getByText(/^Esta persona bloqueó la cuenta\./)).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Mensaje", exact: true })).toHaveCount(0);

    await customer.goto("/conversations");
    await expect(customer.getByRole("link", { name: /Soporte E2E/ })).toHaveCount(0);
    await customer.getByRole("link", { name: "Tu cuenta" }).click();
    const blocked = customer.getByRole("listitem").filter({ hasText: "Soporte E2E" });
    await blocked.getByRole("button", { name: "Desbloquear" }).click();
    await expect(customer.getByText("No has bloqueado ninguna cuenta.")).toBeVisible();
    await expect(row).not.toContainText("Bloqueada");
    await send(page, "Gracias por desbloquearnos.");
    await expect(bubble(page, "Gracias por desbloquearnos.").locator(".pie")).toContainText(/Enviado|Entregado/);
  });

  await test.step("quien revisa la plataforma ve los reportes y los cierra", async () => {
    await addReport("Soporte E2E", customerId);
    await page.goto("/admin/reports");
    const notAdmin = page.getByText("Tu usuario no tiene acceso a la revisión de organizaciones.");
    const card = page.locator(".reporte").filter({ hasText: `${E2E_PREFIX}No pedí estos mensajes` });
    await expect(card.or(notAdmin)).toBeVisible();
    if (await notAdmin.isVisible()) {
      test.info().annotations.push({ type: "skip", description: "El usuario de prueba no es administrador." });
      return;
    }
    await expect(card.getByText("Mensajes que no pidió (spam)")).toBeVisible();
    await expect(card.getByText("Hola, tu pedido ya salió.")).toBeVisible();
    await card.getByRole("button", { name: "Descartar" }).click();
    await expect(card).toHaveCount(0);
    await page.getByRole("button", { name: "Descartados" }).click();
    await expect(card).toBeVisible();
  });

  await customer.context().close();
});
