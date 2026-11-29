import { describe, expect, it } from 'vitest';
import { tokens } from '../../design-system';
import { Canvas2dRenderer } from './canvas-2d-renderer';
import type { GraphFrame, PixelSize } from './graph-frame';
import { createRecordingContext } from './recording-context';

const size: PixelSize = { width: 1000, height: 800, ratio: 1 };

function render(frame: GraphFrame) {
  const graticule = createRecordingContext();
  const traces = createRecordingContext();
  new Canvas2dRenderer(graticule.ctx, traces.ctx).draw(frame, size);
  return { graticule, traces };
}

describe('XY renderer', () => {
  const xy = { x: [4, 0, 8], y: [0, 4, 8], xChannel: 1, yChannel: 3 } as const;
  const frame: GraphFrame = { state: 'live', channels: [], xy };

  it('given X and Y samples, when drawn, then the first and last points land at 0.5 + (4 - X) / 10 and Y / 8 of the screen', () => {
    const { points } = render(frame).traces.strokes[0]!;
    expect(points[0]).toEqual([0.5 * size.width, 0]);
    expect(points[2]![0]).toBeCloseTo(0.1 * size.width, 9);
    expect(points[2]![1]).toBeCloseTo(size.height, 9);
  });

  it('given divisions of 100 by 100 px, when X and Y both change by one division, then the figure moves equally in both directions', () => {
    const { points } = render({ ...frame, xy: { ...xy, x: [4, 3], y: [4, 5] } }).traces.strokes[0]!;
    const dx = points[1]![0] - points[0]![0];
    const dy = points[1]![1] - points[0]![1];
    expect([dx, dy]).toEqual([size.width / 10, size.height / 8]);
  });

  it('given an XY frame, when drawn, then one trace is drawn in the Y channel colour with straight segments', () => {
    const { strokes } = render(frame).traces;
    expect(strokes).toHaveLength(1);
    expect(strokes[0]!.style).toBe(tokens['color-ch3']);
    expect(strokes[0]!.points).toHaveLength(3);
  });

  it('given XY samples beyond the screen, when drawn, then the points are held on the screen edge', () => {
    const { points } = render({ ...frame, xy: { ...xy, x: [-40], y: [40] } }).traces.strokes[0]!;
    expect(points[0]).toEqual([size.width, size.height]);
  });

  it('given an XY frame with a NaN sample, when drawn, then the lone point before it is a dot and the path restarts after it', () => {
    const { points } = render({ ...frame, xy: { ...xy, x: [4, NaN, 4, 3], y: [1, 1, 2, 2] } }).traces.strokes[0]!;
    expect(points).toHaveLength(4);
    expect(points[0]).toEqual(points[1]);
  });

  it('given an XY frame and dots mode, when drawn, then segments are still drawn, not dots', () => {
    const { traces } = render({ ...frame, dots: true });
    expect(traces.strokes).toHaveLength(1);
    expect(traces.fills).toEqual([]);
  });

  it('given an XY frame, when drawn, then the channel traces of the frame are not drawn', () => {
    const { strokes } = render({ ...frame, channels: [{ channel: 1, samples: [1, 2] }] }).traces;
    expect(strokes).toHaveLength(1);
  });
});

describe('NaN line breaks', () => {
  const drawn = (samples: number[]) =>
    render({ state: 'live', channels: [{ channel: 1, samples }] }).traces.strokes[0]!.points;

  it('given a NaN sample between two runs, when drawn, then no point is placed for it and the path restarts after it', () => {
    const points = drawn([1, 2, NaN, 3, 4]);
    expect(points).toHaveLength(4);
    expect(points.every(([x, y]) => !Number.isNaN(x) && !Number.isNaN(y))).toBe(true);
  });

  it('given a lone sample between NaN samples, when drawn, then it is a zero-length segment so the round cap shows a dot', () => {
    const points = drawn([NaN, 2, NaN]);
    expect(points).toHaveLength(2);
    expect(points[0]).toEqual(points[1]);
  });

  it('given all samples NaN, when drawn, then nothing is placed', () => {
    expect(drawn([NaN, NaN])).toEqual([]);
  });

  it('given dots mode with a NaN sample, when drawn, then only the real samples get a dot', () => {
    const { traces } = render({ state: 'live', dots: true, channels: [{ channel: 1, samples: [1, NaN, 3] }] });
    expect(traces.fills).toHaveLength(2);
  });
});

describe('graticule text', () => {
  it('given a graph frame, when drawn, then the graticule contains no text', () => {
    const { graticule } = render({ state: 'live', channels: [{ channel: 1, samples: [1, 2] }] });
    expect(graticule.texts).toEqual([]);
  });
});
