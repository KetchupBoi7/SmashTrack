import { describe, expect, it } from 'vitest';
import { session, live, playRounds } from './helpers.js';
import { seeded } from '../../src/core/util.js';
import { abandon, arrange, fillCourts, joinQueue, queue, take, units } from '../../src/core/allocate.js';
import { pairUp, recordWin, setStatus } from '../../src/core/results.js';

const games = (d) => d.players.map((p) => p.games);
const spread = (xs) => Math.max(...xs) - Math.min(...xs);
/** For each player, everybody they shared a court with. */
function met(log) {
  const m = new Map();
  for (const round of log) for (const [a, b] of round) for (const x of [...a, ...b]) m.set(x, new Set([...(m.get(x) || []), ...a, ...b]));
  return m;
}

describe('fair turns', () => {
  it.each([
    [5, 1],
    [6, 1],
    [9, 2],
    [10, 2],
    [11, 2],
    [13, 3],
    [17, 3],
    [23, 4]
  ])('%i players on %i courts never sit out more than one game apart', (n, courts) => {
    const d = session(n, courts);
    for (let r = 0; r < 12; r++) {
      playRounds(d, 1, r + 1);
      expect(spread(games(d))).toBeLessThanOrEqual(1);
    }
  });
  it('nobody waits longer than it takes everyone else to play once', () => {
    const d = session(9, 2);
    const log = playRounds(d, 20);
    const waited = Object.fromEntries(d.players.map((p) => [p.id, 0]));
    for (const round of log) {
      const on = new Set(round.flat(2));
      for (const id in waited) waited[id] = on.has(id) ? 0 : waited[id] + 1;
      expect(Math.max(...Object.values(waited))).toBeLessThanOrEqual(1);
    }
  });
  it('a late arrival joins the back and is not owed a pile of games', () => {
    const d = session(5, 1);
    playRounds(d, 5);
    const late = { ...d.players[0], id: 'late', name: 'Late', games: 0, wins: 0, base: 0 };
    d.players.push(late);
    joinQueue(d, late, 1e9);
    expect(queue(d).at(-1).id).toBe('late');
    expect(late.base).toBe(4);
  });
  it('coming back from Away joins the back of the queue', () => {
    const d = session(6, 1);
    playRounds(d, 2);
    const first = queue(d)[0].id;
    setStatus(d, first, 'away', 1e9);
    setStatus(d, first, 'in', 1e9);
    expect(queue(d).at(-1).id).toBe(first);
  });
});

describe('mixing people up', () => {
  it.each([1, 2, 3, 4, 5])('8 players on 2 full courts all meet within 6 rounds (seed %i)', (seed) => {
    const d = session(8, 2);
    const everyone = met(playRounds(d, 6, seed));
    for (const who of everyone.values()) expect(who.size).toBe(8);
  });
  it('the same four do not stay together round after round', () => {
    const d = session(8, 2);
    const log = playRounds(d, 12);
    const sets = new Set(log.flat().map(([a, b]) => [...a, ...b].sort().join()));
    expect(sets.size).toBeGreaterThan(10);
  });
  it('12 players on 3 courts repeat no partner in the first 5 rounds', () => {
    const d = session(12, 3);
    playRounds(d, 5);
    expect(Math.max(...Object.values(d.ptn))).toBe(1);
  });
  it('singles players get new opponents too', () => {
    const d = session(6, 3, { fmt: 'singles' });
    playRounds(d, 5);
    expect(Object.values(d.met).every((n) => n === 1)).toBe(true);
    expect(Object.keys(d.met).length).toBe(15);
  });
  it('still works with every mixing option switched off', () => {
    const d = session(8, 2);
    Object.assign(d.s.o, { newOpp: false, noPtn: false, skill: false, rest: false });
    expect(playRounds(d, 4).every((r) => r.length === 2)).toBe(true);
  });
  it('balances teams by skill when asked', () => {
    const d = session(8, 2);
    Object.assign(d.s.o, { skill: true, newOpp: false, noPtn: false });
    d.players.forEach((p, i) => (p.skill = 1 + (i % 5)));
    const skill = (ids) => ids.reduce((s, id) => s + d.players.find((p) => p.id === id).skill, 0);
    fillCourts(d, { rng: seeded(3) });
    for (const c of live(d)) expect(Math.abs(skill(c.m.t1) - skill(c.m.t2))).toBeLessThanOrEqual(1);
  });
  it('is quick enough for a big hall', () => {
    const d = session(48, 12);
    const t = performance.now();
    fillCourts(d);
    expect(performance.now() - t).toBeLessThan(400);
    expect(live(d).length).toBe(12);
  });
});

describe('locked pairs', () => {
  it('always play on the same side', () => {
    const d = session(10, 2);
    pairUp(d, 'p1', 'p2');
    pairUp(d, 'p3', 'p4');
    for (const [a, b] of playRounds(d, 10).flat())
      for (const t of [a, b]) {
        expect(t.includes('p1')).toBe(t.includes('p2'));
        expect(t.includes('p3')).toBe(t.includes('p4'));
      }
  });
  it('mean nothing in singles', () => {
    const d = session(6, 2, { fmt: 'singles' });
    pairUp(d, 'p1', 'p2');
    const faced = playRounds(d, 9)
      .flat()
      .filter(([a, b]) => [...a, ...b].sort().join() === 'p1,p2').length;
    expect(faced).toBeLessThan(4);
  });
  it('somebody whose partner is away still plays', () => {
    const d = session(5, 1);
    pairUp(d, 'p1', 'p2');
    d.players[1].status = 'away';
    expect(playRounds(d, 1)[0][0].flat()).toContain('p1');
  });
  it('never leave a court empty that could have been filled', () => {
    const u = [['a'], ['b'], ['c'], ['d', 'e']].map((g) => g.map((id) => ({ id })));
    const got = take(u, 4);
    expect(got.flat().length).toBe(4);
    expect(u.flat().length).toBe(1);
  });
  it('wait for a partner who is still on court', () => {
    const d = session(6, 2);
    pairUp(d, 'p1', 'p2');
    expect(
      units([d.players[0], d.players[2]], d)
        .flat()
        .map((p) => p.id)
    ).toEqual(['p3']);
  });
});

describe('filling courts', () => {
  it('refills a finished court and leaves the others alone', () => {
    const d = session(12, 2);
    fillCourts(d);
    const other = d.courts[1].m;
    recordWin(d, 'c1', 'a');
    const res = fillCourts(d, { only: 'c1' });
    expect(res.added).toBe(1);
    expect(d.courts[1].m).toBe(other);
    expect(d.round).toBe(1);
  });
  it('never clears a live match, whatever is asked', () => {
    const d = session(8, 2);
    fillCourts(d);
    const before = JSON.stringify(d.courts);
    expect(fillCourts(d)).toEqual({ added: 0, why: 'full' });
    expect(JSON.stringify(d.courts)).toBe(before);
  });
  it('a round that cannot be made changes nothing', () => {
    const d = session(3, 2);
    expect(fillCourts(d)).toEqual({ added: 0, why: 'players' });
    expect(d.round).toBe(0);
  });
  it('stops at the rounds target without touching the courts', () => {
    const d = session(8, 2);
    d.s.casual.rounds = 1;
    playRounds(d, 1);
    const shown = JSON.stringify(d.courts);
    expect(fillCourts(d).why).toBe('rounds');
    expect(JSON.stringify(d.courts)).toBe(shown);
    expect(d.round).toBe(1);
  });
  it('explains the games cap', () => {
    const d = session(4, 1);
    d.s.casual.cap = 1;
    playRounds(d, 1);
    expect(fillCourts(d).why).toBe('cap');
  });
  it('sends whoever has waited longest to the first court', () => {
    const d = session(8, 2);
    d.players[6].seat = -5;
    fillCourts(d);
    expect([...d.courts[0].m.t1, ...d.courts[0].m.t2]).toContain('p7');
  });
  it('splits any even group into full teams', () => {
    const d = session(8, 2);
    const out = arrange(d, units(queue(d), d), seeded(9));
    expect(out.flatMap((c) => [...c.t1, ...c.t2]).sort()).toEqual(d.players.map((p) => p.id).sort());
  });
  it('keeps unscored matches in history as no result', () => {
    const d = session(8, 2);
    fillCourts(d, { now: 1 });
    expect(abandon(d, { now: 120000 })).toBe(2);
    expect(d.hist.map((h) => h.nr)).toEqual([true, true]);
    expect(d.players.every((p) => p.games === 0 && p.base === 1)).toBe(true);
    expect(live(d).length).toBe(0);
  });
  it('forgets matches that had barely started', () => {
    const d = session(4, 1);
    fillCourts(d, { now: 1 });
    abandon(d, { now: 5000 });
    expect(d.hist).toEqual([]);
    expect(d.ptn).toEqual({});
  });
});

describe('king of the court', () => {
  it('keeps winners on and brings on challengers', () => {
    const d = session(8, 1, { style: 'kotc' });
    fillCourts(d);
    const kings = d.courts[0].m.t1;
    recordWin(d, 'c1', 'a');
    expect(fillCourts(d).added).toBe(1);
    expect(d.courts[0].m.t1).toEqual(kings);
  });
  it('rotates winners off at the cap', () => {
    const d = session(8, 1, { style: 'kotc' });
    d.s.kotc.cap = 1;
    fillCourts(d);
    recordWin(d, 'c1', 'a');
    expect(d.courts[0].m.done).toBe(true);
  });
  it('a cooldown can never lock the court up', () => {
    const d = session(5, 1, { style: 'kotc' });
    Object.assign(d.s.kotc, { cap: 1, cool: 2 });
    for (let i = 0; i < 20; i++) {
      expect(fillCourts(d).added).toBe(1);
      recordWin(d, 'c1', i % 2 ? 'a' : 'b');
    }
  });
  it('sends the beaten side to the back when rematches are avoided', () => {
    const d = session(8, 1, { style: 'kotc' });
    Object.assign(d.s.kotc, { cap: 0, noRematch: true });
    fillCourts(d);
    const losers = d.courts[0].m.t2;
    recordWin(d, 'c1', 'a');
    fillCourts(d);
    expect(d.courts[0].m.t2.some((id) => losers.includes(id))).toBe(false);
  });
});
