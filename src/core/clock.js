/* Countdown clocks. A running clock stores the moment it ends rather than
   counting down, so it keeps correct time through refreshes and sleeping
   phones, and nothing needs saving every second.
   A clock is {len, left, run, end}: seconds, seconds, boolean, timestamp. */
export const MAX_LEFT = 99 * 60;
export const newClock = (len) => ({ len, left: len, run: false, end: 0 });
export function timeLeft(t, now = Date.now()) {
  return t.run ? Math.max(0, Math.ceil((t.end - now) / 1000)) : t.left;
}
export function startClock(t, now = Date.now()) {
  if (t.run) return;
  if (t.left <= 0) t.left = t.len;
  t.run = true;
  t.end = now + t.left * 1000;
}
export function pauseClock(t, now = Date.now()) {
  if (!t.run) return;
  t.left = timeLeft(t, now);
  t.run = false;
  t.end = 0;
}
export function resetClock(t) {
  t.run = false;
  t.left = t.len;
  t.end = 0;
}
export function addTime(t, secs, now = Date.now()) {
  t.left = Math.max(0, Math.min(MAX_LEFT, timeLeft(t, now) + secs));
  if (t.run) t.end = now + t.left * 1000;
}
/** Stops a clock that has run out. True the one time it does. */
export function expireClock(t, now = Date.now()) {
  if (!t.run || t.end > now) return false;
  t.run = false;
  t.left = 0;
  return true;
}
