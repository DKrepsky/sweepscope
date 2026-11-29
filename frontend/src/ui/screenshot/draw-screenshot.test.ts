import { describe, expect, it } from 'vitest';
import { tokens } from '../../design-system';
import { createRecordingContext } from '../graph/recording-context';
import { drawScreenshot, horizontalTagY, specSize, type ScreenshotSpec } from './draw-screenshot';
import { GRAPH_SIZE, screenshotLayout, screenshotNotes, screenshotSize } from './screenshot-layout';

function textRecordingContext() {
  const recording = createRecordingContext();
  const texts: string[] = [];
  const transforms: number[][] = [];
  Object.assign(recording.ctx, {
    fillText: (value: string) => texts.push(value),
    setTransform: (...matrix: number[]) => transforms.push(matrix),
    font: '',
    textAlign: '',
    textBaseline: '',
  });
  return { ...recording, texts, transforms };
}

const spec = (overrides: Partial<ScreenshotSpec> = {}): ScreenshotSpec => ({
  graph: {
    state: 'live',
    channels: [
      { channel: 1, samples: [4, 2, 4, 6] },
      { channel: 2, samples: [3, 3, 3, 3] },
    ],
    selected: 1,
  },
  header: ['SweepScope', 'CH1  500 mV/div'],
  cursors: [],
  triggerMarkers: [],
  table: {
    columns: [{ label: 'CH1', color: 'color-ch1' }],
    rows: [{ label: 'Frequency', cells: [{ text: '1.00 kHz' }] }],
  },
  footnotes: ['[1] Not measurable'],
  ...overrides,
});

describe('drawScreenshot', () => {
  it('given a model when drawn then the header, table and notes text is present', () => {
    const { ctx, texts } = textRecordingContext();

    drawScreenshot(ctx, spec(), 2);

    expect(texts).toEqual(
      expect.arrayContaining(['SweepScope', 'CH1  500 mV/div', 'CH1', 'Frequency', '1.00 kHz', '[1] Not measurable']),
    );
  });

  it('given two channels when drawn then each has a trace in its own colour', () => {
    const { ctx, strokes } = textRecordingContext();

    drawScreenshot(ctx, spec(), 1);

    const colours = strokes.filter((s) => s.points.length === 4).map((s) => s.style);
    expect(colours).toEqual(expect.arrayContaining([tokens['color-ch1'], tokens['color-ch2']]));
  });

  it('given ratio 2 when drawn then graticule lines are one device pixel wide', () => {
    const { ctx, strokes } = textRecordingContext();

    drawScreenshot(ctx, spec(), 2);

    const grid = strokes.filter((s) => s.style === tokens['color-grid-major']);
    expect(grid).not.toHaveLength(0);
    expect(grid.every((s) => s.width === 0.5)).toBe(true);
  });

  it('given ratio 2 when drawn then the graph window starts on a whole device pixel', () => {
    const { ctx, transforms } = textRecordingContext();

    drawScreenshot(ctx, spec(), 2);

    const layout = screenshotLayout({ header: spec().header, tableRows: 1, noteLines: 1 });
    expect(transforms).toContainEqual([2, 0, 0, 2, layout.graph.x * 2, layout.graph.y * 2]);
    expect(transforms.every(([, , , , e = 0, f = 0]) => Number.isInteger(e) && Number.isInteger(f))).toBe(true);
  });

  it('given a cursor when drawn then a dashed line with its tag is drawn', () => {
    const { ctx, strokes, texts } = textRecordingContext();

    drawScreenshot(ctx, spec({ cursors: [{ axis: 'x', position: 0.25, tag: 'X1' }] }), 1);

    expect(strokes.some((s) => s.style === tokens['color-cursor'] && s.dash.length === 2)).toBe(true);
    expect(texts).toContain('X1');
  });

  it('given a frozen label when drawn then it is written on the screen', () => {
    const { ctx, texts } = textRecordingContext();

    drawScreenshot(ctx, spec({ frozenLabel: 'Frozen' }), 1);

    expect(texts).toContain('Frozen');
  });
});

const LONG_NOTE =
  'Measurements are not available in roll mode, so every value in this table is shown as a dash until the time base ' +
  'is fast enough to measure again.';

describe('screenshot footnotes', () => {
  it('given a long footnote when wrapped then every line fits the picture width', () => {
    const lines = screenshotNotes([LONG_NOTE]);

    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' ')).toBe(LONG_NOTE);
    for (const line of lines) expect(line.length * 11 * 0.5).toBeLessThanOrEqual(GRAPH_SIZE.width);
  });

  it('given a long footnote when drawn then no line is left out and the picture is tall enough', () => {
    const { ctx, texts } = textRecordingContext();
    const long = spec({ footnotes: [LONG_NOTE] });

    drawScreenshot(ctx, long, 1);

    const lines = screenshotNotes(long.footnotes);
    for (const line of lines) expect(texts).toContain(line);
    const layout = screenshotLayout({ header: long.header, tableRows: 1, noteLines: lines.length });
    expect(specSize(long).height).toBe(layout.size.height);
  });

  it('given a short footnote when wrapped then it stays on one line', () => {
    expect(screenshotNotes(['[1] Not measurable'])).toEqual(['[1] Not measurable']);
  });
});

describe('horizontal marker tag', () => {
  const half = 6;
  const axis = GRAPH_SIZE.height / 2;
  const clearOfAxis = (y: number) => Math.abs(y - axis) > half;

  it('given a marker on the centre line when labelled then the label does not touch the centre line', () => {
    expect(clearOfAxis(horizontalTagY(axis, GRAPH_SIZE.height))).toBe(true);
  });

  it('given a marker just below the centre line when labelled then the label is placed clear of the centre line', () => {
    for (const offset of [1, 5, 10, 14]) {
      expect(clearOfAxis(horizontalTagY(axis + offset, GRAPH_SIZE.height))).toBe(true);
    }
  });

  it('given a marker at the top edge when labelled then the label stays inside the screen', () => {
    expect(horizontalTagY(0, GRAPH_SIZE.height) - half).toBeGreaterThanOrEqual(0);
  });

  it('given a trigger level at 0 V when drawn then the T1 label is written clear of the centre line', () => {
    const { ctx } = textRecordingContext();
    const calls: [string, number][] = [];
    Object.assign(ctx, { fillText: (value: string, _x: number, y: number) => calls.push([value, y]) });

    drawScreenshot(ctx, spec({ triggerMarkers: [{ axis: 'y', position: 0.5, tag: 'T1 ↗ 0.00 V' }] }), 1);

    const tag = calls.find(([value]) => value.startsWith('T1'));
    expect(tag && clearOfAxis(tag[1])).toBe(true);
  });
});

describe('screenshot axis labels', () => {
  const axisLabels = {
    left: [
      { at: 0, text: '\u221270' },
      { at: 1, text: '+10 dBV' },
    ],
    bottom: [
      { at: 0, text: '0.00 Hz' },
      { at: 0.4, text: '5.00 MHz' },
      { at: 1, text: '12.5 MHz' },
    ],
  };
  const content = { header: spec().header, tableRows: 1, noteLines: 1 };

  function drawnLabels() {
    const recording = createRecordingContext();
    const fonts = new Map<string, string>();
    const fillText = recording.ctx.fillText.bind(recording.ctx);
    Object.assign(recording.ctx, {
      fillText: (value: string, x: number, y: number) => {
        fonts.set(value, recording.ctx.font);
        fillText(value, x, y);
      },
    });
    drawScreenshot(recording.ctx, spec({ axisLabels }), 2);
    const find = (value: string) => ({ ...recording.texts.find((t) => t.text === value)!, font: fonts.get(value) });
    return { left: axisLabels.left.map((l) => find(l.text)), bottom: axisLabels.bottom.map((l) => find(l.text)) };
  }

  const { graph, size, table } = screenshotLayout({ ...content, axisLabels: true });

  it('given axis labels, when laid out, then the screen keeps its size 64 px further right in a 992 px picture', () => {
    expect(graph).toMatchObject({ x: 88, ...GRAPH_SIZE });
    expect(size.width).toBe(992);
  });

  it('given axis labels, when laid out, then the table starts 24 px below the screen at its usual place and width', () => {
    expect(table.y - (graph.y + graph.height)).toBe(24);
    expect(table).toMatchObject({ x: 24, width: 880 });
    expect(size.height - screenshotSize(content).height).toBe(8);
  });

  it('given no axis labels, when laid out, then the geometry is the one without a gutter', () => {
    const plain = screenshotLayout(content);
    expect(plain.size.width).toBe(928);
    expect(plain.graph.x).toBe(24);
    expect(plain.table.y - (plain.graph.y + plain.graph.height)).toBe(16);
    expect(specSize(spec())).toEqual(plain.size);
  });

  it('given level labels, when drawn, then each ends 8 px left of the screen, centred on its line', () => {
    const { left } = drawnLabels();
    expect(left.map(({ x, y, align, baseline }) => ({ x, y, align, baseline }))).toEqual([
      { x: graph.x - 8, y: graph.y + graph.height, align: 'right', baseline: 'middle' },
      { x: graph.x - 8, y: graph.y, align: 'right', baseline: 'middle' },
    ]);
  });

  it('given frequency labels, when drawn, then each is below the screen and inside the picture', () => {
    for (const { y } of drawnLabels().bottom) {
      expect(y - 11 / 2).toBeGreaterThan(graph.y + graph.height);
      expect(y + 11 / 2).toBeLessThan(table.y);
    }
  });

  it('given frequency labels, when drawn, then the end ones are held within the screen edges', () => {
    const { bottom } = drawnLabels();
    expect(bottom.map(({ x, align }) => ({ x, align }))).toEqual([
      { x: graph.x, align: 'start' },
      { x: graph.x + 0.4 * graph.width, align: 'center' },
      { x: graph.x + graph.width, align: 'end' },
    ]);
  });

  it('given axis labels, when drawn, then they are 11 px muted mono text', () => {
    const { left, bottom } = drawnLabels();
    for (const label of [...left, ...bottom]) {
      expect(label.style).toBe(tokens['color-text-muted']);
      expect(label.font).toBe(`400 11px ${tokens['font-mono']}`);
    }
  });
});

describe('screenshot scale tags', () => {
  const tags: NonNullable<ScreenshotSpec['tags']> = [
    { corner: 'top-left', text: 'Y  CH2', color: 'color-ch2' },
    { corner: 'bottom-right', text: 'X  CH1', color: 'color-ch1' },
  ];
  const textWidth = 60;

  function drawnTags() {
    const recording = createRecordingContext();
    const boxes: { x: number; y: number; width: number; height: number; fill?: unknown; border?: unknown }[] = [];
    let open = false;
    Object.assign(recording.ctx, {
      measureText: () => ({ width: textWidth }),
      roundRect: (x: number, y: number, width: number, height: number) => {
        boxes.push({ x, y, width, height });
        open = true;
      },
      fill: () => open && Object.assign(boxes.at(-1)!, { fill: recording.ctx.fillStyle }),
      stroke: () => {
        if (open) Object.assign(boxes.at(-1)!, { border: recording.ctx.strokeStyle });
        open = false;
      },
    });
    drawScreenshot(recording.ctx, spec({ graph: { state: 'empty', channels: [] }, tags }), 1);
    return { boxes, texts: recording.texts.filter((t) => tags.some((tag) => tag.text === t.text)) };
  }

  it('given tags, when drawn, then each box sits 6 px inside its corner of the screen', () => {
    const [top, bottom] = drawnTags().boxes;

    // Relative to the screen; a 1 px border is stroked half a pixel inside the box.
    expect(top).toMatchObject({ x: 6.5, y: 6.5, width: textWidth + 13 });
    expect(bottom!.x + bottom!.width).toBeCloseTo(GRAPH_SIZE.width - 6.5);
    expect(bottom!.y + bottom!.height).toBeCloseTo(GRAPH_SIZE.height - 6.5);
  });

  it('given tags, when drawn, then text and border take the channel colour on the overlay background', () => {
    const { boxes, texts } = drawnTags();

    expect(boxes.map(({ fill, border }) => ({ fill, border }))).toEqual([
      { fill: tokens['color-bg-overlay'], border: tokens['color-ch2'] },
      { fill: tokens['color-bg-overlay'], border: tokens['color-ch1'] },
    ]);
    expect(texts.map(({ text, style }) => ({ text, style }))).toEqual([
      { text: 'Y  CH2', style: tokens['color-ch2'] },
      { text: 'X  CH1', style: tokens['color-ch1'] },
    ]);
  });
});

describe('screenshotSize', () => {
  it('given more table rows when sized then the picture is taller by whole rows', () => {
    const base = screenshotSize({ header: ['a'], tableRows: 1, noteLines: 1 });
    const more = screenshotSize({ header: ['a'], tableRows: 3, noteLines: 1 });

    expect(more.height - base.height).toBe(44);
    expect(more.width).toBe(GRAPH_SIZE.width + 48);
  });
});
