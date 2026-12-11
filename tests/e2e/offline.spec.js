/* Installing for offline use, and moving to a new version cleanly. */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NAMES, expect, test } from './helpers.js';
import { serve } from './server.js';

let dir;
let site;
test.beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'smashtrack-'));
  cpSync('dist', dir, { recursive: true });
  site = await serve(dir);
});
test.afterEach(() => {
  site.close();
  rmSync(dir, { recursive: true, force: true });
});
/** What a deploy does: new files, so a new version of the offline copy. */
function deploy(marker) {
  const sw = join(dir, 'sw.js');
  writeFileSync(sw, readFileSync(sw, 'utf8').replace(/const VERSION = '([^']+)'/, "const VERSION = '$1" + marker + "'"));
  const page = join(dir, 'index.html');
  writeFileSync(page, readFileSync(page, 'utf8').replace('<title>', '<title>' + marker + ' '));
}
const ready = (page) => page.evaluate(() => navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller));

test('a new version waits until the person says to switch', async ({ page }) => {
  await page.goto(site.url);
  await page.getByRole('button', { name: 'Add your players' }).click();
  await page.getByLabel('Add players').fill(NAMES.join(','));
  await page.getByLabel('Add players').press('Enter');
  await expect.poll(() => ready(page)).toBe(true);

  deploy('NEW');
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
  const note = page.locator('#toasts').getByText('A new version is ready');
  await expect(note).toBeVisible();
  // Nothing changes by itself in the middle of a session.
  await expect(page).not.toHaveTitle(/^NEW/);
  await page.locator('#toasts').getByRole('button', { name: 'Refresh' }).click();
  await expect(page).toHaveTitle(/^NEW/);
  await expect(page.getByText('10 of 10 here')).toBeVisible();
  // Only the new offline copy is kept.
  expect(await page.evaluate(() => caches.keys())).toEqual([expect.stringMatching(/^smashtrack-v1-.*NEW$/)]);
});

test('it opens with no connection at all', async ({ page, context }) => {
  await page.goto(site.url);
  await expect.poll(() => ready(page)).toBe(true);
  site.close();
  await context.setOffline(true);
  for (const path of ['', 'index.html', '?tv', 'privacy.html', 'manifest.webmanifest', 'icon-192.png']) {
    const res = await page.goto(site.url + path);
    expect(res.ok(), path).toBe(true);
  }
  await page.goto(site.url);
  await expect(page.getByRole('button', { name: 'Add your players' })).toBeVisible();
});
