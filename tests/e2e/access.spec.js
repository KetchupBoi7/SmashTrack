/* Can everyone use it? Checks every screen in both themes. */
import AxeBuilder from '@axe-core/playwright';
import { addPlayers, court, expect, go, open, tab, test, win } from './helpers.js';

async function check(page, where) {
  await page.waitForTimeout(450);
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    // Things under the bar at the bottom count as too small, though you can scroll to them. The check below covers size.
    .disableRules(['target-size'])
    .analyze();
  expect(
    violations.map(
      (v) =>
        v.id +
        ': ' +
        v.nodes
          .map((n) => n.target.join(' '))
          .slice(0, 4)
          .join(' | ')
    ),
    where
  ).toEqual([]);
  // Nothing should be wider than the screen.
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(extra, where + ' is too wide').toBeLessThanOrEqual(0);
  // Anything you tap is at least 44 pixels each way.
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button, select, input:not([hidden])')]
      .map((el) => [el, el.getBoundingClientRect()])
      .filter(([el, r]) => r.width && el.checkVisibility() && (r.width < 43.5 || r.height < 43.5) && !el.closest('[inert]'))
      .map(([el, r]) => (el.getAttribute('aria-label') || el.textContent || el.className) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height))
  );
  expect(small, where + ' has small buttons').toEqual([]);
}

for (const theme of ['dark', 'light'])
  test('every screen is accessible in the ' + theme + ' theme', async ({ page }) => {
    test.slow();
    await open(page, { prefs: { theme } });
    await check(page, 'empty courts');
    await addPlayers(page);
    await check(page, 'players');
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await page.getByRole('checkbox').first().click();
    await check(page, 'selecting');
    await page.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('button', { name: /^Aroha, .*details$/ }).click();
    await check(page, 'player sheet');
    await page.getByRole('button', { name: 'Close' }).click();
    for (const sport of ['Squash', 'Table tennis', 'Badminton']) {
      await tab(page, 'Rules');
      await page.getByRole('button', { name: sport }).click();
      await check(page, 'rules ' + sport);
      await go(page, 'Courts');
      await expect(page.locator('.toolbar')).toBeVisible();
      if (await page.getByRole('button', { name: 'Fill the courts' }).isVisible()) {
        await check(page, 'ready courts');
        await page.getByRole('button', { name: 'Fill the courts' }).click();
      }
      await check(page, 'courts ' + sport);
      await go(page, 'Session');
    }
    await tab(page, 'Save');
    await check(page, 'saving');
    await go(page, 'Courts');
    await court(page, 1).locator('.half.live').first().click();
    await check(page, 'score sheet');
    await page.getByRole('button', { name: 'Another score' }).click();
    await check(page, 'typed score');
    await page.getByRole('button', { name: 'Close' }).click();
    await win(page, 1, 'a', 12);
    await check(page, 'finished court');
    await page.getByRole('button', { name: 'Swap players' }).first().click();
    await page.locator('.nm.pick').first().click();
    await check(page, 'swapping');
    await page.getByRole('button', { name: 'Done' }).click();
    for (const v of ['Standings', 'History']) {
      await go(page, v);
      await check(page, v);
    }
    await page.keyboard.press('5');
    await check(page, 'scoreboard');
    await page.keyboard.press('6');
    await check(page, 'about');
    await page.getByRole('button', { name: 'Settings' }).click();
    await check(page, 'settings');
    await page.getByRole('button', { name: 'Automatic backups' }).click();
    await check(page, 'backups');
    await page.goto('./?tv');
    await check(page, 'TV');
  });

test('competitions are accessible', async ({ page }) => {
  await open(page);
  await addPlayers(page);
  await tab(page, 'Rules');
  await page.locator('.style', { hasText: 'Tournament' }).click();
  await check(page, 'tournament rules');
  await go(page, 'Courts');
  await page.getByRole('button', { name: 'Start tournament' }).click();
  await win(page, 1, 'a', 10);
  await check(page, 'draw');
});

test('the welcome and other pages are accessible', async ({ page }) => {
  await page.goto('./');
  await check(page, 'welcome');
  await page.goto('./privacy.html');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test('it fits a very small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page);
  await addPlayers(page, ['Bartholomew Featherstonehaugh', 'Christabella Montgomery-Smythe', 'Wolfeschlegelsteinhausen', 'Al', 'Bo', 'Cy', 'Di', 'Ed', 'Flo']);
  await go(page, 'Courts');
  await page.getByRole('button', { name: 'Fill the courts' }).click();
  await check(page, 'courts');
  await win(page, 1, 'a', 19);
  await check(page, 'result');
  for (const v of ['Session', 'Standings', 'History', 'Score']) {
    await page.getByRole('navigation').getByRole('button', { name: v, exact: true }).click();
    await check(page, v);
  }
});

test('it works with only a keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile);
  await open(page);
  await addPlayers(page, ['A', 'B', 'C', 'D']);
  await go(page, 'Courts');
  await page.keyboard.press('g');
  await expect(court(page, 1)).toHaveClass(/live/);
  await court(page, 1).locator('.half.live').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(court(page, 1).locator('.half.live').first()).toBeFocused();
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await page.getByRole('button', { name: '7', exact: true }).focus();
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'Save 21–7' }).focus();
  await page.keyboard.press('Enter');
  await expect(court(page, 1)).toContainText('21');
  await page.keyboard.press('u');
  await expect(court(page, 1)).toHaveClass(/live/);
});

test('without JavaScript it says so', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto('http://localhost:4173/SmashTrack/');
  await expect(page.getByRole('heading', { name: 'SmashTrack needs JavaScript' })).toBeVisible();
});
