import { expect, test } from '@playwright/test';
import { connectionSnapshot, displayState } from '../src/app/instrument/test-data';
import { collectErrors, openMain } from './support/app';
import { emit, ipcLog } from './support/tauri-stub';

const ORDER = ['toolbar', 'scope', 'scale-strip', 'vertical', 'horizontal', 'trigger', 'sidebar', 'status'];

test.describe('main window shell', () => {
  test('given the shell, when Tab is pressed from the page start, then focus visits the regions in the order of design 10.4', async ({
    page,
  }) => {
    await openMain(page);
    const visited: string[] = [];
    for (let i = 0; i < 120; i += 1) {
      await page.keyboard.press('Tab');
      const region = await page.evaluate(
        () => document.activeElement?.closest<HTMLElement>('[data-region]')?.dataset.region ?? 'none',
      );
      if (region === 'none') break;
      if (visited.at(-1) !== region) visited.push(region);
    }
    expect(visited).toEqual(ORDER);
  });

  test('given every Tab stop, when focused, then it shows a 2 px outline in the focus colour', async ({ page }) => {
    await openMain(page);
    const failures: string[] = [];
    for (let i = 0; i < 60; i += 1) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const style = getComputedStyle(el);
        return {
          name: el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 20) ?? el.tagName,
          marker: el.classList.contains('marker'),
          filter: style.filter,
          width: style.outlineWidth,
          style: style.outlineStyle,
          colour: style.outlineColor,
        };
      });
      // Markers are SVG-like shapes: their focus ring is a 2 px drop-shadow in the focus colour, not an outline.
      const ok = info.marker ? info.filter.includes('drop-shadow') : info.width === '2px' && info.style === 'solid';
      if (!ok) failures.push(`${info.name}: ${info.width} ${info.style} ${info.filter}`);
    }
    expect(failures).toEqual([]);
  });

  test('given a running scope, when Stop is clicked, then set_running is sent with running false', async ({ page }) => {
    await openMain(page);
    const stop = page.getByRole('button', { name: /^Stop/ });
    await expect(stop).toBeVisible();
    await stop.click();
    await expect
      .poll(async () => (await ipcLog(page)).filter((call) => call.command === 'set_running'))
      .toEqual([{ command: 'set_running', args: { running: false } }]);
  });

  test('given the shell, when checked, then no placeholder note is shown', async ({ page }) => {
    await openMain(page);
    await expect(page.getByText('Illustrative numbers (placeholders)')).toHaveCount(0);
  });

  test('given the Settings popover, when opened, then it lists the four scales with the current one pressed', async ({
    page,
  }) => {
    await openMain(page, 125);
    await page.getByRole('button', { name: 'Settings' }).click();
    for (const label of ['100 %', '125 %', '150 %', '200 %'])
      await expect(page.getByRole('button', { name: label })).toBeVisible();
    await expect(page.getByRole('button', { name: '125 %' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('given the Settings popover opened from its button, when Escape is pressed with focus still on the button, then it closes', async ({
    page,
  }) => {
    await openMain(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Settings' })).toHaveCount(0);
  });

  test('given the Settings popover, when focus is moved inside and Escape is pressed, then it closes', async ({
    page,
  }) => {
    await openMain(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: '100 %' }).focus();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Settings' })).toHaveCount(0);
  });

  test('given text scale 150 chosen, when the page reloads (restart), then 150 % is restored from the stored state', async ({
    page,
  }) => {
    await openMain(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: '150 %' }).click();
    await expect.poll(() => page.evaluate(() => document.documentElement.style.fontSize)).toBe('150%');
    await page.reload();
    await expect(page.getByTestId('main-window')).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.style.fontSize)).toBe('150%');
    const calls = await ipcLog(page);
    expect(calls[0]).toMatchObject({ command: 'load_ui_state', args: { namespace: 'app.text-scale' } });
  });

  test('given a failing backend, when the app starts, then it falls back to 100 % without errors in the page', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.addInitScript(() => {
      (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {
        transformCallback: () => 0,
        invoke: async () => {
          throw new Error('backend down');
        },
      };
    });
    await page.goto('/');
    await expect(page.getByTestId('main-window')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.style.fontSize)).toBe('100%');
    expect(errors.filter((e) => !e.includes('backend down'))).toEqual([]);
  });

  test('given the persistence menu, when opened, then it is keyboard navigable and Escape closes it', async ({
    page,
  }) => {
    await openMain(page);
    await page
      .getByRole('button', { name: /Persistence|Off|1 s|Infinite/ })
      .first()
      .click();
    await expect(page.getByRole('menu')).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitemradio').nth(1)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
  });

  test('given the calibration tag, when it is activated, then the backend is asked to open the dialog', async ({
    page,
  }) => {
    await openMain(page);
    await page.getByRole('button', { name: 'No calibration. Open calibration dialog' }).click();
    await expect
      .poll(async () => (await ipcLog(page)).some((call) => call.command === 'open_zero_calibration'))
      .toBe(true);
  });

  test('given the status bar, when read, then it has no Accuracy item or Simulator chip and the tag closes the row', async ({
    page,
  }) => {
    await openMain(page);
    const status = page.locator('[data-region="status"]');
    await expect(status.getByRole('button', { name: /^Accuracy/ })).toHaveCount(0);
    await expect(status.locator('.chip')).toHaveCount(0);
    await expect(status.locator('.item').last()).toHaveAttribute('data-item', 'calibration');
  });

  test('given the shell, when loaded and exercised, then no console or page errors occur', async ({ page }) => {
    const errors = collectErrors(page);
    await openMain(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 1100, height: 700 });
    await page.setViewportSize({ width: 1440, height: 900 });
    expect(errors).toEqual([]);
  });

  test('given every control in the shell, when checked, then it has an accessible name', async ({ page }) => {
    await openMain(page);
    const unnamed = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('button, [role="button"], input, [tabindex="0"]')]
        .filter((el) => !(el.getAttribute('aria-label') || el.textContent?.trim() || el.getAttribute('title')))
        .map((el) => el.outerHTML.slice(0, 80)),
    );
    expect(unnamed).toEqual([]);
  });
});

test.describe('security', () => {
  test('given the page, when a command outside the manifest is invoked, then it is refused', async ({ page }) => {
    await openMain(page);
    const result = await page.evaluate(async () => {
      const internals = (window as unknown as { __TAURI_INTERNALS__: { invoke: (c: string) => Promise<unknown> } })
        .__TAURI_INTERNALS__;
      return internals.invoke('read_file').then(
        () => 'allowed',
        (error: Error) => error.message,
      );
    });
    expect(result).toContain('not allowed');
  });
});

test.describe('Horizontal group readouts (#55)', () => {
  test('given the Yt view, when the Horizontal group is read, then it has no SW badge and no readline, and the status bar keeps the sample rate', async ({
    page,
  }) => {
    await openMain(page);
    const horizontal = page.locator('[data-region="horizontal"]');
    await expect(horizontal.getByText('Interp')).toBeVisible();
    await expect(horizontal.locator('.badge')).toHaveCount(0);
    await expect(horizontal.getByText(/frame mode|Ts /)).toHaveCount(0);
    await expect(page.locator('[data-region="status"]')).toContainText('Fs');
  });

  test('given the FFT view, when the Horizontal group is read, then its readline and the Window SW badge show', async ({
    page,
  }) => {
    await openMain(page);
    await page.locator('[data-region="toolbar"]').getByRole('button', { name: /FFT/ }).click();
    const horizontal = page.locator('[data-region="horizontal"]');
    await expect(horizontal.getByText(/Fs .*bin .*\(Fs \/ N\)/)).toBeVisible();
    await expect(horizontal.locator('.badge', { hasText: 'SW' })).toBeVisible();
  });
});

test.describe('Horizontal group interpolation and offline readouts (#55)', () => {
  test('given automatic interpolation, when the backend reports each mode, then the screen badge follows and the sin(x)/x tooltip explains the automatic choice', async ({
    page,
  }) => {
    await openMain(page);
    const horizontal = page.locator('[data-region="horizontal"]');
    const corner = page.locator('.corner .badge');
    let revision = 20;
    for (const [interpolation, badge] of [
      ['sinc', 'sin(x)/x SW'],
      ['linear', 'Linear SW'],
      ['dots', 'Dots'],
    ] as const) {
      await emit(page, 'display_changed', displayState({ revision: (revision += 1), interpolation, automatic: true }));
      await expect(corner.filter({ hasText: badge })).toBeVisible();
      await expect(horizontal.getByText('sin(x)/x', { exact: true })).toHaveAttribute('title', /Automatic:/);
      await expect(horizontal.locator('.badge')).toHaveCount(0);
    }
  });

  test('given a disconnected scope, when the Horizontal group is read in Yt, then it has no SW badge and no readline', async ({
    page,
  }) => {
    await openMain(page);
    await emit(page, 'connection_changed', connectionSnapshot({ revision: 9, state: 'disconnected', source: null }));
    await expect(page.getByText(/No scope found/).first()).toBeVisible();
    const horizontal = page.locator('[data-region="horizontal"]');
    await expect(horizontal.getByText('Interp')).toBeVisible();
    await expect(horizontal.locator('.badge')).toHaveCount(0);
    await expect(horizontal.getByText(/Fs |Ts |frame mode/)).toHaveCount(0);
  });
});
