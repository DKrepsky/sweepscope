import type { MainWindowModel, MeasurementCellModel } from '../../app/main-window';
import { drawScreenshot, specSize, type ScreenshotCell, type ScreenshotSpec } from '../../ui/screenshot';
import { traceState } from './trace-state';

const NO_VALUE = '—';

/** Time base, trigger markers, cursors and dots exist only where the horizontal axis is time. */
const isTimeView = ({ graph }: MainWindowModel): boolean => graph.view === 'yt';

function headerLines(model: MainWindowModel): string[] {
  const { horizontal, trigger, cursors, graph, math, status } = model;
  const timeView = isTimeView(model);
  const channels = model.channels
    .filter((channel) => channel.enabled)
    .map((c) => {
      const coupling = c.coupling.toUpperCase();
      return `CH${c.number}  ${c.voltsPerDiv.value} ${c.voltsPerDiv.unit}  ${coupling}  probe ${c.probe}  position ${c.position.value} ${c.position.unit}`;
    });
  const time = `Time  ${horizontal.timePerDiv.value} ${horizontal.timePerDiv.unit}  Fs ${status.sampleRate.value}`;
  const level = `${trigger.level.value} ${trigger.level.unit}`;
  const edge = `Trigger  CH${trigger.source}  ${trigger.slope}  ${level}  ${trigger.sweep}`;
  const values = cursors.values.map((v) => `${v.label} ${v.value}`).join('  ');
  const readouts = timeView && cursors.enabled ? [`Cursors  ${values}`] : [];
  const mathLine = graph.math && math.chip ? [math.chip] : [];
  return ['SweepScope', ...(timeView ? [time] : []), ...channels, ...mathLine, edge, ...readouts];
}

function cellOf(cell: MeasurementCellModel | undefined): ScreenshotCell {
  if (!cell) return { text: NO_VALUE, muted: true };
  const mark = cell.footnote === undefined ? '' : ` [${cell.footnote}]`;
  if (cell.state === 'invalid' || cell.text === '') return { text: `${NO_VALUE}${mark}`, muted: true };
  const value = cell.unit ? `${cell.text} ${cell.unit}` : cell.text;
  return { text: `${value}${mark}`, muted: cell.state === 'stale' };
}

function markers(model: MainWindowModel): Pick<ScreenshotSpec, 'cursors' | 'triggerMarkers'> {
  const { trigger, cursors } = model;
  if (!isTimeView(model)) return { cursors: [], triggerMarkers: [] };
  const lines = cursors.enabled ? cursors.lines : [];
  const triggerShown = trigger.availability?.enabled !== false;
  return {
    cursors: lines.map(({ axis, position, tag }) => ({ axis, position, tag })),
    triggerMarkers: triggerShown
      ? [
          { axis: 'y', position: 1 - trigger.levelPosition, tag: trigger.levelTag },
          { axis: 'x', position: trigger.timePosition, tag: trigger.positionTag },
        ]
      : [],
  };
}

function axisLabels({ view, ticksX = [], ticksY = [] }: MainWindowModel['graph']): ScreenshotSpec['axisLabels'] {
  return view === 'fft' ? { left: ticksY, bottom: ticksX } : undefined;
}

function graphFrame(model: MainWindowModel): ScreenshotSpec['graph'] {
  const { graph, horizontal } = model;
  return {
    state: traceState(graph),
    channels: graph.channels,
    selected: graph.selected,
    ...(graph.math && { math: graph.math }),
    ...(graph.xy && { xy: graph.xy }),
    dots: isTimeView(model) && horizontal.interpolation === 'dots',
  };
}

/** Only the XY scales: the other screen tags describe the live window, not the waveform. */
function scaleTags({ tags }: MainWindowModel['graph']): ScreenshotSpec['tags'] {
  return tags.flatMap(({ id, corner, text, channel }) => {
    const isScale = id === 'xy-x' || id === 'xy-y';
    const inCorner = corner === 'top-left' || corner === 'bottom-right';
    return isScale && inCorner && channel ? [{ corner, text, color: `color-ch${channel}` }] : [];
  });
}

export function buildScreenshotSpec(model: MainWindowModel): ScreenshotSpec {
  const { measurements, graph } = model;
  const frozenLabel = graph.state === 'frozen' ? 'Frozen' : measurements.frozenLabel;
  return {
    graph: graphFrame(model),
    header: headerLines(model),
    ...markers(model),
    table: {
      columns: measurements.columns.map(({ label, color }) => ({ label, color })),
      rows: measurements.rows.map((row) => ({
        label: row.label,
        cells: measurements.columns.map((column) => cellOf(row.cells[column.id])),
      })),
    },
    footnotes: measurements.footnotes.map(({ key, text }) => `[${key}] ${text}`),
    frozenLabel,
    axisLabels: axisLabels(graph),
    tags: scaleTags(graph),
  };
}

interface PngCanvas {
  context: CanvasRenderingContext2D;
  toPng: () => Promise<Blob>;
}

function createCanvas(width: number, height: number): PngCanvas {
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d') as unknown as CanvasRenderingContext2D | null;
    if (context) return { context, toPng: () => canvas.convertToBlob({ type: 'image/png' }) };
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Screenshots are not available: no 2D canvas');
  const toPng = () =>
    new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('The screenshot could not be encoded'))),
        'image/png',
      );
    });
  return { context, toPng };
}

/** Draws the window into a canvas of css size times `ratio` and returns the PNG bytes. */
export async function composeScreenshot(model: MainWindowModel, ratio: number): Promise<Uint8Array> {
  const spec = buildScreenshotSpec(model);
  const size = specSize(spec);
  const { context, toPng } = createCanvas(Math.round(size.width * ratio), Math.round(size.height * ratio));
  drawScreenshot(context, spec, ratio);
  return new Uint8Array(await (await toPng()).arrayBuffer());
}
