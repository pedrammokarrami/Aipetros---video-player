import React from 'react';
import { Clock, Play, X } from 'lucide-react';
import type { AmbientColor, SelectedTokenState } from '../types/player';
import { formatSmpteTimecode } from '../utils/framingMath';
import {
  GlassButton,
  GlassIconButton,
  GlassScrim,
  GlassSurface,
} from './glass/Glass';

interface TokenInspectorCardProps {
  selected: SelectedTokenState | null;
  ambientColor: AmbientColor;
  useBlur: boolean;
  onJumpToCue: (startSec: number) => void;
  onResume: () => void;
  onClose: () => void;
}

/** Floating glass word-insight popover. */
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
      <GlassScrim label="Close word insight" onClick={onClose} />

      <GlassSurface
        material="floating"
        lowSpec={!useBlur}
        ambient={ambientColor}
        className="relative z-10 w-full max-w-sm rounded-[22px] p-5"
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

          <GlassIconButton label="Dismiss word insight" onClick={onClose}>
            <X className="h-4 w-4" aria-hidden="true" />
          </GlassIconButton>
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
          <GlassButton
            variant="secondary"
            onClick={() => onJumpToCue(cue.startSec)}
            className="flex-1"
          >
            <Clock className="h-3.5 w-3.5 text-[#D4AF6A]" aria-hidden="true" />
            <span className="whitespace-nowrap">
              Jump to {formatSmpteTimecode(cue.startSec)}
            </span>
          </GlassButton>

          <GlassButton
            variant="primary"
            onClick={onResume}
            className="flex-1"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span className="whitespace-nowrap">Resume</span>
          </GlassButton>
        </div>
      </GlassSurface>
    </div>
  );
};
