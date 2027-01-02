import React, { useEffect, useState } from 'react';
import { Clock, Play, Sparkles, X } from 'lucide-react';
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
  /** AI explanation via petros-ai-api, for words without curated notes. */
  onAskAi?: (
    word: string,
    context: string,
  ) => Promise<{ translation: string; meaning: string }>;
}

type AiWordState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; translation: string; meaning: string }
  | { status: 'error' };

/** Floating glass word-insight popover. */
export const TokenInspectorCard: React.FC<TokenInspectorCardProps> = ({
  selected,
  ambientColor,
  useBlur,
  onJumpToCue,
  onResume,
  onClose,
  onAskAi,
}) => {
  const [aiState, setAiState] = useState<AiWordState>({ status: 'idle' });

  const token = selected?.token;
  useEffect(() => {
    setAiState({ status: 'idle' });
  }, [token?.id]);

  if (!selected) {
    return null;
  }

  const { token: activeToken, cue } = selected;
  const annotation = activeToken.annotation;

  const askAi = () => {
    if (!onAskAi) {
      return;
    }
    setAiState({ status: 'loading' });
    onAskAi(activeToken.word, cue.text)
      .then((result) =>
        setAiState({
          status: 'done',
          translation: result.translation,
          meaning: result.meaning,
        }),
      )
      .catch(() => setAiState({ status: 'error' }));
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center p-4 pb-28 md:items-center md:justify-end md:p-6 md:pb-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Word insight for ${activeToken.word}`}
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
              <h2 className="font-editorial text-2xl font-semibold tracking-tight text-[#26282e]">
                {annotation?.term ?? activeToken.word}
              </h2>
              {annotation?.pronunciation ? (
                <span className="font-timecode text-xs text-[#7a7f89]">
                  {annotation.pronunciation}
                </span>
              ) : null}
            </div>
            {annotation?.translation &&
            annotation.translation !== annotation.term ? (
              <p className="mt-0.5 text-sm font-medium text-[#8a6d1f]">
                {annotation.translation}
              </p>
            ) : null}
            {!annotation && aiState.status === 'done' && aiState.translation ? (
              <p className="mt-0.5 text-sm font-medium text-[#8a6d1f]">
                {aiState.translation}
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
            <p className="text-xs font-medium text-[#7a7f89]">Meaning</p>
            <p dir="auto" className="mt-1 text-[#3d4047]">
              {annotation?.meaning ??
                (aiState.status === 'done' && aiState.meaning
                  ? aiState.meaning
                  : `Dialogue token from cue #${cue.index}.`)}
            </p>
            {!annotation && onAskAi ? (
              <div className="mt-2">
                {aiState.status === 'loading' ? (
                  <p className="text-[11px] text-[#7a7f89]">Asking AI…</p>
                ) : aiState.status === 'error' ? (
                  <p className="text-[11px] text-rose-300">
                    AI unavailable — check AI settings in Subtitle Settings.
                  </p>
                ) : aiState.status !== 'done' ? (
                  <button
                    type="button"
                    onClick={askAi}
                    className="glass-pill glass-focus px-3 text-[11px] font-medium"
                  >
                    <Sparkles className="mr-1 inline h-3 w-3 text-[#8a6d1f]" aria-hidden="true" />
                    Ask AI
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          <div>
            <p className="text-xs font-medium text-[#7a7f89]">Scene & Context</p>
            <p className="mt-1 text-[#4a4e57]">
              {annotation?.sceneContext ?? cue.text}
            </p>
          </div>

          {annotation?.castNote ? (
            <p className="text-xs text-[#7a7f89]">
              {annotation.castNote} · Cue {formatSmpteTimecode(cue.startSec)}
            </p>
          ) : (
            <p className="font-timecode text-xs text-[#7a7f89]">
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
            <Clock className="h-3.5 w-3.5 text-[#8a6d1f]" aria-hidden="true" />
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
