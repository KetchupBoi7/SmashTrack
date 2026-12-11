import { describe, expect, it } from 'vitest';
import { addTime, expireClock, newClock, pauseClock, resetClock, startClock, timeLeft } from '../../src/core/clock.js';
import { ms } from '../../src/core/util.js';

describe('the clock', () => {
  it('counts down from when it started, however long the page was closed', () => {
    const t = newClock(600);
    startClock(t, 1000);
    expect(timeLeft(t, 1000)).toBe(600);
    expect(timeLeft(t, 61000)).toBe(540);
    expect(timeLeft(t, 1e9)).toBe(0);
  });
  it('pauses, resumes and resets', () => {
    const t = newClock(600);
    startClock(t, 0);
    pauseClock(t, 100000);
    expect(timeLeft(t, 999999)).toBe(500);
    startClock(t, 200000);
    expect(timeLeft(t, 201000)).toBe(499);
    resetClock(t);
    expect(t).toEqual(newClock(600));
  });
  it('adds and takes off time, running or not', () => {
    const t = newClock(600);
    addTime(t, 60);
    expect(t.left).toBe(660);
    startClock(t, 0);
    addTime(t, -120, 10000);
    expect(timeLeft(t, 10000)).toBe(530);
    addTime(t, -9999, 10000);
    expect(timeLeft(t, 10000)).toBe(0);
  });
  it('goes off exactly once', () => {
    const t = newClock(60);
    startClock(t, 0);
    expect(expireClock(t, 59999)).toBe(false);
    expect(expireClock(t, 60000)).toBe(true);
    expect(expireClock(t, 60001)).toBe(false);
    startClock(t, 70000);
    expect(timeLeft(t, 70000)).toBe(60);
  });
  it('reads as minutes and seconds', () => expect([0, 5, 65, 720, -3].map(ms)).toEqual(['0:00', '0:05', '1:05', '12:00', '0:00']));
});
