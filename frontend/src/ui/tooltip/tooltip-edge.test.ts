import { describe, expect, it } from 'vitest';
import { runsPastRightEdge } from './tooltip-edge';

describe('runsPastRightEdge', () => {
  it('given a tip that ends exactly at the window edge, when checked, then it does not run past', () => {
    expect(runsPastRightEdge(900, 124, 1024)).toBe(false);
  });

  it('given a tip that ends one pixel past the window edge, when checked, then it runs past', () => {
    expect(runsPastRightEdge(900, 125, 1024)).toBe(true);
  });

  it('given a control near the window middle, when checked, then the tip does not run past', () => {
    expect(runsPastRightEdge(400, 288, 1024)).toBe(false);
  });
});
