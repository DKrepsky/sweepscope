import type { PixelSize } from '../graph/graph-frame';

export const MARGIN = 24;
export const GRAPH_SIZE = { width: 880, height: 704 };
export const HEADER_LINE = 18;
export const TABLE_ROW = 22;
export const NOTE_LINE = 16;
const GAP = 16;
export const AXIS_GUTTER = 64;
const AXIS_GAP_BELOW = 24;
export const AXIS_LEVEL_GAP = 8;
export const AXIS_FREQUENCY_GAP = 2;
/** Like every size here, independent of the in-app text scale. */
export const AXIS_TEXT_SIZE = 11;
const LABEL_COLUMN = 160;

export interface ScreenshotContent {
  header: readonly string[];
  tableRows: number;
  /** Lines after wrapping, see `screenshotNotes`. */
  noteLines: number;
  /** Reserve room beside and below the screen for axis labels. */
  axisLabels?: boolean;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ScreenshotLayout {
  size: { width: number; height: number };
  header: Rect;
  graph: Rect;
  table: Rect;
  notes: Rect;
  labelColumn: number;
}

/** Everything in css pixels, stacked top to bottom: header, screen, table, notes. */
export function screenshotLayout(content: ScreenshotContent): ScreenshotLayout {
  const gutter = content.axisLabels ? AXIS_GUTTER : 0;
  const gapBelowGraph = content.axisLabels ? AXIS_GAP_BELOW : GAP;
  const width = GRAPH_SIZE.width + 2 * MARGIN + gutter;
  const header = { x: MARGIN, y: MARGIN, width: GRAPH_SIZE.width, height: content.header.length * HEADER_LINE };
  const graph = { x: MARGIN + gutter, y: header.y + header.height + GAP, ...GRAPH_SIZE };
  const tableHeight = content.tableRows > 0 ? (content.tableRows + 1) * TABLE_ROW : 0;
  const table = { x: MARGIN, y: graph.y + graph.height + gapBelowGraph, width: GRAPH_SIZE.width, height: tableHeight };
  const notesY = table.y + tableHeight + (tableHeight > 0 ? GAP : 0);
  const notes = { x: MARGIN, y: notesY, width: GRAPH_SIZE.width, height: content.noteLines * NOTE_LINE };
  return {
    size: { width, height: notes.y + notes.height + MARGIN },
    header,
    graph,
    table,
    notes,
    labelColumn: LABEL_COLUMN,
  };
}

export const screenshotSize = (content: ScreenshotContent): { width: number; height: number } =>
  screenshotLayout(content).size;

export const NOTE_SIZE = 11;
// Wide estimate of an average glyph, so a wrapped line always fits without measuring the font.
const NOTE_GLYPH_WIDTH = NOTE_SIZE * 0.62;
const NOTE_MAX_CHARS = Math.floor(GRAPH_SIZE.width / NOTE_GLYPH_WIDTH);

function wrap(note: string): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of note.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > NOTE_MAX_CHARS && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  return line ? [...lines, line] : lines;
}

/** Footnotes wrapped to the picture width so no line runs past the right edge. */
export const screenshotNotes = (footnotes: readonly string[]): string[] => footnotes.flatMap(wrap);

export const graphPixelSize = (ratio: number): PixelSize => ({ ...GRAPH_SIZE, ratio });
