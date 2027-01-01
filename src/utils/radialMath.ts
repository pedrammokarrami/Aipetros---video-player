export interface OrbitalNodePosition {
  index: number;
  angleDeg: number;
  /** Offset in CSS pixels from the FAB center (negative = left, negative = up) */
  x: number;
  y: number;
  delayMs: number;
}

/**
 * Computes evenly spaced positions along an upward-left quarter-arc anchored
 * at the bottom-right floating action button, keeping nodes strictly within
 * screen bounds with generous spacing between 44px touch targets.
 */
export function computeOrbitalArcPositions(
  nodeCount: number,
  radiusPx = 168,
  startDeg = 186,
  endDeg = 84,
  reducedMotion = false,
): OrbitalNodePosition[] {
  if (nodeCount <= 0) {
    return [];
  }
  if (nodeCount === 1) {
    const mid = (startDeg + endDeg) / 2;
    const rad = (mid * Math.PI) / 180;
    return [
      {
        index: 0,
        angleDeg: mid,
        x: Math.round(Math.cos(rad) * radiusPx),
        y: Math.round(-Math.sin(rad) * radiusPx),
        delayMs: 0,
      },
    ];
  }

  const stepDeg = (endDeg - startDeg) / (nodeCount - 1);
  return Array.from({ length: nodeCount }, (_, index) => {
    const angleDeg = startDeg + index * stepDeg;
    const rad = (angleDeg * Math.PI) / 180;
    return {
      index,
      angleDeg: Number(angleDeg.toFixed(2)),
      x: Math.round(Math.cos(rad) * radiusPx),
      y: Math.round(-Math.sin(rad) * radiusPx),
      delayMs: reducedMotion ? 0 : index * 24,
    };
  });
}
