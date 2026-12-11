/* Standings and match history. */
import { D, U } from '../../app.js';
import { esc, plural } from '../../core/util.js';
import { leaderboard, SORTS } from '../../core/standings.js';
import { scoreText, SPORTS } from '../../core/sports.js';
import { ST } from '../../core/constants.js';
import { btn, empty, iconBtn, searchBox, select } from '../parts.js';
import { icon } from '../icons.js';
import { competitionView, signed } from './competition.js';

/* ---------- standings ---------- */
const COLS = [
  ['games', 'Played', (r) => r.p],
  ['wins', 'Won', (r) => r.w],
  ['losses', 'Lost', (r) => r.l],
  ['pct', 'Win %', (r) => (r.p ? Math.round(r.pct * 100) : '–')],
  ['diff', 'Points +/−', (r) => signed(r.diff)],
  ['streak', 'Streak', (r) => (r.streak > 0 ? 'W' + r.streak : r.streak < 0 ? 'L' + -r.streak : '–')]
];
export function standingsView() {
  const d = D;
  const f = U.find.trim().toLowerCase();
  const all = leaderboard(d, U.sortBoard);
  const rows = f ? all.filter((r) => r.name.toLowerCase().includes(f)) : all;
  const played = all.some((r) => r.p);
  const scored = all.some((r) => r.pf || r.pa);
  const cols = COLS.filter(([k]) => k !== 'diff' || scored);
  const head = (k, label, cls = '') =>
    '<th scope="col"' +
    cls +
    (U.sortBoard === k ? ' aria-sort="' + (k === 'az' ? 'ascending' : 'descending') + '"' : '') +
    '><button type="button" data-c="sortBoard" data-a="' +
    k +
    '">' +
    label +
    '</button></th>';
  return (
    '<h1>Standings</h1>' +
    competitionView(d) +
    '<section class="panel"><div class="panel-head"><h2>Leaderboard</h2><div class="tools">' +
    iconBtn('share', 'Share the standings', 'share', { off: !played }) +
    iconBtn('down', 'Download the standings as a spreadsheet', 'csv', { a: 'standings', off: !played }) +
    iconBtn('print', 'Print the standings', 'print', { off: !played }) +
    '</div></div>' +
    (played
      ? '<div class="list-tools">' +
        (all.length > 8 ? searchBox('Find a player', 'find', U.find) : '') +
        select('Sort the leaderboard', 'sortBoard', SORTS.some(([k]) => k === U.sortBoard) ? U.sortBoard : 'wins', SORTS) +
        '</div>' +
        '<div class="scroll"><table class="board"><thead><tr><th scope="col">#</th>' +
        head('az', 'Player', ' class="l"') +
        cols.map(([k, l]) => head(k, l, ' class="c-' + k + '"')).join('') +
        '</tr></thead><tbody>' +
        rows
          .map(
            (r) =>
              '<tr data-key="r' +
              r.id +
              '"' +
              (r.rank === 1 && U.sortBoard !== 'az' ? ' class="first"' : '') +
              '><td>' +
              (r.rank || '–') +
              '</td><th scope="row" class="l">' +
              esc(r.name) +
              '</th>' +
              cols.map(([k, , get]) => '<td class="c-' + k + '">' + get(r) + '</td>').join('') +
              '</tr>'
          )
          .join('') +
        '</tbody></table></div>' +
        (rows.length ? '' : empty('Nobody by that name', 'Check the spelling.')) +
        '<p class="quiet">Level on wins? Win rate decides it, then points difference, then points scored.</p>' +
        '<div class="buttons end">' +
        btn('Reset stats', 'resetStats', { cls: 'bad', icon: 'reset' }) +
        '</div>'
      : empty('No results yet', 'Every match you record shows up here.', btn('Go to the courts', 'go', { a: 'dash', cls: 'pri' }))) +
    '</section>'
  );
}

/* ---------- history ---------- */
const day = (ts) => new Date(ts).toLocaleDateString('en-NZ', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const clock = (ts) => new Date(ts).toLocaleTimeString('en-NZ', { hour: 'numeric', minute: '2-digit' });
function matches(d) {
  const f = U.findHist.trim().toLowerCase();
  const list = f ? d.hist.filter((h) => [...h.w, ...h.l, h.lbl, ST[h.style].n].some((x) => x.toLowerCase().includes(f))) : d.hist;
  return U.sortHist === 'old' ? [...list].reverse() : list;
}
function row(h) {
  const names = (a) => esc(a.join(' & '));
  const extra = [h.lbl, h.ts ? clock(h.ts) : '', h.sport && h.sport !== D.s.sport ? SPORTS[h.sport].n : ''].filter(Boolean).join(', ');
  return (
    '<li data-key="h' +
    h.id +
    '"><button type="button" class="match" data-c="editResult" data-a="' +
    h.id +
    '">' +
    (h.nr
      ? '<span class="match-who"><b>' + names(h.w) + '</b> v <b>' + names(h.l) + '</b></span><span class="match-score none">Add result</span>'
      : '<span class="match-who"><b>' + names(h.w) + '</b> beat ' + names(h.l) + '</span><span class="match-score">' + (h.sc ? scoreText(h.sc) : '') + '</span>') +
    '<small>' +
    esc(extra) +
    '</small>' +
    icon('pencil') +
    '</button></li>'
  );
}
export function historyView() {
  const d = D;
  const list = matches(d);
  const shown = list.slice(0, U.histShown);
  let out = '';
  let last = null;
  for (const h of shown) {
    const when = h.ts ? day(h.ts) : 'Earlier';
    if (when !== last) out += (last ? '</ul>' : '') + '<h2 class="day">' + when + '</h2><ul class="matches">';
    last = when;
    out += row(h);
  }
  if (last) out += '</ul>';
  return (
    '<h1>History</h1><section class="panel">' +
    (d.hist.length
      ? '<div class="list-tools">' +
        searchBox('Find a match', 'findHist', U.findHist) +
        select('Order', 'sortHist', U.sortHist, [
          ['new', 'Newest first'],
          ['old', 'Oldest first']
        ]) +
        iconBtn('down', 'Download every result as a spreadsheet', 'csv', { a: 'results' }) +
        '</div>' +
        (shown.length ? '<p class="quiet">Tap a match to fix its score or winner.</p>' + out : empty('No matches found', 'Try a player’s name.')) +
        (list.length > shown.length ? btn('Show more (' + plural(list.length - shown.length, ' match', ' matches') + ')', 'moreHist', { cls: 'wide' }) : '') +
        '<div class="buttons end">' +
        btn('Clear history', 'clearHist', { cls: 'bad', icon: 'trash' }) +
        '</div>'
      : empty('No matches yet', 'Results land here as you record them, newest first.', btn('Go to the courts', 'go', { a: 'dash', cls: 'pri' }))) +
    '</section>'
  );
}
