import { readable, type Readable } from 'svelte/store';

export type WidthTier = 'w1' | 'w2' | 'w3' | 'scroll';
/** h4 is design 3.2 step 7 (dock groups as tabs); scroll is a window under the content floor. */
export type HeightTier = 'h1' | 'h2' | 'h3' | 'h4' | 'scroll';

export interface LayoutTier {
  width: WidthTier;
  height: HeightTier;
}

export interface ViewportSize {
  width: number;
  height: number;
}

/** Emits the current size synchronously on subscribe, then on every change. */
export interface ViewportSource {
  subscribe(listener: (size: ViewportSize) => void): () => void;
}

/** Design 3.2 thresholds are in rem; the window is measured in px, so one rem is converted with this. */
const REM_PX = 16;

/** Thresholds of design 3.2, in rem. This is the only place they live. */
const WIDTH_TIERS: readonly [number, WidthTier][] = [
  [90, 'w1'],
  [80, 'w2'],
  [64, 'w3'],
];
/**
 * Minimum window heights in rem per collapse step, found by measurement (layout-calibration.md). The narrow column
 * (W3 and below) has a two-row dock and a two-line status bar, so every step needs more height.
 */
export const HEIGHT_TIER_REM = {
  wide: [
    [51.25, 'h1'],
    [50, 'h2'],
    [45, 'h4'],
  ],
  narrow: [
    [63.75, 'h1'],
    [61.25, 'h2'],
    [54, 'h3'],
    [45, 'h4'],
  ],
} as const satisfies Record<string, readonly (readonly [number, HeightTier])[]>;

function pick<T>(rem: number, tiers: readonly (readonly [number, T])[], fallback: T): T {
  return tiers.find(([minimum]) => rem >= minimum)?.[1] ?? fallback;
}

export function layoutTierFor(widthPx: number, heightPx: number): LayoutTier {
  const width = pick(widthPx / REM_PX, WIDTH_TIERS, 'scroll');
  const heights = width === 'w1' || width === 'w2' ? HEIGHT_TIER_REM.wide : HEIGHT_TIER_REM.narrow;
  return { width, height: pick(heightPx / REM_PX, heights, 'scroll') };
}

export const INITIAL_TIER: LayoutTier = { width: 'w1', height: 'h1' };

const sameTier = (a: LayoutTier, b: LayoutTier) => a.width === b.width && a.height === b.height;

export interface LayoutTierDeps {
  viewport: ViewportSource;
}

export function createLayoutTierStore({ viewport }: LayoutTierDeps): Readable<LayoutTier> {
  return readable<LayoutTier>(INITIAL_TIER, (set) => {
    let current = INITIAL_TIER;

    return viewport.subscribe((size) => {
      const next = layoutTierFor(size.width, size.height);
      if (sameTier(next, current)) return;
      current = next;
      set(next);
    });
  });
}
