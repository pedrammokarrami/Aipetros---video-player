import React from 'react';
import type { SubtitleCue, SubtitleToken } from '../types/player';

interface InteractiveSubtitleBarProps {
  cue: SubtitleCue | null;
  visible: boolean;
  drawerOpen: boolean;
  selectedTokenId: string | null;
  onSelectToken: (token: SubtitleToken, cue: SubtitleCue) => void;
  /** Text scale (1 = default). */
  scale?: number;
  /** Distance from the bottom edge in px. */
  bottomOffsetPx?: number;
  /** Optional dark backing plate opacity (0–0.6). */
  backgroundOpacity?: number;
}

export const InteractiveSubtitleBar: React.FC<InteractiveSubtitleBarProps> = ({
  cue,
  visible,
  drawerOpen,
  selectedTokenId,
  onSelectToken,
  scale = 1,
  bottomOffsetPx = 44,
  backgroundOpacity = 0,
}) => {
  if (!visible || !cue) {
    return null;
  }

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-9 z-20 flex justify-center px-5 transition-all duration-300 md:bottom-11 ${
        drawerOpen ? 'md:pr-[424px]' : 'pr-20 md:px-24'
      }`}
      style={{ bottom: bottomOffsetPx }}
      data-testid="subtitle-bar"
    >
      <div
        className="pointer-events-auto max-w-2xl text-center"
        aria-label="Interactive subtitles"
      >
        <p
          dir="auto"
          className="subtitle-shadow text-[17px] font-medium leading-relaxed tracking-[0.005em] text-[#F5F4F0] md:text-[21px]"
          style={{
            zoom: scale,
            backgroundColor:
              backgroundOpacity > 0
                ? `rgba(0, 0, 0, ${backgroundOpacity})`
                : undefined,
            borderRadius: backgroundOpacity > 0 ? '12px' : undefined,
            padding: backgroundOpacity > 0 ? '0.15em 0.5em' : undefined,
          }}
        >
          {cue.speaker ? (
            <span className="mr-1.5 text-sm font-medium tracking-wide text-[#E2C17D]">
              {cue.speaker} ·
            </span>
          ) : null}
          {cue.tokens.map((token, idx) => {
            const isSelected = selectedTokenId === token.id;
            const hasCuratedNote =
              token.annotation &&
              token.annotation.translation !== token.annotation.term;

            return (
              <React.Fragment key={token.id}>
                <button
                  type="button"
                  onClick={() => onSelectToken(token, cue)}
                  aria-label={`Inspect word ${token.word}`}
                  className={`inline-block rounded px-[2px] py-0.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${
                    isSelected
                      ? 'bg-[#D4AF6A]/25 text-[#F5F4F0]'
                      : 'hover:bg-white/15 active:bg-white/20'
                  } ${
                    hasCuratedNote
                      ? 'underline decoration-[#D4AF6A]/65 decoration-1 underline-offset-4'
                      : ''
                  }`}
                >
                  {token.raw}
                </button>
                {idx < cue.tokens.length - 1 ? ' ' : ''}
              </React.Fragment>
            );
          })}
        </p>
      </div>
    </div>
  );
};
