import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Header } from '@/features/site/Header';
import { ScheduleProvider } from '@/features/schedule/ScheduleAvailability';
import { Hero } from '@/features/site/Hero';
import { DockedPlayer } from '@/features/site/DockedPlayer';
import { NowPlayingProvider } from '@/features/now-playing/NowPlayingContext';
import type { NowPlayingData } from '@/lib/types';
import { site } from '@/content/site';

const mocks = vi.hoisted(() => ({ playStream: vi.fn(), pauseStream: vi.fn(), subscribe: vi.fn() }));
const radioData: NowPlayingData = {
  track: { title: 'Canción actual', artist: 'Artista', artwork: '/api/art?url=current' },
  nextTrack: { title: 'Otro tema', artist: 'Otra banda' },
  isLive: false, liveDJName: null, listeners: 4, elapsed: 8, duration: 120,
};

const upcomingShow = { id: 1, name: 'Show', start_timestamp: 4_000_000_000, end_timestamp: 4_000_003_600 };
function stubSchedule(programs: unknown[]) {
  const fetch = vi.fn().mockImplementation(async () => Response.json(programs));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
afterEach(() => { vi.unstubAllGlobals(); });

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
vi.mock('@/features/now-playing/useNowPlaying', () => ({ useNowPlaying: mocks.subscribe }));
vi.mock('@/features/player/PlayerContext', () => ({
  usePlayer: () => ({ state: { status: 'paused', blocked: false }, playStream: mocks.playStream, pauseStream: mocks.pauseStream }),
}));
vi.mock('@/features/player/AudioPlayer', () => ({ AudioPlayer: () => null }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.subscribe.mockReturnValue({ data: radioData, status: 'live' });
});

describe('listener-first presentation', () => {
  it('preserves listener-only navigation and current location', async () => {
    stubSchedule([upcomingShow]);
    render(<ScheduleProvider><Header /></ScheduleProvider>);
    await screen.findByRole('link', { name: 'Programación' });
    expect(screen.getByRole('link', { name: site.name })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Escuchar' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Programación' })).toHaveAttribute('href', '/programacion');
    expect(screen.queryByRole('link', { name: /servicios|galería|contacto/i })).not.toBeInTheDocument();
  });

  it('shares one metadata subscription and surfaces current and next song', () => {
    render(<NowPlayingProvider><Hero /><DockedPlayer /></NowPlayingProvider>);
    expect(mocks.subscribe).toHaveBeenCalledOnce();
    expect(screen.getByRole('heading', { name: 'Mega Hits Radio', level: 1 })).toHaveClass('sr-only');
    expect(screen.getByRole('heading', { name: 'Canción actual', level: 2 })).toHaveClass('line-clamp-2');
    expect(screen.getAllByText('Canción actual')).toHaveLength(2);
    expect(screen.queryByText(/\boyentes\b/i)).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Próxima canción' })).toHaveTextContent('Otro tema');
    expect(screen.getByRole('region', { name: 'Próxima canción' })).toHaveTextContent('Otra banda');
    const play = screen.getByRole('button', { name: 'Escuchar en vivo' });
    fireEvent.click(play);
    expect(mocks.playStream).toHaveBeenCalledOnce();
    expect(screen.getByTestId('tuner-decoration')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
  });

  it('keeps cover dimensions and shows the logo when the art fails', () => {
    render(<NowPlayingProvider><Hero /></NowPlayingProvider>);
    const cover = screen.getByRole('img', { name: 'Carátula de Canción actual' });
    expect(cover).toHaveAttribute('src', '/api/art?url=current');
    expect(cover).toHaveAttribute('width', '512');
    fireEvent.error(cover);
    expect(cover).toHaveAttribute('src', '/icons/megahits-logo.webp');
    expect(cover).toHaveAttribute('width', '512');
    expect(cover).toHaveAccessibleName('Logo de Mega Hits Radio');
  });

  it('loads only the hero artwork with priority, since it is the largest paint', () => {
    render(<NowPlayingProvider><Hero /><DockedPlayer /></NowPlayingProvider>);
    const hero = screen.getByRole('img', { name: 'Carátula de Canción actual' });
    expect(hero).toHaveAttribute('fetchpriority', 'high');
    expect(hero).toHaveAttribute('loading', 'eager');
    expect(hero).toHaveAttribute('decoding', 'async');
    const dock = screen.getByRole('complementary', { name: 'Reproductor persistente' }).querySelector('img');
    expect(dock).toHaveAttribute('src', '/api/art?url=current');
    expect(dock).not.toHaveAttribute('fetchpriority');
    expect(dock).not.toHaveAttribute('loading');
    expect(dock).not.toHaveAttribute('decoding');
  });

  it('omits the unknown next row without blocking play or programming', () => {
    mocks.subscribe.mockReturnValue({ data: null, status: 'offline' });
    render(<NowPlayingProvider><Hero /></NowPlayingProvider>);
    expect(screen.getByRole('heading', { name: 'Mega Hits Radio' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Escuchar en vivo' })).toBeEnabled();
    expect(screen.queryByRole('region', { name: 'Próxima canción' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /programación/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Recién sonaron' })).not.toBeInTheDocument();
  });

  it.each([
    ['has no programs', []],
    ['only has finished programs', [{ ...upcomingShow, start_timestamp: 1, end_timestamp: 2 }]],
  ])('keeps the schedule out of navigation and hero when the station %s', async (_case, programs) => {
    const fetch = stubSchedule(programs);
    render(<ScheduleProvider><Header /><NowPlayingProvider><Hero /></NowPlayingProvider></ScheduleProvider>);
    await act(async () => {});
    expect(fetch).toHaveBeenCalledOnce();
    expect(screen.queryByRole('link', { name: /programación/i })).not.toBeInTheDocument();
  });

  it('links to the schedule from the hero once programs exist', async () => {
    stubSchedule([upcomingShow]);
    render(<ScheduleProvider><NowPlayingProvider><Hero /></NowPlayingProvider></ScheduleProvider>);
    expect(await screen.findByRole('link', { name: /ver programación/i })).toHaveAttribute('href', '/programacion');
  });

  it.each([
    [{ isLive: true, liveDJName: 'Ana' }, 'DJ Ana en vivo', true],
    [{ isLive: true, liveDJName: null }, 'DJ en vivo', true],
    [{ isLive: false, liveDJName: null }, 'Al aire', false],
  ])('reserves the red dot for a real live DJ: %o', (live, text, dot) => {
    mocks.subscribe.mockReturnValue({ data: { ...radioData, ...live }, status: 'live' });
    render(<NowPlayingProvider><Hero /></NowPlayingProvider>);
    const badge = screen.getByTestId('on-air');
    expect(badge).toHaveTextContent(text);
    expect(badge.querySelector('.bg-live') !== null).toBe(dot);
    expect(screen.queryByText('En vivo')).not.toBeInTheDocument();
  });

  it('lists at most five recent songs below the next one, without extra requests', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const history = Array.from({ length: 7 }, (_, i) => ({ title: `Anterior ${i}`, artist: 'X', artwork: '/x', playedAt: i }));
    mocks.subscribe.mockReturnValue({ data: { ...radioData, history }, status: 'live' });
    render(<NowPlayingProvider><Hero /></NowPlayingProvider>);
    const region = screen.getByRole('region', { name: 'Recién sonaron' });
    expect(within(region).getAllByRole('listitem').map((item) => item.textContent)).toEqual(
      [0, 1, 2, 3, 4].map((i) => `Anterior ${i} · X`),
    );
    expect(screen.getByRole('region', { name: 'Próxima canción' }).compareDocumentPosition(region))
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(region.querySelector('img')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});
