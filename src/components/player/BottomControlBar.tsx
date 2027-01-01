import React from 'react';
import { Captions, Maximize, Minimize, Settings, Volume2, VolumeX } from 'lucide-react';
import { formatSmpteTimecode } from '../../utils/framingMath';

interface BottomControlBarProps {
  currentTimeSec: number;
  durationSec: number;
  volume: number;
  isMuted: boolean;
  playbackSpeed: number;
  subtitlesOn: boolean;
  isFullscreen: boolean;
  onSeek: (targetSec: number) => void;
  onVolumeMenu: () => void;
  onSubtitlesMenu: () => void;
  onSpeedMenu: () => void;
  onSettings: () => void;
  onToggleFullscreen: () => void;
}

/**
 * The standard player control bar: elapsed time, scrubber, remaining time on
 * the first row; volume, CC, speed, settings and fullscreen on the second.
 */
export const BottomControlBar: React.FC<BottomControlBarProps> = ({
  currentTimeSec,
  durationSec,
  volume,
  isMuted,
  playbackSpeed,
  subtitlesOn,
  isFullscreen,
  onSeek,
  onVolumeMenu,
  onSubtitlesMenu,
  onSpeedMenu,
  onSettings,
  onToggleFullscreen,
}) => {
  const progressPercent =
    durationSec > 0 ? Math.min(100, (currentTimeSec / durationSec) * 100) : 0;
  const remaining = Math.max(0, durationSec - currentTimeSec);

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-20 flex justify-center px-3"
      style={{ bottom: 'max(10px, env(safe-area-inset-bottom))' }}
      data-testid="bottom-control-bar"
    >
      <div className="glass-smoked glass-enter w-full max-w-3xl rounded-[20px] px-4 pb-2.5 pt-3">
        {/* Row 1 — elapsed · scrubber · remaining */}
        <div className="flex items-center gap-3">
          <span
            className="font-timecode shrink-0 text-[11px] tabular-nums text-zinc-300"
            data-testid="timecode-display"
          >
            {formatSmpteTimecode(currentTimeSec)}
          </span>
          <input
            type="range"
            min={0}
            max={durationSec || 1}
            step={0.1}
            value={currentTimeSec}
            aria-label="Seek"
            onChange={(e) => onSeek(Number(e.target.value))}
            className="cinema-slider min-w-0 flex-1"
            style={{
              background: `linear-gradient(to right, #D4AF6A 0%, #E8CD8C ${progressPercent}%, rgba(255,255,255,0.22) ${progressPercent}%, rgba(255,255,255,0.22) 100%)`,
            }}
          />
          <span className="font-timecode shrink-0 text-[11px] tabular-nums text-zinc-400">
            −{formatSmpteTimecode(remaining)}
          </span>
        </div>

        {/* Row 2 — volume · CC ······ speed · settings · fullscreen */}
        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onVolumeMenu}
              aria-label="Volume"
              className="glass-icon-btn glass-focus h-9 w-9 rounded-full"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onSubtitlesMenu}
              aria-label="Subtitles"
              aria-pressed={subtitlesOn}
              className={`glass-icon-btn glass-focus h-9 w-9 rounded-full ${
                subtitlesOn ? 'text-[#E2C17D]!' : ''
              }`}
            >
              <Captions className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onSpeedMenu}
              aria-label={`Playback speed ${playbackSpeed}x`}
              className={`glass-icon-btn glass-focus font-timecode h-9 min-w-[44px] rounded-full px-2 text-[11px] font-semibold ${
                playbackSpeed !== 1 ? 'text-[#E2C17D]!' : ''
              }`}
            >
              {playbackSpeed}×
            </button>
            <button
              type="button"
              onClick={onSettings}
              aria-label="Settings"
              className="glass-icon-btn glass-focus h-9 w-9 rounded-full"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="glass-icon-btn glass-focus h-9 w-9 rounded-full"
            >
              {isFullscreen ? (
                <Minimize className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
