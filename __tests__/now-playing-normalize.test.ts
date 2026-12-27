import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  getNowPlayingStatic: vi.fn(),
  getStationId: vi.fn(() => "1"),
}));
vi.mock("@/lib/azuracast", () => mocks);

import { GET } from "@/app/api/now-playing/route";
import { normalizeNowPlaying, parseAzuraCast, parseNowPlayingData } from "@/lib/now-playing";
import type { AzuraCastNowPlaying } from "@/lib/types";

const raw: AzuraCastNowPlaying = {
  station: { listen_url: "https://radio.example.com/listen/s/radio.mp3" },
  now_playing: {
    song: { title: "Song", artist: "Artist", art: "https://radio.example.com/art.jpg?a=1&b=2" },
    elapsed: 10,
    duration: 200,
    played_at: 1700000000,
  },
  playing_next: { song: { title: "Next", artist: "Other" } },
  listeners: { total: 5 },
  live: { is_live: false, streamer_name: "" },
};

const withSong = (art: string): AzuraCastNowPlaying => ({
  ...raw,
  now_playing: { ...raw.now_playing, song: { ...raw.now_playing.song, art } },
});

describe("normalizeNowPlaying", () => {
  it.each<[string, AzuraCastNowPlaying]>([
    ["AutoDJ with next track", raw],
    ["live DJ", { ...raw, live: { is_live: true, streamer_name: "DJ" } }],
    ["blank next title", { ...raw, playing_next: { song: { title: "  ", artist: "x" } } }],
    ["no next track", { ...raw, playing_next: null }],
    ["empty artwork", withSong("")],
    ["relative artwork", withSong("/static/art.jpg")],
    ["non-http artwork", withSong("data:image/png;base64,AA")],
  ])("matches the /api/now-playing route output: %s", async (_name, sample) => {
    mocks.getNowPlayingStatic.mockResolvedValue(sample);
    const response = await GET(new Request("http://localhost/api/now-playing"));
    expect(normalizeNowPlaying(sample)).toStrictEqual(await response.json());
  });
});

describe("parseAzuraCast", () => {
  it("returns normalised data, played_at and proxied song history", () => {
    const parsed = parseAzuraCast({
      ...raw,
      song_history: [
        { played_at: 1699999800, song: { title: "Old", artist: "B", art: "https://radio.example.com/old.jpg" } },
        { played_at: "bad", song: { title: "Broken", artist: "B", art: "" } },
        null,
      ],
    });
    expect(parsed?.playedAt).toBe(1700000000);
    expect(parsed?.data).toStrictEqual({
      ...normalizeNowPlaying(raw),
      history: [{
        title: "Old",
        artist: "B",
        artwork: `/api/art?url=${encodeURIComponent("https://radio.example.com/old.jpg")}`,
        playedAt: 1699999800,
      }],
    });
  });

  it.each([
    null,
    "nope",
    [],
    {},
    { ...raw, now_playing: null },
    { ...raw, listeners: undefined },
    { ...raw, live: {} },
    { ...raw, now_playing: { ...raw.now_playing, elapsed: "10" } },
    { ...raw, now_playing: { ...raw.now_playing, song: { title: 3, artist: "a", art: "" } } },
  ])("rejects malformed payload %#", (payload) => {
    expect(parseAzuraCast(payload)).toBeNull();
  });
});

describe("parseNowPlayingData", () => {
  it("accepts the route shape and rejects anything else", () => {
    const data = normalizeNowPlaying(raw);
    expect(parseNowPlayingData(data)).toStrictEqual(data);
    expect(parseNowPlayingData({ error: "unavailable" })).toBeNull();
    expect(parseNowPlayingData({ ...data, track: { title: "x" } })).toBeNull();
    expect(parseNowPlayingData({ ...data, duration: null })).toBeNull();
  });
});
