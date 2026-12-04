import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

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
});
