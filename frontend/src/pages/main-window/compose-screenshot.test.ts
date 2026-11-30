import { get } from 'svelte/store';
import { describe, expect, it } from 'vitest';
import type { MainWindowModel } from '../../app/main-window';
import { createMockMainWindow } from '../../app/main-window/mock-main-window';
import { buildScreenshotSpec } from './compose-screenshot';

const model = (): MainWindowModel => get(createMockMainWindow());

describe('buildScreenshotSpec', () => {
  it('given enabled channels when built then the header names each of them', () => {
    const header = buildScreenshotSpec(model()).header;

    expect(header.filter((line) => /^CH\d/.test(line))).toHaveLength(3);
  });

  it('given an invalid cell when built then the table shows a dash with its footnote', () => {
    const { table } = buildScreenshotSpec(model());

    const texts = table.rows.flatMap((row) => row.cells.map((cell) => cell.text));
    expect(texts.some((text) => /^— \[\d\]$/.test(text))).toBe(true);
  });

  it('given the Yt view and a known sample rate, when built, then the time line gives the time base and Fs only', () => {
    const header = buildScreenshotSpec(model()).header;

    expect(header).toContain('Time  200 µs/div  Fs 1.25 MS/s');
  });

  it('given the Yt view and an unknown sample rate, when built, then Fs shows the status bar dash', () => {
    const current = model();
    const unknown: MainWindowModel = {
      ...current,
      status: { ...current.status, sampleRate: { ...current.status.sampleRate, value: '-' } },
    };

    expect(buildScreenshotSpec(unknown).header).toContain('Time  200 µs/div  Fs -');
  });

  it('given cursors enabled when built then their lines become markers', () => {
    const current = model();
    const withCursors: MainWindowModel = {
      ...current,
      cursors: {
        ...current.cursors,
        enabled: true,
        lines: [{ id: 'x1', axis: 'x', position: 0.3, tag: 'X1', valueText: '' }],
      },
    };

    expect(buildScreenshotSpec(withCursors).cursors).toEqual([{ axis: 'x', position: 0.3, tag: 'X1' }]);
  });

  it('given a frozen graph when built then the picture says Frozen', () => {
    const current = model();

    const spec = buildScreenshotSpec({ ...current, graph: { ...current.graph, state: 'frozen' } });

    expect(spec.frozenLabel).toBe('Frozen');
  });

  const withView = (view: 'yt' | 'fft'): MainWindowModel => {
    const current = model();
    const ticks = { ticksX: [{ at: 1, text: '25 kHz' }], ticksY: [{ at: 1, text: '+10 dBV' }] };
    return { ...current, graph: { ...current.graph, view, ...ticks } };
  };

  it('given the FFT view when built then level ticks go to the left and frequency ticks to the bottom', () => {
    expect(buildScreenshotSpec(withView('fft')).axisLabels).toEqual({
      left: [{ at: 1, text: '+10 dBV' }],
      bottom: [{ at: 1, text: '25 kHz' }],
    });
  });

  it('given the Yt view when built then the picture has no axis labels', () => {
    expect(buildScreenshotSpec(withView('yt')).axisLabels).toBeUndefined();
  });
});

const patched = (graph: Partial<MainWindowModel['graph']>): MainWindowModel => {
  const current = model();
  return { ...current, graph: { ...current.graph, ...graph } };
};

const timeViewSettings = (view: MainWindowModel['graph']['view']): MainWindowModel => {
  const current = patched({ view });
  return {
    ...current,
    horizontal: { ...current.horizontal, interpolation: 'dots' },
    cursors: {
      ...current.cursors,
      enabled: true,
      lines: [{ id: 'x1', axis: 'x', position: 0.3, tag: 'X1', valueText: '' }],
    },
  };
};

const headerStarts = (spec: ReturnType<typeof buildScreenshotSpec>, word: string) =>
  spec.header.some((line) => line.startsWith(word));

describe('screenshot of the Yt view', () => {
  it('given cursors and Dots, when built, then markers, dots and the time-view header lines are kept', () => {
    const spec = buildScreenshotSpec(timeViewSettings('yt'));

    expect(spec.graph.dots).toBe(true);
    expect(spec.cursors).toHaveLength(1);
    expect(spec.triggerMarkers).toHaveLength(2);
    expect(headerStarts(spec, 'Time')).toBe(true);
    expect(headerStarts(spec, 'Cursors')).toBe(true);
    expect(spec.tags).toEqual([]);
  });
});

describe.each(['xy', 'fft'] as const)('screenshot time-view items in the %s view', (view) => {
  it('given cursors and Dots, when built, then no dots, markers or time-view header lines are in the picture', () => {
    const spec = buildScreenshotSpec(timeViewSettings(view));

    expect(spec.graph.dots).toBe(false);
    expect(spec.cursors).toEqual([]);
    expect(spec.triggerMarkers).toEqual([]);
    expect(headerStarts(spec, 'Time')).toBe(false);
    expect(headerStarts(spec, 'Cursors')).toBe(false);
    expect(headerStarts(spec, 'Trigger')).toBe(true);
  });
});

describe('screenshot of the XY view', () => {
  const xy = { x: [1, 2], y: [3, 4], xChannel: 1, yChannel: 2 } as const;
  const tags: MainWindowModel['graph']['tags'] = [
    { id: 'xy-y', corner: 'top-left', text: 'Y  CH2 200 mV/div', channel: 2 },
    { id: 'xy-x', corner: 'bottom-right', text: 'X  CH1 500 mV/div', channel: 1 },
    { id: 'no-signal', corner: 'top-left', text: 'No signal' },
  ];

  it('given an XY trace, when built, then the picture draws it', () => {
    expect(buildScreenshotSpec(patched({ view: 'xy', channels: [], xy })).graph.xy).toEqual(xy);
  });

  it('given XY scale tags among others, when built, then only the scale tags are kept, with their channel colour', () => {
    expect(buildScreenshotSpec(patched({ view: 'xy', tags })).tags).toEqual([
      { corner: 'top-left', text: 'Y  CH2 200 mV/div', color: 'color-ch2' },
      { corner: 'bottom-right', text: 'X  CH1 500 mV/div', color: 'color-ch1' },
    ]);
  });
});

describe('screenshot math trace', () => {
  const chip = 'M  A−B  500 mV/div';
  const withMath = (view: 'yt' | 'fft', math?: { samples: number[] }): MainWindowModel => {
    const current = patched({ view, ...(math && { math }) });
    return { ...current, math: { ...current.math, chip } };
  };

  it.each(['yt', 'fft'] as const)(
    'given a shown math trace in %s, when built, then the trace and its header line follow the channels',
    (view) => {
      const spec = buildScreenshotSpec(withMath(view, { samples: [4, 4] }));

      expect(spec.graph.math).toEqual({ samples: [4, 4] });
      const line = spec.header.indexOf(chip);
      expect(spec.header[line - 1]).toMatch(/^CH\d/);
      expect(spec.header[line + 1]).toMatch(/^Trigger/);
    },
  );

  it('given a math chip but no math trace, when built, then the header has no math line', () => {
    expect(buildScreenshotSpec(withMath('yt')).header).not.toContain(chip);
  });
});

describe('screenshot dimming', () => {
  it('given a stopped scope that is still connected, when built, then the traces are not dimmed', () => {
    const spec = buildScreenshotSpec(patched({ state: 'frozen', dimmed: false }));

    expect(spec.graph.state).toBe('live');
    expect(spec.frozenLabel).toBe('Frozen');
  });

  it('given a held frame of a disconnected scope, when built, then the traces are dimmed', () => {
    expect(buildScreenshotSpec(patched({ state: 'frozen', dimmed: true })).graph.state).toBe('frozen');
  });

  it('given no data, when built, then the graph stays empty', () => {
    expect(buildScreenshotSpec(patched({ state: 'empty', dimmed: false })).graph.state).toBe('empty');
  });
});
