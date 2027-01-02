import React from 'react';
import { Maximize, Minimize, MoreHorizontal, X } from 'lucide-react';

interface TopBarProps {
  title: string;
  onClose: () => void;
  onMore: () => void;
  /** Provider embeds carry no bottom bar; show fullscreen in the top bar there. */
  showFullscreen?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

/** Floating glass top bar: close ✕ (left), film title (center), more ⋯ (right). */
export const TopBar: React.FC<TopBarProps> = ({
  title,
  onClose,
  onMore,
  showFullscreen,
  isFullscreen,
  onToggleFullscreen,
}) => (
  <div
    className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-3 p-3"
    style={{
      top: 'max(12px, env(safe-area-inset-top))',
      left: 'max(12px, env(safe-area-inset-left))',
      right: 'max(12px, env(safe-area-inset-right))',
    }}
  >
    <button
      type="button"
      onClick={onClose}
      aria-label="Close player"
      className="glass-liquid glass-focus pointer-events-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#26282e] transition active:scale-95"
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </button>

    <h1 className="glass-smoked pointer-events-auto min-w-0 truncate rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide text-[#26282e]">
      {title}
    </h1>

    <div className="pointer-events-auto flex shrink-0 items-center gap-2">
      {showFullscreen && onToggleFullscreen ? (
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          className="glass-smoked glass-focus flex h-10 w-10 items-center justify-center rounded-full text-[#3d4047] transition active:scale-95"
        >
          {isFullscreen ? (
            <Minimize className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Maximize className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      ) : null}
      <button
        type="button"
        onClick={onMore}
        aria-label="More options"
        className="glass-smoked glass-focus flex h-10 w-10 items-center justify-center rounded-full text-[#3d4047] transition active:scale-95"
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  </div>
);
