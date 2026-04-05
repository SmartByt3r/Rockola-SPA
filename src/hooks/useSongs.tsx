import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import type { SongMetadata } from '../types';
import { saveSong as saveSongToFirestore, subscribeSongs } from '../lib/songs';

interface SongsContextValue {
  songs: SongMetadata[];
  loading: boolean;
  error: string | null;
  saveSong: (song: SongMetadata) => Promise<void>;
}

const SongsContext = createContext<SongsContextValue | null>(null);

const EMPTY_SONGS: SongMetadata[] = Array.from({ length: 200 }, (_, i) => ({
  disk: i,
  title: '',
  artist: '',
}));

export function SongsProvider({ children }: { children: ReactNode }) {
  const [songs, setSongs] = useState<SongMetadata[]>(EMPTY_SONGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeSongs((data) => {
      setSongs(data);
      setLoading(false);
      setError(null);
    });
    return unsubscribe;
  }, []);

  const saveSong = useCallback(async (song: SongMetadata) => {
    await saveSongToFirestore(song);
  }, []);

  return (
    <SongsContext.Provider value={{ songs, loading, error, saveSong }}>
      {children}
    </SongsContext.Provider>
  );
}

export function useSongs(): SongsContextValue {
  const ctx = useContext(SongsContext);
  if (!ctx) {
    throw new Error('useSongs must be used within SongsProvider');
  }
  return ctx;
}
