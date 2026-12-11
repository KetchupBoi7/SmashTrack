import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const sha = (algorithm, text, as) => createHash(algorithm).update(text).digest(as);

/** The last steps of a build, done to the finished files in dist/. */
function finish() {
  let out = 'dist';
  return {
    name: 'smashtrack-finish',
    apply: 'build',
    configResolved(config) {
      out = config.build.outDir;
    },
    closeBundle() {
      const read = (f) => readFileSync(join(out, f), 'utf8');
      const assets = readdirSync(join(out, 'assets'));
      // Browsers read CRLF as LF before hashing an inline script, so the page
      // must too, or a Windows checkout would build a policy that blocks it.
      let html = read('index.html').replace(/\r\n?/g, '\n');

      // The styles go inside the page, so the first paint waits for nothing.
      html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/assets\/([^"]+)"[^>]*>/, (_, name) => {
        const css = read('assets/' + name).replaceAll('url(./', 'url(./assets/');
        rmSync(join(out, 'assets', name));
        return '<style>' + css + '</style>';
      });
      if (html.includes('rel="stylesheet"')) throw new Error('The stylesheet was not built into the page');
      const font = assets.find((f) => /^archivo-latin-(?!ext).*\.woff2$/.test(f));
      html = html.replace('<!--preload-->', '<link rel="preload" as="font" type="font/woff2" crossorigin href="./assets/' + font + '">');

      // Only this site's own code may run, and it may talk to nobody else.
      const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => "'sha256-" + sha('sha256', m[1], 'base64') + "'");
      const policy = [
        "default-src 'none'",
        "script-src 'self' " + scripts.join(' '),
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self'",
        "media-src 'self' blob:",
        "connect-src 'self'",
        "manifest-src 'self'",
        "worker-src 'self'",
        "base-uri 'none'",
        "form-action 'none'"
      ].join('; ');
      html = html.replace('<!--csp-->', '<meta http-equiv="Content-Security-Policy" content="' + policy + '">');
      writeFileSync(join(out, 'index.html'), html);

      // The offline copy: everything needed to run with no signal.
      const files = [
        'index.html',
        'privacy.html',
        'manifest.webmanifest',
        'icon.svg',
        'icon-192.png',
        'icon-512.png',
        'icon-maskable-512.png',
        'apple-touch-icon.png',
        ...readdirSync(join(out, 'assets')).map((f) => 'assets/' + f)
      ];
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
      const sw = readFileSync('src/sw.js', 'utf8');
      writeFileSync(join(out, 'sw.js'), sw.replace('__VERSION__', hash.digest('hex').slice(0, 10)).replace('__FILES__', JSON.stringify(files.map((f) => './' + f))));
    }
  };
}

export default defineConfig(({ isPreview }) => ({
  // Relative addresses, so the site works at /SmashTrack/ or anywhere else.
  // The preview is served at the same address as the real thing.
  base: isPreview ? '/SmashTrack/' : './',
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: false },
  plugins: [finish()]
}));
