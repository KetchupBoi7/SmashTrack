import { addPlayers, court, expect, go, open, saved, tab, test } from './helpers.js';

test('scoring a match live saves the result', async ({ page }) => {
  await open(page);
  await addPlayers(page);
  await tab(page, 'Rules');
  await page.getByRole('group', { name: 'Points in a game' }).getByRole('button', { name: '11' }).click();
  await go(page, 'Courts');
  await page.getByRole('button', { name: 'Fill the courts' }).click();
  await court(page, 1)
    .getByRole('button', { name: /^More for/ })
    .click();
  await page.getByRole('button', { name: 'Score it live' }).click();
  const a = page.getByRole('button', { name: /^Point to Aroha & Ben/ });
  for (let i = 0; i < 10; i++) await a.click();
  await expect(page.locator('.sb-flag')).toBeVisible();
  await a.click();
  await expect(page.locator('.sb-flag')).toHaveText('Wins the match');
  await a.click();
  await expect(page.locator('.sb-num').first()).toHaveText('11');
  await page.getByRole('button', { name: 'Swap sides' }).click();
  await page.getByRole('button', { name: 'Save result' }).click();
  await expect(court(page, 1)).toHaveClass(/done/);
  const [h] = (await saved(page)).hist;
  expect([h.w, h.sc]).toEqual([['Aroha', 'Ben'], [[11, 0]]]);
});

test('shortcut keys score only on the scoreboard', async ({ page }) => {
  await open(page);
  await page.keyboard.press('a');
  expect((await saved(page))?.sb?.a ?? 0).toBe(0);
  await page.keyboard.press('5');
  await expect(page.getByRole('heading', { name: 'Scoreboard' })).toBeAttached();
  for (const k of ['a', 'a', 'b', 'z']) await page.keyboard.press(k);
  await expect(page.locator('.sb-num').first()).toHaveText('2');
  await expect(page.locator('.sb-num').nth(1)).toHaveText('0');
  await page.getByLabel('Name of side A').fill('Abba');
  await expect(page.locator('.sb-num').first()).toHaveText('2');
});

test('a shortcut can be changed', async ({ page }) => {
  await open(page);
  await page.keyboard.press('6');
  await page.getByRole('button', { name: /^Change the key for go to history/ }).click();
  await page.keyboard.press('1');
  await expect(page.locator('.keys')).toBeVisible();
  await page.keyboard.press('h');
  await page.keyboard.press('h');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('History');
});

test('TV mode follows the main screen', async ({ page, context }) => {
  await open(page);
  await addPlayers(page);
  await go(page, 'Courts');
  const tv = await context.newPage();
  await tv.goto('./?tv');
  await expect(tv.locator('.tv-list li')).toHaveCount(10);
  await page.getByRole('button', { name: 'Fill the courts' }).click();
  await expect(tv.locator('.court.live')).toHaveCount(2);
  await page.getByRole('button', { name: 'Start the clock' }).click();
  await expect(tv.getByRole('timer')).toHaveText(/^11:5\d$/);
  const view = tv.viewportSize();
  expect(await tv.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(view.width);
});
