import { describe, expect, it } from 'vitest';
import { session, live, playOut, playRounds } from './helpers.js';
import { fillCourts, queue } from '../../src/core/allocate.js';
import { addPlayers, editResult, pairUp, recordWin, removePlayers, removeResult, setCourtCount, swapPlayers } from '../../src/core/results.js';
import { leaderboard } from '../../src/core/standings.js';

const P = (d, id) => d.players.find((p) => p.id === id);

describe('recording a result', () => {
  it('updates wins, losses, points and streaks', () => {
    const d = session(4, 1);
    fillCourts(d);
    const { t1, t2 } = d.courts[0].m;
    const h = recordWin(d, 'c1', 'b', { sc: [[15, 21]] });
    expect(h.sc).toEqual([[21, 15]]);
    expect(P(d, t2[0])).toMatchObject({ games: 1, wins: 1, pf: 21, pa: 15, streak: 1, best: 1 });
    expect(P(d, t1[0])).toMatchObject({ games: 1, losses: 1, pf: 15, pa: 21, streak: -1 });
    expect(d.courts[0].m).toMatchObject({ done: true, win: 'b', hid: h.id });
  });
  it('ignores a second tap', () => {
    const d = session(4, 1);
    fillCourts(d);
    recordWin(d, 'c1', 'a');
    expect(recordWin(d, 'c1', 'b')).toBe(null);
    expect(d.hist.length).toBe(1);
  });
  it('remembers the format the match was made in, even if it has since changed', () => {
    const d = session(4, 1);
    fillCourts(d);
    d.s.fmt = 'singles';
    expect(recordWin(d, 'c1', 'a').fmt).toBe('doubles');
  });
});

describe('correcting a result', () => {
  it('swaps the winner and fixes everyone’s record', () => {
    const d = session(4, 1);
    fillCourts(d);
    const { t1, t2 } = d.courts[0].m;
    const h = recordWin(d, 'c1', 'a', { sc: [[21, 10]] });
    expect(editResult(d, h.id, { side: 'swap', sc: [[21, 18]] })).toBe('');
    expect(P(d, t1[0])).toMatchObject({ games: 1, wins: 0, losses: 1, pf: 18, pa: 21, streak: -1, best: 0 });
    expect(P(d, t2[0])).toMatchObject({ games: 1, wins: 1, losses: 0, pf: 21, pa: 18, streak: 1, best: 1 });
    expect(d.courts[0].m).toMatchObject({ win: 'b', sc: [[18, 21]] });
  });
  it('can add a score later', () => {
    const d = session(4, 1);
    fillCourts(d);
    const h = recordWin(d, 'c1', 'a');
    editResult(d, h.id, { sc: [[21, 4]] });
    expect(P(d, h.wi[0])).toMatchObject({ games: 1, wins: 1, pf: 21, pa: 4 });
  });
  it('deleting a result takes it out of every record', () => {
    const d = session(8, 2);
    playRounds(d, 3);
    const before = JSON.stringify(d.players.map(({ seat, ...p }) => (void seat, p)));
    fillCourts(d);
    const h = recordWin(d, live(d)[0].id, 'a', { sc: [[21, 3]] });
    removeResult(d, h.id);
    expect(JSON.stringify(d.players.map(({ seat, ...p }) => (void seat, p)))).toBe(before);
  });
  it('leaves stats alone for matches from before the stats were reset', () => {
    const d = session(4, 1);
    fillCourts(d, { now: 1 });
    const h = recordWin(d, 'c1', 'a', { now: 1000 });
    for (const p of d.players) Object.assign(p, { games: 0, wins: 0, losses: 0 });
    d.since = 5000;
    editResult(d, h.id, { side: 'swap' });
    expect(d.players.every((p) => p.games === 0 && p.wins === 0)).toBe(true);
  });
  it('turns a match with no result into a real one', () => {
    const d = session(4, 1);
    d.hist.push({ id: 'x', n: 1, nr: true, w: ['P1', 'P2'], l: ['P3', 'P4'], wi: ['p1', 'p2'], li: ['p3', 'p4'], style: 'casual', fmt: 'doubles', ts: 5 });
    editResult(d, 'x', { side: 'swap', sc: [[21, 1]] });
    expect(d.hist[0].nr).toBeUndefined();
    expect(P(d, 'p3')).toMatchObject({ wins: 1, pf: 21 });
  });
  it('moves the court to the right winners in King of the Court', () => {
    const d = session(6, 1, { style: 'kotc' });
    fillCourts(d);
    const { t1, t2 } = d.courts[0].m;
    const h = recordWin(d, 'c1', 'a');
    expect(d.courts[0].m.t1).toEqual(t1);
    editResult(d, h.id, { side: 'swap' });
    expect(d.courts[0].m).toMatchObject({ t1: t2, t2: [], hold: 1 });
  });
});

describe('players coming and going', () => {
  it('adds a pasted list once each', () => {
    const d = session(0);
    const r = addPlayers(d, ['Ava', ' ben ', 'AVA', '', '  Mary   Jane ']);
    expect(r.added.map((p) => p.name)).toEqual(['Ava', 'ben', 'Mary Jane']);
    expect(r.dupes).toBe(1);
  });
  it.each(['singles', 'doubles'])('removing somebody mid-match sends the others back to the queue (%s)', (fmt) => {
    const d = session(fmt === 'singles' ? 2 : 4, 1, { fmt });
    fillCourts(d);
    removePlayers(d, ['p1']);
    expect(d.courts[0].m).toBe(null);
    expect(queue(d).length).toBe(fmt === 'singles' ? 1 : 3);
  });
  it('removing half a locked pair frees the other half', () => {
    const d = session(5, 1);
    pairUp(d, 'p1', 'p2');
    removePlayers(d, ['p1']);
    expect(d.pairs).toEqual({});
    expect(fillCourts(d).added).toBe(1);
  });
  it('swaps players between courts and from the queue', () => {
    const d = session(10, 2);
    fillCourts(d);
    const on = d.courts[0].m.t1[0];
    const other = d.courts[1].m.t2[1];
    const waiting = queue(d)[0].id;
    expect(swapPlayers(d, on, other)).toBe(true);
    expect(d.courts[0].m.t1[0]).toBe(other);
    expect(d.courts[1].m.t2[1]).toBe(on);
    swapPlayers(d, waiting, on);
    expect(d.courts[1].m.t2[1]).toBe(waiting);
    expect(queue(d).map((p) => p.id)).toContain(on);
    expect(swapPlayers(d, 'nobody', on)).toBe(false);
  });
  it('a swap in a tournament swaps the whole draw, so nobody is in it twice', () => {
    const d = session(8, 2, { style: 'tour', fmt: 'singles' });
    fillCourts(d);
    const on = d.courts[0].m.t1[0];
    const off = queue(d)[0].id;
    swapPlayers(d, on, off);
    const ids = d.comp.ents.flatMap((e) => e.ids);
    expect(new Set(ids).size).toBe(8);
    expect(d.courts[0].m.t1[0]).toBe(off);
    playOut(d);
    expect(d.comp.champ).toBeTruthy();
  });
  it('dropping a court puts its players back', () => {
    const d = session(8, 2);
    fillCourts(d);
    setCourtCount(d, 1, 12);
    expect(queue(d).length).toBe(4);
  });
});

describe('the leaderboard', () => {
  const rows = (list) => {
    const d = session(list.length);
    list.forEach((x, i) => Object.assign(d.players[i], x));
    return (sort) => leaderboard(d, sort).map((r) => [r.name, r.rank]);
  };
  it('ranks on wins, then win rate, then points', () => {
    const r = rows([
      { name: 'A', games: 4, wins: 2, losses: 2, pf: 80, pa: 80 },
      { name: 'B', games: 3, wins: 2, losses: 1 },
      { name: 'C', games: 4, wins: 2, losses: 2, pf: 84, pa: 80 },
      { name: 'D', games: 1, wins: 0, losses: 1 },
      { name: 'E' }
    ]);
    expect(r()).toEqual([
      ['B', 1],
      ['C', 2],
      ['A', 3],
      ['D', 4],
      ['E', null]
    ]);
  });
  it('shares a rank between players who cannot be separated', () => {
    const r = rows([
      { name: 'A', games: 1, wins: 1 },
      { name: 'B', games: 1, wins: 1 },
      { name: 'C', games: 1, losses: 1 }
    ]);
    expect(r()).toEqual([
      ['A', 1],
      ['B', 1],
      ['C', 3]
    ]);
  });
  it('sorts by name too', () => {
    expect(rows([{ name: 'Zed', games: 1, wins: 1 }, { name: 'Al' }])('az').map((x) => x[0])).toEqual(['Al', 'Zed']);
  });
});
