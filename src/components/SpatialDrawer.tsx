import React, { useMemo, useRef, useState } from 'react';
import {
  BookmarkCheck,
  Check,
  Film,
  Focus,
  Upload,
  X,
} from 'lucide-react';
import type {
  AmbientColor,
  CinemaFilm,
  DeviceResilienceProfile,
  DrawerTab,
  FramingPreset,
  IdentityQuestion,
  SubtitleCue,
  SubtitleToken,
} from '../types/player';
import { formatSmpteTimecode } from '../utils/framingMath';

interface SpatialDrawerProps {
  isOpen: boolean;
  activeTab: DrawerTab;
  films: CinemaFilm[];
  activeFilm: CinemaFilm;
  localVideoName: string | null;
  cues: SubtitleCue[];
  currentTimeSec: number;
  framingPreset: FramingPreset;
  ambientGlowEnabled: boolean;
  ambientIntensity: number;
  ambientColor: AmbientColor;
  cinemaLookEnabled: boolean;
  /** True while a curated silent demo reel owns the stage. */
  isDemoReel: boolean;
  lowSpecOverride: boolean;
  resilience: DeviceResilienceProfile;
  playbackSpeed: number;
  subtitlesEnabled: boolean;
  activeAudioTrackId: string;
  activeSubtitleTrackId: string;
  completedQuizIds: ReadonlySet<string>;
  onSelectTab: (tab: DrawerTab) => void;
  onClose: () => void;
  onSelectFilm: (filmId: string) => void;
  onSelectFraming: (preset: FramingPreset) => void;
  onToggleAmbientGlow: () => void;
  onAmbientIntensityChange: (intensity: number) => void;
  onToggleCinemaLook: () => void;
  onToggleLowSpec: () => void;
  onToggleSubtitles: () => void;
  onSelectSpeed: (speed: number) => void;
  onSelectAudioTrack: (trackId: string) => void;
  onSelectSubtitleTrack: (trackId: string) => void;
  onJumpToTime: (sec: number) => void;
  onInspectToken: (token: SubtitleToken, cue: SubtitleCue) => void;
  onTriggerManualQuiz: (question?: IdentityQuestion) => void;
  onUploadLocalVideo: (file: File) => void;
  onUploadLocalSubtitle: (file: File) => void;
  onApplyCustomSubtitleText: (rawText: string) => void;
  onClearLocalMedia: () => void;
}

const FRAMING_PRESETS: Array<{
  id: FramingPreset;
  label: string;
  detail: string;
}> = [
  { id: 'off', label: 'Original', detail: 'Unaltered master framing' },
  { id: 'subject', label: 'Subject', detail: 'Locks onto primary silhouette' },
  { id: 'wide', label: 'Wide', detail: 'Balanced architectural sweep' },
  { id: 'smooth-pan', label: 'Smooth Pan', detail: 'Gentle continuous horizon drift' },
];

const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export const SpatialDrawer: React.FC<SpatialDrawerProps> = ({
  isOpen,
  activeTab,
  films,
  activeFilm,
  localVideoName,
  cues,
  currentTimeSec,
  framingPreset,
  ambientGlowEnabled,
  ambientIntensity,
  ambientColor,
  cinemaLookEnabled,
  isDemoReel,
  lowSpecOverride,
  resilience,
  playbackSpeed,
  subtitlesEnabled,
  activeAudioTrackId,
  activeSubtitleTrackId,
  completedQuizIds,
  onSelectTab,
  onClose,
  onSelectFilm,
  onSelectFraming,
  onToggleAmbientGlow,
  onAmbientIntensityChange,
  onToggleCinemaLook,
  onToggleLowSpec,
  onToggleSubtitles,
  onSelectSpeed,
  onSelectAudioTrack,
  onSelectSubtitleTrack,
  onJumpToTime,
  onInspectToken,
  onTriggerManualQuiz,
  onUploadLocalVideo,
  onUploadLocalSubtitle,
  onApplyCustomSubtitleText,
  onClearLocalMedia,
}) => {
  const [subtitleFilter, setSubtitleFilter] = useState('');
  const [customSrtDraft, setCustomSrtDraft] = useState('');
  const [showSrtPasteBox, setShowSrtPasteBox] = useState(false);

  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const subInputRef = useRef<HTMLInputElement | null>(null);

  const filteredCues = useMemo(() => {
    const query = subtitleFilter.trim().toLowerCase();
    if (!query) {
      return cues;
    }
    return cues.filter(
      (cue) =>
        cue.text.toLowerCase().includes(query) ||
        (cue.speaker?.toLowerCase().includes(query) ?? false),
    );
  }, [cues, subtitleFilter]);

  if (!isOpen) {
    return null;
  }

  const tabs: Array<{ id: DrawerTab; label: string }> = [
    { id: 'framing', label: 'Framing' },
    { id: 'tracks', label: 'Tracks' },
    { id: 'subtitles', label: 'Subtitles' },
    { id: 'identity', label: 'Identity' },
  ];

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center md:items-stretch md:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Cinema studio controls"
      data-testid="spatial-drawer"
    >
      {/* Tap-outside dismiss layer */}
      <button
        type="button"
        aria-label="Close studio controls"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/25 transition-opacity"
      />

      {/* Single Docked Right-Side Spatial Glass Drawer (Thumb-friendly bottom sheet on mobile) */}
      <aside
        className={`relative z-10 flex max-h-[80dvh] w-full flex-col overflow-hidden rounded-t-3xl md:m-4 md:max-h-none md:w-[392px] md:rounded-2xl ${
          resilience.shouldUseBlur ? 'spatial-glass' : 'spatial-glass-lowspec'
        }`}
        style={{
          backgroundImage: `linear-gradient(160deg, rgba(${ambientColor.r}, ${ambientColor.g}, ${ambientColor.b}, 0.13) 0%, rgba(12, 13, 17, 0) 58%)`,
        }}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold tracking-tight text-[#F5F4F0]">
              {activeFilm.identity.title}
            </h2>
            <p className="mt-0.5 truncate text-xs text-zinc-400">
              {activeFilm.identity.resolutionBadge} · {activeFilm.identity.aspectRatio}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close controls drawer"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/10 hover:text-[#F5F4F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Segmented Tab Strip */}
        <div className="px-5 pt-3.5">
          <div
            role="tablist"
            aria-label="Control categories"
            className="grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-black/30 p-1"
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => onSelectTab(tab.id)}
                  className={`min-h-[36px] rounded-lg px-2 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${
                    selected
                      ? 'bg-[#F5F4F0] text-[#060608]'
                      : 'text-zinc-400 hover:text-[#F5F4F0]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Section Content */}
        <div className="drawer-scroll flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {activeTab === 'framing' ? (
            <>
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-zinc-300">
                    AI Auto-Zoom & Framing
                  </h3>
                  <span className="text-xs text-zinc-400">
                    {resilience.prefersReducedMotion
                      ? 'Static (Reduced Motion)'
                      : resilience.isLowSpecHardware
                        ? 'Eco Cap'
                        : 'Active'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {FRAMING_PRESETS.map((preset) => {
                    const active = framingPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onSelectFraming(preset.id)}
                        aria-pressed={active}
                        className={`flex min-h-[56px] flex-col items-start justify-center rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${
                          active
                            ? 'border-[#D4AF6A]/60 bg-[#D4AF6A]/15 text-[#F5F4F0]'
                            : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 text-xs font-semibold">
                          <Focus className="h-3.5 w-3.5 text-[#E2C17D]" aria-hidden="true" />
                          <span>{preset.label}</span>
                        </span>
                        <span className="mt-1 text-[11px] leading-snug text-zinc-400">
                          {preset.detail}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <div className="h-px bg-white/10" />

              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-200">
                      Adaptive Ambient Glow
                    </h3>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      Edge color sampled from active frame
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={ambientGlowEnabled}
                    aria-label="Toggle ambient glow"
                    onClick={onToggleAmbientGlow}
                    className={`min-h-[36px] rounded-xl border px-3.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${
                      ambientGlowEnabled
                        ? 'border-[#D4AF6A]/60 bg-[#D4AF6A]/20 text-[#F5F4F0]'
                        : 'border-white/12 bg-white/[0.04] text-zinc-400'
                    }`}
                  >
                    {ambientGlowEnabled ? 'On' : 'Off'}
                  </button>
                </div>

                {ambientGlowEnabled ? (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs text-zinc-400">
                      <span>Glow Intensity</span>
                      <span className="font-timecode text-zinc-300">
                        {ambientIntensity}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={ambientIntensity}
                      aria-label="Ambient glow intensity"
                      onChange={(e) => onAmbientIntensityChange(Number(e.target.value))}
                      className="cinema-slider w-full"
                      style={{
                        background: `linear-gradient(to right, #D4AF6A 0%, #D4AF6A ${ambientIntensity}%, rgba(255,255,255,0.2) ${ambientIntensity}%, rgba(255,255,255,0.2) 100%)`,
                      }}
                    />
                  </div>
                ) : null}
              </section>

              <div className="h-px bg-white/10" />

              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-200">
                      Cinema Look
                    </h3>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {cinemaLookEnabled
                        ? 'Picture adjustment · enhanced contrast & saturation'
                        : 'Neutral · picture exactly as encoded'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={cinemaLookEnabled}
                    aria-label="Toggle cinema look"
                    onClick={onToggleCinemaLook}
                    className={`min-h-[36px] rounded-xl border px-3.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${
                      cinemaLookEnabled
                        ? 'border-[#D4AF6A]/60 bg-[#D4AF6A]/20 text-[#F5F4F0]'
                        : 'border-white/12 bg-white/[0.04] text-zinc-400'
                    }`}
                  >
                    {cinemaLookEnabled ? 'Vivid' : 'Standard'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-200">
                      Low-Spec Hardware Mode
                    </h3>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      Reduces glass blur & frame sampling
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={lowSpecOverride}
                    aria-label="Toggle low-spec hardware mode"
                    onClick={onToggleLowSpec}
                    className={`min-h-[36px] rounded-xl border px-3.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${
                      lowSpecOverride
                        ? 'border-[#D4AF6A]/60 bg-[#D4AF6A]/20 text-[#F5F4F0]'
                        : 'border-white/12 bg-white/[0.04] text-zinc-400'
                    }`}
                  >
                    {lowSpecOverride ? 'Eco On' : 'Auto'}
                  </button>
                </div>
              </section>

              <div className="h-px bg-white/10" />

              <section>
                <h3 className="mb-2.5 text-xs font-semibold text-zinc-300">
                  Playback Speed
                </h3>
                <div className="grid grid-cols-5 gap-1.5">
                  {PLAYBACK_SPEEDS.map((speed) => {
                    const active = playbackSpeed === speed;
                    return (
                      <button
                        key={speed}
                        type="button"
                        onClick={() => onSelectSpeed(speed)}
                        className={`font-timecode min-h-[38px] rounded-xl border text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${
                          active
                            ? 'border-[#D4AF6A]/60 bg-[#D4AF6A]/20 font-semibold text-[#F5F4F0]'
                            : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.08]'
                        }`}
                      >
                        {speed}x
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          ) : null}

          {activeTab === 'tracks' ? (
            <>
              {/* Film Reel Switcher */}
              <section>
                <h3 className="mb-2.5 text-xs font-semibold text-zinc-300">
                  Screening Reel
                </h3>
                <div className="space-y-2">
                  {films.map((film) => {
                    const selected = film.id === activeFilm.id && !localVideoName;
                    return (
                      <button
                        key={film.id}
                        type="button"
                        onClick={() => onSelectFilm(film.id)}
                        className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${
                          selected
                            ? 'border-[#D4AF6A]/60 bg-[#D4AF6A]/15 text-[#F5F4F0]'
                            : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold">
                            {film.identity.title}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                            {film.identity.director} · {film.identity.year}
                          </p>
                        </div>
                        {selected ? (
                          <Check className="h-4 w-4 shrink-0 text-[#E2C17D]" aria-hidden="true" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </section>

              <div className="h-px bg-white/10" />

              {/* Audio Tracks */}
              <section>
                <h3 className="mb-2.5 text-xs font-semibold text-zinc-300">
                  Audio Track
                </h3>
                {isDemoReel ? (
                  <p className="mb-2 text-[11px] leading-snug text-zinc-500">
                    Demo reels are silent — this list is illustrative metadata,
                    not a live audio switch.
                  </p>
                ) : null}
                <div className="space-y-2">
                  {activeFilm.audioTracks.map((track) => {
                    const selected = track.id === activeAudioTrackId;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => onSelectAudioTrack(track.id)}
                        className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3.5 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${
                          selected
                            ? 'border-[#D4AF6A]/60 bg-[#D4AF6A]/15 text-[#F5F4F0]'
                            : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]'
                        }`}
                      >
                        <span>
                          {track.label}{' '}
                          <span className="text-zinc-400">
                            · {track.channels} · {track.codec}
                          </span>
                        </span>
                        {selected ? (
                          <Check className="h-3.5 w-3.5 text-[#E2C17D]" aria-hidden="true" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </section>

              <div className="h-px bg-white/10" />

              {/* Subtitle Track Switcher */}
              <section>
                <h3 className="mb-2.5 text-xs font-semibold text-zinc-300">
                  Subtitle Track
                </h3>
                <div className="space-y-2">
                  {activeFilm.subtitleTracks.map((sub) => {
                    const selected = sub.id === activeSubtitleTrackId;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => onSelectSubtitleTrack(sub.id)}
                        className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3.5 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${
                          selected
                            ? 'border-[#D4AF6A]/60 bg-[#D4AF6A]/15 text-[#F5F4F0]'
                            : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]'
                        }`}
                      >
                        <span>
                          {sub.label}{' '}
                          <span className="text-zinc-400">· {sub.format}</span>
                        </span>
                        {selected ? (
                          <Check className="h-3.5 w-3.5 text-[#E2C17D]" aria-hidden="true" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </section>

              <div className="h-px bg-white/10" />

              {/* Playback Speed */}
              <section>
                <h3 className="mb-2.5 text-xs font-semibold text-zinc-300">
                  Playback Speed
                </h3>
                <div className="grid grid-cols-5 gap-1.5">
                  {PLAYBACK_SPEEDS.map((speed) => {
                    const active = playbackSpeed === speed;
                    return (
                      <button
                        key={speed}
                        type="button"
                        onClick={() => onSelectSpeed(speed)}
                        className={`font-timecode min-h-[40px] rounded-xl border text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${
                          active
                            ? 'border-[#D4AF6A]/60 bg-[#D4AF6A]/20 font-semibold text-[#F5F4F0]'
                            : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.08]'
                        }`}
                      >
                        {speed}x
                      </button>
                    );
                  })}
                </div>
              </section>

              <div className="h-px bg-white/10" />

              {/* Local Video & SRT/VTT File Loader */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-semibold text-zinc-300">
                  Load Local Media
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => videoInputRef.current?.click()}
                    className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
                  >
                    <Film className="h-3.5 w-3.5 text-[#E2C17D]" aria-hidden="true" />
                    <span className="whitespace-nowrap">Load Video</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => subInputRef.current?.click()}
                    className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#E2C17D]" aria-hidden="true" />
                    <span className="whitespace-nowrap">Load SRT/VTT</span>
                  </button>
                </div>

                {localVideoName ? (
                  <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs">
                    <span className="truncate text-zinc-300">{localVideoName}</span>
                    <button
                      type="button"
                      onClick={onClearLocalMedia}
                      className="ml-2 shrink-0 text-[#E2C17D] hover:underline"
                    >
                      Restore Demo
                    </button>
                  </div>
                ) : null}

                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      onUploadLocalVideo(file);
                    }
                    e.target.value = '';
                  }}
                />
                <input
                  ref={subInputRef}
                  type="file"
                  accept=".srt,.vtt,text/vtt,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      onUploadLocalSubtitle(file);
                    }
                    e.target.value = '';
                  }}
                />
              </section>
            </>
          ) : null}

          {activeTab === 'subtitles' ? (
            <section className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-300">
                    Interactive Subtitles ({cues.length} cues)
                  </h3>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    Tap any word in the player or transcript
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={subtitlesEnabled}
                  aria-label="Toggle subtitle visibility"
                  onClick={onToggleSubtitles}
                  className={`min-h-[34px] rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${
                    subtitlesEnabled
                      ? 'border-[#D4AF6A]/60 bg-[#D4AF6A]/20 text-[#F5F4F0]'
                      : 'border-white/12 bg-white/[0.04] text-zinc-400'
                  }`}
                >
                  {subtitlesEnabled ? 'Visible' : 'Hidden'}
                </button>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowSrtPasteBox((v) => !v)}
                  className="text-xs font-medium text-[#E2C17D] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
                >
                  {showSrtPasteBox ? 'Hide SRT/VTT Paste' : 'Paste Custom SRT/VTT'}
                </button>
              </div>

              {showSrtPasteBox ? (
                <div className="space-y-2 rounded-xl border border-white/10 bg-black/30 p-3">
                  <label htmlFor="custom-srt-input" className="sr-only">
                    Paste SRT or WebVTT subtitle content
                  </label>
                  <textarea
                    id="custom-srt-input"
                    rows={4}
                    value={customSrtDraft}
                    onChange={(e) => setCustomSrtDraft(e.target.value)}
                    placeholder="00:00:01,000 --> 00:00:05,000&#10;Paste SRT or WebVTT cues here..."
                    className="w-full rounded-lg border border-white/10 bg-black/40 p-2.5 text-xs text-[#F5F4F0] placeholder:text-zinc-500 focus:border-[#D4AF6A] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!customSrtDraft.trim()}
                    onClick={() => {
                      onApplyCustomSubtitleText(customSrtDraft);
                      setShowSrtPasteBox(false);
                    }}
                    className="flex min-h-[38px] w-full items-center justify-center rounded-lg bg-[#D4AF6A] text-xs font-semibold text-[#060608] transition-colors hover:bg-[#E2C17D] disabled:opacity-40"
                  >
                    Parse & Apply Subtitles
                  </button>
                </div>
              ) : null}

              <div>
                <label htmlFor="subtitle-search" className="sr-only">
                  Filter subtitle cues
                </label>
                <input
                  id="subtitle-search"
                  type="search"
                  value={subtitleFilter}
                  onChange={(e) => setSubtitleFilter(e.target.value)}
                  placeholder="Filter dialogue or speaker..."
                  className="min-h-[40px] w-full rounded-xl border border-white/12 bg-black/30 px-3.5 text-xs text-[#F5F4F0] placeholder:text-zinc-500 focus:border-[#D4AF6A] focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                {filteredCues.length === 0 ? (
                  <p className="py-6 text-center text-xs text-zinc-400">
                    No matching subtitle cues found.
                  </p>
                ) : (
                  filteredCues.map((cue) => {
                    const isCurrent =
                      currentTimeSec >= cue.startSec && currentTimeSec <= cue.endSec;
                    return (
                      <div
                        key={cue.id}
                        className={`rounded-xl border p-3 transition-colors ${
                          isCurrent
                            ? 'border-[#D4AF6A]/60 bg-[#D4AF6A]/12'
                            : 'border-white/8 bg-white/[0.03]'
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onJumpToTime(cue.startSec)}
                            className="font-timecode text-[11px] font-medium text-[#E2C17D] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
                          >
                            {formatSmpteTimecode(cue.startSec)}
                          </button>
                          {cue.speaker ? (
                            <span className="text-[11px] text-zinc-400">
                              {cue.speaker}
                            </span>
                          ) : null}
                        </div>

                        <p className="text-xs leading-relaxed text-zinc-200">
                          {cue.tokens.map((tok, i) => (
                            <React.Fragment key={tok.id}>
                              <button
                                type="button"
                                onClick={() => onInspectToken(tok, cue)}
                                className="rounded px-0.5 transition-colors hover:bg-white/15 hover:text-[#F5F4F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
                              >
                                {tok.raw}
                              </button>
                              {i < cue.tokens.length - 1 ? ' ' : ''}
                            </React.Fragment>
                          ))}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          ) : null}

          {activeTab === 'identity' ? (
            <section className="space-y-4">
              <div>
                <p className="text-xs font-medium text-[#E2C17D]">
                  شناسنامه · Film Identity Card
                </p>
                <h3 className="font-editorial mt-1 text-2xl font-semibold text-[#F5F4F0]">
                  {activeFilm.identity.title}
                </h3>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {activeFilm.identity.nativeTitle} · {activeFilm.identity.origin}
                </p>
              </div>

              <div className="space-y-2 border-y border-white/10 py-3.5 text-xs">
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-400">Director</span>
                  <span className="font-medium text-[#F5F4F0]">
                    {activeFilm.identity.director}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-400">Cinematography</span>
                  <span className="font-medium text-[#F5F4F0]">
                    {activeFilm.identity.cinematographer}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-400">Format</span>
                  <span className="font-medium text-[#F5F4F0]">
                    {activeFilm.identity.aspectRatio}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-400">Color Mastering</span>
                  <span className="font-medium text-[#F5F4F0]">
                    {activeFilm.identity.colorProfile}
                  </span>
                </div>
              </div>

              <div className="space-y-2 text-xs leading-relaxed text-zinc-300">
                <p>{activeFilm.identity.synopsis}</p>
                <p className="text-zinc-400">{activeFilm.identity.productionNote}</p>
              </div>

              <button
                type="button"
                onClick={() => onTriggerManualQuiz()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF6A] px-4 text-xs font-semibold text-[#060608] transition-colors hover:bg-[#E2C17D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F4F0]"
              >
                <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="whitespace-nowrap">Run شناسنامه Identity Check</span>
              </button>

              <div className="space-y-2 pt-1">
                <p className="text-xs font-semibold text-zinc-300">
                  Scheduled Checkpoints
                </p>
                {activeFilm.quizQuestions.length === 0 ? (
                  <p className="py-2 text-[11px] text-zinc-500">
                    No identity checkpoints exist for this media.
                  </p>
                ) : (
                  activeFilm.quizQuestions.map((q) => {
                  const done = completedQuizIds.has(q.id);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onTriggerManualQuiz(q)}
                      className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-zinc-200">
                          {q.category}
                        </p>
                        <p className="font-timecode mt-0.5 text-[11px] text-zinc-400">
                          Cue {formatSmpteTimecode(q.triggerSec)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-[11px] font-medium ${
                          done ? 'text-emerald-400' : 'text-[#E2C17D]'
                        }`}
                      >
                        {done ? 'Completed' : 'Test Now'}
                      </span>
                    </button>
                  );
                  })
                )}
              </div>
            </section>
          ) : null}
        </div>
      </aside>
    </div>
  );
};
