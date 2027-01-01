import React from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AmbientColor,
  IdentityQuestion,
  SubtitleCue,
} from '../types/player';
import { formatSmpteTimecode } from '../utils/framingMath';
import {
  GlassIconButton,
  GlassScrim,
  GlassSlider,
  GlassSurface,
} from './glass/Glass';

interface ChaptersSeekPanelProps {
  isOpen: boolean;
  filmTitle: string;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  volume: number;
  isMuted: boolean;
  cues: SubtitleCue[];
  quizQuestions: IdentityQuestion[];
  ambientColor: AmbientColor;
  useBlur: boolean;
  onTogglePlay: () => void;
  onStepSeek: (deltaSec: number) => void;
  onSeek: (targetSec: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onTriggerQuiz: (question: IdentityQuestion) => void;
  onClose: () => void;
}

/** Floating glass chapters, transport and precision-seek panel. */
export const ChaptersSeekPanel: React.FC<ChaptersSeekPanelProps> = ({
  isOpen,
  filmTitle,
  isPlaying,
  currentTimeSec,
  durationSec,
  volume,
  isMuted,
  cues,
  quizQuestions,
  ambientColor,
  useBlur,
  onTogglePlay,
  onStepSeek,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onTriggerQuiz,
  onClose,
}) => {
  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center md:items-stretch md:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Chapters and timeline seek"
      data-testid="chapters-seek-panel"
    >
      <GlassScrim label="Close chapters and seek" onClick={onClose} />

      <GlassSurface
        material="frosted"
        lowSpec={!useBlur}
        ambient={ambientColor}
        className="drawer-scroll relative z-10 flex max-h-[78dvh] w-full flex-col overflow-hidden rounded-t-[28px] md:m-4 md:max-h-none md:w-[372px] md:rounded-[22px]"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-[#F5F4F0]">
              Chapters & Seek
            </h2>
            <p className="mt-0.5 truncate text-xs text-zinc-400">{filmTitle}</p>
          </div>
          <GlassIconButton label="Dismiss chapters and seek" onClick={onClose}>
            <X className="h-4 w-4" aria-hidden="true" />
          </GlassIconButton>
        </div>

        <div className="drawer-scroll flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Transport & Precision Scrub */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onTogglePlay}
                  aria-label={isPlaying ? 'Pause playback' : 'Play film'}
                  className="flex h-11 w-11 items-center justify-center rounded-xl glass-btn-primary glass-focus"
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  )}
                </button>
                <GlassIconButton
                  label="Rewind 10 seconds"
                  onClick={() => onStepSeek(-10)}
                  size="lg"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </GlassIconButton>
                <GlassIconButton
                  label="Forward 10 seconds"
                  onClick={() => onStepSeek(10)}
                  size="lg"
                >
                  <RotateCw className="h-4 w-4" aria-hidden="true" />
                </GlassIconButton>
              </div>

              <span className="font-timecode text-xs text-zinc-300">
                {formatSmpteTimecode(currentTimeSec)} / {formatSmpteTimecode(durationSec)}
              </span>
            </div>

            <GlassSlider
              label="Scrub film position"
              min={0}
              max={durationSec || 1}
              step={0.1}
              value={currentTimeSec}
              onChange={onSeek}
            />

            <div className="flex items-center gap-3 pt-1">
              <GlassIconButton
                label={isMuted ? 'Unmute audio' : 'Mute audio'}
                onClick={onToggleMute}
                size="sm"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </GlassIconButton>
              <GlassSlider
                label="Audio level"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={onVolumeChange}
                className="flex-1"
              />
            </div>
          </section>

          <div className="h-px bg-white/10" />

          {/* Identity Checkpoints */}
          {quizQuestions.length > 0 ? (
            <section className="space-y-2">
              <h3 className="text-xs font-semibold text-zinc-300">
                شناسنامه Checkpoints
              </h3>
              {quizQuestions.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onTriggerQuiz(q)}
                  className="glass-row glass-focus flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-xs"
                >
                  <span className="font-medium text-zinc-200">{q.category}</span>
                  <span className="font-timecode text-[#E2C17D]">
                    {formatSmpteTimecode(q.triggerSec)}
                  </span>
                </button>
              ))}
            </section>
          ) : null}

          <div className="h-px bg-white/10" />

          {/* Scene / Cue Chapters */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-zinc-300">
              Dialogue Chapters
            </h3>
            {cues.map((cue) => {
              const active =
                currentTimeSec >= cue.startSec && currentTimeSec <= cue.endSec;
              return (
                <button
                  key={cue.id}
                  type="button"
                  onClick={() => onSeek(cue.startSec)}
                  className={`glass-row glass-focus flex w-full items-start justify-between gap-3 px-3.5 py-2.5 text-left text-xs ${
                    active ? 'glass-row-active' : ''
                  }`}
                >
                  <span className="line-clamp-2 leading-relaxed">{cue.text}</span>
                  <span className="font-timecode shrink-0 text-[11px] text-[#E2C17D]">
                    {formatSmpteTimecode(cue.startSec)}
                  </span>
                </button>
              );
            })}
          </section>
        </div>
      </GlassSurface>
    </div>
  );
};
