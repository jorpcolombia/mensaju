import type { Text } from "./i18n";

/** One line of a comparison: what is compared, how Mensaju does it and how the other app does. */
type Row = { aspect: Text; mensaju: Text; other: Text };

/** A page of `/compare/<slug>`: Mensaju beside another messaging app, said fairly. */
export type Comparison = {
  slug: string;
  /** The other app's name, as its owner writes it; never translated. */
  name: string;
  summary: Text;
  rows: Row[];
  /** When the other app is the better choice: each page says so. */
  chooseOther: Text[];
  chooseMensaju: Text[];
};

// What Mensaju does, the same on every page. `{0}` in the price is the free plan's contacts a month.
const PURPOSE: Text = "Conversaciones entre organizaciones y sus clientes.";
const ACCESS: Text =
  "Con un código a su teléfono, desde el navegador o la app Android. No tiene que instalar nada.";
const TEAM: Text = "Todo el equipo, con permisos por cuenta y sin compartir un teléfono.";
const SEAL: Text =
  "Una persona de nuestro equipo revisa cada organización antes de darle el sello.";
const FIRST: Text =
  "Con el teléfono o el correo del cliente. Si nunca ha entrado, le avisamos que tiene un mensaje.";
const API: Text = "API, webhooks y MCP en todos los planes, también en el gratis.";
const PRICE: Text = "Gratis hasta {0} contactos al mes; los planes pagos crecen con tus contactos.";

const row = (aspect: Text, mensaju: Text, other: Text): Row => ({ aspect, mensaju, other });
const PURPOSE_ROW = (other: Text) => row("Para qué está hecho", PURPOSE, other);
const ACCESS_ROW = (other: Text) => row("Cómo entra tu cliente", ACCESS, other);
const TEAM_ROW = (other: Text) => row("Quién atiende", TEAM, other);
const SEAL_ROW = (other: Text) => row("Cómo sabe tu cliente que eres tú", SEAL, other);
const FIRST_ROW = (other: Text) => row("Escribir primero", FIRST, other);
const API_ROW = (other: Text) => row("Conectar tus sistemas", API, other);
const PRICE_ROW = (other: Text) => row("Precio", PRICE, other);

const TEAM_REASON: Text = "Varias personas atienden y cada área tiene su propia cuenta.";
const SEAL_REASON: Text =
  "Quieres que tus clientes distingan tu cuenta verificada de una que se hace pasar por ti.";
const FIRST_REASON: Text =
  "Quieres escribirle primero a un cliente con solo su teléfono o su correo.";
const API_REASON: Text =
  "Quieres conectar tus sistemas y tu IA con la API y el MCP desde el plan gratis.";
const PUBLIC_REASON: Text = "Tus clientes son personas que no van a crear una cuenta de trabajo.";
const SEATS_REASON: Text =
  "Quieres pagar por los clientes que atiendes, no por cada persona del equipo.";
const META_VERIFIED: Text =
  "Meta Verified muestra una insignia a las empresas que pagan la suscripción y confirman su identidad.";
const INTERNAL: Text = "Está pensado para equipos que ya se conocen, no para atender al público.";

export const COMPARISONS: Comparison[] = [
  {
    slug: "whatsapp",
    name: "WhatsApp",
    summary:
      "WhatsApp es donde ya están casi todos tus clientes. Mensaju es para cuando atiendes en equipo y quieres que sepan que de verdad eres tú.",
    rows: [
      PURPOSE_ROW("Chats personales y de grupo; WhatsApp Business agrega un perfil de empresa."),
      ACCESS_ROW("Necesita la app de WhatsApp y una cuenta con su número."),
      TEAM_ROW(
        "La app Business comparte un número entre pocos dispositivos; para más personas hace falta la API y un proveedor.",
      ),
      SEAL_ROW(META_VERIFIED),
      FIRST_ROW(
        "Con la API, pasadas 24 horas desde el último mensaje del cliente, solo con plantillas aprobadas por Meta.",
      ),
      API_ROW("La API de WhatsApp Business se contrata con Meta o con un proveedor."),
      PRICE_ROW("La app es gratis; con la API se paga cada mensaje de plantilla, según el país."),
    ],
    chooseOther: [
      "Necesitas llegar a personas que no van a usar otra aplicación.",
      "Atiendes tú solo y te basta con un celular.",
    ],
    chooseMensaju: [
      TEAM_REASON,
      "Quieres escribir primero sin plantillas aprobadas ni pagar cada mensaje.",
      SEAL_REASON,
    ],
  },
  {
    slug: "telegram",
    name: "Telegram",
    summary:
      "Telegram es muy bueno para grupos, canales y bots. Mensaju está hecho para que un equipo atienda a sus clientes, uno a uno.",
    rows: [
      PURPOSE_ROW("Chats personales, grupos grandes, canales y bots."),
      ACCESS_ROW("Necesita la app o la web de Telegram y una cuenta."),
      TEAM_ROW(
        "Cada chat es de una persona; atender en equipo pide bots o herramientas de terceros.",
      ),
      SEAL_ROW("Marca como verificadas algunas cuentas, canales y bots conocidos."),
      FIRST_ROW("Un bot solo puede escribirle a quien le escribió antes."),
      API_ROW("La API de bots es gratis y muy completa."),
      PRICE_ROW("Gratis; las funciones para negocios vienen con Telegram Premium."),
    ],
    chooseOther: [
      "Quieres un canal para publicar a mucha gente a la vez.",
      "Tu comunidad ya conversa en grupos de Telegram.",
    ],
    chooseMensaju: [TEAM_REASON, FIRST_REASON, SEAL_REASON],
  },
  {
    slug: "slack",
    name: "Slack",
    summary:
      "Slack es para que tu equipo hable por dentro. Mensaju es para que hable con sus clientes.",
    rows: [
      PURPOSE_ROW("Comunicación interna por canales, y con otras empresas con Slack Connect."),
      ACCESS_ROW("Necesita una cuenta en tu espacio de trabajo o aceptar una invitación."),
      TEAM_ROW("Cada persona es un usuario del espacio de trabajo."),
      SEAL_ROW(INTERNAL),
      FIRST_ROW("Solo con quien ya está en tu espacio de trabajo o aceptó una invitación."),
      API_ROW("API y apps para automatizar dentro del espacio de trabajo."),
      PRICE_ROW("Un plan gratis limitado; los planes pagos se cobran por usuario."),
    ],
    chooseOther: [
      "Buscas ordenar las conversaciones internas de tu equipo.",
      "Trabajas a diario con otras empresas que ya usan Slack.",
    ],
    chooseMensaju: [PUBLIC_REASON, SEATS_REASON, API_REASON],
  },
  {
    slug: "microsoft-teams",
    name: "Microsoft Teams",
    summary:
      "Microsoft Teams reúne el chat, las reuniones y los archivos de tu organización. Mensaju lleva las conversaciones con tus clientes.",
    rows: [
      PURPOSE_ROW("Chat, reuniones y archivos de una organización, dentro de Microsoft 365."),
      ACCESS_ROW(
        "Necesita una cuenta de Microsoft; los invitados entran si la organización lo permite.",
      ),
      TEAM_ROW("Cada persona es un usuario con su licencia."),
      SEAL_ROW(INTERNAL),
      FIRST_ROW("Con personas de otras organizaciones, si sus administradores lo permiten."),
      API_ROW("Microsoft Graph y bots, dentro de Microsoft 365."),
      PRICE_ROW(
        "Viene con los planes de Microsoft 365, por usuario; hay una versión gratis limitada.",
      ),
    ],
    chooseOther: [
      "Tu organización ya trabaja en Microsoft 365.",
      "Necesitas reuniones y archivos compartidos con tu equipo.",
    ],
    chooseMensaju: [PUBLIC_REASON, SEATS_REASON, FIRST_REASON],
  },
  {
    slug: "signal",
    name: "Signal",
    summary:
      "Signal pone la privacidad por encima de todo y es ideal entre personas. Mensaju está hecho para organizaciones que atienden a sus clientes en equipo.",
    rows: [
      PURPOSE_ROW("Conversaciones privadas entre personas y grupos."),
      ACCESS_ROW("Necesita la app de Signal y un número de teléfono."),
      TEAM_ROW("Una cuenta por persona; no tiene herramientas para atender en equipo."),
      SEAL_ROW(
        "Los números de seguridad confirman que hablas con el mismo dispositivo, no quién es una empresa.",
      ),
      row(
        "Privacidad",
        "Los mensajes se guardan para que el equipo de la organización vea el historial; no tienen cifrado de extremo a extremo.",
        "Todo va cifrado de extremo a extremo; ni Signal puede leer los mensajes.",
      ),
      API_ROW("No tiene una API oficial para empresas."),
      PRICE_ROW("Gratis, sostenido con donaciones."),
    ],
    chooseOther: [
      "Lo que más te importa es el cifrado de extremo a extremo.",
      "Hablas con amigos, familia o un grupo pequeño.",
    ],
    chooseMensaju: [TEAM_REASON, SEAL_REASON, API_REASON],
  },
  {
    slug: "messenger",
    name: "Messenger",
    summary:
      "Messenger conecta tu página de Facebook con quienes te siguen. Mensaju no depende de una red social: tu cliente entra con su teléfono.",
    rows: [
      PURPOSE_ROW("Chats de Facebook y de las páginas de empresas."),
      ACCESS_ROW("Necesita una cuenta de Facebook o de Messenger."),
      TEAM_ROW("Quienes tienen acceso a la página responden desde las herramientas de Meta."),
      SEAL_ROW(META_VERIFIED),
      FIRST_ROW(
        "Una página responde a quien le escribió; pasadas 24 horas, solo en los casos que Meta permite.",
      ),
      API_ROW("La plataforma de Messenger permite bots y automatizaciones."),
      PRICE_ROW("Gratis para responder; se pagan los anuncios que abren una conversación."),
    ],
    chooseOther: [
      "Tus clientes te encuentran por Facebook o Instagram.",
      "Vendes con anuncios que abren una conversación.",
    ],
    chooseMensaju: [FIRST_REASON, SEAL_REASON, TEAM_REASON],
  },
  {
    slug: "sms",
    name: "SMS",
    summary:
      "El SMS llega a cualquier teléfono, pero casi nadie lo responde y cualquiera puede hacerse pasar por ti. En Mensaju tus clientes te responden y ven tu sello.",
    rows: [
      PURPOSE_ROW("Avisos cortos de texto a cualquier teléfono."),
      ACCESS_ROW("No tiene que hacer nada: llega a cualquier celular."),
      TEAM_ROW("Las respuestas, si las hay, llegan a un número o a una plataforma aparte."),
      SEAL_ROW("El nombre del remitente se puede falsificar, y así llegan muchas estafas."),
      FIRST_ROW("A cualquier número."),
      API_ROW("Lo envían proveedores, cada uno con su propia API."),
      PRICE_ROW("Se paga cada mensaje, según el país y el operador."),
    ],
    chooseOther: [
      "Necesitas llegar a teléfonos sin internet.",
      "Solo mandas un aviso corto que no espera respuesta.",
    ],
    chooseMensaju: [
      "Quieres que te respondan con texto, fotos, documentos o notas de voz.",
      SEAL_REASON,
      "Quieres pagar por los clientes que atiendes, no por cada mensaje.",
    ],
  },
];

export const findComparison = (slug: string) => COMPARISONS.find((c) => c.slug === slug);
