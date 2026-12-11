import { readFileSync } from 'node:fs';
import { test as base, expect } from '@playwright/test';

export { expect };
export const NAMES = ['Aroha', 'Ben', 'Chloe', 'Daniel', 'Ella', 'Finn', 'Grace', 'Hemi', 'Isla', 'Jack'];
export const fixture = (name) => readFileSync(new URL('../fixtures/' + name + '.json', import.meta.url), 'utf8');

/** Every test also fails if the page logs an error. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.stack));
    await use(page);
    expect(errors, 'console errors').toEqual([]);
  }
});

/** Opens the app with something already saved in the browser. */
export async function open(page, { saved = null, prefs = null, path = './' } = {}) {
  // Only the first time, so that reloading the page keeps what it saved itself.
  await page.addInitScript(
    ([d, p]) => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = '1';
      if (d) localStorage.setItem('ashs.smashtrack.v1', d);
      if (p) localStorage.setItem('ashs.smashtrack.prefs', JSON.stringify(p));
      localStorage.setItem('ashs.smashtrack.welcome', '1');
    },
    [saved, prefs]
  );
  await page.goto(path);
}
export const go = (page, name) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click();
export async function addPlayers(page, names = NAMES) {
  await go(page, 'Session');
  await page.getByLabel('Add players').fill(names.join(', '));
  await page.getByLabel('Add players').press('Enter');
}
export const court = (page, n) => page.locator('.court').nth(n - 1);
/** The tab of Session that a phone shows; a computer shows everything. */
export async function tab(page, name) {
  const b = page.getByRole('group', { name: 'Part of the session' }).getByRole('button', { name });
  if (await b.isVisible()) await b.click();
}
export const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ashs.smashtrack.v1')));
export async function win(page, n, side, points) {
  await court(page, n)
    .locator('.half.live')
    .nth(side === 'a' ? 0 : 1)
    .click();
  if (points != null)
    await page
      .getByRole('group', { name: /How many points/ })
      .getByRole('button', { name: String(points), exact: true })
      .click();
  await page.getByRole('button', { name: /^Save/ }).click();
}
