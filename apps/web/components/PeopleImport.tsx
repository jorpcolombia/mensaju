"use client";

import { useAuth } from "@clerk/nextjs";
import {
  MAX_BROADCAST_MEMBERS,
  type Conversation,
  type MatchBroadcastMembersResponse,
  type ResolveCustomerRequest,
} from "@messages/shared-types";
import { useId, useMemo, useState, type DragEvent } from "react";
import { apiFetch } from "../lib/api";
import { friendlyError } from "../lib/errors";
import { useMe } from "../lib/me";
import {
  findPeople,
  readRows,
  splitRows,
  type ImportedPerson,
  type ReadProblem,
} from "../lib/peopleImport";
import { guessPhoneCountry, phoneCountries } from "../lib/phoneCountries";
import { useT } from "./I18n";

/** What came of the last import, to tell the person in plain words. */
interface Outcome {
  added: number;
  /** Found, but already in the list. */
  already: number;
  /** Found, but beyond what the plan lets a list hold. */
  noRoom: number;
  /** Rows of people with no conversation with the account yet. */
  missing: ImportedPerson[];
}

/** A request may name each person in up to three ways. */
const MAX_IDS = MAX_BROADCAST_MEMBERS * 3;

/**
 * Adds people to a broadcast list from a spreadsheet: an Excel or CSV file, or rows copied from one.
 * Columns may be in any order, with or without titles; whoever has no conversation with the account
 * yet is listed apart, since a list only holds people the account already talks to.
 */
export function PeopleImport({
  accountId,
  selected,
  max,
  onChange,
  onClose,
}: {
  accountId: string;
  selected: Conversation[];
  max: number;
  onChange: (members: Conversation[]) => void;
  onClose: () => void;
}) {
  const t = useT();
  const id = useId();
  const { getToken } = useAuth();
  const { me } = useMe();
  const countries = useMemo(() => phoneCountries(t), [t]);
  const accountCountry = me?.accounts.find((a) => a.id === accountId)?.country;
  const [guessed] = useState(guessPhoneCountry);
  const [chosenCountry, setCountry] = useState<string | null>(null);
  // The account's own country, once known, unless the person picked another.
  const country =
    chosenCountry ??
    (accountCountry && countries.some((c) => c.code === accountCountry) ? accountCountry : guessed);
  const [rows, setRows] = useState<string[][]>([]);
  const [source, setSource] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");
  const [numbersAre, setNumbersAre] = useState<"phone" | "govId">("phone");
  const [problem, setProblem] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const found = useMemo(() => findPeople(rows, { numbersAre, country }), [rows, numbersAre, country]);
  const tooMany = found.people.length > MAX_BROADCAST_MEMBERS;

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
    setOutcome(null);
    const read = await readRows(file);
    if (typeof read === "string") {
      setProblem(PROBLEMS[read]);
      return;
    }
    setPasted("");
    setRows(read);
    setSource(file.name);
  }

  function paste(text: string) {
    setPasted(text);
    setProblem(null);
    setOutcome(null);
    setSource(null);
    setRows(splitRows(text));
  }

  function drop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    void open(e.dataTransfer.files[0]);
  }

  async function add() {
    const people = found.people.slice(0, MAX_BROADCAST_MEMBERS);
    const customers: ResolveCustomerRequest[] = [];
    for (const person of people) {
      if (customers.length + person.ids.length > MAX_IDS) break;
      customers.push(...person.ids);
    }
    setBusy(true);
    setProblem(null);
    try {
      const { members, notFound } = await apiFetch<MatchBroadcastMembersResponse>(
        "/broadcast-lists/match",
        await getToken(),
        { method: "POST", body: JSON.stringify({ accountId, customers }) },
      );
      const missingIds = new Set(notFound.map((c) => `${c.type}:${c.value}`));
      const missing = people.filter((p) => p.ids.every((i) => missingIds.has(`${i.type}:${i.value}`)));
      const chosen = new Set(selected.map((c) => c.id));
      const fresh = members.filter((m) => !chosen.has(m.id));
      const room = Math.max(0, max - selected.length);
      onChange([...selected, ...fresh.slice(0, room)]);
      setOutcome({
        added: Math.min(fresh.length, room),
        already: members.length - fresh.length,
        noRoom: Math.max(0, fresh.length - room),
        missing,
      });
      setRows([]);
      setPasted("");
      setSource(null);
    } catch (err) {
      setProblem(friendlyError(t, err, t("No pudimos buscar a esas personas. Inténtalo de nuevo.")));
    }
    setBusy(false);
  }

  return (
    <div className="importar" role="group" aria-labelledby={`${id}-titulo`}>
      <div className="acciones">
        <h4 id={`${id}-titulo`}>{t("Agregar desde Excel o CSV")}</h4>
        <button type="button" className="btn small" onClick={onClose}>
          {t("Cerrar")}
        </button>
      </div>
      <p className="muted">
        {t(
          "Cada fila es una persona, con su celular, su correo o su número de documento. Las columnas pueden estar en cualquier orden y no hace falta preparar nada.",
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

      {problem && (
        <p className="alert" role="alert">
          {problem}
        </p>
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
          </p>
          {tooMany && (
            <p className="muted">
              {t(
                "Solo se usarán las primeras {0}: es lo máximo que puede tener una lista.",
                String(MAX_BROADCAST_MEMBERS),
              )}
            </p>
          )}
          {found.people.length > 0 && (
            <ul className="importar-muestra">
              {found.people.slice(0, 5).map((p, i) => (
                <li key={i}>
                  <strong>{p.label}</strong>
                  {p.label !== p.ids[0]!.value && <span className="muted"> · {p.ids[0]!.value}</span>}
                </li>
              ))}
              {found.people.length > 5 && (
                <li className="muted">{t("y {0} más", String(found.people.length - 5))}</li>
              )}
            </ul>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <div className="acciones">
          <button
            type="button"
            className="btn primary"
            disabled={busy || found.people.length === 0}
            onClick={() => void add()}
          >
            {busy ? t("Buscando…") : t("Agregar a la lista")}
          </button>
        </div>
      )}

      {outcome && (
        <div className="importar-resultado" role="status">
          <p className={outcome.added ? "ok" : "muted"}>
            {outcome.added === 1
              ? t("Listo: agregamos 1 persona a la lista.")
              : outcome.added
                ? t("Listo: agregamos {0} personas a la lista.", String(outcome.added))
                : t("No se agregó a nadie nuevo.")}
            {outcome.already > 0 &&
              ` ${
                outcome.already === 1
                  ? t("1 ya estaba en la lista.")
                  : t("{0} ya estaban en la lista.", String(outcome.already))
              }`}
          </p>
          {outcome.noRoom > 0 && (
            <p className="alert">
              {t(
                "{0} personas no cupieron: tu plan permite {1} por lista.",
                String(outcome.noRoom),
                String(max),
              )}
            </p>
          )}
          {outcome.missing.length > 0 && (
            <details className="importar-faltan">
              <summary>
                {outcome.missing.length === 1
                  ? t("1 persona aún no tiene una conversación con esta cuenta")
                  : t(
                      "{0} personas aún no tienen una conversación con esta cuenta",
                      String(outcome.missing.length),
                    )}
              </summary>
              <p className="muted">
                {t(
                  "Solo puedes agregar a quienes ya te han escrito o a quienes ya les escribiste. Envíales un primer mensaje y luego vuelve a cargar la lista.",
                )}
              </p>
              <ul>
                {outcome.missing.map((p, i) => (
                  <li key={i}>
                    {p.label}
                    {p.label !== p.ids[0]!.value && <span className="muted"> · {p.ids[0]!.value}</span>}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
