"use client";

import { useEffect, useRef, useState } from "react";
import { PauseIcon, PlayIcon } from "./Icons";
import { useT } from "./I18n";

const SPEEDS = [1, 1.5, 2];
/** Only one plays at a time, across the whole page. */
let playing: HTMLAudioElement | null = null;

export const formatDuration = (ms: number) => {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

export function Waveform({ levels, progress = 1 }: { levels: number[]; progress?: number }) {
  return (
    <span className="onda" aria-hidden="true">
      {levels.map((level, i) => (
        <i
          key={i}
          className={i / levels.length < progress ? "oida" : undefined}
          style={{ height: `${Math.max(8, level)}%` }}
        />
      ))}
    </span>
  );
}

/** A voice note (with `waveform`) or any other audio. */
export function AudioPlayer({
  url,
  durationMs,
  waveform,
  onError,
  hasExpired,
  renew,
}: {
  url?: string;
  durationMs?: number;
  waveform?: number[];
  onError?: () => void;
  hasExpired?: (url: string) => boolean;
  renew?: () => Promise<string | undefined>;
}) {
  const t = useT();
  const ref = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [measured, setMeasured] = useState(0);
  const [speed, setSpeed] = useState(1);
  const wantsPlay = useRef(false);
  // Browsers don't know how long what they recorded is until it has played once.
  const total = durationMs || measured;

  function play() {
    const audio = ref.current!;
    if (playing !== audio) playing?.pause();
    playing = audio;
    wantsPlay.current = true;
    if (url && hasExpired?.(url)) return void renew?.();
    audio.play().catch(() => {});
  }
  // A link that was renewed while waiting to play carries on from where it was.
  useEffect(() => {
    const audio = ref.current!;
    const at = audio.dataset.at;
    if (at) audio.currentTime = Number(at);
    if (wantsPlay.current) audio.play().catch(() => {});
    return () => {
      audio.dataset.at = String(audio.currentTime);
    };
  }, [url]);
  // Taken off the page it would go on playing.
  useEffect(() => {
    const audio = ref.current!;
    return () => {
      audio.pause();
      if (playing === audio) playing = null;
    };
  }, []);
  useEffect(() => {
    if (ref.current) ref.current.playbackRate = speed;
  }, [speed, url, isPlaying]);

  return (
    <div className="audio">
      <audio
        ref={ref}
        src={url}
        preload={durationMs ? "none" : "metadata"}
        onPlay={() => setIsPlaying(true)}
        onPause={() => {
          setIsPlaying(false);
          wantsPlay.current = false;
        }}
        onEnded={() => setPosition(0)}
        onTimeUpdate={(e) => {
          if (!e.currentTarget.ended) setPosition(e.currentTarget.currentTime * 1000);
        }}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) setMeasured(e.currentTarget.duration * 1000);
        }}
        onError={onError}
      />
      <button
        type="button"
        className="redondo"
        aria-label={isPlaying ? t("Pausar") : t("Reproducir")}
        onClick={() => (isPlaying ? ref.current?.pause() : play())}
      >
        {isPlaying ? <PauseIcon /> : <PlayIcon />}
      </button>
      <span className={waveform ? "pista con-onda" : "pista"}>
        {waveform && <Waveform levels={waveform} progress={total ? position / total : 0} />}
        <input
          type="range"
          aria-label={t("Posición del audio")}
          aria-valuetext={formatDuration(position)}
          min={0}
          max={total || 1}
          step={100}
          value={Math.min(position, total)}
          onChange={(e) => {
            const at = Number(e.target.value);
            setPosition(at);
            if (ref.current) ref.current.currentTime = at / 1000;
          }}
        />
        <small>{formatDuration(isPlaying || position ? position : total)}</small>
      </span>
      <button
        type="button"
        className="velocidad"
        aria-label={t("Velocidad {0}. Cambiar", speed)}
        onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!)}
      >
        {String(speed).replace(".", ",")}×
      </button>
    </div>
  );
}
