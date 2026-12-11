/* Keeping the screen on. Browsers let go of the screen whenever the page is
   hidden, so this is asked for again each time it comes back. */
let lock = null;
let asking = false;

export const canWake = () => 'wakeLock' in navigator;
export function wake(on, onResult = () => {}) {
  if (!canWake()) return;
  if (on && !document.hidden && !lock && !asking) {
    asking = true;
    navigator.wakeLock.request('screen').then(
      (l) => {
        asking = false;
        lock = l;
        l.addEventListener('release', () => {
          if (lock === l) lock = null;
        });
        onResult(true);
      },
      () => {
        asking = false;
        onResult(false);
      }
    );
  } else if (!on && lock) {
    lock.release().catch(() => {});
    lock = null;
  }
}
