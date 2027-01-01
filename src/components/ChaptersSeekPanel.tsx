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

  const progressPercent =
    durationSec > 0 ? Math.min(100, (currentTimeSec / durationSec) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center md:items-stretch md:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Chapters and timeline seek"
      data-testid="chapters-seek-panel"
    >
      <button
        type="button"
        aria-label="Close chapters and seek"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/25 transition-opacity"
      />

      <aside
        className={`relative z-10 flex max-h-[78dvh] w-full flex-col overflow-hidden rounded-t-3xl md:m-4 md:max-h-none md:w-[372px] md:rounded-2xl ${
          useBlur ? 'spatial-glass' : 'spatial-glass-lowspec'
        }`}
        style={{
          backgroundImage: `linear-gradient(160deg, rgba(${ambientColor.r}, ${ambientColor.g}, ${ambientColor.b}, 0.14) 0%, rgba(12, 13, 17, 0) 58%)`,
        }}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-[#F5F4F0]">
              Chapters & Seek
            </h2>
            <p className="mt-0.5 truncate text-xs text-zinc-400">{filmTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Dismiss chapters and seek"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/10 hover:text-[#F5F4F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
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
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D4AF6A] text-[#060608] transition-colors hover:bg-[#E2C17D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F4F0]"
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onStepSeek(-10)}
                  aria-label="Rewind 10 seconds"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-zinc-200 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onStepSeek(10)}
                  aria-label="Forward 10 seconds"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-zinc-200 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
                >
                  <RotateCw className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <span className="font-timecode text-xs text-zinc-300">
                {formatSmpteTimecode(currentTimeSec)} / {formatSmpteTimecode(durationSec)}
              </span>
            </div>

            <input
              type="range"
              min={0}
              max={durationSec || 1}
              step={0.1}
              value={currentTimeSec}
              aria-label="Scrub film position"
              onChange={(e) => onSeek(Number(e.target.value))}
              className="cinema-slider w-full"
              style={{
                background: `linear-gradient(to right, #D4AF6A 0%, #D4AF6A ${progressPercent}%, rgba(255,255,255,0.20) ${progressPercent}%, rgba(255,255,255,0.20) 100%)`,
              }}
            />

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-300 transition-colors hover:bg-white/10 hover:text-[#F5F4F0]"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                aria-label="Audio level"
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="cinema-slider flex-1"
                style={{
                  background: `linear-gradient(to right, #F5F4F0 0%, #F5F4F0 ${(isMuted ? 0 : volume) * 100}%, rgba(255,255,255,0.2) ${(isMuted ? 0 : volume) * 100}%, rgba(255,255,255,0.2) 100%)`,
                }}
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
                  className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-left text-xs transition-colors hover:bg-white/[0.08]"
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
                  className={`flex min-h-[44px] w-full items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                    active
                      ? 'border-[#D4AF6A]/60 bg-[#D4AF6A]/15 text-[#F5F4F0]'
                      : 'border-white/8 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]'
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
      </aside>
    </div>
  );
};
