import { describe, expect, it } from 'vitest';
import { capFor, checkGame, checkMatch, gamePoint, gameWinner, rulesOf, rulesText, totals, winningScore } from '../../src/core/sports.js';
import { fresh } from '../../src/core/model.js';

const rules = (sport, target, best = 1) => ({ sport, target, cap: capFor(sport, target), best });
const bad21 = rules('badminton', 21);
const bad15 = rules('badminton', 15);
const tt = rules('tt', 11);
const squash = rules('squash', 11);

describe('when a game is over', () => {
  it.each([
    ['badminton to 21', bad21, 21, 19, 'a'],
    ['badminton 21–20 plays on', bad21, 21, 20, null],
    ['badminton 22–20', bad21, 22, 20, 'a'],
    ['badminton 29–29 plays on', bad21, 29, 29, null],
    ['badminton 29–30 is capped', bad21, 29, 30, 'b'],
    ['badminton to 15 at 14–16', bad15, 14, 16, 'b'],
    ['badminton to 15 is capped at 21', bad15, 21, 20, 'a'],
    ['table tennis 11–9', tt, 11, 9, 'a'],
    ['table tennis 11–10 plays on', tt, 11, 10, null],
    ['table tennis has no cap', tt, 35, 34, null],
    ['squash 10–12', squash, 10, 12, 'b'],
    ['a made-up target', rules('badminton', 7), 7, 5, 'a']
  ])('%s', (_, r, a, b, want) => expect(gameWinner(a, b, r)).toBe(want));

  it('spots game point', () => {
    expect(gamePoint(20, 18, bad21)).toBe('a');
    expect(gamePoint(20, 20, bad21)).toBe(null);
    expect(gamePoint(28, 29, bad21)).toBe('b');
    expect(gamePoint(10, 4, tt)).toBe('a');
    expect(gamePoint(21, 3, bad21)).toBe(null);
  });
});

describe('checking a score', () => {
  it.each([
    [bad21, 21, 0],
    [bad21, 21, 19],
    [bad21, 22, 20],
    [bad21, 30, 28],
    [bad21, 30, 29],
    [bad15, 15, 13],
    [bad15, 21, 20],
    [tt, 11, 0],
    [tt, 12, 10],
    [tt, 40, 38],
    [squash, 11, 9],
    [squash, 13, 11]
  ])('allows a real score', (r, a, b) => {
    expect(checkGame(a, b, r)).toMatchObject({ ok: true, winner: 'a' });
    expect(checkGame(b, a, r)).toMatchObject({ ok: true, winner: 'b' });
  });
  it.each([
    [bad21, 21, 20],
    [bad21, 20, 10],
    [bad21, 23, 20],
    [bad21, 31, 29],
    [bad21, 25, 10],
    [bad21, 21, 21],
    [bad21, -1, 21],
    [bad21, 21.5, 3],
    [bad21, NaN, 21],
    [tt, 11, 10],
    [tt, 15, 3],
    [squash, 10, 8]
  ])('refuses an impossible score and says why', (r, a, b) => {
    const g = checkGame(a, b, r);
    expect(g.ok).toBe(false);
    expect(g.why.length).toBeGreaterThan(10);
  });
  it('allows an unfinished game when time ran out, but not a level one', () => {
    expect(checkGame(14, 11, bad21, true)).toMatchObject({ ok: true, winner: 'a' });
    expect(checkGame(14, 14, bad21, true).ok).toBe(false);
  });
  it('works out the winning score from the losing one', () => {
    expect([0, 19, 20, 28, 29].map((n) => winningScore(n, bad21))).toEqual([21, 21, 22, 30, 30]);
    expect([9, 10, 14].map((n) => winningScore(n, tt))).toEqual([11, 12, 16]);
    for (const r of [bad21, bad15, tt, squash, rules('badminton', 9)]) for (let lo = 0; lo < (r.cap || 40); lo++) expect(checkGame(winningScore(lo, r), lo, r).ok).toBe(true);
  });
});

describe('best of three and five', () => {
  const b3 = rules('badminton', 21, 3);
  it('needs two games out of three', () => {
    expect(
      checkMatch(
        [
          [21, 10],
          [21, 12]
        ],
        b3
      )
    ).toMatchObject({ ok: true, winner: 'a' });
    expect(
      checkMatch(
        [
          [21, 10],
          [12, 21],
          [19, 21]
        ],
        b3
      )
    ).toMatchObject({ ok: true, winner: 'b' });
    expect(checkMatch([[21, 10]], b3).ok).toBe(false);
    expect(
      checkMatch(
        [
          [21, 10],
          [12, 21]
        ],
        b3
      ).ok
    ).toBe(false);
  });
  it('refuses games after the match was won', () => {
    expect(
      checkMatch(
        [
          [21, 10],
          [21, 12],
          [21, 3]
        ],
        b3
      ).ok
    ).toBe(false);
  });
  it('settles on games, then points, when time runs out', () => {
    expect(
      checkMatch(
        [
          [21, 10],
          [5, 9]
        ],
        b3,
        true
      )
    ).toMatchObject({ ok: true, winner: 'a' });
    expect(
      checkMatch(
        [
          [21, 18],
          [5, 8]
        ],
        b3,
        true
      ).ok
    ).toBe(false);
    expect(
      checkMatch(
        [
          [21, 10],
          [9, 21],
          [4, 2]
        ],
        b3,
        true
      )
    ).toMatchObject({ ok: true, winner: 'a' });
  });
  it('needs three games out of five', () => {
    expect(
      checkMatch(
        [
          [11, 1],
          [11, 2],
          [11, 3]
        ],
        rules('tt', 11, 5)
      )
    ).toMatchObject({ ok: true, winner: 'a' });
  });
});

describe('the small print', () => {
  it('adds up games and points', () => {
    expect(
      totals([
        [21, 10],
        [12, 21],
        [21, 19]
      ])
    ).toEqual({ ga: 2, gb: 1, pa: 54, pb: 50 });
    expect(totals(null)).toEqual({ ga: 0, gb: 0, pa: 0, pb: 0 });
  });
  it('explains the rules in words', () => {
    expect(rulesText(rulesOf(fresh().s))).toBe('21 points, win by 2, capped at 30');
    expect(rulesText(rules('tt', 11, 5))).toBe('11 points, win by 2, best of 5 games');
  });
});
