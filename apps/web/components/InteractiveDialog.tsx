"use client";

import { MAX_BUTTONS, MAX_LIST_OPTIONS, MAX_OPTION_TITLE, type SendMessageRequest } from "@messages/shared-types";
import { useEffect, useRef, useState } from "react";
import { CloseIcon } from "./Icons";
import { useT } from "./I18n";

type Kind = "buttons" | "list";

/** Writes a message with buttons, or with a list of options, for the customer to tap one. */
export function InteractiveDialog({
  onSend,
  onClose,
}: {
  onSend: (content: { text: string; interactive: NonNullable<SendMessageRequest["interactive"]> }) => void;
  onClose: () => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<Kind>("buttons");
  const [text, setText] = useState("");
  const [button, setButton] = useState("");
  const [options, setOptions] = useState([{ title: "", description: "" }]);
  useEffect(() => {
    ref.current!.showModal();
  }, []);

  const max = kind === "buttons" ? MAX_BUTTONS : MAX_LIST_OPTIONS;
  const filled = options.slice(0, max).filter((o) => o.title.trim());
  const ready = text.trim() && filled.length > 0 && (kind === "buttons" || button.trim());
  return (
    <dialog ref={ref} className="dialogo" aria-labelledby="botones-titulo" onClose={onClose}>
      <header>
        <h2 id="botones-titulo">{t("Mensaje con opciones")}</h2>
        <button type="button" className="redondo" aria-label={t("Cerrar")} onClick={() => ref.current!.close()}>
          <CloseIcon />
        </button>
      </header>
      <form
        id="botones-form"
        className="dialogo-cuerpo"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ready) return;
          onSend({
            text: text.trim(),
            interactive: {
              type: kind,
              button: kind === "list" ? button.trim() : undefined,
              options: filled.map((o) => ({
                title: o.title.trim(),
                description: kind === "list" && o.description.trim() ? o.description.trim() : undefined,
              })),
            },
          });
          ref.current!.close();
        }}
      >
        <div className="row" role="radiogroup" aria-label={t("Tipo")}>
          {(["buttons", "list"] as const).map((k) => (
            <label key={k} className="opcion">
              <input type="radio" name="tipo" checked={kind === k} onChange={() => setKind(k)} />
              <span>{k === "buttons" ? t("Botones (hasta 3)") : t("Lista (hasta 10)")}</span>
            </label>
          ))}
        </div>
        <label className="stack">
          <span>{t("Mensaje")}</span>
          <textarea className="input" rows={3} maxLength={1024} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        {kind === "list" && (
          <label className="stack">
            <span>{t("Texto del botón que abre la lista")}</span>
            <input
              className="input"
              maxLength={MAX_OPTION_TITLE}
              placeholder={t("Ver opciones")}
              value={button}
              onChange={(e) => setButton(e.target.value)}
            />
          </label>
        )}
        <div className="stack">
          <span>{t("Opciones")}</span>
          {options.slice(0, max).map((option, i) => (
            <div key={i} className="stack">
              <input
                className="input"
                maxLength={MAX_OPTION_TITLE}
                aria-label={t("Opción {0}", i + 1)}
                placeholder={t("Opción {0}", i + 1)}
                value={option.title}
                onChange={(e) => {
                  const next = options.map((o, j) => (j === i ? { ...o, title: e.target.value } : o));
                  if (i === options.length - 1 && e.target.value && options.length < max) {
                    next.push({ title: "", description: "" });
                  }
                  setOptions(next);
                }}
              />
              {kind === "list" && option.title.trim() && (
                <input
                  className="input"
                  maxLength={72}
                  aria-label={t("Descripción de la opción {0} (opcional)", i + 1)}
                  placeholder={t("Descripción (opcional)")}
                  value={option.description}
                  onChange={(e) =>
                    setOptions(options.map((o, j) => (j === i ? { ...o, description: e.target.value } : o)))
                  }
                />
              )}
            </div>
          ))}
          <small className="muted">{t("Hasta {0} caracteres por opción.", MAX_OPTION_TITLE)}</small>
        </div>
      </form>
      <footer>
        <button type="button" className="btn" onClick={() => ref.current!.close()}>
          {t("Cancelar")}
        </button>
        <button form="botones-form" className="btn primary" disabled={!ready}>
          {t("Enviar")}
        </button>
      </footer>
    </dialog>
  );
}
