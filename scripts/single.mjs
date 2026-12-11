/* Turns the build in dist/ into one HTML file that works with no server:
   save it, double-click it, and SmashTrack opens straight off the disk.
   Run "npm run build" first. Writes dist-single/smashtrack.html. */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const LIVE = 'https://ketchupboi7.github.io/SmashTrack/';
const read = (f) => readFileSync('dist/' + f);
let html = read('index.html').toString();
const scriptTag = html.match(/<script type="module" crossorigin src="\.\/(assets\/[^"]+\.js)"><\/script>/);
if (!scriptTag) throw new Error('No app script found in dist/index.html. Run "npm run build" first.');

// The app code goes inline. Links to the privacy page point at the live site.
const code = read(scriptTag[1])
  .toString()
  .replaceAll('"./privacy.html"', JSON.stringify(LIVE + 'privacy.html'))
  .replaceAll('</script', '<\\/script');
html = html.replace(scriptTag[0], () => '<script type="module">' + code + '</script>');

// Fonts and the icon become data, so nothing else needs to be fetched.
const data = (file, type) => 'data:' + type + ';base64,' + read(file).toString('base64');
html = html.replace(/url\(\.\/(assets\/[^)]+\.woff2)\)/g, (_, f) => 'url(' + data(f, 'font/woff2') + ')');
html = html.replace(/<link rel="preload" as="font"[^>]*>\s*/g, '');
html = html.replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>\s*/g, '');
html = html.replace(/<link rel="icon" href="\.\/icon-192\.png"[^>]*>\s*/, '');
html = html.replace('href="./icon.svg"', () => 'href="' + data('icon.svg', 'image/svg+xml') + '"');

// A fresh security policy that allows exactly these inline scripts.
const hashes = [...html.matchAll(/<script(?: type="module")?>([\s\S]*?)<\/script>/g)].map((m) => "'sha256-" + createHash('sha256').update(m[1]).digest('base64') + "'");
const csp =
  "default-src 'none'; script-src " + hashes.join(' ') + "; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src blob:; base-uri 'none'; form-action 'none'";
html = html.replace(/<meta http-equiv="Content-Security-Policy" content="[^"]*"/, () => '<meta http-equiv="Content-Security-Policy" content="' + csp + '"');

const left = html.match(/(?:src|href)="\.\/[^"]+"/g);
if (left) throw new Error('Still points at other files: ' + left.join(', '));
mkdirSync('dist-single', { recursive: true });
writeFileSync('dist-single/smashtrack.html', html);
console.log('dist-single/smashtrack.html (' + Math.round(html.length / 1024) + ' KB)');
