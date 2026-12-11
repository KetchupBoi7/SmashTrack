/* TV mode: a screen for the wall. It only shows things, and it follows whatever
   the main screen does, whether that is in this window or another. */
import { D } from '../../app.js';
import { esc } from '../../core/util.js';
import { courtName, isDone, isHalf, isLive, nm, playersIn } from '../../core/model.js';
import { queue } from '../../core/allocate.js';
import { leagueTable, poolsOf } from '../../core/competition.js';
import { scoreText } from '../../core/sports.js';
import { iconBtn } from '../parts.js';
import { icon, logo } from '../icons.js';
import { linkedCourt } from './scoreboard.js';

function court(d, c) {
  const m = c.m;
  const done = isDone(m);
  const board = linkedCourt(d) === c ? d.sb : null;
  const points = (side) => {
    if (board) return (side === 'a') !== !!board.flip ? board.a : board.b;
    if (done && m.sc && m.sc.length === 1) return m.sc[0][side === 'a' ? 0 : 1];
    return null;
  };
  const half = (side) => {
    const ids = (side === 'a' ? m.t1 : m.t2) || [];
    const p = points(side);
    return (
      '<div class="half ' +
      side +
      (done ? (m.win === side ? ' won' : ' lost') : '') +
      (ids.length === 1 ? ' solo' : '') +
      '" data-key="' +
      side +
      m.st +
      '"><span class="people">' +
      (ids.map((id) => '<span class="nm">' + esc(nm(d, id)) + '</span>').join('') || '<span class="waiting">Waiting for challengers</span>') +
      '</span>' +
      (p != null ? '<span class="pts">' + p + '</span>' : '') +
      (done && m.win === side ? '<span class="won-tag">' + icon('trophy') + 'Won</span>' : '') +
      '</div>'
    );
  };
  const note = !m ? 'Free' : done ? (m.sc && m.sc.length > 1 ? scoreText(m.sc) : 'Finished') : isHalf(m) ? 'Winners stay on' : m.lbl || '';
  return (
    '<article class="court ' +
    (!m ? 'free' : done ? 'done' : isLive(m) ? 'live' : 'holding') +
    '" data-key="' +
    esc(c.id) +
    '"><header class="court-head"><h2>' +
    courtName(d, c) +
    '</h2><span>' +
    esc(note) +
    '</span>' +
    (isLive(m) && m.clk ? '<b class="tv-clock" data-tick="' + c.id + '" data-time="' + c.id + '"></b>' : '') +
    '</header><div class="mat">' +
    (m ? half('a') + half('b') : '') +
    '</div></article>'
  );
}
export function tvView() {
  const d = D;
  const q = queue(d).slice(0, 12);
  const league = d.comp && d.comp.style === 'league';
  const champ = d.comp && d.comp.champ;
  const n = d.courts.length;
  const side = league
    ? poolsOf(d.comp)
        .map(
          (p) =>
            '<section><h2>' +
            (p ? 'Pool ' + p : 'League table') +
            '</h2><ol class="tv-list">' +
            leagueTable(d, p)
              .slice(0, 8)
              .map((r) => '<li><i>' + r.rank + '</i><b>' + esc(r.name) + '</b><span>' + r.w + '–' + r.l + '</span></li>')
              .join('') +
            '</ol></section>'
        )
        .join('')
    : !d.comp && q.length
      ? '<section><h2>Up next</h2><ol class="tv-list">' + q.map((p, i) => '<li><i>' + (i + 1) + '</i><b>' + esc(p.name) + '</b></li>').join('') + '</ol></section>'
      : '';
  return (
    '<div class="tv"><header class="tv-top"><h1>' +
    logo +
    'SmashTrack</h1>' +
    (champ ? '<p class="tv-champ">' + icon('trophy') + esc(champ) + '</p>' : '<p>' + (d.round ? 'Round ' + (d.comp ? d.comp.round : d.round) : '') + '</p>') +
    (d.s.clock === 'all' ? '<div class="tv-time" data-tick="all"><b role="timer" aria-label="Time left" data-time="all"></b></div>' : '') +
    '<div class="tv-tools">' +
    iconBtn('max', 'Full screen', 'tvFull') +
    iconBtn('x', 'Leave TV mode', 'tvExit') +
    '</div></header>' +
    (playersIn(d).length
      ? '<div class="tv-body' +
        (side ? '' : ' wide') +
        '"><div class="tv-courts" style="--cols:' +
        (n === 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4) +
        '">' +
        d.courts.map((c) => court(d, c)).join('') +
        '</div>' +
        (side ? '<aside>' + side + '</aside>' : '') +
        '</div>'
      : '<p class="tv-empty">Waiting for players</p>') +
    '</div>'
  );
}
