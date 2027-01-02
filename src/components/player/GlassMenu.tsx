import React from 'react';
import { Check, ChevronRight, X } from 'lucide-react';

/**
 * Small focused glass popover. Bottom sheet in portrait phones, side panel in
 * landscape (via .glass-menu-layer). Max height 45% of the viewport in
 * portrait so it never swallows the film.
 */

export type MenuAlign = 'left' | 'center' | 'right';

interface GlassMenuProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  align?: MenuAlign;
  children: React.ReactNode;
}

export const GlassMenu: React.FC<GlassMenuProps> = ({
  open,
  onClose,
  title,
  align = 'center',
  children,
}) => {
  if (!open) {
    return null;
  }
  return (
    <>
      {/* Transparent tap-outside catcher */}
      <button
        type="button"
        aria-label={title ? `Close ${title}` : 'Close menu'}
        onClick={onClose}
        className="fixed inset-0 z-30 cursor-default"
      />
      <div
        className="glass-menu-layer"
        data-align={align}
      >
        <div
          role="menu"
          aria-label={title}
          className="glass-menu-panel glass-floating glass-enter flex max-h-[45dvh] w-full max-w-[300px] flex-col overflow-hidden rounded-[20px]"
        >
          {title ? (
            <div className="flex items-center justify-between border-b border-black/10 px-4 pb-2 pt-3">
              <span className="text-xs font-semibold text-[#3d4047]">{title}</span>
              <button
                type="button"
                aria-label={`Close ${title}`}
                onClick={onClose}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#7a7f89] transition-colors hover:bg-black/[0.06] hover:text-[#26282e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : null}
          <div className="overflow-y-auto px-2 py-2">{children}</div>
        </div>
      </div>
    </>
  );
};

interface GlassMenuItemProps {
  label: string;
  value?: string;
  selected?: boolean;
  onClick: () => void;
  icon?: React.ReactNode;
  chevron?: boolean;
  disabled?: boolean;
}

/** One selectable row inside a GlassMenu. */
export const GlassMenuItem: React.FC<GlassMenuItemProps> = ({
  label,
  value,
  selected,
  onClick,
  icon,
  chevron,
  disabled,
}) => (
  <button
    type="button"
    role="menuitem"
    onClick={onClick}
    disabled={disabled}
    className={`glass-row glass-focus flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-xs ${
      selected ? 'glass-row-active' : ''
    } ${disabled ? 'glass-disabled' : ''}`}
  >
    {icon ? <span className="shrink-0 text-[#7a7f89]">{icon}</span> : null}
    <span className="flex-1 truncate">{label}</span>
    {value ? (
      <span className="shrink-0 font-timecode text-[11px] text-[#7a7f89]">{value}</span>
    ) : null}
    {selected ? <Check className="h-3.5 w-3.5 shrink-0 text-[#8a6d1f]" aria-hidden="true" /> : null}
    {chevron && !selected ? (
      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-500" aria-hidden="true" />
    ) : null}
  </button>
);

interface GlassMenuSectionProps {
  label: string;
  children: React.ReactNode;
}

/** A titled group of rows inside a GlassMenu. */
export const GlassMenuSection: React.FC<GlassMenuSectionProps> = ({ label, children }) => (
  <div className="px-2 pb-1.5 pt-2 first:pt-0">
    <p className="mb-1 px-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
      {label}
    </p>
    <div className="space-y-1">{children}</div>
  </div>
);

interface GlassMenuNoteProps {
  children: React.ReactNode;
}

/** Small honest-capability note inside a GlassMenu. */
export const GlassMenuNote: React.FC<GlassMenuNoteProps> = ({ children }) => (
  <p className="px-3 pb-1 pt-1.5 text-[11px] leading-snug text-zinc-500">{children}</p>
);
