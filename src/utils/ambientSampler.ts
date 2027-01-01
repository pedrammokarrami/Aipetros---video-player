import type { AmbientColor } from '../types/player';

/**
 * Samples a lightweight 16x9 perimeter average from a source canvas or video element
 * to drive subtle adaptive spatial glass tinting and edge ambient glow.
 * Returns null gracefully if source is tainted or unready.
 */
export function sampleEdgeAmbientColor(
  source: HTMLCanvasElement | HTMLVideoElement,
  scratchCanvas: HTMLCanvasElement,
): AmbientColor | null {
  try {
    const ctx = scratchCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return null;
    }

    const w = 16;
    const h = 9;
    if (scratchCanvas.width !== w || scratchCanvas.height !== h) {
      scratchCanvas.width = w;
      scratchCanvas.height = h;
    }

    if (source instanceof HTMLVideoElement) {
      if (source.readyState < 2 || source.videoWidth === 0) {
        return null;
      }
    } else if (source.width === 0 || source.height === 0) {
      return null;
    }

    ctx.drawImage(source, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // Sample perimeter pixels only (edge ambient lighting)
        if (x === 0 || x === w - 1 || y === 0 || y === h - 1) {
          const idx = (y * w + x) * 4;
          rSum += data[idx];
          gSum += data[idx + 1];
          bSum += data[idx + 2];
          count++;
        }
      }
    }

    if (count === 0) {
      return null;
    }

    return {
      r: Math.round(rSum / count),
      g: Math.round(gSum / count),
      b: Math.round(bSum / count),
    };
  } catch {
    return null;
  }
}

export function blendAmbientColor(
  current: AmbientColor,
  target: AmbientColor,
  factor = 0.18,
): AmbientColor {
  return {
    r: Math.round(current.r + (target.r - current.r) * factor),
    g: Math.round(current.g + (target.g - current.g) * factor),
    b: Math.round(current.b + (target.b - current.b) * factor),
  };
}
