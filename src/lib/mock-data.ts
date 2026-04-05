import type { RockolaStatus, SongMetadata } from '../types';

export const MOCK_STATUS: RockolaStatus = {
  state: 'PLAYING',
  disk: 42,
  encoder: 42,
  queueCount: 3,
  queue: [5, 17, 99],
  errorCode: 'NONE',
  freePlay: false,
  loading: false,
};

export const MOCK_STATUS_IDLE: RockolaStatus = {
  state: 'IDLE',
  disk: -1,
  encoder: 42,
  queueCount: 0,
  queue: [],
  errorCode: 'NONE',
  freePlay: false,
  loading: false,
};

export const MOCK_STATUS_ERROR: RockolaStatus = {
  state: 'ERROR',
  disk: -1,
  encoder: 42,
  queueCount: 0,
  queue: [],
  errorCode: 'E_SEEK_TIMEOUT',
  freePlay: false,
  loading: false,
};

export const MOCK_STATUS_FREEPLAY: RockolaStatus = {
  state: 'PLAYING',
  disk: 137,
  encoder: 37,
  queueCount: 0,
  queue: [],
  errorCode: 'NONE',
  freePlay: true,
  loading: false,
};

export const MOCK_STATUS_LOADING: RockolaStatus = {
  state: 'LOAD_IDLE',
  disk: -1,
  encoder: 55,
  queueCount: 0,
  queue: [],
  errorCode: 'NONE',
  freePlay: false,
  loading: true,
};

const MOCK_SONGS_DATA: Array<Omit<SongMetadata, 'disk'>> = [
  { title: 'Johnny B. Goode', artist: 'Chuck Berry', album: 'Chuck Berry Is on Top', year: 1958, genre: 'Rock & Roll' },
  { title: 'Jailhouse Rock', artist: 'Elvis Presley', album: 'Jailhouse Rock', year: 1957, genre: 'Rock & Roll' },
  { title: 'Great Balls of Fire', artist: 'Jerry Lee Lewis', album: 'Jerry Lee Lewis', year: 1957, genre: 'Rock & Roll' },
  { title: 'Hound Dog', artist: 'Elvis Presley', album: "Elvis' Golden Records", year: 1956, genre: 'Rock & Roll' },
  { title: "That'll Be the Day", artist: 'Buddy Holly', album: "That'll Be the Day", year: 1957, genre: 'Rock & Roll' },
  { title: 'La Bamba', artist: 'Ritchie Valens', album: 'Ritchie Valens', year: 1958, genre: 'Rock & Roll' },
  { title: 'Rock Around the Clock', artist: 'Bill Haley', album: 'Rock Around the Clock', year: 1954, genre: 'Rock & Roll' },
  { title: 'Tutti Frutti', artist: 'Little Richard', album: "Here's Little Richard", year: 1955, genre: 'Rock & Roll' },
  { title: "Peggy Sue", artist: 'Buddy Holly', album: 'Buddy Holly', year: 1957, genre: 'Rock & Roll' },
  { title: 'Blue Suede Shoes', artist: 'Carl Perkins', album: 'Dance Album', year: 1956, genre: 'Rockabilly' },
  { title: 'Blueberry Hill', artist: 'Fats Domino', album: 'This Is Fats', year: 1956, genre: 'R&B' },
  { title: "Ain't That a Shame", artist: 'Fats Domino', album: 'Rock and Rollin', year: 1955, genre: 'R&B' },
  { title: 'Summertime Blues', artist: 'Eddie Cochran', album: 'Singin to My Baby', year: 1958, genre: 'Rock & Roll' },
  { title: 'Whole Lotta Shakin', artist: 'Jerry Lee Lewis', album: 'Jerry Lee Lewis', year: 1957, genre: 'Rock & Roll' },
  { title: 'Shake, Rattle & Roll', artist: 'Big Joe Turner', album: 'Shake, Rattle & Roll', year: 1954, genre: 'R&B' },
  { title: "Don't Be Cruel", artist: 'Elvis Presley', album: "Elvis' Golden Records", year: 1956, genre: 'Rock & Roll' },
];

export const MOCK_SONGS: SongMetadata[] = Array.from({ length: 200 }, (_, i) => {
  const template = MOCK_SONGS_DATA[i % MOCK_SONGS_DATA.length];
  if (i < MOCK_SONGS_DATA.length) {
    return { ...template, disk: i };
  }
  if (Math.random() > 0.4) {
    return { disk: i, title: '', artist: '' };
  }
  return { ...template, disk: i, title: `${template.title} (${i})` };
});
