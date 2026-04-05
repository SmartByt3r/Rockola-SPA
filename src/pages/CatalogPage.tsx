import { useState, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router';
import { useRockola } from '../hooks/useRockola';
import { useToast } from '../hooks/useToast';
import { useSongs } from '../hooks/useSongs';
import { getDiskSide, SIDE_A_MAX } from '../types';
import type { SongMetadata } from '../types';

export default function CatalogPage() {
  const { enqueue, connectionState } = useRockola();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { songs: allSongs } = useSongs();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'A' | 'B' | 'empty'>('all');
  const [pulsing, setPulsing] = useState<number | null>(null);
  const pulseTimeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const songs = useMemo(() => {
    const matchesSearch = (song: SongMetadata) => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        song.title.toLowerCase().includes(q) ||
        song.artist.toLowerCase().includes(q) ||
        String(song.disk).padStart(3, '0').includes(q)
      );
    };

    const matchesFilter = (song: SongMetadata) => {
      if (filter === 'A') return song.disk <= SIDE_A_MAX;
      if (filter === 'B') return song.disk > SIDE_A_MAX;
      if (filter === 'empty') return !song.title;
      return true;
    };

    if (search || filter === 'A' || filter === 'B') {
      return allSongs.filter((s) => matchesFilter(s) && matchesSearch(s));
    }

    const result: SongMetadata[] = [];
    for (let i = 0; i <= SIDE_A_MAX; i++) {
      const a = allSongs[i];
      const b = allSongs[i + 100];
      if (matchesFilter(a) && matchesSearch(a)) result.push(a);
      if (matchesFilter(b) && matchesSearch(b)) result.push(b);
    }
    return result;
  }, [search, filter, allSongs]);

  const canEnqueue = connectionState === 'connected';

  const handleEnqueue = (song: SongMetadata) => {
    const label = song.title || `Disco ${String(song.disk).padStart(3, '0')}`;
    enqueue(song.disk);
    showToast(`"${label}" encolada`, String(song.disk).padStart(3, '0'));
    navigate('/');
    setPulsing(song.disk);
    clearTimeout(pulseTimeoutRef.current);
    pulseTimeoutRef.current = setTimeout(() => setPulsing(null), 500);
  };

  return (
    <div className="flex flex-col px-4 pt-6 gap-4">
      <div className="sticky top-0 z-30 -mx-4 px-4 pt-1 pb-3 bg-surface-dark/95 backdrop-blur">
        <header>
          <h1 className="font-display text-2xl font-bold text-jukebox-gold-light text-glow">
            Discos
          </h1>
          <p className="text-text-muted text-sm mt-0.5">200 slots disponibles</p>
        </header>

        <div className="relative mt-3">
          <input
            type="text"
            placeholder="Buscar por titulo, artista o numero..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-surface-card border border-jukebox-gold-dark/20 rounded-[var(--radius-button)] px-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-jukebox-gold/50 focus:ring-1 focus:ring-jukebox-gold/30"
          />
        </div>

        <div className="flex gap-2 mt-2 overflow-x-auto pb-1">
          {(['all', 'A', 'B', 'empty'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1 text-xs font-medium rounded-[var(--radius-pill)] border transition-colors ${
                filter === f
                  ? 'bg-jukebox-gold text-surface-dark border-jukebox-gold'
                  : 'bg-transparent text-text-muted border-jukebox-gold-dark/20 hover:text-text-secondary'
              }`}
            >
              {f === 'all' ? 'Todos' : f === 'empty' ? 'Vacíos' : `Lado ${f}`}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        {songs.map((song) => (
          <button
            key={song.disk}
            onClick={() => canEnqueue && handleEnqueue(song)}
            disabled={!canEnqueue}
            className={`bg-surface-card border border-jukebox-gold-dark/10 rounded-[var(--radius-jukebox)] p-4 text-left hover:border-jukebox-gold/50 active:scale-[0.97] md:hover:-translate-y-0.5 md:hover:scale-[1.02] transition-all group disabled:opacity-50 disabled:active:scale-100 ${pulsing === song.disk ? 'animate-enqueue-pulse' : ''}`}
          >
            <div className="w-full mb-2">
              {song.coverUrl ? (
                <div className="w-full aspect-square rounded-[var(--radius-button)] overflow-hidden border border-jukebox-gold-dark/20 shadow-[0_0_18px_rgba(255,215,0,0.06)]">
                  <img
                    src={song.coverUrl}
                    alt={song.title || 'Cover'}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-full aspect-square rounded-[var(--radius-button)] bg-gradient-to-br from-surface-dark/70 to-surface-card/80 border border-jukebox-gold-dark/15 flex items-center justify-center">
                  <span className="text-lg font-mono font-bold text-jukebox-gold/60">
                    {String(song.disk).padStart(3, '0')}
                  </span>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-mono bg-surface-elevated px-1.5 py-0.5 rounded text-text-accent">
                {String(song.disk).padStart(3, '0')}
              </span>
              <span className="text-[10px] text-text-muted">
                Lado {getDiskSide(song.disk)}
              </span>
            </div>
            {song.title ? (
              <>
                <p className="text-sm text-text-primary truncate group-hover:text-jukebox-gold-light transition-colors">
                  {song.title}
                </p>
                <p className="text-xs text-text-muted truncate">{song.artist}</p>
              </>
            ) : (
              <p className="text-sm text-text-muted italic">Vacío (se encolará el número)</p>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
