import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { LuCog, LuMusic4, LuSearch, LuSkipForward, LuSquare } from 'react-icons/lu';
import { useRockola } from '../hooks/useRockola';
import { useToast } from '../hooks/useToast';
import { useSongs } from '../hooks/useSongs';
import { DISK_MAX, DISK_MIN, type FsmState } from '../types';
import { getRecommendedDisks, hasPlayHistory, PLAY_STATS_EVENT } from '../lib/playStats';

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

function seededShuffle(seed: number, items: number[]): number[] {
  let s = seed >>> 0;
  const next = () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export default function NowPlayingPage() {
  const { status, enqueue, skip, stop, connectionState } = useRockola();
  const { showToast } = useToast();
  const { songs } = useSongs();
  const [statsTick, setStatsTick] = useState(0);
  const [discoverySeed, setDiscoverySeed] = useState(() => Date.now());

  const currentSong = status && status.disk >= 0 ? songs[status.disk] : null;
  const queueSongs = status ? status.queue.map((disk) => songs[disk]) : [];
  const queueKey = (status?.queue ?? []).join(',');
  const currentDisk = status?.disk ?? -1;

  useEffect(() => {
    const refresh = () => {
      setStatsTick((prev) => prev + 1);
      setDiscoverySeed(Date.now());
    };
    window.addEventListener(PLAY_STATS_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(PLAY_STATS_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const recommendations = useMemo(() => {
    const queueDisks = queueKey
      ? queueKey.split(',').map((raw) => Number(raw)).filter((disk) => !Number.isNaN(disk))
      : [];

    const exclude = new Set<number>(queueDisks);
    if (currentDisk >= 0) exclude.add(currentDisk);

    const hasHistoryNow = hasPlayHistory();
    const historyBasedDisks = hasHistoryNow ? getRecommendedDisks(12, Array.from(exclude)) : [];
    const discoveryBase = seededShuffle(discoverySeed, Array.from({ length: DISK_MAX - DISK_MIN + 1 }, (_, i) => i + DISK_MIN));
    const candidateDisks = hasHistoryNow
      ? historyBasedDisks
      : discoveryBase.filter((disk) => !exclude.has(disk));

    const picked: typeof songs = [];
    for (const disk of candidateDisks) {
      const song = songs[disk];
      if (song && (song.title || song.artist)) {
        picked.push(song);
      }
      if (picked.length >= 6) break;
    }

    if (picked.length < 6) {
      const missing = songs.filter((song) => {
        return !exclude.has(song.disk) && !picked.some((s) => s.disk === song.disk) && (song.title || song.artist);
      });
      for (let i = missing.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = missing[i];
        missing[i] = missing[j];
        missing[j] = tmp;
      }
      return picked.concat(missing.slice(0, 6 - picked.length));
    }

    return picked;
  }, [songs, queueKey, currentDisk, statsTick, discoverySeed]);

  const hasHistory = useMemo(() => hasPlayHistory(), [statsTick]);

  const handleSkip = () => {
    skip();
    showToast('Canción saltada');
  };

  const handleRecommendedEnqueue = (disk: number) => {
    enqueue(disk);
    const song = songs[disk];
    const label = song?.title || `Disco ${String(disk).padStart(3, '0')}`;
    showToast(`"${label}" encolada`, String(disk).padStart(3, '0'));
  };

  const isSkipEnabled = status && ['PLAYING', 'SEEKING', 'RELEASING_BRAKE', 'BRAKING', 'LOWERING_ARM', 'RAISING_ARM'].includes(status.state);
  const isPlaying = status?.state === 'PLAYING';
  const isSeeking = status?.state === 'SEEKING' || status?.state === 'LOAD_SEEKING';
  const isError = status?.state === 'ERROR';
  const isIdleLike = status?.state === 'IDLE' || status?.state === 'LOAD_IDLE';
  const isHoming = status?.state === 'HOMING' || status?.state === 'LOAD_HOMING';
  const isReleasingBrake = status?.state === 'RELEASING_BRAKE' || status?.state === 'LOAD_RELEASING_BRAKE';
  const isBraking = status?.state === 'BRAKING' || status?.state === 'LOAD_BRAKING';
  const isArmLowering = status?.state === 'LOWERING_ARM';
  const isArmRaising = status?.state === 'RAISING_ARM';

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
        <div className="w-64 h-64 sm:w-72 sm:h-72 mb-6 rounded-xl border border-jukebox-gold-dark/40 chrome-rim overflow-hidden bg-surface-elevated flex items-center justify-center relative console-screen">
          {isPlaying && currentSong?.coverUrl ? (
            <img
              src={currentSong.coverUrl}
              alt={currentSong.title ? `${currentSong.artist} — ${currentSong.title}` : 'Cover'}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface-panel jukebox-grill px-5">
              {isPlaying ? (
                <div className="flex flex-col items-center gap-2 text-center">
                  <div className="relative w-20 h-20 flex items-center justify-center">
                    <span className="absolute inset-1 rounded-full border border-jukebox-neon-blue/40 console-music-wave" />
                    <span className="absolute inset-3 rounded-full border border-jukebox-neon-pink/30 console-music-wave [animation-delay:0.25s]" />
                    <LuMusic4 className="text-5xl text-jukebox-neon-blue console-music-note" />
                  </div>
                  <p className="text-jukebox-neon-blue text-[11px] font-semibold tracking-wider uppercase">
                    Reproduciendo ahora
                  </p>
                </div>
              ) : isSeeking ? (
                <div className="w-full flex flex-col items-center gap-2">
                  <div className="w-full flex items-center justify-center gap-3 [perspective:800px]">
                    <div className="w-16 h-20 rounded-md border border-jukebox-gold-dark/40 bg-surface-elevated/80 console-seek-card-left" />
                    <div className="w-20 h-24 rounded-md border border-jukebox-gold/40 bg-gradient-to-b from-jukebox-gold/30 to-jukebox-amber/15 console-seek-card-center" />
                    <div className="w-16 h-20 rounded-md border border-jukebox-gold-dark/40 bg-surface-elevated/80 console-seek-card-right" />
                  </div>
                  <p className="text-jukebox-gold-light text-[11px] font-semibold tracking-wider uppercase">
                    Buscando el siguiente disco
                  </p>
                </div>
              ) : isArmLowering || isArmRaising ? (
                <div className={`flex flex-col items-center gap-2 ${isArmLowering ? 'console-arm-lowering' : 'console-arm-lifting'}`}>
                  <div className="flex items-center gap-3 text-jukebox-gold-light">
                    <LuCog className="text-4xl console-gear-cw" />
                    <LuCog className="text-3xl text-jukebox-amber console-gear-ccw" />
                  </div>
                  <p className="text-[11px] tracking-widest text-text-secondary uppercase">
                    {isArmLowering ? 'Acercando aguja' : 'Retirando aguja'}
                  </p>
                </div>
              ) : isHoming ? (
                <div className="flex flex-col items-center gap-2 text-center">
                  <div className="w-12 h-12 rounded-full border-2 border-jukebox-gold-light/40 border-t-jukebox-gold animate-spin" />
                  <p className="text-jukebox-gold-light text-[11px] font-semibold tracking-wider uppercase">
                    Calibrando posición
                  </p>
                </div>
              ) : isReleasingBrake ? (
                <div className="flex flex-col items-center gap-2 text-center">
                  <LuCog className="text-4xl text-jukebox-amber console-gear-cw" />
                  <p className="text-jukebox-amber text-[11px] font-semibold tracking-wider uppercase">
                    Liberando freno
                  </p>
                </div>
              ) : isBraking ? (
                <div className="flex flex-col items-center gap-2 text-center console-brake">
                  <div className="w-14 h-14 rounded-full border-2 border-jukebox-cherry/40 bg-jukebox-cherry/10 flex items-center justify-center">
                    <span className="text-jukebox-cherry text-xl font-black">II</span>
                  </div>
                  <p className="text-jukebox-cherry text-[11px] font-semibold tracking-wider uppercase">
                    Frenando mecanismo
                  </p>
                </div>
              ) : isError ? (
                <div className="console-error text-center">
                  <p className="text-jukebox-cherry text-4xl font-black">ERR</p>
                  <p className="text-[11px] text-jukebox-cherry tracking-wider uppercase mt-1">Revisa la consola</p>
                </div>
              ) : isIdleLike ? (
                <div className="console-idle text-center">
                  <p className="text-jukebox-gold-light text-lg font-semibold">Lista para sonar</p>
                </div>
              ) : (
                <div className="w-full flex flex-col items-center gap-2">
                  <div className="w-full flex items-center justify-center gap-3 [perspective:800px]">
                    <div className="w-[3.5rem] h-[4.5rem] rounded-md border border-jukebox-neon-blue/30 bg-surface-elevated/70 console-generic-card-left" />
                    <div className="w-[4.5rem] h-[5.5rem] rounded-md border border-jukebox-neon-blue/50 bg-gradient-to-b from-jukebox-neon-blue/20 to-jukebox-neon-blue/5 console-generic-card-center" />
                    <div className="w-[3.5rem] h-[4.5rem] rounded-md border border-jukebox-neon-blue/30 bg-surface-elevated/70 console-generic-card-right" />
                  </div>
                  <p className="text-jukebox-neon-blue text-[11px] font-semibold tracking-wider uppercase">
                    Preparando reproducción
                  </p>
                </div>
              )}

            </div>
          )}
        </div>

        <div className="text-center w-full px-2">
          <p className="text-xs font-mono font-semibold text-jukebox-gold/80 tracking-wider mb-1">
            {status.disk >= 0 ? `Disco ${String(status.disk).padStart(3, '0')}` : 'Disco ---'}
          </p>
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
          <LuSquare className="text-xl" />
        </button>

        <Link
          to="/catalog"
          className="w-12 h-12 flex items-center justify-center bg-surface-panel text-jukebox-neon-blue border border-jukebox-neon-blue/30 rounded-full active:scale-95 transition-all hover:bg-jukebox-neon-blue/20"
          title="Buscar canciones"
          aria-label="Buscar canciones"
        >
          <LuSearch className="text-xl" />
        </Link>
        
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
          <LuSkipForward />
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
                  <p className="text-[10px] font-mono text-jukebox-gold/80 mb-0.5">
                    Disco {String(song.disk).padStart(3, '0')}
                  </p>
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

        {recommendations.length > 0 && (
          <div className="mt-4">
            <div className="flex justify-between items-center mb-2 px-1">
              <h4 className="text-xs font-semibold uppercase tracking-widest text-text-secondary">
                {hasHistory ? 'Tus favoritas ahora' : 'Descubre para empezar'}
              </h4>
              <span className="text-[10px] text-text-muted">
                {hasHistory ? 'Hechas para tu sesión' : 'Descubrimiento inicial de tu sesión'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {recommendations.map((song) => (
                <button
                  key={`rec-${song.disk}`}
                  onClick={() => handleRecommendedEnqueue(song.disk)}
                  className="text-left bg-surface-card border border-jukebox-gold-dark/15 rounded-[var(--radius-button)] p-2.5 hover:border-jukebox-gold/40 active:scale-[0.98] transition-all"
                >
                  <div className="flex items-center gap-2">
                    {song.coverUrl ? (
                      <img
                        src={song.coverUrl}
                        alt={song.title || 'Cover'}
                        className="w-10 h-10 rounded object-cover border border-jukebox-gold-dark/20"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded bg-surface-elevated border border-jukebox-gold-dark/15 flex items-center justify-center">
                        <span className="text-[10px] font-mono text-jukebox-gold/70">
                          {String(song.disk).padStart(3, '0')}
                        </span>
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-text-primary truncate">
                        {song.title || `Disco ${String(song.disk).padStart(3, '0')}`}
                      </p>
                      <p className="text-[11px] text-text-muted truncate">
                        {song.artist || 'Sin artista'}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

    </div>
  );
}
