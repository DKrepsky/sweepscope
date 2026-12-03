/**
 * True when a tooltip that starts at its control's left edge would run past the window's right edge,
 * so it should hang from the control's right edge instead.
 */
export function runsPastRightEdge(controlLeft: number, tipWidth: number, windowWidth: number): boolean {
  return controlLeft + tipWidth > windowWidth;
}
