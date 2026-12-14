import { Show } from "@clerk/nextjs";
import { APP_NAME } from "@messages/shared-types";
import Link from "next/link";
import { FileIcon, PlayIcon, Seal, Ticks } from "../components/Icons";
import { SignIn } from "../components/SignIn";
import { SiteHeader } from "../components/SiteHeader";

const FOR_ORGANIZATIONS = [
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
  {
    title: "Conéctalo con tus sistemas",
    text: "Envía confirmaciones y avisos desde tu propio software con nuestra API.",
  },
];

const FOR_PEOPLE = [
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
function Reasons({ items }: { items: { title: string; text: string }[] }) {
  return (
    <ul className="razones">
      {items.map(({ title, text }) => (
        <li key={title}>
          <h3>{title}</h3>
          <p>{text}</p>
        </li>
      ))}
    </ul>
  );
}

const INBOX_SAMPLE = [
  { name: "Laura Gómez", text: "¿Tienen cita para el jueves?", account: "Citas", time: "3:20 p. m.", unread: 2 },
  { name: "Andrés Peña", text: "Ya hice el pago, gracias.", account: "Cobros", time: "3:08 p. m.", unread: 0 },
  { name: "Marta Ruiz", text: "¿Cada cuánto le doy la pastilla?", account: "Consultas", time: "2:51 p. m.", unread: 1 },
];

const VOICE_SAMPLE = [6, 12, 18, 10, 22, 16, 8, 14, 24, 18, 10, 20, 26, 14, 8, 16, 22, 12, 18, 8, 12, 6];

export default function HomePage() {
  return (
    <>
      <div className="portada">
        <SiteHeader />
        <main className="portada-cuerpo">
          <div>
            <h1>Sabes quién te escribe.</h1>
            <p className="bajada">
              {APP_NAME} une a las organizaciones y a sus clientes en una sola conversación, con fotos, videos y
              audios. El sello muestra cuáles ya verificamos.
            </p>
            <div className="acciones">
              <Show when="signed-out">
                <SignIn label="Entrar como organización" className="btn mango" />
                <Link className="btn on-dark" href="/c">
                  Ver mis mensajes
                </Link>
              </Show>
              <Show when="signed-in">
                <Link className="btn mango" href="/conversations">
                  Abrir mensajes
                </Link>
                <Link className="btn on-dark" href="/panel">
                  Cuentas
                </Link>
              </Show>
            </div>
          </div>

          <figure className="muestra" aria-label="Ejemplo de una conversación">
            <div className="muestra-hilo">
              <div className="muestra-cabeza">
                <span className="avatar" aria-hidden="true">
                  V
                </span>
                <div>
                  <strong>
                    Tu veterinaria <Seal label="Verificada" />
                  </strong>
                  <div className="muted">Citas y resultados</div>
                </div>
              </div>
              <div className="burbuja">
                <p>Hola, Laura. Los exámenes de Canela salieron bien. ¿La recoges hoy?</p>
                <div className="pie">3:12 p. m.</div>
              </div>
              <div className="burbuja mia">
                <p>¡Qué alivio! Paso a las 5.</p>
                <div className="pie">
                  3:14 p. m.
                  <span className="leido">
                    <Ticks double />
                  </span>
                </div>
              </div>
              <div className="burbuja">
                <p>Perfecto, aquí te espera.</p>
                <div className="pie">3:14 p. m.</div>
              </div>
            </div>
            <Seal />
          </figure>
        </main>
      </div>

      <section className="audiencia organizaciones" id="organizaciones" aria-labelledby="titulo-organizaciones">
        <div className="audiencia-cuerpo">
          <div className="audiencia-intro">
            <h2 id="titulo-organizaciones">
              <span>Para organizaciones</span> Todo tu equipo atiende desde un mismo lugar.
            </h2>
            <p className="bajada">
              Los mensajes de tus clientes dejan de vivir en el celular de una sola persona. Cada quien ve las
              conversaciones que le tocan y el historial se queda contigo.
            </p>
            <div className="acciones">
              <Show when="signed-out">
                <SignIn label="Crear mi organización" className="btn primary" redirectUrl="/panel" />
              </Show>
              <Show when="signed-in">
                <Link className="btn primary" href="/panel">
                  Ir a mis cuentas
                </Link>
              </Show>
              <Link className="btn" href="/precios">
                Ver precios
              </Link>
            </div>
          </div>
          <figure className="muestra" aria-label="Ejemplo de la bandeja de un equipo">
            <ul className="muestra-hilo muestra-bandeja">
              {INBOX_SAMPLE.map(({ name, text, account, time, unread }) => (
                <li key={name}>
                  <span className="avatar" aria-hidden="true">
                    {name[0]}
                  </span>
                  <div>
                    <strong>{name}</strong>
                    <p>{text}</p>
                    <span className="badge">{account}</span>
                  </div>
                  <div className="muestra-estado">
                    <span className="muted">{time}</span>
                    {unread > 0 && (
                      <span className="muestra-nuevos">
                        {unread}
                        <span className="visually-hidden"> sin leer</span>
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

      <section className="audiencia personas" id="personas" aria-labelledby="titulo-personas">
        <div className="audiencia-cuerpo">
          <div className="audiencia-intro">
            <h2 id="titulo-personas">
              <span>Para personas</span> Habla con quien te atiende, sin hacer fila.
            </h2>
            <p className="bajada">
              Tu veterinaria, tu banco o el colegio de tus hijos, cada uno en su propia conversación. Preguntas cuando
              puedes y la respuesta te queda escrita.
            </p>
            <div className="acciones">
              <Link className="btn primary" href="/c">
                Entrar con mi teléfono
              </Link>
            </div>
          </div>
          <figure className="muestra" aria-label="Ejemplo de una conversación con un documento y una nota de voz">
            <div className="muestra-hilo">
              <div className="muestra-cabeza">
                <span className="avatar" aria-hidden="true">
                  C
                </span>
                <div>
                  <strong>
                    El colegio <Seal label="Verificada" />
                  </strong>
                  <div className="muted">Secretaría</div>
                </div>
              </div>
              <div className="burbuja">
                <div className="muestra-archivo">
                  <FileIcon />
                  Permiso de salida.pdf
                </div>
                <p>Aquí está el permiso para el paseo del viernes.</p>
                <div className="pie">7:40 a. m.</div>
              </div>
              <div className="burbuja mia">
                <div className="muestra-voz" role="img" aria-label="Nota de voz de 9 segundos">
                  <PlayIcon />
                  <span className="muestra-onda">
                    {VOICE_SAMPLE.map((height, i) => (
                      <i key={i} style={{ height }} />
                    ))}
                  </span>
                </div>
                <div className="pie">
                  0:09 · 7:52 a. m.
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

      <section className="explica">
        <Seal />
        <div>
          <h2>Qué significa el sello</h2>
          <p>
            Cada organización pide su verificación y una persona de nuestro equipo la revisa antes de darle el sello.
          </p>
          <p>
            Mientras no lo tenga, solo puede enviar 20 mensajes por hora y no aparece en el directorio donde los
            clientes buscan a quién escribir.
          </p>
        </div>
      </section>
    </>
  );
}
