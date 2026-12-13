import { Brand } from "./Brand";
import { SignIn } from "./SignIn";

/** What a signed-out visitor sees on any staff page. */
export function SignInGate({ title, text }: { title: string; text: string }) {
  return (
    <div className="umbral">
      <header className="barra">
        <Brand />
      </header>
      <main>
        <h1>{title}</h1>
        <p className="muted">{text}</p>
        <div className="pila">
          <SignIn label="Entrar o crear usuario" />
        </div>
      </main>
    </div>
  );
}
