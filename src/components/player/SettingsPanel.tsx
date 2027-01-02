import React from 'react';
import { ChevronLeft, X } from 'lucide-react';
import type {
  AudioTrackOption,
  FramingPreset,
  SubtitleTrackOption,
} from '../../types/player';
import type { RealAudioResolution } from '../CinemaCanvasLayer';
import type { AiConfig } from '../../utils/aiClient';
import {
  GlassSlider,
  GlassToggle,
  glassMaterialClass,
} from '../glass/Glass';

export type SettingsPage = 'root' | 'video' | 'audio' | 'subtitles' | 'repeat';

const PAGE_TITLES: Record<SettingsPage, string> = {
  root: 'Settings',
  video: 'Video',
  audio: 'Audio',
  subtitles: 'Subtitles',
  repeat: 'Repeat',
};

const REPEAT_LABELS: Record<'off' | 'one' | 'all', string> = {
  off: 'Off',
  one: 'Repeat One',
  all: 'Repeat All',
};

interface SettingsPanelProps {
  open: boolean;
  page: SettingsPage;
  onPage: (page: SettingsPage) => void;
  onClose: () => void;

  playbackSpeed: number;
  framingPreset: FramingPreset;
  ambientGlowEnabled: boolean;
  ambientIntensity: number;
  cinemaLookEnabled: boolean;
  lowSpecOverride: boolean;
  aspectMode: 'fit' | 'fill';
  volume: number;
  isMuted: boolean;
  audioTracks: AudioTrackOption[];
  activeAudioTrackId: string;
  isDemoReel: boolean;
  realAudioTracks: RealAudioResolution | null;
  activeRealAudioId: number | null;
  subtitleTracks: SubtitleTrackOption[];
  customActive: boolean;
  activeSubtitleTrackId: string;
  subtitlesEnabled: boolean;
  subtitleScale: number;
  subtitleOffsetPx: number;
  subtitleBgOpacity: number;
  subtitleDelaySec: number;
  repeatMode: 'off' | 'one' | 'all';

  onSelectSpeed: (speed: number) => void;
  onOpenSpeedMenu: () => void;
  onSelectFraming: (preset: FramingPreset) => void;
  onToggleAmbientGlow: () => void;
  onAmbientIntensity: (value: number) => void;
  onToggleCinemaLook: () => void;
  onToggleLowSpec: () => void;
  onSelectAspect: (mode: 'fit' | 'fill') => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onSelectAudioTrack: (trackId: string) => void;
  onSelectRealAudioTrack: (id: number) => void;
  onSelectSubtitleTrack: (trackId: string) => void;
  onDisableSubtitles: () => void;
  onAddSubtitleFile: () => void;
  aiConfig: AiConfig;
  onAiConfigChange: (config: AiConfig) => void;
  onSubtitleScale: (value: number) => void;
  onSubtitleOffset: (value: number) => void;
  onSubtitleBg: (value: number) => void;
  onSubtitleDelay: (value: number) => void;
  onResetSubtitleStyle: () => void;
  onSetRepeat: (mode: 'off' | 'one' | 'all') => void;
}

interface RowProps {
  label: string;
  value?: string;
  detail?: string;
  onClick: () => void;
}

const Row: React.FC<RowProps> = ({ label, value, detail, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="glass-row glass-focus flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs"
  >
    <span className="min-w-0">
      <span className="block truncate">{label}</span>
      {detail ? (
        <span className="mt-0.5 block truncate text-[11px] font-normal text-[#7a7f89]">
          {detail}
        </span>
      ) : null}
    </span>
    {value ? (
      <span className="font-timecode shrink-0 text-[11px] text-[#8a6d1f]">{value}</span>
    ) : null}
  </button>
);

interface SectionProps {
  title: string;
  children: React.ReactNode;
}

const Section: React.FC<SectionProps> = ({ title, children }) => (
  <section className="space-y-1.5">
    <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
      {title}
    </p>
    {children}
  </section>
);

interface ToggleRowProps {
  label: string;
  detail?: string;
  checked: boolean;
  onToggle: () => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, detail, checked, onToggle }) => (
  <div className="glass-row flex items-center justify-between gap-3 px-3.5 py-2.5">
    <div className="min-w-0">
      <p className="truncate text-xs font-medium text-[#3d4047]">{label}</p>
      {detail ? <p className="mt-0.5 truncate text-[11px] text-[#7a7f89]">{detail}</p> : null}
    </div>
    <GlassToggle label={`Toggle ${label}`} checked={checked} onToggle={onToggle} />
  </div>
);

interface SliderRowProps {
  label: string;
  display: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({ label, display, min, max, step, value, onChange }) => (
  <div className="glass-row block px-3.5 py-2.5">
    <div className="mb-1.5 flex items-center justify-between text-xs">
      <span className="font-medium text-[#3d4047]">{label}</span>
      <span className="font-timecode text-[11px] text-[#4a4e57]">{display}</span>
    </div>
    <GlassSlider label={label} min={min} max={max} step={step} value={value} onChange={onChange} />
  </div>
);

const aspectLabel = (mode: 'fit' | 'fill') => (mode === 'fit' ? 'Fit · full picture' : 'Fill · crop edges');

const FRAMING_LABELS: Record<FramingPreset, string> = {
  off: 'Original',
  subject: 'Subject Lock',
  wide: 'Wide Sweep',
  'smooth-pan': 'Smooth Pan',
};

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  open,
  page,
  onPage,
  onClose,
  playbackSpeed,
  framingPreset,
  ambientGlowEnabled,
  ambientIntensity,
  cinemaLookEnabled,
  lowSpecOverride,
  aspectMode,
  volume,
  isMuted,
  audioTracks,
  activeAudioTrackId,
  isDemoReel,
  realAudioTracks,
  activeRealAudioId,
  subtitleTracks,
  customActive,
  activeSubtitleTrackId,
  subtitlesEnabled,
  subtitleScale,
  subtitleOffsetPx,
  subtitleBgOpacity,
  subtitleDelaySec,
  repeatMode,
  onSelectSpeed,
  onOpenSpeedMenu,
  onSelectFraming,
  onToggleAmbientGlow,
  onAmbientIntensity,
  onToggleCinemaLook,
  onToggleLowSpec,
  onSelectAspect,
  onVolumeChange,
  onToggleMute,
  onSelectAudioTrack,
  onSelectRealAudioTrack,
  onSelectSubtitleTrack,
  onDisableSubtitles,
  onAddSubtitleFile,
  aiConfig,
  onAiConfigChange,
  onSubtitleScale,
  onSubtitleOffset,
  onSubtitleBg,
  onSubtitleDelay,
  onResetSubtitleStyle,
  onSetRepeat,
}) => {
  if (!open) {
    return null;
  }

  const currentSubtitleLabel = customActive
    ? 'Custom file'
    : subtitleTracks.find((t) => t.id === activeSubtitleTrackId)?.label ??
      (subtitlesEnabled ? 'On' : 'Off');
  const currentAudioLabel = isDemoReel
    ? 'Demo (silent)'
    : audioTracks.find((t) => t.id === activeAudioTrackId)?.label ?? 'Default';

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center md:items-stretch md:justify-end">
      <button
        type="button"
        aria-label="Close settings"
        onClick={onClose}
        className="glass-scrim absolute inset-0 cursor-default"
      />

      <div
        className={`${glassMaterialClass('frosted')} glass-enter relative z-10 flex max-h-[70dvh] w-full flex-col overflow-hidden rounded-t-[28px] md:bottom-0 md:right-0 md:m-4 md:max-h-none md:w-[380px] md:rounded-[22px]`}
      >
        {/* Header */}
        <div className="flex items-center gap-2 border-b border-black/10 px-4 pb-3 pt-4">
          {page !== 'root' ? (
            <button
              type="button"
              onClick={() => onPage('root')}
              aria-label="Back to settings"
              className="glass-icon-btn glass-focus h-9 w-9"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
          <h2 className="flex-1 text-sm font-semibold text-[#26282e]">
            {PAGE_TITLES[page]}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="glass-icon-btn glass-focus h-9 w-9"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="drawer-scroll flex-1 overflow-y-auto px-4 py-4">
          {/* All pages stay mounted (hidden) so returning from a subpage
              preserves the previous scroll position. */}
          <div hidden={page !== 'root'} className="space-y-4">
              <Row label="Playback Speed" value={`${playbackSpeed}×`} onClick={onOpenSpeedMenu} />
              <Row label="Video" value={aspectLabel(aspectMode)} onClick={() => onPage('video')} />
              <Row label="Audio" value={currentAudioLabel} onClick={() => onPage('audio')} />
              <Row
                label="Subtitles"
                value={subtitlesEnabled ? currentSubtitleLabel : 'Off'}
                onClick={() => onPage('subtitles')}
              />
              <Row label="Repeat" value={REPEAT_LABELS[repeatMode]} onClick={() => onPage('repeat')} />
              <p className="px-1 pt-1 text-[11px] leading-snug text-zinc-500">
                Cinema effects live in the Video page. Transcript, chapters and
                film information are in the ⋯ menu.
              </p>
          </div>

          <div hidden={page !== 'video'} className="space-y-4">
              <Section title="Aspect">
                <Row
                  label="Fit"
                  detail="Show the complete picture, never cropped"
                  value={aspectMode === 'fit' ? '✓' : undefined}
                  onClick={() => onSelectAspect('fit')}
                />
                <Row
                  label="Fill"
                  detail="Fill the screen, edges are cropped"
                  value={aspectMode === 'fill' ? '✓' : undefined}
                  onClick={() => onSelectAspect('fill')}
                />
              </Section>

              <Section title="Cinema Effects">
                {(Object.keys(FRAMING_LABELS) as FramingPreset[]).map((preset) => (
                  <Row
                    key={preset}
                    label={FRAMING_LABELS[preset]}
                    value={framingPreset === preset ? '✓' : undefined}
                    onClick={() => onSelectFraming(preset)}
                  />
                ))}
                <ToggleRow
                  label="Adaptive Ambient Glow"
                  detail="Edge color sampled from the active frame"
                  checked={ambientGlowEnabled}
                  onToggle={onToggleAmbientGlow}
                />
                {ambientGlowEnabled ? (
                  <SliderRow
                    label="Glow Intensity"
                    display={`${ambientIntensity}%`}
                    min={10}
                    max={100}
                    step={5}
                    value={ambientIntensity}
                    onChange={onAmbientIntensity}
                  />
                ) : null}
                <ToggleRow
                  label="Cinema Look"
                  detail="Picture adjustment · enhanced contrast & saturation"
                  checked={cinemaLookEnabled}
                  onToggle={onToggleCinemaLook}
                />
                <ToggleRow
                  label="Performance Mode"
                  detail="Reduces glass blur & frame sampling"
                  checked={lowSpecOverride}
                  onToggle={onToggleLowSpec}
                />
              </Section>
          </div>

          <div hidden={page !== 'audio'} className="space-y-4">
              <SliderRow
                label="Volume"
                display={`${Math.round((isMuted ? 0 : volume) * 100)}%`}
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={onVolumeChange}
              />
              <ToggleRow label="Mute" checked={isMuted} onToggle={onToggleMute} />
              {realAudioTracks?.supported && realAudioTracks.tracks.length > 0 ? (
                <Section title="Audio Track · Real Streams">
                  {realAudioTracks.tracks.map((track) => (
                    <Row
                      key={track.id}
                      label={track.label}
                      value={activeRealAudioId === track.id ? '✓' : undefined}
                      onClick={() => onSelectRealAudioTrack(track.id)}
                    />
                  ))}
                </Section>
              ) : (
                <Section title="Audio Track">
                  {audioTracks.map((track) => (
                    <Row
                      key={track.id}
                      label={track.label}
                      value={track.channels}
                      onClick={() => onSelectAudioTrack(track.id)}
                    />
                  ))}
                  {!isDemoReel ? (
                    <p className="px-1 text-[11px] leading-snug text-zinc-500">
                      This browser does not expose audio track switching for
                      this file — real stream switching arrives with the
                      native engine.
                    </p>
                  ) : null}
                </Section>
              )}
              {isDemoReel ? (
                <p className="px-1 text-[11px] leading-snug text-zinc-500">
                  Demo reels are silent — the track list is illustrative
                  metadata. Real stream switching arrives with the native
                  engine.
                </p>
              ) : null}
          </div>

          <div hidden={page !== 'subtitles'} className="space-y-4">
              <Section title="Subtitle Track">
                <Row
                  label="Off"
                  value={!subtitlesEnabled ? '✓' : undefined}
                  onClick={onDisableSubtitles}
                />
                {subtitleTracks.map((track) => (
                  <Row
                    key={track.id}
                    label={track.label}
                    value={track.format}
                    onClick={() => onSelectSubtitleTrack(track.id)}
                  />
                ))}
                {customActive ? (
                  <Row
                    label="Custom subtitle file"
                    value="✓"
                    onClick={() => onSelectSubtitleTrack('custom')}
                  />
                ) : null}
                {subtitleTracks.length === 0 && !customActive ? (
                  <p className="px-1 text-[11px] leading-snug text-zinc-500">
                    No embedded subtitle tracks detected — load an SRT/VTT file.
                  </p>
                ) : null}
                <Row label="Add Subtitle File" onClick={onAddSubtitleFile} />
              </Section>

              <Section title="AI · petros-ai-api">
                <div className="glass-row block space-y-2 px-3.5 py-2.5">
                  <label htmlFor="ai-base-url" className="sr-only">
                    AI base URL
                  </label>
                  <input
                    id="ai-base-url"
                    type="url"
                    value={aiConfig.baseUrl}
                    onChange={(e) =>
                      onAiConfigChange({ ...aiConfig, baseUrl: e.target.value })
                    }
                    placeholder="https://your-server/v1"
                    aria-label="AI base URL"
                    className="w-full rounded-lg border border-black/10 bg-white/70 px-2.5 py-2 text-xs text-[#26282e] placeholder:text-zinc-500 focus:border-[#D4AF6A] focus:outline-none"
                  />
                  <label htmlFor="ai-api-key" className="sr-only">
                    AI API key (optional)
                  </label>
                  <input
                    id="ai-api-key"
                    type="password"
                    value={aiConfig.apiKey}
                    onChange={(e) =>
                      onAiConfigChange({ ...aiConfig, apiKey: e.target.value })
                    }
                    placeholder="API key (optional — keyless by default)"
                    aria-label="AI API key, optional"
                    className="w-full rounded-lg border border-black/10 bg-white/70 px-2.5 py-2 text-xs text-[#26282e] placeholder:text-zinc-500 focus:border-[#D4AF6A] focus:outline-none"
                  />
                  <label htmlFor="ai-model" className="sr-only">
                    AI model
                  </label>
                  <input
                    id="ai-model"
                    type="text"
                    value={aiConfig.model}
                    onChange={(e) =>
                      onAiConfigChange({ ...aiConfig, model: e.target.value })
                    }
                    placeholder="petros-auto"
                    aria-label="AI model"
                    className="w-full rounded-lg border border-black/10 bg-white/70 px-2.5 py-2 text-xs text-[#26282e] placeholder:text-zinc-500 focus:border-[#D4AF6A] focus:outline-none"
                  />
                </div>
                <p className="px-1 text-[11px] leading-snug text-zinc-500">
                  Point this at your own petros-ai-api deployment. AI Translate
                  adds a Persian track to the current subtitles; word
                  explanations are cached locally.
                </p>
              </Section>

              <Section title="Appearance">
                <SliderRow
                  label="Text Size"
                  display={`${Math.round(subtitleScale * 100)}%`}
                  min={0.7}
                  max={1.6}
                  step={0.05}
                  value={subtitleScale}
                  onChange={onSubtitleScale}
                />
                <SliderRow
                  label="Position"
                  display={`${subtitleOffsetPx}px from bottom`}
                  min={60}
                  max={220}
                  step={10}
                  value={subtitleOffsetPx}
                  onChange={onSubtitleOffset}
                />
                <SliderRow
                  label="Background"
                  display={`${Math.round(subtitleBgOpacity * 100)}%`}
                  min={0}
                  max={0.6}
                  step={0.05}
                  value={subtitleBgOpacity}
                  onChange={onSubtitleBg}
                />
              </Section>

              <Section title="Sync">
                <div className="glass-row flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <span className="text-xs font-medium text-[#3d4047]">Subtitle Delay</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSubtitleDelay(Math.max(-10, Math.round((subtitleDelaySec - 0.1) * 10) / 10))}
                      aria-label="Decrease subtitle delay"
                      className="glass-icon-btn glass-focus h-8 w-8 rounded-full text-sm"
                    >
                      −
                    </button>
                    <span className="font-timecode w-14 text-center text-[11px] text-[#4a4e57]">
                      {subtitleDelaySec > 0 ? '+' : ''}
                      {subtitleDelaySec.toFixed(1)}s
                    </span>
                    <button
                      type="button"
                      onClick={() => onSubtitleDelay(Math.min(10, Math.round((subtitleDelaySec + 0.1) * 10) / 10))}
                      aria-label="Increase subtitle delay"
                      className="glass-icon-btn glass-focus h-8 w-8 rounded-full text-sm"
                    >
                      +
                    </button>
                  </div>
                </div>
                <Row
                  label="Reset Subtitle Settings"
                  onClick={() => {
                    onResetSubtitleStyle();
                  }}
                />
              </Section>
          </div>

          <div hidden={page !== 'repeat'}>
            <Section title="Repeat Mode">
              {(['off', 'one', 'all'] as const).map((mode) => (
                <Row
                  key={mode}
                  label={REPEAT_LABELS[mode]}
                  value={repeatMode === mode ? '✓' : undefined}
                  onClick={() => onSetRepeat(mode)}
                />
              ))}
            </Section>
          </div>
        </div>
      </div>
    </div>
  );
};
