// Runtime playback-capability probe: what THIS browser can actually decode,
// per container/codec. Powers the honest Playback Engine panel — no format is
// promised unless the engine itself reports support.

export type Support = 'yes' | 'maybe' | 'no' | 'unavailable';

export interface CapabilityRow {
  label: string;
  /** Direct <video> playback support. */
  direct: Support;
  /** Playback via Media Source Extensions, where the app would feed it. */
  mse: Support;
}

export interface CapabilityReport {
  rows: CapabilityRow[];
  mseAvailable: boolean;
  webCodecsAvailable: boolean;
}

interface MatrixEntry {
  label: string;
  directType?: string;
  mseType?: string;
}

const MATRIX: MatrixEntry[] = [
  { label: 'H.264 / AVC · MP4', directType: 'video/mp4; codecs="avc1.640029"', mseType: 'video/mp4; codecs="avc1.640029"' },
  { label: 'HEVC / H.265 · MP4', directType: 'video/mp4; codecs="hvc1.1.6.L150.90"', mseType: 'video/mp4; codecs="hvc1.1.6.L150.90"' },
  { label: 'AV1 · MP4', directType: 'video/mp4; codecs="av01.0.08M.08"', mseType: 'video/mp4; codecs="av01.0.08M.08"' },
  { label: 'VP9 · WebM', directType: 'video/webm; codecs="vp9"', mseType: 'video/webm; codecs="vp9"' },
  { label: 'VP8 · WebM', directType: 'video/webm; codecs="vp8"', mseType: 'video/webm; codecs="vp8"' },
  { label: 'AC-3 / E-AC-3 audio', directType: 'video/mp4; codecs="ec-3"', mseType: 'video/mp4; codecs="ec-3"' },
  { label: 'AAC audio', directType: 'video/mp4; codecs="mp4a.40.2"', mseType: 'video/mp4; codecs="mp4a.40.2"' },
  { label: 'MP3 audio', directType: 'audio/mpeg' },
  { label: 'FLAC audio', directType: 'audio/flac', mseType: 'audio/flac' },
  { label: 'Opus audio', directType: 'audio/webm; codecs="opus"', mseType: 'audio/webm; codecs="opus"' },
  { label: 'MPEG-2 TS transport', mseType: 'video/mp2t; codecs="avc1.640029"' },
  { label: 'MKV container', directType: 'video/x-matroska' },
];

const mapCanPlay = (result: string): Support =>
  result === 'probably' ? 'yes' : result === 'maybe' ? 'maybe' : 'no';

export function probeCapabilities(): CapabilityReport {
  if (typeof document === 'undefined') {
    return {
      rows: MATRIX.map((entry) => ({ label: entry.label, direct: 'unavailable', mse: 'unavailable' })),
      mseAvailable: false,
      webCodecsAvailable: false,
    };
  }

  const probe = document.createElement('video');
  const mseAvailable = typeof MediaSource !== 'undefined' && typeof MediaSource.isTypeSupported === 'function';

  const rows: CapabilityRow[] = MATRIX.map((entry) => ({
    label: entry.label,
    direct: entry.directType ? mapCanPlay(probe.canPlayType(entry.directType)) : 'no',
    mse:
      entry.mseType && mseAvailable
        ? MediaSource.isTypeSupported(entry.mseType)
          ? 'yes'
          : 'no'
        : 'unavailable',
  }));

  return {
    rows,
    mseAvailable,
    webCodecsAvailable: typeof window !== 'undefined' && 'VideoDecoder' in window,
  };
}

/** Human-readable diagnosis for a <video> MediaError code. */
export function describeVideoError(code: number | null | undefined): {
  title: string;
  detail: string;
} {
  switch (code) {
    case 1:
      return {
        title: 'Playback stopped',
        detail: 'Loading was interrupted before the media could play. Reopen the file to try again.',
      };
    case 2:
      return {
        title: 'Network error',
        detail: 'The source could not be fetched or dropped mid-stream.',
      };
    case 3:
      return {
        title: 'Decode failed',
        detail:
          'This file uses a video or audio codec this browser cannot decode — common with AC-3/DTS audio or some HEVC profiles. Open Playback Engine in Film Information to see exactly what this browser supports.',
      };
    case 4:
      return {
        title: 'Format not supported',
        detail:
          'The container or codec is not supported by this browser. Playback Engine in Film Information lists what is supported.',
      };
    default:
      return {
        title: 'Playback error',
        detail: 'The media engine reported an error it did not classify.',
      };
  }
}
