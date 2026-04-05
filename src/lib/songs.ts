import {
  collection,
  doc,
  getDocs,
  setDoc,
  onSnapshot,
} from 'firebase/firestore';
import { db } from './firebase';
import type { SongMetadata } from '../types';

const SONGS_COLLECTION = 'songs';

function songDocId(disk: number): string {
  return String(disk).padStart(3, '0');
}

export async function getAllSongs(): Promise<SongMetadata[]> {
  const songs: SongMetadata[] = Array.from({ length: 200 }, (_, i) => ({
    disk: i,
    title: '',
    artist: '',
  }));

  const snapshot = await getDocs(collection(db, SONGS_COLLECTION));
  snapshot.forEach((docSnap) => {
    const data = docSnap.data() as SongMetadata;
    if (data.disk >= 0 && data.disk <= 199) {
      songs[data.disk] = data;
    }
  });

  return songs;
}

export async function saveSong(song: SongMetadata): Promise<void> {
  const docRef = doc(db, SONGS_COLLECTION, songDocId(song.disk));
  await setDoc(docRef, song);
}

export function subscribeSongs(onUpdate: (songs: SongMetadata[]) => void): () => void {
  return onSnapshot(collection(db, SONGS_COLLECTION), (snapshot) => {
    const songs: SongMetadata[] = Array.from({ length: 200 }, (_, i) => ({
      disk: i,
      title: '',
      artist: '',
    }));
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as SongMetadata;
      if (data.disk >= 0 && data.disk <= 199) {
        songs[data.disk] = data;
      }
    });
    onUpdate(songs);
  });
}
