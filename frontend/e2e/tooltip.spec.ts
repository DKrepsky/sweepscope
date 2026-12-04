import { expect, test, type Locator, type Page } from '@playwright/test';
import { instrumentState } from '../src/app/instrument/test-data';
import { openGallery, openMain } from './support/app';
import { emit, type StubOptions } from './support/tauri-stub';

/** The views that switch the scope to FFT or XY acknowledge their commands (the stub refuses the rest). */
const VIEW_COMMANDS: StubOptions = {
  commands: Object.fromEntries(
    ['set_spectrum', 'set_math', 'open_spectrum_stream', 'close_spectrum_stream', 'set_persistence'].map((name) => [
      name,
      { result: null },
    ]),
  ),
};

/** The one tooltip the window draws (ui/Tooltip, #66). */
const tips = (page: Page) => page.getByRole('tooltip');

/** The control a `[data-tooltip]` host wraps: the host itself has no box. */
const controlOf = (host: Locator) => host.locator('xpath=./*[1]');

async function selectView(page: Page, view: 'Yt' | 'XY' | 'FFT'): Promise<void> {
  await page
    .getByRole('button', { name: new RegExp(`^${view}(\\s|$)`) })
    .first()
    .click();
}

/** The window scrolls by no more than the viewport: a tooltip never adds a scrollbar. */
async function expectNoScrollbar(page: Page): Promise<void> {
  const scroll = await page.evaluate(() => ({
    overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    overflowY: document.documentElement.scrollHeight - document.documentElement.clientHeight,
  }));
  expect(scroll).toEqual({ overflowX: 0, overflowY: 0 });
}

async function expectInsideWindow(page: Page, box: { x: number; y: number; width: number; height: number }) {
  const viewport = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
}

/** Dock tabs that exist at this size (the tabbed dock at 1024 wide, all groups at 1920). */
async function visibleDockTabs(page: Page): Promise<string[]> {
  const names = ['Vertical', 'Horizontal', 'Trigger'];
  const shown: string[] = [];
  for (const name of names) {
    if (await page.getByRole('button', { name, exact: true }).first().isVisible()) shown.push(name);
  }
  return shown;
}

/** Hovers every visible `[data-tooltip]` control of the current state and checks its one tooltip. */
async function hoverEveryHint(page: Page): Promise<number> {
  const hosts = page.locator('[data-tooltip]');
  const count = await hosts.count();
  let checked = 0;
  for (let i = 0; i < count; i += 1) {
    const control = controlOf(hosts.nth(i));
    if (!(await control.isVisible())) continue;
    const label = `${i} ${(await control.textContent())?.trim() ?? ''}`;
    await control.hover();
    await expect(tips(page), `one tooltip for hint ${label}`).toHaveCount(1);
    const box = await tips(page).boundingBox();
    expect(box, `hint ${label} has a box`).not.toBeNull();
    await expectInsideWindow(page, box!);
    await expectNoScrollbar(page);
    await page.mouse.move(0, 0);
    await expect(tips(page), `hidden after hint ${label}`).toHaveCount(0);
    checked += 1;
  }
  return checked;
}

for (const [width, height] of [
  [1024, 720],
  [1920, 1080],
] as const) {
  test.describe(`tooltips at ${width} x ${height}`, () => {
    test.use({ viewport: { width, height } });

    for (const view of ['Yt', 'XY', 'FFT'] as const) {
      test(`given the ${view} view, when every hint control is hovered, then exactly one tooltip shows, inside the window, and no scrollbar appears`, async ({
        page,
      }) => {
        test.setTimeout(180_000);
        await openMain(page, VIEW_COMMANDS);
        await selectView(page, view);
        let checked = await hoverEveryHint(page);
        for (const tab of await visibleDockTabs(page)) {
          await page.getByRole('button', { name: tab, exact: true }).first().click();
          checked += await hoverEveryHint(page);
        }
        expect(checked).toBeGreaterThan(0);
      });
    }

    test('given the Yt, XY and FFT views and their dock tabs, when the DOM is read, then no element has a title attribute', async ({
      page,
    }) => {
      await openMain(page);
      for (const view of ['Yt', 'XY', 'FFT'] as const) {
        await selectView(page, view);
        expect(await page.locator('[title]').count()).toBe(0);
        for (const tab of await visibleDockTabs(page)) {
          await page.getByRole('button', { name: tab, exact: true }).first().click();
          expect(await page.locator('[title]').count(), `${view} ${tab}`).toBe(0);
        }
      }
    });
  });
}

test.describe('tooltips in the Math row', () => {
  test.use({ viewport: { width: 1024, height: 720 } });

  /** The Math row is blocked by the vertical controls: their reason is the Math toggle's hint. */
  async function blockMathWithReason(page: Page, reason: string): Promise<void> {
    const base = instrumentState({ revision: 50 });
    await emit(page, 'instrument_changed', {
      ...base,
      controls: { ...base.controls, vertical: { enabled: false, reason } },
    });
  }

  async function hoverMathToggle(page: Page) {
    const tabs = page.getByRole('group', { name: 'Channel tabs' });
    if (await tabs.isVisible()) await tabs.getByRole('button', { name: 'M', exact: true }).click();
    const toggle = controlOf(page.locator('[data-math] [data-tooltip]').first());
    const control = (await toggle.boundingBox())!;
    await toggle.hover();
    await expect(tips(page)).toHaveCount(1);
    const box = (await tips(page).boundingBox())!;
    return { control, box };
  }

  test('given the Math row at 1024 x 720 and a short reason, when its toggle is hovered, then the tooltip is below the control inside the window', async ({
    page,
  }) => {
    await openMain(page);
    const { control, box } = await hoverMathToggle(page);
    await expectInsideWindow(page, box);
    expect(box.y).toBeGreaterThanOrEqual(control.y + control.height);
  });

  test('given the Math row at 1024 x 720 and a reason too long for below, when its toggle is hovered, then the tooltip flips above the control inside the window', async ({
    page,
  }) => {
    await openMain(page);
    await blockMathWithReason(
      page,
      'Vertical controls need a connected device with a waveform. Connect one, or open a recording, to change the Math row scale.',
    );
    const { control, box } = await hoverMathToggle(page);
    await expectInsideWindow(page, box);
    expect(box.y + box.height).toBeLessThanOrEqual(control.y);
  });
});

test.describe('number field widths', () => {
  test.use({ viewport: { width: 1024, height: 720 } });

  test('given the main window loaded with its fields rendered disabled and then enabled, when the Vertical rows are hidden and shown, then no field changes width', async ({
    page,
  }) => {
    await openMain(page);
    const tab = page.getByRole('group', { name: 'Dock groups' }).getByRole('button', { name: 'Vertical', exact: true });
    if (await tab.isVisible()) await tab.click();
    const widths = () =>
      page.locator('.rows .nf').evaluateAll((fields) => fields.map((f) => f.getBoundingClientRect().width));
    const before = await widths();
    expect(before.length).toBeGreaterThan(0);
    await page.locator('.rows').evaluate((rows) => {
      (rows as HTMLElement).style.display = 'none';
      void (rows as HTMLElement).offsetWidth;
      (rows as HTMLElement).style.display = '';
    });
    expect(await widths()).toEqual(before);
  });
});

test.describe('tooltips in the status bar', () => {
  test.use({ viewport: { width: 1024, height: 720 } });

  test('given the calibration tag at 1024 x 720, when it is hovered, then its details tip is 21rem wide as on main', async ({
    page,
  }) => {
    await openMain(page);
    const tag = page.locator('[data-region="status"] .caltag').first();
    await tag.hover();
    await expect(tips(page)).toHaveCount(1);
    const box = (await tips(page).boundingBox())!;
    const rem = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
    expect(box.width).toBeCloseTo(21 * rem, 0);
  });
});

test.describe('tooltips over other layers', () => {
  test('given the Menu in the gallery with a disabled item, when that item is hovered, then its tooltip is in the top layer above the menu', async ({
    page,
  }, testInfo) => {
    await openGallery(page);
    const section = page.locator('[data-component="Menu"]');
    await section.getByRole('button', { name: 'Open menu' }).click();
    const disabled = page.getByRole('menuitem').filter({ hasText: 'Add Y cursor here' });
    await disabled.hover();
    await expect(tips(page)).toHaveText('No waveform');
    expect(await tips(page).evaluate((el) => el.matches(':popover-open'))).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('menu-tooltip.png') });
  });
});
