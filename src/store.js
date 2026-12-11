/* Saving to the browser. Nothing here touches the screen, and the storage is
   passed in so tests can use a pretend one. */
import { fresh, sanitize } from './core/model.js';
import { uid } from './core/util.js';

export const KEY = 'ashs.smashtrack.v1';
export const KEYS_USED = {
  main: KEY,
  bak: KEY + '.bak', // the last session that loaded cleanly
  old: KEY + '.pre2', // untouched copy from before SmashTrack 1.0
  undo: 'ashs.smashtrack.undo',
  backups: 'ashs.smashtrack.backups',
  prefs: 'ashs.smashtrack.prefs',
  welcome: 'ashs.smashtrack.welcome'
};
const MAX_UNDO = 10;
const MAX_BACKUPS = 3;
// Things an undo leaves alone: the history list has its own record of what
// changed, and nobody undoing a result means to rewind the clock or a theme.
const SKIP = ['hist', 't', 'sb', 'theme', 'keys', 'v', 'savedAt', 'touchedAt'];

export function createStore(ls) {
  const get = (k) => {
    try {
      return ls.getItem(k);
    } catch {
      return null;
    }
  };
  const put = (k, v) => {
    try {
      ls.setItem(k, v);
      return true;
    } catch {
      return false;
    }
  };
  const del = (k) => {
    try {
      ls.removeItem(k);
    } catch {
      /* storage is blocked, so there is nothing to remove */
    }
  };
  const read = (k) => {
    try {
      return JSON.parse(get(k));
    } catch {
      return null;
    }
  };
  let undo = read(KEYS_USED.undo);
  if (!Array.isArray(undo)) undo = [];
  let saves = 0;

  return {
    /** Returns {d, from}, where from is 'saved', 'backup', 'failed' or 'new'. */
    load() {
      const raw = get(KEY);
      const d = raw && sanitize(read(KEY));
      if (d) {
        if (!('ver' in read(KEY)) && !get(KEYS_USED.old)) put(KEYS_USED.old, raw);
        else put(KEYS_USED.bak, raw);
        return { d, from: 'saved' };
      }
      const b = sanitize(read(KEYS_USED.bak));
      if (b) return { d: b, from: 'backup' };
      return { d: fresh(), from: raw ? 'failed' : 'new' };
    },
    /** Returns '' or why it could not be saved: 'full' or 'blocked'. */
    save(d) {
      const s = JSON.stringify(d);
      const write = () => ls.setItem(KEY, s);
      try {
        write();
      } catch (e) {
        const full = e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22);
        if (!full) return 'blocked';
        // Make room by giving up older copies before losing anything new.
        for (const k of [KEYS_USED.old, KEYS_USED.backups, KEYS_USED.undo, KEYS_USED.bak]) {
          del(k);
          try {
            write();
            return '';
          } catch {
            /* still full, so drop the next one */
          }
        }
        return 'full';
      }
      if (++saves % 25 === 0) put(KEYS_USED.bak, s);
      return '';
    },

    /* ---------- undo ---------- */
    pushUndo(before, after, label, now = Date.now()) {
      const snap = { ...before };
      for (const k of SKIP) delete snap[k];
      const hist = histChange(before.hist, after.hist);
      undo.push({ label, at: now, snap, hist });
      if (undo.length > MAX_UNDO) undo.shift();
      if (!put(KEYS_USED.undo, JSON.stringify(undo))) del(KEYS_USED.undo);
    },
    lastUndo: () => undo[undo.length - 1] || null,
    /** The session as it was before the last change, or null. */
    popUndo(d) {
      const u = undo.pop();
      if (!u) return null;
      put(KEYS_USED.undo, JSON.stringify(undo));
      const kept = {};
      for (const k of SKIP) kept[k] = d[k];
      // An undone result takes its match off the live scoreboard too.
      return { d: { ...u.snap, ...kept, hist: histRestore(d.hist, u.hist) }, label: u.label };
    },
    clearUndo() {
      undo = [];
      del(KEYS_USED.undo);
    },

    /* ---------- backups ---------- */
    backup(d, why, now = Date.now()) {
      if (!d.players.length && !d.hist.length) return;
      const list = this.backups();
      list.unshift({ id: uid(), at: now, why, players: d.players.length, matches: d.hist.length, d });
      list.length = Math.min(list.length, MAX_BACKUPS);
      while (list.length && !put(KEYS_USED.backups, JSON.stringify(list))) list.pop();
    },
    backups() {
      const list = read(KEYS_USED.backups);
      return Array.isArray(list) ? list.filter((b) => b && b.id && b.d) : [];
    },

    /** The untouched copy from before SmashTrack 1.0, or null. */
    oldCopy: () => read(KEYS_USED.old),
    dropBackups() {
      del(KEYS_USED.backups);
      del(KEYS_USED.old);
    },

    /* ---------- settings for this device ---------- */
    prefs() {
      const p = read(KEYS_USED.prefs);
      return p && typeof p === 'object' && !Array.isArray(p) ? p : {};
    },
    savePrefs: (p) => put(KEYS_USED.prefs, JSON.stringify(p)),
    flag: (k) => get(KEYS_USED[k]) === '1',
    setFlag: (k) => put(KEYS_USED[k], '1'),
    /** Erases everything except the automatic backups, so even this can be undone. */
    erase() {
      for (const k of [KEY, KEYS_USED.bak, KEYS_USED.undo, KEYS_USED.prefs]) del(k);
      undo = [];
    }
  };
}

/* What changed between two history lists, kept small: usually one entry. */
function histChange(before, after) {
  const was = new Map(before.map((h, i) => [h.id, [h, i]]));
  const now = new Set(after.map((h) => h.id));
  const added = after.filter((h) => !was.has(h.id)).map((h) => h.id);
  const changed = [];
  const removed = [];
  for (const h of after) if (was.has(h.id) && JSON.stringify(was.get(h.id)[0]) !== JSON.stringify(h)) changed.push(was.get(h.id)[0]);
  for (const [id, [h, i]] of was) if (!now.has(id)) removed.push([i, h]);
  return { added, changed, removed };
}
function histRestore(hist, { added, changed, removed }) {
  const drop = new Set(added);
  const old = new Map(changed.map((h) => [h.id, h]));
  const out = hist.filter((h) => !drop.has(h.id)).map((h) => old.get(h.id) || h);
  for (const [i, h] of removed) out.splice(i, 0, h);
  return out;
}
