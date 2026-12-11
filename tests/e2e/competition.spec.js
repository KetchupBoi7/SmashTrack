import { NAMES, addPlayers, court, expect, go, open, saved, tab, test } from './helpers.js';

async function start(page, style, names = NAMES) {
  await open(page);
  await addPlayers(page, names);
  await tab(page, 'Rules');
  await page.getByRole('switch', { name: 'Ask for the score' }).click();
  await page.locator('.style', { hasText: style }).click();
  await go(page, 'Courts');
}
/** Keeps filling courts and tapping the first side until nothing is left. */
async function playOn(page, limit = 40) {
  const fill = page.locator('[data-c=fill]');
  for (let i = 0; i < limit; i++) {
    if (await page.locator('.champ').count()) return i;
    const live = page.locator('.half.live');
    if (await live.count()) await live.first().click();
    else await fill.click();
    await page.waitForTimeout(40);
  }
  return limit;
}

test('a tournament runs to a champion', async ({ page }) => {
  await start(page, 'Tournament');
  await page.getByRole('button', { name: 'Start tournament' }).click();
  await expect(page.getByRole('heading', { name: 'The draw' })).toBeVisible();
  await playOn(page);
  await expect(page.locator('.champ')).toContainText('won the tournament');
  await page.getByRole('button', { name: 'Start another tournament' }).click();
  expect((await saved(page)).comp).toBeNull();
});

test('a wrong result in a tournament can be corrected', async ({ page }) => {
  await start(page, 'Tournament', NAMES.slice(0, 8));
  await page.getByRole('button', { name: 'Start tournament' }).click();
  await court(page, 1).locator('.half.live').first().click();
  const loser = (await court(page, 1).locator('.half.lost .nm').allTextContents()).join(' & ');
  await court(page, 1)
    .getByRole('button', { name: /^Fix the result/ })
    .click();
  await page.locator('.who', { hasText: loser }).click();
  await page.getByRole('button', { name: /^Save/ }).click();
  await expect(page.locator('.tie .through').first()).toContainText(loser);
});

test('a league fills its table', async ({ page }) => {
  await start(page, 'League', NAMES.slice(0, 8));
  await page.getByRole('button', { name: 'Start league' }).click();
  await playOn(page);
  await expect(page.locator('.champ')).toContainText('won the league');
  const rows = page.locator('.panel', { hasText: 'League table' }).locator('tbody tr');
  await expect(rows).toHaveCount(4);
  for (let i = 0; i < 4; i++) await expect(rows.nth(i).locator('td').nth(1)).toHaveText('3');
});

test('winners stay on in King of the Court', async ({ page }) => {
  await start(page, 'King of the Court');
  await page.getByRole('button', { name: 'Fill the courts' }).click();
  const winners = await court(page, 1).locator('.half').first().locator('.nm').allTextContents();
  await court(page, 1).locator('.half.live').first().click();
  await page.locator('[data-c=fill], [data-c=fillOne]').first().click();
  await expect(court(page, 1)).toContainText(winners[0]);
  await expect(court(page, 1)).toContainText(winners[1]);
});

test('changing play style does not quietly wipe matches on court', async ({ page }) => {
  await open(page);
  await addPlayers(page);
  await go(page, 'Courts');
  await page.getByRole('button', { name: 'Fill the courts' }).click();
  await go(page, 'Session');
  await tab(page, 'Rules');
  await page.locator('.style', { hasText: 'Tournament' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await go(page, 'Courts');
  await expect(page.locator('.court.live')).toHaveCount(2);
});
