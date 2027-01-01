import type {
  DeviceResilienceProfile,
  FramingPreset,
  FramingTransform,
} from '../types/player';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Computes bounded GPU-only framing transform (`scale` + `translate%`) for the AI Auto-Zoom & Framing engine.
 * Translations are strictly clamped so zoomed frames never expose dead canvas edges.
 */
export function computeFramingTransform(
  preset: FramingPreset,
  focalPoint: { x: number; y: number },
  elapsedSec: number,
  resilience: DeviceResilienceProfile,
): FramingTransform {
  if (preset === 'off' || resilience.prefersReducedMotion) {
    return {
      scale: 1,
      translateXPercent: 0,
      translateYPercent: 0,
      label: preset === 'off' ? 'Original Framing' : 'Static Framing (Motion Reduced)',
    };
  }

  if (preset === 'wide') {
    return {
      scale: 1.02,
      translateXPercent: 0,
      translateYPercent: 0,
      label: 'Wide Cinema',
    };
  }

  if (preset === 'subject') {
    const scale = Math.min(1.18, resilience.maxFramingScale);
    const maxPanPercent = ((scale - 1) / (2 * scale)) * 100;
    const desiredX = (0.5 - focalPoint.x) * 26;
    const desiredY = (0.5 - focalPoint.y) * 20;

    return {
      scale,
      translateXPercent: Number(clamp(desiredX, -maxPanPercent, maxPanPercent).toFixed(2)),
      translateYPercent: Number(clamp(desiredY, -maxPanPercent, maxPanPercent).toFixed(2)),
      label: 'Subject Focus',
    };
  }

  // Smooth Pan: gentle sinusoidal Ken-Burns drift anchored around the subject
  const scale = Math.min(1.14, resilience.maxFramingScale);
  const maxPanPercent = ((scale - 1) / (2 * scale)) * 100;
  const driftX = Math.sin(elapsedSec * 0.22) * 4.5 + (0.5 - focalPoint.x) * 14;
  const driftY = Math.cos(elapsedSec * 0.16) * 2.5 + (0.5 - focalPoint.y) * 10;

  return {
    scale,
    translateXPercent: Number(clamp(driftX, -maxPanPercent, maxPanPercent).toFixed(2)),
    translateYPercent: Number(clamp(driftY, -maxPanPercent, maxPanPercent).toFixed(2)),
    label: 'Smooth Pan',
  };
}

export function formatSmpteTimecode(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function getDeviceResilienceProfile(options: {
  prefersReducedMotion: boolean;
  userLowSpecOverride: boolean;
  hardwareConcurrency?: number;
  deviceMemoryGb?: number;
}): DeviceResilienceProfile {
  const lowCores =
    typeof options.hardwareConcurrency === 'number' && options.hardwareConcurrency <= 2;
  const lowMem = typeof options.deviceMemoryGb === 'number' && options.deviceMemoryGb <= 2;
  const isLowSpecHardware = options.userLowSpecOverride || lowCores || lowMem;

  return {
    prefersReducedMotion: options.prefersReducedMotion,
    isLowSpecHardware,
    shouldUseBlur: !isLowSpecHardware && !options.prefersReducedMotion,
    shouldSampleAmbient: !isLowSpecHardware,
    maxFramingScale: isLowSpecHardware ? 1.08 : 1.22,
  };
}
