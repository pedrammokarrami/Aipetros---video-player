import React, { useRef, useState } from 'react';
import { Captions, Maximize, Minimize, Settings, Volume2, VolumeX } from 'lucide-react';
import { formatSmpteTimecode } from '../../utils/framingMath';

interface BottomControlBarProps {
  currentTimeSec: number;
  durationSec: number;
  /** Buffered range end of the active media, when known. */
  bufferedEndSec: number;
  volume: number;
  isMuted: boolean;
  playbackSpeed: number;
  subtitlesOn: boolean;
  isFullscreen: boolean;
  onSeek: (targetSec: number) => void;
  /** The user is dragging the timeline — the app keeps controls awake. */
  onScrubActiveChange?: (active: boolean) => void;
  onVolumeMenu: () => void;
  onSubtitlesMenu: () => void;
  onSpeedMenu: () => void;
  onSettings: () => void;
  onToggleFullscreen: () => void;
}

/**
 * The standard player control bar: elapsed time, scrubber (with buffered
 * range and a drag-preview destination time), remaining time; volume, CC,
 * speed, settings and fullscreen. Every target is at least 44px.
 */
export const BottomControlBar: React.FC<BottomControlBarProps> = ({
  currentTimeSec,
  durationSec,
  bufferedEndSec,
  volume,
  isMuted,
  playbackSpeed,
  subtitlesOn,
  isFullscreen,
  onSeek,
  onScrubActiveChange,
  onVolumeMenu,
  onSubtitlesMenu,
  onSpeedMenu,
  onSettings,
  onToggleFullscreen,
}) => {
  // While dragging we preview locally and commit one final seek on release,
  // so the video never stutters through intermediate positions.
  const [scrubPreview, setScrubPreview] = useState<number | null>(null);
  const committedOnReleaseRef = useRef(false);

  const displayTime = scrubPreview ?? currentTimeSec;
  const playedPercent =
    durationSec > 0 ? Math.min(100, (displayTime / durationSec) * 100) : 0;
  const bufferedPercent =
    durationSec > 0
      ? Math.min(100, (Math.max(bufferedEndSec, displayTime) / durationSec) * 100)
      : 0;
  const remaining = Math.max(0, durationSec - displayTime);

  const commitSeek = () => {
    if (committedOnReleaseRef.current && scrubPreview !== null) {
      onSeek(scrubPreview);
    }
    committedOnReleaseRef.current = false;
    onScrubActiveChange?.(false);
    setScrubPreview(null);
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-20 flex justify-center pl-3 pr-[76px] md:px-3"
      style={{ bottom: 'max(10px, env(safe-area-inset-bottom))' }}
      data-testid="bottom-control-bar"
    >
      <div className="glass-smoked glass-enter w-full max-w-3xl rounded-[20px] px-4 pb-2.5 pt-3">
        {/* Row 1 — elapsed · scrubber (buffered + drag preview) · remaining */}
        <div className="relative flex items-center gap-3">
          <span
            className="font-timecode shrink-0 text-[11px] tabular-nums text-[#aaa6c4]"
            data-testid="timecode-display"
          >
            {formatSmpteTimecode(currentTimeSec)}
          </span>
          <div className="relative min-w-0 flex-1">
            {scrubPreview !== null ? (
              <span
                className="font-timecode pointer-events-none absolute bottom-[26px] z-10 -translate-x-1/2 rounded-lg border border-white/15 bg-[#17142a]/90 px-2 py-1 text-[11px] text-[#fdba74]"
                style={{
                  left: `${Math.min(94, Math.max(6, (scrubPreview / (durationSec || 1)) * 100))}%`,
                }}
              >
                {formatSmpteTimecode(scrubPreview)}
              </span>
            ) : null}
            <input
              type="range"
              min={0}
              max={durationSec || 1}
              step={0.1}
              value={displayTime}
              aria-label="Seek"
              onChange={(e) => {
                // Preview only — the final seek happens on release.
                if (!committedOnReleaseRef.current) {
                  onScrubActiveChange?.(true);
                }
                committedOnReleaseRef.current = true;
                setScrubPreview(Number(e.target.value));
              }}
              onPointerUp={commitSeek}
              onPointerCancel={commitSeek}
              onBlur={() => {
                committedOnReleaseRef.current = false;
                onScrubActiveChange?.(false);
                setScrubPreview(null);
              }}
              className="cinema-slider min-h-[44px] w-full"
              style={{
                background: `linear-gradient(to right, #a78bfa 0%, #fb923c ${playedPercent}%, rgba(255,255,255,0.3) ${playedPercent}%, rgba(255,255,255,0.3) ${bufferedPercent}%, rgba(255,255,255,0.12) ${bufferedPercent}%, rgba(255,255,255,0.12) 100%)`,
              }}
            />
          </div>
          <span className="font-timecode shrink-0 text-[11px] tabular-nums text-[#8a86a3]">
            −{formatSmpteTimecode(remaining)}
          </span>
        </div>

        {/* Row 2 — volume · CC ······ speed · settings · fullscreen (44px targets) */}
        <div className="mt-1 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onVolumeMenu}
              aria-label="Volume"
              className="glass-icon-btn glass-focus h-11 w-11 rounded-full"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Volume2 className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onSubtitlesMenu}
              aria-label="Subtitles"
              aria-pressed={subtitlesOn}
              className={`glass-icon-btn glass-focus h-11 w-11 rounded-full ${
                subtitlesOn ? 'text-[#fdba74]!' : ''
              }`}
            >
              <Captions className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onSpeedMenu}
              aria-label={`Playback speed ${playbackSpeed}x`}
              className={`glass-icon-btn glass-focus font-timecode h-11 min-w-[52px] rounded-full px-2 text-xs font-semibold ${
                playbackSpeed !== 1 ? 'text-[#fdba74]!' : ''
              }`}
            >
              {playbackSpeed}×
            </button>
            <button
              type="button"
              onClick={onSettings}
              aria-label="Settings"
              className="glass-icon-btn glass-focus h-11 w-11 rounded-full"
            >
              <Settings className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="glass-icon-btn glass-focus h-11 w-11 rounded-full"
            >
              {isFullscreen ? (
                <Minimize className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Maximize className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
