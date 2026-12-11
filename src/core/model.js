/* The session: its shape, and the one gate every saved session or opened file
   passes through. Version 2 adds sports, scores, skill levels and court clocks;
   version 1 files (SmashTrack 0.9) have no "ver" and load unchanged. */
import { KEYS, KTOK, MAX_COURTS, MAX_HIST, MAX_PLAYERS, ST, COMP, VIEWS } from './constants.js';
import { SPORTS, MIN_TARGET, MAX_TARGET } from './sports.js';
import { clamp, num, pick1, bool, uid } from './util.js';
import { MAX_LEFT } from './clock.js';

export const VER = 2;

export function fresh() {
  return {
    ver: VER,
    v: 'dash',
    players: [],
    pairs: {},
    courts: [
      { id: 'c1', m: null },
      { id: 'c2', m: null },
      { id: 'c3', m: null }
    ],
    hist: [],
    gn: 0,
    met: {},
    ptn: {},
    round: 0,
    comp: null,
    sessions: [],
    savedAt: 0,
    touchedAt: 0,
    since: 0,
    fills: [], // when courts were last filled, to see who has been passed over
    club: 'Albany Senior High School',
    s: {
      sport: 'badminton',
      score: { target: 21, best: 1 },
      ask: true,
      clock: 'all',
      fmt: 'doubles',
      courts: 3,
      len: 12,
      brk: 0,
      o: {
        newOpp: true,
        skill: false,
        sound: true,
        vibrate: true,
        noPtn: true,
        rest: true,
        auto: false,
        courtWarn: true,
        lockScores: false
      },
      style: 'casual',
      casual: { rounds: 0, cap: 0, rest: 0 },
      kotc: { cap: 3, cool: 0, src: 'fewest', noRematch: false },
      tour: { seed: 'random', third: true, cons: false, confirm: false },
      league: { rounds: 1, pools: 'one', finals: 'off', confirm: false }
    },
    t: { len: 720, left: 720, run: false, end: 0 },
    sb: { a: 0, b: 0, na: 'Side A', nb: 'Side B', h: [], g: [], cid: null, flip: false },
    keys: {},
    theme: 'dark'
  };
}
export function newPlayer(name, now = Date.now()) {
  return {
    id: uid(),
    name,
    status: 'in',
    skill: 0,
    games: 0,
    wins: 0,
    losses: 0,
    pf: 0,
    pa: 0,
    streak: 0,
    best: 0,
    seat: now,
    cool: 0,
    base: 0
  };
}
// Fills in anything an older file is missing, however deeply nested.
export function dmerge(base, over) {
  if (!over || typeof over !== 'object' || Array.isArray(over)) return base;
  const out = Object.assign({}, base);
  Object.keys(over).forEach((k) => {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
    const b = out[k],
      o = over[k];
    if (o && typeof o === 'object' && !Array.isArray(o) && b && typeof b === 'object' && !Array.isArray(b)) out[k] = dmerge(b, o);
    // A setting group replaced by a plain value would break everything below it.
    else if (b && typeof b === 'object' && !Array.isArray(b) && (!o || typeof o !== 'object')) return;
    else if (o !== undefined) out[k] = o;
  });
  return out;
}
const strs = (a) => (Array.isArray(a) ? a.map((x) => String(x)) : []);
const pos = (v) => Math.max(0, num(v, 0));
/** A score list [[a, b], ...], or null when it is not one. */
export function cleanScore(sc) {
  if (!Array.isArray(sc)) return null;
  const out = sc
    .filter((g) => Array.isArray(g) && g.length === 2 && g.every((n) => Number.isInteger(n) && n >= 0 && n < 200))
    .slice(0, 9)
    .map((g) => [g[0], g[1]]);
  return out.length ? out : null;
}
function cleanClock(t, len) {
  const c = Object.assign({ len, left: len, run: false, end: 0 }, t && typeof t === 'object' ? t : {});
  c.len = clamp(Math.round(num(c.len, len)), 60, 3600);
  c.left = clamp(Math.round(num(c.left, c.len)), 0, MAX_LEFT);
  c.end = num(c.end, 0);
  c.run = !!c.run && c.end > 0;
  return c;
}

/** Turns anything read from disk into a session that is safe to use, or null. */
export function sanitize(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const f = fresh(),
    d = dmerge(f, raw);
  d.ver = VER;
  const seen = new Set();
  d.players = (Array.isArray(raw.players) ? raw.players : [])
    .filter((p) => p && typeof p === 'object' && p.id != null && typeof p.name === 'string' && p.name.trim())
    .filter((p) => !seen.has(String(p.id)) && seen.add(String(p.id)))
    .slice(0, MAX_PLAYERS)
    .map((p) => ({
      id: String(p.id),
      name: p.name.trim().slice(0, 40),
      status: p.status === 'away' ? 'away' : 'in',
      skill: clamp(Math.round(num(p.skill, 0)), 0, 5),
      games: pos(p.games),
      wins: pos(p.wins),
      losses: pos(p.losses),
      pf: pos(p.pf),
      pa: pos(p.pa),
      streak: num(p.streak, 0),
      best: pos(p.best),
      seat: num(p.seat, 0),
      cool: pos(p.cool),
      base: pos(p.base)
    }));
  const ids = new Set(d.players.map((p) => p.id));
  const len = clamp(Math.round(num(d.s.len, 12)), 1, 60);
  const rc = Array.isArray(raw.courts) && raw.courts.length ? raw.courts : f.courts;
  const onCourt = new Set(),
    cids = new Set();
  d.courts = rc.slice(0, MAX_COURTS).map((c, i) => {
    let id = c && c.id ? String(c.id) : 'c' + (i + 1);
    if (cids.has(id)) id = uid();
    cids.add(id);
    const court = { id, m: null };
    if (c && c.m && Array.isArray(c.m.t1)) {
      const t1 = c.m.t1.map(String).filter((x) => ids.has(x)),
        t2 = strs(c.m.t2).filter((x) => ids.has(x));
      // Nobody can be playing on two courts at once.
      const clash = !c.m.done && [...t1, ...t2].some((x) => onCourt.has(x));
      if (t1.length && !clash) {
        court.m = Object.assign({}, c.m, { t1, t2, tags: strs(c.m.tags).slice(0, 4), st: num(c.m.st, 0) });
        if (court.m.clk) court.m.clk = cleanClock(court.m.clk, len * 60);
        if (!c.m.done) [...t1, ...t2].forEach((x) => onCourt.add(x));
      }
    }
    return court;
  });
  d.hist = (Array.isArray(raw.hist) ? raw.hist : [])
    .filter((h) => h && h.id && Array.isArray(h.w) && Array.isArray(h.l))
    .slice(0, MAX_HIST)
    .map((h) => {
      const out = Object.assign({}, h, {
        id: String(h.id),
        n: pos(h.n),
        w: strs(h.w),
        l: strs(h.l),
        wi: strs(h.wi),
        li: strs(h.li),
        style: ST[h.style] ? h.style : 'casual',
        fmt: h.fmt === 'singles' ? 'singles' : 'doubles',
        lbl: String(h.lbl || 'Court').slice(0, 40),
        dur: pos(h.dur),
        ts: pos(h.ts),
        comp: !!h.comp
      });
      const sc = cleanScore(h.sc);
      if (sc) out.sc = sc;
      else delete out.sc;
      if (!SPORTS[out.sport]) delete out.sport;
      return out;
    });
  d.sessions = (Array.isArray(raw.sessions) ? raw.sessions : [])
    .filter((x) => x && x.id)
    .slice(0, 500)
    .map((x) => ({ id: String(x.id), ts: num(x.ts, 0), n: pos(x.n), players: pos(x.players), style: ST[x.style] ? x.style : 'casual' }));
  d.savedAt = pos(raw.savedAt);
  d.touchedAt = pos(raw.touchedAt);
  d.since = pos(raw.since);
  d.fills = (Array.isArray(raw.fills) ? raw.fills : [])
    .map(Number)
    .filter((t) => t > 0)
    .slice(-60);
  d.club = typeof raw.club === 'string' && raw.club.trim() ? raw.club.trim().slice(0, 60) : f.club;
  ['met', 'ptn', 'pairs'].forEach((k) => {
    if (!d[k] || typeof d[k] !== 'object' || Array.isArray(d[k])) d[k] = {};
  });
  Object.keys(d.pairs).forEach((k) => {
    if (!ids.has(k) || !ids.has(d.pairs[k]) || d.pairs[d.pairs[k]] !== k || d.pairs[k] === k) delete d.pairs[k];
  });
  if (d.comp && (typeof d.comp !== 'object' || !Array.isArray(d.comp.ents) || !Array.isArray(d.comp.ms))) d.comp = null;
  if (d.comp) {
    const c = d.comp;
    if (!c.adv || typeof c.adv !== 'object') c.adv = {};
    if (!c.byes || typeof c.byes !== 'object') c.byes = {};
    c.ents = c.ents.filter((e) => e && e.id && Array.isArray(e.ids));
    c.ms = c.ms.filter((m) => m && m.id);
    if (!c.id) c.id = uid();
  }
  const s = d.s;
  if (!ST[s.style]) s.style = 'casual';
  if (!SPORTS[s.sport]) s.sport = 'badminton';
  s.score = {
    target: clamp(Math.round(num(s.score && s.score.target, SPORTS[s.sport].target)), MIN_TARGET, MAX_TARGET),
    best: pick1(+(s.score && s.score.best), [1, 3, 5], 1)
  };
  s.ask = bool(s.ask, true);
  s.clock = pick1(s.clock, ['all', 'court'], 'all');
  s.fmt = s.fmt === 'singles' ? 'singles' : 'doubles';
  s.courts = d.courts.length;
  s.len = len;
  s.brk = clamp(Math.round(num(s.brk, 0) * 2) / 2, 0, 15);
  Object.keys(f.s.o).forEach((k) => {
    s.o[k] = bool(s.o[k], f.s.o[k]);
  });
  // Version 1 had two settings for who goes next; this is now the only one.
  if (raw.ver !== VER && s.casual.sortBy === 'games') s.o.rest = false;
  s.casual = {
    rounds: clamp(Math.round(num(s.casual.rounds, 0)), 0, 30),
    cap: clamp(Math.round(num(s.casual.cap, 0)), 0, 30),
    rest: clamp(Math.round(num(s.casual.rest, 0)), 0, 8)
  };
  s.kotc = {
    cap: clamp(Math.round(num(s.kotc.cap, 3)), 0, 10),
    cool: clamp(Math.round(num(s.kotc.cool, 0)), 0, 6),
    src: pick1(s.kotc.src, ['fewest', 'random'], 'fewest'),
    noRematch: bool(s.kotc.noRematch, false)
  };
  s.tour = {
    seed: pick1(s.tour.seed, ['random', 'record'], 'random'),
    third: bool(s.tour.third, true),
    cons: bool(s.tour.cons, false),
    confirm: bool(s.tour.confirm, false)
  };
  s.league = {
    rounds: +s.league.rounds === 2 ? 2 : 1,
    pools: pick1(s.league.pools, ['one', 'two'], 'one'),
    finals: pick1(s.league.finals, ['off', 'top2', 'top4'], 'off'),
    confirm: bool(s.league.confirm, false)
  };
  if (!VIEWS.some((v) => v[0] === d.v)) d.v = 'dash';
  d.theme = d.theme === 'light' ? 'light' : 'dark';
  d.round = pos(d.round);
  d.gn = pos(d.gn);
  d.t = cleanClock(d.t, len * 60);
  const sb = d.sb;
  sb.a = Math.round(pos(sb.a));
  sb.b = Math.round(pos(sb.b));
  sb.na = typeof sb.na === 'string' ? sb.na.slice(0, 80) : 'Side A';
  sb.nb = typeof sb.nb === 'string' ? sb.nb.slice(0, 80) : 'Side B';
  sb.h = Array.isArray(sb.h) ? sb.h.filter((k) => k === 'a' || k === 'b').slice(-2000) : [];
  sb.g = cleanScore(sb.g) || [];
  sb.flip = bool(sb.flip, false);
  sb.cid = d.courts.some((c) => c.id === sb.cid && isLive(c.m)) ? sb.cid : null;
  // Custom shortcuts. Anything unassignable or already claimed is dropped, so
  // a stale file can never bind one key to two actions.
  const src = raw.keys && typeof raw.keys === 'object' && !Array.isArray(raw.keys) ? raw.keys : {};
  const kk = {},
    used = new Set();
  KEYS.forEach(([id]) => {
    const v = src[id];
    if (typeof v === 'string' && KTOK.test(v) && !used.has(v)) {
      kk[id] = v;
      used.add(v);
    }
  });
  d.keys = kk;
  d.swap = null;
  ['_added', '_short', '_invite', '_why'].forEach((k) => delete d[k]);
  return d;
}

/* ---------- lookups ---------- */
export const Pl = (d, id) => d.players.find((p) => p.id === id);
export const nm = (d, id) => (Pl(d, id) || { name: '-' }).name;
export const tname = (d, ids) => ids.map((i) => nm(d, i)).join(' & ');
// A finished match stays on its court so the result can be read, but its
// players are free again in every other way.
export const isDone = (m) => !!(m && m.done);
export const isLive = (m) => !!(m && !m.done && (m.t1 || []).length && (m.t2 || []).length);
/** A King of the Court winner waiting for somebody to play. */
export const isHalf = (m) => !!(m && !m.done && (m.t1 || []).length && !(m.t2 || []).length);
export const isFree = (c) => !c.m || isDone(c.m);
export const liveCourts = (d) => d.courts.filter((c) => isLive(c.m)).length;
export function seated(d) {
  const s = new Set();
  d.courts.forEach((c) => {
    if (c.m && !c.m.done) [...(c.m.t1 || []), ...(c.m.t2 || [])].forEach((i) => s.add(i));
  });
  return s;
}
export const per = (d) => (d.s.fmt === 'doubles' ? 4 : 2);
export const isComp = (d) => COMP.indexOf(d.s.style) >= 0;
export const playersIn = (d) => d.players.filter((p) => p.status === 'in');
export const rate = (p) => (p.games ? p.wins / p.games : 0.5);
/** 1 to 5. Uses the level somebody was given, or else their results so far. */
export const skillOf = (p) => p.skill || 1 + 4 * ((p.wins + 2) / (p.games + 4));
/** Matches in this session that have a result. */
export const liveMatches = (d) => d.hist.filter((h) => !h.sid && !h.nr).length;
export const courtName = (d, c) => SPORTS[d.s.sport].place + ' ' + (d.courts.indexOf(c) + 1);
