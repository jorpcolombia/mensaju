"use client";

import { Show } from "@clerk/nextjs";
import { PLAN_LIMITS, type SalesContactRequest } from "@messages/shared-types";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { allowance } from "../lib/plans";
import { SignIn } from "./SignIn";

type PaidPlan = SalesContactRequest["plan"];

/** Contacts as dots, ten in each. Both plans use the same scale, so their size can be compared. */
const COLUMNS = 25;
const CONTACTS_PER_DOT = 10;
const ROWS = {
  free: PLAN_LIMITS.free.contactsPerMonth! / CONTACTS_PER_DOT / COLUMNS,
  premium: PLAN_LIMITS.premium.contactsPerMonth! / CONTACTS_PER_DOT / COLUMNS,
};

/** `endless` ones go on past the edges of the card. */
function Dots({ id, rows, endless = false }: { id: string; rows: number; endless?: boolean }) {
  return (
    <svg className="plan-puntos" viewBox={`0 0 ${COLUMNS} ${rows}`} aria-hidden="true">
      <pattern id={id} width="1" height="1" patternUnits="userSpaceOnUse">
        <circle cx=".5" cy=".5" r=".33" fill="currentColor" />
      </pattern>
      <rect x={endless ? -COLUMNS : 0} width={endless ? 3 * COLUMNS : COLUMNS} height={rows} fill={`url(#${id})`} />
    </svg>
  );
}

function Allowance({ plan }: { plan: "free" | "premium" }) {
  const { contactsPerMonth, messagesPerDay } = allowance(plan);
  return (
    <ul className="plan-cupo">
      <li>
        <strong>{contactsPerMonth}</strong> contactos al mes
      </li>
      <li>
        <strong>{messagesPerDay}</strong> mensajes por día
      </li>
    </ul>
  );
}

/** The plans, how they are counted, and the form to ask for a paid one, which goes to the platform admins by email. */
export function Plans() {
  const [plan, setPlan] = useState<PaidPlan>("enterprise");
  return (
    <main>
      <div className="precios-portada">
        <h1>Empieza gratis y crece con tus clientes.</h1>
        <p className="bajada">
          Un solo plan cubre a toda la organización, con todas sus cuentas. Tus clientes no pagan por escribirte.
        </p>
        <div className="planes">
          <section className="plan" aria-labelledby="plan-gratis">
            <h2 id="plan-gratis">Gratis</h2>
            <p>Para empezar a atender hoy.</p>
            <Dots id="puntos-gratis" rows={ROWS.free} />
            <Allowance plan="free" />
            <Show when="signed-out">
              <SignIn label="Crear mi organización" className="btn" redirectUrl="/panel" />
            </Show>
            <Show when="signed-in">
              <Link className="btn" href="/panel">
                Ir a mis cuentas
              </Link>
            </Show>
          </section>
          <section className="plan premium" aria-labelledby="plan-premium">
            <h2 id="plan-premium">Premium</h2>
            <p>Para equipos que conversan todo el día.</p>
            <Dots id="puntos-premium" rows={ROWS.premium} />
            <Allowance plan="premium" />
            <a className="btn primary" href="#contacto" onClick={() => setPlan("premium")}>
              Pedir Premium
            </a>
          </section>
          <section className="plan enterprise" aria-labelledby="plan-enterprise">
            <h2 id="plan-enterprise">Enterprise</h2>
            <p>Para cuando ya no caben en un plan.</p>
            <Dots id="puntos-enterprise" rows={ROWS.premium} endless />
            <p className="plan-medida">
              <strong>A tu medida</strong> Acordamos los límites contigo.
            </p>
            <a className="btn mango" href="#contacto" onClick={() => setPlan("enterprise")}>
              Contáctanos
            </a>
          </section>
        </div>
        <p className="planes-nota">Cada punto son {CONTACTS_PER_DOT} contactos.</p>
      </div>

      <div className="precios-cuerpo">
        <section aria-labelledby="titulo-cuentas">
          <h2 id="titulo-cuentas">Cómo se cuenta</h2>
          <ul className="razones">
            <li>
              <h3>Contactos</h3>
              <p>
                Cada cliente distinto al que le escribes en el mes. Aunque hablen todos los días, sigue siendo uno.
              </p>
            </li>
            <li>
              <h3>Mensajes</h3>
              <p>Los que envía tu equipo, también desde la API. Los que te escriben tus clientes no cuentan.</p>
            </li>
            <li>
              <h3>Si llegas al límite</h3>
              <p>
                Tus clientes te siguen escribiendo. Los mensajes se renuevan a la medianoche y los contactos, el primer
                día del mes, hora de Colombia.
              </p>
            </li>
            <li>
              <h3>Antes de verificarte</h3>
              <p>En cualquier plan puedes enviar hasta 20 mensajes por hora mientras revisamos tu organización.</p>
            </li>
          </ul>
        </section>
        <SalesForm plan={plan} onPlanChange={setPlan} />
      </div>
    </main>
  );
}

function SalesForm({ plan, onPlanChange }: { plan: PaidPlan; onPlanChange: (plan: PaidPlan) => void }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const value = (name: string) => String(fields.get(name) ?? "").trim();
    const body: SalesContactRequest = {
      plan,
      company: value("company"),
      website: value("website") || undefined,
      contactName: value("contactName"),
      email: value("email"),
      phone: value("phone") || undefined,
      message: value("message") || undefined,
    };
    setState("sending");
    setError("");
    try {
      await apiFetch("/contact/sales", null, { method: "POST", body: JSON.stringify(body) });
      setState("sent");
    } catch (err) {
      setError(friendlyError(err));
      setState("idle");
    }
  }

  return (
    <section className="contacto" id="contacto" aria-labelledby="titulo-contacto">
      <div>
        <h2 id="titulo-contacto">Cuéntanos de tu empresa</h2>
        <p>Con estos datos te escribimos para acordar el plan.</p>
      </div>
      {state === "sent" ? (
        <p className="ok" role="status">
          Recibimos tus datos. Te escribiremos al correo que nos dejaste.
        </p>
      ) : (
        <form onSubmit={(e) => void submit(e)}>
          <label className="field">
            <span>Plan</span>
            <select value={plan} onChange={(e) => onPlanChange(e.target.value as PaidPlan)}>
              <option value="premium">Premium</option>
              <option value="enterprise">Enterprise</option>
            </select>
          </label>
          <label className="field">
            <span>Empresa</span>
            <input name="company" required maxLength={200} pattern=".*\S.*" autoComplete="organization" />
          </label>
          <label className="field">
            <span>Tu nombre</span>
            <input name="contactName" required maxLength={200} pattern=".*\S.*" autoComplete="name" />
          </label>
          <label className="field">
            <span>Correo</span>
            <input name="email" type="email" required maxLength={320} autoComplete="email" />
          </label>
          <label className="field">
            <span>Teléfono (opcional)</span>
            <input name="phone" type="tel" maxLength={40} autoComplete="tel" />
          </label>
          <label className="field">
            <span>Sitio web (opcional)</span>
            <input name="website" maxLength={300} autoComplete="url" inputMode="url" />
          </label>
          <label className="field ancho">
            <span>¿Qué necesitas? (opcional)</span>
            <textarea name="message" maxLength={2000} />
            <small>Por ejemplo, cuántos clientes atiendes al mes y cuántos mensajes envías.</small>
          </label>
          {error && (
            <p className="alert ancho" role="alert">
              {error}
            </p>
          )}
          <div className="ancho">
            <button className="btn primary" disabled={state === "sending"}>
              {state === "sending" ? "Enviando…" : "Enviar datos"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
