export type Tier = 'high' | 'medium' | 'low';

const MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

export function detectTier(): Tier {
  const cores = navigator.hardwareConcurrency ?? 4;
  const dpr = window.devicePixelRatio || 1;
  const small = Math.min(window.innerWidth, window.innerHeight) < 640;

  if (cores <= 4 || (MOBILE && small) || dpr > 3) return 'low';
  if (cores <= 8 || MOBILE) return 'medium';
  return 'high';
}

export const TIER_SETTINGS = {
  high: { maxDpr: 2, shadow: 2048, bloom: true, smaa: true, blobs: 220, beamDetail: 56 },
  medium: { maxDpr: 1.75, shadow: 1024, bloom: true, smaa: false, blobs: 150, beamDetail: 40 },
  low: { maxDpr: 1, shadow: 0, bloom: false, smaa: false, blobs: 90, beamDetail: 28 },
} as const;
