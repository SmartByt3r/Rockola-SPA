import type { MetadataLookupResult, MetadataProvider } from './types';

interface ItunesResult {
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  releaseDate?: string;
  artworkUrl100?: string;
}

interface ItunesSearchResponse {
  results?: ItunesResult[];
}

function mapItunes(result: ItunesResult): MetadataLookupResult | null {
  const title = result.trackName?.trim() || '';
  const artist = result.artistName?.trim() || '';
  if (!title || !artist) return null;

  const year = result.releaseDate ? Number(result.releaseDate.slice(0, 4)) : undefined;
  const coverUrl = result.artworkUrl100
    ? result.artworkUrl100.replace('100x100', '600x600')
    : undefined;

  return {
    title,
    artist,
    album: result.collectionName || undefined,
    year: Number.isNaN(year) ? undefined : year,
    coverUrl,
  };
}

export class ItunesProvider implements MetadataProvider {
  async search(query: string): Promise<MetadataLookupResult[]> {
    if (!query.trim()) return [];
    const params = new URLSearchParams({ term: query, entity: 'song', limit: '10' });
    const res = await fetch(`https://itunes.apple.com/search?${params.toString()}`);
    if (!res.ok) return [];
    const data = (await res.json()) as ItunesSearchResponse;
    const results = Array.isArray(data.results) ? data.results : [];
    return results
      .map((r) => mapItunes(r))
      .filter((r): r is MetadataLookupResult => !!r);
  }
}

export function getItunesProvider(): MetadataProvider {
  return new ItunesProvider();
}
