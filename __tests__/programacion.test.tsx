import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProgramacionView } from '@/features/schedule/ProgramacionView';
import ProgramacionPage from '@/app/programacion/page';
import { isOnAir, parseStationProgramming } from '@/features/schedule/stationProgramming';

const midnight = Date.parse('2026-12-04T06:00:00Z');
const event = {
  id: 7,
  name: 'Nombre del DJ',
  title: 'Sonidos nocturnos',
  description: 'Selección de la emisora.',
  start_timestamp: (midnight - 3_600_000) / 1000,
  end_timestamp: (midnight + 3_600_000) / 1000,
};

function scheduleResponse(payload: unknown, status = 200) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(payload, { status })));
}

beforeEach(() => { vi.spyOn(Date, 'now').mockReturnValue(midnight - 1_800_000); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const at = (id: number, title: string, hours: number) => ({
  id, name: title, start_timestamp: midnight / 1000 + hours * 3600, end_timestamp: midnight / 1000 + (hours + 1) * 3600,
});

describe('station programming', () => {
  it('introduces the programming page without promising live show information', async () => {
    scheduleResponse([]);
    render(<ProgramacionPage />);
    expect(screen.getByText('Consultá los horarios de los programas de Mega Hits Radio.')).toBeInTheDocument();
    expect(await screen.findByText('No hay programas anunciados.')).toBeInTheDocument();
  });
  it('preserves a real cross-midnight interval, using inclusive start and exclusive end', () => {
    const [show] = parseStationProgramming([event]);
    expect(show).toMatchObject({ title: event.title, description: event.description });
    expect(isOnAir(show, midnight)).toBe(true);
    expect(isOnAir(show, event.start_timestamp * 1000)).toBe(true);
    expect(isOnAir(show, event.end_timestamp * 1000)).toBe(false);
  });

  it('renders the actual public program with station time and non-interactive rows', async () => {
    scheduleResponse([event]);
    render(<ProgramacionView />);
    expect(await screen.findByRole('heading', { name: event.title })).toBeInTheDocument();
    expect(screen.getByText(event.description)).toBeInTheDocument();
    expect(screen.getByText(/23:00.*01:00/)).toBeInTheDocument();
    expect(screen.getByText(/hora de Costa Rica/i)).toBeInTheDocument();
    expect(screen.getByRole('listitem')).not.toHaveAttribute('tabindex');
  });

  it('distinguishes an empty show schedule from an unavailable service', async () => {
    scheduleResponse([]);
    const empty = render(<ProgramacionView />);
    expect(await screen.findByText('No hay programas anunciados.')).toBeInTheDocument();
    empty.unmount();
    scheduleResponse({}, 503);
    render(<ProgramacionView />);
    expect(await screen.findByText('No pudimos cargar la programación.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('groups by day, hides finished shows and marks now and next', async () => {
    vi.mocked(Date.now).mockReturnValue(Date.parse('2026-12-04T18:30:00Z')); // Friday 12:30 in Costa Rica
    scheduleResponse([at(1, 'Ya pasó', 8), at(2, 'Ahora', 12), at(3, 'Después', 14), at(4, 'Otro día', 36), at(5, 'Domingo show', 60)]);
    render(<ProgramacionView />);
    const today = await screen.findByRole('region', { name: 'Hoy' });
    expect(screen.queryByText('Ya pasó')).not.toBeInTheDocument();
    expect(screen.getAllByRole('region').map((region) => within(region).getByRole('heading', { level: 2 }).textContent))
      .toEqual(['Hoy', 'Mañana', expect.stringMatching(/^Domingo/)]);
    const [now, next] = within(today).getAllByRole('listitem');
    expect(now).toHaveTextContent('Al aire');
    expect(now).toHaveAttribute('aria-current', 'true');
    expect(next).toHaveTextContent('Sigue');
    expect(screen.getAllByText('Sigue')).toHaveLength(1);
  });

  it('refreshes a stale schedule and keeps the old one if the refresh fails', async () => {
    vi.mocked(Date.now).mockRestore();
    vi.useFakeTimers({ now: midnight - 1_800_000 });
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json([event]))
      .mockResolvedValueOnce(Response.json([{ ...event, title: 'Nuevo' }]))
      .mockRejectedValue(new Error('down'));
    vi.stubGlobal('fetch', fetch);
    render(<ProgramacionView />);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(5 * 60_000));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('heading', { name: 'Nuevo' })).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(5 * 60_000));
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(screen.getByRole('heading', { name: 'Nuevo' })).toBeInTheDocument();
    expect(screen.queryByText('No pudimos cargar la programación.')).not.toBeInTheDocument();
  });

  it('asks search engines to skip the page only while there is nothing to list', async () => {
    const robots = () => document.querySelector('meta[name="robots"]');
    scheduleResponse([event]);
    const full = render(<ProgramacionView />);
    await screen.findByRole('heading', { name: event.title });
    expect(robots()).toBeNull();
    full.unmount();
    scheduleResponse([]);
    render(<ProgramacionView />);
    expect(await screen.findByRole('link', { name: 'Escuchar la radio' })).toHaveAttribute('href', '/');
    expect(robots()).toHaveAttribute('content', 'noindex');
  });
});
