import type { MetadataLookupResult } from './types';

export interface DiscogsSearchResult {
  title?: string; // "Artist - Track"
  year?: number;
  cover_image?: string;
  type?: string;
}

export function mapDiscogsResult(result: DiscogsSearchResult): MetadataLookupResult | null {
  const rawTitle = result.title || '';
  let artist = '';
  let track = rawTitle;

  const parts = rawTitle.split(' - ');
  if (parts.length >= 2) {
    artist = parts.shift() || '';
    track = parts.join(' - ');
  }

  const title = track.trim();
  const artistName = artist.trim();

  if (!title || !artistName) return null;

  return {
    title,
    artist: artistName,
    year: result.year,
    coverUrl: result.cover_image,
  };
}
