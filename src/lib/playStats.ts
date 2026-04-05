import { DISK_MAX, DISK_MIN } from '../types';

const PLAY_STATS_KEY = 'rockola-play-stats-v1';
export const PLAY_STATS_EVENT = 'rockola:play-stats-changed';

type PlayStatsStore = Record<string, number>;

function readStore(): PlayStatsStore {
  try {
    const raw = localStorage.getItem(PLAY_STATS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as PlayStatsStore;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed;
  } catch {
    return {};
  }
}

function writeStore(store: PlayStatsStore) {
  localStorage.setItem(PLAY_STATS_KEY, JSON.stringify(store));
}

export function incrementPlayCount(disk: number) {
  if (disk < DISK_MIN || disk > DISK_MAX) return;
  const store = readStore();
  const key = String(disk);
  const prev = Number(store[key] ?? 0);
  store[key] = Number.isFinite(prev) ? prev + 1 : 1;
  writeStore(store);
  window.dispatchEvent(new Event(PLAY_STATS_EVENT));
}

export function hasPlayHistory(): boolean {
  const store = readStore();
  return Object.values(store).some((count) => Number(count) > 0);
}

export function getRecommendedDisks(limit: number, exclude: number[] = []): number[] {
  const store = readStore();
  const excludeSet = new Set(exclude);

  const ranked = Object.entries(store)
    .map(([disk, count]) => ({ disk: Number(disk), count: Number(count) }))
    .filter((entry) => entry.disk >= DISK_MIN && entry.disk <= DISK_MAX && entry.count > 0 && !excludeSet.has(entry.disk))
    .sort((a, b) => b.count - a.count || a.disk - b.disk)
    .map((entry) => entry.disk);

  const picked = ranked.slice(0, limit);
  if (picked.length >= limit) return picked;

  const pool: number[] = [];
  for (let disk = DISK_MIN; disk <= DISK_MAX; disk++) {
    if (!excludeSet.has(disk) && !picked.includes(disk)) {
      pool.push(disk);
    }
  }

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  return picked.concat(pool.slice(0, limit - picked.length));
}
