/* The main screen: the courts, the clock and who is up next. */
import { D } from '../../app.js';
import { esc, plural } from '../../core/util.js';
import { courtName, isComp, isDone, isFree, isHalf, isLive, nm, per, playersIn, seated } from '../../core/model.js';
import { queue, sitting, units } from '../../core/allocate.js';
import { rulesOf, rulesText, totals } from '../../core/sports.js';
import { ST } from '../../core/constants.js';
import { btn, empty, iconBtn, ring } from '../parts.js';
import { icon } from '../icons.js';
import { competitionView } from './competition.js';

/* ---------- the main button ---------- */
const waitingNow = (d) => units(queue(d), d).flat().length;
/** What the big button does next, or {none: why not}. */
export function mainAction(d) {
  const n = per(d);
  const free = d.courts.filter((c) => isFree(c) || isHalf(c.m));
  const kind = ST[d.s.style].n.toLowerCase();
  if (d.comp && d.comp.phase === 'done' && !d.comp.ms.some((m) => !m.w)) return { c: 'newComp', text: 'Start another ' + kind, icon: 'trophy' };
  if (!d.players.length) return { c: 'goPlayers', text: 'Add players', icon: 'plus' };
  if (!d.comp && playersIn(d).length < n && !d.courts.some((c) => isLive(c.m))) return { c: 'goPlayers', text: 'Check players in', icon: 'users' };
  if (!free.length) return { none: 'Every court is playing' };
  if (!isComp(d) && waitingNow(d) < Math.min(...free.map((c) => (isHalf(c.m) ? n / 2 : n))))
    return {
      none: 'Not enough people waiting to fill ' + (free.length === 1 ? courtName(d, free[0]).toLowerCase() : 'another ' + courtName(d, free[0]).split(' ')[0].toLowerCase())
    };
  if (isComp(d)) return { c: 'fill', text: d.comp ? 'Next matches' : 'Start ' + kind, icon: 'play' };
  if (free.length === d.courts.length) return { c: 'fill', text: d.round ? 'Next round' : 'Fill the courts', icon: 'play' };
  return { c: 'fill', text: free.length === 1 ? 'Fill ' + courtName(d, free[0]).toLowerCase() : 'Fill ' + free.length + ' free courts', icon: 'play' };
}

/* ---------- clock ---------- */
function clock(d) {
  if (d.s.clock === 'court') {
    const on = d.courts.filter((c) => isLive(c.m) && c.m.clk);
    const running = on.some((c) => c.m.clk.run);
    return (
      '<section class="clock slim" aria-label="Court clocks">' +
      btn(running ? 'Pause every clock' : 'Start every clock', 'allClocks', { icon: running ? 'pause' : 'play', off: !on.length, v: running ? 'pause' : 'start' }) +
      iconBtn('reset', 'Reset every clock', 'allClocks', { v: 'reset', off: !on.length }) +
      '</section>'
    );
  }
  const run = d.t.run;
  return (
    '<section class="clock" aria-label="Match clock" data-tick="all">' +
    '<button type="button" class="ring-btn" data-c="clock" aria-label="' +
    (run ? 'Pause' : 'Start') +
    ' the clock">' +
    ring('all', icon(run ? 'pause' : 'play')) +
    '</button>' +
    '<div class="clock-time"><b role="timer" aria-label="Time left" data-time="all"></b><span data-break></span></div>' +
    '<div class="clock-side">' +
    iconBtn('minus', 'Take off a minute', 'clockAdd', { v: -60 }) +
    iconBtn('plus', 'Add a minute', 'clockAdd', { v: 60 }) +
    iconBtn('reset', 'Reset the clock', 'clockReset') +
    '</div></section>'
  );
}
function roundText(d) {
  if (d.comp) return d.comp.phase === 'done' ? 'Finished' : 'Round ' + d.comp.round + (d.comp.rounds ? ' of ' + d.comp.rounds : '');
  if (!d.round) return 'Ready to start';
  const target = d.s.style === 'casual' ? d.s.casual.rounds : 0;
  return 'Round ' + d.round + (target ? ' of ' + target : '');
}
function toolbar(d) {
  const live = d.courts.some((c) => c.m && !isDone(c.m));
  return (
    '<div class="toolbar"><div><h2>' +
    roundText(d) +
    '</h2><p>' +
    ST[d.s.style].n +
    ' ' +
    d.s.fmt +
    ', ' +
    rulesText(rulesOf(d.s)) +
    '</p></div>' +
    '<div class="tools">' +
    iconBtn('swap', 'Swap players', 'swapMode', { off: !live && !d.swap, pressed: !!d.swap }) +
    iconBtn('tv', 'TV mode', 'tv') +
    iconBtn('more', 'More options', 'sheet', { a: 'more' }) +
    '</div></div>'
  );
}

/* ---------- one court ---------- */
function half(d, c, side, words) {
  const m = c.m;
  const ids = (side === 'a' ? m.t1 : m.t2) || [];
  const done = isDone(m);
  const live = isLive(m);
  const tap = live && !d.swap;
  const t = done && m.sc ? totals(m.sc) : null;
  const one = t && m.sc.length === 1;
  const points = t ? (side === 'a' ? (one ? t.pa : t.ga) : one ? t.pb : t.gb) : null;
  const people = ids
    .map((id) =>
      d.swap && !done
        ? '<button type="button" class="nm pick" data-c="swapPick" data-a="' + id + '" aria-pressed="' + (d.swap.pick === id) + '">' + esc(nm(d, id)) + '</button>'
        : '<span class="nm">' + esc(nm(d, id)) + '</span>'
    )
    .join(' ');
  const cls = 'half ' + side + (done ? (m.win === side ? ' won' : ' lost') : '') + (ids.length === 1 ? ' solo' : '');
  const inside =
    '<span class="people">' +
    (people || '<span class="waiting">Waiting for challengers</span>') +
    '</span>' +
    (points != null ? '<span class="pts">' + points + '</span>' : '') +
    (done && m.win === side ? '<span class="won-tag">' + icon('trophy') + 'Won</span>' : '') +
    (isHalf(m) && side === 'a' ? '<span class="won-tag">' + icon('crown') + plural(m.hold || 1, ' win', ' wins') + ' in a row</span>' : '');
  if (!tap) return '<div class="' + cls + '" data-key="' + side + m.st + '">' + inside + '</div>';
  const who = ids.map((id) => nm(d, id)).join(', ');
  return (
    '<button type="button" class="' +
    cls +
    ' live" data-key="' +
    side +
    m.st +
    '" data-c="win" data-a="' +
    c.id +
    '" data-v="' +
    side +
    '" aria-label="' +
    esc(who + ' won on ' + words) +
    '">' +
    inside +
    '</button>'
  );
}
function court(d, c, i, canFill) {
  const m = c.m;
  const name = courtName(d, c);
  const words = name.toLowerCase();
  const done = isDone(m);
  const live = isLive(m);
  const state = !m ? 'free' : done ? 'done' : live ? 'live' : 'holding';
  const note = { free: 'Free', done: 'Finished', live: m ? (m.tags || []).join(', ') : '', holding: 'Winners stay on' }[state];
  let tools = '';
  if (live && m.clk)
    tools +=
      '<button type="button" class="mini-clock" data-c="courtClock" data-a="' +
      c.id +
      '" data-tick="' +
      c.id +
      '" aria-label="' +
      (m.clk.run ? 'Pause' : 'Start') +
      ' the clock on ' +
      words +
      '">' +
      ring(c.id, '') +
      '<b data-time="' +
      c.id +
      '"></b></button>';
  if (done && m.hid) tools += iconBtn('pencil', 'Fix the result on ' + words, 'editResult', { a: m.hid });
  if (done && canFill) tools += btn('Next match', 'fillOne', { a: c.id });
  if (!m && canFill) tools += btn('Fill', 'fillOne', { a: c.id, label: 'Fill ' + words });
  if (!done) tools += iconBtn('more', 'More for ' + words, 'sheet', { a: 'court', v: c.id });
  return (
    '<article class="court ' +
    state +
    '" data-key="' +
    esc(c.id) +
    '" style="--i:' +
    i +
    '"><header class="court-head"><h3>' +
    name +
    '</h3><span>' +
    esc(note) +
    '</span>' +
    '<div class="court-tools">' +
    tools +
    '</div></header>' +
    '<div class="mat">' +
    (m ? half(d, c, 'a', words) + half(d, c, 'b', words) : '<p class="mat-free">Nobody on this ' + name.split(' ')[0].toLowerCase() + ' yet</p>') +
    '</div></article>'
  );
}
function courts(d) {
  const can = !d.swap && (isComp(d) ? playersIn(d).length > 1 : waitingNow(d) >= per(d));
  return '<section class="courts" aria-label="Courts">' + d.courts.map((c, i) => court(d, c, i, can)).join('') + '</section>';
}

/* ---------- waiting ---------- */
function waiting(d) {
  const q = queue(d);
  const n = per(d);
  const free = d.courts.filter((c) => isFree(c)).length * n + d.courts.filter((c) => isHalf(c.m)).length * (n / 2);
  const ready = new Set(
    units(q, d)
      .flat()
      .map((p) => p.id)
  );
  const busy = seated(d);
  const rest = sitting(d);
  const away = d.players.filter((p) => p.status === 'away' && !busy.has(p.id));
  const row = (p, i, note, cls) =>
    '<li data-key="q' +
    p.id +
    '"><button type="button" class="wait' +
    cls +
    '" ' +
    (d.swap ? 'data-c="swapPick" data-a="' + p.id + '" aria-pressed="' + (d.swap.pick === p.id) + '"' : 'data-c="sheet" data-a="player" data-v="' + p.id + '"') +
    '>' +
    '<i>' +
    (i ? i : '') +
    '</i><b>' +
    esc(p.name) +
    '</b><span>' +
    note +
    '</span></button></li>';
  const comp = isComp(d);
  let spot = 0;
  const list = q.map((p) => {
    const held = !ready.has(p.id);
    if (!held) spot++;
    const note = held ? 'waiting for partner' : p.games ? plural(p.games, ' game', ' games') : 'not played yet';
    return row(p, comp || held ? 0 : spot, note, !comp && !held && spot <= free ? ' next' : '');
  });
  const resting = rest.map((p) => row(p, 0, 'resting', ' off'));
  return (
    '<section class="queue" aria-label="' +
    (comp ? 'Off court' : 'Up next') +
    '"><h2>' +
    (comp ? 'Off court' : 'Up next') +
    '</h2>' +
    (list.length + resting.length
      ? '<ol>' + list.join('') + resting.join('') + '</ol>'
      : '<p class="quiet">' + (d.players.length ? 'Nobody is waiting. Everyone who is here is on court.' : 'Add players and they will line up here.') + '</p>') +
    (away.length ? '<details data-key="away"><summary>' + away.length + ' away</summary><ul>' + away.map((p) => row(p, 0, 'away', ' off')).join('') + '</ul></details>' : '') +
    '</section>'
  );
}

/* ---------- the page ---------- */
export function courtsView() {
  const d = D;
  const a = mainAction(d);
  const champ = d.comp && d.comp.champ;
  const short = !d.players.length;
  let top = '';
  if (d.swap)
    top =
      '<div class="notice" role="status"><p>' +
      (d.swap.pick
        ? '<b>' + esc(nm(d, d.swap.pick)) + '</b> is picked. Now tap who they swap with.'
        : 'Tap a player, then tap who they swap with. They can be on court or waiting.') +
      '</p>' +
      btn('Done', 'swapMode', { cls: 'pri' }) +
      '</div>';
  else if (champ)
    top = '<div class="champ">' + icon('trophy') + '<div><h2>' + esc(champ) + '</h2><p>' + (d.s.style === 'tour' ? 'won the tournament' : 'won the league') + '</p></div></div>';
  else if (d.comp && d.comp.left && d.comp.left.length)
    top = '<div class="notice"><p><b>' + esc(nm(d, d.comp.left[0])) + '</b> has no partner, so they are not in this draw. Swap them in, or use singles.</p></div>';
  const hint = !d.swap && d.hist.length < 3 && d.courts.some((c) => isLive(c.m));
  return (
    '<h1 class="sr">Courts</h1>' +
    top +
    (short
      ? empty(
          'Add your players to begin',
          'Type in who turned up. SmashTrack picks who plays, keeps turns fair and remembers every result.',
          btn('Add players', 'goPlayers', { cls: 'pri big', icon: 'plus' })
        )
      : '<div class="play">' +
        clock(d) +
        '<div class="main-col">' +
        toolbar(d) +
        (hint ? '<p class="hint">When a match ends, tap the side that won.</p>' : '') +
        courts(d) +
        competitionView(d) +
        '</div>' +
        '<div class="action' +
        (a.none ? ' note' : '') +
        '">' +
        (a.none ? '<p class="quiet">' + a.none + '</p>' : btn(a.text, a.c, { cls: 'pri big', icon: a.icon })) +
        '</div>' +
        waiting(d) +
        '</div>')
  );
}
