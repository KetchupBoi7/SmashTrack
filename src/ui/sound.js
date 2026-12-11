/* The buzzer. Browsers stay silent until somebody has touched the page, and
   phones forget that permission whenever they sleep, so there are two ways to
   make the noise and every touch renews both. */
const NOTES = [
  [0, 880],
  [0.3, 660],
  [0.6, 990]
];
let ctx = null;
let clip;
let clipReady = false;

function audio() {
  try {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    // One shared context: browsers cap how many may exist at once.
    if (!ctx || ctx.state === 'closed') ctx = new A();
    return ctx;
  } catch {
    return null;
  }
}
/** Call on every touch or key press. */
export function unlockAudio() {
  primeClip();
  const c = audio();
  if (!c) return;
  try {
    if (c.state !== 'running') c.resume().catch(() => {});
    // One silent frame is what an iPhone counts as having played audio.
    const s = c.createBufferSource();
    s.buffer = c.createBuffer(1, 1, 22050);
    s.connect(c.destination);
    s.start(0);
  } catch {
    /* no sound on this device */
  }
}
/** The second way: an ordinary recording of the same three notes. */
function getClip() {
  if (clip !== undefined) return clip;
  clip = null;
  try {
    const rate = 22050;
    const n = Math.round(rate * 0.9);
    const buf = new ArrayBuffer(44 + n * 2);
    const v = new DataView(buf);
    const text = (at, s) => [...s].forEach((ch, i) => v.setUint8(at + i, ch.charCodeAt(0)));
    text(0, 'RIFF');
    v.setUint32(4, 36 + n * 2, true);
    text(8, 'WAVEfmt ');
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, rate, true);
    v.setUint32(28, rate * 2, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    text(36, 'data');
    v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      let a = 0;
      for (const [at, hz] of NOTES)
        if (t >= at && t < at + 0.26) {
          const fade = Math.min(1, (t - at) / 0.012) * Math.min(1, (at + 0.26 - t) / 0.05);
          a = (Math.sin(2 * Math.PI * hz * t) >= 0 ? 0.3 : -0.3) * fade;
        }
      v.setInt16(44 + i * 2, a * 32767, true);
    }
    clip = new Audio(URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })));
    clip.preload = 'auto';
  } catch {
    /* no sound on this device */
  }
  return clip;
}
function primeClip() {
  const el = clipReady ? null : getClip();
  if (!el) return;
  el.muted = true;
  Promise.resolve(el.play()).then(
    () => {
      el.pause();
      el.currentTime = 0;
      el.muted = false;
      clipReady = true;
    },
    () => (el.muted = false)
  );
}
function tones(c) {
  try {
    for (const [at, hz] of NOTES) {
      const o = c.createOscillator();
      const g = c.createGain();
      const s = c.currentTime + at;
      o.connect(g);
      g.connect(c.destination);
      o.type = 'square';
      o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.18, s + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.26);
      o.start(s);
      o.stop(s + 0.3);
    }
    return true;
  } catch {
    return false;
  }
}
/** Sounds the buzzer. onFail is called if the browser would not allow it. */
export function buzz(onFail) {
  const c = audio();
  if (c && c.state === 'running' && tones(c)) return;
  let done = false;
  const again = () => {
    if (!done && c && c.state === 'running') done = tones(c);
    return done;
  };
  if (c) c.resume().then(again, () => {});
  setTimeout(() => {
    if (again()) return;
    const el = getClip();
    if (!el) return onFail();
    el.muted = false;
    el.currentTime = 0;
    Promise.resolve(el.play()).catch(() => done || onFail());
  }, 300);
}
