import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PlayerStatus } from '@/features/player/PlayerStatus';
import { SleepTimer, SleepTimerProvider } from '@/features/player/SleepTimer';
import { VolumeSlider } from '@/features/player/VolumeSlider';
import { TrackAnnouncer } from '@/features/now-playing/TrackAnnouncer';
import { TrackCover } from '@/features/now-playing/TrackCover';
import { DockedPlayer } from '@/features/site/DockedPlayer';
import { ListenButton } from '@/features/site/ListenButton';
import { ShareButton } from '@/features/site/ShareButton';
import type { NowPlayingData } from '@/lib/types';

const mocks = vi.hoisted(() => ({
  state: { status: 'idle', blocked: false, volume: 0.8, muted: false },
  playStream: vi.fn(), pauseStream: vi.fn(), dispatch: vi.fn(),
  nowPlaying: { data: null as NowPlayingData | null, status: 'live' },
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
vi.mock('@/features/player/PlayerContext', () => ({
  usePlayer: () => ({ state: mocks.state, playStream: mocks.playStream, pauseStream: mocks.pauseStream, dispatch: mocks.dispatch }),
}));
vi.mock('@/features/now-playing/NowPlayingContext', () => ({ useSharedNowPlaying: () => mocks.nowPlaying }));

const song = (title: string, artist = 'Banda'): NowPlayingData => ({
  track: { title, artist, artwork: '' }, isLive: false, liveDJName: null, listeners: 1, elapsed: 0, duration: 100,
});

function setVisibility(value: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(value);
  act(() => { document.dispatchEvent(new Event('visibilitychange')); });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.state = { status: 'idle', blocked: false, volume: 0.8, muted: false };
  mocks.nowPlaying = { data: song('Tema'), status: 'live' };
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'share');
  Reflect.deleteProperty(navigator, 'clipboard');
});

describe('player status line', () => {
  it.each([
    ['loading', false, 'Conectando…'],
    ['buffering', false, 'Cargando audio…'],
    ['reconnecting', false, 'Reconectando…'],
    ['offline', false, 'Sin internet. Volvemos apenas haya conexión.'],
    ['paused', true, 'Audio bloqueado. Tocá para escuchar.'],
    ['paused', false, ''],
    ['idle', false, ''],
    ['playing', false, ''],
  ])('%s (blocked %s) reads "%s" in one reserved line', (status, blocked, text) => {
    Object.assign(mocks.state, { status, blocked });
    render(<PlayerStatus />);
    expect(screen.getByTestId('player-status').textContent).toBe(text);
    expect(screen.getByTestId('player-status')).toHaveClass('h-5');
  });

  it('animates the small equaliser only while really playing in a visible tab', () => {
    mocks.state.status = 'buffering';
    const view = render(<PlayerStatus />);
    expect(screen.queryByTestId('equaliser')).not.toBeInTheDocument();
    mocks.state.status = 'playing';
    view.rerender(<PlayerStatus />);
    expect(screen.getByTestId('equaliser').children).toHaveLength(3);
    setVisibility('hidden');
    expect(screen.queryByTestId('equaliser')).not.toBeInTheDocument();
    setVisibility('visible');
    expect(screen.getByTestId('equaliser')).toBeInTheDocument();
  });

  it.each([
    ['idle', 'Escuchar en vivo'], ['paused', 'Escuchar en vivo'], ['playing', 'Pausar'], ['buffering', 'Pausar'],
    ['loading', 'Cancelar'], ['reconnecting', 'Cancelar'], ['offline', 'Cancelar'],
  ])('keeps one clear button while %s: %s', (status, label) => {
    mocks.state.status = status;
    render(<ListenButton />);
    const button = screen.getByRole('button', { name: label });
    expect(button).not.toHaveAttribute('aria-pressed');
    fireEvent.click(button);
    expect(label === 'Escuchar en vivo' ? mocks.playStream : mocks.pauseStream).toHaveBeenCalledOnce();
  });
});

describe('docked player', () => {
  it('is one row: cover, one-line title and artist, and a 48 px play button', () => {
    mocks.nowPlaying.data = song('Un título larguísimo que no cabe en un teléfono', 'Una banda con nombre largo');
    render(<DockedPlayer />);
    const dock = screen.getByRole('complementary', { name: 'Reproductor persistente' });
    expect(dock.firstElementChild).not.toHaveClass('flex-wrap');
    expect(dock.querySelector('img')).toBeInTheDocument();
    expect(screen.getByText('Un título larguísimo que no cabe en un teléfono')).toHaveClass('truncate');
    expect(screen.getByText('Una banda con nombre largo')).toHaveClass('truncate');
    expect(screen.getByRole('button', { name: 'Escuchar en vivo' })).toHaveClass('h-12', 'w-12');
  });

  it('shows a short state in place of the artist, so nothing moves', () => {
    mocks.state.status = 'offline';
    render(<DockedPlayer />);
    expect(screen.getByText('Sin internet')).toHaveClass('truncate');
    expect(screen.queryByText('Banda')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Sin internet. Volvemos apenas haya conexión.');
  });

  it('names a live DJ without repeating the prefix', () => {
    mocks.nowPlaying.data = { ...song('Set'), isLive: true, liveDJName: 'DJ Ana' };
    render(<DockedPlayer />);
    expect(screen.getByText('DJ Ana en vivo')).toBeInTheDocument();
  });
});

describe('volume', () => {
  it('has Spanish labels, a percentage value and a 44 px mute target', () => {
    render(<VolumeSlider />);
    expect(screen.getByRole('slider', { name: 'Volumen' })).toHaveAttribute('aria-valuetext', '80 %');
    const mute = screen.getByRole('button', { name: 'Silenciar' });
    expect(mute).toHaveClass('h-11', 'w-11');
    expect(mute).not.toHaveAttribute('aria-pressed');
    fireEvent.click(mute);
    expect(mocks.dispatch).toHaveBeenCalledWith({ type: 'TOGGLE_MUTE' });
  });

  it('offers to unmute, and restores an audible level from a saved zero', () => {
    mocks.state.muted = true;
    const view = render(<VolumeSlider />);
    expect(screen.getByRole('button', { name: 'Activar sonido' })).toBeInTheDocument();
    Object.assign(mocks.state, { muted: false, volume: 0 });
    view.rerender(<VolumeSlider />);
    fireEvent.click(screen.getByRole('button', { name: 'Activar sonido' }));
    expect(mocks.dispatch).toHaveBeenCalledWith({ type: 'SET_VOLUME', volume: 0.8 });
  });
});

describe('sleep timer', () => {
  const choose = (value: string) => fireEvent.change(screen.getByRole('combobox', { name: 'Temporizador para pausar' }), { target: { value } });
  const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const tree = (control: boolean) => <SleepTimerProvider>{control ? <SleepTimer /> : null}</SleepTimerProvider>;

  beforeEach(() => { vi.useFakeTimers({ now: 0 }); });

  it.each([15, 30, 60])('pauses once, after %i minutes and not before', (minutes) => {
    render(tree(true));
    choose(String(minutes));
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent(`Pausa en ${minutes} min`);
    tick(minutes * 60_000 - 1000);
    expect(mocks.pauseStream).not.toHaveBeenCalled();
    tick(1000);
    expect(mocks.pauseStream).toHaveBeenCalledOnce();
    expect(screen.getByRole('combobox')).toHaveValue('0');
    tick(3_600_000);
    expect(mocks.pauseStream).toHaveBeenCalledOnce();
  });

  it('can be switched off', () => {
    render(tree(true));
    choose('15');
    choose('0');
    tick(3_600_000);
    expect(mocks.pauseStream).not.toHaveBeenCalled();
  });

  it('follows the clock when a background tab starves the interval', () => {
    render(tree(true));
    choose('30');
    vi.setSystemTime(31 * 60_000);
    setVisibility('visible');
    expect(mocks.pauseStream).toHaveBeenCalledOnce();
  });

  it('keeps running after its control leaves the page', () => {
    const view = render(tree(true));
    choose('15');
    view.rerender(tree(false));
    tick(15 * 60_000);
    expect(mocks.pauseStream).toHaveBeenCalledOnce();
  });
});

describe('share', () => {
  const press = () => act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Compartir' })); });
  const define = (name: string, value: unknown) => Object.defineProperty(navigator, name, { configurable: true, value });

  it('uses the native share sheet and does not copy', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    define('share', share);
    define('clipboard', { writeText });
    render(<ShareButton />);
    await press();
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: `${window.location.origin}/` }));
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.queryByText('Enlace copiado')).not.toBeInTheDocument();
  });

  it.each([['is missing', undefined], ['fails', vi.fn().mockRejectedValue(new TypeError('no'))]])(
    'copies the link and confirms briefly when the share sheet %s', async (_case, share) => {
      vi.useFakeTimers();
      const writeText = vi.fn().mockResolvedValue(undefined);
      define('share', share);
      define('clipboard', { writeText });
      render(<ShareButton />);
      await press();
      expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/`);
      expect(screen.getByRole('status')).toHaveTextContent('Enlace copiado');
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

  it('stays quiet when the listener closes the share sheet', async () => {
    const writeText = vi.fn();
    define('share', vi.fn().mockRejectedValue(new DOMException('closed', 'AbortError')));
    define('clipboard', { writeText });
    render(<ShareButton />);
    await press();
    expect(writeText).not.toHaveBeenCalled();
  });

  it('says so when the link cannot be copied', async () => {
    define('clipboard', { writeText: vi.fn().mockRejectedValue(new Error('denied')) });
    render(<ShareButton />);
    await press();
    expect(screen.getByRole('status')).toHaveTextContent('No se pudo copiar');
  });
});

describe('song announcements', () => {
  it('announces each new song once, in one polite region', () => {
    const view = render(<TrackAnnouncer />);
    const region = screen.getByTestId('track-announcer');
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveClass('sr-only');
    expect(region).toBeEmptyDOMElement();
    const play = (title: string) => {
      mocks.nowPlaying = { data: song(title), status: 'live' };
      view.rerender(<TrackAnnouncer />);
    };
    play('Segunda');
    expect(region).toHaveTextContent('Suena Segunda, de Banda');
    const node = region.firstChild;
    play('Segunda');
    expect(region.firstChild).toBe(node);
    play('Tercera');
    expect(region).toHaveTextContent('Suena Tercera, de Banda');
    play('Segunda');
    expect(within(region).queryByText(/Segunda/)).not.toBeInTheDocument();
  });
});

describe('cover crossfade', () => {
  it('keeps the old art until the next one has loaded', () => {
    const images: { src: string; onload?: () => void; onerror?: () => void }[] = [];
    vi.stubGlobal('Image', class { src = ''; constructor() { images.push(this); } });
    const view = render(<TrackCover artwork="/a.jpg" title="Uno" />);
    view.rerender(<TrackCover artwork="/b.jpg" title="Dos" />);
    expect(screen.getByRole('img')).toHaveAttribute('src', '/a.jpg');
    expect(images.at(-1)?.src).toBe('/b.jpg');
    act(() => images.at(-1)?.onload?.());
    expect(screen.getByRole('img')).toHaveAttribute('src', '/b.jpg');
    expect(view.container.querySelector('img[aria-hidden="true"]')).toHaveAttribute('src', '/a.jpg');
  });

  it('falls back to the logo when the next art cannot load', () => {
    const images: { onerror?: () => void }[] = [];
    vi.stubGlobal('Image', class { constructor() { images.push(this); } });
    const view = render(<TrackCover artwork="/a.jpg" title="Uno" />);
    view.rerender(<TrackCover artwork="/b.jpg" title="Dos" />);
    act(() => images.at(-1)?.onerror?.());
    expect(screen.getByRole('img')).toHaveAttribute('src', '/icons/megahits-logo.webp');
  });
});
