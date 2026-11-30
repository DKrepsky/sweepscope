import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  connectionSnapshot,
  displayState,
  instrumentFacts,
  instrumentState,
  spectrumState,
} from '../src/app/instrument/test-data';
import type { Tick } from '../src/api/generated/Tick';
import { openMain, SCOPE_SCREEN, type TextScale } from './support/app';
import { sine, wireFrame, wireSpectrum } from './support/frames';
import { emit, ipcLog, sendFrame, sendSpectrumFrame } from './support/tauri-stub';

/** FFT axis labels outside the graph and the PNG fixes of #52. Test plan: docs/specs/52-*&#47;test-plan.md. */

const ticks = (texts: string[]): Tick[] => texts.map((text, i) => ({ at: i / (texts.length - 1), text }));
// As on the wire: level ticks are listed from the top, `at` counts from the top (the app flips it).
const DBV = ticks(['+10 dBV', '0', '−10', '−20', '−30', '−40', '−50', '−60', '−70']);
const LINEAR = ticks(
  ['1.00 V', '87.5 mV', '75.0 mV', '62.5 mV', '50.0 mV', '37.5 mV', '25.0 mV', '12.5 µV', '0.00 V'].map(String),
);
const FREQ = ticks(['0.00 Hz', '2.50 MHz', '5.00 MHz', '7.50 MHz', '10.0 MHz', '12.5 MHz']);

const COMMANDS = ['set_spectrum', 'set_math', 'open_spectrum_stream', 'close_spectrum_stream'];
const options = {
  commands: {
    ...Object.fromEntries(COMMANDS.map((name) => [name, { result: null }])),
    save_screenshot: { result: { fileName: 'shot.png' } },
  },
};

async function open(page: Page, percent: TextScale = 100): Promise<void> {
  await openMain(page, percent, options);
  await expect.poll(async () => (await ipcLog(page)).some((c) => c.command === 'open_frame_stream')).toBe(true);
  await sendFrame(page, wireFrame({ mask: 0b0011, count: 2501, value: sine }));
  await expect(page.locator('.graph')).toHaveAttribute('data-state', 'live');
}

let revision = 10;
const sendSpectrum = (page: Page, ticksY: Tick[] = DBV, ticksX: Tick[] = FREQ) =>
  emit(page, 'spectrum_changed', spectrumState({ revision: (revision += 1), active: true, ticksX, ticksY }));

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', typeof name === 'string' ? { name, exact: true } : { name });

async function openFft(page: Page, percent: TextScale = 100): Promise<void> {
  await open(page, percent);
  await button(page, /FFT/).click();
  await sendSpectrum(page);
  await expect(page.locator('.axis[data-edge="left"] .label')).toHaveCount(9);
  await expect(page.locator('.axis[data-edge="bottom"] .label')).toHaveCount(6);
}

/** A spectrum that covers the left and bottom edges of the graph. */
async function sendEdgeSpectrum(page: Page): Promise<void> {
  await expect.poll(async () => (await ipcLog(page)).some((c) => c.command === 'open_spectrum_stream')).toBe(true);
  await sendSpectrumFrame(
    page,
    wireSpectrum(501, (bin) => (bin < 3 ? 0.2 : 8)),
  );
  await expect(button(page, 'Screenshot')).toBeEnabled();
}

interface Box {
  text: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Boxes of the axis labels, the screen, the stage and every other visible text outside the screen. */
const geometry = (page: Page) =>
  page.evaluate((selector) => {
    const boxOf = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { text: el.textContent!.trim(), left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    };
    const screen = document.querySelector(selector)!;
    const stage = document.querySelector('[data-region="scope"]')!;
    const of = (edge: string) => [...document.querySelectorAll(`.axis[data-edge="${edge}"] .label`)].map(boxOf);
    const others = [...document.querySelectorAll('button, input, [data-region="status"] *, [data-region] span')]
      .filter((el) => !screen.contains(el) && !el.closest('.axis') && el.getClientRects().length > 0)
      .map(boxOf)
      .filter((b) => b.right > b.left);
    const canvases = [...screen.querySelectorAll('canvas')].map(boxOf);
    return {
      screen: boxOf(screen),
      stage: boxOf(stage),
      left: of('left'),
      bottom: of('bottom'),
      others,
      canvases,
      dpr: window.devicePixelRatio,
    };
  }, SCOPE_SCREEN);

const edges = ({ left, right, top, bottom }: Box) => ({ left, right, top, bottom });

const overlaps = (a: Box, b: Box) =>
  a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

/** Every label outside the frame, on its grid line, inside the stage and the window, overlapping nothing. */
async function expectLabelsPlaced(page: Page): Promise<void> {
  const g = await geometry(page);
  const { screen, stage, left, bottom } = g;
  const width = screen.right - screen.left;
  const height = screen.bottom - screen.top;
  const within = 1 / g.dpr + 0.5;
  left.forEach((label, i) => {
    expect(label.right, label.text).toBeLessThanOrEqual(screen.left);
    const line = screen.top + (i / 8) * height;
    expect(Math.abs((label.top + label.bottom) / 2 - line), `${label.text} on its line`).toBeLessThanOrEqual(within);
  });
  bottom.forEach((label, i) => {
    expect(label.top, label.text).toBeGreaterThanOrEqual(screen.bottom);
    const line = screen.left + (i / 5) * width;
    const anchor = i === 0 ? label.left : i === 5 ? label.right : (label.left + label.right) / 2;
    expect(Math.abs(anchor - line), `${label.text} on its line`).toBeLessThanOrEqual(within);
  });
  const all = [...left, ...bottom];
  const viewport = page.viewportSize()!;
  for (const label of all) {
    expect(label.left, `${label.text} left edge`).toBeGreaterThanOrEqual(Math.max(0, stage.left) - 0.5);
    expect(label.right, `${label.text} right edge`).toBeLessThanOrEqual(Math.min(viewport.width, stage.right) + 0.5);
    expect(label.top, `${label.text} top edge`).toBeGreaterThanOrEqual(stage.top - 0.5);
    expect(label.bottom, `${label.text} bottom edge`).toBeLessThanOrEqual(
      Math.min(viewport.height, stage.bottom) + 0.5,
    );
    for (const other of [...all.filter((b) => b !== label), ...g.others]) {
      expect(overlaps(label, other), `${label.text} overlaps "${other.text}"`).toBe(false);
    }
  }
  for (const canvas of g.canvases) {
    for (const label of all) expect(overlaps(canvas, label), `trace canvas under ${label.text}`).toBe(false);
  }
}

const labelTexts = (page: Page, edge: 'left' | 'bottom') =>
  page.locator(`.axis[data-edge="${edge}"] .label`).allTextContents();

test.describe('#52 FFT axis labels on screen', () => {
  test('given FFT in dBV, when shown, then the level labels are left of the frame on their lines with the unit', async ({
    page,
  }) => {
    await openFft(page);
    expect(await labelTexts(page, 'left')).toEqual(DBV.map((t) => t.text));
    expect(await labelTexts(page, 'bottom')).toEqual(FREQ.map((t) => t.text));
    await expectLabelsPlaced(page);
  });

  test('given FFT in Linear, when shown, then every level label keeps its unit and prefix and fits', async ({
    page,
  }) => {
    await openFft(page);
    await sendSpectrum(page, LINEAR);
    await expect(page.locator('.axis[data-edge="left"]')).toContainText('87.5 mV');
    expect(await labelTexts(page, 'left')).toEqual(LINEAR.map((t) => t.text));
    await expectLabelsPlaced(page);
  });

  test('given FFT, when the window size and the span change, then labels update, stay aligned and the graph keeps its box', async ({
    page,
  }) => {
    await openFft(page);
    const before = await geometry(page);
    await sendSpectrum(page, LINEAR, ticks(['0 Hz', '1 kHz', '2 kHz', '3 kHz', '4 kHz', '5.00 kHz']));
    await expect(page.locator('.axis[data-edge="bottom"]')).toContainText('5.00 kHz');
    expect((await geometry(page)).screen).toMatchObject({ left: before.screen.left, right: before.screen.right });
    for (const size of [
      { width: 1920, height: 1080 },
      { width: 1280, height: 1400 },
      { width: 1024, height: 720 },
    ]) {
      await page.setViewportSize(size);
      await expect(async () => expectLabelsPlaced(page)).toPass();
    }
  });

  for (const ratio of [1, 1.25, 1.5, 2]) {
    test.describe(`pixel ratio ${ratio}`, () => {
      test.use({ viewport: { width: 1024, height: 720 }, deviceScaleFactor: ratio });
      test(`given a 1024x720 window at pixel ratio ${ratio}, when FFT is shown, then no label is clipped or overlapping`, async ({
        page,
      }) => {
        await openFft(page);
        await expectLabelsPlaced(page);
        await sendSpectrum(page, LINEAR);
        await expect(page.locator('.axis[data-edge="left"]')).toContainText('87.5 mV');
        await expectLabelsPlaced(page);
      });
    });
  }

  // In-app text scale at the content floor of 64 x 45 rem; below it the shell scrolls in every view.
  for (const percent of [125, 150, 200] as const) {
    test(`given text scale ${percent} % at the content floor, when FFT is shown, then no label is clipped or overlapping`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: (1024 * percent) / 100, height: (720 * percent) / 100 });
      await openFft(page, percent);
      await expectLabelsPlaced(page);
    });
  }

  test('given FFT without spectrum data, when shown, then there are no frequency labels and the level labels stay', async ({
    page,
  }) => {
    await openFft(page);
    const before = await geometry(page);
    await sendSpectrum(page, DBV, []);
    await expect(page.locator('.axis[data-edge="bottom"] .label')).toHaveCount(0);
    await expect(page.locator('.axis[data-edge="left"] .label')).toHaveCount(9);
    await expect(page.getByText('0.00 Hz')).toHaveCount(0);
    expect((await geometry(page)).screen).toMatchObject(edges(before.screen));
  });

  test('given FFT, when the source channel is switched off or the scope disconnects, then the labels stay at full colour', async ({
    page,
  }) => {
    await openFft(page);
    const label = page.locator('.axis .label').first();
    const style = () => label.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).opacity]);
    const live = await style();
    const base = instrumentState({ revision: 40 });
    await emit(page, 'instrument_changed', {
      ...base,
      channels: base.channels.map((c) => ({ ...c, enabled: false })),
    });
    await expect(page.locator('.axis[data-edge="left"] .label')).toHaveCount(9);
    await emit(page, 'connection_changed', connectionSnapshot({ revision: 2, state: 'disconnected', source: null }));
    await expect(page.getByText(/No scope found/).first()).toBeVisible();
    await expect(page.locator('.axis[data-edge="left"] .label')).toHaveCount(9);
    expect(await style()).toEqual(live);
  });

  test('given FFT, when a gutter is clicked, then no peak marker is placed', async ({ page }) => {
    await openFft(page);
    const { screen } = await geometry(page);
    const before = (await ipcLog(page)).length;
    await page.mouse.click(screen.left - 40, (screen.top + screen.bottom) / 2 + 20);
    await page.mouse.click((screen.left + screen.right) / 2 + 20, screen.bottom + 8);
    await expect(page.getByRole('slider', { name: 'Peak marker' })).toHaveCount(0);
    expect((await ipcLog(page)).length).toBe(before);
  });

  test('given the FFT view with labels, when axe runs, then there are no serious violations and the labels are hidden', async ({
    page,
  }) => {
    await openFft(page);
    await expect(page.locator('.axis[aria-hidden="true"]')).toHaveCount(2);
    const result = await new AxeBuilder({ page }).include('[data-region="scope"]').analyze();
    expect(result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });

  for (const view of ['Yt', 'XY'] as const) {
    test(`given FFT was shown, when ${view} is selected, then no FFT label remains and the screen is as before`, async ({
      page,
    }) => {
      await open(page);
      await button(page, view).click();
      const stage = () =>
        page.locator('[data-region="scope"]').evaluate((el) => [getComputedStyle(el).padding, el.clientWidth]);
      const before = [(await geometry(page)).screen, await stage()];
      await button(page, /FFT/).click();
      await sendSpectrum(page);
      await expect(page.locator('.axis .label')).toHaveCount(15);
      await button(page, view).click();
      await expect(page.locator('.axis[data-edge]')).toHaveCount(0);
      await expect(page.getByText('+10 dBV')).toHaveCount(0);
      const after = [(await geometry(page)).screen, await stage()];
      expect(edges(after[0] as Box)).toEqual(edges(before[0] as Box));
      expect(after[1]).toEqual(before[1]);
    });
  }
});

interface Drawn {
  text: string;
  x: number;
  y: number;
  width: number;
  align: string;
}

/** Records every text written into a canvas, in the units of the picture's CSS pixels. */
async function recordCanvasText(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const drawn: unknown[] = [];
    (window as unknown as { __drawn: unknown[] }).__drawn = drawn;
    for (const type of [window.OffscreenCanvasRenderingContext2D, window.CanvasRenderingContext2D]) {
      if (!type) continue;
      const original = type.prototype.fillText;
      type.prototype.fillText = function (this: CanvasRenderingContext2D, text: string, x: number, y: number) {
        const matrix = this.getTransform();
        drawn.push({
          text,
          x: x + matrix.e / matrix.a,
          y: y + matrix.f / matrix.d,
          width: this.measureText(text).width,
          align: this.textAlign,
        });
        original.call(this as never, text, x, y);
      };
    }
  });
}

/** Saves a screenshot through the toolbar and returns the picture size, its texts and the pixels of its graph. */
async function screenshot(page: Page) {
  const saved = async () => (await ipcLog(page)).filter((c) => c.command === 'save_screenshot').length;
  const count = await saved();
  await page.evaluate(() => ((window as unknown as { __drawn: unknown[] }).__drawn.length = 0));
  await button(page, 'Screenshot').click();
  await expect.poll(saved).toBe(count + 1);
  return page.evaluate(async () => {
    const w = window as unknown as { __ipcLog: { command: string; args: unknown }[]; __drawn: unknown[] };
    const bytes = w.__ipcLog.filter((c) => c.command === 'save_screenshot').at(-1)!.args as Uint8Array;
    const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);
    // Brightest saturated pixel in the middle of the picture: the intensity of the traces.
    const data = ctx.getImageData(0, bitmap.height * 0.15, bitmap.width, bitmap.height * 0.4).data;
    let trace = 0;
    let coloured = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
      if (Math.max(r, g, b) - Math.min(r, g, b) > 80) coloured += 1;
      if (r > 40 && g > 40 && b < g / 2) trace = Math.max(trace, g);
    }
    return {
      width: bitmap.width,
      height: bitmap.height,
      drawn: [...(w.__drawn as Drawn[])],
      trace,
      coloured,
      dpr: window.devicePixelRatio,
    };
  });
}

type Shot = Awaited<ReturnType<typeof screenshot>>;
const texts = (shot: Shot) => shot.drawn.map((d) => d.text);
const startsWith = (shot: Shot, prefix: string) => texts(shot).filter((t) => t.startsWith(prefix));

/** Picture with the label gutter: graph 880 x 704 at x = 88, 24 below it. */
function expectFftPicture(shot: Shot, frequencies: Tick[]): void {
  expect(shot.width).toBe(Math.round(992 * shot.dpr));
  const find = (text: string) => shot.drawn.find((d) => d.text === text)!;
  const levels = DBV.map((t) => find(t.text));
  const graphTop = levels[0]!.y;
  levels.forEach((label, i) => {
    expect(label.align).toBe('right');
    expect(label.x).toBeCloseTo(80, 0);
    expect(label.x - label.width).toBeGreaterThanOrEqual(0);
    expect(label.y).toBeCloseTo(graphTop + (i / 8) * 704, 0);
  });
  frequencies.forEach((tick) => {
    const label = find(tick.text);
    const shift = ['left', 'start'].includes(label.align) ? 0 : ['right', 'end'].includes(label.align) ? 1 : 0.5;
    const from = label.x - shift * label.width;
    expect(label.x).toBeCloseTo(88 + tick.at * 880, 0);
    expect(from).toBeGreaterThanOrEqual(87.5);
    expect(from + label.width).toBeLessThanOrEqual(968.5);
    expect(label.y - 7).toBeGreaterThanOrEqual(graphTop + 704);
    expect(label.y + 7).toBeLessThanOrEqual(graphTop + 704 + 24);
  });
}

const setUpTimeViewExtras = async (page: Page) => {
  await emit(page, 'display_changed', displayState({ revision: 5, interpolation: 'dots', automatic: false }));
  await page.keyboard.press('c');
  await expect(page.getByRole('slider', { name: /Cursor/ })).toHaveCount(4);
};

test.describe('#52 PNG screenshot', () => {
  test.beforeEach(({ page }) => recordCanvasText(page));

  for (const ratio of [1, 1.5, 2]) {
    test.describe(`pixel ratio ${ratio}`, () => {
      test.use({ deviceScaleFactor: ratio });
      test(`given FFT at pixel ratio ${ratio}, when a screenshot is saved, then the labels are outside the graph and no time view item is drawn`, async ({
        page,
      }) => {
        await open(page);
        await setUpTimeViewExtras(page);
        await button(page, /FFT/).click();
        await sendSpectrum(page);
        await expect(page.locator('.axis .label')).toHaveCount(15);
        await sendEdgeSpectrum(page);
        const shot = await screenshot(page);
        expectFftPicture(shot, FREQ);
        expect(startsWith(shot, 'Time  ')).toEqual([]);
        expect(startsWith(shot, 'Cursors')).toEqual([]);
        expect(texts(shot).filter((t) => /^(X1|X2|Y1|Y2|T)\b/.test(t))).toEqual([]);
        expect(startsWith(shot, 'Trigger  ')).toHaveLength(1);
      });
    });
  }

  test('given FFT without data, when a screenshot is saved, then it has level labels and no frequency label', async ({
    page,
  }) => {
    await open(page);
    await button(page, /FFT/).click();
    await sendSpectrum(page, DBV, []);
    await expect(page.locator('.axis[data-edge="left"] .label')).toHaveCount(9);
    await sendEdgeSpectrum(page);
    const shot = await screenshot(page);
    expect(texts(shot)).toContain('+10 dBV');
    expect(texts(shot).filter((t) => t.endsWith('Hz'))).toEqual([]);
  });

  test('given XY after cursors were set, when a screenshot is saved, then it has both scale tags and no time view item', async ({
    page,
  }) => {
    await open(page);
    await setUpTimeViewExtras(page);
    await button(page, 'XY').click();
    await expect(page.getByRole('img', { name: /XY display/ })).toBeVisible();
    const shot = await screenshot(page);
    expect(shot.width).toBe(928 * shot.dpr);
    expect(texts(shot).filter((t) => /^X\s+CH1/.test(t))).toHaveLength(1);
    expect(texts(shot).filter((t) => /^Y\s+CH2/.test(t))).toHaveLength(1);
    expect(startsWith(shot, 'Time  ')).toEqual([]);
    expect(startsWith(shot, 'Cursors')).toEqual([]);
    expect(texts(shot).filter((t) => /^(X1|X2|Y1|Y2|T)\b/.test(t))).toEqual([]);
    expect(shot.coloured).toBeGreaterThan(500);
  });

  test('given Yt with cursors, when a screenshot is saved after FFT, then it has the time items, µ units and no FFT label', async ({
    page,
  }) => {
    await open(page);
    await setUpTimeViewExtras(page);
    await button(page, /FFT/).click();
    await sendSpectrum(page);
    await sendEdgeSpectrum(page);
    await button(page, 'Yt').click();
    const base = instrumentState({ revision: 20 });
    await emit(page, 'instrument_changed', {
      ...base,
      horizontal: { ...base.horizontal, timePerDiv: { value: 2e-4, text: '200', unit: 'µs/div' } },
    });
    await expect(page.getByText('µs/div').first()).toBeVisible();
    const shot = await screenshot(page);
    expect(shot.width).toBe(928 * shot.dpr);
    expect(startsWith(shot, 'Time  200 µs/div')).toHaveLength(1);
    expect(startsWith(shot, 'Cursors')).toHaveLength(1);
    expect(texts(shot)).not.toContain('+10 dBV');
  });

  test('given a stopped then a disconnected scope, when screenshots are saved, then only the disconnected traces are dimmed', async ({
    page,
  }) => {
    await open(page);
    await emit(page, 'instrument_changed', instrumentState({ revision: 30, running: true }));
    const live = await screenshot(page);
    await emit(page, 'instrument_changed', instrumentState({ revision: 31, running: false }));
    await expect(page.getByRole('status', { name: 'Acquisition state' })).toContainText('Stop');
    const stopped = await screenshot(page);
    expect(texts(stopped)).toContain('Frozen');
    expect(stopped.trace).toBe(live.trace);
    await emit(page, 'connection_changed', connectionSnapshot({ revision: 2, state: 'disconnected', source: null }));
    await expect(page.getByText(/No scope found/).first()).toBeVisible();
    const gone = await screenshot(page);
    expect(texts(gone)).toContain('Frozen');
    expect(gone.trace).toBeLessThan(live.trace * 0.8);
  });
});

test.describe('#55 PNG header time line', () => {
  test.beforeEach(({ page }) => recordCanvasText(page));

  for (const [name, sampleRate, shown] of [
    ['a known sample rate', { value: 1.25e6, text: '1.25', unit: 'MS/s' }, '1.25 MS/s'],
    ['an unknown sample rate', null, '-'],
  ] as const) {
    test(`given ${name}, when a screenshot is saved from the Yt view, then the time line shows the status bar Fs and no Ts`, async ({
      page,
    }) => {
      await open(page);
      const base = instrumentState({ revision: 40 });
      await emit(page, 'instrument_changed', {
        ...base,
        horizontal: { ...base.horizontal, timePerDiv: { value: 2e-4, text: '200', unit: 'µs/div' } },
      });
      await emit(page, 'facts_changed', instrumentFacts({ revision: 40, sampleRate }));
      const status = page.locator('[data-region="status"] .v').first();
      await expect(status).toHaveText(shown);
      const shot = await screenshot(page);
      expect(startsWith(shot, 'Time  ')).toEqual([`Time  200 µs/div  Fs ${shown}`]);
      expect(texts(shot).filter((t) => /Ts |frame mode/.test(t))).toEqual([]);
    });
  }
});
