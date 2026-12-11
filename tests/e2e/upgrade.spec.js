/* Sessions saved by SmashTrack 0.9, and saves that have gone wrong. */
import { expect, fixture, go, open, saved, test } from './helpers.js';

for (const name of ['casual', 'kotc', 'league', 'tournament'])
  test('a ' + name + ' session from 0.9 carries on', async ({ page }) => {
    const raw = fixture('v0.9-' + name);
    const old = JSON.parse(raw);
    await open(page, { saved: raw });
    await expect(page.locator('.court')).toHaveCount(old.courts.length);
    const now = await saved(page);
    expect(now.players.map((p) => [p.name, p.games, p.wins])).toEqual(old.players.map((p) => [p.name, p.games, p.wins]));
    expect(now.hist).toHaveLength(old.hist.length);
    expect(await page.evaluate(() => localStorage.getItem('ashs.smashtrack.v1.pre2'))).toBe(raw);
    for (const v of ['Session', 'Standings', 'History']) await go(page, v);
    await expect(page.locator('.match')).toHaveCount(old.hist.length);
  });

test('a damaged save does not break the app', async ({ page }) => {
  await open(page, { saved: '{"players":[{"id":' });
  await expect(page.locator('#toasts')).toContainText('could not be opened');
  await go(page, 'Session');
  await expect(page.getByLabel('Add players')).toBeVisible();
});

test('the app still runs when the browser blocks saving', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('blocked');
      }
    });
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Add your players' }).click();
  await expect(page.getByRole('alert')).toContainText('blocking saves');
});

test('two tabs stay in step', async ({ page, context }) => {
  await open(page, { saved: fixture('v0.9-casual') });
  const other = await context.newPage();
  await other.goto('./');
  await go(other, 'Session');
  await other.getByLabel('Add players').fill('Newcomer');
  await other.keyboard.press('Enter');
  await go(page, 'Session');
  await expect(page.getByText('Newcomer')).toBeVisible();
});
