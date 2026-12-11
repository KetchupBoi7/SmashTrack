import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { session, live, playOut } from './helpers.js';
import { createStore, KEY, KEYS_USED } from '../../src/store.js';
import { fresh, sanitize, VER } from '../../src/core/model.js';
import { fillCourts, queue } from '../../src/core/allocate.js';
import { addPlayers, editResult, recordWin, removePlayers } from '../../src/core/results.js';
import { clone } from '../../src/core/util.js';

const old = (name) => readFileSync(new URL('../fixtures/v0.9-' + name + '.json', import.meta.url), 'utf8');

/** Pretend browser storage, with an optional size limit. */
function pretend(start = {}, limit = Infinity) {
  const m = new Map(Object.entries(start));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) {
      const size = [...m].reduce((s, [key, val]) => s + (key === k ? 0 : val.length), 0) + String(v).length;
      if (size > limit) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
      m.set(k, String(v));
    },
    removeItem: (k) => m.delete(k),
    map: m
  };
}

describe('sessions saved by SmashTrack 0.9', () => {
  it.each(['casual', 'kotc', 'league', 'tournament'])('%s: loads with nothing lost', (name) => {
    const raw = JSON.parse(old(name));
    const d = sanitize(clone(raw));
    expect(d.ver).toBe(VER);
    expect(d.players.map((p) => [p.id, p.name, p.games, p.wins, p.losses, p.best])).toEqual(raw.players.map((p) => [p.id, p.name, p.games, p.wins, p.losses, p.best || 0]));
    expect(d.hist.map((h) => [h.id, h.w, h.l, h.style, h.ts])).toEqual(raw.hist.map((h) => [h.id, h.w, h.l, h.style, h.ts]));
    expect(d.courts.map((c) => c.m && [c.m.t1, c.m.t2 || []])).toEqual(raw.courts.map((c) => c.m && [c.m.t1, c.m.t2 || []]));
    expect(d.pairs).toEqual(raw.pairs);
    expect(d.sessions.length).toBe(raw.sessions.length);
    expect(d.s.style).toBe(raw.s.style);
    expect(d.s.len).toBe(raw.s.len);
    expect(d.t.left).toBe(raw.t.left);
    expect(d.comp && d.comp.ms.length).toBe(raw.comp && raw.comp.ms.length);
  });
  it('gets sensible new settings', () => {
    const d = sanitize(JSON.parse(old('casual')));
    expect(d.s).toMatchObject({ sport: 'badminton', score: { target: 21, best: 1 }, clock: 'all', ask: true });
    expect(d.players.every((p) => p.skill === 0 && p.pf === 0 && p.base === 0)).toBe(true);
  });
  it.each(['casual', 'kotc'])('%s: can be carried on with straight away', (name) => {
    const d = sanitize(JSON.parse(old(name)));
    for (const c of live(d)) recordWin(d, c.id, 'a');
    expect(fillCourts(d).added).toBeGreaterThan(0);
  });
  it.each(['league', 'tournament'])('%s: can be played to the end', (name) => {
    const d = sanitize(JSON.parse(old(name)));
    playOut(d);
    expect(d.comp.champ).toBeTruthy();
    expect(d.comp.ms.every((m) => m.w)).toBe(true);
  });
  it('a result already on the books can be corrected', () => {
    const d = sanitize(JSON.parse(old('casual')));
    const h = d.hist[0];
    const p = d.players.find((x) => x.id === h.wi[0]);
    const wins = p.wins;
    expect(editResult(d, h.id, { side: 'swap' })).toBe('');
    expect(p.wins).toBe(wins - 1);
  });
  it('keeps an untouched copy from before the upgrade, and never overwrites it', () => {
    const raw = old('casual');
    const ls = pretend({ [KEY]: raw });
    const s = createStore(ls);
    const { d, from } = s.load();
    expect(from).toBe('saved');
    expect(ls.getItem(KEYS_USED.old)).toBe(raw);
    s.save(d);
    createStore(ls).load();
    expect(ls.getItem(KEYS_USED.old)).toBe(raw);
  });
});

describe('damaged data', () => {
  it.each([
    ['nothing', null],
    ['text', 'hi'],
    ['a list', []],
    ['numbers', 7]
  ])('%s is refused', (_, x) => expect(sanitize(x)).toBe(null));
  it('rubbish inside a session is repaired rather than trusted', () => {
    const d = sanitize({
      players: [{ id: 1, name: ' Ava ' }, { id: 1, name: 'Copy' }, { name: 'No id' }, null, { id: 2, name: 'Ben', games: 'x', skill: 99 }],
      courts: [{ id: 'a', m: { t1: ['1'], t2: ['2'] } }, { id: 'a', m: { t1: ['1'], t2: ['2'] } }, null],
      s: { style: 'nope', sport: 'golf', len: -5, score: { target: 1e9 }, casual: null, o: 'no' },
      hist: [{ id: 'h', w: ['Ava'], l: ['Ben'], sc: [['x', 2]] }, {}],
      pairs: { 1: '1', 2: '9' },
      t: { run: true, end: 'soon' },
      keys: { timer: 'ctrl+x' },
      comp: { ents: 3 }
    });
    expect(d.players).toMatchObject([
      { id: '1', name: 'Ava' },
      { id: '2', name: 'Ben', games: 0, skill: 5 }
    ]);
    expect(d.courts[1].id).not.toBe('a');
    expect(d.courts[1].m).toBe(null);
    expect(d.s).toMatchObject({ style: 'casual', sport: 'badminton', len: 1, score: { target: 99 } });
    expect(d.hist.length).toBe(1);
    expect(d.hist[0].sc).toBeUndefined();
    expect(d).toMatchObject({ pairs: {}, comp: null, keys: {}, t: { run: false } });
  });
  it('cannot reach the prototype', () => {
    sanitize(JSON.parse('{"__proto__":{"polluted":1},"s":{"__proto__":{"polluted":1}},"players":[]}'));
    expect({}.polluted).toBeUndefined();
  });
  it('falls back to the backup when the save is broken', () => {
    const s = createStore(pretend({ [KEY]: '{oops', [KEYS_USED.bak]: old('casual') }));
    const { d, from } = s.load();
    expect(from).toBe('backup');
    expect(d.players.length).toBeGreaterThan(0);
  });
  it('starts fresh, and says so, when there is no backup either', () => {
    expect(createStore(pretend({ [KEY]: '{oops' })).load()).toMatchObject({ from: 'failed' });
    expect(createStore(pretend()).load()).toMatchObject({ from: 'new' });
  });
});

describe('saving', () => {
  it('what is saved loads back identical', () => {
    const d = session(8, 2);
    fillCourts(d);
    recordWin(d, 'c1', 'a', { sc: [[21, 15]] });
    const s = createStore(pretend());
    s.save(sanitize(clone(d)));
    const back = s.load().d;
    expect(sanitize(clone(back))).toEqual(back);
    expect(back.hist).toEqual(d.hist);
    expect(queue(back).map((p) => p.id)).toEqual(queue(d).map((p) => p.id));
  });
  it('when space runs out it gives up backups before losing new results', () => {
    const d = session(40, 2);
    const size = JSON.stringify(d).length;
    const ls = pretend({ [KEYS_USED.backups]: 'x'.repeat(size) }, size + 500);
    const s = createStore(ls);
    expect(s.save(d)).toBe('');
    expect(ls.getItem(KEYS_USED.backups)).toBe(null);
    expect(createStore(pretend({}, 10)).save(d)).toBe('full');
  });
  it('reports blocked storage', () => {
    const ls = {
      getItem: () => null,
      setItem() {
        throw new Error('denied');
      },
      removeItem() {}
    };
    expect(createStore(ls).save(fresh())).toBe('blocked');
  });
});

describe('undo', () => {
  const step = (s, d, label, fn) => {
    const next = clone(d);
    fn(next);
    s.pushUndo(d, next, label);
    return next;
  };
  const same = (a, b) => expect({ ...a, t: 0, sb: 0 }).toEqual({ ...b, t: 0, sb: 0 });

  it('takes back results, courts, stats and players one at a time', () => {
    const s = createStore(pretend());
    const start = session(9, 2);
    const a = step(s, start, 'fill', (d) => fillCourts(d));
    const b = step(s, a, 'win', (d) => recordWin(d, 'c1', 'a', { sc: [[21, 3]] }));
    const c = step(s, b, 'edit', (d) => editResult(d, d.hist[0].id, { side: 'swap' }));
    const e = step(s, c, 'remove', (d) => removePlayers(d, ['p1', 'p2']));
    const f = step(s, e, 'add', (d) => addPlayers(d, ['New']));
    const g = step(s, f, 'clear', (d) => (d.hist = []));
    let now = g;
    for (const want of [f, e, c, b, a, start]) {
      now = s.popUndo(now).d;
      same(now, want);
    }
    expect(s.popUndo(now)).toBe(null);
  });
  it('takes back a tournament result', () => {
    const s = createStore(pretend());
    const start = session(4, 2, { style: 'tour', fmt: 'singles' });
    const a = step(s, start, 'fill', (d) => fillCourts(d));
    const b = step(s, a, 'win', (d) => recordWin(d, 'c1', 'b'));
    same(s.popUndo(b).d, a);
  });
  it('survives a refresh, and keeps only the last ten', () => {
    const ls = pretend();
    let s = createStore(ls);
    let d = session(0);
    for (let i = 0; i < 14; i++) d = step(s, d, 'add ' + i, (x) => addPlayers(x, ['N' + i]));
    s = createStore(ls);
    expect(s.lastUndo().label).toBe('add 13');
    let n = 0;
    for (let u = s.popUndo(d); u; u = s.popUndo(d), n++) d = u.d;
    expect(n).toBe(10);
    expect(d.players.length).toBe(4);
  });
  it('does not rewind the clock', () => {
    const s = createStore(pretend());
    const start = session(4, 1);
    const b = step(s, start, 'fill', (d) => fillCourts(d));
    b.t.left = 99;
    expect(s.popUndo(b).d.t.left).toBe(99);
  });
});

describe('backups', () => {
  it('keeps the last three and puts them back', () => {
    const s = createStore(pretend());
    for (let i = 1; i <= 4; i++) s.backup(session(i), 'test ' + i);
    expect(s.backups().map((b) => b.players)).toEqual([4, 3, 2]);
    expect(sanitize(s.backups()[0].d).players.length).toBe(4);
  });
  it('survive erasing everything', () => {
    const s = createStore(pretend());
    const d = session(4);
    s.save(d);
    s.backup(d, 'Before erasing');
    s.erase();
    expect(s.load().from).toBe('new');
    expect(s.backups().length).toBe(1);
  });
});
