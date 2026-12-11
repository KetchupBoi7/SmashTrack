/* Start-up: puts the screens on the page, listens for taps and keys, and keeps
   the clocks going. */
import { D, P, U, closeSheet, follow, onRender, persist, render, say, set, setU, start, store, toast } from './app.js';
import { actions, addNames, autoNext, inputs, onFullScreenChange, onKey, openFile, pairByDrag } from './actions.js';
import { patch } from './ui/patch.js';
import { btn, iconBtn } from './ui/parts.js';
import { icon, logo } from './ui/icons.js';
import { esc, ms, uid } from './core/util.js';
import { courtName, isLive } from './core/model.js';
import { expireClock, timeLeft } from './core/clock.js';
import { VIEWS } from './core/constants.js';
import { KEY } from './store.js';
import { courtsView } from './ui/views/courts.js';
import { sessionView } from './ui/views/session.js';
import { historyView, standingsView } from './ui/views/records.js';
import { scoreboardView } from './ui/views/scoreboard.js';
import { aboutView, welcomeView } from './ui/views/about.js';
import { askView, sheetView } from './ui/views/sheets.js';
import { tvView } from './ui/views/tv.js';
import { buzz, unlockAudio } from './ui/sound.js';
import { wake } from './ui/wake.js';

const $ = (id) => document.getElementById(id);
const TV = new URLSearchParams(window.location.search).has('tv');
const pages = { dash: courtsView, sess: sessionView, stats: standingsView, hist: historyView, score: scoreboardView, about: aboutView };
const pageIcons = { dash: 'layout', sess: 'users', stats: 'trophy', hist: 'history', score: 'score' };

/* ---------- drawing ---------- */
function topView() {
  const err = U.saveErr
    ? '<p class="save-error" role="alert">' +
      icon('alert') +
      '<span>' +
      (U.saveErr === 'full'
        ? 'This browser is out of space, so nothing new is being saved. Download your season file now from Session.'
        : 'This browser is blocking saves. Anything you do now will be lost when you close this tab.') +
      '</span></p>'
    : '';
  const nav = VIEWS.filter(([id]) => id !== 'about')
    .map(([id, name]) => '<button type="button" data-c="go" data-a="' + id + '"' + (D.v === id ? ' aria-current="page"' : '') + '>' + name + '</button>')
    .join('');
  const last = store.lastUndo();
  return (
    err +
    '<div class="top-in"><button type="button" class="brand" data-c="go" data-a="dash" aria-label="SmashTrack, go to the courts">' +
    logo +
    '<span>SmashTrack</span></button>' +
    '<nav class="top-nav" aria-label="Main">' +
    nav +
    '</nav><div class="top-tools">' +
    iconBtn('undo', last ? 'Undo ' + last.label : 'Nothing to undo', 'undo', { off: !last }) +
    iconBtn('settings', 'Settings', 'sheet', { a: 'settings' }) +
    '</div></div>'
  );
}
const navView = () =>
  VIEWS.filter(([id]) => id !== 'about')
    .map(
      ([id, , name]) =>
        '<button type="button" data-c="go" data-a="' + id + '"' + (D.v === id ? ' aria-current="page"' : '') + '>' + icon(pageIcons[id]) + '<span>' + name + '</span></button>'
    )
    .join('');
function toastsView() {
  const update = U.update ? '<div class="toast" data-key="update"><span>A new version is ready</span>' + btn('Refresh', 'refresh') + '</div>' : '';
  return (
    U.toasts
      .map(
        (t) =>
          '<div class="toast' +
          (t.kind ? ' ' + t.kind : '') +
          '" data-key="' +
          t.id +
          '">' +
          (t.kind === 'bad' ? icon('alert') : '') +
          '<span>' +
          esc(t.text) +
          '</span>' +
          (t.undo ? btn('Undo', 'undo') : t.go ? btn(t.goText, t.go) : iconBtn('x', 'Dismiss', 'closeToast', { a: t.id })) +
          '</div>'
      )
      .join('') + update
  );
}
let frame = 0;
let full = false;
let shownToast = '';
function schedule(part) {
  if (part !== 'toasts') full = true;
  if (!frame) frame = requestAnimationFrame(draw);
}
function draw() {
  frame = 0;
  const root = document.documentElement;
  const theme = P.theme === 'auto' ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : P.theme;
  if (root.dataset.theme !== theme) {
    root.dataset.theme = theme;
    document.querySelector('meta[name=theme-color]').content = theme === 'light' ? '#EAF0F1' : '#12212B';
  }
  root.dataset.sport = D.s.sport;
  root.dataset.view = D.v;
  if (full) {
    full = false;
    root.classList.remove('starting-bare');
    const bare = TV || U.welcome;
    root.classList.toggle('is-tv', TV);
    root.classList.toggle('is-full', U.fullscreen && D.v === 'score');
    $('top').hidden = bare;
    $('nav').hidden = bare;
    if (TV) patch($('main'), tvView());
    else {
      if (!bare) patch($('top'), topView());
      patch($('nav'), bare ? '' : navView());
      const page = U.welcome ? 'welcome' : D.v;
      const had = document.activeElement;
      const inMain = had && had !== $('main') && $('main').contains(had);
      patch($('main'), '<div class="view view-' + page + '" data-key="' + page + '">' + (U.welcome ? welcomeView() : pages[D.v]()) + '</div>');
      // A button that did its job and went away (Fill, when every court is now
      // playing) must not drop keyboard focus out of the page: keep it nearby.
      if (inMain && !had.isConnected && !U.sheet && !U.ask) {
        const same = had.dataset.c && $('main').querySelector('[data-c="' + had.dataset.c + '"]');
        (same || $('main')).focus({ preventScroll: true });
      }
      dialog($('sheet'), U.sheet && sheetView(), () => (U.sheet = null));
      dialog($('ask'), U.ask && askView(), () => (U.ask = null));
    }
    patch($('flash'), U.flash ? '<i data-key="' + U.flash + '"></i>' : '');
  }
  const box = $('toasts');
  patch(box, toastsView());
  const newest = (U.toasts[0] || {}).id || (U.update ? 'update' : '');
  if (newest !== shownToast) {
    shownToast = newest;
    // A popover sits above dialogs, which a message otherwise could not.
    try {
      if (box.matches(':popover-open')) box.hidePopover();
      box.showPopover();
    } catch {
      /* an older browser: it still shows, just underneath an open sheet */
    }
  }
  paintClocks();
}
function dialog(el, html, forget) {
  if (!html) {
    forget();
    if (el.open) el.close();
    return;
  }
  patch(el, '<div class="sheet-in">' + html + '</div>');
  if (!el.open) el.showModal();
}

/* ---------- clocks ---------- */
const clockOf = (id) => (id === 'all' ? D.t : D.courts.find((c) => c.id === id)?.m?.clk);
/** Puts the time on the page. Nothing else is redrawn, so it can run often. */
function paintClocks() {
  const now = Date.now();
  for (const el of document.querySelectorAll('[data-time]')) {
    const t = clockOf(el.dataset.time);
    const text = t ? ms(timeLeft(t, now)) : '';
    if (el.textContent !== text) el.textContent = text;
  }
  for (const el of document.querySelectorAll('[data-ring]')) {
    const t = clockOf(el.dataset.ring);
    if (t) el.style.strokeDashoffset = String(100 - Math.min(100, (timeLeft(t, now) / t.len) * 100));
  }
  for (const el of document.querySelectorAll('[data-tick]')) {
    const t = clockOf(el.dataset.tick);
    const left = t ? timeLeft(t, now) : 1;
    el.classList.toggle('low', !!t && t.run && left <= 60);
    el.classList.toggle('over', !!t && left === 0);
  }
  for (const el of document.querySelectorAll('[data-break]')) {
    const left = Math.ceil(((D._brkEnd || 0) - now) / 1000);
    const text = left > 2 && D.s.o.auto ? 'Next round in ' + ms(left) : '';
    if (el.textContent !== text) el.textContent = text;
  }
}
const warned = new Set();
function tick() {
  const now = Date.now();
  const clocks = [['', D.t], ...D.courts.filter((c) => isLive(c.m) && c.m.clk).map((c) => [c.id, c.m.clk])];
  for (const [id, t] of clocks) {
    if (!t.run || TV) continue;
    const name = id
      ? ' on ' +
        courtName(
          D,
          D.courts.find((c) => c.id === id)
        ).toLowerCase()
      : '';
    const left = timeLeft(t, now);
    if (left === 60 && !warned.has(t.end)) {
      warned.add(t.end);
      say('One minute left' + name);
    }
    if (t.end > now) continue;
    set((d) => void expireClock(id ? d.courts.find((c) => c.id === id).m.clk : d.t, now), { local: true });
    timeUp(name);
    if (!id) planAuto(1500 + D.s.brk * 60000);
  }
  if (TV) tvTick(now);
  paintClocks();
}
function timeUp(name) {
  const { sound, vibrate } = D.s.o;
  say('Time is up' + name);
  toast('Time’s up' + name);
  if (sound) buzz(() => toast('Time’s up, but this browser blocked the buzzer. Tap anywhere and it will work next time', { kind: 'bad' }));
  if (vibrate && navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 700]);
  setU({ flash: uid() });
}
let autoTimer = 0;
function planAuto(wait) {
  if (!D.s.o.auto || D.s.clock !== 'all') return;
  clearTimeout(autoTimer);
  set((d) => void (d._brkEnd = Date.now() + wait), { local: true });
  autoTimer = setTimeout(autoNext, wait);
}
/** A TV in its own window only watches. If it took over this window, nothing
 *  else is listening for the clock, so it sounds the buzzer itself. */
let tvWas = 1;
function tvTick(now) {
  const left = D.t.run ? timeLeft(D.t, now) : 1;
  if (left === 0 && tvWas > 0) {
    setU({ flash: uid() });
    if (!window.opener && D.s.o.sound) buzz(() => {});
  }
  tvWas = left;
}

/* ---------- listening ---------- */
function listen() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-c]');
    if (el && !el.disabled) actions[el.dataset.c]?.(el.dataset.a, el.dataset.v, el);
  });
  const typed = (e) => {
    const fn = e.target.dataset && inputs[e.target.dataset.i];
    if (fn) fn(e.target.value, e.target);
  };
  document.addEventListener('input', typed);
  document.addEventListener('change', (e) => {
    if (e.target.id !== 'file') return;
    openFile(e.target.files[0]);
    e.target.value = '';
  });
  // A one-line box would run a pasted list together into one long name.
  document.addEventListener('paste', (e) => {
    if (e.target.dataset?.i !== 'nameIn') return;
    const text = e.clipboardData?.getData('text') || '';
    if (!/[\n\t]/.test(text.trim())) return;
    e.preventDefault();
    addNames(U.nameIn + '\n' + text);
  });
  window.addEventListener('keydown', onKey);

  // Dragging one name onto another makes them a pair.
  const DRAG = 'text/x-smashtrack-player';
  document.addEventListener('dragstart', (e) => {
    const el = e.target.closest?.('[data-drag]');
    if (el) e.dataTransfer.setData(DRAG, el.dataset.drag);
  });
  document.addEventListener('dragover', (e) => {
    if (e.target.closest?.('[data-drag]') && e.dataTransfer.types.includes(DRAG)) e.preventDefault();
  });
  document.addEventListener('drop', (e) => {
    const el = e.target.closest?.('[data-drag]');
    const from = el && e.dataTransfer.getData(DRAG);
    if (!from) return;
    e.preventDefault();
    pairByDrag(from, el.dataset.drag);
  });

  for (const [id, close] of [
    ['sheet', closeSheet],
    ['ask', () => setU({ ask: null })]
  ]) {
    $(id).addEventListener('cancel', (e) => {
      e.preventDefault();
      close();
    });
    // Tapping outside closes it. The dialog itself is only hit by its backdrop.
    $(id).addEventListener('mousedown', (e) => e.target === $(id) && close());
  }
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, onFullScreenChange);
  for (const t of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(t, unlockAudio, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    wake(P.awake);
    render();
  });
  window.addEventListener('storage', (e) => e.key === KEY && e.newValue && follow(e.newValue));
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => render());
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    setU({ install: e });
  });
  window.addEventListener('appinstalled', () => setU({ install: null }));
}

/* ---------- offline ---------- */
function offline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !window.location.protocol.startsWith('http')) return;
  const sw = navigator.serviceWorker;
  let leaving = false;
  sw.addEventListener('controllerchange', () => {
    if (!U.update || leaving) return;
    leaving = true;
    window.location.reload();
  });
  sw.register('./sw.js').then(
    (reg) => {
      const check = () => {
        if (reg.waiting && sw.controller) setU({ update: reg.waiting });
      };
      check();
      reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', () => setTimeout(check, 1000)));
      let last = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.hidden || Date.now() - last < 15 * 60000) return;
        last = Date.now();
        reg.update().catch(() => {});
      });
    },
    (e) => console.warn('SmashTrack could not set up offline use.', e)
  );
}

/* ---------- go ---------- */
const from = start();
const now = Date.now();
// Clocks that ran out while the page was closed just stop, without a fuss.
expireClock(D.t, now);
for (const { m } of D.courts) if (m && m.clk) expireClock(m.clk, now);
onRender(schedule);
listen();
offline();
render();
wake(P.awake);
if (from === 'backup') toast('Your last save was damaged, so this is the backup from before it', { kind: 'bad' });
if (from === 'failed') toast('Your last save was damaged and could not be opened', { kind: 'bad' });
if (!TV) {
  if (from !== 'new') persist();
  if (D.s.o.auto && D._brkEnd > now) autoTimer = setTimeout(autoNext, D._brkEnd - now);
}
setInterval(tick, 250);
