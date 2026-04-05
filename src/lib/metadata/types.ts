export interface MetadataLookupResult {
  title: string;
  artist: string;
  album?: string;
  year?: number;
  coverUrl?: string;
}

export interface MetadataProvider {
  search(query: string): Promise<MetadataLookupResult[]>;
}
