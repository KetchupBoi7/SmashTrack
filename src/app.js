/* The running app: what it holds, and the few ways anything may change it.

   D  the session. Saved in this browser; the season file is a copy of it.
   U  what is on screen right now. Never saved.
   P  this device's settings. Saved separately from the session. */
import { clone, uid } from './core/util.js';
import { sanitize } from './core/model.js';
import { createStore } from './store.js';

export let D = null;
export let U = null;
export let P = null;

const blocked = {
  getItem: () => null,
  setItem: () => {
    throw new Error('Storage is blocked');
  },
  removeItem() {}
};
function storage() {
  try {
    return window.localStorage || blocked;
  } catch {
    return blocked;
  }
}
export const store = createStore(storage());

let paint = () => {};
export const onRender = (fn) => (paint = fn);
/** Redraws on the next frame. Give 'toasts' to redraw only those. */
export const render = (part) => paint(part);

export function start() {
  const { d, from } = store.load();
  D = d;
  P = { theme: d.theme, awake: false, ...store.prefs() };
  U = {
    welcome: !store.flag('welcome') && !d.players.length && !d.hist.length,
    sheet: null, // the open panel, if any
    ask: null, // a question that needs an answer first
    toasts: [],
    tab: 'players', // which part of Session a phone shows
    select: null, // ids ticked on the player list, or null
    nameIn: '',
    find: '',
    findHist: '',
    sortPlayers: 'in',
    sortBoard: 'wins',
    sortHist: 'new',
    histShown: 100,
    listen: null,
    keyMsg: '', // rebinding a shortcut
    fullscreen: false,
    saveErr: '',
    update: null,
    install: null,
    flash: 0
  };
  return from;
}

/* ---------- changing things ---------- */
/** Changes the session: copies it, applies fn, saves and redraws. If fn returns
 *  false nothing happens. undo names the change, and makes it undoable. local is
 *  for things that do not make the downloaded season file out of date. */
export function set(fn, { msg = '', kind = '', undo = '', local = false } = {}) {
  const next = clone(D);
  const out = fn(next);
  if (out === false) return false;
  if (!local) next.touchedAt = Date.now();
  if (undo) store.pushUndo(D, next, undo);
  D = next;
  persist();
  render();
  if (msg) toast(msg, { kind, undo: !!undo });
  return out;
}
/** Swaps in a whole different session, such as an opened file. */
export function replace(d) {
  D = d;
  store.clearUndo();
  persist();
  render();
}
export function persist() {
  const err = store.save(D);
  if (err !== U.saveErr) {
    U.saveErr = err;
    render();
  }
}
export function undo() {
  const back = store.popUndo(D);
  if (!back) {
    toast('Nothing to undo');
    return;
  }
  D = sanitize({ ...back.d, touchedAt: Date.now() });
  persist();
  U.toasts = [];
  render();
  toast('Undone: ' + back.label);
}
/** Another tab saved the session, so follow it rather than overwrite it. */
export function follow(json) {
  try {
    const d = sanitize(JSON.parse(json));
    if (!d) return;
    d.v = D.v;
    D = d;
    render();
  } catch {
    /* half-written or not ours: keep what we have */
  }
}
export function setU(patch) {
  Object.assign(U, patch);
  render();
}
export function setP(patch) {
  P = { ...P, ...patch };
  store.savePrefs(P);
  render();
}

/* ---------- telling people things ---------- */
/** A short message. kind 'bad' is a problem; undo adds an Undo button. */
export function toast(text, { kind = '', undo: canUndo = false, go = '', goText = '' } = {}) {
  const id = uid();
  // One at a time: a pile of them would cover the courts.
  U.toasts = [{ id, text, kind, undo: canUndo, go, goText }];
  render('toasts');
  setTimeout(() => dropToast(id), canUndo || go ? 7000 : 3500 + text.length * 25);
}
export function dropToast(id) {
  U.toasts = U.toasts.filter((t) => t.id !== id);
  render('toasts');
}
/** Reads something out to people using a screen reader. */
export function say(text) {
  const el = document.getElementById('say');
  if (el) el.textContent = el.textContent === text ? text + ' ' : text;
}
/* An old message would sit over the buttons of whatever opens next. */
export function ask(title, body, ok, go, { danger = false } = {}) {
  setU({ ask: { title, body, ok, go, danger }, toasts: [] });
}
export const openSheet = (type, extra = {}) => setU({ sheet: { type, ...extra }, toasts: [] });
export const closeSheet = () => setU({ sheet: null });
