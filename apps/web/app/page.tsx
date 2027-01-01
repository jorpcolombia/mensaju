import { Show } from "@clerk/nextjs";
import { APP_NAME } from "@messages/shared-types";
import Link from "next/link";
import { FileIcon, PlayIcon, Seal, Ticks } from "../components/Icons";
import { LegalNotice } from "../components/LegalNotice";
import { SignIn } from "../components/SignIn";
import { SiteFooter } from "../components/SiteFooter";
import { SiteHeader } from "../components/SiteHeader";
import type { Text } from "../lib/i18n";
import { getT } from "../lib/i18nServer";

type Reason = { title: Text; text: Text };

const FOR_ORGANIZATIONS: Reason[] = [
  {
    title: "Una cuenta para cada área",
    text: "Ventas, soporte o cobros, cada una con su nombre y su foto. Tus clientes saben con quién hablan.",
  },
  {
    title: "Tú decides quién lee y quién responde",
    text: "Invita a tu equipo y da permisos por cuenta. Nadie tiene que compartir un teléfono ni una contraseña.",
  },
  {
    title: "Escribe tú primero",
    text: "Basta con el teléfono o el correo del cliente. Si nunca ha entrado, le avisamos que tiene un mensaje tuyo.",
  },
];

const FOR_PEOPLE: Reason[] = [
  {
    title: "Entras con tu teléfono",
    text: "Te enviamos un código y listo. No hay que instalar nada ni recordar otra contraseña.",
  },
  {
    title: "Reconoces a quien es de verdad",
    text: "El sello aparece junto al nombre de quienes ya revisamos. En el directorio solo están las cuentas verificadas.",
  },
  {
    title: "Respondes como te quede fácil",
    text: "Con texto, notas de voz, fotos, documentos o stickers.",
  },
  {
    title: "Tú pones el volumen",
    text: "Silencia o archiva las conversaciones que no quieras tener a la vista, y fija las que sí.",
  },
];

/** What one audience gets, as a list of short promises. */
async function Reasons({ items }: { items: Reason[] }) {
  const t = await getT();
  return (
    <ul className="razones">
      {items.map(({ title, text }) => (
        <li key={title}>
          <h3>{t(title)}</h3>
          <p>{t(text)}</p>
        </li>
      ))}
    </ul>
  );
}

type Industry = { name: Text; who: Text; uses: Text[] };

const INDUSTRIES: Industry[] = [
  {
    name: "Salud",
    who: "Clínicas, consultorios y laboratorios",
    uses: [
      "Confirmar y recordar citas",
      "Enviar resultados y órdenes en PDF",
      "Resolver dudas después de la consulta",
    ],
  },
  {
    name: "Veterinarias",
    who: "Clínicas veterinarias y tiendas de mascotas",
    uses: [
      "Avisar que la mascota ya está lista",
      "Recordar vacunas y desparasitaciones",
      "Mandar fotos durante una hospitalización",
    ],
  },
  {
    name: "Educación",
    who: "Colegios, universidades y academias",
    uses: [
      "Circulares y permisos en PDF",
      "Avisos a todo un curso con una lista de difusión",
      "Inscripciones y pagos de matrícula",
    ],
  },
  {
    name: "Banca y seguros",
    who: "Bancos, cooperativas y aseguradoras",
    uses: [
      "Avisos de pago y de vencimiento",
      "Solicitudes y reclamaciones con documentos",
      "Que el cliente reconozca a su banco verdadero por el sello",
    ],
  },
  {
    name: "Comercio",
    who: "Tiendas físicas y en línea",
    uses: [
      "Confirmar pedidos desde tu tienda con la API",
      "Avisar el envío y la entrega",
      "Cambios y devoluciones con fotos",
    ],
  },
  {
    name: "Logística y domicilios",
    who: "Transportadoras, mensajería y restaurantes",
    uses: [
      "Avisar que el pedido va en camino",
      "Pedir o compartir la ubicación de entrega",
      "Confirmar la entrega con una foto",
    ],
  },
  {
    name: "Inmobiliario",
    who: "Inmobiliarias y administraciones de edificios",
    uses: [
      "Fotos y videos de los inmuebles",
      "Agendar visitas",
      "Avisos a los residentes y cobro de la administración",
    ],
  },
  {
    name: "Turismo y hotelería",
    who: "Hoteles, agencias de viaje y restaurantes",
    uses: [
      "Confirmar reservas",
      "Indicaciones y ubicación para llegar",
      "Atender a los huéspedes durante su estadía",
    ],
  },
  {
    name: "Gobierno y servicios públicos",
    who: "Alcaldías, entidades y empresas de servicios",
    uses: [
      "Avisos de cortes y mantenimientos",
      "Trámites con documentos adjuntos",
      "Encuestas de satisfacción",
    ],
  },
  {
    name: "ONG y fundaciones",
    who: "Organizaciones sociales y comunitarias",
    uses: [
      "Avisos a voluntarios y beneficiarios",
      "Convocatorias con encuestas",
      "El seguimiento de cada persona en su propia conversación",
    ],
  },
  {
    name: "Belleza y bienestar",
    who: "Peluquerías, spas y gimnasios",
    uses: [
      "Reservas y recordatorios",
      "Promociones para quienes ya son clientes",
      "Respuestas rápidas a las preguntas de siempre",
    ],
  },
  {
    name: "Servicios profesionales",
    who: "Abogados, contadores y consultores",
    uses: [
      "Pedir y recibir documentos",
      "Notas internas que el cliente no ve",
      "Mensajes programados para las fechas de vencimiento",
    ],
  },
];

const INBOX_SAMPLE: {
  name: string;
  text: Text;
  account: Text;
  time: [number, number];
  unread: number;
}[] = [
  {
    name: "Laura Gómez",
    text: "¿Tienen cita para el jueves?",
    account: "Citas",
    time: [15, 20],
    unread: 2,
  },
  {
    name: "Andrés Peña",
    text: "Ya hice el pago, gracias.",
    account: "Cobros",
    time: [15, 8],
    unread: 0,
  },
  {
    name: "Marta Ruiz",
    text: "¿Cada cuánto le doy la pastilla?",
    account: "Consultas",
    time: [14, 51],
    unread: 1,
  },
];

const VOICE_SAMPLE = [
  6, 12, 18, 10, 22, 16, 8, 14, 24, 18, 10, 20, 26, 14, 8, 16, 22, 12, 18, 8, 12, 6,
];

export default async function HomePage() {
  const t = await getT();
  const at = (hour: number, minute: number) =>
    new Date(2026, 0, 1, hour, minute).toLocaleTimeString(t.locale, {
      hour: "numeric",
      minute: "2-digit",
    });
  return (
    <>
      <div className="portada">
        <SiteHeader />
        <main className="portada-cuerpo">
          <div>
            <h1>{t("Sabes quién te escribe.")}</h1>
            <p className="bajada">
              {t(
                "{0} une a las organizaciones y a sus clientes en una sola conversación, con fotos, videos y audios. El sello muestra cuáles ya verificamos.",
                APP_NAME,
              )}
            </p>
            <div className="acciones">
              <Show when="signed-out">
                <Link className="btn mango" href="/login">
                  {t("Entrar")}
                </Link>
                <Link className="btn on-dark" href="/#organizations">
                  {t("Para organizaciones")}
                </Link>
              </Show>
              <Show when="signed-in">
                <Link className="btn mango" href="/conversations">
                  {t("Abrir mensajes")}
                </Link>
                <Link className="btn on-dark" href="/panel">
                  {t("Cuentas")}
                </Link>
              </Show>
            </div>
            <Show when="signed-out">
              <LegalNotice />
            </Show>
          </div>

          <figure className="muestra" aria-label={t("Ejemplo de una conversación")}>
            <div className="muestra-hilo">
              <div className="muestra-cabeza">
                <span className="avatar" aria-hidden="true">
                  V
                </span>
                <div>
                  <strong>
                    {t("Tu veterinaria")} <Seal label={t("Verificada")} />
                  </strong>
                  <div className="muted">{t("Citas y resultados")}</div>
                </div>
              </div>
              <div className="burbuja">
                <p>{t("Hola, Laura. Los exámenes de Canela salieron bien. ¿La recoges hoy?")}</p>
                <div className="pie">{at(15, 12)}</div>
              </div>
              <div className="burbuja mia">
                <p>{t("¡Qué alivio! Paso a las 5.")}</p>
                <div className="pie">
                  {at(15, 14)}
                  <span className="leido">
                    <Ticks double />
                  </span>
                </div>
              </div>
              <div className="burbuja">
                <p>{t("Perfecto, aquí te espera.")}</p>
                <div className="pie">{at(15, 14)}</div>
              </div>
            </div>
            <Seal />
          </figure>
        </main>
      </div>

      <section className="audiencia personas" id="people" aria-labelledby="titulo-personas">
        <div className="audiencia-cuerpo">
          <div className="audiencia-intro">
            <h2 id="titulo-personas">
              {t.rich(
                "{0} Habla con quien te atiende, sin hacer fila.",
                <span>{t("Para personas")}</span>,
              )}
            </h2>
            <p className="bajada">
              {t(
                "Tu veterinaria, tu banco o el colegio de tus hijos, cada uno en su propia conversación. Preguntas cuando puedes y la respuesta te queda escrita.",
              )}
            </p>
            <div className="acciones">
              <Link className="btn primary" href="/login">
                {t("Entrar con mi teléfono")}
              </Link>
            </div>
          </div>
          <figure
            className="muestra"
            aria-label={t("Ejemplo de una conversación con un documento y una nota de voz")}
          >
            <div className="muestra-hilo">
              <div className="muestra-cabeza">
                <span className="avatar" aria-hidden="true">
                  C
                </span>
                <div>
                  <strong>
                    {t("El colegio")} <Seal label={t("Verificada")} />
                  </strong>
                  <div className="muted">{t("Secretaría")}</div>
                </div>
              </div>
              <div className="burbuja">
                <div className="muestra-archivo">
                  <FileIcon />
                  {t("Permiso de salida.pdf")}
                </div>
                <p>{t("Aquí está el permiso para el paseo del viernes.")}</p>
                <div className="pie">{at(7, 40)}</div>
              </div>
              <div className="burbuja mia">
                <div className="muestra-voz" role="img" aria-label={t("Nota de voz de 9 segundos")}>
                  <PlayIcon />
                  <span className="muestra-onda">
                    {VOICE_SAMPLE.map((height, i) => (
                      <i key={i} style={{ height }} />
                    ))}
                  </span>
                </div>
                <div className="pie">
                  0:09 · {at(7, 52)}
                  <span className="leido">
                    <Ticks double />
                  </span>
                </div>
              </div>
            </div>
          </figure>
          <Reasons items={FOR_PEOPLE} />
        </div>
      </section>

      <section
        className="audiencia organizaciones"
        id="organizations"
        aria-labelledby="titulo-organizaciones"
      >
        <div className="audiencia-cuerpo">
          <div className="audiencia-intro">
            <h2 id="titulo-organizaciones">
              {t.rich(
                "{0} Todo tu equipo atiende desde un mismo lugar.",
                <span>{t("Para organizaciones")}</span>,
              )}
            </h2>
            <p className="bajada">
              {t(
                "Los mensajes de tus clientes dejan de vivir en el celular de una sola persona. Cada quien ve las conversaciones que le tocan y el historial se queda contigo.",
              )}
            </p>
            <div className="acciones">
              <Show when="signed-out">
                <SignIn
                  label={t("Crear mi organización")}
                  className="btn primary"
                  redirectUrl="/panel"
                />
              </Show>
              <Show when="signed-in">
                <Link className="btn primary" href="/panel">
                  {t("Ir a mis cuentas")}
                </Link>
              </Show>
              <Link className="btn" href="/pricing">
                {t("Ver precios")}
              </Link>
            </div>
          </div>
          <figure className="muestra" aria-label={t("Ejemplo de la bandeja de un equipo")}>
            <ul className="muestra-hilo muestra-bandeja">
              {INBOX_SAMPLE.map(({ name, text, account, time, unread }) => (
                <li key={name}>
                  <span className="avatar" aria-hidden="true">
                    {name[0]}
                  </span>
                  <div>
                    <strong>{name}</strong>
                    <p>{t(text)}</p>
                    <span className="badge">{t(account)}</span>
                  </div>
                  <div className="muestra-estado">
                    <span className="muted">{at(...time)}</span>
                    {unread > 0 && (
                      <span className="muestra-nuevos">
                        {unread}
                        <span className="visually-hidden"> {t("sin leer")}</span>
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </figure>
          <Reasons items={FOR_ORGANIZATIONS} />
        </div>
      </section>

      <section className="industrias" id="industries" aria-labelledby="titulo-industrias">
        <div className="industrias-cuerpo">
          <h2 id="titulo-industrias">
            {t.rich(
              "{0} Lo que tu organización puede resolver por mensaje.",
              <span>{t("Industrias y casos de uso")}</span>,
            )}
          </h2>
          <p className="bajada">
            {t("Algunas formas de usar {0}, según a qué se dedique tu organización.", APP_NAME)}
          </p>
          <ul className="industrias-lista">
            {INDUSTRIES.map(({ name, who, uses }) => (
              <li key={name}>
                <h3>{t(name)}</h3>
                <p className="muted">{t(who)}</p>
                <ul>
                  {uses.map((use) => (
                    <li key={use}>{t(use)}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="conexiones" id="conexiones" aria-labelledby="titulo-conexiones">
        <div className="conexiones-cuerpo">
          <div className="conexiones-intro">
            <h2 id="titulo-conexiones">{t("Conéctalo con tus sistemas y con tu IA")}</h2>
            <p className="bajada">
              {t("La API y el MCP vienen con todos los planes, también con el gratis.")}
            </p>
          </div>
          <article>
            <h3>API</h3>
            <p>
              {t(
                "Tu tienda, tu agenda o tu software escriben solos: confirmaciones, avisos y recordatorios.",
              )}
            </p>
            <pre
              className="conexion-codigo"
              aria-label={t("Ejemplo de un mensaje enviado con la API")}
            >
              <code>
                <b>POST</b> /api/messages{"\n\n"}
                {JSON.stringify(
                  {
                    customer: { type: "phone", value: "+573001234567" },
                    text: t("Hola, Laura. Tu pedido ya salió."),
                  },
                  null,
                  2,
                )}
              </code>
            </pre>
          </article>
          <article>
            <h3>MCP</h3>
            <p>
              {t(
                "Tu asistente de IA, como Claude o Cursor, lee la bandeja y responde con los permisos que le des.",
              )}
            </p>
            <div
              className="conexion-charla"
              role="group"
              aria-label={t("Ejemplo de una conversación con un asistente de IA")}
            >
              <p className="pide">{t("¿Quién está esperando respuesta?")}</p>
              <p>{t("Laura pregunta si hay cita el jueves. ¿Le respondo que sí, a las 10?")}</p>
              <p className="pide">{t("Sí, envíaselo.")}</p>
            </div>
          </article>
        </div>
      </section>

      <section className="explica">
        <Seal />
        <div>
          <h2>{t("Qué significa el sello")}</h2>
          <p>
            {t(
              "Cada organización pide su verificación y una persona de nuestro equipo la revisa antes de darle el sello.",
            )}
          </p>
          <p>
            {t(
              "Mientras no lo tenga, solo puede enviar 20 mensajes por hora y no aparece en el directorio donde los clientes buscan a quién escribir.",
            )}
          </p>
        </div>
      </section>
      <SiteFooter />
    </>
  );
}
