import React from 'react';
import { formatSmpteTimecode } from '../utils/framingMath';

interface MinimalTimelineBarProps {
  currentTimeSec: number;
  durationSec: number;
  visible: boolean;
  drawerOpen: boolean;
  onSeek: (targetSec: number) => void;
  onScrubStart: () => void;
  onScrubEnd: () => void;
  onEdgeHover: (hovering: boolean) => void;
}

/**
 * Ultra-thin edge playhead & scrub bar that stays completely auto-hidden
 * during idle playback and reveals smoothly on tap, scrub, or bottom-edge hover.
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
}) => {
  const progressPercent =
    durationSec > 0 ? Math.min(100, (currentTimeSec / durationSec) * 100) : 0;

  return (
    <div
      onMouseEnter={() => onEdgeHover(true)}
      onMouseLeave={() => onEdgeHover(false)}
      className={`fixed inset-x-0 bottom-0 z-20 flex flex-col justify-end px-5 pb-3 pt-6 transition-opacity duration-300 md:px-7 ${
        drawerOpen ? 'md:pr-[428px]' : 'pr-24 md:pr-28'
      } ${visible ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      data-testid="minimal-timeline"
      data-visible={visible ? 'true' : 'false'}
    >
      <div className="mb-1 flex items-center justify-between text-[11px] text-zinc-300">
        <span className="font-timecode tabular-nums" data-testid="timecode-display">
          {formatSmpteTimecode(currentTimeSec)}
          <span className="mx-1 text-zinc-500">/</span>
          {formatSmpteTimecode(durationSec)}
        </span>
      </div>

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
        className="cinema-slider w-full"
        style={{
          background: `linear-gradient(to right, #D4AF6A 0%, #D4AF6A ${progressPercent}%, rgba(255,255,255,0.22) ${progressPercent}%, rgba(255,255,255,0.22) 100%)`,
        }}
      />
    </div>
  );
};
