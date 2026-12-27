/**
 * Client-safe now-playing normalisation and payload validation.
 *
 * `normalizeNowPlaying` must stay identical to the `/api/now-playing` output,
 * which already-open pages and the Android app consume.
 */
import type { AzuraCastNowPlaying, NowPlayingData, TrackHistoryEntry } from "./types";

export const DIRECT_NOW_PLAYING_URL =
  "https://radio.megahitsdiscomovil.com/api/nowplaying_static/megahitsradio.json";

export interface ParsedNowPlaying {
  data: NowPlayingData;
  /** Unix seconds when the current song started, on the station clock. */
  playedAt: number;
}

function proxyArt(art: string): string {
  if (!art) return "";
  try {
    const url = new URL(art);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return `/api/art?url=${encodeURIComponent(art)}`;
    }
  } catch {
    // Keep the raw value if it's not an absolute URL.
  }
  return art;
}

export function normalizeNowPlaying(np: AzuraCastNowPlaying): NowPlayingData {
  const nextSong = np.live.is_live ? null : np.playing_next?.song;
  return {
    nextTrack: nextSong?.title?.trim()
      ? { title: nextSong.title, artist: nextSong.artist }
      : null,
    track: {
      title: np.now_playing.song.title,
      artist: np.now_playing.song.artist,
      artwork: proxyArt(np.now_playing.song.art),
    },
    elapsed: np.now_playing.elapsed,
    duration: np.now_playing.duration,
    isLive: np.live.is_live,
    liveDJName: np.live.is_live ? np.live.streamer_name : null,
    listeners: np.listeners.total,
  };
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isNumber = (value: unknown): value is number => Number.isFinite(value);
const isSong = (value: unknown): value is Json & { title: string; artist: string } =>
  isObject(value) && isText(value.title) && isText(value.artist);

function parseHistory(entries: unknown[]): TrackHistoryEntry[] {
  return entries.flatMap((entry) => {
    if (!isObject(entry) || !isNumber(entry.played_at) || !isSong(entry.song)) return [];
    const { title, artist, art } = entry.song;
    return [{ title, artist, artwork: isText(art) ? proxyArt(art) : "", playedAt: entry.played_at }];
  });
}

/** Validates a raw AzuraCast payload; returns null when it is unusable. */
export function parseAzuraCast(payload: unknown): ParsedNowPlaying | null {
  if (!isObject(payload)) return null;
  const { now_playing: current, listeners, live, playing_next: next, song_history: history } = payload;
  if (!isObject(current) || !isObject(listeners) || !isObject(live)) return null;
  const { song, elapsed, duration, played_at: playedAt } = current;
  if (!isSong(song) || !isNumber(elapsed) || !isNumber(duration) || !isNumber(playedAt)) return null;
  if (!isNumber(listeners.total) || typeof live.is_live !== "boolean") return null;

  const data = normalizeNowPlaying({
    station: { listen_url: "" },
    now_playing: {
      song: { title: song.title, artist: song.artist, art: isText(song.art) ? song.art : "" },
      elapsed,
      duration,
      played_at: playedAt,
    },
    playing_next: isObject(next) && isSong(next.song) ? { song: next.song } : null,
    listeners: { total: listeners.total },
    live: { is_live: live.is_live, streamer_name: isText(live.streamer_name) ? live.streamer_name : "" },
  });
  if (Array.isArray(history)) data.history = parseHistory(history);
  return { data, playedAt };
}

/** Validates the `/api/now-playing` JSON; returns null when it is unusable. */
export function parseNowPlayingData(payload: unknown): NowPlayingData | null {
  if (!isObject(payload)) return null;
  const { nextTrack: next, track, elapsed, duration, isLive, liveDJName, listeners } = payload;
  if (!isSong(track) || !isText(track.artwork)) return null;
  if (!isNumber(elapsed) || !isNumber(duration) || !isNumber(listeners) || typeof isLive !== "boolean") return null;
  return {
    nextTrack: isSong(next) ? { title: next.title, artist: next.artist } : null,
    track: { title: track.title, artist: track.artist, artwork: track.artwork },
    elapsed,
    duration,
    isLive,
    liveDJName: isText(liveDJName) ? liveDJName : null,
    listeners,
  };
}
