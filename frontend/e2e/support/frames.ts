/** Builders for ADR 0011 wire frames, so e2e tests can drive the live graph without a backend. */
const HEADER = 48;

/** One ADR 0011 frame: channels in `mask` (bit 0 = CH1), `count` samples, every channel a ramp or a glitch. */
export function wireFrame(options: {
  mask: number;
  count: number;
  flags?: number;
  value: (channel: number, i: number) => number;
}) {
  const channels = [0, 1, 2, 3].filter((bit) => options.mask & (1 << bit));
  const bytes = new ArrayBuffer(HEADER + 4 * options.count * channels.length);
  const view = new DataView(bytes);
  view.setUint32(0, 0x31465353, true);
  view.setUint8(24, options.mask);
  view.setUint8(25, options.flags ?? 1);
  view.setUint32(28, options.count, true);
  view.setFloat64(32, 4e-8, true);
  view.setInt32(40, Math.floor(options.count / 2), true);
  view.setUint32(44, 1, true);
  channels.forEach((bit, slot) => {
    for (let i = 0; i < options.count; i += 1) {
      view.setFloat32(HEADER + 4 * (slot * options.count + i), options.value(bit + 1, i), true);
    }
  });
  return Array.from(new Uint8Array(bytes));
}

/** Three periods of a sine, one phase per channel, in divisions from the top edge. */
export const sine = (channel: number, i: number): number => 4 + 2.5 * Math.sin((i / 250) * Math.PI * 2 + channel);

const SPECTRUM_HEADER = 56;

/** One ADR 0018 spectrum of CH1 in dBV; `divisions` gives each bin's distance from the top edge. */
export function wireSpectrum(bins: number, divisions: (bin: number) => number) {
  const peaks = SPECTRUM_HEADER + 4;
  const bytes = new ArrayBuffer(peaks + 8 * bins);
  const view = new DataView(bytes);
  view.setUint32(0, 0x31535353, true);
  view.setUint32(4, 1, true);
  view.setUint8(24, 1);
  view.setUint8(26, 1);
  view.setUint32(28, bins, true);
  view.setFloat64(32, 12.2, true);
  view.setFloat32(40, 10, true);
  view.setFloat32(44, 10, true);
  view.setUint32(48, 1, true);
  view.setUint32(SPECTRUM_HEADER, 0, true);
  for (let i = 0; i < bins; i += 1) {
    view.setFloat32(peaks + 4 * i, 10 - 10 * divisions(i), true);
    view.setFloat32(peaks + 4 * (bins + i), divisions(i), true);
  }
  return Array.from(new Uint8Array(bytes));
}
