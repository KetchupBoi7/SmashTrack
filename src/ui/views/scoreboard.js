/* The big scoreboard. On its own it just keeps score; opened from a court it
   shows that match and can save the result. */
import { D, U } from '../../app.js';
import { esc } from '../../core/util.js';
import { courtName, isLive, tname } from '../../core/model.js';
import { gamePoint, gameWinner, rulesOf, rulesText } from '../../core/sports.js';
import { btn, iconBtn } from '../parts.js';

export const linkedCourt = (d) => d.courts.find((c) => c.id === d.sb.cid && isLive(c.m)) || null;
/** The names on each side, whichever way round they are. */
export function boardNames(d) {
  const c = linkedCourt(d);
  if (!c) return [d.sb.na, d.sb.nb];
  const pair = [tname(d, c.m.t1), tname(d, c.m.t2)];
  return d.sb.flip ? pair.reverse() : pair;
}
/** Where the game and match have got to. */
export function boardState(d) {
  const { a, b, g } = d.sb;
  const r = rulesOf(d.s);
  const won = { a: g.filter(([x, y]) => x > y).length, b: g.filter(([x, y]) => y > x).length };
  const game = gameWinner(a, b, r);
  if (game) won[game]++;
  const need = Math.ceil(r.best / 2);
  const match = won.a >= need ? 'a' : won.b >= need ? 'b' : null;
  return { r, won, game, match, point: gamePoint(a, b, r) };
}
export function scoreboardView() {
  const d = D;
  const sb = d.sb;
  const c = linkedCourt(d);
  const [na, nb] = boardNames(d);
  const s = boardState(d);
  const many = s.r.best > 1;
  const name = (k, n) =>
    c
      ? '<div class="sb-name">' + esc(n) + '</div>'
      : '<input class="sb-name" aria-label="Name of side ' + k.toUpperCase() + '" value="' + esc(n) + '" maxlength="40" data-i="sbName" data-a="' + k + '" autocomplete="off">';
  const side = (k, n, val) =>
    '<div class="sb-side ' +
    k +
    (s.game === k ? ' won' : '') +
    '"><button type="button" class="sb-tap" data-c="point" data-a="' +
    k +
    '" aria-label="Point to ' +
    esc(n) +
    '. Score ' +
    val +
    '"></button>' +
    name(k, n) +
    '<div class="sb-num" style="--n:' +
    Math.max(2, String(val).length) +
    '" aria-hidden="true"><span data-key="' +
    val +
    '">' +
    val +
    '</span></div>' +
    '<div class="sb-foot">' +
    (many ? '<span class="sb-games">' + s.won[k] + ' <small>' + (s.won[k] === 1 ? 'game' : 'games') + '</small></span>' : '') +
    (s.match === k
      ? '<span class="sb-flag">Wins the match</span>'
      : s.game === k
        ? '<span class="sb-flag">Wins the game</span>'
        : s.point === k
          ? '<span class="sb-flag soft">Game point</span>'
          : '') +
    iconBtn('minus', 'Take a point off ' + n, 'unpoint', { a: k }) +
    '</div></div>';
  let main;
  if (s.match && c) main = btn('Save result', 'saveBoard', { cls: 'pri', icon: 'check' });
  else if (s.game) main = btn(s.match ? 'New match' : 'Next game', s.match ? 'newBoard' : 'nextGame', { cls: 'pri', icon: 'play' });
  else if (c) main = btn('Finish early', 'saveBoard');
  else main = '';
  return (
    '<div class="sb' +
    (U.fullscreen ? ' full' : '') +
    '"><h1 class="sr">Scoreboard</h1>' +
    '<div class="sb-top"><p>' +
    (c ? '<b>' + courtName(d, c) + '</b> ' : '') +
    rulesText(s.r) +
    (sb.g.length ? '. Games so far: ' + sb.g.map(([x, y]) => x + '–' + y).join(', ') : '') +
    '</p></div>' +
    '<div class="sb-board">' +
    side('a', na, sb.a) +
    side('b', nb, sb.b) +
    '</div>' +
    '<div class="sb-bar">' +
    main +
    iconBtn('undo', 'Take back the last point', 'unpoint', { a: '' }) +
    iconBtn('swap', 'Swap sides', 'swapSides') +
    iconBtn('reset', 'Start again from 0–0', 'resetBoard') +
    iconBtn(U.fullscreen ? 'min' : 'max', U.fullscreen ? 'Leave full screen' : 'Full screen', 'fullscreen') +
    (c ? btn('Courts', 'go', { a: 'dash', icon: 'back' }) : '') +
    '</div></div>'
  );
}
