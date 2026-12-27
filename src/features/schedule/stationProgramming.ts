export const stationTimeZone = 'America/Costa_Rica';
export const stationScheduleUrl = 'https://radio.megahitsdiscomovil.com/api/station/1/schedule';

export type StationProgram = { key: string; title: string; description: string; start: number; end: number };

const clean = (value: unknown) => typeof value === 'string' ? value.trim() : '';

export function parseStationProgramming(payload: unknown): StationProgram[] {
  if (!Array.isArray(payload)) throw new TypeError('Invalid station schedule');
  const programs = new Map<string, StationProgram>();
  for (const row of payload) {
    if (!row || typeof row !== 'object') continue;
    const { id, type, name, title: eventTitle, description, start_timestamp, end_timestamp } = row;
    const title = clean(eventTitle) || clean(name);
    if (!title || !Number.isSafeInteger(start_timestamp) || !Number.isSafeInteger(end_timestamp)) continue;
    const start = start_timestamp * 1000;
    const end = end_timestamp * 1000;
    if (start < 0 || end <= start || end > 8.64e15) continue;
    const key = JSON.stringify([type ?? '', id ?? '', start, end, title]);
    programs.set(key, { key, title, description: clean(description), start, end });
  }
  return [...programs.values()].sort((a, b) => a.start - b.start);
}

export function isOnAir(program: StationProgram, now: number): boolean {
  return program.start <= now && now < program.end;
}

const timeOptions = { timeZone: stationTimeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;
const clock = new Intl.DateTimeFormat('es-CR', timeOptions);
const dayClock = new Intl.DateTimeFormat('es-CR', { ...timeOptions, weekday: 'short', day: 'numeric', month: 'short' });
const date = new Intl.DateTimeFormat('es-CR', { timeZone: stationTimeZone, dateStyle: 'short' });
const weekday = new Intl.DateTimeFormat('es-CR', { timeZone: stationTimeZone, weekday: 'long', day: 'numeric', month: 'short' });
// Costa Rica has no daylight saving time, so tomorrow is always 24 hours away.
const DAY_MS = 86_400_000;

/** "Hoy", "Mañana" or the weekday; a show still on air belongs to today. */
export function dayLabel({ start }: StationProgram, now: number): string {
  const day = date.format(Math.max(start, now));
  if (day === date.format(now)) return 'Hoy';
  if (day === date.format(now + DAY_MS)) return 'Mañana';
  const label = weekday.format(start);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatStationProgram({ start, end }: StationProgram): string {
  return `${clock.format(start)} – ${(end - start < DAY_MS ? clock : dayClock).format(end)}`;
}
