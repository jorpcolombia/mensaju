// A made-up API on :3000 for the UI tests (MensajuUITests), which have no server, database or secrets.
// Only what the app calls as a customer; realtime is refused, so the app works as it does without it.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const port = Number(process.env.PORT ?? 3000);
const site = `http://localhost:${port}`;
const picture = readFileSync(new URL("../Mensaju/Resources/Assets.xcassets/Logo.imageset/logo.png", import.meta.url));
const ago = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();
let next = 1;

const message = (conversationId, minutes, senderType, rest) => ({
  id: `m${String(next++).padStart(4, "0")}`,
  conversationId,
  accountId: "a1",
  senderType,
  attachments: [],
  reactions: {},
  status: "read",
  createdAt: ago(minutes),
  ...rest,
});
const conversation = (id, name, minutes, preview, rest = {}) => ({
  id,
  accountId: `a-${id}`,
  accountName: name,
  customerId: "customer1",
  lastMessageAt: ago(minutes),
  lastMessagePreview: preview,
  lastMessage: { senderType: "agent", status: "delivered" },
  pinned: false,
  archived: false,
  muted: false,
  markedUnread: false,
  unreadCount: 0,
  createdAt: ago(9000),
  ...rest,
});

const conversations = [
  conversation("c1", "Café Aurora", 4, "Tu pedido está listo para recoger", { pinned: true, unreadCount: 2 }),
  conversation("c2", "Clínica San Rafael", 65, "📄 Resultados.pdf"),
  conversation("c3", "Gimnasio Norte", 1500, "Gracias, nos vemos mañana", { muted: true, lastMessage: { senderType: "customer", status: "read" } }),
];
const request = conversation("c4", "Librería Central", 20, "Hola, tenemos el libro que buscabas", { requestPending: true, unreadCount: 1 });

const messages = {
  c1: [
    message("c1", 1500, "customer", { text: "Hola, ¿tienen café de Nariño?" }),
    message("c1", 1495, "agent", { text: "¡Hola! Sí, en grano y molido. Mira https://mensaju.com/pricing", reactions: { customer: "👍" } }),
    message("c1", 60, "agent", {
      attachments: [{ type: "image", s3Key: "demo/logo.png", mimeType: "image/png", sizeBytes: 9000, width: 600, height: 400, url: `${site}/logo.png` }],
      text: "Así viene la bolsa",
    }),
    message("c1", 55, "customer", {
      attachments: [
        { type: "audio", s3Key: "demo/voice.m4a", mimeType: "audio/mp4", sizeBytes: 9000, durationMs: 7000, waveform: Array.from({ length: 48 }, (_, i) => 20 + ((i * 37) % 80)), url: `${site}/voice.m4a` },
      ],
    }),
    message("c1", 30, "agent", {
      poll: { question: "¿Cómo lo quieres?", multiple: false, options: [{ id: "a", text: "En grano" }, { id: "b", text: "Molido" }], votes: { customer: ["b"] } },
    }),
    message("c1", 12, "customer", { text: "Molido, por favor", replyTo: { messageId: "m0005", senderType: "agent", preview: "📊 ¿Cómo lo quieres?" } }),
    message("c1", 4, "agent", { text: "Tu pedido está listo para recoger", status: "delivered" }),
  ],
};

const routes = {
  "GET /app-config": () => ({ android: { minVersionCode: 0, latestVersionCode: 0, updateUrl: site }, ios: { minBuild: 0, latestBuild: 0, updateUrl: site } }),
  "GET /auth/methods": () => ({ otpChannels: ["whatsapp", "sms"], whatsappLogin: true, captchaSiteKey: null }),
  "POST /auth/otp/request": () => ({ ok: true }),
  "POST /auth/otp/verify": ({ body }) => (body.code === "123456" ? { token: "demo", customer: { id: "customer1" } } : [400, { error: "invalid_code" }]),
  "GET /customers/me/phone": () => ({ phone: "+573001234567" }),
  "GET /accounts/directory": () => ({ accounts: [{ id: "a1", name: "Café Aurora", description: "Café de origen y pan del día" }, { id: "a2", name: "Clínica San Rafael" }] }),
  "GET /conversations": ({ query }) => {
    const list = query.get("requests") ? [request] : query.get("archived") ? [] : conversations;
    return { conversations: list, nextCursor: null, archivedCount: 0, requestCount: 1 };
  },
  "GET /conversations/:id": ({ id }) => ({ conversation: [...conversations, request].find((item) => item.id === id) ?? conversations[0] }),
  "GET /conversations/:id/messages": ({ id }) => ({ messages: messages[id] ?? [], nextCursor: null }),
  "POST /messages": ({ body }) => {
    const sent = message(body.conversationId, 0, "customer", { text: body.text, clientId: body.clientId, status: "sent" });
    (messages[body.conversationId] ??= []).push(sent);
    return { message: sent };
  },
  "POST /ably/token": () => [503, { error: "realtime_unavailable" }],
};

createServer(async (req, res) => {
  const url = new URL(req.url, site);
  if (url.pathname === "/logo.png") return res.writeHead(200, { "Content-Type": "image/png" }).end(picture);
  let text = "";
  for await (const chunk of req) text += chunk;
  const path = url.pathname.replace(/^\/api/, "");
  const id = /^\/conversations\/([^/]+)/.exec(path)?.[1];
  const route = routes[`${req.method} ${path}`] ?? routes[`${req.method} ${path.replace(/^\/conversations\/[^/]+/, "/conversations/:id")}`];
  // What only changes something (read, delivered, typing, preferences) is always fine.
  const answer = route ? route({ body: text ? JSON.parse(text) : {}, query: url.searchParams, id }) : { ok: true };
  const [status, body] = Array.isArray(answer) ? answer : [200, answer];
  res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
}).listen(port, () => console.log(`Mock API on :${port}`));
