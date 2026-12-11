import { pk } from './util.js';
import { newClock } from './clock.js';

export function newMatch(d, t1, t2, extra = {}, now = Date.now()) {
  const m = { t1: [...t1], t2: [...t2], st: now, fmt: d.s.fmt, tags: [], ...extra };
  if (d.s.clock === 'court') m.clk = newClock(d.s.len * 60);
  return m;
}

/** Remembers who played with and against whom. by = -1 forgets it again, for
 *  a match that was never played. */
export function mark(d, m, by = 1) {
  const A = m.t1 || [];
  const B = m.t2 || [];
  const add = (counts, key) => {
    counts[key] = Math.max(0, (counts[key] || 0) + by);
    if (!counts[key]) delete counts[key];
  };
  for (const team of [A, B]) if (team.length === 2) add(d.ptn, pk(team[0], team[1]));
  for (const a of A) for (const b of B) add(d.met, pk(a, b));
}
