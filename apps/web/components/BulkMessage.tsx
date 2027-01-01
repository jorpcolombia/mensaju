"use client";

import { useAuth } from "@clerk/nextjs";
import { MAX_REQUEST_MESSAGES, type ResolveCustomerRequest } from "@messages/shared-types";
import { useId, useMemo, useState, type DragEvent } from "react";
import { ApiError, apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { useMe } from "../lib/me";
import { findPeople, readRows, splitRows, type ImportedPerson, type ReadProblem } from "../lib/peopleImport";
import { guessPhoneCountry, phoneCountries } from "../lib/phoneCountries";
import { useT } from "./I18n";
import { findByExternalId } from "./NewMessage";

/** Each message goes out while the person waits, one after another. */
const MAX_PEOPLE = 500;

/** Errors that stop every send that follows, not only one person's. */
const STOPS = ["rate_limit_exceeded", "daily_messages_exceeded", "monthly_contacts_exceeded", "account_blocked"];

/** The way to reach someone that serves best: the phone, then the email, then their document. */
const ORDER = ["phone", "email", "govId"] as const;
const reachBy = (ids: ResolveCustomerRequest[]) =>
  ORDER.map((type) => ids.find((i) => i.type === type)).find(Boolean);

interface Failure {
  person: ImportedPerson;
  reason: string;
}
interface Progress {
  done: number;
  total: number;
  sent: number;
  failed: Failure[];
  /** Why the rest were not sent, when something stopped them all. */
  stopped?: string;
  /** How many were left without sending when it stopped. */
  left: number;
  finished: boolean;
}

/**
 * Writes the same message to many people of a spreadsheet: an Excel or CSV file, or rows copied from
 * one. Each row is someone by their phone, email or document, and a column titled as an identifier
 * (a customer code…) is saved to that contact, or finds the one that already has it.
 */
export function BulkMessage({ accountId, onDone }: { accountId: string; onDone: () => void }) {
  const t = useT();
  const id = useId();
  const { getToken } = useAuth();
  const { me } = useMe();
  const countries = useMemo(() => phoneCountries(t), [t]);
  const accountCountry = me?.accounts.find((a) => a.id === accountId)?.country;
  const [guessed] = useState(guessPhoneCountry);
  const [chosenCountry, setCountry] = useState<string | null>(null);
  const country =
    chosenCountry ??
    (accountCountry && countries.some((c) => c.code === accountCountry) ? accountCountry : guessed);
  const [rows, setRows] = useState<string[][]>([]);
  const [source, setSource] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");
  const [numbersAre, setNumbersAre] = useState<"phone" | "govId">("phone");
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const sending = Boolean(progress && !progress.finished);

  const found = useMemo(
    () => findPeople(rows, { numbersAre, country, byExternalId: true }),
    [rows, numbersAre, country],
  );
  const people = found.people.slice(0, MAX_PEOPLE);
  const withId = people.filter((p) => p.externalId).length;

  const PROBLEMS: Record<ReadProblem, string> = {
    old_excel: t(
      "Ese formato no lo podemos leer. En Excel, usa «Guardar como» y elige «Libro de Excel (.xlsx)» o «CSV». También puedes copiar las filas y pegarlas abajo.",
    ),
    unknown_file: t("Elige un archivo de Excel (.xlsx) o CSV."),
    unreadable: t("No pudimos leer ese archivo. Prueba copiando las filas y pegándolas abajo."),
  };

  async function open(file: File | undefined) {
    if (!file) return;
    setProblem(null);
    setProgress(null);
    const read = await readRows(file);
    if (typeof read === "string") {
      setProblem(PROBLEMS[read]);
      return;
    }
    setPasted("");
    setRows(read);
    setSource(file.name);
  }

  function paste(value: string) {
    setPasted(value);
    setProblem(null);
    setProgress(null);
    setSource(null);
    setRows(splitRows(value));
  }

  function drop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    void open(e.dataTransfer.files[0]);
  }

  async function sendAll() {
    const batch = crypto.randomUUID();
    const total = people.length;
    let state: Progress = { done: 0, total, sent: 0, failed: [], left: 0, finished: false };
    setProgress(state);
    setProblem(null);
    for (const [index, person] of people.entries()) {
      try {
        const token = await getToken();
        const reach = reachBy(person.ids);
        let body: Record<string, unknown>;
        if (reach) {
          body = {
            accountId,
            customer: {
              ...reach,
              name: person.name,
              externalId: person.externalId,
            },
            text,
            clientId: `${batch}:${index}`,
          };
        } else {
          const conversation = await findByExternalId(token, accountId, person.externalId!);
          if (!conversation) throw new Error("contact_not_found");
          body = { conversationId: conversation.id, text, clientId: `${batch}:${index}` };
        }
        await apiFetch("/messages", token, { method: "POST", body: JSON.stringify(body) });
        state = { ...state, done: state.done + 1, sent: state.sent + 1 };
      } catch (err) {
        const message = err instanceof Error ? err.message : "";
        const reason =
          message === "contact_not_found"
            ? t("Ningún contacto de esta cuenta tiene ese identificador.")
            : friendlyError(t, err, t("No pudimos enviarle el mensaje."));
        // The whole code: account_blocked_by_you (this person only) does not stop the rest.
        if (err instanceof ApiError && STOPS.includes(err.code)) {
          state = { ...state, stopped: reason, left: total - state.done };
          break;
        }
        state = { ...state, done: state.done + 1, failed: [...state.failed, { person, reason }] };
      }
      setProgress(state);
    }
    setProgress({ ...state, finished: true });
    setRows([]);
    setPasted("");
    setSource(null);
  }

  if (progress) {
    return (
      <div className="importar" role="status">
        {!progress.finished ? (
          <p>{t("Enviando {0} de {1}…", String(progress.done + 1), String(progress.total))}</p>
        ) : (
          <div className="importar-resultado">
            <p className={progress.sent ? "ok" : "muted"}>
              {progress.sent === 1
                ? t("Listo: le enviamos el mensaje a 1 persona.")
                : t("Listo: les enviamos el mensaje a {0} personas.", String(progress.sent))}
            </p>
            {progress.stopped && (
              <p className="alert">
                {t("Nos detuvimos y {0} personas se quedaron sin el mensaje:", String(progress.left))} {progress.stopped}
              </p>
            )}
            {progress.failed.length > 0 && (
              <details className="envio-fallidos" open>
                <summary>
                  {progress.failed.length === 1
                    ? t("A 1 persona no le llegó")
                    : t("A {0} personas no les llegó", String(progress.failed.length))}
                </summary>
                <ul>
                  {progress.failed.map((f, i) => (
                    <li key={i}>
                      <strong>{f.person.label}</strong> · {f.reason}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <div className="acciones">
              <button type="button" className="btn primary" onClick={onDone}>
                {t("Cerrar")}
              </button>
              <button type="button" className="btn" onClick={() => setProgress(null)}>
                {t("Enviar otro")}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="importar" role="group" aria-labelledby={`${id}-titulo`}>
      <p className="muted" id={`${id}-titulo`}>
        {t(
          "Cada fila es una persona, con su celular, su correo o su número de documento. Si tienes una columna «Identificador» o «Código de cliente», se lo guardamos a cada contacto, y con ella sola encontramos a los que ya lo tienen.",
        )}
      </p>

      <label
        className="importar-archivo"
        data-arrastrando={dragging || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
      >
        <input
          type="file"
          className="visually-hidden"
          accept=".xlsx,.csv,.tsv,.txt,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={(e) => {
            void open(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <strong>{t("Elige tu archivo")}</strong>
        <span className="muted">{t("o arrástralo hasta aquí. Excel (.xlsx) o CSV.")}</span>
      </label>

      <label className="field">
        <span>{t("O copia las filas en Excel y pégalas aquí")}</span>
        <textarea
          value={pasted}
          rows={4}
          placeholder={t("Por ejemplo:\nAna Pérez  300 123 4567\nluis@correo.com")}
          onChange={(e) => paste(e.target.value)}
        />
      </label>

      <label className="field">
        <span>{t("País de los celulares que no tienen indicativo")}</span>
        <select value={country} onChange={(e) => setCountry(e.target.value)}>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name} (+{c.callingCode})
            </option>
          ))}
        </select>
      </label>

      {found.bareNumbers && (
        <fieldset className="field importar-opciones">
          <legend className="field-label">{t("Los números de tu lista son")}</legend>
          <label>
            <input
              type="radio"
              name={`${id}-numeros`}
              checked={numbersAre === "phone"}
              onChange={() => setNumbersAre("phone")}
            />
            {t("Celulares")}
          </label>
          <label>
            <input
              type="radio"
              name={`${id}-numeros`}
              checked={numbersAre === "govId"}
              onChange={() => setNumbersAre("govId")}
            />
            {t("Números de documento (cédula)")}
          </label>
        </fieldset>
      )}

      {rows.length > 0 && (
        <div className="importar-vista" role="status">
          <p>
            {found.people.length === 1
              ? source
                ? t("Encontramos 1 persona en «{0}».", source)
                : t("Encontramos 1 persona en lo que pegaste.")
              : source
                ? t("Encontramos {0} personas en «{1}».", String(found.people.length), source)
                : t("Encontramos {0} personas en lo que pegaste.", String(found.people.length))}
            {found.skipped > 0 &&
              ` ${
                found.skipped === 1
                  ? t("1 fila no tiene celular, correo ni documento y no se usará.")
                  : t("{0} filas no tienen celular, correo ni documento y no se usarán.", String(found.skipped))
              }`}
            {withId > 0 && ` ${t("{0} traen identificador del contacto.", String(withId))}`}
          </p>
          {found.people.length > MAX_PEOPLE && (
            <p className="muted">
              {t("Solo se usarán las primeras {0}: es lo máximo de una vez.", String(MAX_PEOPLE))}
            </p>
          )}
          {people.length > 0 && (
            <ul className="importar-muestra">
              {people.slice(0, 5).map((p, i) => {
                const detail = [p.ids[0]?.value, p.externalId].filter((v) => v && v !== p.label).join(" · ");
                return (
                  <li key={i}>
                    <strong>{p.label}</strong>
                    {detail && <span className="muted"> · {detail}</span>}
                  </li>
                );
              })}
              {people.length > 5 && <li className="muted">{t("y {0} más", String(people.length - 5))}</li>}
            </ul>
          )}
        </div>
      )}

      <label className="field">
        <span>{t("Mensaje")}</span>
        <textarea value={text} onChange={(e) => setText(e.target.value)} />
        <small>
          {t(
            "A quien le escribas por primera vez le llega como solicitud: hasta que responda o la acepte puedes enviarle {0} mensajes.",
            MAX_REQUEST_MESSAGES,
          )}
        </small>
      </label>

      {problem && (
        <p className="alert" role="alert">
          {problem}
        </p>
      )}

      <div className="acciones">
        <button
          type="button"
          className="btn primary"
          disabled={sending || people.length === 0 || !text.trim()}
          onClick={() => void sendAll()}
        >
          {people.length === 1
            ? t("Enviar a 1 persona")
            : t("Enviar a {0} personas", String(people.length))}
        </button>
      </div>
    </div>
  );
}
