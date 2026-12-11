/* Recording, correcting and removing results, and changing who is in the
   session. Every function changes the session it is given. */
import { uid, clamp } from './util.js';
import { Pl, nm, isLive, isHalf, seated, newPlayer, courtName } from './model.js';
import { mark } from './match.js';
import { compWin, compUnwin, compLocked, purgeComp } from './competition.js';
import { joinQueue } from './allocate.js';
import { flip, totals } from './sports.js';
import { MAX_HIST, MAX_PLAYERS } from './constants.js';

/* ---------- results ---------- */
/** Adds (by = 1) or takes back (by = -1) a result from its players' records.
 *  Results from before the stats were last reset no longer count. */
function tally(d, h, by) {
  if (d.since && h.ts < d.since) return;
  const t = totals(h.sc);
  const add = (p, k, n) => (p[k] = Math.max(0, (p[k] || 0) + n * by));
  for (const [ids, key, pf, pa] of [
    [h.wi, 'wins', t.pa, t.pb],
    [h.li, 'losses', t.pb, t.pa]
  ])
    for (const id of ids) {
      const p = Pl(d, id);
      if (!p) continue;
      add(p, 'games', 1);
      add(p, key, 1);
      add(p, 'pf', pf);
      add(p, 'pa', pa);
    }
}
/** Rebuilds streaks from the match list, after a result has been changed. */
export function restreak(d, ids) {
  const played = d.hist.filter((h) => !h.nr && !(d.since && h.ts < d.since)).sort((a, b) => a.ts - b.ts || a.n - b.n);
  for (const id of new Set(ids)) {
    const p = Pl(d, id);
    if (!p) continue;
    let run = 0;
    let best = 0;
    for (const h of played) {
      if (h.wi.includes(id)) run = run > 0 ? run + 1 : 1;
      else if (h.li.includes(id)) run = run < 0 ? run - 1 : -1;
      best = Math.max(best, run);
    }
    p.streak = run;
    p.best = best;
  }
}
/** Records the winner on a court. sc is [[side a, side b], ...], or nothing.
 *  Returns the history entry, or null if there was nothing to record. */
export function recordWin(d, cid, side, { sc = null, to = false, now = Date.now() } = {}) {
  const c = d.courts.find((x) => x.id === cid);
  if (!c || !isLive(c.m)) return null;
  const m = c.m;
  const W = side === 'a' ? m.t1 : m.t2;
  const L = side === 'a' ? m.t2 : m.t1;
  for (const p of d.players) if (p.cool > 0) p.cool--;

  const h = {
    id: uid(),
    n: ++d.gn,
    w: W.map((id) => nm(d, id)),
    l: L.map((id) => nm(d, id)),
    wi: [...W],
    li: [...L],
    style: d.s.style,
    sport: d.s.sport,
    fmt: m.fmt || d.s.fmt,
    lbl: m.lbl || courtName(d, c),
    dur: Math.max(1, Math.round((now - (m.st || now)) / 1000)),
    ts: now,
    comp: !!m.mid
  };
  if (sc) h.sc = side === 'a' ? sc : flip(sc);
  if (sc && to) h.to = true;
  if (m.mid) h.mid = m.mid;
  d.hist.unshift(h);
  if (d.hist.length > MAX_HIST) d.hist.length = MAX_HIST;
  tally(d, h, 1);
  for (const [ids, won] of [
    [W, true],
    [L, false]
  ])
    for (const id of ids) {
      const p = Pl(d, id);
      if (!p) continue;
      p.streak = won ? Math.max(0, p.streak) + 1 : Math.min(0, p.streak) - 1;
      p.best = Math.max(p.best || 0, p.streak);
      p.seat = now;
    }
  if (d.sb.cid === cid) clearBoard(d);

  // The court keeps showing the finished match, so whoever is watching can
  // still read who won while the next one is being made.
  const done = { ...m, done: true, win: side, endedAt: now, hid: h.id };
  if (sc) done.sc = sc;
  delete done.clk;
  if (m.mid && d.comp) compWin(d, m.mid, side, sc);
  else if (d.s.style === 'kotc') {
    const hold = (m.hold || 0) + 1;
    if (!d.s.kotc.cap || hold < d.s.kotc.cap) {
      c.m = holder(W, L, hold, h.id, now);
      return h;
    }
    for (const id of W) {
      const p = Pl(d, id);
      if (p) p.cool = d.s.kotc.cool || 0;
    }
  }
  c.m = done;
  return h;
}
const holder = (W, L, hold, hid, now) => ({ t1: [...W], t2: [], beat: [...L], st: now, hold, hid, tags: [] });

/** Changes a past result. side 'keep' or 'swap' says who won; sc is from the
 *  new winner's point of view. Returns '' or the reason it was refused. */
export function editResult(d, hid, { side = 'keep', sc = null, to = false, now = Date.now() } = {}) {
  const h = d.hist.find((x) => x.id === hid);
  if (!h) return 'That result is no longer there';
  const swap = side === 'swap';
  if (swap && h.comp) {
    const why = h.mid ? compLocked(d, h.mid) : 'Competition results from before this version are final';
    if (why) return why;
  }
  if (h.nr) {
    delete h.nr;
    for (const id of [...h.wi, ...h.li]) {
      const p = Pl(d, id);
      if (p) p.base = Math.max(0, (p.base || 0) - 1);
    }
  } else tally(d, h, -1);
  if (swap) {
    [h.w, h.l] = [h.l, h.w];
    [h.wi, h.li] = [h.li, h.wi];
  }
  if (sc) h.sc = sc;
  else delete h.sc;
  if (sc && to) h.to = true;
  else delete h.to;
  tally(d, h, 1);
  restreak(d, [...h.wi, ...h.li]);

  const m = h.mid && d.comp && d.comp.ms.find((x) => x.id === h.mid);
  if (m && m.w) {
    const aWon = swap ? m.w !== m.ea : m.w === m.ea;
    const points = sc ? (aWon ? sc : flip(sc)) : null;
    if (swap) {
      compUnwin(d, h.mid);
      compWin(d, h.mid, aWon ? 'a' : 'b', points);
    } else if (points) m.sc = points;
    else delete m.sc;
  }
  for (const c of d.courts) {
    if (!c.m || c.m.hid !== hid) continue;
    if (c.m.done) {
      if (swap) c.m.win = c.m.win === 'a' ? 'b' : 'a';
      if (sc) c.m.sc = c.m.win === 'a' ? sc : flip(sc);
      else delete c.m.sc;
    } else if (swap && isHalf(c.m)) {
      // King of the Court: the corrected winners are the ones who stay on,
      // unless they have already been sent to another court.
      const busy = seated(d);
      c.m = h.wi.some((id) => busy.has(id) || !Pl(d, id)) ? null : holder(h.wi, h.li, 1, hid, now);
    }
  }
  return '';
}
/** Deletes a result as if it never counted. Returns '' or why it was refused. */
export function removeResult(d, hid) {
  const h = d.hist.find((x) => x.id === hid);
  if (!h) return '';
  if (h.mid && d.comp && d.comp.ms.some((m) => m.id === h.mid)) {
    const why = compLocked(d, h.mid);
    if (why) return why;
    compUnwin(d, h.mid);
  }
  if (!h.nr) tally(d, h, -1);
  d.hist = d.hist.filter((x) => x !== h);
  restreak(d, [...h.wi, ...h.li]);
  for (const c of d.courts) if (c.m && c.m.hid === hid) c.m = null;
  return '';
}

/* ---------- the live scoreboard ---------- */
export function clearBoard(d) {
  Object.assign(d.sb, { a: 0, b: 0, h: [], g: [], cid: null, flip: false, na: 'Side A', nb: 'Side B' });
}

/* ---------- people ---------- */
export function addPlayers(d, names, now = Date.now()) {
  const have = new Set(d.players.map((p) => p.name.toLowerCase()));
  const added = [];
  let dupes = 0;
  let full = 0;
  for (const raw of names) {
    const name = raw.trim().replace(/\s+/g, ' ').slice(0, 40);
    if (!name) continue;
    if (have.has(name.toLowerCase())) dupes++;
    else if (d.players.length >= MAX_PLAYERS) full++;
    else {
      have.add(name.toLowerCase());
      const p = newPlayer(name, now);
      d.players.push(p);
      if (d.round || d.hist.some((h) => !h.sid)) joinQueue(d, p, now);
      added.push(p);
    }
  }
  return { added, dupes, full };
}
export function setStatus(d, id, status, now = Date.now()) {
  const p = Pl(d, id);
  if (!p || p.status === status) return;
  p.status = status;
  // Coming back joins the back of the queue, so nobody jumps ahead by leaving.
  if (status === 'in') joinQueue(d, p, now);
}
export function pairUp(d, a, b) {
  unpair(d, a);
  unpair(d, b);
  d.pairs[a] = b;
  d.pairs[b] = a;
}
export function unpair(d, id) {
  const mate = d.pairs[id];
  delete d.pairs[id];
  if (mate) delete d.pairs[mate];
}
/** Removes players for good. Returns how many matches became walkovers. */
export function removePlayers(d, ids) {
  const gone = new Set(ids);
  d.players = d.players.filter((p) => !gone.has(p.id));
  for (const id of ids) unpair(d, id);
  for (const c of d.courts) {
    const m = c.m;
    if (!m) continue;
    const t1 = m.t1.filter((id) => !gone.has(id));
    const t2 = (m.t2 || []).filter((id) => !gone.has(id));
    if (t1.length === m.t1.length && t2.length === (m.t2 || []).length) continue;
    // A competition pair can finish short-handed. Anyone else goes back to
    // the queue, keeping the place their wait has earned.
    if (isLive(m) && m.mid && t1.length && t2.length) Object.assign(m, { t1, t2 });
    else if (!(isLive(m) && m.mid)) {
      if (isLive(m)) mark(d, m, -1);
      c.m = null;
    }
  }
  return d.comp ? purgeComp(d, ids) : 0;
}
/** Two people trade places: on court, in the queue, or in the draw. */
export function swapPlayers(d, a, b) {
  if (a === b || !Pl(d, a) || !Pl(d, b)) return false;
  const trade = (ids) => ids.map((id) => (id === a ? b : id === b ? a : id));
  const hit = d.courts.filter((c) => c.m && !c.m.done && [...c.m.t1, ...(c.m.t2 || [])].some((id) => id === a || id === b));
  if (!hit.length) return false;
  for (const c of hit) {
    if (isLive(c.m)) mark(d, c.m, -1);
    c.m.t1 = trade(c.m.t1);
    c.m.t2 = trade(c.m.t2 || []);
    if (isLive(c.m)) mark(d, c.m);
  }
  if (d.comp)
    for (const e of d.comp.ents)
      if (e.ids.includes(a) || e.ids.includes(b)) {
        e.ids = trade(e.ids);
        e.name = e.ids.map((id) => nm(d, id)).join(' & ');
      }
  for (const id of [a, b]) if (seated(d).has(id)) Pl(d, id).status = 'in';
  return true;
}

/* ---------- courts ---------- */
export function setCourtCount(d, n, max) {
  n = clamp(n, 1, max);
  while (d.courts.length < n) d.courts.push({ id: uid(), m: null });
  while (d.courts.length > n) {
    const { m } = d.courts.pop();
    if (isLive(m)) mark(d, m, -1);
  }
  d.s.courts = n;
}
