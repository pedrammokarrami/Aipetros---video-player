import React from 'react';
import { Captions, Film, Repeat, Upload } from 'lucide-react';
import type {
  CinemaFilm,
  IdentityQuestion,
  SubtitleCue,
  SubtitleTrackOption,
} from '../../types/player';
import { formatSmpteTimecode } from '../../utils/framingMath';
import {
  GlassMenu,
  GlassMenuItem,
  GlassMenuNote,
  GlassMenuSection,
} from './GlassMenu';
import { GlassSlider } from '../glass/Glass';

export type MenuId =
  | 'none'
  | 'volume'
  | 'subtitles'
  | 'speed'
  | 'audio'
  | 'settings'
  | 'more'
  | 'playlist'
  | 'transcript'
  | 'chapters'
  | 'info';

/** One entry in the playback queue: a demo reel or a user's local file. */
export interface QueueItem {
  key: string;
  kind: 'demo' | 'local';
  name: string;
  demoId?: string;
  localUrl?: string;
}

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];

interface SubtitlesMenuProps {
  tracks: SubtitleTrackOption[];
  customActive: boolean;
  subtitlesEnabled: boolean;
  activeSubtitleTrackId: string;
  aiBusy: { done: number; total: number } | null;
  onSelectTrack: (trackId: string) => void;
  onDisable: () => void;
  onAddFile: () => void;
  onAiTranslate: () => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

export const SubtitlesMenu: React.FC<SubtitlesMenuProps> = ({
  tracks,
  customActive,
  subtitlesEnabled,
  activeSubtitleTrackId,
  aiBusy,
  onSelectTrack,
  onDisable,
  onAddFile,
  onAiTranslate,
  onOpenSettings,
  onClose,
}) => (
  <GlassMenu open onClose={onClose} title="Subtitles" align="left">
    <GlassMenuItem
      label="Off"
      selected={!subtitlesEnabled}
      onClick={onDisable}
    />
    {tracks.map((track) => (
      <GlassMenuItem
        key={track.id}
        label={track.label}
        value={track.format}
        selected={subtitlesEnabled && track.id === activeSubtitleTrackId}
        onClick={() => onSelectTrack(track.id)}
      />
    ))}
    {customActive ? (
      <GlassMenuItem
        label="Custom subtitle file"
        selected={subtitlesEnabled}
        onClick={() => onSelectTrack('custom')}
      />
    ) : null}
    {tracks.length === 0 && !customActive ? (
      <GlassMenuNote>
        No embedded subtitle tracks were detected in this media.
      </GlassMenuNote>
    ) : null}
    <GlassMenuSection label="AI · petros-ai-api">
      <GlassMenuItem
        label={
          aiBusy
            ? `AI Translating · ${aiBusy.done}/${aiBusy.total}`
            : 'AI Translate · فارسی'
        }
        disabled={Boolean(aiBusy) || tracks.length === 0}
        chevron={!aiBusy}
        onClick={onAiTranslate}
      />
      <GlassMenuItem
        label="Add Subtitle File"
        icon={<Upload className="h-3.5 w-3.5" aria-hidden="true" />}
        chevron
        onClick={onAddFile}
      />
      <GlassMenuItem
        label="Subtitle Settings"
        icon={<Captions className="h-3.5 w-3.5" aria-hidden="true" />}
        chevron
        onClick={onOpenSettings}
      />
    </GlassMenuSection>
  </GlassMenu>
);

interface SpeedMenuProps {
  open: boolean;
  playbackSpeed: number;
  onSelectSpeed: (speed: number) => void;
  onCustomSpeed: (speed: number) => void;
  onClose: () => void;
}

export const SpeedMenu: React.FC<SpeedMenuProps> = ({
  open,
  playbackSpeed,
  onSelectSpeed,
  onCustomSpeed,
  onClose,
}) => {
  if (!open) {
    return null;
  }
  return (
  <GlassMenu open onClose={onClose} title="Playback Speed" align="center">
    <div className="grid grid-cols-4 gap-1.5 px-1.5 pt-1">
      {SPEEDS.map((speed) => (
        <button
          key={speed}
          type="button"
          onClick={() => onSelectSpeed(speed)}
          aria-pressed={playbackSpeed === speed}
          className={`glass-chip glass-focus font-timecode flex items-center justify-center text-[11px] ${
            playbackSpeed === speed ? 'glass-chip-active' : ''
          }`}
        >
          {speed}×
        </button>
      ))}
    </div>
    <div className="px-3 pb-1 pt-3">
      <GlassSlider
        label="Fine speed adjustment"
        min={0.25}
        max={4}
        step={0.05}
        value={playbackSpeed}
        onChange={onCustomSpeed}
      />
      <p className="mt-2 text-[11px] leading-snug text-zinc-500">
        Pitch stays natural at moderate speeds where the browser supports it.
      </p>
    </div>
  </GlassMenu>
  );
};

interface VolumeMenuProps {
  open: boolean;
  volume: number;
  isMuted: boolean;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onClose: () => void;
}

export const VolumeMenu: React.FC<VolumeMenuProps> = ({
  open,
  volume,
  isMuted,
  onVolumeChange,
  onToggleMute,
  onClose,
}) => {
  if (!open) {
    return null;
  }
  return (
  <GlassMenu open onClose={onClose} title="Volume" align="left">
    <div className="px-3 pb-2 pt-2">
      <GlassSlider
        label="Volume"
        min={0}
        max={1}
        step={0.05}
        value={isMuted ? 0 : volume}
        onChange={onVolumeChange}
      />
    </div>
    <GlassMenuItem
      label={isMuted ? 'Unmute' : 'Mute'}
      selected={isMuted}
      onClick={onToggleMute}
    />
  </GlassMenu>
  );
};

interface MoreMenuProps {
  open: boolean;
  isDemoReel: boolean;
  demoFilms: CinemaFilm[];
  activeFilmId: string;
  repeatMode: 'off' | 'one' | 'all';
  loopA: number | null;
  loopB: number | null;
  currentTimeSec: number;
  sleepMinutes: number | null;
  sleepRemainingLabel: string | null;
  screenLocked: boolean;
  pipAvailable: boolean;
  autoQuizzes: boolean;
  onToggleAutoQuizzes: () => void;
  onSelectFilm: (filmId: string) => void;
  onOpenPlaylist: () => void;
  onOpenChapters: () => void;
  onOpenTranscript: () => void;
  onOpenInfo: () => void;
  onSetRepeat: (mode: 'off' | 'one' | 'all') => void;
  onSetLoopA: () => void;
  onSetLoopB: () => void;
  onClearLoop: () => void;
  onSetSleep: (minutes: number | null) => void;
  onSnapshot: () => void;
  onToggleScreenLock: () => void;
  onEnterPip: () => void;
  onLoadVideo: () => void;
  onLoadSubtitle: () => void;
  onClose: () => void;
}

export const MoreMenu: React.FC<MoreMenuProps> = ({
  open,
  isDemoReel,
  demoFilms,
  activeFilmId,
  repeatMode,
  loopA,
  loopB,
  currentTimeSec,
  sleepMinutes,
  sleepRemainingLabel,
  screenLocked,
  pipAvailable,
  autoQuizzes,
  onToggleAutoQuizzes,
  onSelectFilm,
  onOpenPlaylist,
  onOpenChapters,
  onOpenTranscript,
  onOpenInfo,
  onSetRepeat,
  onSetLoopA,
  onSetLoopB,
  onClearLoop,
  onSetSleep,
  onSnapshot,
  onToggleScreenLock,
  onEnterPip,
  onLoadVideo,
  onLoadSubtitle,
  onClose,
}) => (
  <GlassMenu open={open} onClose={onClose} title="More" align="right">
    <GlassMenuItem
      label="Load Video"
      icon={<Film className="h-3.5 w-3.5" aria-hidden="true" />}
      chevron
      onClick={onLoadVideo}
    />
    <GlassMenuItem
      label="Load Subtitle File"
      icon={<Upload className="h-3.5 w-3.5" aria-hidden="true" />}
      chevron
      onClick={onLoadSubtitle}
    />
    <GlassMenuItem label="Playlist" chevron onClick={onOpenPlaylist} />
    <GlassMenuItem label="Chapters" chevron onClick={onOpenChapters} />
    <GlassMenuItem label="Transcript" chevron onClick={onOpenTranscript} />
    <GlassMenuItem label="Film Information" chevron onClick={onOpenInfo} />
    {pipAvailable ? (
      <GlassMenuItem label="Picture in Picture" chevron onClick={onEnterPip} />
    ) : null}
    <GlassMenuItem
      label="Take Snapshot"
      onClick={onSnapshot}
    />
    <GlassMenuItem
      label="Screen Lock"
      selected={screenLocked}
      onClick={onToggleScreenLock}
    />

    <GlassMenuSection label="Repeat">
      {(['off', 'one', 'all'] as const).map((mode) => (
        <GlassMenuItem
          key={mode}
          label={mode === 'off' ? 'Off' : mode === 'one' ? 'Repeat One' : 'Repeat All'}
          icon={<Repeat className="h-3.5 w-3.5" aria-hidden="true" />}
          selected={repeatMode === mode}
          onClick={() => onSetRepeat(mode)}
        />
      ))}
    </GlassMenuSection>

    <GlassMenuSection label="A–B Loop">
      <GlassMenuItem
        label="Set Loop A"
        value={loopA !== null ? formatSmpteTimecode(loopA) : formatSmpteTimecode(currentTimeSec)}
        onClick={onSetLoopA}
      />
      <GlassMenuItem
        label="Set Loop B"
        value={loopB !== null ? formatSmpteTimecode(loopB) : formatSmpteTimecode(currentTimeSec)}
        onClick={onSetLoopB}
      />
      {loopA !== null || loopB !== null ? (
        <GlassMenuItem label="Clear A–B Loop" onClick={onClearLoop} />
      ) : null}
      <GlassMenuNote>
        Playback jumps back to A whenever it reaches B.
      </GlassMenuNote>
    </GlassMenuSection>

    {isDemoReel ? (
      <GlassMenuSection label="Demo Reels">
        {demoFilms.map((film) => (
          <GlassMenuItem
            key={film.id}
            label={film.identity.title}
            selected={film.id === activeFilmId}
            onClick={() => onSelectFilm(film.id)}
          />
        ))}
      </GlassMenuSection>
    ) : null}

    {isDemoReel ? (
      <GlassMenuSection label="Interactive Checkpoints">
        <GlassMenuItem
          label="Auto-trigger during playback"
          selected={autoQuizzes}
          onClick={onToggleAutoQuizzes}
        />
        <GlassMenuNote>
          When off, quizzes only run from Chapters or this menu — they never
          interrupt the film on their own.
        </GlassMenuNote>
      </GlassMenuSection>
    ) : null}

    <GlassMenuSection label="Sleep Timer">
      {[null, 5, 15, 30, 60].map((minutes) => (
        <GlassMenuItem
          key={minutes === null ? 'off' : minutes}
          label={minutes === null ? 'Off' : `${minutes} minutes`}
          value={minutes === null ? sleepRemainingLabel ?? undefined : undefined}
          selected={sleepMinutes === minutes}
          onClick={() => onSetSleep(minutes)}
        />
      ))}
      <GlassMenuNote>
        Playback pauses automatically when the timer ends.
      </GlassMenuNote>
    </GlassMenuSection>
  </GlassMenu>
);

interface TranscriptPanelProps {
  open: boolean;
  cues: SubtitleCue[];
  currentTimeSec: number;
  onJump: (sec: number) => void;
  onInspectToken: (token: SubtitleCue['tokens'][number], cue: SubtitleCue) => void;
  onClose: () => void;
}

/** Full dialogue transcript with search, word taps and cue jumps. */
export const TranscriptPanel: React.FC<TranscriptPanelProps> = ({
  open,
  cues,
  currentTimeSec,
  onJump,
  onInspectToken,
  onClose,
}) => {
  const [filter, setFilter] = React.useState('');
  if (!open) {
    return null;
  }
  const query = filter.trim().toLowerCase();
  const filtered = query
    ? cues.filter(
        (cue) =>
          cue.text.toLowerCase().includes(query) ||
          (cue.speaker?.toLowerCase().includes(query) ?? false),
      )
    : cues;

  return (
    <div className="glass-sheet-viewport" data-dock="right">
      <button
        type="button"
        aria-label="Close transcript"
        onClick={onClose}
        className="glass-scrim absolute inset-0 cursor-default"
      />
      <div className="glass-frosted glass-enter relative z-10 flex max-h-[60dvh] w-full flex-col overflow-hidden rounded-t-[28px] md:max-h-none md:w-[400px] md:rounded-[22px] landscape:max-h-[92dvh] landscape:m-3 landscape:w-[400px] landscape:rounded-[22px]">
        <div className="flex items-center justify-between border-b border-white/12 px-5 pb-3 pt-4">
          <div>
            <h2 className="text-sm font-semibold text-[#f2f0fa]">Transcript</h2>
            <p className="mt-0.5 text-[11px] text-[#8a86a3]">
              {cues.length} cues · tap a word to inspect it
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transcript"
            className="glass-icon-btn glass-focus h-9 w-9"
          >
            <span className="text-base leading-none" aria-hidden="true">
              ✕
            </span>
          </button>
        </div>

        <div className="px-4 pt-3">
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter dialogue or speaker..."
            aria-label="Filter dialogue or speaker"
            className="glass-row w-full px-3.5 placeholder:text-zinc-500 focus:outline-none"
          />
        </div>

        <div className="drawer-scroll flex-1 space-y-2 overflow-y-auto px-4 py-4">
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#8a86a3]">
              No matching subtitle cues found.
            </p>
          ) : (
            filtered.map((cue) => {
              const isCurrent =
                currentTimeSec >= cue.startSec && currentTimeSec <= cue.endSec;
              return (
                <div
                  key={cue.id}
                  dir="auto"
                  className={`glass-row cv-auto ${isCurrent ? 'glass-row-active' : ''} block p-3`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onJump(cue.startSec)}
                      className="font-timecode text-[11px] font-medium text-[#fdba74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]"
                    >
                      {formatSmpteTimecode(cue.startSec)}
                    </button>
                    {cue.speaker ? (
                      <span className="text-[11px] text-[#8a86a3]">{cue.speaker}</span>
                    ) : null}
                  </div>
                  <p className="text-xs leading-relaxed text-[#c6c2dd]">
                    {cue.tokens.map((token, i) => (
                      <React.Fragment key={token.id}>
                        <button
                          type="button"
                          onClick={() => onInspectToken(token, cue)}
                          className="rounded px-0.5 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]"
                        >
                          {token.raw}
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
      </div>
    </div>
  );
};

interface ChaptersPanelProps {
  open: boolean;
  cues: SubtitleCue[];
  quizQuestions: IdentityQuestion[];
  completedQuizIds: ReadonlySet<string>;
  currentTimeSec: number;
  onSeek: (sec: number) => void;
  onTriggerQuiz: (question: IdentityQuestion) => void;
  onClose: () => void;
}

/** Dialogue chapters and شناسنامه interactive checkpoints. */
export const ChaptersPanel: React.FC<ChaptersPanelProps> = ({
  open,
  cues,
  quizQuestions,
  completedQuizIds,
  currentTimeSec,
  onSeek,
  onTriggerQuiz,
  onClose,
}) => {
  if (!open) {
    return null;
  }
  return (
    <div className="glass-sheet-viewport" data-dock="right">
      <button
        type="button"
        aria-label="Close chapters"
        onClick={onClose}
        className="glass-scrim absolute inset-0 cursor-default"
      />
      <div className="glass-frosted glass-enter relative z-10 flex max-h-[60dvh] w-full flex-col overflow-hidden rounded-t-[28px] md:max-h-none md:w-[380px] md:rounded-[22px] landscape:max-h-[92dvh] landscape:m-3 landscape:w-[380px] landscape:rounded-[22px]">
        <div className="flex items-center justify-between border-b border-white/12 px-5 pb-3 pt-4">
          <h2 className="text-sm font-semibold text-[#f2f0fa]">Chapters</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chapters"
            className="glass-icon-btn glass-focus h-9 w-9"
          >
            <span className="text-base leading-none" aria-hidden="true">
              ✕
            </span>
          </button>
        </div>

        <div className="drawer-scroll flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {quizQuestions.length > 0 ? (
            <section className="space-y-2">
              <h3 className="text-xs font-semibold text-[#aaa6c4]">
                شناسنامه Interactive Checkpoints
              </h3>
              {quizQuestions.map((q) => {
                const done = completedQuizIds.has(q.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onTriggerQuiz(q)}
                    className="glass-row glass-focus flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#c6c2dd]">{q.category}</p>
                      <p className="font-timecode mt-0.5 text-[11px] text-[#8a86a3]">
                        Cue {formatSmpteTimecode(q.triggerSec)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-[11px] font-medium ${
                        done ? 'text-emerald-400' : 'text-[#fdba74]'
                      }`}
                    >
                      {done ? 'Completed' : 'Test Now'}
                    </span>
                  </button>
                );
              })}
            </section>
          ) : null}

          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-[#aaa6c4]">Dialogue Chapters</h3>
            {cues.length === 0 ? (
              <p className="py-4 text-center text-xs text-zinc-500">
                No dialogue chapters for this media.
              </p>
            ) : (
              cues.map((cue) => {
                const active =
                  currentTimeSec >= cue.startSec && currentTimeSec <= cue.endSec;
                return (
                  <button
                    key={cue.id}
                    dir="auto"
                    type="button"
                    onClick={() => onSeek(cue.startSec)}
                    className={`glass-row glass-focus cv-auto flex w-full items-start justify-between gap-3 px-3.5 py-2.5 text-left text-xs ${
                      active ? 'glass-row-active' : ''
                    }`}
                  >
                    <span className="line-clamp-2 leading-relaxed">{cue.text}</span>
                    <span className="font-timecode shrink-0 text-[11px] text-[#fdba74]">
                      {formatSmpteTimecode(cue.startSec)}
                    </span>
                  </button>
                );
              })
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

interface FilmInfoPanelProps {
  open: boolean;
  film: CinemaFilm;
  /** Live engine capability report from this browser. */
  engine: {
    rows: Array<{ label: string; direct: string; mse: string }>;
    mseAvailable: boolean;
    webCodecsAvailable: boolean;
  };
  /** Decoded dimensions of the active local file, when known. */
  videoInfo: { width: number; height: number } | null;
  /** Rust core status: 'rust' when the WASM core drives policy. */
  coreStatus?: string;
  onClose: () => void;
}

const supportGlyph = (value: string) =>
  value === 'yes' ? '✓' : value === 'maybe' ? '~' : value === 'no' ? '✗' : '—';

/** شناسنامه film identity card + honest playback-engine capabilities. */
export const FilmInfoPanel: React.FC<FilmInfoPanelProps> = ({
  open,
  film,
  engine,
  videoInfo,
  coreStatus,
  onClose,
}) => {
  if (!open) {
    return null;
  }
  return (
    <div className="glass-sheet-viewport" data-dock="right">
      <button
        type="button"
        aria-label="Close film information"
        onClick={onClose}
        className="glass-scrim absolute inset-0 cursor-default"
      />
      <div className="glass-frosted glass-enter relative z-10 flex max-h-[60dvh] w-full flex-col overflow-hidden rounded-t-[28px] md:max-h-none md:w-[380px] md:rounded-[22px] landscape:max-h-[92dvh] landscape:m-3 landscape:w-[380px] landscape:rounded-[22px]">
        <div className="flex items-center justify-between border-b border-white/12 px-5 pb-3 pt-4">
          <p className="text-xs font-medium text-[#fdba74]">
            شناسنامه · Film Identity Card
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close film information"
            className="glass-icon-btn glass-focus h-9 w-9"
          >
            <span className="text-base leading-none" aria-hidden="true">
              ✕
            </span>
          </button>
        </div>

        <div className="drawer-scroll flex-1 space-y-4 overflow-y-auto px-5 py-5">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#f2f0fa]">
              {film.identity.title}
            </h2>
            <p className="mt-0.5 text-xs text-[#8a86a3]">
              {film.identity.nativeTitle} · {film.identity.origin}
            </p>
          </div>

          <div className="space-y-2 border-y border-white/12 py-3.5 text-xs">
            {[
              ['Director', film.identity.director],
              ['Cinematography', film.identity.cinematographer],
              ['Format', film.identity.aspectRatio],
              ['Color Mastering', film.identity.colorProfile],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <span className="text-[#8a86a3]">{label}</span>
                <span className="font-medium text-[#f2f0fa]">{value}</span>
              </div>
            ))}
          </div>

          <div className="space-y-2 text-xs leading-relaxed text-[#aaa6c4]">
            <p>{film.identity.synopsis}</p>
            <p className="text-[#8a86a3]">{film.identity.productionNote}</p>
          </div>

          <div className="space-y-2 border-t border-white/12 pt-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
              Playback Engine · this browser
            </p>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between gap-4">
                <span className="text-[#8a86a3]">Source resolution</span>
                <span className="font-timecode text-[#f2f0fa]">
                  {film.id === 'active-session'
                    ? videoInfo
                      ? `${videoInfo.width} × ${videoInfo.height}`
                      : '—'
                    : film.identity.resolutionBadge}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#8a86a3]">Engine</span>
                <span className="font-timecode text-[#f2f0fa]">
                  {film.id === 'active-session'
                    ? `HTML5 media${engine.mseAvailable ? ' · MSE' : ''}${engine.webCodecsAvailable ? ' · WebCodecs' : ''}`
                    : 'Procedural demo renderer'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#8a86a3]">Shared core</span>
                <span className="font-timecode text-[#f2f0fa]">
                  {coreStatus === 'rust'
                    ? 'Rust · WASM active'
                    : coreStatus === 'loading'
                      ? 'Loading…'
                      : 'TypeScript fallback'}
                </span>
              </div>
            </div>
            <div className="mt-1 space-y-1">
              {engine.rows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[11px]"
                >
                  <span className="truncate text-[#aaa6c4]">{row.label}</span>
                  <span className="font-timecode shrink-0 text-[#8a86a3]">
                    {supportGlyph(row.direct)}
                    <span className="mx-1 text-zinc-600">/</span>
                    MSE {supportGlyph(row.mse)}
                  </span>
                </div>
              ))}
              <p className="px-1 pt-1 text-[11px] leading-snug text-zinc-500">
                ✓ plays directly · ~ maybe · ✗ not decodable · MSE column shows
                what streaming-fed playback could use. MKV/AC-3/DTS-class files
                need the native engine (see the architecture blueprint).
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface PlaylistPanelProps {
  open: boolean;
  items: QueueItem[];
  currentIndex: number;
  onPlay: (key: string) => void;
  onRemove: (key: string) => void;
  onClose: () => void;
}

/** Playback queue management: tap to play, remove local entries. */
export const PlaylistPanel: React.FC<PlaylistPanelProps> = ({
  open,
  items,
  currentIndex,
  onPlay,
  onRemove,
  onClose,
}) => {
  if (!open) {
    return null;
  }
  return (
    <div className="glass-sheet-viewport" data-dock="right">
      <button
        type="button"
        aria-label="Close playlist"
        onClick={onClose}
        className="glass-scrim absolute inset-0 cursor-default"
      />
      <div className="glass-frosted glass-enter relative z-10 flex max-h-[60dvh] w-full flex-col overflow-hidden rounded-t-[28px] md:max-h-none md:w-[380px] md:rounded-[22px] landscape:max-h-[92dvh] landscape:m-3 landscape:w-[380px] landscape:rounded-[22px]">
        <div className="flex items-center justify-between border-b border-white/12 px-5 pb-3 pt-4">
          <div>
            <h2 className="text-sm font-semibold text-[#f2f0fa]">Playlist</h2>
            <p className="mt-0.5 text-[11px] text-[#8a86a3]">
              Playback continues down this queue
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close playlist"
            className="glass-icon-btn glass-focus h-9 w-9"
          >
            <span className="text-base leading-none" aria-hidden="true">
              ✕
            </span>
          </button>
        </div>

        <div className="drawer-scroll flex-1 space-y-2 overflow-y-auto px-4 py-4">
          {items.map((item, idx) => {
            const isCurrent = idx === currentIndex;
            return (
              <div
                key={item.key}
                className={`glass-row flex items-center gap-2 px-3.5 py-2.5 ${
                  isCurrent ? 'glass-row-active' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPlay(item.key)}
                  className="min-w-0 flex-1 text-left text-xs"
                >
                  <p className="truncate font-medium text-[#c6c2dd]">{item.name}</p>
                  <p className="mt-0.5 text-[11px] text-[#8a86a3]">
                    {isCurrent ? 'Now playing' : item.kind === 'demo' ? 'Demo reel' : 'Local file'}
                  </p>
                </button>
                {item.kind === 'local' && !isCurrent ? (
                  <button
                    type="button"
                    onClick={() => onRemove(item.key)}
                    aria-label={`Remove ${item.name} from playlist`}
                    className="glass-icon-btn glass-focus h-8 w-8 shrink-0 text-sm"
                  >
                    ✕
                  </button>
                ) : null}
              </div>
            );
          })}
          {items.every((item) => item.kind === 'demo') ? (
            <p className="px-1 pt-1 text-[11px] leading-snug text-zinc-500">
              Load a video from the ⋯ menu to add it to this queue.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
};
