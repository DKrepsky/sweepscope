import { expect, type Page } from '@playwright/test';
import { stubTauri, type StubOptions } from './tauri-stub';

/** Opens the main window with the IPC stub. */
export async function openMain(page: Page, options: StubOptions = {}): Promise<void> {
  await stubTauri(page, undefined, options);
  await page.goto('/');
  await expect(page.getByTestId('main-window')).toBeVisible();
}

export async function openGallery(page: Page): Promise<void> {
  await page.goto('/gallery.html');
  await expect(page.getByTestId('gallery')).toBeVisible();
}

export const shell = (page: Page) => page.getByTestId('main-window');

export async function tiers(page: Page): Promise<{ width: string | null; height: string | null }> {
  const element = shell(page);
  return {
    width: await element.getAttribute('data-width-tier'),
    height: await element.getAttribute('data-height-tier'),
  };
}

export async function box(page: Page, selector: string) {
  const found = await page.locator(selector).first().boundingBox();
  if (!found) throw new Error(`No box for ${selector}`);
  return found;
}

export const SCOPE_SCREEN = '[aria-label="Scope screen"]';

/** Collects console errors and uncaught page errors. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}
