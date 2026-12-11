/* Makes the README pictures in docs/images from the built app.
   Run "npm run build", start "npm run preview", then: node scripts/screenshots.mjs */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import gifenc from 'gifenc';

const { GIFEncoder, quantize, applyPalette } = gifenc;
const URL = process.env.SMASHTRACK_URL || 'http://localhost:4173/SmashTrack/';
const OUT = 'docs/images/';
const NAMES = ['Aroha', 'Ben', 'Chloe', 'Daniel', 'Ella', 'Finn', 'Grace', 'Hemi', 'Isla', 'Jack', 'Kiri', 'Liam'];
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
async function tab({ width, height, theme = 'dark', scale = 2 }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.addInitScript((t) => {
    localStorage.setItem('ashs.smashtrack.welcome', '1');
    localStorage.setItem('ashs.smashtrack.prefs', JSON.stringify({ theme: t }));
  }, theme);
  await page.goto(URL);
  return page;
}
const nav = (page, name) =>
  page
    .locator('[data-c=go][data-a=' + name + ']:visible')
    .first()
    .click();
async function setUp(page, { courts = 3, names = NAMES } = {}) {
  await nav(page, 'sess');
  await page.getByLabel('Add players').fill(names.join(', '));
  await page.getByLabel('Add players').press('Enter');
  for (let n = 3; n < courts; n++) await page.getByRole('button', { name: 'More courts' }).click();
  await page.waitForTimeout(100);
  await nav(page, 'dash');
}
/** Plays a few matches so the standings and history have something in them. */
async function play(page, rounds) {
  const scores = [18, 15, 21, 12, 19, 9, 23, 17];
  for (let r = 0; r < rounds; r++) {
    await page.locator('[data-c=fill]').click();
    await page.locator('.half.live').first().waitFor();
    for (let c = 0; c < 3; c++) {
      const half = page.locator('.court').nth(c).locator('.half.live');
      if (!(await half.count())) continue;
      await half.nth((r + c) % 2).click();
      const lo = scores[(r * 3 + c) % scores.length];
      if (lo < 21) await page.locator('[data-c=scoreLo][data-a="' + lo + '"]').click();
      await page.locator('[data-c=saveScore]').click();
      await page.locator('#sheet').waitFor({ state: 'hidden' });
    }
  }
}
const shot = async (page, name) => {
  await page.mouse.move(0, 0);
  await page.waitForTimeout(300);
  const png = await page.screenshot();
  await sharp(png)
    .png({ compressionLevel: 9, palette: true, quality: 90 })
    .toFile(OUT + name + '.png');
};

// Phone
let page = await tab({ width: 390, height: 844 });
await setUp(page);
await play(page, 2);
await page.locator('[data-c=fill]').click();
await page.locator('.court').first().locator('.half.live').first().click();
await page.locator('[data-c=scoreLo][data-a="17"]').click();
await page.locator('[data-c=saveScore]').click();
await page.locator('[data-c=clock]').click();
await page.evaluate(() => window.scrollTo(0, 0));
await page.locator('#toasts').evaluate((el) => (el.hidden = true));
await shot(page, 'phone-courts');
await page.locator('.court').nth(1).locator('.half.live').first().click();
await page.locator('[data-c=scoreLo][data-a="19"]').click();
await shot(page, 'phone-score');
await page.locator('[data-c=closeSheet]').click();
await nav(page, 'stats');
await shot(page, 'phone-standings');
await page.close();

// Light theme
page = await tab({ width: 390, height: 844, theme: 'light' });
await setUp(page);
await play(page, 1);
await page.locator('[data-c=fill]').click();
await page.evaluate(() => window.scrollTo(0, 0));
await page.locator('#toasts').evaluate((el) => (el.hidden = true));
await shot(page, 'phone-light');
await page.close();

// Desktop and TV
page = await tab({ width: 1440, height: 900, scale: 1 });
await setUp(page, { names: [...NAMES, 'Mere', 'Noah', 'Olivia'] });
await play(page, 3);
await page.locator('[data-c=fill]').click();
await page.locator('[data-c=clock]').click();
await page.locator('#toasts').evaluate((el) => (el.hidden = true));
await shot(page, 'desktop-courts');
await page.goto(URL + '?tv');
await shot(page, 'tv');
await page.close();

// A short GIF: filling the courts and tapping a winner.
page = await tab({ width: 360, height: 640, scale: 1 });
await setUp(page);
await page.evaluate(() => window.scrollTo(0, 0));
const frames = [];
const grab = async (n = 1) => {
  const { data, info } = await sharp(await page.screenshot())
    .raw()
    .ensureAlpha()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < n; i++) frames.push({ data, w: info.width, h: info.height });
};
// Taps like a finger: no scrolling the button into view first.
const tap = (selector) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => el.click());
await grab(6);
await tap('[data-c=fill]');
await grab(10);
await tap('[data-c=clock]');
await grab(6);
await tap('.court .half.live');
await grab(6);
await tap('[data-c=scoreLo][data-a="16"]');
await grab(5);
await tap('[data-c=saveScore]');
await grab(12);
const gif = GIFEncoder();
for (const f of frames) {
  const palette = quantize(f.data, 128);
  gif.writeFrame(applyPalette(f.data, palette), f.w, f.h, { palette, delay: 150 });
}
gif.finish();
writeFileSync(OUT + 'demo.gif', gif.bytes());
await browser.close();
console.log('Pictures saved in ' + OUT);
