/** Which side of the control the tooltip prefers; it flips when the preferred side does not fit. */
export type TooltipSide = 'bottom' | 'top' | 'right';

/** Where the tooltip starts along a top or bottom side; `right` is always vertically centred. */
export type TooltipAlign = 'start' | 'end' | 'center';

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  left: number;
  top: number;
}

/**
 * Top-left corner of a tooltip in window coordinates, kept inside the viewport.
 * Below (or beside, for `right`) is preferred; when it does not fit, the opposite side is used,
 * and when neither fits, the side with more room.
 */
export function placeTooltip(
  anchor: Rect,
  tip: Size,
  viewport: Size,
  side: TooltipSide,
  align: TooltipAlign,
  gap: number,
): Point {
  if (side === 'right') return placeBeside(anchor, tip, viewport, gap);
  return placeAbove(anchor, tip, viewport, side, align, gap);
}

function placeAbove(
  anchor: Rect,
  tip: Size,
  viewport: Size,
  side: 'bottom' | 'top',
  align: TooltipAlign,
  gap: number,
): Point {
  const aboveTop = anchor.top - gap - tip.height;
  const belowTop = anchor.top + anchor.height + gap;
  const fitsAbove = aboveTop >= 0;
  const fitsBelow = belowTop + tip.height <= viewport.height;
  const roomAbove = anchor.top;
  const roomBelow = viewport.height - (anchor.top + anchor.height);
  const above =
    side === 'top'
      ? fitsAbove || (!fitsBelow && roomAbove >= roomBelow)
      : !fitsBelow && (fitsAbove || roomAbove > roomBelow);
  const top = clamp(above ? aboveTop : belowTop, viewport.height - tip.height);
  return { left: alignedLeft(anchor, tip, viewport.width, align), top };
}

function alignedLeft(anchor: Rect, tip: Size, viewportWidth: number, align: TooltipAlign): number {
  const startLeft = anchor.left;
  const endLeft = anchor.left + anchor.width - tip.width;
  const centreLeft = anchor.left + (anchor.width - tip.width) / 2;
  let left = align === 'end' ? endLeft : align === 'center' ? centreLeft : startLeft;
  if (align === 'start' && left + tip.width > viewportWidth) left = endLeft;
  if (align === 'end' && left < 0) left = startLeft;
  return clamp(left, viewportWidth - tip.width);
}

function placeBeside(anchor: Rect, tip: Size, viewport: Size, gap: number): Point {
  const rightLeft = anchor.left + anchor.width + gap;
  const leftLeft = anchor.left - gap - tip.width;
  const fitsRight = rightLeft + tip.width <= viewport.width;
  const fitsLeft = leftLeft >= 0;
  const roomRight = viewport.width - (anchor.left + anchor.width);
  const roomLeft = anchor.left;
  const right = fitsRight || (!fitsLeft && roomRight >= roomLeft);
  const centreTop = anchor.top + (anchor.height - tip.height) / 2;
  return {
    left: clamp(right ? rightLeft : leftLeft, viewport.width - tip.width),
    top: clamp(centreTop, viewport.height - tip.height),
  };
}

/** Keeps `value` between 0 and `max`; a tip larger than the viewport sits at 0. */
function clamp(value: number, max: number): number {
  return Math.min(Math.max(0, value), Math.max(0, max));
}
