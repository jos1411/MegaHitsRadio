"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { usePlayer } from "./PlayerContext";

const OPTIONS = [15, 30, 60];
const MINUTE_MS = 60_000;

interface Timer {
  minutes: number;
  deadline: number;
  left: number;
}

const SleepTimerContext = createContext<{ timer: Timer | null; start: (minutes: number) => void }>({
  timer: null,
  start: () => {},
});

/** Lives in the site shell, so the countdown survives navigation. */
export function SleepTimerProvider({ children }: { children: ReactNode }) {
  const { pauseStream } = usePlayer();
  const [timer, setTimer] = useState<Timer | null>(null);
  const deadline = timer?.deadline;

  useEffect(() => {
    if (!deadline) return;
    let done = false;
    // Judged on the clock: throttled or late timers reach the same verdict.
    const check = () => {
      if (done) return;
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        done = true;
        setTimer(null);
        pauseStream();
        return;
      }
      const left = Math.ceil(remaining / MINUTE_MS);
      setTimer((current) => (current && current.left !== left ? { ...current, left } : current));
    };
    const interval = setInterval(check, 1000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", check);
    };
  }, [deadline, pauseStream]);

  const start = (minutes: number) =>
    setTimer(minutes ? { minutes, deadline: Date.now() + minutes * MINUTE_MS, left: minutes } : null);

  return <SleepTimerContext.Provider value={{ timer, start }}>{children}</SleepTimerContext.Provider>;
}

export function SleepTimer() {
  const { timer, start } = useContext(SleepTimerContext);
  return (
    <select
      aria-label="Temporizador para pausar"
      value={timer?.minutes ?? 0}
      onChange={(event) => start(Number(event.target.value))}
      className="min-h-11 rounded-full border border-control bg-background px-3 text-sm text-muted hover:text-foreground"
    >
      <option value={0}>{timer ? "Quitar temporizador" : "Temporizador"}</option>
      {OPTIONS.map((minutes) => (
        <option key={minutes} value={minutes}>
          {timer?.minutes === minutes ? `Pausa en ${timer.left} min` : `Pausar en ${minutes} min`}
        </option>
      ))}
    </select>
  );
}
