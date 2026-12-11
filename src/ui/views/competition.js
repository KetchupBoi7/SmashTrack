/* Tournament brackets, league tables and what is still to play. */
import { esc } from '../../core/util.js';
import { courtName, isLive } from '../../core/model.js';
import { bracketRounds, eName, leagueTable, poolsOf, roundLabel } from '../../core/competition.js';
import { scoreText } from '../../core/sports.js';

const BRACKETS = ['main', 'po', 'bronze', 'cons'];

function where(d, m) {
  const c = d.courts.find((x) => isLive(x.m) && x.m.mid === m.id);
  return c ? 'On ' + courtName(d, c).toLowerCase() : '';
}
function box(d, b) {
  const c = d.comp;
  const m = b.m;
  if (!m) return '<div class="tie empty-tie"><span>' + (b.bye ? esc(eName(c, b.bye)) : 'To be decided') + '</span>' + (b.bye ? '<small>Straight through</small>' : '') + '</div>';
  const side = (id) => '<span class="' + (m.w ? (m.w === id ? 'through' : 'out') : '') + '">' + esc(eName(c, id)) + (m.w === id ? '<em class="sr"> won</em>' : '') + '</span>';
  const note = m.wo ? 'Walkover' : m.sc ? scoreText(m.w === m.ea ? m.sc : m.sc.map(([x, y]) => [y, x])) : where(d, m);
  return '<div class="tie' + (m.w ? '' : ' open') + '">' + side(m.ea) + side(m.eb) + (note ? '<small>' + note + '</small>' : '') + '</div>';
}
export function bracket(d) {
  const c = d.comp;
  const cols = [];
  for (const br of BRACKETS) {
    if (br === 'main' && c.style !== 'tour') continue;
    for (const r of bracketRounds(c, br)) cols.push('<div class="col"><h3>' + esc(r.label) + '</h3><div class="ties">' + r.ties.map((b) => box(d, b)).join('') + '</div></div>');
  }
  return cols.length
    ? '<section class="panel"><h2>' +
        (c.style === 'tour' ? 'The draw' : 'Finals') +
        '</h2><div class="bracket" tabindex="0" role="group" aria-label="The draw">' +
        cols.join('') +
        '</div></section>'
    : '';
}
export function table(d) {
  const c = d.comp;
  const scored = c.ms.some((m) => m.sc);
  return poolsOf(c)
    .map(
      (p) =>
        '<section class="panel"><h2>League table' +
        (p ? ', pool ' + p : '') +
        '</h2><div class="scroll"><table><thead><tr><th scope="col">#</th><th scope="col" class="l">Name</th><th scope="col">Played</th><th scope="col">Won</th><th scope="col">Lost</th>' +
        (scored ? '<th scope="col">Points +/−</th>' : '') +
        '</tr></thead><tbody>' +
        leagueTable(d, p)
          .map(
            (r) =>
              '<tr><td>' +
              r.rank +
              (r.tied && r.p ? '=' : '') +
              '</td><th scope="row" class="l">' +
              esc(r.name) +
              '</th><td>' +
              r.p +
              '</td><td>' +
              r.w +
              '</td><td>' +
              r.l +
              '</td>' +
              (scored ? '<td>' + signed(r.pf - r.pa) + '</td>' : '') +
              '</tr>'
          )
          .join('') +
        '</tbody></table></div></section>'
    )
    .join('');
}
export const signed = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0');
function fixtures(d) {
  const c = d.comp;
  const open = c.ms.filter((m) => m.br === 'main' && !m.w).sort((a, b) => a.rd - b.rd || a.slot - b.slot);
  if (!open.length) return '';
  return (
    '<section class="panel"><h2>Still to play</h2><ul class="fixtures">' +
    open.map((m) => '<li><span>' + esc(eName(c, m.ea)) + ' <i>v</i> ' + esc(eName(c, m.eb)) + '</span><small>' + (where(d, m) || roundLabel(c, m)) + '</small></li>').join('') +
    '</ul></section>'
  );
}
export function competitionView(d) {
  if (!d.comp) return '';
  if (d.comp.style === 'tour') return bracket(d);
  return '<div class="two-up">' + table(d) + fixtures(d) + '</div>' + (d.comp.fin ? bracket(d) : '');
}
