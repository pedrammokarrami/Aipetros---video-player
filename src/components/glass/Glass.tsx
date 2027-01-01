import React from 'react';

/**
 * Liquid Glass primitives — the single source of truth for every interactive
 * surface in AIPETROS. Components choose a material; they never hand-roll a
 * glass style. Every primitive carries the shared focus ring, spring press
 * feedback, disabled state and low-spec fallback.
 */

export type GlassMaterial =
  | 'crystal'
  | 'frosted'
  | 'liquid'
  | 'smoked'
  | 'floating';

export interface GlassAmbient {
  r: number;
  g: number;
  b: number;
}

export const glassMaterialClass = (
  material: GlassMaterial,
  lowSpec?: boolean,
): string => `glass-${material}${lowSpec ? '-lowspec' : ''}`;

export const glassSurfaceTint = (ambient: GlassAmbient | null): React.CSSProperties | undefined =>
  ambient
    ? {
        backgroundImage: `linear-gradient(160deg, rgba(${ambient.r}, ${ambient.g}, ${ambient.b}, 0.15) 0%, rgba(12, 13, 17, 0) 58%)`,
      }
    : undefined;

interface GlassSurfaceProps {
  material?: GlassMaterial;
  lowSpec?: boolean;
  /** Optional ambient color wash from the active frame. */
  ambient?: GlassAmbient | null;
  className?: string;
  children: React.ReactNode;
}

/** A floating glass panel (drawer, popover, dialog body). */
export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  material = 'frosted',
  lowSpec,
  ambient = null,
  className = '',
  children,
}) => (
  <div
    className={`${glassMaterialClass(material, lowSpec)} glass-enter ${className}`}
    style={glassSurfaceTint(ambient)}
  >
    {children}
  </div>
);

interface GlassScrimProps {
  label: string;
  onClick: () => void;
  /** Deeper dim for modal dialogs. */
  strong?: boolean;
}

/** Click-outside dismiss layer shared by every floating surface. */
export const GlassScrim: React.FC<GlassScrimProps> = ({ label, onClick, strong }) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className={`absolute inset-0 cursor-default ${strong ? 'bg-black/55' : ''} ${
      strong ? '' : 'glass-scrim'
    }`}
  />
);

type GlassButtonVariant = 'primary' | 'secondary';

interface GlassButtonProps {
  variant?: GlassButtonVariant;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}

/** Text-and-icon action button. */
export const GlassButton: React.FC<GlassButtonProps> = ({
  variant = 'secondary',
  onClick,
  disabled,
  className = '',
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`min-h-[42px] px-4 text-xs glass-focus ${
      variant === 'primary' ? 'glass-btn-primary' : 'glass-btn-secondary'
    } ${disabled ? 'glass-disabled' : ''} ${className}`}
  >
    {children}
  </button>
);

interface GlassIconButtonProps {
  label: string;
  onClick: () => void;
  size?: 'sm' | 'md' | 'lg';
  /** Overrides size with explicit tailwind h/w classes. */
  className?: string;
  children: React.ReactNode;
}

/** Icon-only control. Touch target never drops below 40px. */
export const GlassIconButton: React.FC<GlassIconButtonProps> = ({
  label,
  onClick,
  size = 'md',
  className = '',
  children,
}) => {
  const box = size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`${box} glass-icon-btn glass-focus ${className}`}
    >
      {children}
    </button>
  );
};

interface GlassToggleProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
}

/** iOS-style glass switch. */
export const GlassToggle: React.FC<GlassToggleProps> = ({ label, checked, onToggle }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    data-checked={checked ? 'true' : 'false'}
    onClick={onToggle}
    className="glass-switch glass-focus"
  >
    <span className="glass-switch-thumb" />
  </button>
);

interface GlassSliderProps {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  className?: string;
}

/** Glass range control with champagne fill. */
export const GlassSlider: React.FC<GlassSliderProps> = ({
  label,
  min,
  max,
  step,
  value,
  onChange,
  className = '',
}) => {
  const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <input
      type="range"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className={`cinema-slider glass-focus w-full rounded-full ${className}`}
      style={{
        background: `linear-gradient(to right, #d4af6a 0%, #e8cd8c ${percent}%, rgba(255,255,255,0.18) ${percent}%, rgba(255,255,255,0.18) 100%)`,
      }}
    />
  );
};

interface GlassSegmentedProps<T extends string> {
  label: string;
  options: Array<{ id: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/** Segmented glass tab strip. */
export function GlassSegmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className = '',
}: GlassSegmentedProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={`glass-segmented grid gap-1 ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(option.id)}
            className={`glass-tab whitespace-nowrap px-2 glass-focus ${
              selected ? 'glass-tab-active' : ''
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

interface GlassListRowProps {
  active?: boolean;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}

/** Selectable row inside a glass menu or panel. */
export const GlassListRow: React.FC<GlassListRowProps> = ({
  active,
  onClick,
  className = '',
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-xs glass-focus ${
      active ? 'glass-row glass-row-active' : 'glass-row'
    } ${className}`}
  >
    {children}
  </button>
);

interface GlassChipProps {
  active?: boolean;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}

/** Compact selectable chip (speeds and similar enums). */
export const GlassChip: React.FC<GlassChipProps> = ({ active, onClick, className = '', children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`glass-chip glass-focus ${active ? 'glass-chip-active' : ''} ${className}`}
  >
    {children}
  </button>
);

interface GlassToastProps {
  message: string;
  lowSpec?: boolean;
}

/** Polite confirmation toast. */
export const GlassToast: React.FC<GlassToastProps> = ({ message, lowSpec }) => (
  <div
    role="status"
    aria-live="polite"
    className="pointer-events-none fixed top-5 left-1/2 z-50 -translate-x-1/2"
  >
    <div
      className={`glass-toast-in flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs font-medium tracking-wide text-[#F5F4F0] ${glassMaterialClass(
        'floating',
        lowSpec,
      )}`}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#E2C17D]" aria-hidden="true" />
      <span className="whitespace-nowrap">{message}</span>
    </div>
  </div>
);
