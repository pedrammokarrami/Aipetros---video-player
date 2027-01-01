import React from 'react';
import { GlassToast } from './glass/Glass';

interface MicroFeedbackBadgeProps {
  message: string | null;
  lowSpec: boolean;
}

/** Polite, non-intercepting confirmation toast built on GlassToast. */
export const MicroFeedbackBadge: React.FC<MicroFeedbackBadgeProps> = ({
  message,
  lowSpec,
}) => {
  if (!message) {
    return null;
  }
  return <GlassToast message={message} lowSpec={lowSpec} />;
};
