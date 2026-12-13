import { Show, UserButton } from "@clerk/nextjs";
import { APP_NAME } from "@messages/shared-types";
import Link from "next/link";
import { AccountSwitcher } from "../components/AccountSwitcher";
import { Brand } from "../components/Brand";
import { Seal, Ticks } from "../components/Icons";
import { SignIn } from "../components/SignIn";

export default function HomePage() {
  return (
    <>
      <div className="portada">
        <header className="barra">
          <Brand />
          <div className="fin">
            <Link href="/docs">API</Link>
            <Show when="signed-in">
              <AccountSwitcher />
              <UserButton />
            </Show>
          </div>
        </header>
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
                  Ver mis mensajes como cliente
                </Link>
              </Show>
              <Show when="signed-in">
                <Link className="btn mango" href="/conversations">
                  Abrir mensajes
                </Link>
                <Link className="btn on-dark" href="/panel">
                  Organizaciones y cuentas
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
