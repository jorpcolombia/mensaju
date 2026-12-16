"use client";

import { MAX_POLL_OPTIONS, MIN_POLL_OPTIONS, type SendMessageRequest } from "@messages/shared-types";
import { useEffect, useRef, useState } from "react";
import { CloseIcon } from "./Icons";
import { useT } from "./I18n";

/** Writes a poll: a question and its options. */
export function PollDialog({
  onSend,
  onClose,
}: {
  onSend: (poll: NonNullable<SendMessageRequest["poll"]>) => void;
  onClose: () => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [multiple, setMultiple] = useState(false);
  useEffect(() => {
    ref.current!.showModal();
  }, []);

  const filled = options.map((o) => o.trim()).filter(Boolean);
  const repeated = new Set(filled.map((o) => o.toLocaleLowerCase())).size !== filled.length;
  const ready = question.trim() && filled.length >= MIN_POLL_OPTIONS && !repeated;
  return (
    <dialog ref={ref} className="dialogo" aria-labelledby="encuesta-titulo" onClose={onClose}>
      <header>
        <h2 id="encuesta-titulo">{t("Crear encuesta")}</h2>
        <button type="button" className="redondo" aria-label={t("Cerrar")} onClick={() => ref.current!.close()}>
          <CloseIcon />
        </button>
      </header>
      <form
        id="encuesta-form"
        className="dialogo-cuerpo"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ready) return;
          onSend({ question: question.trim(), options: filled, multiple });
          ref.current!.close();
        }}
      >
        <label className="stack">
          <span>{t("Pregunta")}</span>
          <input className="input" required maxLength={255} value={question} onChange={(e) => setQuestion(e.target.value)} />
        </label>
        <div className="stack">
          <span>{t("Opciones")}</span>
          {options.map((option, i) => (
            <input
              key={i}
              className="input"
              maxLength={100}
              aria-label={t("Opción {0}", i + 1)}
              placeholder={t("Opción {0}", i + 1)}
              value={option}
              onChange={(e) => {
                const next = options.map((o, j) => (j === i ? e.target.value : o));
                // A new empty box appears once the last one is used.
                if (i === options.length - 1 && e.target.value && options.length < MAX_POLL_OPTIONS) next.push("");
                setOptions(next);
              }}
            />
          ))}
          {repeated && <small className="error-texto">{t("Hay opciones repetidas.")}</small>}
        </div>
        <label className="opcion">
          <input type="checkbox" checked={multiple} onChange={(e) => setMultiple(e.target.checked)} />
          <span>{t("Permitir varias respuestas")}</span>
        </label>
      </form>
      <footer>
        <button type="button" className="btn" onClick={() => ref.current!.close()}>
          {t("Cancelar")}
        </button>
        <button form="encuesta-form" className="btn primary" disabled={!ready}>
          {t("Enviar")}
        </button>
      </footer>
    </dialog>
  );
}
