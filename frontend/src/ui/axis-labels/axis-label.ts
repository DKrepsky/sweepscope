export interface AxisLabel {
  /** 0 to 1, from the left (bottom edge) or from the bottom (left edge). */
  at: number;
  /** Already formatted, unit included. */
  text: string;
}

export type LabelAnchor = 'start' | 'center' | 'end';

/** The end labels of a bottom axis stay within the frame lines, clear of the labels of the other axis. */
export function bottomAnchor(at: number): LabelAnchor {
  if (at <= 0) return 'start';
  return at >= 1 ? 'end' : 'center';
}
