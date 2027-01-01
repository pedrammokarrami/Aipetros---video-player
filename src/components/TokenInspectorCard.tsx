import React from 'react';
import { Clock, Play, X } from 'lucide-react';
import type { AmbientColor, SelectedTokenState } from '../types/player';
import { formatSmpteTimecode } from '../utils/framingMath';

interface TokenInspectorCardProps {
  selected: SelectedTokenState | null;
  ambientColor: AmbientColor;
  useBlur: boolean;
  onJumpToCue: (startSec: number) => void;
  onResume: () => void;
  onClose: () => void;
}

export const TokenInspectorCard: React.FC<TokenInspectorCardProps> = ({
  selected,
  ambientColor,
  useBlur,
  onJumpToCue,
  onResume,
  onClose,
}) => {
  if (!selected) {
    return null;
  }

  const { token, cue } = selected;
  const annotation = token.annotation;

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center p-4 pb-28 md:items-center md:justify-end md:p-6 md:pb-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Word insight for ${token.word}`}
      data-testid="token-inspector"
    >
      {/* Click-outside dismiss scrim */}
      <button
        type="button"
        aria-label="Close word insight"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/25 transition-opacity"
      />

      <div
        className={`relative z-10 w-full max-w-sm rounded-2xl p-5 transition-all duration-200 ${
          useBlur ? 'spatial-glass' : 'spatial-glass-lowspec'
        }`}
        style={{
          backgroundImage: `linear-gradient(155deg, rgba(${ambientColor.r}, ${ambientColor.g}, ${ambientColor.b}, 0.14) 0%, rgba(12, 13, 17, 0) 60%)`,
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-editorial text-2xl font-semibold tracking-tight text-[#F5F4F0]">
                {annotation?.term ?? token.word}
              </h2>
              {annotation?.pronunciation ? (
                <span className="font-timecode text-xs text-zinc-400">
                  {annotation.pronunciation}
                </span>
              ) : null}
            </div>
            {annotation?.translation &&
            annotation.translation !== annotation.term ? (
              <p className="mt-0.5 text-sm font-medium text-[#E2C17D]">
                {annotation.translation}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Dismiss word insight"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/10 hover:text-[#F5F4F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="my-3.5 h-px bg-white/10" />

        <div className="space-y-3 text-sm leading-relaxed">
          <div>
            <p className="text-xs font-medium text-zinc-400">Meaning</p>
            <p className="mt-1 text-zinc-200">
              {annotation?.meaning ??
                `Dialogue token from cue #${cue.index}.`}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-zinc-400">Scene & Context</p>
            <p className="mt-1 text-zinc-300">
              {annotation?.sceneContext ?? cue.text}
            </p>
          </div>

          {annotation?.castNote ? (
            <p className="text-xs text-zinc-400">
              {annotation.castNote} · Cue {formatSmpteTimecode(cue.startSec)}
            </p>
          ) : (
            <p className="font-timecode text-xs text-zinc-400">
              Cue {formatSmpteTimecode(cue.startSec)} –{' '}
              {formatSmpteTimecode(cue.endSec)}
            </p>
          )}
        </div>

        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onJumpToCue(cue.startSec)}
            className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/5 px-3.5 text-xs font-medium text-[#F5F4F0] transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
          >
            <Clock className="h-3.5 w-3.5 text-[#D4AF6A]" aria-hidden="true" />
            <span className="whitespace-nowrap">
              Jump to {formatSmpteTimecode(cue.startSec)}
            </span>
          </button>

          <button
            type="button"
            onClick={onResume}
            className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#D4AF6A] px-3.5 text-xs font-semibold text-[#060608] transition-colors hover:bg-[#E2C17D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F4F0]"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span className="whitespace-nowrap">Resume</span>
          </button>
        </div>
      </div>
    </div>
  );
};
