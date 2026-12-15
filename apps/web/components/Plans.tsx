"use client";

import { Show } from "@clerk/nextjs";
import { PLAN_LIMITS, type SalesContactRequest, type SocialImpactKind } from "@messages/shared-types";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import type { Text } from "../lib/i18n";
import { allowance } from "../lib/plans";
import { SignIn } from "./SignIn";
import { useT } from "./I18n";

type PaidPlan = SalesContactRequest["plan"];

const SOCIAL_IMPACT_KINDS: Record<SocialImpactKind, Text> = {
  ngo: "ONG",
  foundation: "Fundación",
  cooperative: "Cooperativa",
  socialEnterprise: "Empresa social o B",
  education: "Institución educativa",
  other: "Otra",
};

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
  const t = useT();
  const { contactsPerMonth, messagesPerDay, accounts, broadcastMembers } = allowance(t, plan);
  return (
    <ul className="plan-cupo">
      <li>{t.rich("{0} contactos al mes", <strong>{contactsPerMonth}</strong>)}</li>
      <li>{t.rich("{0} mensajes por día", <strong>{messagesPerDay}</strong>)}</li>
      <li>
        {plan === "free"
          ? t.rich("{0} cuenta por organización", <strong>{accounts}</strong>)
          : t.rich("{0} cuentas por organización", <strong>{accounts}</strong>)}
      </li>
      <li>{t.rich("Listas de difusión de hasta {0} personas", <strong>{broadcastMembers}</strong>)}</li>
    </ul>
  );
}

/** The plans, how they are counted, and the form to ask for a paid one, which goes to the platform admins by email. */
export function Plans() {
  const t = useT();
  const [plan, setPlan] = useState<PaidPlan>("enterprise");
  const [social, setSocial] = useState(false);
  return (
    <main>
      <div className="precios-portada">
        <h1>{t("Empieza gratis y crece con tus clientes.")}</h1>
        <p className="bajada">
          {t("Un solo plan cubre a toda la organización. Tus clientes no pagan por escribirte.")}
        </p>
        <div className="precios-quien">
          <section aria-labelledby="quien-personas">
            <h2 id="quien-personas">{t("Para personas")}</h2>
            <p className="precios-quien-valor">{t("Gratis")}</p>
            <p>
              {t(
                "Recibir y responder los mensajes de las organizaciones no cuesta nada, nunca. Con tu cuenta personal también puedes escribirle a quien quieras dentro de los límites del plan Gratis.",
              )}
            </p>
          </section>
          <section aria-labelledby="quien-organizaciones">
            <h2 id="quien-organizaciones">{t("Para organizaciones")}</h2>
            <p className="precios-quien-valor">{t("Desde gratis")}</p>
            <p>
              {t(
                "Empiezas sin pagar y pasas a Premium o Enterprise cuando necesitas más contactos, mensajes o cuentas. Estos son los planes:",
              )}
            </p>
          </section>
        </div>
        <div className="planes">
          <section className="plan" aria-labelledby="plan-gratis">
            <h2 id="plan-gratis">{t("Gratis")}</h2>
            <p>{t("Para empezar a atender hoy.")}</p>
            <Dots id="puntos-gratis" rows={ROWS.free} />
            <Allowance plan="free" />
            <Show when="signed-out">
              <SignIn label={t("Crear mi organización")} className="btn" redirectUrl="/panel" />
            </Show>
            <Show when="signed-in">
              <Link className="btn" href="/panel">
                {t("Ir a mis cuentas")}
              </Link>
            </Show>
          </section>
          <section className="plan premium" aria-labelledby="plan-premium">
            <h2 id="plan-premium">Premium</h2>
            <p>{t("Para equipos que conversan todo el día.")}</p>
            <Dots id="puntos-premium" rows={ROWS.premium} />
            <Allowance plan="premium" />
            <a className="btn primary" href="#contacto" onClick={() => setPlan("premium")}>
              {t("Pedir Premium")}
            </a>
          </section>
          <section className="plan enterprise" aria-labelledby="plan-enterprise">
            <h2 id="plan-enterprise">Enterprise</h2>
            <p>{t("Para cuando ya no caben en un plan.")}</p>
            <Dots id="puntos-enterprise" rows={ROWS.premium} endless />
            <p className="plan-medida">
              {t.rich(
                "{0} Cuentas ilimitadas. Acordamos contigo los contactos y los mensajes.",
                <strong>{t("A tu medida")}</strong>,
              )}
            </p>
            <a className="btn mango" href="#contacto" onClick={() => setPlan("enterprise")}>
              {t("Contáctanos")}
            </a>
          </section>
        </div>
        <p className="planes-nota">{t("Cada punto son {0} contactos.", CONTACTS_PER_DOT)}</p>
      </div>

      <div className="precios-cuerpo">
        <section aria-labelledby="titulo-cuentas">
          <h2 id="titulo-cuentas">{t("Cómo se cuenta")}</h2>
          <ul className="razones">
            <li>
              <h3>{t("Contactos")}</h3>
              <p>
                {t(
                  "Cada cliente distinto al que le escribes en el mes. Aunque hablen todos los días, sigue siendo uno.",
                )}
              </p>
            </li>
            <li>
              <h3>{t("Mensajes")}</h3>
              <p>{t("Los que envía tu equipo, también desde la API. Los que te escriben tus clientes no cuentan.")}</p>
            </li>
            <li>
              <h3>{t("Cuentas")}</h3>
              <p>
                {t("Cada área con la que hablan tus clientes, como Ventas o Soporte, con su propio nombre y su foto.")}
              </p>
            </li>
            <li>
              <h3>{t("Si llegas al límite")}</h3>
              <p>
                {t(
                  "Tus clientes te siguen escribiendo. Los mensajes se renuevan a la medianoche y los contactos, el primer día del mes, hora de Colombia.",
                )}
              </p>
            </li>
            <li>
              <h3>{t("Antes de verificarte")}</h3>
              <p>
                {t("En cualquier plan puedes enviar hasta 20 mensajes por hora mientras revisamos tu organización.")}
              </p>
            </li>
          </ul>
        </section>
        <section className="impacto" aria-labelledby="titulo-impacto">
          <div>
            <h2 id="titulo-impacto">{t("¿Tu organización transforma su comunidad?")}</h2>
            <p>
              {t(
                "Si eres una ONG o una organización que genera un impacto social relevante, te ofrecemos planes sin costo o con descuentos significativos.",
              )}
            </p>
          </div>
          <a className="btn primary" href="#contacto" onClick={() => setSocial(true)}>
            {t("Solicitar plan de impacto social")}
          </a>
        </section>
        <SalesForm plan={plan} onPlanChange={setPlan} social={social} onSocialChange={setSocial} />
      </div>
    </main>
  );
}

function SalesForm({
  plan,
  onPlanChange,
  social,
  onSocialChange,
}: {
  plan: PaidPlan;
  onPlanChange: (plan: PaidPlan) => void;
  /** An NGO or social-impact organization, asking for the plan free or discounted. */
  social: boolean;
  onSocialChange: (social: boolean) => void;
}) {
  const t = useT();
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
      socialImpact: social
        ? {
            kind: value("socialKind") as SocialImpactKind,
            description: value("socialDescription"),
            registration: value("socialRegistration") || undefined,
          }
        : undefined,
    };
    setState("sending");
    setError("");
    try {
      await apiFetch("/contact/sales", null, { method: "POST", body: JSON.stringify(body) });
      setState("sent");
    } catch (err) {
      setError(friendlyError(t, err));
      setState("idle");
    }
  }

  return (
    <section className="contacto" id="contacto" aria-labelledby="titulo-contacto">
      <div>
        <h2 id="titulo-contacto">{t("Cuéntanos de tu empresa")}</h2>
        <p>{t("Con estos datos te escribimos para acordar el plan.")}</p>
      </div>
      {state === "sent" ? (
        <p className="ok" role="status">
          {t("Recibimos tus datos. Te escribiremos al correo que nos dejaste.")}
        </p>
      ) : (
        <form onSubmit={(e) => void submit(e)}>
          <label className="field">
            <span>{t("Plan")}</span>
            <select value={plan} onChange={(e) => onPlanChange(e.target.value as PaidPlan)}>
              <option value="premium">Premium</option>
              <option value="enterprise">Enterprise</option>
            </select>
          </label>
          <label className="field">
            <span>{t("Empresa")}</span>
            <input name="company" required maxLength={200} pattern=".*\S.*" autoComplete="organization" />
          </label>
          <label className="field">
            <span>{t("Tu nombre")}</span>
            <input name="contactName" required maxLength={200} pattern=".*\S.*" autoComplete="name" />
          </label>
          <label className="field">
            <span>{t("Correo")}</span>
            <input name="email" type="email" required maxLength={320} autoComplete="email" />
          </label>
          <label className="field">
            <span>{t("Teléfono (opcional)")}</span>
            <input name="phone" type="tel" maxLength={40} autoComplete="tel" />
          </label>
          <label className="field">
            <span>{t("Sitio web (opcional)")}</span>
            <input name="website" maxLength={300} autoComplete="url" inputMode="url" />
          </label>
          <label className="check ancho">
            <input type="checkbox" checked={social} onChange={(e) => onSocialChange(e.target.checked)} />
            <span>{t("Somos una ONG u organización de impacto social")}</span>
          </label>
          {social && (
            <>
              <label className="field">
                <span>{t("Tipo de organización")}</span>
                <select name="socialKind" required defaultValue="">
                  <option value="" disabled>
                    {t("Elige uno")}
                  </option>
                  {Object.entries(SOCIAL_IMPACT_KINDS).map(([kind, label]) => (
                    <option key={kind} value={kind}>
                      {t(label)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>{t("Registro o NIT (opcional)")}</span>
                <input name="socialRegistration" maxLength={100} />
              </label>
              <label className="field ancho">
                <span>{t("¿Qué impacto generan?")}</span>
                <textarea name="socialDescription" required maxLength={2000} />
                <small>{t("A quiénes atienden, dónde y cuántas personas se benefician.")}</small>
              </label>
            </>
          )}
          <label className="field ancho">
            <span>{t("¿Qué necesitas? (opcional)")}</span>
            <textarea name="message" maxLength={2000} />
            <small>{t("Por ejemplo, cuántos clientes atiendes al mes y cuántos mensajes envías.")}</small>
          </label>
          {error && (
            <p className="alert ancho" role="alert">
              {error}
            </p>
          )}
          <div className="ancho">
            <button className="btn primary" disabled={state === "sending"}>
              {state === "sending" ? t("Enviando…") : t("Enviar datos")}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
