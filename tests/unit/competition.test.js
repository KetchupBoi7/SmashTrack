import { describe, expect, it } from 'vitest';
import { session, live, playOut } from './helpers.js';
import { seeded } from '../../src/core/util.js';
import { abandon, fillCourts } from '../../src/core/allocate.js';
import { compLocked, leagueTable, rank, seedOrder, roundRobin, startComp } from '../../src/core/competition.js';
import { editResult, recordWin, removePlayers, removeResult } from '../../src/core/results.js';

const tour = (n, courts = 2, o = {}) => {
  const d = session(n, courts, { style: 'tour', fmt: 'singles' });
  Object.assign(d.s.tour, o);
  return d;
};
const league = (n, courts = 2, o = {}) => {
  const d = session(n, courts, { style: 'league', fmt: 'singles' });
  Object.assign(d.s.league, o);
  return d;
};
/** Nobody may be on two courts at once. */
const noClash = (d) => {
  const on = live(d).flatMap((c) => [...c.m.t1, ...c.m.t2]);
  expect(new Set(on).size).toBe(on.length);
};

describe('knockout', () => {
  it('keeps the top two seeds apart', () => {
    expect(seedOrder(8)).toEqual([0, 7, 3, 4, 1, 6, 2, 5]);
  });
  it.each([2, 3, 4, 5, 6, 7, 8, 9, 13, 16, 21, 32])('%i players always finishes with a champion', (n) => {
    for (const o of [{ third: false }, { third: true }, { third: true, cons: true }, { third: false, cons: true }]) {
      const d = tour(n, 3, o);
      playOut(d, () => 'a', n);
      expect(d.comp.champ).toBeTruthy();
      expect(d.comp.ms.filter((m) => m.br === 'main').length).toBe(n - 1);
      expect(d.comp.ms.every((m) => m.w)).toBe(true);
    }
  });
  it('never puts anyone on two courts at once', () => {
    for (let seed = 1; seed < 30; seed++) {
      const d = tour(4 + (seed % 9), 4, { third: true, cons: true });
      const rng = seeded(seed);
      for (let i = 0; i < 80; i++) {
        fillCourts(d, { rng });
        noClash(d);
        const on = live(d);
        if (!on.length) break;
        recordWin(d, on[Math.floor(rng() * on.length)].id, rng() < 0.5 ? 'a' : 'b');
      }
      expect(d.comp.champ).toBeTruthy();
    }
  });
  it('four players with 3rd place and consolation plays 3rd place once', () => {
    const d = tour(4, 4, { third: true, cons: true });
    playOut(d);
    expect(d.comp.ms.map((m) => m.br).sort()).toEqual(['bronze', 'main', 'main', 'main']);
  });
  it('starts the next match as soon as both players are known', () => {
    const d = tour(8, 3, { third: false });
    fillCourts(d, { rng: seeded(1) });
    const first = live(d).filter((c) => d.comp.ms.find((m) => m.id === c.m.mid).slot < 2);
    for (const c of first) recordWin(d, c.id, 'a');
    fillCourts(d);
    expect(live(d).some((c) => c.m.lbl === 'Semi-final')).toBe(true);
  });
  it.each([
    ['in the first round', 0],
    ['after winning once', 1]
  ])('a player leaving %s hands their opponent a walkover and the draw carries on', (_, rounds) => {
    const d = tour(8, 4, { third: true });
    for (let i = 0; i < rounds; i++) {
      fillCourts(d);
      for (const c of live(d)) recordWin(d, c.id, 'a');
    }
    fillCourts(d);
    const c = live(d)[0];
    const [gone] = c.m.t1;
    const [stays] = c.m.t2;
    expect(removePlayers(d, [gone])).toBe(1);
    expect(d.comp.ms.find((m) => m.wo).w).toBe(d.comp.ents.find((e) => e.ids[0] === stays).id);
    playOut(d);
    expect(d.comp.champ).toBeTruthy();
  });
  it('carries on when everyone in one half leaves', () => {
    const d = tour(8, 4);
    fillCourts(d);
    const half = d.comp.ms
      .filter((m) => m.slot < 2)
      .flatMap((m) => [m.ea, m.eb])
      .map((id) => d.comp.ents.find((e) => e.id === id).ids[0]);
    removePlayers(d, half);
    playOut(d);
    expect(d.comp.champ).toBeTruthy();
  });
  it('says nobody won rather than inventing a champion', () => {
    const d = tour(2, 1);
    fillCourts(d);
    removePlayers(d, ['p1', 'p2']);
    expect(d.comp.phase).toBe('done');
    expect(d.comp.champ).toBe(null);
  });
  it('waits for somebody marked Away, and says so', () => {
    const d = tour(2, 1);
    startComp(d, seeded(1));
    d.players[0].status = 'away';
    expect(fillCourts(d)).toEqual({ added: 0, why: 'away' });
  });
  it('tells you about the odd player out in doubles', () => {
    const d = session(5, 1, { style: 'tour' });
    fillCourts(d);
    expect(d.comp.ents.length).toBe(2);
    expect(d.comp.left.length).toBe(1);
  });
  it('a match taken off court goes back in the draw', () => {
    const d = tour(4, 2);
    fillCourts(d);
    abandon(d);
    expect(fillCourts(d).added).toBe(2);
  });
});

describe('correcting a competition result', () => {
  it('a wrong tap in the semi-final changes who plays the final', () => {
    const d = tour(4, 2, { third: true });
    fillCourts(d);
    const [c1, c2] = live(d);
    const h1 = recordWin(d, c1.id, 'a');
    recordWin(d, c2.id, 'a');
    const final = () => d.comp.ms.find((m) => m.br === 'main' && m.rd === 2);
    expect(final().ea === h1.wi[0] || final()).toBeTruthy();
    const loser = h1.li[0];
    expect(editResult(d, h1.id, { side: 'swap' })).toBe('');
    const ids = [final().ea, final().eb].map((id) => d.comp.ents.find((e) => e.id === id).ids[0]);
    expect(ids).toContain(loser);
    expect(d.comp.ms.filter((m) => m.br === 'bronze').length).toBe(1);
    playOut(d);
    expect(d.comp.champ).toBeTruthy();
  });
  it('is refused once the next match has started, and says which', () => {
    const d = tour(4, 2, { third: false });
    fillCourts(d);
    const [c1, c2] = live(d);
    const h1 = recordWin(d, c1.id, 'a');
    recordWin(d, c2.id, 'a');
    fillCourts(d);
    expect(editResult(d, h1.id, { side: 'swap' })).toContain('final');
    expect(removeResult(d, h1.id)).toContain('final');
    expect(d.hist.find((h) => h.id === h1.id).wi).toEqual(h1.wi);
  });
  it('can always fix the final', () => {
    const d = tour(2, 1);
    fillCourts(d);
    const h = recordWin(d, 'c1', 'a');
    const was = d.comp.champ;
    editResult(d, h.id, { side: 'swap' });
    expect(d.comp.champ).not.toBe(was);
    expect(d.comp.phase).toBe('done');
  });
  it('a deleted result is played again', () => {
    const d = tour(4, 2, { third: false });
    fillCourts(d);
    const h = recordWin(d, 'c1', 'a');
    expect(removeResult(d, h.id)).toBe('');
    expect(fillCourts(d).added).toBe(1);
    playOut(d);
    expect(d.comp.champ).toBeTruthy();
  });
  it('can be changed when the winner went through without playing', () => {
    const d = tour(8, 4, { third: false });
    fillCourts(d);
    const [c1] = live(d);
    const slot = d.comp.ms.find((m) => m.id === c1.m.mid).slot ^ 1;
    const other = d.comp.ms.find((m) => m.slot === slot && m.rd === 1);
    const leavers = [other.ea, other.eb].flatMap((id) => d.comp.ents.find((e) => e.id === id).ids);
    const h = recordWin(d, c1.id, 'a');
    removePlayers(d, leavers);
    expect(editResult(d, h.id, { side: 'swap' })).toBe('');
    expect(compLocked(d, h.mid)).toBe('');
    playOut(d);
    expect(d.comp.champ).toBeTruthy();
  });
});

describe('league', () => {
  it('everyone plays everyone once', () => {
    for (const n of [4, 5, 8]) {
      const all = roundRobin(Array.from({ length: n }, (_, i) => i + 1)).flat();
      expect(all.length).toBe((n * (n - 1)) / 2);
      expect(new Set(all.map((p) => [...p].sort((a, b) => a - b).join())).size).toBe(all.length);
    }
  });
  it.each([
    [{ rounds: 1 }, 10],
    [{ rounds: 2 }, 20],
    [{ finals: 'top2' }, 11],
    [{ finals: 'top4' }, 13],
    [{ pools: 'two' }, 4],
    [{ pools: 'two', finals: 'top4' }, 7],
    [{ pools: 'two', finals: 'top2' }, 5]
  ])('finishes with %o', (o, matches) => {
    const d = league(5, 2, o);
    playOut(d);
    expect(d.comp.champ).toBeTruthy();
    expect(d.comp.ms.length).toBe(matches);
  });
  it('gives each pool its own table, and crosses them over for the finals', () => {
    const d = league(8, 4, { pools: 'two', finals: 'top4' });
    for (let i = 0; i < 20 && !d.comp?.fin; i++) {
      fillCourts(d);
      for (const c of live(d)) recordWin(d, c.id, 'a');
    }
    const a = leagueTable(d, 'A');
    const b = leagueTable(d, 'B');
    expect(a.length + b.length).toBe(8);
    const semis = d.comp.ms.filter((m) => m.br === 'po' && m.rd === 1).map((m) => [m.ea, m.eb].sort().join());
    expect(semis).toContain([a[0].id, b[1].id].sort().join());
    expect(semis).toContain([b[0].id, a[1].id].sort().join());
  });
  it('names both pool winners when there are no finals', () => {
    const d = league(6, 2, { pools: 'two' });
    playOut(d);
    expect(d.comp.champ).toMatch(/pool A.*pool B/);
  });
  it('counts points from scores', () => {
    const d = league(2, 1);
    fillCourts(d);
    recordWin(d, 'c1', 'b', { sc: [[15, 21]] });
    expect(leagueTable(d)[0]).toMatchObject({ rank: 1, w: 1, pf: 21, pa: 15 });
  });
});

describe('league tiebreakers', () => {
  const row = (name, w, gf = 0, ga = 0, pf = 0, pa = 0) => ({ id: name, name, w, l: 0, gf, ga, pf, pa });
  const order = (rows, beat) => rank(rows, beat).map((r) => r.name + r.rank + (r.tied ? '=' : ''));
  it('wins come first', () => expect(order([row('A', 1), row('B', 3), row('C', 2)])).toEqual(['B1', 'C2', 'A3']));
  it('two level: head-to-head beats everything else', () => {
    const beat = (a, b) => (a.name === 'B' ? 1 : b.name === 'B' ? -1 : 0);
    expect(order([row('A', 2, 9, 0, 99, 0), row('B', 2)], beat)).toEqual(['B1', 'A2']);
  });
  it('three level: games, then points', () => {
    expect(order([row('A', 2, 3, 3), row('B', 2, 5, 1), row('C', 2, 4, 2)], () => 0)).toEqual(['B1', 'C2', 'A3']);
    expect(order([row('A', 2, 3, 3, 40, 50), row('B', 2, 3, 3, 60, 50), row('C', 2, 3, 3, 50, 50)], () => 0)).toEqual(['B1', 'C2', 'A3']);
  });
  it('still level after everything: they share the place', () => {
    expect(order([row('Zoe', 2), row('Abe', 2), row('C', 1)], () => 0)).toEqual(['Abe1=', 'Zoe1=', 'C3']);
  });
  it('a three-way circle cannot be settled by head-to-head', () => {
    const d = league(3, 1);
    fillCourts(d, { rng: seeded(1) });
    const winner = { 'p1,p2': 'p1', 'p2,p3': 'p2', 'p1,p3': 'p3' };
    for (let i = 0; i < 3; i++) {
      const c = live(d)[0];
      const want = winner[[...c.m.t1, ...c.m.t2].sort().join()];
      recordWin(d, c.id, c.m.t1[0] === want ? 'a' : 'b');
      fillCourts(d);
    }
    expect(leagueTable(d).map((r) => r.rank)).toEqual([1, 1, 1]);
    expect(d.comp.champ).toBe('P1 and P2 and P3');
  });
});
