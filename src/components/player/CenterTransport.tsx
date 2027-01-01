import React from 'react';
import { Pause, Play, RotateCcw, RotateCw } from 'lucide-react';

interface CenterTransportProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  onStepSeek: (deltaSec: number) => void;
}

/** Standard centered transport: −10s · play/pause · +10s, floating on the film. */
export const CenterTransport: React.FC<CenterTransportProps> = ({
  isPlaying,
  onTogglePlay,
  onStepSeek,
}) => (
  <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center gap-9">
    <button
      type="button"
      onClick={() => onStepSeek(-10)}
      aria-label="Back 10 seconds"
      className="glass-crystal glass-focus pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full text-[#F5F4F0] transition-transform duration-200 active:scale-90"
    >
      <RotateCcw className="h-5 w-5" aria-hidden="true" />
    </button>

    <button
      type="button"
      onClick={onTogglePlay}
      aria-label={isPlaying ? 'Pause' : 'Play'}
      className="glass-liquid glass-focus pointer-events-auto flex h-[68px] w-[68px] items-center justify-center rounded-full text-[#F5F4F0] transition-transform duration-200 active:scale-90"
    >
      {isPlaying ? (
        <Pause className="h-7 w-7 fill-current" aria-hidden="true" />
      ) : (
        <Play className="h-7 w-7 translate-x-[1px] fill-current" aria-hidden="true" />
      )}
    </button>

    <button
      type="button"
      onClick={() => onStepSeek(10)}
      aria-label="Forward 10 seconds"
      className="glass-crystal glass-focus pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full text-[#F5F4F0] transition-transform duration-200 active:scale-90"
    >
      <RotateCw className="h-5 w-5" aria-hidden="true" />
    </button>
  </div>
);
