import { describe, expect, it } from 'vitest';
import { session, live } from './helpers.js';
import { cell, resultsCsv, shareText, standingsCsv } from '../../src/core/exportdata.js';
import { fillCourts } from '../../src/core/allocate.js';
import { recordWin } from '../../src/core/results.js';

describe('spreadsheet files', () => {
  it('quotes what needs quoting', () => {
    expect(cell('plain')).toBe('plain');
    expect(cell('Smith, Jo')).toBe('"Smith, Jo"');
    expect(cell('The "Ace"')).toBe('"The ""Ace"""');
    expect(cell(-4)).toBe('-4');
  });
  it('a name can never run as a formula', () => {
    expect(cell('=HYPERLINK("http://x")')[1]).toBe("'");
    expect(cell('+64 21')).toBe("'+64 21");
    expect(cell('@me')).toBe("'@me");
  });
  it('lists every result and every player', () => {
    const d = session(4, 1);
    fillCourts(d);
    recordWin(d, 'c1', 'a', { sc: [[21, 18]], to: true, now: new Date(2026, 11, 12, 19, 5).getTime() });
    const [head, row] = resultsCsv(d).split('\r\n');
    expect(head).toContain('Match,Date,Time,Sport');
    expect(row).toContain('2026-12-12,19:05,Badminton,Doubles,Casual,Court 1');
    expect(row).toContain('21–18 (time)');
    expect(standingsCsv(d).trim().split('\r\n').length).toBe(5);
  });
});

describe('sharing', () => {
  it('only lists people who have played', () => {
    const d = session(6, 1);
    fillCourts(d);
    recordWin(d, live(d)[0].id, 'a');
    expect(shareText(d).split('\n').length).toBe(5);
  });
});
