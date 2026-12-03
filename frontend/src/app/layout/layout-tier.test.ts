import { describe, expect, it } from 'vitest';
import { createLayoutTierStore, layoutTierFor, type ViewportSize, type ViewportSource } from './layout-tier';
import { createResizeObserverViewport } from './viewport-source';

describe('layoutTierFor', () => {
  const expected: [number, string][] = [
    [3840, 'w1'],
    [2560, 'w1'],
    [2048, 'w1'],
    [1920, 'w1'],
    [1536, 'w1'],
    [1280, 'w2'],
    [960, 'scroll'],
  ];

  it.each(expected)('given a %i px window, when the tier is computed, then it is %s', (width, tier) => {
    expect(layoutTierFor(width, 900).width).toBe(tier);
  });

  it.each([
    [90, 'w1'],
    [89.99, 'w2'],
    [80, 'w2'],
    [79.99, 'w3'],
    [64, 'w3'],
    [63.99, 'scroll'],
  ])('given a width of %s rem, when the tier is computed, then it is %s', (rem, tier) => {
    expect(layoutTierFor(rem * 16, 900).width).toBe(tier);
  });

  it.each([
    [51.25, 'h1'],
    [51.24, 'h2'],
    [50, 'h2'],
    [49.99, 'h4'],
    [45, 'h4'],
    [44.99, 'scroll'],
  ])('given a wide window %s rem high, when the tier is computed, then it is %s', (rem, tier) => {
    expect(layoutTierFor(1920, rem * 16).height).toBe(tier);
  });

  it.each([
    [63.75, 'h1'],
    [63.74, 'h2'],
    [61.25, 'h2'],
    [61.24, 'h3'],
    [54, 'h3'],
    [53.99, 'h4'],
    [45, 'h4'],
    [44.99, 'scroll'],
  ])('given a narrow window %s rem high, when the tier is computed, then it is %s', (rem, tier) => {
    expect(layoutTierFor(1024, rem * 16).height).toBe(tier);
  });
});

function fakeViewport(initial: ViewportSize) {
  let listener: ((size: ViewportSize) => void) | null = null;
  const source: ViewportSource = {
    subscribe(next) {
      listener = next;
      next(initial);
      return () => (listener = null);
    },
  };
  return { source, emit: (size: ViewportSize) => listener?.(size) };
}

describe('createLayoutTierStore', () => {
  it('given the viewport emits a new size, when the store is read, then it reflects the tier', () => {
    const viewport = fakeViewport({ width: 1920, height: 1080 });
    const store = createLayoutTierStore({ viewport: viewport.source });
    const seen: string[] = [];
    const stop = store.subscribe((tier) => seen.push(tier.width));

    viewport.emit({ width: 1280, height: 720 });
    stop();

    expect(seen).toEqual(['w1', 'w2']);
  });
});

describe('createResizeObserverViewport', () => {
  it('given an element, when subscribed and resized, then the listener gets the current size and stops after unsubscribe', () => {
    const element = document.createElement('div');
    let size = { w: 800, h: 600 };
    Object.defineProperty(element, 'clientWidth', { get: () => size.w });
    Object.defineProperty(element, 'clientHeight', { get: () => size.h });
    let notify = () => {};
    let disconnected = false;
    const viewport = createResizeObserverViewport(element, (callback) => {
      notify = callback;
      return { observe: () => {}, disconnect: () => (disconnected = true) };
    });
    const seen: ViewportSize[] = [];

    const stop = viewport.subscribe((value) => seen.push(value));
    size = { w: 1000, h: 700 };
    notify();
    stop();

    expect(seen).toEqual([
      { width: 800, height: 600 },
      { width: 1000, height: 700 },
    ]);
    expect(disconnected).toBe(true);
  });
});
