import type { MetadataLookupResult, MetadataProvider } from './types';
import { mapRecordingToResult } from './musicbrainzAdapter';

const BASE_URL = 'https://musicbrainz.org/ws/2/recording';

export class MusicBrainzProvider implements MetadataProvider {
  async search(query: string): Promise<MetadataLookupResult[]> {
    if (!query.trim()) return [];

    const url = `${BASE_URL}?query=${encodeURIComponent(query)}&fmt=json&limit=10&inc=artist-credits+release-groups`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'rockola-app/1.0 (contact: rockola@example.com)' },
    });

    if (!res.ok) return [];
    const data = (await res.json()) as { recordings?: unknown[] };
    const recordings = Array.isArray(data.recordings) ? data.recordings : [];
    return recordings
      .map((r) => mapRecordingToResult(r as any))
      .filter((r) => r.title && r.artist);
  }
}

export function getDefaultMetadataProvider(): MetadataProvider {
  return new MusicBrainzProvider();
}
