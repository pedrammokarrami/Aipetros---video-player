export type FramingPreset = 'off' | 'subject' | 'wide' | 'smooth-pan';

export type DrawerTab = 'framing' | 'tracks' | 'subtitles' | 'identity';

export type ActiveControlLayer =
  | 'none'
  | 'radial'
  | 'drawer'
  | 'token-inspector'
  | 'identity-quiz'
  | 'chapters';

export interface TokenAnnotation {
  term: string;
  normalized: string;
  translation: string;
  pronunciation?: string;
  meaning: string;
  sceneContext: string;
  castNote?: string;
}

export interface SubtitleToken {
  id: string;
  raw: string;
  word: string;
  normalized: string;
  annotation?: TokenAnnotation;
}

export interface SubtitleCue {
  id: string;
  index: number;
  startSec: number;
  endSec: number;
  text: string;
  speaker?: string;
  tokens: SubtitleToken[];
}

export interface AudioTrackOption {
  id: string;
  label: string;
  language: string;
  channels: string;
  codec: string;
}

export interface SubtitleTrackOption {
  id: string;
  label: string;
  language: string;
  format: 'SRT' | 'VTT';
  rawContent: string;
}

export interface IdentityQuestion {
  id: string;
  triggerSec: number;
  category: 'Identity' | 'Cinematography' | 'Scene Lore' | 'Dialogue';
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface FilmIdentityCard {
  nativeTitle: string;
  title: string;
  year: number;
  runtimeSec: number;
  director: string;
  cinematographer: string;
  aspectRatio: string;
  resolutionBadge: string;
  colorProfile: string;
  origin: string;
  synopsis: string;
  productionNote: string;
}

export interface CinemaFilm {
  id: string;
  posterUrl: string;
  basePalette: {
    r: number;
    g: number;
    b: number;
    accentR: number;
    accentG: number;
    accentB: number;
  };
  /** Normalized subject anchor (0..1) for smart framing */
  focalPoint: {
    x: number;
    y: number;
  };
  identity: FilmIdentityCard;
  audioTracks: AudioTrackOption[];
  subtitleTracks: SubtitleTrackOption[];
  annotations: Record<string, TokenAnnotation>;
  quizQuestions: IdentityQuestion[];
}

export interface AmbientColor {
  r: number;
  g: number;
  b: number;
}

export interface SelectedTokenState {
  token: SubtitleToken;
  cue: SubtitleCue;
}

export interface FramingTransform {
  scale: number;
  translateXPercent: number;
  translateYPercent: number;
  label: string;
}

export interface DeviceResilienceProfile {
  prefersReducedMotion: boolean;
  isLowSpecHardware: boolean;
  shouldUseBlur: boolean;
  shouldSampleAmbient: boolean;
  maxFramingScale: number;
}
