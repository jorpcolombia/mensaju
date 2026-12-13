import { Logo } from "./Icons";

/** Fills the right pane while no conversation is open (desktop only). */
export function EmptyThread({ hint }: { hint: string }) {
  return (
    <div className="lienzo-vacio">
      <Logo />
      <h2>Elige una conversación</h2>
      <p className="muted">{hint}</p>
    </div>
  );
}
