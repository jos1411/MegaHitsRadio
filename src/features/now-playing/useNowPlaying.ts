"use client";

import { useEffect, useState } from "react";

import {
  DIRECT_NOW_PLAYING_URL,
  parseAzuraCast,
  parseNowPlayingData,
} from "@/lib/now-playing";
import type { NowPlayingData } from "@/lib/types";

export type NowPlayingStatus =
  | "connecting"
  | "live"
  | "reconnecting"
  | "offline";

export interface UseNowPlayingResult {
  data: NowPlayingData | null;
  status: NowPlayingStatus;
}

const FALLBACK_URL = "/api/now-playing";
const VISIBLE_POLL_MS = 15_000;
const HIDDEN_POLL_MS = 60_000;
const REQUEST_TIMEOUT_MS = 8_000;
const SONG_END_DELAY_MS = 2_000;
const INITIAL_BACKOFF_MS = 2_000;
const MAX_BACKOFF_MS = 60_000;
const OFFLINE_AFTER_FAILURES = 4;
// The static file and the HTTP cache lag behind, so an older `elapsed` is
// expected; a newer one means our estimate is behind.
const ELAPSED_BEHIND_TOLERANCE_S = 5;
const ELAPSED_AHEAD_TOLERANCE_S = 30;

interface Sample {
  data: NowPlayingData;
  playedAt: number | null;
}

/** Progress of the current song, measured on the client clock. */
interface SongClock {
  playedAt: number | null;
  elapsed: number;
  at: number;
  endAt: number | null;
}

const withoutElapsed = (data: NowPlayingData) => JSON.stringify({ ...data, elapsed: 0 });

export function useNowPlaying(): UseNowPlayingResult {
  const [state, setState] = useState<UseNowPlayingResult>({ data: null, status: "connecting" });

  useEffect(() => {
    let disposed = false;
    let busy = false;
    let refreshAgain = false;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    let clock: SongClock | null = null;
    let published: UseNowPlayingResult = { data: null, status: "connecting" };

    function publish(data: NowPlayingData | null, status: NowPlayingStatus) {
      if (data === published.data && status === published.status) return;
      published = { data, status };
      setState(published);
    }

    async function request(url: string, parse: (payload: unknown) => Sample | null) {
      const current = new AbortController();
      controller = current;
      const timeout = setTimeout(() => current.abort(), REQUEST_TIMEOUT_MS);
      try {
        // No custom headers: they would force a CORS preflight.
        const response = await fetch(url, { credentials: "omit", cache: "no-cache", signal: current.signal });
        return response.ok ? parse(await response.json()) : null;
      } catch {
        return null;
      } finally {
        clearTimeout(timeout);
      }
    }

    /** Returns the previous object when only `elapsed` moved as expected. */
    function merge({ data, playedAt }: Sample): NowPlayingData {
      const previous = published.data;
      const now = Date.now();
      const clamp = (seconds: number) =>
        Math.max(0, data.duration > 0 ? Math.min(seconds, data.duration) : seconds);
      const current =
        clock &&
        previous &&
        previous.track.title === data.track.title &&
        previous.track.artist === data.track.artist &&
        previous.duration === data.duration &&
        (playedAt === null || clock.playedAt === null || playedAt === clock.playedAt)
          ? clock
          : null;

      const incoming = clamp(data.elapsed);
      const expected = current ? clamp(current.elapsed + (now - current.at) / 1000) : incoming;
      const drifted =
        !current ||
        incoming > expected + ELAPSED_BEHIND_TOLERANCE_S ||
        incoming < expected - ELAPSED_AHEAD_TOLERANCE_S;
      const elapsed = drifted ? incoming : expected;

      // Skew-free: only durations are added to the client clock. Stale samples
      // estimate a later end, so keep the earliest one for this song.
      const endAt =
        !data.isLive && data.duration > 0 ? now + (data.duration - data.elapsed) * 1000 : null;
      clock = {
        playedAt: playedAt ?? current?.playedAt ?? null,
        elapsed,
        at: now,
        endAt: endAt === null ? null : Math.min(endAt, current?.endAt ?? endAt),
      };

      const history = data.history ?? previous?.history;
      const next: NowPlayingData = { ...data, elapsed, ...(history && { history }) };
      if (previous && !drifted && withoutElapsed(previous) === withoutElapsed(next)) {
        // Deliberately in place: no re-render, yet a progress bar mounted later
        // (SongTime seeds itself from `elapsed`) still starts at the right point.
        previous.elapsed = elapsed;
        return previous;
      }
      return next;
    }

    function schedule() {
      clearTimeout(timer);
      const hidden = document.visibilityState === "hidden";
      let delay = hidden ? HIDDEN_POLL_MS : VISIBLE_POLL_MS;
      if (failures > 0) {
        const backoff = Math.min(INITIAL_BACKOFF_MS * 2 ** (failures - 1), MAX_BACKOFF_MS);
        const jittered = backoff * (0.5 + Math.random() * 0.5);
        delay = hidden ? Math.max(jittered, HIDDEN_POLL_MS) : jittered;
      } else if (clock?.endAt != null) {
        const untilSongEnd = clock.endAt + SONG_END_DELAY_MS - Date.now();
        if (untilSongEnd > 0) delay = Math.min(delay, untilSongEnd);
      }
      timer = setTimeout(refresh, delay);
    }

    async function refresh() {
      if (disposed) return;
      if (busy) {
        refreshAgain = true;
        return;
      }
      busy = true;
      clearTimeout(timer);

      let sample = await request(DIRECT_NOW_PLAYING_URL, parseAzuraCast);
      if (!sample && !disposed) {
        sample = await request(FALLBACK_URL, (payload) => {
          const data = parseNowPlayingData(payload);
          return data && { data, playedAt: null };
        });
      }
      if (disposed) return;
      busy = false;

      if (sample) {
        failures = 0;
        publish(merge(sample), "live");
      } else {
        failures += 1;
        const offline = !navigator.onLine || failures >= OFFLINE_AFTER_FAILURES;
        publish(published.data, offline ? "offline" : "reconnecting");
      }

      if (refreshAgain) {
        refreshAgain = false;
        void refresh();
      } else {
        schedule();
      }
    }

    function handleOnline() {
      failures = 0;
      if (published.status === "offline") publish(published.data, "reconnecting");
      void refresh();
    }

    function handleOffline() {
      publish(published.data, "offline");
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") void refresh();
      else if (!busy) schedule();
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibility);
    void refresh();

    return () => {
      disposed = true;
      clearTimeout(timer);
      controller?.abort();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  return state;
}
