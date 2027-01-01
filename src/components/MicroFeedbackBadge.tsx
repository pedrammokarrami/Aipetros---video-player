import React from 'react';
import { Check } from 'lucide-react';

interface MicroFeedbackBadgeProps {
  message: string | null;
  lowSpec: boolean;
}

export const MicroFeedbackBadge: React.FC<MicroFeedbackBadgeProps> = ({
  message,
  lowSpec,
}) => {
  if (!message) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed top-5 left-1/2 z-50 -translate-x-1/2 transition-all duration-200"
    >
      <div
        className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium tracking-wide text-[#F5F4F0] ${
          lowSpec ? 'spatial-glass-lowspec' : 'spatial-glass'
        }`}
      >
        <Check className="h-3.5 w-3.5 text-[#D4AF6A]" aria-hidden="true" />
        <span className="whitespace-nowrap">{message}</span>
      </div>
    </div>
  );
};
