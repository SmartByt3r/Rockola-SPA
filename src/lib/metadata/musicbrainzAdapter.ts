import type { MetadataLookupResult } from './types';

interface MbArtistCredit {
  name: string;
}

interface MbReleaseGroup {
  id: string;
  title: string;
  'first-release-date'?: string;
}

interface MbRecording {
  id: string;
  title: string;
  ['artist-credit']?: MbArtistCredit[];
  ['release-group']?: MbReleaseGroup;
}

export function mapRecordingToResult(recording: MbRecording): MetadataLookupResult {
  const artist = recording['artist-credit']?.[0]?.name || '';
  const releaseGroup = recording['release-group'];
  const year = releaseGroup?.['first-release-date']
    ? Number(releaseGroup['first-release-date'].slice(0, 4))
    : undefined;
  const coverUrl = releaseGroup?.id
    ? `https://coverartarchive.org/release-group/${releaseGroup.id}/front-250`
    : undefined;

  return {
    title: recording.title,
    artist,
    album: releaseGroup?.title,
    year: Number.isNaN(year) ? undefined : year,
    coverUrl,
  };
}

export type { MbRecording };
