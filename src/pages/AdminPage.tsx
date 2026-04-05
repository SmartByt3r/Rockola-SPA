import { useState, useMemo, useEffect, useCallback } from 'react';
import { useSongs } from '../hooks/useSongs';
import { useToast } from '../hooks/useToast';
import { useAuth } from '../hooks/useAuth';
import type { SongMetadata } from '../types';
import { getDiskSide } from '../types';
import type { MetadataLookupResult } from '../lib/metadata';
import { getDefaultMetadataProvider, getDiscogsProvider, getItunesProvider } from '../lib/metadata';

export default function AdminPage() {
  const { user, loading: authLoading, signInWithGoogle, logout } = useAuth();
  const { songs: allSongs, saveSong, loading } = useSongs();
  const { showToast } = useToast();
  const [providerKey, setProviderKey] = useState<'musicbrainz' | 'discogs' | 'itunes'>('itunes');
  const metadataProvider = useMemo(() => {
    if (providerKey === 'discogs') return getDiscogsProvider();
    if (providerKey === 'itunes') return getItunesProvider();
    return getDefaultMetadataProvider();
  }, [providerKey]);
  const [search, setSearch] = useState('');
  const [selectedDisk, setSelectedDisk] = useState<number | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [editForm, setEditForm] = useState<SongMetadata | null>(null);
  const [saving, setSaving] = useState(false);
  const [metaQuery, setMetaQuery] = useState('');
  const [metaResults, setMetaResults] = useState<MetadataLookupResult[]>([]);
  const [metaLoading, setMetaLoading] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [editorTab, setEditorTab] = useState<'manual' | 'metadata'>('manual');

  const songs = useMemo(() => {
    return allSongs.filter((song) => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        (song.title || '').toLowerCase().includes(q) ||
        (song.artist || '').toLowerCase().includes(q) ||
        String(song.disk).padStart(3, '0').includes(q)
      );
    });
  }, [search, allSongs]);

  const selectedSong = selectedDisk !== null ? allSongs[selectedDisk] : null;

  const handleOpen = (disk: number) => {
    const song = allSongs[disk];
    setEditForm({ ...song });
    setSelectedDisk(disk);
    setFlipped(false);
    setEditorTab('manual');
    setMetaQuery(song.title || song.artist ? `${song.artist} ${song.title}`.trim() : String(disk).padStart(3, '0'));
    setMetaResults([]);
    setMetaError(null);
  };

  useEffect(() => {
    if (selectedDisk !== null && !flipped) {
      const timer = setTimeout(() => setFlipped(true), 300);
      return () => clearTimeout(timer);
    }
  }, [selectedDisk, flipped]);

  const handleClose = useCallback(() => {
    setFlipped(false);
    setTimeout(() => {
      setSelectedDisk(null);
      setEditForm(null);
    }, 500);
  }, []);

  const handleSave = async () => {
    if (editForm && selectedDisk !== null) {
      setSaving(true);
      try {
        await saveSong(editForm);
        showToast(`Disco ${String(selectedDisk).padStart(3, '0')} guardado`);
      } catch {
        showToast('Error al guardar');
      } finally {
        setSaving(false);
      }
    }
    handleClose();
  };

  const handleChange = (field: keyof SongMetadata, value: string | number) => {
    if (!editForm) return;
    setEditForm({ ...editForm, [field]: value });
  };

  const handleMetadataSearch = async () => {
    if (!metaQuery.trim()) return;
    setMetaLoading(true);
    setMetaError(null);
    try {
      const results = await metadataProvider.search(metaQuery);
      setMetaResults(results);
    } catch {
      setMetaError('No se pudo buscar metadata');
      setMetaResults([]);
    } finally {
      setMetaLoading(false);
    }
  };

  const applyMetadata = (base: SongMetadata, result: MetadataLookupResult): SongMetadata => ({
    ...base,
    title: result.title || base.title,
    artist: result.artist || base.artist,
    album: result.album ?? base.album,
    year: result.year ?? base.year,
    coverUrl: result.coverUrl ?? base.coverUrl,
  });

  const handleApplyMetadata = (result: MetadataLookupResult) => {
    if (!editForm) return;
    setEditForm(applyMetadata(editForm, result));
    showToast('Metadata aplicada');
  };

  const handleApplyAndSaveMetadata = async (result: MetadataLookupResult) => {
    if (!editForm || selectedDisk === null) return;
    const nextSong = applyMetadata(editForm, result);
    setSaving(true);
    try {
      await saveSong(nextSong);
      showToast(`Disco ${String(selectedDisk).padStart(3, '0')} guardado`);
      handleClose();
    } catch {
      showToast('Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex flex-col items-center justify-center px-4 pt-20 gap-4">
        <div className="w-6 h-6 border-2 border-jukebox-gold border-t-transparent rounded-full animate-spin" />
        <p className="text-text-muted text-sm">Verificando acceso...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center px-4 pt-20 gap-6">
        <h1 className="font-display text-2xl font-bold text-jukebox-gold-light text-glow">
          Administrar
        </h1>
        <p className="text-text-muted text-sm text-center max-w-xs">
          Inicia sesion con Google para editar la metadata de las canciones
        </p>
        <button
          onClick={signInWithGoogle}
          className="flex items-center gap-3 bg-surface-card border border-jukebox-gold-dark/30 hover:border-jukebox-gold/50 text-text-primary font-medium px-6 py-3 rounded-[var(--radius-button)] active:scale-95 transition-all"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
          </svg>
          Iniciar sesion con Google
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center px-4 pt-20 gap-4">
        <div className="w-6 h-6 border-2 border-jukebox-gold border-t-transparent rounded-full animate-spin" />
        <p className="text-text-muted text-sm">Cargando canciones...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col px-4 pt-6 gap-4 pb-12">
      <div className="sticky top-0 z-30 -mx-4 px-4 pt-1 pb-3 bg-surface-dark/95 backdrop-blur">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-jukebox-gold-light text-glow">
              Administrar
            </h1>
            <p className="text-text-muted text-sm mt-0.5">Editar metadata de canciones</p>
          </div>
          <div className="flex items-center gap-2">
            {user.photoURL && (
              <img
                src={user.photoURL}
                alt=""
                className="w-7 h-7 rounded-full border border-jukebox-gold-dark/30"
              />
            )}
            <button
              onClick={logout}
              className="text-xs text-text-muted hover:text-jukebox-cherry transition-colors"
            >
              Salir
            </button>
          </div>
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
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        {songs.map((song) => {
          const isEmpty = !song.title;
          return (
            <button
              key={song.disk}
              onClick={() => handleOpen(song.disk)}
              className={`bg-surface-card border ${
                isEmpty ? 'border-jukebox-gold-dark/10 opacity-70' : 'border-jukebox-gold-dark/30'
              } rounded-[var(--radius-jukebox)] p-4 text-left hover:border-jukebox-gold/50 active:scale-[0.97] md:hover:-translate-y-0.5 md:hover:scale-[1.02] transition-all group`}
            >
              <div className="w-full mb-2">
                {song.coverUrl ? (
                  <div className="w-full aspect-square rounded-[var(--radius-button)] overflow-hidden border border-jukebox-gold-dark/20 shadow-[0_0_18px_rgba(255,215,0,0.06)]">
                    <img
                      src={song.coverUrl}
                      alt="Cover"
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

              {isEmpty ? (
                <p className="text-sm text-text-muted italic">Vacío</p>
              ) : (
                <>
                  <p className="text-sm text-text-primary truncate group-hover:text-jukebox-gold-light transition-colors">
                    {song.title}
                  </p>
                  <p className="text-xs text-text-muted truncate">{song.artist}</p>
                </>
              )}
            </button>
          );
        })}
      </div>

      {selectedDisk !== null && selectedSong && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 animate-modal-backdrop"
          onClick={handleClose}
        >
          <div className="absolute inset-0 bg-black/70" />

          <div
            className={`flip-card w-[min(96vw,980px)] h-[min(88svh,820px)] relative z-10 animate-modal-card ${flipped ? 'flipped' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flip-card-inner rounded-[var(--radius-jukebox)] shadow-2xl">
              <div className="flip-card-front bg-surface-card border border-jukebox-gold-dark/30 rounded-[var(--radius-jukebox)] p-4 sm:p-6 flex flex-col glow-gold">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-mono bg-surface-elevated px-3 py-1.5 rounded text-text-accent font-bold">
                    {String(selectedSong.disk).padStart(3, '0')}
                  </span>
                  <span className="text-xs text-text-muted">
                    Lado {getDiskSide(selectedSong.disk)}
                  </span>
                </div>

                <div className="flex-1 flex flex-col items-center justify-center text-center gap-5">
                  {selectedSong.coverUrl ? (
                    <img
                      src={selectedSong.coverUrl}
                      alt="Cover"
                      className="w-36 h-36 sm:w-44 sm:h-44 rounded-lg object-cover border-2 border-jukebox-gold-dark/30"
                    />
                  ) : (
                    <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-surface-elevated flex items-center justify-center border-2 border-jukebox-gold-dark/20">
                      <span className="text-5xl font-mono font-bold text-jukebox-gold-dark/40">
                        {String(selectedSong.disk).padStart(3, '0')}
                      </span>
                    </div>
                  )}

                  <div>
                    {selectedSong.title ? (
                      <>
                        <h2 className="font-display text-xl font-bold text-text-primary text-glow">
                          {selectedSong.title}
                        </h2>
                        <p className="text-text-secondary mt-1">{selectedSong.artist}</p>
                        {selectedSong.album && (
                          <p className="text-text-muted text-sm mt-0.5">
                            {selectedSong.album} {selectedSong.year ? `(${selectedSong.year})` : ''}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-lg text-text-muted italic">Vacío</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flip-card-back bg-surface-panel border border-jukebox-gold-dark/40 rounded-[var(--radius-jukebox)] p-4 sm:p-6 flex flex-col glow-gold">
                <div className="flex items-center justify-between mb-4 shrink-0">
                  <span className="text-base font-mono text-jukebox-gold font-bold">
                    Disco {String(selectedSong.disk).padStart(3, '0')}
                  </span>
                  <span className="text-xs text-text-muted">
                    Lado {getDiskSide(selectedSong.disk)}
                  </span>
                </div>

                {editForm && (
                  <div className="flex-1 flex flex-col gap-2.5 overflow-y-auto">
                    <div className="flex gap-2 mb-1">
                      <button
                        onClick={() => setEditorTab('manual')}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-[var(--radius-pill)] border transition-colors ${
                          editorTab === 'manual'
                            ? 'bg-jukebox-gold text-surface-dark border-jukebox-gold'
                            : 'bg-transparent text-text-muted border-jukebox-gold-dark/30 hover:text-text-primary'
                        }`}
                      >
                        Manual
                      </button>
                      <button
                        onClick={() => setEditorTab('metadata')}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-[var(--radius-pill)] border transition-colors ${
                          editorTab === 'metadata'
                            ? 'bg-jukebox-gold text-surface-dark border-jukebox-gold'
                            : 'bg-transparent text-text-muted border-jukebox-gold-dark/30 hover:text-text-primary'
                        }`}
                      >
                        Metadata
                      </button>
                    </div>

                    {editorTab === 'manual' && (
                      <>
                        {(
                          [
                            { field: 'title' as const, placeholder: 'Titulo', type: 'text' },
                            { field: 'artist' as const, placeholder: 'Artista', type: 'text' },
                            { field: 'album' as const, placeholder: 'Album', type: 'text' },
                            { field: 'year' as const, placeholder: 'Año', type: 'number' },
                            { field: 'genre' as const, placeholder: 'Genero', type: 'text' },
                            { field: 'coverUrl' as const, placeholder: 'URL Portada', type: 'text' },
                          ] as const
                        ).map(({ field, placeholder, type }) => (
                          <input
                            key={field}
                            type={type}
                            placeholder={placeholder}
                            value={editForm[field] ?? ''}
                            onChange={(e) =>
                              handleChange(
                                field,
                                type === 'number' ? Number(e.target.value) : e.target.value
                              )
                            }
                            className="w-full bg-surface-dark/50 border border-jukebox-gold-dark/20 rounded-[var(--radius-button)] px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-jukebox-gold/50 focus:ring-1 focus:ring-jukebox-gold/30"
                          />
                        ))}
                      </>
                    )}

                    {editorTab === 'metadata' && (
                      <div className="p-3 bg-surface-dark/40 border border-jukebox-gold-dark/20 rounded-[var(--radius-jukebox)] space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex gap-2">
                            {(
                              [
                                { key: 'itunes', label: 'iTunes' },
                                { key: 'musicbrainz', label: 'MusicBrainz' },
                                { key: 'discogs', label: 'Discogs' },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.key}
                                onClick={() => setProviderKey(opt.key)}
                                className={`px-3 py-1.5 text-xs font-semibold rounded-[var(--radius-pill)] border transition-colors ${
                                  providerKey === opt.key
                                    ? 'bg-jukebox-gold text-surface-dark border-jukebox-gold'
                                    : 'bg-transparent text-text-muted border-jukebox-gold-dark/30 hover:text-text-primary'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            value={metaQuery}
                            onChange={(e) => setMetaQuery(e.target.value)}
                            placeholder="Buscar metadata (artista y/o titulo)"
                            className="flex-1 min-w-[160px] bg-surface-dark/60 border border-jukebox-gold-dark/30 rounded-[var(--radius-button)] px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-jukebox-gold/50 focus:ring-1 focus:ring-jukebox-gold/30"
                          />
                          <button
                            onClick={handleMetadataSearch}
                            disabled={metaLoading}
                            className="px-3 py-2 text-sm font-medium rounded-[var(--radius-button)] border border-jukebox-gold-dark/40 bg-surface-card hover:border-jukebox-gold/50 active:scale-95 transition-all disabled:opacity-60"
                          >
                            {metaLoading ? 'Buscando...' : 'Buscar'}
                          </button>
                        </div>
                        {metaError && <p className="text-xs text-jukebox-cherry">{metaError}</p>}
                        {metaResults.length > 0 && (
                          <div className="max-h-[48svh] overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-2">
                            {metaResults.map((result, idx) => (
                              <div
                                key={`${result.title}-${idx}`}
                                className="w-full text-left p-3 bg-surface-card/50 border border-jukebox-gold-dark/20 rounded-[var(--radius-button)] min-h-[112px]"
                              >
                                <div className="flex items-center gap-3">
                                  {result.coverUrl ? (
                                    <img
                                      src={result.coverUrl}
                                      alt="cover"
                                      className="w-10 h-10 rounded object-cover border border-jukebox-gold-dark/30"
                                    />
                                  ) : (
                                    <div className="w-10 h-10 rounded bg-surface-dark/60 border border-jukebox-gold-dark/20" />
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-text-primary truncate">{result.title}</p>
                                    <p className="text-xs text-text-muted truncate">{result.artist}</p>
                                    {(result.album || result.year) && (
                                      <p className="text-[11px] text-text-secondary truncate">
                                        {result.album || '—'} {result.year ? `(${result.year})` : ''}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <div className="mt-2 flex gap-2 justify-end">
                                  <button
                                    onClick={() => handleApplyMetadata(result)}
                                    className="px-2.5 py-1 text-xs rounded-[var(--radius-button)] border border-jukebox-gold-dark/30 text-text-secondary hover:text-text-primary"
                                  >
                                    Solo aplicar
                                  </button>
                                  <button
                                    onClick={() => handleApplyAndSaveMetadata(result)}
                                    disabled={saving}
                                    className="px-2.5 py-1 text-xs rounded-[var(--radius-button)] gold-gradient text-surface-dark font-semibold disabled:opacity-60"
                                  >
                                    Usar y guardar
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex gap-3 mt-4 shrink-0">
                  <button
                    onClick={handleClose}
                    className="flex-1 bg-surface-card border border-jukebox-gold-dark/20 text-text-secondary text-sm font-medium py-2.5 rounded-[var(--radius-button)] hover:text-text-primary active:scale-95 transition-all"
                  >
                    {editorTab === 'metadata' ? 'Cerrar' : 'Cancelar'}
                  </button>
                  {editorTab === 'manual' && (
                    <button
                      onClick={handleSave}
                      disabled={saving}
                      className="flex-1 gold-gradient text-surface-dark text-sm font-bold py-2.5 rounded-[var(--radius-button)] active:scale-95 transition-transform disabled:opacity-50"
                    >
                      {saving ? 'Guardando...' : 'Guardar'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
