/* Tournaments and leagues.

   d.comp = {id, style, fmt, ents, ms, adv, phase, champ, round, rounds}
   An entrant is {id, name, ids, pool}. A match is {id, br, rd, slot, ea, eb, w,
   l, sc}, where br is 'main', 'bronze' (3rd place), 'cons' (consolation) or
   'po' (league playoff).

   Later knockout rounds are worked out from the first-round matches and byes
   each time, rather than pushed forward as results arrive. That keeps a draw
   moving when somebody leaves part-way, and lets a match start as soon as both
   of its players are known. */
import { uid, shuffle } from './util.js';
import { Pl, tname, rate, seated, playersIn, isLive } from './model.js';
import { mark, newMatch } from './match.js';
import { totals } from './sports.js';

/* ---------- the draw ---------- */
export function buildEntrants(d, rng = Math.random) {
  const ins = playersIn(d);
  if (d.s.fmt === 'singles') return { ents: ins.map((p) => ({ id: uid(), name: p.name, ids: [p.id] })), left: [] };
  const ents = [];
  const used = new Set();
  const add = (a, b) => ents.push({ id: uid(), name: a.name + ' & ' + b.name, ids: [a.id, b.id] });
  for (const p of ins) {
    const mate = ins.find((x) => x.id === d.pairs[p.id]);
    if (!mate || used.has(p.id)) continue;
    used.add(p.id).add(mate.id);
    add(p, mate);
  }
  let rest = ins.filter((p) => !used.has(p.id));
  if ((d.s[d.s.style] || {}).seed === 'record') rest.sort((a, b) => rate(b) - rate(a) || b.wins - a.wins);
  else rest = shuffle(rest, rng);
  for (let i = 0; i + 1 < rest.length; i += 2) add(rest[i], rest[i + 1]);
  return { ents, left: rest.length % 2 ? [rest[rest.length - 1].id] : [] };
}
/** Seeds in draw order, so 1 and 2 can only meet in the final. */
export function seedOrder(n) {
  let order = [0];
  while (order.length < n) {
    const m = order.length * 2;
    order = order.flatMap((v) => [v, m - 1 - v]);
  }
  return order;
}
const sizeKey = (br) => (br === 'main' ? 'mainSize' : 'size_' + br);
const brSize = (c, br) => c[sizeKey(br)] || c.mainSize || 2;
const roundsIn = (c, br) => Math.log2(brSize(c, br));

function makeBracket(c, ents, br) {
  const size = 2 ** Math.ceil(Math.log2(Math.max(2, ents.length)));
  const slots = seedOrder(size).map((i) => ents[i] || null);
  c[sizeKey(br)] = size;
  for (let i = 0; i < size; i += 2) {
    const a = slots[i];
    const b = slots[i + 1];
    if (a && b) c.ms.push({ id: uid(), br, rd: 1, slot: i / 2, ea: a.id, eb: b.id, w: null });
    // A bye is remembered as already being in round two.
    else if (a || b) c.adv[br + ':2:' + Math.floor(i / 4) + ':' + ((i / 2) % 2)] = (a || b).id;
  }
}
/** Round-robin fixtures: a list of rounds, each a list of [a, b]. */
export function roundRobin(ents) {
  const l = [...ents];
  if (l.length % 2) l.push(null);
  const rounds = [];
  for (let r = 0; r < l.length - 1; r++) {
    const rd = [];
    for (let i = 0; i < l.length / 2; i++) {
      const a = l[i];
      const b = l[l.length - 1 - i];
      if (a && b) rd.push([a, b]);
    }
    rounds.push(rd);
    l.splice(1, 0, l.pop());
  }
  return rounds;
}
export function startComp(d, rng = Math.random) {
  const style = d.s.style;
  const { ents, left } = buildEntrants(d, rng);
  d.comp = null;
  if (ents.length < 2) return;
  const c = {
    id: uid(),
    style,
    fmt: d.s.fmt,
    ents,
    left,
    ms: [],
    adv: {},
    byes: {},
    gone: {},
    round: 1,
    rounds: 0,
    phase: 'main',
    champ: null,
    fin: false,
    mainSize: 0
  };
  d.comp = c;
  if (style === 'tour') {
    const strength = (e) => e.ids.reduce((s, id) => s + rate(Pl(d, id)), 0) / e.ids.length;
    const seeds = d.s.tour.seed === 'record' ? [...ents].sort((a, b) => strength(b) - strength(a)) : shuffle(ents, rng);
    makeBracket(c, seeds, 'main');
    c.rounds = roundsIn(c, 'main');
    return;
  }
  const two = d.s.league.pools === 'two' && ents.length >= 4;
  const pools = two ? [ents.filter((e, i) => i % 2 === 0), ents.filter((e, i) => i % 2 === 1)] : [ents];
  pools.forEach((g, i) => g.forEach((e) => (e.pool = two ? 'AB'[i] : null)));
  const fixtures = pools.map(roundRobin);
  const longest = Math.max(...fixtures.map((f) => f.length));
  for (let pass = 0; pass < d.s.league.rounds; pass++)
    for (let r = 0; r < longest; r++) {
      const rd = ++c.rounds;
      let slot = 0;
      for (const f of fixtures)
        for (const pair of f[r] || []) {
          const [a, b] = pass ? [pair[1], pair[0]] : pair;
          c.ms.push({ id: uid(), br: 'main', rd, slot: slot++, ea: a.id, eb: b.id, w: null });
        }
    }
}

/* ---------- names and labels ---------- */
export const eName = (c, id) => (c.ents.find((e) => e.id === id) || { name: (c.gone || {})[id] || '-' }).name;
export const poolsOf = (c) => (c.ents.some((e) => e.pool) ? ['A', 'B'] : [null]);

function knockLabel(size, rd) {
  const left = size / 2 ** (rd - 1);
  if (left <= 2) return 'Final';
  if (left === 4) return 'Semi-final';
  if (left === 8) return 'Quarter-final';
  return 'Round of ' + left;
}
export function roundLabel(c, m) {
  if (m.br === 'bronze') return '3rd place';
  if (m.br === 'cons') return 'Consolation ' + knockLabel(brSize(c, 'cons'), m.rd).toLowerCase();
  if (m.br === 'po') return knockLabel(brSize(c, 'po'), m.rd);
  if (c.style === 'tour') return knockLabel(c.mainSize, m.rd);
  const pool = (c.ents.find((e) => e.id === m.ea) || {}).pool;
  return 'Round ' + m.rd + (pool ? ', pool ' + pool : '');
}

/* ---------- league tables ---------- */
/** Ranks rows on wins, then head-to-head when exactly two are level, then game
 *  difference, point difference and points scored. Rows still level share a
 *  rank and are marked tied. beat(a, b) is a's wins over b, less b's over a. */
export function rank(rows, beat) {
  const keys = [(r) => r.w, (r) => (r.gf || 0) - (r.ga || 0), (r) => (r.pf || 0) - (r.pa || 0), (r) => r.pf || 0];
  const split = (group, k) => {
    if (group.length < 2) return [group];
    if (group.length === 2 && k > 0 && beat) {
      const h = beat(group[0], group[1]);
      if (h) return h > 0 ? [[group[0]], [group[1]]] : [[group[1]], [group[0]]];
    }
    if (k === keys.length) return [group];
    const by = new Map();
    for (const r of group) by.set(keys[k](r), [...(by.get(keys[k](r)) || []), r]);
    return [...by.keys()].sort((a, b) => b - a).flatMap((v) => split(by.get(v), k + 1));
  };
  const out = [];
  for (const g of split([...rows], 0)) {
    const place = out.length + 1;
    g.sort((a, b) => (a.l || 0) - (b.l || 0) || a.name.localeCompare(b.name));
    for (const r of g) out.push(Object.assign(r, { rank: place, tied: g.length > 1 }));
  }
  return out;
}
/** League table rows, ranked. Give a pool to rank just that pool. */
export function leagueTable(d, pool = null) {
  const c = d.comp;
  if (!c) return [];
  const rows = c.ents.filter((e) => !pool || e.pool === pool).map((e) => ({ id: e.id, name: e.name, pool: e.pool || null, p: 0, w: 0, l: 0, gf: 0, ga: 0, pf: 0, pa: 0 }));
  const by = new Map(rows.map((r) => [r.id, r]));
  const won = {};
  for (const m of c.ms) {
    if (m.br !== 'main' || !m.w) continue;
    const t = totals(m.sc);
    const key = m.w + '>' + (m.w === m.ea ? m.eb : m.ea);
    won[key] = (won[key] || 0) + 1;
    for (const [id, gf, ga, pf, pa] of [
      [m.ea, t.ga, t.gb, t.pa, t.pb],
      [m.eb, t.gb, t.ga, t.pb, t.pa]
    ]) {
      const r = by.get(id);
      if (!r) continue;
      r.p++;
      r[m.w === id ? 'w' : 'l']++;
      r.gf += gf;
      r.ga += ga;
      r.pf += pf;
      r.pa += pa;
    }
  }
  return rank(rows, (a, b) => (won[a.id + '>' + b.id] || 0) - (won[b.id + '>' + a.id] || 0));
}

/* ---------- moving the competition on ---------- */
const matchAt = (c, br, rd, slot) => c.ms.find((m) => m.br === br && m.rd === rd && m.slot === slot);
const isIn = (c, id) => !!id && c.ents.some((e) => e.id === id);

/** Who comes out of a place in the draw: {id}, {pending} or {} for nobody.
 *  Creates the match once both of its players are known. */
function outOf(c, br, rd, slot) {
  const m = matchAt(c, br, rd, slot);
  const entrant = (id) => (isIn(c, id) ? { id } : {});
  if (m) return m.w ? entrant(m.w) : { pending: true };
  if (rd === 1) return entrant(c.adv[br + ':2:' + Math.floor(slot / 2) + ':' + (slot % 2)]);
  const a = outOf(c, br, rd - 1, slot * 2);
  const b = outOf(c, br, rd - 1, slot * 2 + 1);
  if (a.pending || b.pending) return { pending: true };
  if (!a.id || !b.id) return a.id ? a : b;
  c.ms.push({ id: uid(), br, rd, slot, ea: a.id, eb: b.id, w: null });
  return { pending: true };
}
function finish(c, champ) {
  c.champ = champ || null;
  c.phase = 'done';
}
/** Creates whatever can be played next, and spots a winner. */
export function advance(d) {
  const c = d.comp;
  if (!c) return;
  if (c.ents.length < 2) finish(c, c.ents.length ? c.ents[0].name : null);
  else if (c.style === 'tour') advanceKnockout(d, c);
  else advanceLeague(d, c);
}
function advanceKnockout(d, c) {
  const R = roundsIn(c, 'main');
  const end = outOf(c, 'main', R, 0);
  const semis = R > 1 ? [matchAt(c, 'main', R - 1, 0), matchAt(c, 'main', R - 1, 1)] : [];
  if (d.s.tour.third && semis.length && semis.every((m) => m && m.w && isIn(c, m.l)) && !c.ms.some((m) => m.br === 'bronze'))
    c.ms.push({ id: uid(), br: 'bronze', rd: 1, slot: 0, ea: semis[0].l, eb: semis[1].l, w: null });
  // With four entrants the first-round losers are the semi-final losers, so a
  // consolation bracket would only repeat the 3rd place match.
  if (d.s.tour.cons && !c.consMade && !(d.s.tour.third && R === 2)) {
    const r1 = c.ms.filter((m) => m.br === 'main' && m.rd === 1);
    if (r1.length && r1.every((m) => m.w)) {
      const losers = r1.map((m) => c.ents.find((e) => e.id === m.l)).filter(Boolean);
      if (losers.length > 1 && !c.ms.some((m) => m.br === 'cons')) makeBracket(c, losers, 'cons');
      c.consMade = true;
    }
  }
  if (c.ms.some((m) => m.br === 'cons')) outOf(c, 'cons', roundsIn(c, 'cons'), 0);
  const open = c.ms.filter((m) => m.br === 'main' && !m.w).map((m) => m.rd);
  c.round = open.length ? Math.min(...open) : R;
  if (!end.pending) finish(c, end.id ? eName(c, end.id) : null);
}
function advanceLeague(d, c) {
  const mains = c.ms.filter((m) => m.br === 'main');
  const open = mains.filter((m) => !m.w).map((m) => m.rd);
  c.round = open.length ? Math.min(...open) : c.rounds || 1;
  if (open.length) return;
  const pools = poolsOf(c);
  if (!c.fin && d.s.league.finals !== 'off') {
    const each = (d.s.league.finals === 'top4' ? 4 : 2) / pools.length;
    const tables = pools.map((p) => leagueTable(d, p));
    // Interleaving the pools seeds their winners apart, so A1 meets B2.
    const top = [];
    for (let i = 0; i < each; i++) for (const t of tables) if (t[i]) top.push(c.ents.find((e) => e.id === t[i].id));
    if (top.length > 1) {
      makeBracket(c, top, 'po');
      c.fin = true;
    }
  }
  if (c.fin) {
    const end = outOf(c, 'po', roundsIn(c, 'po'), 0);
    if (!end.pending) finish(c, end.id ? eName(c, end.id) : null);
    return;
  }
  const winners = pools.map((p) => {
    const first = leagueTable(d, p)
      .filter((r) => r.rank === 1)
      .map((r) => r.name);
    return first.join(' and ') + (p ? ' (pool ' + p + ')' : '');
  });
  finish(c, winners.join(', '));
}
/** Records a competition result. sc is from side A's point of view. */
export function compWin(d, mid, side, sc) {
  const m = d.comp && d.comp.ms.find((x) => x.id === mid);
  if (!m || m.w) return;
  m.w = side === 'a' ? m.ea : m.eb;
  m.l = side === 'a' ? m.eb : m.ea;
  if (sc) m.sc = sc;
  advance(d);
}
/** Puts the next matches onto the given courts. */
export function seatComp(d, courts, now = Date.now()) {
  const c = d.comp;
  advance(d);
  const playing = new Set(d.courts.filter((x) => isLive(x.m)).map((x) => x.m.mid));
  const busy = seated(d);
  const people = (id) => (c.ents.find((e) => e.id === id) || { ids: [] }).ids;
  const open = c.ms.filter((m) => !m.w && !playing.has(m.id)).sort((a, b) => a.rd - b.rd || a.slot - b.slot);
  const here = (id) => (Pl(d, id) || {}).status === 'in';
  let added = 0;
  for (const court of courts) {
    const i = open.findIndex((m) => [...people(m.ea), ...people(m.eb)].every((id) => here(id) && !busy.has(id)));
    if (i < 0) break;
    const [m] = open.splice(i, 1);
    const label = roundLabel(c, m);
    court.m = newMatch(d, people(m.ea), people(m.eb), { mid: m.id, fmt: c.fmt || d.s.fmt, lbl: label, tags: [label] }, now);
    for (const id of [...court.m.t1, ...court.m.t2]) busy.add(id);
    mark(d, court.m);
    added++;
  }
  if (added) return { added, why: '' };
  const away = open.some((m) => [...people(m.ea), ...people(m.eb)].some((id) => !here(id)));
  return { added, why: away ? 'away' : c.ms.some((m) => !m.w) ? 'waiting' : 'done' };
}

/* ---------- corrections ---------- */
/** The matches that only exist, or have their players, because of this one. */
function dependents(c, m) {
  if (m.br === 'bronze') return [];
  if (c.style === 'league' && m.br === 'main') return c.ms.filter((x) => x.br === 'po');
  const out = [];
  // Skip past any round its winner got through without playing.
  for (let rd = m.rd + 1, slot = m.slot >> 1; rd <= roundsIn(c, m.br); rd++, slot >>= 1) {
    const x = matchAt(c, m.br, rd, slot);
    if (x) {
      out.push(x);
      break;
    }
  }
  if (m.br === 'main') {
    if (m.rd === roundsIn(c, 'main') - 1) out.push(...c.ms.filter((x) => x.br === 'bronze'));
    if (m.rd === 1) out.push(...c.ms.filter((x) => x.br === 'cons'));
  }
  return out;
}
/** Why a competition result cannot be changed, or '' when it can. */
export function compLocked(d, mid) {
  const c = d.comp;
  const m = c && c.ms.find((x) => x.id === mid);
  if (!m) return 'That competition has been cleared, so its results are final';
  const started = dependents(c, m).find((x) => x.w || d.courts.some((k) => isLive(k.m) && k.m.mid === x.id));
  return started ? 'The ' + roundLabel(c, started).toLowerCase() + ' after it has already started, so change that one first' : '';
}
/** Takes a competition result back, with any unplayed match it led to. */
export function compUnwin(d, mid) {
  if (compLocked(d, mid)) return false;
  const c = d.comp;
  const m = c.ms.find((x) => x.id === mid);
  const drop = new Set(dependents(c, m).map((x) => x.id));
  c.ms = c.ms.filter((x) => !drop.has(x.id));
  if (!c.ms.some((x) => x.br === 'cons')) c.consMade = false;
  if (!c.ms.some((x) => x.br === 'po')) c.fin = false;
  m.w = null;
  delete m.l;
  delete m.sc;
  c.champ = null;
  c.phase = 'main';
  return true;
}

/** Players have been deleted: their entrants drop out and their unplayed
 *  matches go to the other side. Returns how many walkovers that made. */
export function purgeComp(d, ids) {
  const c = d.comp;
  const gone = new Set(ids);
  const dead = new Set();
  c.gone = c.gone || {};
  for (const e of c.ents) {
    const kept = e.ids.filter((id) => !gone.has(id));
    if (kept.length === e.ids.length) continue;
    e.ids = kept;
    if (kept.length) e.name = tname(d, kept);
    else {
      dead.add(e.id);
      c.gone[e.id] = e.name;
    }
  }
  if (!dead.size) return 0;
  c.ents = c.ents.filter((e) => !dead.has(e.id));
  c.ms = c.ms.filter((m) => m.w || !(dead.has(m.ea) && dead.has(m.eb)));
  let walkovers = 0;
  for (const m of c.ms) {
    if (m.w || !(dead.has(m.ea) || dead.has(m.eb))) continue;
    m.w = dead.has(m.ea) ? m.eb : m.ea;
    m.l = dead.has(m.ea) ? m.ea : m.eb;
    m.wo = true;
    walkovers++;
  }
  if (c.phase !== 'done') advance(d);
  for (const k of d.courts) if (isLive(k.m) && k.m.mid && !c.ms.some((m) => m.id === k.m.mid && !m.w)) k.m = null;
  return walkovers;
}

/* ---------- for drawing ---------- */
/** A bracket as columns: [{label, ties: [{m} or {bye: entrant} or {}]}, ...]. */
export function bracketRounds(c, br) {
  if (!c.ms.some((m) => m.br === br)) return [];
  if (br === 'bronze') return [{ label: '3rd place', ties: [{ m: matchAt(c, br, 1, 0) }] }];
  const R = roundsIn(c, br);
  const out = [];
  for (let rd = 1; rd <= R; rd++) {
    const ties = [];
    for (let slot = 0; slot < 2 ** (R - rd); slot++) {
      const m = matchAt(c, br, rd, slot);
      const bye = !m && rd === 1 && c.adv[br + ':2:' + (slot >> 1) + ':' + (slot % 2)];
      ties.push(m ? { m } : bye ? { bye } : {});
    }
    out.push({ label: roundLabel(c, { br, rd }), ties });
  }
  return out;
}
