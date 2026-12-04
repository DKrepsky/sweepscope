import { describe, expect, it } from 'vitest';
import { placeTooltip, type Rect, type Size, type TooltipAlign, type TooltipSide } from './placement';

const VIEWPORT: Size = { width: 1000, height: 500 };
const TIP: Size = { width: 80, height: 30 };
const GAP = 4;
const at = (left: number, top: number, width = 50, height = 20): Rect => ({ left, top, width, height });

function place(anchor: Rect, side: TooltipSide, align: TooltipAlign = 'start', viewport = VIEWPORT, tip = TIP) {
  return placeTooltip(anchor, tip, viewport, side, align, GAP);
}

describe('placeTooltip, below and above', () => {
  it('given room below the control, when placed on the bottom, then it sits below with the gap', () => {
    expect(place(at(100, 100), 'bottom')).toEqual({ left: 100, top: 124 });
  });

  it('given no room below the control, when placed on the bottom, then it sits above with the gap', () => {
    expect(place(at(100, 470), 'bottom')).toEqual({ left: 100, top: 436 });
  });

  it('given room above the control, when placed on the top, then it sits above with the gap', () => {
    expect(place(at(100, 200), 'top')).toEqual({ left: 100, top: 166 });
  });

  it('given no room above the control, when placed on the top, then it sits below with the gap', () => {
    expect(place(at(100, 10, 50, 20), 'top')).toEqual({ left: 100, top: 34 });
  });

  it('given room on neither side, when placed on the bottom, then it takes the side with more room and stays inside', () => {
    const viewport = { width: 1000, height: 60 };
    expect(place(at(100, 30, 50, 10), 'bottom', 'start', viewport)).toEqual({ left: 100, top: 0 });
  });

  it('given room on neither side and more room below, when placed on the top, then it sits below and stays inside', () => {
    const viewport = { width: 1000, height: 50 };
    expect(place(at(100, 10, 50, 10), 'top', 'start', viewport)).toEqual({ left: 100, top: 20 });
  });

  it('given room on neither side and more room above, when placed on the top, then it sits above and stays inside', () => {
    const viewport = { width: 1000, height: 50 };
    expect(place(at(100, 30, 50, 10), 'top', 'start', viewport)).toEqual({ left: 100, top: 0 });
  });
});

describe('placeTooltip, alignment on top and bottom', () => {
  it('given start and room to the right, when placed, then it starts at the control left edge', () => {
    expect(place(at(10, 100), 'bottom', 'start').left).toBe(10);
  });

  it('given start near the right window edge, when placed, then it ends at the control right edge', () => {
    expect(place(at(950, 100, 40), 'bottom', 'start').left).toBe(910);
  });

  it('given end and room to the left, when placed, then it ends at the control right edge', () => {
    expect(place(at(500, 100, 40), 'bottom', 'end').left).toBe(460);
  });

  it('given end near the left window edge, when placed, then it starts at the control left edge', () => {
    expect(place(at(5, 100, 40), 'bottom', 'end').left).toBe(5);
  });

  it('given center, when placed, then it is centred on the control', () => {
    expect(place(at(100, 100), 'bottom', 'center').left).toBe(85);
  });

  it('given center near the right window edge, when placed, then it stays inside the window', () => {
    expect(place(at(980, 100, 10), 'bottom', 'center').left).toBe(920);
  });

  it('given a tip wider than the window, when placed, then it sits at the left edge', () => {
    expect(place(at(10, 100), 'bottom', 'start', { width: 50, height: 500 }).left).toBe(0);
  });
});

describe('placeTooltip, right side', () => {
  it('given room to the right, when placed on the right, then it is beside the control, vertically centred', () => {
    expect(place(at(100, 100), 'right')).toEqual({ left: 154, top: 95 });
  });

  it('given no room to the right, when placed on the right, then it flips to the left', () => {
    expect(place(at(950, 100, 40), 'right')).toEqual({ left: 866, top: 95 });
  });

  it('given room on neither side and more room on the right, when placed on the right, then it stays inside', () => {
    const viewport = { width: 100, height: 500 };
    expect(place(at(10, 100, 20), 'right', 'start', viewport).left).toBe(20);
  });

  it('given room on neither side and more room on the left, when placed on the right, then it flips and stays inside', () => {
    const viewport = { width: 100, height: 500 };
    expect(place(at(60, 100, 20), 'right', 'start', viewport).left).toBe(0);
  });

  it('given a control at the bottom of the window, when placed on the right, then it stays inside vertically', () => {
    expect(place(at(100, 490), 'right').top).toBe(470);
  });
});
