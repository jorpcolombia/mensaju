"use client";

import type { T } from "../lib/i18n";
import { useEffect, useRef, useState } from "react";
import type { VoiceInfo } from "../lib/upload";
import { formatDuration, Waveform } from "./AudioPlayer";
import { SendIcon, TrashIcon } from "./Icons";
import { useT } from "./I18n";

/** iPhones can't play what other browsers record by default, so what every device plays goes first. */
const FORMATS = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/ogg;codecs=opus"];
const EXTENSIONS: Record<string, string> = { "audio/mp4": "m4a", "audio/webm": "webm", "audio/ogg": "ogg" };
const SAMPLE_MS = 80;
const MAX_LEVELS = 64;
const MIN_MS = 500;

/** The loudness of the whole recording in at most 64 steps, relative to its loudest moment. */
export function summarize(samples: number[]): number[] {
  const size = Math.max(1, samples.length / MAX_LEVELS);
  const levels = Array.from({ length: Math.min(MAX_LEVELS, samples.length) }, (_, i) =>
    Math.max(...samples.slice(Math.floor(i * size), Math.max(Math.floor((i + 1) * size), Math.floor(i * size) + 1))),
  );
  const loudest = Math.max(0.02, ...levels);
  return levels.map((level) => Math.round((level / loudest) * 100));
}

function problemWith(t: T, err: unknown): string {
  const name = err instanceof Error ? err.name : "";
  if (name === "NotAllowedError") return t("Permite el micrófono en tu navegador para grabar una nota de voz.");
  if (name === "NotFoundError") return t("No encontramos un micrófono en este dispositivo.");
  return t("No pudimos grabar en este navegador.");
}

/** Takes the place of the text box while recording. It starts as soon as it shows. */
export function VoiceRecorder({
  onSend,
  onCancel,
  onRecording,
}: {
  onSend: (file: File, voice: VoiceInfo) => void;
  /** With a message when it could not record. */
  onCancel: (problem?: string) => void;
  /** Called over and over while it records. */
  onRecording: () => void;
}) {
  const t = useT();
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [latest, setLatest] = useState<number[]>([]);
  const finish = useRef<() => void>(undefined);
  const callbacks = useRef({ onSend, onCancel, onRecording });
  callbacks.current = { onSend, onCancel, onRecording };

  useEffect(() => {
    let closed = false;
    let stop = () => {};
    void (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        const release = () => stream.getTracks().forEach((track) => track.stop());
        if (closed) return release();
        stop = release;

        const mimeType = FORMATS.find((format) => MediaRecorder.isTypeSupported(format));
        const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 48_000 });
        const context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 1024;
        context.createMediaStreamSource(stream).connect(analyser);
        const wave = new Float32Array(analyser.fftSize);
        const samples: number[] = [];
        const chunks: Blob[] = [];
        const startedAt = performance.now();
        const timer = setInterval(() => {
          analyser.getFloatTimeDomainData(wave);
          samples.push(Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length));
          setLatest(samples.slice(-40).map((v) => Math.min(100, v * 400)));
          setElapsed(performance.now() - startedAt);
          callbacks.current.onRecording();
        }, SAMPLE_MS);
        stop = () => {
          // Once is enough: sending it stops it, and then so does leaving the page.
          stop = () => {};
          clearInterval(timer);
          if (recorder.state !== "inactive") recorder.stop();
          release();
          void context.close();
        };

        recorder.ondataavailable = (e) => void chunks.push(e.data);
        finish.current = () => {
          finish.current = undefined;
          const durationMs = Math.round(performance.now() - startedAt);
          recorder.onstop = () => {
            // The API takes the type alone, without its codecs.
            const type = (recorder.mimeType || mimeType || "audio/webm").split(";")[0]!;
            const file = new File(chunks, `nota-de-voz.${EXTENSIONS[type] ?? "audio"}`, { type });
            if (durationMs < MIN_MS || !file.size) callbacks.current.onCancel();
            else callbacks.current.onSend(file, { durationMs, waveform: summarize(samples) });
          };
          stop();
        };
        recorder.start();
        setElapsed(0);
      } catch (err) {
        stop();
        if (!closed) callbacks.current.onCancel(problemWith(t, err));
      }
    })();
    return () => {
      closed = true;
      stop();
    };
    // The recording starts once, whatever happens to the texts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="redactar grabando" role="group" aria-label={t("Nota de voz")}>
      <button type="button" className="redondo" aria-label={t("Descartar nota de voz")} onClick={() => onCancel()}>
        <TrashIcon />
      </button>
      <span className="grabando-estado">
        <i aria-hidden="true" />
        <span role="timer">{elapsed === null ? t("Preparando el micrófono…") : formatDuration(elapsed)}</span>
        <Waveform levels={latest} />
      </span>
      <button
        type="button"
        className="redondo enviar"
        autoFocus
        disabled={elapsed === null}
        aria-label={t("Enviar nota de voz")}
        onClick={() => finish.current?.()}
      >
        <SendIcon />
      </button>
    </div>
  );
}
