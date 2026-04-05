import { useState } from 'react';
import { useRockola } from '../hooks/useRockola';
import { useToast } from '../hooks/useToast';
import { useSongs } from '../hooks/useSongs';
import { DISK_MIN, DISK_MAX, type FsmState } from '../types';

const STATE_LABELS: Record<FsmState, string> = {
  HOMING: 'Iniciando',
  IDLE: 'Listo',
  RELEASING_BRAKE: 'Soltando freno',
  SEEKING: 'Buscando disco',
  BRAKING: 'Frenando',
  LOWERING_ARM: 'Bajando brazo',
  PLAYING: 'Reproduciendo',
  RAISING_ARM: 'Subiendo brazo',
  ERROR: 'Error',
  LOAD_HOMING: 'Carga: Iniciando',
  LOAD_IDLE: 'Carga: Listo',
  LOAD_RELEASING_BRAKE: 'Carga: Soltando freno',
  LOAD_SEEKING: 'Carga: Buscando',
  LOAD_BRAKING: 'Carga: Frenando',
};

const STATE_COLORS: Record<string, string> = {
  PLAYING: 'text-status-playing',
  IDLE: 'text-jukebox-gold',
  ERROR: 'text-status-error',
  SEEKING: 'text-status-seeking',
  HOMING: 'text-status-seeking',
  DEFAULT: 'text-text-secondary',
};

function getStateColor(state: FsmState): string {
  return STATE_COLORS[state] ?? STATE_COLORS.DEFAULT;
}

export default function NowPlayingPage() {
  const { status, enqueue, skip, stop, connectionState } = useRockola();
  const { showToast } = useToast();
  const { songs } = useSongs();
  const [diskInput, setDiskInput] = useState('');

  const currentSong = status && status.disk >= 0 ? songs[status.disk] : null;
  const queueSongs = status ? status.queue.map((disk) => songs[disk]) : [];

  const handleEnqueue = () => {
    const num = Number(diskInput);
    if (!isNaN(num) && num >= DISK_MIN && num <= DISK_MAX) {
      enqueue(num);
      const song = songs[num];
      const label = song?.title || `Disco ${String(num).padStart(3, '0')}`;
      showToast(`"${label}" encolada`, String(num).padStart(3, '0'));
      setDiskInput('');
    }
  };

  const handleSkip = () => {
    skip();
    showToast('Canción saltada');
  };

  const isSkipEnabled = status && ['PLAYING', 'SEEKING', 'RELEASING_BRAKE', 'BRAKING', 'LOWERING_ARM', 'RAISING_ARM'].includes(status.state);

  if (!status) {
    return (
      <div className="flex flex-col items-center justify-center px-4 pt-20 gap-4">
        <h1 className="font-display text-3xl font-bold text-jukebox-gold-light text-glow tracking-wide">
          ROCKOLA
        </h1>
        <p className="text-text-muted text-sm">
          {connectionState === 'connecting' ? 'Conectando al ESP32...' : 'Sin conexion con el ESP32'}
        </p>
        {connectionState === 'connecting' && (
          <div className="w-6 h-6 border-2 border-jukebox-gold border-t-transparent rounded-full animate-spin" />
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center px-4 pt-4 pb-24 gap-6 w-full max-w-sm mx-auto">
      <header className="text-center w-full flex justify-between items-center px-2">
        <h1 className="font-display text-xl font-bold text-jukebox-gold-light tracking-wide">
          ROCKOLA
        </h1>
        <div className={`text-xs font-semibold px-3 py-1 rounded-full border border-current ${getStateColor(status.state)}`}>
          {STATE_LABELS[status.state]}
          {status.freePlay && ' • Aleatorio'}
        </div>
      </header>

      <section className="w-full flex flex-col items-center mt-2">
        <div className="w-64 h-64 sm:w-72 sm:h-72 mb-6 rounded-lg border border-jukebox-gold-dark/40 shadow-[0_0_40px_rgba(255,215,0,0.05)] overflow-hidden bg-surface-elevated flex items-center justify-center relative">
          {currentSong && currentSong.coverUrl ? (
            <img
              src={currentSong.coverUrl}
              alt={currentSong.title ? `${currentSong.artist} — ${currentSong.title}` : 'Cover'}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface-panel">
              <span className="text-7xl font-mono font-bold text-jukebox-gold-dark/40">
                {status.disk >= 0 ? String(status.disk).padStart(3, '0') : '---'}
              </span>
            </div>
          )}
        </div>

        <div className="text-center w-full px-2">
          <h2 className="font-display text-2xl font-bold text-text-primary truncate mb-1 text-glow">
            {currentSong?.title || (status.disk >= 0 ? 'Sin título' : 'Sin disco')}
          </h2>
          <p className="text-text-secondary text-lg truncate mb-1">
            {currentSong?.artist || (status.disk >= 0 ? 'Artista desconocido' : '---')}
          </p>
          {currentSong?.album && (
            <p className="text-text-muted text-sm truncate">
              {currentSong.album} {currentSong.year ? `(${currentSong.year})` : ''}
            </p>
          )}
        </div>
      </section>

      <section className="w-full flex justify-center items-center gap-8 my-2">
        <button
          onClick={stop}
          className="w-12 h-12 flex items-center justify-center bg-surface-panel text-jukebox-cherry border border-jukebox-cherry/30 rounded-full active:scale-95 transition-all hover:bg-jukebox-cherry/20 glow-cherry"
          title="Detener y limpiar cola"
        >
          <span className="text-xl">⏹</span>
        </button>
        
        <button
          onClick={handleSkip}
          disabled={!isSkipEnabled}
          className={`w-16 h-16 flex items-center justify-center rounded-full text-2xl transition-all ${
            isSkipEnabled 
              ? 'gold-gradient text-surface-dark active:scale-95 shadow-[0_0_20px_rgba(255,215,0,0.3)]' 
              : 'bg-surface-card text-text-muted border border-jukebox-gold-dark/20 cursor-not-allowed opacity-50'
          }`}
          title="Siguiente canción"
        >
          <span>⏭</span>
        </button>
      </section>

      <section className="w-full mt-4">
        <div className="flex justify-between items-center mb-3 px-1 border-b border-jukebox-gold-dark/20 pb-2">
          <h3 className="text-sm font-semibold text-text-secondary uppercase tracking-widest">
            Siguiente
          </h3>
          <span className="text-xs font-mono font-medium text-jukebox-gold bg-jukebox-gold-dark/20 px-2.5 py-1 rounded-full border border-jukebox-gold-dark/30">
            {status.queueCount} en cola
          </span>
        </div>
        
        {queueSongs.length > 0 && (
          <ul className="space-y-2 mb-4">
            {queueSongs.map((song, idx) => (
              <li
                key={`${song.disk}-${idx}`}
                className="flex items-center gap-3 bg-surface-card rounded-[var(--radius-button)] px-3 py-2 border border-jukebox-gold-dark/10"
              >
                {song?.coverUrl ? (
                  <img
                    src={song.coverUrl}
                    alt={song.title || 'Cover'}
                    className="w-12 h-12 rounded object-cover border border-jukebox-gold-dark/20"
                  />
                ) : (
                  <div className="w-12 h-12 rounded bg-surface-elevated border border-jukebox-gold-dark/15 flex items-center justify-center">
                    <span className="text-xs font-mono text-jukebox-gold/60">
                      {String(song.disk).padStart(3, '0')}
                    </span>
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-text-primary truncate font-medium">
                    {song.title || 'Sin titulo'}
                  </p>
                  <p className="text-xs text-text-muted truncate">
                    {song.artist || 'Sin artista'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="w-full flex gap-3 p-3 bg-surface-panel rounded-[var(--radius-jukebox)] border border-jukebox-gold-dark/20">
        <input
          type="number"
          min={DISK_MIN}
          max={DISK_MAX}
          value={diskInput}
          onChange={(e) => setDiskInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleEnqueue()}
          placeholder="000"
          className="w-20 bg-surface-card border border-jukebox-gold-dark/30 rounded-[var(--radius-button)] px-2 py-2 text-center font-mono text-text-primary focus:outline-none focus:border-jukebox-gold/50 focus:ring-1 focus:ring-jukebox-gold/30"
        />
        <button
          onClick={handleEnqueue}
          className="flex-1 bg-surface-elevated text-jukebox-gold-light border border-jukebox-gold-dark/40 hover:bg-jukebox-gold-dark/20 font-medium py-2 rounded-[var(--radius-button)] active:scale-95 transition-all text-sm"
        >
          Encolar
        </button>
      </section>
    </div>
  );
}
