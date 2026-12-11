/* Deciding who plays next, and who plays with whom.

   Two separate questions, answered in turn:
   1. Whose turn is it? A plain queue: longest wait first, then fewest games.
      This alone keeps sit-outs even.
   2. How should those people be split across courts? A short search tries many
      line-ups and keeps the one with the fewest repeat partners and opponents
      (and the closest skill, when that is switched on). */
import { pk, shuffle, uid } from './util.js';
import { Pl, nm, seated, per, isLive, isHalf, isFree, isComp, playersIn, skillOf } from './model.js';
import { resetClock, startClock } from './clock.js';
import { mark, newMatch } from './match.js';
import { startComp, seatComp } from './competition.js';
import { ST } from './constants.js';

const anyLive = (d) => d.courts.some((c) => isLive(c.m));

/* ---------- the queue ---------- */
/** Turns taken. "base" is credit for rounds before somebody arrived, so a late
 *  arrival is not owed a whole evening of games. */
export const turns = (p) => p.games + (p.base || 0);
const byTurns = (a, b) => turns(a) - turns(b) || (a.seat || 0) - (b.seat || 0);
/** How many times somebody has been passed over since they last played. Counting
 *  that, not minutes, keeps it fair when a whole hall finishes at once: being
 *  the last court to tap a winner does not cost anyone their turn. */
const passes = (d, p) => d.fills.filter((t) => t >= (p.seat || 0)).length;

/** Everyone waiting for a game, in the order they should get one. */
export function queue(d) {
  const busy = seated(d);
  const list = d.players.filter((p) => p.status === 'in' && !busy.has(p.id) && !(p.cool > 0));
  if (!d.s.o.rest) return list.sort(byTurns);
  const wait = new Map(list.map((p) => [p.id, passes(d, p)]));
  return list.sort((a, b) => wait.get(b.id) - wait.get(a.id) || byTurns(a, b));
}
/** Players in the session who cannot be picked yet, and why. */
export function sitting(d) {
  return d.players.filter((p) => p.status === 'in' && p.cool > 0 && !seated(d).has(p.id));
}
/** Somebody joining part-way, or coming back from Away, joins the back of the
 *  queue, credited with an average number of games. */
export function joinQueue(d, p, now = Date.now()) {
  const others = d.players.filter((x) => x.status === 'in' && x.id !== p.id);
  const avg = others.length ? Math.ceil(others.reduce((s, x) => s + turns(x), 0) / others.length) : 0;
  p.base = Math.max(p.base || 0, avg - p.games);
  p.seat = now;
}

/** Groups a queue into singles and locked pairs. Pairs only count in doubles,
 *  and somebody whose partner has gone Away plays on without them. */
export function units(list, d) {
  const out = [];
  const used = new Set();
  const here = new Map(list.map((p) => [p.id, p]));
  for (const p of list) {
    if (used.has(p.id)) continue;
    used.add(p.id);
    const mate = d.s.fmt === 'doubles' && d.pairs[p.id] ? Pl(d, d.pairs[p.id]) : null;
    if (!mate || mate.status === 'away') out.push([p]);
    else if (here.has(mate.id)) {
      used.add(mate.id);
      out.push([p, here.get(mate.id)]);
    }
    // Otherwise their partner is still playing, so wait for them.
  }
  return out;
}
/** The first people in line who fill exactly n places, removed from the list.
 *  It looks ahead, so a pair at the wrong moment cannot leave a court empty. */
export function take(us, n) {
  let twos = us.filter((u) => u.length === 2).length;
  let ones = us.length - twos;
  const fits = (need) => {
    for (let k = 0; k <= twos; k++) if (need - 2 * k >= 0 && need - 2 * k <= ones) return true;
    return false;
  };
  if (!fits(n)) return null;
  const picked = [];
  let left = n;
  for (const u of us) {
    if (!left) break;
    if (u.length === 1) ones--;
    else twos--;
    if (u.length <= left && fits(left - u.length)) {
      picked.push(u);
      left -= u.length;
    }
  }
  if (left) return null;
  for (const u of picked) us.splice(us.indexOf(u), 1);
  return picked;
}

/* ---------- line-ups ---------- */
function courtCost(d, A, B, skill) {
  const o = d.s.o;
  let cost = 0;
  if (o.noPtn)
    for (const t of [A, B])
      if (t.ids.length === 2 && !t.locked) {
        const k = pk(t.ids[0], t.ids[1]);
        cost += 10 * (d.ptn[k] || 0) ** 2 + (d.met[k] || 0);
      }
  if (o.newOpp)
    for (const a of A.ids)
      for (const b of B.ids) {
        const k = pk(a, b);
        cost += 4 * (d.met[k] || 0) ** 2 + (d.ptn[k] || 0);
      }
  if (o.skill) {
    const sum = (t) => t.ids.reduce((s, id) => s + skill.get(id), 0);
    const all = [...A.ids, ...B.ids].map((id) => skill.get(id));
    cost += Math.abs(sum(A) - sum(B)) * 12 + (Math.max(...all) - Math.min(...all)) * 4;
  }
  return cost;
}
function totalCost(d, teams, skill) {
  let cost = 0;
  for (let i = 0; i + 1 < teams.length; i += 2) cost += courtCost(d, teams[i], teams[i + 1], skill);
  return cost;
}
/** Improves a line-up with random swaps until it stops getting better. */
function improve(d, teams, skill, rng) {
  const loose = teams.filter((t) => !t.locked);
  let cost = totalCost(d, teams, skill);
  for (let i = 0, idle = 0; i < 600 && idle < 120 && cost > 0; i++) {
    let swap;
    if (loose.length > 1 && (teams.length === 2 || rng() < 0.75)) {
      const A = loose[Math.floor(rng() * loose.length)];
      const B = loose[Math.floor(rng() * loose.length)];
      if (A === B) continue;
      const x = Math.floor(rng() * A.ids.length);
      const y = Math.floor(rng() * B.ids.length);
      swap = () => ([A.ids[x], B.ids[y]] = [B.ids[y], A.ids[x]]);
    } else if (teams.length > 2) {
      const x = Math.floor(rng() * teams.length);
      const y = Math.floor(rng() * teams.length);
      swap = () => ([teams[x], teams[y]] = [teams[y], teams[x]]);
    } else break;
    swap();
    const next = totalCost(d, teams, skill);
    idle = next < cost ? 0 : idle + 1;
    if (next <= cost) cost = next;
    else swap();
  }
  return cost;
}
/** Splits the chosen people into courts. Returns [{t1, t2, tags}, ...]. */
export function arrange(d, chosen, rng = Math.random) {
  const size = per(d) / 2;
  const people = chosen.flat();
  const place = new Map(people.map((p, i) => [p.id, i]));
  const skill = new Map(people.map((p) => [p.id, skillOf(p)]));
  const locked = chosen.filter((u) => u.length === 2).map((u) => u.map((p) => p.id));
  const single = chosen.filter((u) => u.length === 1).map((u) => u[0].id);
  const build = (ids) => {
    const teams = locked.map((t) => ({ ids: [...t], locked: true }));
    for (let i = 0; i < ids.length; i += size) teams.push({ ids: ids.slice(i, i + size), locked: false });
    return teams;
  };
  let best = null;
  let bestCost = Infinity;
  for (let i = 0; i < 12 && bestCost > 0; i++) {
    const teams = i ? shuffle(build(shuffle(single, rng)), rng) : build(single);
    const cost = improve(d, teams, skill, rng);
    if (cost < bestCost) {
      bestCost = cost;
      best = teams;
    }
  }
  const courts = [];
  for (let i = 0; i + 1 < best.length; i += 2) courts.push([best[i], best[i + 1]]);
  // Whoever has waited longest is sent to the first court.
  const first = ([A, B]) => Math.min(...[...A.ids, ...B.ids].map((id) => place.get(id)));
  return courts.sort((a, b) => first(a) - first(b)).map(([A, B]) => ({ t1: A.ids, t2: B.ids, tags: tagsFor(d, A, B) }));
}
function tagsFor(d, A, B) {
  const tags = [];
  const locked = (A.locked ? 1 : 0) + (B.locked ? 1 : 0);
  if (locked) tags.push(locked === 2 ? 'Locked pairs' : 'Locked pair');
  const newTeams = [A, B].every((t) => t.locked || t.ids.length < 2 || !d.ptn[pk(t.ids[0], t.ids[1])]);
  const newRivals = A.ids.every((a) => B.ids.every((b) => !d.met[pk(a, b)]));
  if (newTeams && newRivals && (d.s.o.newOpp || d.s.o.noPtn)) tags.push('New match-up');
  if (d.s.o.skill) tags.push('Skill matched');
  return tags;
}

/* ---------- filling courts ---------- */
function fillCasual(d, courts, rng, now) {
  const n = per(d);
  const cfg = d.s.casual;
  let q = queue(d);
  if (cfg.cap) {
    const left = q.filter((p) => p.games < cfg.cap);
    if (q.length >= n && left.length < n) return { added: 0, why: 'cap' };
    q = left;
  }
  if (cfg.rest > 1) {
    const sit = Math.min(Math.floor(q.length / cfg.rest), q.length - n);
    if (sit > 0) q = q.slice(0, q.length - sit);
  }
  const us = units(q, d);
  let chosen = null;
  for (let k = courts.length; k > 0 && !chosen; k--) chosen = take(us, k * n);
  if (!chosen) return { added: 0, why: 'players' };
  const games = arrange(d, chosen, rng);
  games.forEach((g, i) => {
    courts[i].m = newMatch(d, g.t1, g.t2, { tags: g.tags }, now);
    mark(d, courts[i].m);
  });
  return { added: games.length, why: '' };
}

function fillKotc(d, courts, rng, now) {
  const n = per(d);
  const cfg = d.s.kotc;
  const pass = () => {
    let added = 0;
    const q = queue(d);
    const us = units(cfg.src === 'random' ? shuffle(q, rng) : q.sort(byTurns), d);
    for (const c of courts) {
      if (isHalf(c.m)) {
        // Anyone these winners have just beaten goes behind everyone else.
        const beaten = new Set(cfg.noRematch ? c.m.beat || [] : []);
        const fresh = (u) => !u.some((p) => beaten.has(p.id));
        const picked = take([...us.filter(fresh), ...us.filter((u) => !fresh(u))], n / 2);
        if (!picked) continue;
        for (const u of picked) us.splice(us.indexOf(u), 1);
        const ids = picked.flat().map((p) => p.id);
        c.m = newMatch(d, c.m.t1, ids, { hold: c.m.hold || 0, tags: ['Challengers'] }, now);
      } else if (isFree(c)) {
        const picked = take(us, n);
        if (!picked) continue;
        const g = arrange(d, picked, rng)[0];
        c.m = newMatch(d, g.t1, g.t2, { hold: 0, tags: g.tags }, now);
      } else continue;
      mark(d, c.m);
      added++;
    }
    return added;
  };
  let added = pass();
  // Everyone left is resting after a run of wins. With nobody playing, their
  // rest would never end, so let the ones closest to finishing back in.
  while (!added && !anyLive(d)) {
    const cooling = playersIn(d).filter((p) => p.cool > 0);
    if (!cooling.length) break;
    const least = Math.min(...cooling.map((p) => p.cool));
    for (const p of cooling) p.cool -= least;
    added = pass();
  }
  return { added, why: added ? '' : 'players' };
}

/** Fills free courts and leaves every match being played alone.
 *  only: a court id, to fill just that one. Returns {added, why}. */
export function fillCourts(d, { only = null, rng = Math.random, now = Date.now() } = {}) {
  const wholeRound = !only && !anyLive(d);
  const courts = d.courts.filter((c) => (!only || c.id === only) && (isFree(c) || isHalf(c.m)));
  if (!courts.length) return { added: 0, why: 'full' };
  const target = d.s.style === 'casual' ? d.s.casual.rounds : 0;
  if (target && wholeRound && d.round >= target) return { added: 0, why: 'rounds' };

  let res;
  if (isComp(d)) {
    if (!d.comp) startComp(d, rng);
    res = d.comp ? seatComp(d, courts, now) : { added: 0, why: 'comp' };
  } else if (d.s.style === 'kotc') res = fillKotc(d, courts, rng, now);
  else res = fillCasual(d, courts.filter(isFree), rng, now);

  if (res.added) {
    d.swap = null;
    d.fills = [...d.fills, now].slice(-60);
    if (wholeRound) {
      d.round++;
      d._brkEnd = 0;
      // A fresh round gets a full clock, which starts by itself only when
      // auto-advance is on.
      if (d.s.clock === 'all') {
        resetClock(d.t);
        if (d.s.o.auto) startClock(d.t, now);
      }
    }
  }
  return res;
}

/** Takes live matches off court. Ones that really got going are kept in history
 *  as "no result", so a score can still be added later. Returns how many.
 *  only: a court id, to clear just that one. */
export function abandon(d, { now = Date.now(), only = null } = {}) {
  let kept = 0;
  d.courts.forEach((c, i) => {
    const m = c.m;
    if (!isLive(m) || (only && c.id !== only)) return;
    c.m = null;
    const ids = [...m.t1, ...m.t2];
    if (m.mid || now - (m.st || now) < 60000) mark(d, m, -1);
    else {
      kept++;
      for (const id of ids) {
        const p = Pl(d, id);
        if (!p) continue;
        p.base = (p.base || 0) + 1;
        p.seat = now;
      }
      d.hist.unshift({
        id: uid(),
        n: ++d.gn,
        nr: true,
        w: m.t1.map((id) => nm(d, id)),
        l: m.t2.map((id) => nm(d, id)),
        wi: [...m.t1],
        li: [...m.t2],
        style: d.s.style,
        sport: d.s.sport,
        fmt: m.fmt || d.s.fmt,
        lbl: m.lbl || 'Court ' + (i + 1),
        dur: Math.max(1, Math.round((now - (m.st || now)) / 1000)),
        ts: now,
        comp: false
      });
    }
  });
  return kept;
}

/** Why no match could be made, in words. */
export function whyText(d, why) {
  const kind = d.s.fmt === 'doubles' ? 'doubles' : 'singles';
  const text = {
    players: 'Not enough people are free for another ' + kind + ' match',
    cap: 'Everyone left has reached the games cap',
    rounds: 'That was the last of ' + d.s.casual.rounds + ' rounds. Raise the target on Session to keep going',
    full: 'Every court already has a match',
    comp: 'A ' + ST[d.s.style].n.toLowerCase() + ' needs at least two ' + (kind === 'doubles' ? 'pairs' : 'players'),
    waiting: 'The next match is waiting for another court to finish',
    away: 'The next match is waiting for somebody marked Away',
    done: 'Every match has been played'
  };
  return text[why] || 'No new match could be made';
}
