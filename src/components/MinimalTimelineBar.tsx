import React from 'react';
import { Maximize, Minimize } from 'lucide-react';
import { formatSmpteTimecode } from '../utils/framingMath';
import { glassMaterialClass } from './glass/Glass';

interface MinimalTimelineBarProps {
  currentTimeSec: number;
  durationSec: number;
  visible: boolean;
  drawerOpen: boolean;
  onSeek: (targetSec: number) => void;
  onScrubStart: () => void;
  onScrubEnd: () => void;
  onEdgeHover: (hovering: boolean) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

/**
 * Standard player control bar: a floating smoked-glass capsule holding the
 * timecode, scrubber and the fullscreen toggle (corner-bracket glyph, like
 * YouTube/VLC). Stays completely auto-hidden during idle playback and reveals
 * smoothly on tap, scrub, or bottom-edge hover.
 */
export const MinimalTimelineBar: React.FC<MinimalTimelineBarProps> = ({
  currentTimeSec,
  durationSec,
  visible,
  drawerOpen,
  onSeek,
  onScrubStart,
  onScrubEnd,
  onEdgeHover,
  isFullscreen = false,
  onToggleFullscreen,
}) => {
  const progressPercent =
    durationSec > 0 ? Math.min(100, (currentTimeSec / durationSec) * 100) : 0;

  return (
    <div
      onMouseEnter={() => onEdgeHover(true)}
      onMouseLeave={() => onEdgeHover(false)}
      className={`fixed inset-x-0 bottom-0 z-20 flex justify-center pb-4 pl-4 pr-24 transition-all duration-300 md:pl-7 ${
        drawerOpen ? 'md:pr-[420px]' : 'md:pr-28'
      } ${visible ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0 pointer-events-none'}`}
      data-testid="minimal-timeline"
      data-visible={visible ? 'true' : 'false'}
    >
      <div
        className={`${glassMaterialClass(
          'smoked',
        )} glass-enter flex w-full max-w-3xl items-center gap-3 rounded-full px-4 py-2.5`}
      >
        <span
          className="font-timecode shrink-0 text-[11px] tabular-nums text-zinc-300"
          data-testid="timecode-display"
        >
          {formatSmpteTimecode(currentTimeSec)}
          <span className="mx-1 text-zinc-500">/</span>
          {formatSmpteTimecode(durationSec)}
        </span>

        <input
          type="range"
          min={0}
          max={durationSec || 1}
          step={0.1}
          value={currentTimeSec}
          aria-label="Seek timeline"
          onPointerDown={onScrubStart}
          onPointerUp={onScrubEnd}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="cinema-slider min-w-0 flex-1"
          style={{
            background: `linear-gradient(to right, #D4AF6A 0%, #E8CD8C ${progressPercent}%, rgba(255,255,255,0.22) ${progressPercent}%, rgba(255,255,255,0.22) 100%)`,
          }}
        />

        {onToggleFullscreen ? (
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="glass-icon-btn glass-focus h-9 w-9 shrink-0 rounded-full"
          >
            {isFullscreen ? (
              <Minimize className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>
    </div>
  );
};
