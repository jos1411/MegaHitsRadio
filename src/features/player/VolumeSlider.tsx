"use client";

import { usePlayer } from "./PlayerContext";

const RESTORED_VOLUME = 0.8;

/** Hidden on phones and coarse pointers (iOS ignores volume), unless there is silence to undo. */
export function VolumeSlider() {
  const { state, dispatch } = usePlayer();
  const { volume, muted } = state;
  const effectiveVolume = muted ? 0 : volume;
  const silent = effectiveVolume === 0;

  const toggleMute = () => {
    if (volume === 0) dispatch({ type: "SET_VOLUME", volume: RESTORED_VOLUME });
    if (muted || volume > 0) dispatch({ type: "TOGGLE_MUTE" });
  };

  return (
    <div className="mh-volume flex items-center gap-2" data-silent={silent || undefined}>
      <button
        type="button"
        onClick={toggleMute}
        aria-label={silent ? "Activar sonido" : "Silenciar"}
        className="flex h-11 w-11 items-center justify-center rounded-full text-muted transition-transform duration-150 hover:text-foreground active:scale-95"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
          <path d="M3 9v6h4l5 5V4L7 9H3z" />
          {silent ? (
            <path d="M16 8l6 8M22 8l-6 8" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
          ) : (
            <path d="M16.5 12a4.5 4.5 0 0 0-2.5-4.03v8.06A4.5 4.5 0 0 0 16.5 12z" />
          )}
        </svg>
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={effectiveVolume}
        onChange={(event) => {
          if (muted) dispatch({ type: "TOGGLE_MUTE" });
          dispatch({ type: "SET_VOLUME", volume: Number(event.target.value) });
        }}
        aria-label="Volumen"
        aria-valuetext={`${Math.round(effectiveVolume * 100)} %`}
        className="h-11 w-24 accent-accent"
      />
    </div>
  );
}
