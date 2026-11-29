import type { GraphModel } from '../../app/main-window';

/** Intensity of the traces: only a disconnected or offline scope dims the held frame (Q-M3-15). */
export const traceState = ({ state, dimmed }: GraphModel): GraphModel['state'] =>
  state === 'empty' ? 'empty' : dimmed ? 'frozen' : 'live';
