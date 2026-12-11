/* Everything a person can do. Buttons name their action in data-c, with extra
   details in data-a and data-v; shortcuts call the same functions. */
import { D, U, ask, closeSheet, dropToast, openSheet, persist, replace, render, say, set, setP, setU, store, toast, undo } from './app.js';
import { clamp, clone, listNames, plural, uid } from './core/util.js';
import { Pl, courtName, fresh, isComp, isLive, liveMatches, nm, per, sanitize, tname } from './core/model.js';
import { COMP, KTOK, MAX_COURTS, ST } from './core/constants.js';
import { SPORTS, MAX_TARGET, MIN_TARGET, flip, scoreText, winningScore } from './core/sports.js';
import { addTime, pauseClock, resetClock, startClock } from './core/clock.js';
import { abandon, fillCourts, whyText } from './core/allocate.js';
import { mark, newMatch } from './core/match.js';
import { addPlayers, clearBoard, editResult, pairUp, recordWin, removePlayers, removeResult, setCourtCount, setStatus, swapPlayers, unpair } from './core/results.js';
import { resultsCsv, shareText, stamp, standingsCsv } from './core/exportdata.js';
import { boardNames, boardState, linkedCourt } from './ui/views/scoreboard.js';
import { scoreEntered, scoreRules } from './ui/views/sheets.js';
import { playerList } from './ui/views/session.js';
import { buzz, unlockAudio } from './ui/sound.js';
import { wake } from './ui/wake.js';
import { binding, clash, keymap, token } from './ui/keys.js';

const bad = (text, o = {}) => toast(text, { kind: 'bad', ...o });
const local = { local: true };

/* ---------- getting around ---------- */
export function go(view) {
  U.sheet = null;
  U.select = null;
  if (U.welcome) endWelcome();
  if (view !== 'score') fullScreen(false);
  if (D.v !== view) set((d) => void (d.v = view), local);
  else render();
  U.find = '';
  window.scrollTo(0, 0);
  document.getElementById('main').focus({ preventScroll: true });
}
function endWelcome() {
  store.setFlag('welcome');
  U.welcome = false;
}

/* ---------- filling courts ---------- */
function fill(only = null) {
  let res;
  const before = D.round;
  const name =
    only &&
    courtName(
      D,
      D.courts.find((c) => c.id === only)
    );
  set(
    (d) => {
      res = fillCourts(d, { only });
      return res.added > 0 || !d.comp !== !D.comp ? undefined : false;
    },
    { undo: only ? 'filling ' + name.toLowerCase() : 'filling the courts' }
  );
  if (!res.added) {
    const add = res.why === 'players' || res.why === 'comp';
    bad(whyText(D, res.why), add ? { go: 'goPlayers', goText: 'Add players' } : {});
    return;
  }
  closeSheet();
  const what = only ? name + ' is ready' : D.round > before && !D.comp ? 'Round ' + D.round + ' is ready' : plural(res.added, ' match', ' matches') + ' ready';
  toast(what, { undo: true });
  say(
    what +
      '. ' +
      D.courts
        .filter((c) => isLive(c.m) && (!only || c.id === only))
        .map((c) => courtName(D, c) + ': ' + listNames(c.m.t1.map((id) => nm(D, id))) + ' against ' + listNames(c.m.t2.map((id) => nm(D, id))))
        .join('. ')
  );
}
/** The clock has run out with "next round by itself" on. Anything unscored is
 *  kept in history rather than lost, because nobody is there to ask. */
export function autoNext() {
  if (!D.s.o.auto) return;
  let kept = 0;
  let res;
  set(
    (d) => {
      if (!isComp(d)) kept = abandon(d);
      d._brkEnd = 0;
      res = fillCourts(d);
      if (!d.t.run && d.courts.some((c) => isLive(c.m))) {
        resetClock(d.t);
        startClock(d.t);
      }
    },
    { undo: 'starting the next round' }
  );
  if (kept) toast(plural(kept, ' match', ' matches') + ' had no result. You can add it in History', { go: 'goHist', goText: 'History' });
  else if (res.added) toast('Next round is on', { undo: true });
  else bad(whyText(D, res.why));
}

/* ---------- results ---------- */
const blankGames = (n) => Array.from({ length: n }, () => ['', '']);
function askScore(cid, side) {
  const { best, target } = scoreRules({});
  openSheet('score', { cid, side, lo: null, typed: best > 1 || target > 21, to: false, games: blankGames(best) });
}
function record(cid, side, sc, to) {
  const c = D.courts.find((x) => x.id === cid);
  if (!c || !isLive(c.m)) return;
  const who = tname(D, side === 'a' ? c.m.t1 : c.m.t2);
  const points = sc ? ' ' + scoreText(side === 'a' ? sc : flip(sc)) : '';
  const was = D.comp && D.comp.champ;
  U.sheet = null;
  set((d) => !!recordWin(d, cid, side, { sc, to }), { undo: 'the result on ' + courtName(D, c).toLowerCase() });
  const champ = D.comp && D.comp.champ;
  const text = champ && champ !== was ? champ + ' won the ' + ST[D.s.style].n.toLowerCase() : who + ' won' + points;
  toast(text, { undo: true });
}
function openResult(hid) {
  const h = D.hist.find((x) => x.id === hid);
  if (!h) return;
  const r = scoreRules({ hid });
  const one = !h.nr && h.sc && h.sc.length === 1 && r.best === 1 ? h.sc[0] : null;
  const quick = r.best === 1 && r.target <= 21 && (!h.sc || (one && !h.to && one[1] < r.target && one[0] === winningScore(one[1], r)));
  const games = blankGames(Math.max(r.best, (h.sc || []).length));
  (h.sc || []).forEach(([a, b], i) => (games[i] = [String(a), String(b)]));
  openSheet('score', { hid, side: h.nr ? null : 'a', lo: quick && one ? one[1] : null, typed: !quick, to: !!h.to, games });
}
function saveScore() {
  const sh = U.sheet;
  const e = scoreEntered(sh);
  if (!e.ok) return bad(e.why);
  if (sh.cid) return record(sh.cid, e.side, e.sc, sh.to);
  let why = '';
  set(
    (d) => {
      why = editResult(d, sh.hid, { side: e.side === 'b' ? 'swap' : 'keep', sc: e.sc && (e.side === 'b' ? flip(e.sc) : e.sc), to: sh.to });
      return !why;
    },
    { undo: 'fixing a result' }
  );
  if (why) return bad(why);
  closeSheet();
  toast('Result fixed', { undo: true });
}

/* ---------- courts ---------- */
function clearCourts() {
  const comp = isComp(D) && D.comp;
  const doIt = () => {
    if (comp) store.backup(D, 'Before scrapping a ' + ST[D.s.style].n.toLowerCase());
    U.sheet = null;
    set(
      (d) => {
        abandon(d);
        for (const c of d.courts) c.m = null;
        if (comp) Object.assign(d, { comp: null, round: 0 });
      },
      { undo: comp ? 'scrapping the ' + ST[D.s.style].n.toLowerCase() : 'clearing the courts', msg: comp ? ST[D.s.style].n + ' scrapped' : 'Courts cleared' }
    );
  };
  if (comp)
    ask('Scrap this ' + ST[D.s.style].n.toLowerCase() + '?', 'Its draw and table go. Everyone keeps their stats, and the matches stay in History.', 'Scrap it', doIt, {
      danger: true
    });
  else doIt();
}
function swapMode() {
  U.sheet = null;
  set((d) => void (d.swap = d.swap ? null : { pick: null }), local);
  if (D.swap) window.scrollTo(0, 0);
}
function swapPick(id) {
  const first = D.swap && D.swap.pick;
  if (!D.swap || first === id || !first) return set((d) => void (d.swap = d.swap && { pick: first === id ? null : id }), local);
  if (!swapPlayers(clone(D), first, id)) return bad('Pick at least one player who is on court');
  set(
    (d) => {
      swapPlayers(d, first, id);
      d.swap = null;
    },
    { undo: 'swapping players', msg: nm(D, first) + ' and ' + nm(D, id) + ' swapped' }
  );
}
function setCourts(n) {
  n = clamp(n, 1, MAX_COURTS);
  const doIt = () => set((d) => setCourtCount(d, n, MAX_COURTS));
  if (D.courts.slice(n).some((c) => isLive(c.m))) ask('Take this court away?', 'There is a match on it. Those players go back to the queue with no result.', 'Take it away', doIt);
  else doIt();
}
function setStyle(style) {
  if (style === D.s.style) return;
  const comp = D.comp && D.comp.phase !== 'done';
  const clear = !!D.comp || COMP.includes(style);
  const doIt = () => {
    if (comp) store.backup(D, 'Before changing play style');
    set(
      (d) => {
        if (clear) {
          abandon(d);
          for (const c of d.courts) c.m = null;
        }
        Object.assign(d, { comp: null, round: 0 });
        d.s.style = style;
      },
      { undo: 'changing the play style' }
    );
  };
  if (comp) ask('Stop this ' + ST[D.s.style].n.toLowerCase() + '?', 'It isn’t finished. Its draw and table go, but everyone keeps their stats.', 'Stop it', doIt, { danger: true });
  else if (clear && D.courts.some((c) => isLive(c.m))) ask('Change play style?', 'Matches on court now end with no result.', 'Change', doIt);
  else doIt();
}

/* ---------- people ---------- */
export function addNames(text) {
  const names = text.split(/[,;\n\r\t]+/).filter((n) => n.trim());
  if (!names.length) return;
  let r;
  U.nameIn = '';
  set((d) => ((r = addPlayers(d, names)), r.added.length > 0), { undo: names.length > 1 ? 'adding players' : 'adding ' + names[0].trim() });
  render();
  const text2 = [];
  if (r.added.length) text2.push(r.added.length === 1 ? r.added[0].name + ' added' : plural(r.added.length, ' player', ' players') + ' added');
  if (r.dupes) text2.push(r.dupes === 1 ? 'one was already on the list' : r.dupes + ' were already on the list');
  if (r.full) text2.push('the list is full');
  const said = text2.join(', ');
  toast(said[0].toUpperCase() + said.slice(1), { kind: r.added.length ? '' : 'bad', undo: r.added.length > 0 });
}
function rename() {
  const sh = U.sheet;
  const name = (sh.name || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  if (!name || name === nm(D, sh.id)) return closeSheet();
  if (D.players.some((p) => p.id !== sh.id && p.name.toLowerCase() === name.toLowerCase())) return bad('Somebody else has that name');
  set(
    (d) => {
      Pl(d, sh.id).name = name;
      for (const e of (d.comp && d.comp.ents) || []) if (e.ids.includes(sh.id)) e.name = tname(d, e.ids);
    },
    { undo: 'renaming ' + name }
  );
  closeSheet();
}
function remove(ids) {
  const one = ids.length === 1;
  ask(
    one ? 'Remove ' + nm(D, ids[0]) + '?' : 'Remove ' + ids.length + ' players?',
    'Their stats go too. Matches they played stay in History.',
    'Remove',
    () => {
      let walkovers = 0;
      const who = one ? nm(D, ids[0]) : plural(ids.length, ' player', ' players');
      U.sheet = null;
      U.select = null;
      set((d) => void (walkovers = removePlayers(d, ids)), {
        undo: 'removing ' + who,
        msg: who + ' removed' + (walkovers ? ', ' + plural(walkovers, ' walkover', ' walkovers') : '')
      });
    },
    { danger: true }
  );
}
function bulk(what) {
  const ids = U.select || [];
  if (what === 'remove') return remove(ids);
  if (what === 'pair') {
    U.select = [];
    return set(
      (d) => {
        for (let i = 0; i + 1 < ids.length; i += 2) pairUp(d, ids[i], ids[i + 1]);
      },
      { undo: 'pairing players up', msg: ids.length === 2 ? nm(D, ids[0]) + ' and ' + nm(D, ids[1]) + ' will play together' : ids.length / 2 + ' pairs made' }
    );
  }
  U.select = [];
  set((d) => ids.forEach((id) => setStatus(d, id, what)), {
    undo: 'marking players ' + (what === 'in' ? 'here' : 'away'),
    msg: plural(ids.length, ' player', ' players') + (what === 'in' ? ' here' : ' away')
  });
}
export function pairByDrag(a, b) {
  if (a === b || !Pl(D, a) || !Pl(D, b)) return;
  set((d) => pairUp(d, a, b), { undo: 'pairing players up', msg: nm(D, a) + ' and ' + nm(D, b) + ' will play together' });
}

/* ---------- settings ---------- */
const LIMITS = { 'casual.rounds': [0, 30], 'casual.cap': [0, 30], 'casual.rest': [0, 8], 'kotc.cap': [0, 10], 'kotc.cool': [0, 6], 'league.rounds': [1, 2] };
/** Changes one of the session's settings, named like 'o.sound'. */
function setting(path, fn) {
  set((d) => {
    const keys = path.split('.');
    const last = keys.pop();
    const group = keys.reduce((o, k) => o[k], d.s);
    group[last] = fn(group[last]);
  });
}

/* ---------- files ---------- */
function saveFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function download() {
  const copy = { ...clone(D), swap: null, v: 'dash' };
  saveFile('smashtrack-season-' + stamp(Date.now()) + '.json', JSON.stringify(copy, null, 2), 'application/json');
  set((d) => void (d.savedAt = Date.now()), { ...local, msg: 'Season file downloaded' });
}
function endSession() {
  const n = liveMatches(D);
  ask(
    'End this session?',
    plural(n, ' match goes', ' matches go') + ' into your season, the courts are cleared and a season file downloads. Everyone keeps their stats.',
    'End session',
    () => {
      store.backup(D, 'Before ending a session');
      set(
        (d) => {
          const id = uid();
          for (const h of d.hist) if (!h.sid) h.sid = id;
          d.sessions.unshift({ id, ts: Date.now(), n, players: d.players.length, style: d.s.style });
          for (const c of d.courts) c.m = null;
          // Who has met whom starts again too, or the mixing stops meaning much
          // once everyone has met everyone.
          Object.assign(d, { comp: null, round: 0, swap: null, met: {}, ptn: {}, fills: [], _brkEnd: 0 });
          resetClock(d.t);
          clearBoard(d);
          d.players.forEach((p, i) => Object.assign(p, { seat: i, cool: 0, streak: 0, base: 0 }));
        },
        { undo: 'ending the session' }
      );
      download();
    }
  );
}
export function openFile(file) {
  if (!file) return;
  if (file.size > 8e6) return bad('That file is too big to be a season file');
  file.text().then(
    (text) => {
      let raw;
      try {
        raw = JSON.parse(text);
      } catch {
        return bad('That file is damaged, or is not a season file');
      }
      const d = raw && Array.isArray(raw.players) ? sanitize(raw) : null;
      if (!d) return bad('That is not a SmashTrack season file');
      const less = d.hist.length < D.hist.length;
      const has = (x) => plural(x.players.length, ' player', ' players') + ' and ' + plural(x.hist.length, ' match', ' matches');
      ask(
        less ? 'This file has less in it than now' : 'Open this season file?',
        'The file has ' + has(d) + '. It replaces what is here now, which has ' + has(D) + '. A backup is kept first.',
        'Open it',
        () => {
          store.backup(D, 'Before opening a file');
          d.savedAt = Date.now();
          d.touchedAt = 0;
          replace(d);
          toast('Season file opened', { go: 'backups', goText: 'Backups' });
        }
      );
    },
    () => bad('That file could not be read')
  );
}
function erase() {
  ask(
    'Erase everything?',
    'Players, matches, stats and settings all go. One backup stays on this device in case you change your mind.',
    'Erase everything',
    () => {
      store.backup(D, 'Before erasing');
      store.erase();
      setP({ theme: 'dark', awake: false });
      replace(fresh());
      toast('Everything erased', { go: 'backups', goText: 'Backups' });
    },
    { danger: true }
  );
}
function restore(id) {
  const b = id === 'old' ? { d: store.oldCopy() } : store.backups().find((x) => x.id === id);
  const d = b && sanitize(b.d);
  if (!d) return bad('That backup is damaged');
  ask(
    'Go back to this backup?',
    'It has ' + plural(d.players.length, ' player', ' players') + ' and ' + plural(d.hist.length, ' match', ' matches') + '. What is here now is backed up first.',
    'Go back',
    () => {
      store.backup(D, 'Before going back');
      U.sheet = null;
      replace(d);
      toast('Backup restored');
    }
  );
}
async function share() {
  const text = shareText(D);
  try {
    if (navigator.share) await navigator.share({ title: 'SmashTrack standings', text });
    else {
      await navigator.clipboard.writeText(text);
      toast('Standings copied. Paste them anywhere');
    }
  } catch (e) {
    if (e && e.name !== 'AbortError') bad('This browser would not share. Try the print button');
  }
}

/* ---------- scoreboard ---------- */
function point(k) {
  const s = boardState(D);
  if (s.game && linkedCourt(D)) return toast(s.match ? 'The match is over. Save the result' : 'That game is over. Start the next one');
  set((d) => {
    d.sb[k]++;
    d.sb.h.push(k);
  }, local);
  sayScore();
}
function unpoint(k) {
  set((d) => {
    const { sb } = d;
    if (!k && !sb.h.length && !sb.a && !sb.b && sb.g.length) {
      // Nothing left in this game, so step back into the one before.
      [sb.a, sb.b] = sb.g.pop();
      return;
    }
    const i = k ? sb.h.lastIndexOf(k) : sb.h.length - 1;
    const side = k || sb.h[i];
    if (i >= 0) sb.h.splice(i, 1);
    if (side) sb[side] = Math.max(0, sb[side] - 1);
  }, local);
  sayScore();
}
function sayScore() {
  const [na, nb] = boardNames(D);
  const s = boardState(D);
  const name = (k) => (k === 'a' ? na : nb);
  say(
    D.sb.a + '–' + D.sb.b + (s.match ? ', ' + name(s.match) + ' wins the match' : s.game ? ', ' + name(s.game) + ' wins the game' : s.point ? ', game point ' + name(s.point) : '')
  );
}
const swapSides = () =>
  set((d) => {
    const { sb } = d;
    [sb.a, sb.b] = [sb.b, sb.a];
    [sb.na, sb.nb] = [sb.nb, sb.na];
    sb.g = flip(sb.g);
    sb.h = sb.h.map((k) => (k === 'a' ? 'b' : 'a'));
    sb.flip = !sb.flip;
  }, local);
const resetBoard = () => {
  const { a, b, g } = D.sb;
  if (!a && !b && !g.length) return;
  set((d) => void Object.assign(d.sb, { a: 0, b: 0, h: [], g: [] }), local);
  say('0–0');
};
function saveBoard() {
  const c = linkedCourt(D);
  if (!c) return;
  const { a, b, g } = D.sb;
  const s = boardState(D);
  let games = a || b ? [...g, [a, b]] : [...g];
  if (D.sb.flip) games = flip(games);
  fullScreen(false);
  if (s.match) {
    const side = (s.match === 'a') !== !!D.sb.flip ? 'a' : 'b';
    set((d) => void (d.v = 'dash'), local);
    return record(c.id, side, games, false);
  }
  const rows = blankGames(Math.max(s.r.best, games.length));
  games.forEach(([x, y], i) => (rows[i] = [String(x), String(y)]));
  openSheet('score', { cid: c.id, side: null, lo: null, typed: true, to: games.length > 0, games: rows });
}

/* ---------- full screen ---------- */
/* The scoreboard covers the page by itself. The browser is also asked to hide
   its own bars, which some (an iPhone, say) refuse. */
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
export function fullScreen(on) {
  if (U.fullscreen === on) return;
  U.fullscreen = on;
  realFullScreen(on);
  render();
}
function realFullScreen(on) {
  const r = document.documentElement;
  try {
    const p = on ? !fsEl() && (r.requestFullscreen || r.webkitRequestFullscreen).call(r) : fsEl() && (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    if (p && p.catch) p.catch(() => {});
  } catch {
    /* not allowed here */
  }
}
export function onFullScreenChange() {
  if (!fsEl() && U.fullscreen) setU({ fullscreen: false });
}

/* ---------- what each button does ---------- */
const court = (d, id) => d.courts.find((c) => c.id === id);
const sheet = (patch) => setU({ sheet: { ...U.sheet, ...patch } });

export const actions = {
  go: (a) => go(a),
  goPlayers: () => (setU({ tab: 'players' }), go('sess')),
  goHist: () => go('hist'),
  begin: () => (go('sess'), setTimeout(() => document.querySelector('[data-i="nameIn"]')?.focus(), 50)),
  sheet: (a, v) => openSheet(a, { id: v }),
  backups: () => openSheet('backups'),
  closeSheet: () => closeSheet(),
  askNo: () => setU({ ask: null }),
  askYes: () => {
    const { go: then } = U.ask;
    U.ask = null;
    then();
    render();
  },
  undo: () => undo(),
  closeToast: (a) => dropToast(a),

  // courts and clocks
  fill: () => fill(),
  fillOne: (a) => fill(a),
  newComp: () =>
    set(
      (d) => {
        Object.assign(d, { comp: null, round: 0 });
        for (const c of d.courts) c.m = null;
      },
      { undo: 'clearing the last ' + ST[D.s.style].n.toLowerCase() }
    ),
  newRound: () =>
    ask('Start a new round?', 'Matches still on court end now. You can add their results later in History.', 'New round', () => {
      let res;
      U.sheet = null;
      set(
        (d) => {
          abandon(d);
          res = fillCourts(d);
        },
        { undo: 'starting a new round' }
      );
      if (res.added) toast('Round ' + D.round + ' is ready', { undo: true });
      else bad(whyText(D, res.why));
    }),
  clearCourts,
  takeOff: (a) => {
    U.sheet = null;
    set(
      (d) => {
        const c = court(d, a);
        if (isLive(c.m)) abandon(d, { only: a });
        else c.m = null;
      },
      { undo: 'taking a match off', msg: 'Match taken off' }
    );
  },
  clock: () => {
    unlockAudio();
    set((d) => (d.t.run ? pauseClock(d.t) : startClock(d.t)), local);
  },
  clockAdd: (a, v) => set((d) => addTime(d.t, +v), local),
  clockReset: () => set((d) => resetClock(d.t), local),
  allClocks: (a, v) => {
    unlockAudio();
    set((d) => {
      for (const { m } of d.courts) if (isLive(m) && m.clk) ({ start: startClock, pause: pauseClock, reset: resetClock })[v](m.clk);
    }, local);
  },
  courtClock: (a, v) => {
    unlockAudio();
    U.sheet = null;
    set((d) => {
      const { clk } = court(d, a).m;
      if (v === 'reset') resetClock(clk);
      else if (clk.run) pauseClock(clk);
      else startClock(clk);
    }, local);
  },
  swapMode,
  swapPick: (a) => swapPick(a),
  pickMode: (a) => openSheet('pick', { cid: a, ids: [] }),
  pickOne: (a) => sheet({ ids: U.sheet.ids.includes(a) ? U.sheet.ids.filter((x) => x !== a) : [...U.sheet.ids, a] }),
  pickDone: () => {
    const { cid, ids } = U.sheet;
    const n = per(D) / 2;
    U.sheet = null;
    set(
      (d) => {
        const c = court(d, cid);
        c.m = newMatch(d, ids.slice(0, n), ids.slice(n));
        mark(d, c.m);
        if (!d.round) d.round = 1;
      },
      { undo: 'choosing a match', msg: courtName(D, court(D, cid)) + ' is ready' }
    );
  },

  // results
  win: (a, v) => {
    const s = D.s[D.s.style] || {};
    if (D.s.ask || s.confirm) askScore(a, v);
    else record(a, v, null, false);
  },
  score: (a) => askScore(a, null),
  scoreSide: (a) => sheet({ side: a }),
  scoreLo: (a) => sheet({ lo: U.sheet.lo === +a ? null : +a }),
  scoreType: (a) => {
    const sh = U.sheet;
    const { sc } = scoreEntered(sh);
    const games = sc ? sc.map((g) => g.map(String)) : sh.games;
    sheet({ typed: true, to: a === 'time', games });
    setTimeout(() => document.querySelector('#sheet .num')?.focus(), 30);
  },
  scoreTime: () => sheet({ to: !U.sheet.to }),
  saveScore,
  editResult: (a) => openResult(a),
  deleteResult: (a) => {
    let why = '';
    set((d) => !(why = removeResult(d, a)), { undo: 'deleting a result' });
    if (why) return bad(why);
    closeSheet();
    toast('Result deleted', { undo: true });
  },
  liveScore: (a) => {
    U.sheet = null;
    set((d) => {
      if (d.sb.cid !== a) {
        clearBoard(d);
        d.sb.cid = a;
      }
      d.v = 'score';
    }, local);
    window.scrollTo(0, 0);
  },

  // people
  addPlayers: () => {
    addNames(U.nameIn);
    document.querySelector('[data-i="nameIn"]')?.focus();
  },
  here: (a) => set((d) => setStatus(d, a, Pl(d, a).status === 'in' ? 'away' : 'in')),
  status: (a, v) => set((d) => setStatus(d, a, v)),
  skill: (a, v) => set((d) => void (Pl(d, a).skill = +v)),
  rename,
  removeOne: (a) => remove([a]),
  selectMode: () => setU({ select: U.select ? null : [] }),
  tick: (a) => setU({ select: U.select.includes(a) ? U.select.filter((x) => x !== a) : [...U.select, a] }),
  tickAll: () => {
    const all = playerList(D).map((p) => p.id);
    setU({ select: U.select.length === all.length ? [] : all });
  },
  bulk: (a) => bulk(a),

  // rules
  tab: (a) => setU({ tab: a }),
  sport: (a) =>
    set((d) => {
      d.s.sport = a;
      d.s.score.target = SPORTS[a].target;
    }),
  fmt: (a) => set((d) => void (d.s.fmt = a)),
  target: (a) => {
    const other = { badminton: 25, tt: 15, squash: 9 }[D.s.sport];
    set((d) => void (d.s.score.target = a === 'other' ? (SPORTS[d.s.sport].presets.includes(d.s.score.target) ? other : d.s.score.target) : +a));
  },
  targetStep: (a, v) =>
    set((d) => {
      const skip = SPORTS[d.s.sport].presets;
      let n = d.s.score.target + +v;
      while (skip.includes(n)) n += +v;
      d.s.score.target = clamp(n, MIN_TARGET, MAX_TARGET);
    }),
  best: (a) => set((d) => void (d.s.score.best = +a)),
  courts: (a, v) => setCourts(D.courts.length + +v),
  style: (a) => setStyle(a),
  len: (a, v) =>
    set((d) => {
      d.s.len = clamp(d.s.len + +v, 1, 60);
      d.t.len = d.s.len * 60;
      if (!d.t.run) d.t.left = d.t.len;
      for (const { m } of d.courts) if (isLive(m) && m.clk && !m.clk.run) Object.assign(m.clk, { len: d.t.len, left: d.t.len });
    }),
  brk: (a, v) => set((d) => void (d.s.brk = clamp(d.s.brk + 0.5 * +v, 0, 15))),
  num: (a, v) =>
    setting(a, (n) => {
      const [lo, hi] = LIMITS[a];
      const next = clamp(n + +v, lo, hi);
      return a === 'casual.rest' && next === 1 ? (v > 0 ? 2 : 0) : next;
    }),
  pick: (a, v) => {
    if (a === 'next') return setting('o.rest', () => v === 'wait');
    if (a !== 'clock') return setting(a, () => v);
    set((d) => {
      d.s.clock = v;
      for (const { m } of d.courts) {
        if (!isLive(m)) continue;
        if (v === 'all') delete m.clk;
        else m.clk = { len: d.s.len * 60, left: d.s.len * 60, run: false, end: 0 };
      }
    });
  },
  flip: (a) => {
    if (a === 'o.sound') unlockAudio();
    setting(a, (x) => !x);
  },

  // saving and sharing
  endSession,
  download,
  openFile: () => document.getElementById('file').click(),
  csv: (a) => {
    saveFile('smashtrack-' + a + '-' + stamp(Date.now()) + '.csv', a === 'standings' ? standingsCsv(D) : resultsCsv(D), 'text/csv');
    toast('Spreadsheet downloaded');
  },
  share,
  print: () => window.print(),
  erase,
  restore: (a) => restore(a),
  dropBackups: () =>
    ask(
      'Delete these backups?',
      'What you have now is not affected.',
      'Delete',
      () => {
        store.dropBackups();
        closeSheet();
      },
      { danger: true }
    ),
  sortBoard: (a) => setU({ sortBoard: a }),
  resetStats: () =>
    ask(
      'Reset everyone’s stats?',
      'Wins, losses, points and streaks go back to zero. Players and match history stay.',
      'Reset stats',
      () => {
        store.backup(D, 'Before resetting stats');
        set(
          (d) => {
            d.since = Date.now();
            for (const p of d.players) Object.assign(p, { games: 0, wins: 0, losses: 0, pf: 0, pa: 0, streak: 0, best: 0, base: 0 });
          },
          { undo: 'resetting stats', msg: 'Stats reset' }
        );
      },
      { danger: true }
    ),
  moreHist: () => setU({ histShown: U.histShown + 200 }),
  clearHist: () =>
    ask(
      'Clear the match history?',
      'All ' + D.hist.length + ' matches are deleted. Everyone keeps their stats.',
      'Clear history',
      () => {
        store.backup(D, 'Before clearing history');
        set((d) => void (d.hist = []), { undo: 'clearing the history', msg: 'History cleared' });
      },
      { danger: true }
    ),

  // scoreboard and TV
  point: (a) => point(a),
  unpoint: (a) => unpoint(a),
  swapSides,
  resetBoard,
  newBoard: resetBoard,
  nextGame: () => set((d) => void Object.assign(d.sb, { g: [...d.sb.g, [d.sb.a, d.sb.b]], a: 0, b: 0, h: [] }), local),
  saveBoard,
  fullscreen: () => fullScreen(!U.fullscreen),
  tv: () => {
    U.sheet = null;
    const other = window.innerWidth >= 900 && window.open('?tv', 'smashtrack-tv');
    if (!other) window.location.assign('?tv');
  },
  tvFull: () => realFullScreen(!fsEl()),
  tvExit: () => {
    if (window.opener) window.close();
    window.location.assign('./');
  },

  // this device
  theme: (a) => setP({ theme: a }),
  awake: () => {
    setP({ awake: !store.prefs().awake });
    wake(store.prefs().awake, (ok) => ok || bad('This browser would not keep the screen on'));
  },
  testBuzz: () => {
    unlockAudio();
    buzz(() => bad('This browser blocked the sound. Check the volume, then try again'));
  },
  install: () => {
    U.install?.prompt();
    setU({ install: null, sheet: null });
  },
  refresh: () => U.update?.postMessage('SKIP_WAITING'),
  rebind: (a) => setU({ listen: U.listen === a ? null : a, keyMsg: '' }),
  resetKeys: () => {
    set((d) => void (d.keys = {}), { msg: 'Shortcuts back to normal' });
    setU({ listen: null, keyMsg: '' });
  }
};

/* ---------- typing in boxes ---------- */
export const inputs = {
  nameIn: (v) => void (U.nameIn = v),
  find: (v) => setU({ find: v }),
  findHist: (v) => setU({ findHist: v, histShown: 100 }),
  sortPlayers: (v) => setU({ sortPlayers: v }),
  sortBoard: (v) => setU({ sortBoard: v }),
  sortHist: (v) => setU({ sortHist: v }),
  rename: (v) => void (U.sheet.name = v),
  mate: (v) => {
    const { id } = U.sheet;
    set((d) => (v ? pairUp(d, id, v) : unpair(d, id)));
  },
  game: (v, el) => {
    const games = U.sheet.games.map((g) => [...g]);
    games[+el.dataset.a][+el.dataset.v] = v.replace(/\D/g, '');
    sheet({ games });
  },
  sbName: (v, el) => {
    D.sb['n' + el.dataset.a] = v;
    persist();
  }
};

/* ---------- keyboard ---------- */
const scoreKeys = { pta: () => point('a'), ptb: () => point('b'), undo: () => unpoint(''), sbreset: resetBoard, swap: swapSides };
const hotkeys = {
  timer: () => D.s.clock === 'all' && actions.clock(),
  round: () => D.v === 'dash' && fill(),
  undoAct: () => undo(),
  tv: () => actions.tv(),
  save: () => download(),
  fs: () => {
    const on = !(U.fullscreen && D.v === 'score');
    go('score');
    fullScreen(on);
  }
};
export function onKey(e) {
  if (e.isComposing) return;
  if (U.listen) {
    e.preventDefault();
    const t = token(e);
    if (e.key === 'Escape' && binding(D)[U.listen] !== 'escape') return setU({ listen: null, keyMsg: '' });
    const why = clash(D, U.listen, t);
    if (why) return setU({ keyMsg: why });
    const id = U.listen;
    if (KTOK.test(t)) set((d) => void (d.keys = { ...d.keys, [id]: t }));
    return setU({ listen: null, keyMsg: '' });
  }
  const el = e.target;
  if (e.key === 'Enter' && el.dataset && el.dataset.enter) {
    e.preventDefault();
    return actions[el.dataset.enter]();
  }
  if (e.defaultPrevented || U.sheet || U.ask || U.welcome) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable) return;
  if (e.key === 'Escape' && U.fullscreen) return fullScreen(false);
  const t = token(e);
  const id = t && keymap(D)[t];
  if (!id) return;
  // Space and Enter belong to whatever somebody has tabbed to.
  if ((t === 'space' || t === 'enter') && el.closest('button,a,summary') && el.matches(':focus-visible')) return;
  if (id.startsWith('v.')) {
    e.preventDefault();
    return go(id.slice(2));
  }
  const fn = hotkeys[id] || (D.v === 'score' && scoreKeys[id]);
  if (!fn) return;
  e.preventDefault();
  if (el.blur && el.tagName === 'BUTTON') el.blur();
  fn();
}
