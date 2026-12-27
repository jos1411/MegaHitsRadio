import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Header } from '@/features/site/Header';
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

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
vi.mock('@/features/now-playing/useNowPlaying', () => ({ useNowPlaying: mocks.subscribe }));
vi.mock('@/features/player/PlayerContext', () => ({
  usePlayer: () => ({ state: { status: 'paused' }, playStream: mocks.playStream, pauseStream: mocks.pauseStream }),
}));
vi.mock('@/features/player/AudioPlayer', () => ({ AudioPlayer: () => null }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.subscribe.mockReturnValue({ data: radioData, status: 'live' });
});

describe('listener-first presentation', () => {
  it('preserves listener-only navigation and current location', () => {
    render(<Header />);
    expect(screen.getByRole('link', { name: site.name })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Escuchar' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Programación' })).toHaveAttribute('href', '/programacion');
    expect(screen.queryByRole('link', { name: /servicios|galería|contacto/i })).not.toBeInTheDocument();
  });

  it('shares one metadata subscription and surfaces current and next song', () => {
    render(<NowPlayingProvider><Hero /><DockedPlayer /></NowPlayingProvider>);
    expect(mocks.subscribe).toHaveBeenCalledOnce();
    expect(screen.getByRole('heading', { name: 'Canción actual', level: 1 })).toBeInTheDocument();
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
    expect(screen.getByRole('link', { name: /programación/i })).toHaveAttribute('href', '/programacion');
  });
});
