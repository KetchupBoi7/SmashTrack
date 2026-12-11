/* Small helpers with no knowledge of the app. */
export const uid = () => Math.random().toString(36).slice(2, 9).padEnd(7, '0');
export const clone = (x) => JSON.parse(JSON.stringify(x));
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const num = (v, def) => {
  v = +v;
  return isFinite(v) ? v : def;
};
export const pick1 = (v, opts, def) => (opts.indexOf(v) >= 0 ? v : def);
export const bool = (v, def) => (typeof v === 'boolean' ? v : def);
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
/** Seconds as m:ss. */
export function ms(n) {
  n = Math.max(0, Math.round(n));
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
}
export const plural = (n, one, many) => n + (n === 1 ? one : many);
/** Order-free key for a pair of ids. */
export const pk = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
/** "Ava", "Ava and Ben", "Ava, Ben and Chloe". */
export function listNames(names) {
  if (names.length < 2) return names.join('');
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}
/** Seedable random numbers, so tests can repeat a run exactly. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
