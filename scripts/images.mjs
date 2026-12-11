/* Makes the app icons and the social preview image. Run it after changing the
   logo: node scripts/images.mjs */
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const icon = readFileSync('public/icon.svg');
const art = icon
  .toString()
  .replace(/^<svg[^>]*><rect[^>]*\/>/, '')
  .replace('</svg>', '');
/** A full square, with the picture shrunk to leave room for round corners. */
const square = (scale) => {
  const inset = (42 - 42 * scale) / 2;
  return Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 42 42"><rect width="42" height="42" fill="#17704F"/><g transform="translate(' +
      inset +
      ' ' +
      inset +
      ') scale(' +
      scale +
      ')">' +
      art +
      '</g></svg>'
  );
};
const save = (svg, size, name) =>
  sharp(svg, { density: 1200 })
    .resize(size, size)
    .png({ compressionLevel: 9, palette: true })
    .toFile('public/' + name);
await save(icon, 192, 'icon-192.png');
await save(icon, 512, 'icon-512.png');
await save(square(0.72), 512, 'icon-maskable-512.png');
await save(square(0.9), 180, 'apple-touch-icon.png');

const font = readFileSync('src/fonts/archivo-latin.woff2').toString('base64');
const line = 'fill="none" stroke="#F4F7F2" stroke-opacity=".55" stroke-width="5"';
const name = (x, y, text) => '<text x="' + x + '" y="' + y + '" class="nm" text-anchor="middle">' + text + '</text>';
const page = `<style>
  @font-face { font-family: Archivo; src: url(data:font/woff2;base64,${font}) format('woff2'); font-weight: 100 900; font-stretch: 62% 125%; }
  * { box-sizing: border-box; margin: 0; }
  body { width: 1280px; height: 640px; overflow: hidden; position: relative; background: #12212B; color: #F4F7F2; font-family: Archivo; }
  .text { position: absolute; left: 72px; top: 72px; width: 520px; }
  .brand { display: flex; align-items: center; gap: 18px; font-size: 44px; font-weight: 750; font-stretch: 80%; }
  .brand svg { width: 68px; height: 68px; }
  h1 { margin-top: 84px; font-size: 76px; line-height: .98; letter-spacing: -.015em; font-weight: 780; font-stretch: 78%; }
  p { margin-top: 28px; font-size: 29px; line-height: 1.35; color: #B6C7CF; }
  .court { position: absolute; left: 600px; top: 148px; width: 624px; height: 344px; border-radius: 8px; }
  .nm { font-family: Archivo; font-weight: 700; font-stretch: 84%; font-size: 86px; fill: #F4F7F2; }
  .pts { font-family: Archivo; font-weight: 800; font-stretch: 70%; font-size: 210px; fill: #F4F7F2; }
</style>
<div class="text"><div class="brand">${icon}SmashTrack</div>
<h1>Everyone gets a fair go on court</h1>
<p>Runs badminton, table tennis and squash sessions. Free, and works offline.</p></div>
<svg class="court" viewBox="-40 -56 1420 783" style="background:#17704F">
  <rect x="670" y="-60" width="800" height="900" fill="#09141b" opacity=".5"/>
  <path ${line} d="M0 0H1340V670H0ZM0 50H1340M0 620H1340M76 0V670M1264 0V670M472 0V670M868 0V670M0 335H472M868 335H1340"/>
  <path d="M670 -60V760" stroke="#F4F7F2" stroke-width="8"/>
  ${name(250, 225, 'Aroha')}${name(250, 505, 'Ben')}${name(1085, 225, 'Chloe')}${name(1085, 505, 'Dan')}
  <text class="pts" x="640" y="410" text-anchor="end">21</text><text class="pts" x="700" y="410">18</text>
  <path d="M-40 -56H182V44H-40Z" fill="#FFC93C"/><text x="71" y="14" text-anchor="middle" style="font:700 64px Archivo;font-stretch:90%" fill="#1B1503">Won</text>
</svg>`;
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1280, height: 640 } });
await tab.setContent(page);
await tab.evaluate(() => document.fonts.ready);
const shot = await tab.screenshot();
await sharp(shot).png({ compressionLevel: 9, palette: true, quality: 92 }).toFile('public/og-image.png');
await browser.close();
console.log('Icons and social preview made');
