import type { MetadataLookupResult, MetadataProvider } from './types';
import { mapDiscogsResult } from './discogsAdapter';

interface DiscogsSearchResponse {
  results?: unknown[];
}

export interface DiscogsProviderOptions {
  token?: string;
}

export class DiscogsProvider implements MetadataProvider {
  private token?: string;

  constructor(options?: DiscogsProviderOptions) {
    this.token = options?.token;
  }

  async search(query: string): Promise<MetadataLookupResult[]> {
    if (!query.trim()) return [];

    const params = new URLSearchParams({ q: query, per_page: '10' });
    if (this.token) {
      params.set('token', this.token);
    }

    const res = await fetch(`https://api.discogs.com/database/search?${params.toString()}`, {
      headers: {
        'User-Agent': 'rockola-app/1.0 (contact: rockola@example.com)',
      },
    });

    if (!res.ok) {
      // If unauthorized or rate limited, return empty; caller can show error.
      return [];
    }

    const data = (await res.json()) as DiscogsSearchResponse;
    const results = Array.isArray(data.results) ? data.results : [];
    return results
      .map((r) => mapDiscogsResult(r as any))
      .filter((r): r is MetadataLookupResult => !!r);
  }
}

export function getDiscogsProvider(): MetadataProvider {
  const token = import.meta.env.VITE_DISCOGS_TOKEN;
  return new DiscogsProvider({ token });
}
