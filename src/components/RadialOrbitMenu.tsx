import React, { useMemo, useRef, useState } from 'react';
import {
  Aperture,
  BookOpen,
  Captions,
  Clock,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import type { AmbientColor } from '../types/player';
import { computeOrbitalArcPositions } from '../utils/radialMath';

export type RadialActionId =
  | 'identity'
  | 'studio'
  | 'subtitles'
  | 'audio'
  | 'chapters'
  | 'fullscreen'
  | 'more';

interface RadialOrbitMenuProps {
  isOpen: boolean;
  isCleanDimmed: boolean;
  isFullscreen: boolean;
  ambientColor: AmbientColor;
  useBlur: boolean;
  reducedMotion: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelectAction: (action: RadialActionId) => void;
}

export const RadialOrbitMenu: React.FC<RadialOrbitMenuProps> = ({
  isOpen,
  isCleanDimmed,
  isFullscreen,
  ambientColor,
  useBlur,
  reducedMotion,
  onToggle,
  onClose,
  onSelectAction,
}) => {
  const [hoveredId, setHoveredId] = useState<RadialActionId | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const openedByLongPressRef = useRef(false);

  const items: Array<{
    id: RadialActionId;
    label: string;
    icon: React.ReactNode;
  }> = useMemo(
    () => [
      {
        id: 'identity',
        label: 'شناسنامه · Identity Quiz',
        icon: <BookOpen className="h-4 w-4 text-[#fdba74]" aria-hidden="true" />,
      },
      {
        id: 'studio',
        label: 'Studio · Video & Effects',
        icon: <SlidersHorizontal className="h-4 w-4 text-[#26282e]" aria-hidden="true" />,
      },
      {
        id: 'subtitles',
        label: 'Subtitles & AI',
        icon: <Captions className="h-4 w-4 text-[#26282e]" aria-hidden="true" />,
      },
      {
        id: 'audio',
        label: 'Audio',
        icon: <Volume2 className="h-4 w-4 text-[#26282e]" aria-hidden="true" />,
      },
      {
        id: 'chapters',
        label: 'Chapters & Checkpoints',
        icon: <Clock className="h-4 w-4 text-[#26282e]" aria-hidden="true" />,
      },
      {
        id: 'fullscreen',
        label: isFullscreen ? 'Exit Fullscreen' : 'Fullscreen',
        icon: isFullscreen ? (
          <Minimize2 className="h-4 w-4 text-[#26282e]" aria-hidden="true" />
        ) : (
          <Maximize2 className="h-4 w-4 text-[#26282e]" aria-hidden="true" />
        ),
      },
      {
        id: 'more',
        label: 'More · Files & Tools',
        icon: <MoreHorizontal className="h-4 w-4 text-[#26282e]" aria-hidden="true" />,
      },
    ],
    [isFullscreen],
  );

  // Use generous 168px radius so 48px touch nodes stay spaced cleanly on both desktop and 390px mobile
  const positions = useMemo(
    () => computeOrbitalArcPositions(items.length, 168, 176, 84, reducedMotion),
    [items.length, reducedMotion],
  );

  const nodeGlassClass = useBlur ? 'glass-crystal' : 'glass-crystal-lowspec';
  const fabGlassClass = useBlur ? 'glass-liquid' : 'glass-liquid-lowspec';
  const labelGlassClass = useBlur ? 'glass-floating' : 'glass-floating-lowspec';
  const activeItem = items.find((i) => i.id === hoveredId) ?? null;

  const handleFabPointerDown = () => {
    openedByLongPressRef.current = false;
    if (isOpen) {
      return;
    }
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = window.setTimeout(() => {
      openedByLongPressRef.current = true;
      onToggle();
    }, 260);
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  return (
    <>
      {/* Click-outside dismiss scrim when radial arc is open */}
      {isOpen ? (
        <button
          type="button"
          aria-label="Close radial control menu"
          onClick={() => {
            setHoveredId(null);
            onClose();
          }}
          className="glass-scrim fixed inset-0 z-30 cursor-default"
        />
      ) : null}

      {/* Single Floating Orbital Anchor (Bottom-Right Thumb Zone) */}
      <div
        className="fixed right-5 bottom-6 z-40 md:right-7 md:bottom-7"
        data-testid="radial-orbit-anchor"
        data-open={isOpen ? 'true' : 'false'}
      >
        {/* Subtle hairline arc guide behind open nodes */}
        {isOpen ? (
          <svg
            aria-hidden="true"
            width="220"
            height="220"
            viewBox="-210 -210 220 220"
            className="pointer-events-none absolute right-7 bottom-7 overflow-visible"
          >
            <path
              d="M -167 -12 A 168 168 0 0 1 17 -167"
              fill="none"
              stroke="rgba(255,255,255,0.11)"
              strokeWidth="1"
              strokeDasharray="3 5"
            />
          </svg>
        ) : null}

        {/* Active Node Crisp Label Whisper (anchored cleanly above the orbital arc, never colliding with nodes) */}
        {isOpen && activeItem ? (
          <div
            role="status"
            className={`pointer-events-none glass-enter absolute right-0 bottom-[228px] rounded-xl px-3.5 py-2 text-xs font-medium tracking-wide text-[#26282e] whitespace-nowrap transition-opacity duration-150 ${labelGlassClass}`}
          >
            {activeItem.label}
          </div>
        ) : null}

        {/* Orbital Action Nodes */}
        <div
          aria-hidden={!isOpen}
          className={`pointer-events-none absolute right-1 bottom-1 h-12 w-12 ${
            isOpen ? 'visible' : 'invisible'
          }`}
        >
          {items.map((item, idx) => {
            const pos = positions[idx];
            const isHovered = hoveredId === item.id;
            return (
              <div
                key={item.id}
                style={{
                  transform: isOpen
                    ? `translate3d(${pos.x}px, ${pos.y}px, 0) scale(1)`
                    : 'translate3d(0px, 0px, 0) scale(0.45)',
                  opacity: isOpen ? 1 : 0,
                  transitionProperty: 'transform, opacity',
                  transitionDuration: reducedMotion ? '0ms' : '320ms',
                  transitionTimingFunction: 'cubic-bezier(0.22, 1.2, 0.36, 1)',
                  transitionDelay: isOpen ? `${pos.delayMs}ms` : '0ms',
                }}
                className="pointer-events-auto absolute inset-0"
              >
                <button
                  type="button"
                  tabIndex={isOpen ? 0 : -1}
                  aria-label={item.label}
                  onMouseEnter={() => setHoveredId(item.id)}
                  onMouseLeave={() => setHoveredId((cur) => (cur === item.id ? null : cur))}
                  onFocus={() => setHoveredId(item.id)}
                  onBlur={() => setHoveredId((cur) => (cur === item.id ? null : cur))}
                  onPointerUp={() => {
                    if (openedByLongPressRef.current) {
                      openedByLongPressRef.current = false;
                      setHoveredId(null);
                      onSelectAction(item.id);
                    }
                  }}
                  onClick={() => {
                    setHoveredId(null);
                    onSelectAction(item.id);
                  }}
                  className={`group flex h-12 w-12 items-center justify-center rounded-full transition-transform duration-200 glass-focus ${nodeGlassClass} ${
                    isHovered
                      ? 'scale-110 border-[#a78bfa]/70! bg-[#a78bfa]/20!'
                      : 'hover:scale-105 active:scale-95'
                  }`}
                  style={{
                    backgroundImage: `radial-gradient(circle at 30% 30%, rgba(${ambientColor.r}, ${ambientColor.g}, ${ambientColor.b}, 0.18), rgba(255, 255, 255, 0.4) 72%)`,
                  }}
                >
                  {item.icon}
                </button>
              </div>
            );
          })}
        </div>

        {/* The ONE Single Floating Circular Glass Button */}
        <button
          type="button"
          onPointerDown={handleFabPointerDown}
          onPointerUp={clearLongPress}
          onPointerCancel={clearLongPress}
          onClick={() => {
            if (openedByLongPressRef.current) {
              openedByLongPressRef.current = false;
              return;
            }
            setHoveredId(null);
            onToggle();
          }}
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Close player menu' : 'Open player radial menu'}
          data-testid="single-fab"
          className={`glass-enter relative flex h-14 w-14 items-center justify-center rounded-full transition-all duration-200 glass-focus ${fabGlassClass} ${
            isOpen
              ? 'scale-95 border-[#a78bfa]/70!'
              : isCleanDimmed
                ? 'opacity-45 hover:scale-105 hover:opacity-100'
                : 'opacity-90 hover:scale-105 hover:opacity-100 active:scale-90'
          }`}
          style={{
            backgroundImage: `radial-gradient(circle at 32% 28%, rgba(${ambientColor.r}, ${ambientColor.g}, ${ambientColor.b}, 0.22), rgba(255, 255, 255, 0.45) 75%)`,
          }}
        >
          {isOpen ? (
            <X className="h-5 w-5 text-[#26282e]" aria-hidden="true" />
          ) : (
            <Aperture className="h-5 w-5 text-[#fdba74]" aria-hidden="true" />
          )}
        </button>
      </div>
    </>
  );
};
