import { fresh, newPlayer } from '../../src/core/model.js';
import { seeded } from '../../src/core/util.js';
import { fillCourts } from '../../src/core/allocate.js';
import { recordWin } from '../../src/core/results.js';

/** A session with n players and the given courts. */
export function session(n, courts = 2, s = {}) {
  const d = fresh();
  d.courts = Array.from({ length: courts }, (_, i) => ({ id: 'c' + (i + 1), m: null }));
  Object.assign(d.s, s, { courts });
  for (let i = 0; i < n; i++) d.players.push({ ...newPlayer('P' + (i + 1), 0), id: 'p' + (i + 1) });
  return d;
}
export const live = (d) => d.courts.filter((c) => c.m && !c.m.done && c.m.t2.length);
/** Plays whole rounds, finishing courts in random order, and returns every line-up. */
export function playRounds(d, rounds, seed = 1) {
  const rng = seeded(seed);
  const log = [];
  let now = Math.max(1000, ...d.hist.map((h) => h.ts));
  for (let r = 0; r < rounds; r++) {
    fillCourts(d, { rng, now });
    const on = live(d);
    log.push(on.map((c) => [c.m.t1, c.m.t2]));
    for (const c of on.sort(() => rng() - 0.5)) recordWin(d, c.id, rng() < 0.5 ? 'a' : 'b', { now: (now += 100000) });
  }
  return log;
}
/** Plays a competition to the end. Returns the order matches were played in. */
export function playOut(d, pick = () => 'a', seed = 1) {
  const rng = seeded(seed);
  const log = [];
  for (let i = 0; i < 300; i++) {
    fillCourts(d, { rng });
    const on = live(d);
    if (!on.length) break;
    for (const c of on) {
      log.push(c.m.lbl);
      recordWin(d, c.id, pick(c.m), {});
    }
  }
  return log;
}
