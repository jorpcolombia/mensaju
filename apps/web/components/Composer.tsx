"use client";

import dynamic from "next/dynamic";
import { DOCUMENT_TYPES, MAX_ATTACHMENT_BYTES, type Message, type Sticker } from "@messages/shared-types";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { drafts } from "../lib/drafts";
import { forgetTyping, reportTyping } from "../lib/live";
import type { useStickers } from "../lib/stickers";
import { attachmentTypeFor, preparePhoto, type VoiceInfo } from "../lib/upload";
import { FileCard, formatSize } from "./AttachmentView";
import { EmojiPicker } from "./EmojiPicker";
import { AttachIcon, CheckIcon, CloseIcon, FileIcon, MicIcon, PlayIcon, SendIcon, SmileIcon } from "./Icons";
import { Popover } from "./Popover";
import { StickerPicker } from "./StickerPicker";
import { VoiceRecorder } from "./VoiceRecorder";
import { useT } from "./I18n";

// Only those who open the GIF panel need its code.
const KlipyPicker = dynamic(() => import("./KlipyPicker").then((m) => m.KlipyPicker));

const MAX_FILES = 10;
const MAX_TEXT = 4096;
const ACCEPT = ["image/*", "video/*", "audio/*", ...Object.keys(DOCUMENT_TYPES).map((ext) => `.${ext}`)].join();

const hasTouch = () => window.matchMedia("(pointer: coarse)").matches;

export type Panel = "emojis" | "stickers" | "gifs" | null;
/** Something besides files that the attach menu offers, such as a location. */
export interface ComposerExtra {
  key: string;
  label: string;
  icon: ReactNode;
  onPick: () => void;
}
/** A saved text the team writes by typing "/" and its shortcut, already filled in for this conversation. */
export interface ComposerQuickReply {
  shortcut: string;
  text: string;
}
export interface ComposerHandle {
  attach: (files: File[]) => void;
  focus: () => void;
}

/** Where messages are written: text, emojis, stickers, files and voice notes. */
export function Composer({
  ref,
  conversationId,
  typing = true,
  getToken,
  stickers,
  panel,
  onPanel,
  context,
  editing,
  onCancelContext,
  onSend,
  onEdit,
  onProblem,
  extras = [],
  quickReplies = [],
}: {
  ref: Ref<ComposerHandle>;
  /** Where the draft is kept, and the conversation told that someone is typing. */
  conversationId: string;
  /** False where nobody is on the other side to see it, such as a broadcast list. */
  typing?: boolean;
  getToken: () => Promise<string | null>;
  stickers: ReturnType<typeof useStickers>;
  panel: Panel;
  onPanel: (panel: Panel) => void;
  /** The message being answered or edited. */
  context?: ReactNode;
  /** While set, the text box changes this message instead of writing another. */
  editing: Message | null;
  onCancelContext: () => void;
  onSend: (content: { text?: string; files?: File[]; voice?: VoiceInfo; sticker?: Sticker; viewOnce?: boolean }) => void;
  onEdit: (text: string) => void;
  onProblem: (problem: string | null) => void;
  /** What the attach menu offers besides files. */
  extras?: ComposerExtra[];
  /** Offered while the text is "/" and the start of a shortcut. */
  quickReplies?: ComposerQuickReply[];
}) {
  const t = useT();
  const [draft, setDraft] = useState(() => drafts.get(conversationId) ?? "");
  const [edited, setEdited] = useState("");
  const [files, setFiles] = useState<{ file: File; url: string }[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [recording, setRecording] = useState(false);
  /** The one photo or video goes to be seen once. */
  const [once, setOnce] = useState(false);
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  /** Where an emoji goes in the text, also when it is not focused. */
  const caretRef = useRef(0);
  const placeCaret = useRef(false);

  const text = editing ? edited : draft;
  function setText(next: string) {
    if (editing) return setEdited(next);
    setDraft(next);
    drafts.set(conversationId, next);
    if (typing && next.trim()) void reportTyping(conversationId, "text", getToken);
  }
  useEffect(() => {
    if (!editing) return;
    setEdited(editing.text ?? "");
    caretRef.current = editing.text?.length ?? 0;
    textRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.id]);

  const filesRef = useRef(files);
  filesRef.current = files;
  useEffect(() => () => filesRef.current.forEach(({ url }) => URL.revokeObjectURL(url)), []);

  async function attach(picked: File[]) {
    if (!picked.length || editing) return;
    onProblem(null);
    const room = MAX_FILES - filesRef.current.length;
    setPreparing(true);
    const ready = await Promise.all(picked.slice(0, room).map(preparePhoto));
    setPreparing(false);
    const problems = new Set<string>();
    if (picked.length > room) problems.add(t("Puedes enviar hasta {0} archivos por mensaje.", MAX_FILES));
    const good = ready.filter((file) => {
      const type = attachmentTypeFor(file);
      if (!type) problems.add(t("No se puede enviar «{0}»: ese tipo de archivo no está permitido.", file.name));
      else if (file.size > MAX_ATTACHMENT_BYTES[type]) {
        problems.add(t("«{0}» pasa del límite de {1}.", file.name, formatSize(t, MAX_ATTACHMENT_BYTES[type])));
      } else if (!file.size) problems.add(t("«{0}» está vacío.", file.name));
      else return true;
      return false;
    });
    setFiles((list) => [...list, ...good.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
    if (problems.size) onProblem([...problems].join(" "));
    if (!hasTouch()) textRef.current?.focus();
  }
  useImperativeHandle(ref, () => ({
    attach: (picked) => void attach(picked),
    focus: () => textRef.current?.focus(),
  }));

  // ---- Quick replies: "/" and the start of a shortcut ----
  const [pick, setPick] = useState(0);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const slash = !editing && quickReplies.length ? /^\/([a-z0-9_-]*)$/i.exec(text) : null;
  const matches =
    slash && dismissed !== text
      ? quickReplies.filter((r) => r.shortcut.startsWith(slash[1]!.toLowerCase())).slice(0, 8)
      : [];
  const picked = Math.min(pick, Math.max(matches.length - 1, 0));
  function applyReply(reply: ComposerQuickReply) {
    const next = reply.text.slice(0, MAX_TEXT);
    caretRef.current = next.length;
    setText(next);
    setPick(0);
    placeCaret.current = true;
  }

  const hasContent = text.trim() !== "" || files.length > 0;
  function submit() {
    if (!hasContent || preparing) return;
    if (editing) return onEdit(text.trim());
    const single = files.length === 1 && ["image", "video"].includes(attachmentTypeFor(files[0]!.file) ?? "");
    if (single && once) {
      // A view-once photo goes without a caption: the text, if any, follows as its own message.
      onSend({ files: [files[0]!.file], viewOnce: true });
      if (draft.trim()) onSend({ text: draft.trim() });
    } else {
      onSend({ text: draft.trim() || undefined, files: files.map(({ file }) => file) });
    }
    setOnce(false);
    files.forEach(({ url }) => URL.revokeObjectURL(url));
    setFiles([]);
    setDraft("");
    drafts.delete(conversationId);
    if (typing) forgetTyping(conversationId);
    caretRef.current = 0;
  }

  function insertEmoji(emoji: string) {
    const at = Math.min(caretRef.current, text.length);
    const next = text.slice(0, at) + emoji + text.slice(at);
    if (next.length > MAX_TEXT) return;
    caretRef.current = at + emoji.length;
    setText(next);
    // On a phone, focusing the text would bring the keyboard up over the emojis.
    placeCaret.current = !hasTouch();
  }
  useLayoutEffect(() => {
    if (!placeCaret.current) return;
    placeCaret.current = false;
    textRef.current?.focus();
    textRef.current?.setSelectionRange(caretRef.current, caretRef.current);
  }, [text]);

  return (
    <>
      {context && (
        <div className="respondiendo">
          <div className="cita">{context}</div>
          <button
            type="button"
            className="redondo"
            aria-label={editing ? t("Cancelar edición") : t("Cancelar respuesta")}
            onClick={onCancelContext}
          >
            <CloseIcon />
          </button>
        </div>
      )}
      {(files.length > 0 || preparing) && !editing && (
        <ul className="adjuntos" aria-label={t("Archivos por enviar")}>
          {files.map(({ file, url }) => {
            const type = attachmentTypeFor(file);
            return (
              <li key={url} className={type === "image" || type === "video" ? "con-vista" : undefined}>
                {type === "image" ? (
                  <img src={url} alt={file.name} />
                ) : type === "video" ? (
                  <>
                    <video src={`${url}#t=0.1`} preload="metadata" muted playsInline aria-label={file.name} />
                    <PlayIcon />
                  </>
                ) : (
                  <span className="documento">
                    <FileCard name={file.name} size={file.size} />
                  </span>
                )}
                <button
                  type="button"
                  className="redondo"
                  aria-label={t("Quitar {0}", file.name)}
                  onClick={() => {
                    URL.revokeObjectURL(url);
                    setFiles((list) => list.filter((f) => f.url !== url));
                  }}
                >
                  <CloseIcon />
                </button>
              </li>
            );
          })}
          {preparing && <li className="muted">{t("Preparando…")}</li>}
          {files.length === 1 && ["image", "video"].includes(attachmentTypeFor(files[0]!.file) ?? "") && (
            <li className="una-vez">
              <button
                type="button"
                className={once ? "redondo activo" : "redondo"}
                aria-pressed={once}
                title={t("Ver una vez")}
                onClick={() => setOnce(!once)}
              >
                1
              </button>
              <span className="visually-hidden">{t("Ver una vez")}</span>
            </li>
          )}
        </ul>
      )}
      {matches.length > 0 && (
        <ul className="sugerencias-rapidas" role="listbox" aria-label={t("Respuestas rápidas")}>
          {matches.map((reply, i) => (
            <li key={reply.shortcut} role="option" aria-selected={i === picked}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setPick(i)}
                onClick={() => applyReply(reply)}
              >
                <code>/{reply.shortcut}</code>
                <span>{reply.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {recording ? (
        <VoiceRecorder
          onRecording={() => typing && void reportTyping(conversationId, "audio", getToken)}
          onCancel={(problem) => {
            setRecording(false);
            if (problem) onProblem(problem);
          }}
          onSend={(file, voice) => {
            setRecording(false);
            if (typing) forgetTyping(conversationId);
            onSend({ files: [file], voice });
          }}
        />
      ) : (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape from any of its fields closes the panel or the reply
        <form
          className="redactar"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            if (panel) onPanel(null);
            else if (context) onCancelContext();
          }}
        >
          <input
            ref={fileRef}
            hidden
            type="file"
            multiple
            accept={ACCEPT}
            onChange={(e) => {
              void attach(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="redondo"
            aria-label={t("Emojis, stickers y GIFs")}
            aria-expanded={panel !== null}
            onClick={() => onPanel(panel ? null : "emojis")}
          >
            <SmileIcon />
          </button>
          {!editing && (
            <button
              type="button"
              className="redondo"
              aria-label={extras.length ? t("Adjuntar") : t("Adjuntar fotos, videos, audios o documentos")}
              aria-expanded={extras.length ? Boolean(menu) : undefined}
              onClick={(e) => (extras.length ? setMenu(e.currentTarget) : fileRef.current?.click())}
            >
              <AttachIcon />
            </button>
          )}
          <textarea
            ref={textRef}
            rows={1}
            maxLength={MAX_TEXT}
            aria-label={t("Mensaje")}
            placeholder={files.length ? t("Añade un comentario") : t("Escribe un mensaje")}
            value={text}
            onChange={(e) => {
              caretRef.current = e.target.selectionEnd;
              setText(e.target.value);
            }}
            onSelect={(e) => (caretRef.current = e.currentTarget.selectionEnd)}
            onPaste={(e) => {
              const pasted = Array.from(e.clipboardData.files);
              // Text copied from an office program also comes with a picture of itself.
              if (!pasted.length || e.clipboardData.types.includes("text/plain")) return;
              e.preventDefault();
              void attach(pasted);
            }}
            // The keyboard takes the place of the panel.
            onFocus={() => {
              if (hasTouch()) onPanel(null);
            }}
            onKeyDown={(e) => {
              if (matches.length) {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const step = e.key === "ArrowDown" ? 1 : -1;
                  return setPick((picked + step + matches.length) % matches.length);
                }
                if ((e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) || e.key === "Tab") {
                  e.preventDefault();
                  return applyReply(matches[picked]!);
                }
                if (e.key === "Escape") {
                  e.stopPropagation();
                  return setDismissed(text);
                }
              }
              // Enter sends; Shift+Enter adds a line. Ignore the Enter that confirms an IME suggestion.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
          />
          {hasContent || editing || preparing ? (
            <button
              key="enviar"
              className="redondo enviar"
              disabled={!hasContent || preparing}
              aria-label={editing ? t("Guardar cambio") : t("Enviar")}
            >
              {editing ? <CheckIcon /> : <SendIcon />}
            </button>
          ) : (
            <button
              key="grabar"
              type="button"
              className="redondo enviar"
              aria-label={t("Grabar nota de voz")}
              onClick={() => {
                onProblem(null);
                if (!navigator.mediaDevices || !("MediaRecorder" in window)) {
                  return onProblem(t("Este navegador no permite grabar notas de voz."));
                }
                onPanel(null);
                setRecording(true);
              }}
            >
              <MicIcon />
            </button>
          )}
        </form>
      )}
      {menu && (
        <Popover anchor={menu} align="left" label={t("Adjuntar")} onClose={() => setMenu(null)}>
          <div className="menu-adjuntar">
            <button
              type="button"
              onClick={() => {
                setMenu(null);
                fileRef.current?.click();
              }}
            >
              <FileIcon /> {t("Fotos, videos y documentos")}
            </button>
            {extras.map((extra) => (
              <button
                key={extra.key}
                type="button"
                onClick={() => {
                  setMenu(null);
                  extra.onPick();
                }}
              >
                {extra.icon} {extra.label}
              </button>
            ))}
          </div>
        </Popover>
      )}
      {panel && (
        <div className="expresiones">
          <div className="filtros" role="group" aria-label={t("Qué mostrar")}>
            <button type="button" aria-pressed={panel === "emojis"} onClick={() => onPanel("emojis")}>
              {t("Emojis")}
            </button>
            <button type="button" aria-pressed={panel === "stickers"} onClick={() => onPanel("stickers")}>
              {t("Stickers")}
            </button>
            <button type="button" aria-pressed={panel === "gifs"} onClick={() => onPanel("gifs")}>
              {t("GIFs")}
            </button>
          </div>
          {panel === "emojis" ? (
            <EmojiPicker onPick={insertEmoji} />
          ) : panel === "gifs" ? (
            <KlipyPicker getToken={getToken} onPick={(sticker) => onSend({ sticker })} />
          ) : (
            <StickerPicker stickers={stickers} onPick={(sticker) => onSend({ sticker })} />
          )}
        </div>
      )}
    </>
  );
}
