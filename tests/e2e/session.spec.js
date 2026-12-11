import { NAMES, addPlayers, court, expect, go, open, saved, tab, test, win } from './helpers.js';

test('a whole session: add players, fill courts, run the clock, score, refresh, go offline', async ({ page, context }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Everyone gets a fair go on court');
  await page.getByRole('button', { name: 'Add your players' }).click();
  await expect(page.getByLabel('Add players')).toBeFocused();
  await addPlayers(page);
  await expect(page.getByText('10 of 10 here')).toBeVisible();

  await go(page, 'Courts');
  await page.getByRole('button', { name: 'Fill the courts' }).click();
  await expect(page.locator('.court.live')).toHaveCount(2);
  await expect(page.locator('.queue .wait')).toHaveCount(2);

  await page.getByRole('button', { name: 'Start the clock' }).click();
  await expect(page.getByRole('timer')).toHaveText(/^11:5\d$/);

  await win(page, 1, 'a', 18);
  await expect(court(page, 1)).toHaveClass(/done/);
  await expect(court(page, 1)).toContainText('Won');
  await expect(page.locator('#toasts')).toContainText('won 21–18');

  await go(page, 'Standings');
  const top = page.locator('tbody tr').first();
  await expect(top).toContainText('Aroha');
  await expect(top).toContainText('+3');

  // Everything is still there after a refresh, and the clock never stopped.
  await page.reload();
  await expect(page.locator('tbody tr').first()).toContainText('Aroha');
  await go(page, 'Courts');
  await expect(page.getByRole('timer')).toHaveText(/^11:[45]\d$/);
  await expect(page.locator('.court.live')).toHaveCount(1);

  // And with no internet at all.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.court.live')).toHaveCount(1);
  await win(page, 2, 'b', 9);
  await go(page, 'History');
  await expect(page.locator('.match')).toHaveCount(2);
  await page.reload();
  await expect(page.locator('.match')).toHaveCount(2);
  await page.goto('./privacy.html');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy and terms');
});

test('the welcome shows once only', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Add your players' }).click();
  await page.reload();
  await expect(page.getByLabel('Add players')).toBeVisible();
});

test('one court can be refilled without touching the others', async ({ page }) => {
  await open(page);
  await addPlayers(page);
  await go(page, 'Courts');
  await page.getByRole('button', { name: 'Fill the courts' }).click();
  const other = await court(page, 2).locator('.nm').allTextContents();
  const first = await court(page, 1).locator('.nm').allTextContents();
  await win(page, 1, 'a');
  await court(page, 1).getByRole('button', { name: 'Next match' }).click();
  await expect(court(page, 1)).toHaveClass(/live/);
  expect(await court(page, 2).locator('.nm').allTextContents()).toEqual(other);
  expect(await court(page, 1).locator('.nm').allTextContents()).not.toEqual(first);
  await expect(court(page, 1)).toContainText('Isla');
  await expect(court(page, 1)).toContainText('Jack');
});

test('undo takes back a result, and a result can be fixed or deleted', async ({ page }) => {
  await open(page);
  await addPlayers(page);
  await go(page, 'Courts');
  await page.getByRole('button', { name: 'Fill the courts' }).click();
  await win(page, 1, 'a', 10);
  await page.locator('#toasts').getByRole('button', { name: 'Undo' }).click();
  await expect(court(page, 1)).toHaveClass(/live/);
  expect((await saved(page)).hist).toHaveLength(0);

  await win(page, 1, 'a', 10);
  await court(page, 1)
    .getByRole('button', { name: /^Fix the result/ })
    .click();
  await page.locator('.who').nth(1).click();
  await page.getByRole('button', { name: /^Save/ }).click();
  await expect(court(page, 1).locator('.half.b')).toHaveClass(/won/);

  await go(page, 'History');
  await page.locator('.match').first().click();
  await page.getByRole('button', { name: 'Delete this result' }).click();
  await expect(page.locator('.match')).toHaveCount(0);
  expect((await saved(page)).players.every((p) => p.games === 0)).toBe(true);
});

test('only possible scores can be saved', async ({ page }) => {
  await open(page);
  await addPlayers(page);
  await tab(page, 'Rules');
  await page.getByRole('button', { name: 'Table tennis' }).click();
  await page.getByRole('group', { name: 'Games in a match' }).getByRole('button', { name: '3' }).click();
  await go(page, 'Courts');
  await expect(page.locator('.court h3').first()).toHaveText('Table 1');
  await page.getByRole('button', { name: 'Fill the courts' }).click();
  await court(page, 1).locator('.half.live').first().click();
  const box = (n) => page.locator('.num').nth(n);
  const save = page.getByRole('button', { name: /^Save/ });
  const type = async (...n) => {
    for (const [i, v] of n.entries()) await box(i).fill(String(v));
  };
  await type(11, 10);
  await expect(page.locator('.problem')).toBeVisible();
  await expect(save).toBeDisabled();
  await type(11, 9, 5, 11);
  await expect(save).toBeDisabled();
  await type(11, 9, 5, 11, 12, 10);
  await expect(save).toHaveText('Save 11–9, 5–11, 12–10');
  await save.click();
  await expect(court(page, 1).locator('.pts').first()).toHaveText('2');
});

test('a match the clock cut short can be scored', async ({ page }) => {
  await open(page);
  await addPlayers(page);
  await go(page, 'Courts');
  await page.getByRole('button', { name: 'Fill the courts' }).click();
  await court(page, 1).locator('.half.live').first().click();
  await page.getByRole('button', { name: 'Time ran out' }).click();
  await page.locator('.num').nth(0).fill('14');
  await page.locator('.num').nth(1).fill('12');
  await page.getByRole('button', { name: 'Save 14–12' }).click();
  await expect(court(page, 1)).toContainText('14');
});

test('swapping two players', async ({ page }) => {
  await open(page);
  await addPlayers(page);
  await go(page, 'Courts');
  await page.getByRole('button', { name: 'Fill the courts' }).click();
  await page.getByRole('button', { name: 'Swap players' }).first().click();
  await court(page, 1).getByRole('button', { name: 'Aroha' }).click();
  await page.locator('.queue').getByRole('button', { name: /Isla/ }).click();
  await expect(court(page, 1)).toContainText('Isla');
  await expect(page.locator('.queue')).toContainText('Aroha');
});

test('choosing who plays by hand', async ({ page }) => {
  await open(page);
  await addPlayers(page);
  await go(page, 'Courts');
  await court(page, 2)
    .getByRole('button', { name: /^More for/ })
    .click();
  await page.getByRole('button', { name: 'Choose who plays' }).click();
  for (const n of ['Jack', 'Isla', 'Hemi', 'Grace']) await page.locator('.picker', { hasText: n }).click();
  await page.getByRole('button', { name: 'Start the match' }).click();
  await expect(court(page, 2)).toHaveClass(/live/);
  expect(await court(page, 2).locator('.nm').allTextContents()).toEqual(['Jack', 'Isla', 'Hemi', 'Grace']);
});

test('players can be renamed, marked away, paired and removed', async ({ page }) => {
  await open(page);
  await addPlayers(page, ['Ava', 'ben ', 'AVA', 'Cam']);
  await expect(page.locator('#toasts')).toContainText('3 players added, one was already on the list');
  await page.getByRole('button', { name: /^Ava, .*details$/ }).click();
  await page.getByLabel('Name', { exact: true }).fill('Ava Smith');
  await page.getByRole('button', { name: 'Rename' }).click();
  await page.getByRole('button', { name: 'Ava Smith is here' }).click();
  await expect(page.getByText('2 of 3 here')).toBeVisible();
  await page.getByRole('button', { name: /^Cam, .*details$/ }).click();
  await page.getByLabel('Doubles partner').selectOption({ label: 'ben' });
  await page.getByRole('button', { name: 'Remove Cam' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByText('1 of 2 here')).toBeVisible();
  await page.locator('#toasts').getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: /^Cam, .*details$/ })).toContainText('with ben');
});

test('a pasted list becomes separate players', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await go(page, 'Session');
  await page.evaluate(() => navigator.clipboard.writeText('Ana\nBilly\r\nCora\tDee'));
  await page.getByLabel('Add players').focus();
  await page.keyboard.press('Control+V');
  await expect(page.locator('.player')).toHaveCount(4);
});

test('erasing everything asks first and leaves a backup to go back to', async ({ page }) => {
  await open(page);
  await addPlayers(page);
  await tab(page, 'Save');
  await page.getByRole('button', { name: 'Erase everything' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  expect((await saved(page)).players).toHaveLength(NAMES.length);
  await page.getByRole('button', { name: 'Erase everything' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Erase everything' }).click();
  expect((await saved(page)).players).toHaveLength(0);
  await page.locator('#toasts').getByRole('button', { name: 'Backups' }).click();
  await page.getByRole('button', { name: /Before erasing/ }).click();
  await page.locator('#ask').getByRole('button', { name: 'Go back' }).click();
  expect((await saved(page)).players).toHaveLength(NAMES.length);
});

test('a season file downloads and opens again', async ({ page }) => {
  await open(page);
  await addPlayers(page);
  await tab(page, 'Save');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download season file' }).click()]);
  expect(file.suggestedFilename()).toMatch(/^smashtrack-season-.+\.json$/);
  const path = await file.path();
  await tab(page, 'Players');
  await addPlayers(page, ['Zed']);
  await page.locator('#file').setInputFiles(path);
  await page.getByRole('button', { name: 'Open it' }).click();
  await expect(page.locator('.queue .wait')).toHaveCount(10);
  await page.locator('#file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"nope":1}') });
  await expect(page.locator('#toasts')).toContainText('not a SmashTrack season file');
});

test('results export as a spreadsheet', async ({ page }) => {
  await open(page);
  await addPlayers(page);
  await go(page, 'Courts');
  await page.getByRole('button', { name: 'Fill the courts' }).click();
  await win(page, 1, 'b', 15);
  await go(page, 'History');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /spreadsheet/ }).click()]);
  const text = await (await file.createReadStream()).toArray().then((c) => Buffer.concat(c).toString());
  expect(text).toContain('Chloe');
  expect(text.trim().split('\n')).toHaveLength(2);
});

test('time up stops the clock, says so, and starts the next round if asked to', async ({ page }) => {
  await page.clock.install();
  await open(page);
  await addPlayers(page);
  await tab(page, 'Rules');
  await page.getByRole('switch', { name: 'Next round by itself' }).click();
  await page.getByRole('button', { name: 'Less break first' }).click();
  await go(page, 'Courts');
  await page.getByRole('button', { name: 'Fill the courts' }).click();
  // With automatic rounds on, filling the courts starts the clock.
  await expect(page.getByRole('button', { name: 'Pause the clock' })).toBeVisible();
  await page.clock.runFor(12 * 60 * 1000 + 600);
  await expect(page.locator('#say')).toContainText('Time is up');
  await page.clock.runFor(6 * 60 * 1000);
  await expect(page.locator('.toolbar h2')).toHaveText(/Round [23]/);
  expect((await saved(page)).hist.every((h) => h.nr)).toBe(true);
});

test('each court can have its own clock', async ({ page }) => {
  await open(page);
  await addPlayers(page);
  await tab(page, 'Rules');
  await page.getByRole('button', { name: 'Per court' }).click();
  await go(page, 'Courts');
  await page.getByRole('button', { name: 'Fill the courts' }).click();
  await page
    .getByRole('button', { name: 'Pause the clock on court 1' })
    .or(page.getByRole('button', { name: 'Start the clock on court 1' }))
    .first()
    .click();
  await expect(page.locator('.mini-clock b')).toHaveCount(2);
});
