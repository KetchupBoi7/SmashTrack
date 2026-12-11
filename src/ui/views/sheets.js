/* Everything that slides up over a page: entering scores, player details,
   settings and so on. One can be open at a time; U.sheet says which. */
import { D, P, U, store } from '../../app.js';
import { esc, plural } from '../../core/util.js';
import { Pl, courtName, isComp, isDone, isLive, nm, seated, per } from '../../core/model.js';
import { SPORTS, capFor, checkMatch, flip, rulesOf, scoreText, winningScore } from '../../core/sports.js';
import { queue } from '../../core/allocate.js';
import { btn, field, iconBtn, seg, select, toggle } from '../parts.js';
import { icon } from '../icons.js';
import { canWake } from '../wake.js';

const head = (title, sub = '') =>
  '<header class="sheet-head"><div><h2 id="sheet-title" tabindex="-1" autofocus>' +
  title +
  '</h2>' +
  (sub ? '<p>' + sub + '</p>' : '') +
  '</div>' +
  iconBtn('x', 'Close', 'closeSheet') +
  '</header>';
const body = (html) => '<div class="sheet-body">' + html + '</div>';
const foot = (html) => '<footer class="sheet-foot">' + html + '</footer>';
const item = (name, text, c, o = {}) => btn(text, c, { ...o, icon: name, cls: 'item' + (o.cls ? ' ' + o.cls : '') });

/* ---------- scores ---------- */
/** The rules a result is checked against: today's, unless it was another sport. */
export function scoreRules(sh) {
  const h = sh.hid && D.hist.find((x) => x.id === sh.hid);
  if (!h || !h.sport || h.sport === D.s.sport) return rulesOf(D.s);
  const target = SPORTS[h.sport].target;
  return { sport: h.sport, target, cap: capFor(h.sport, target), best: Math.max(1, (h.sc || []).length) };
}
/** What has been entered so far: {ok, side, sc, why}. No score yet is fine. */
export function scoreEntered(sh) {
  const r = scoreRules(sh);
  if (!sh.typed) {
    if (!sh.side) return { ok: false, why: 'Tap the side that won.' };
    if (sh.lo == null) return { ok: true, side: sh.side, sc: null };
    const w = winningScore(sh.lo, r);
    return { ok: true, side: sh.side, sc: [sh.side === 'a' ? [w, sh.lo] : [sh.lo, w]] };
  }
  const rows = sh.games.filter(([a, b]) => a !== '' || b !== '');
  if (!rows.length) return sh.side ? { ok: true, side: sh.side, sc: null } : { ok: false, why: 'Tap the side that won, or type the score.' };
  const sc = rows.map(([a, b]) => [a === '' ? NaN : +a, b === '' ? NaN : +b]);
  const c = checkMatch(sc, r, sh.to);
  return c.ok ? { ok: true, side: c.winner, sc } : { ok: false, why: c.why };
}
function scoreSides(sh) {
  if (sh.hid) {
    const h = D.hist.find((x) => x.id === sh.hid);
    return h ? [h.w, h.l] : null;
  }
  const c = D.courts.find((x) => x.id === sh.cid);
  return c && isLive(c.m) ? [c.m.t1.map((id) => nm(D, id)), c.m.t2.map((id) => nm(D, id))] : null;
}
function scoreSheet(sh) {
  const sides = scoreSides(sh);
  if (!sides) return '';
  const r = scoreRules(sh);
  const now = scoreEntered(sh);
  const won = now.ok ? now.side : sh.side;
  const name = (i) => esc(sides[i].join(' & '));
  const court = sh.cid && D.courts.find((x) => x.id === sh.cid);
  const h = sh.hid && D.hist.find((x) => x.id === sh.hid);
  const pickSide = (k, i) =>
    '<button type="button" aria-pressed="' + (won === k) + '" class="who" data-c="scoreSide" data-a="' + k + '">' + icon('trophy') + '<span>' + name(i) + '</span></button>';
  let points;
  const quick = r.best === 1 && r.target <= 21 && !sh.typed;
  if (quick) {
    const loser = won ? name(won === 'a' ? 1 : 0) : '';
    points = won
      ? '<fieldset class="chips"><legend>How many points did ' +
        loser +
        ' get?</legend>' +
        Array.from({ length: r.target }, (_, n) => '<button type="button" data-c="scoreLo" data-a="' + n + '" aria-pressed="' + (sh.lo === n) + '">' + n + '</button>').join('') +
        '</fieldset>' +
        '<div class="buttons">' +
        btn('Another score', 'scoreType') +
        btn('Time ran out', 'scoreType', { a: 'time' }) +
        '</div>'
      : '<p class="quiet">Tap the side that won.</p>';
  } else {
    const box = (i, k) =>
      '<input class="input num" inputmode="numeric" maxlength="2" aria-label="' +
      name(k) +
      (r.best > 1 ? ', game ' + (i + 1) : ', points') +
      '" value="' +
      esc(sh.games[i][k]) +
      '" data-i="game" data-a="' +
      i +
      '" data-v="' +
      k +
      '" data-enter="saveScore" autocomplete="off">';
    points =
      '<div class="games"><div class="games-head"><span>' +
      name(0) +
      '</span><span>' +
      name(1) +
      '</span></div>' +
      sh.games.map((g, i) => '<div class="game"><span>' + (r.best > 1 ? 'Game ' + (i + 1) : 'Score') + '</span>' + box(i, 0) + box(i, 1) + '</div>').join('') +
      '</div>' +
      field('Time ran out', 'The clock ended it, so the leader wins', toggle('Time ran out', 'scoreTime', sh.to)) +
      (!now.ok && sh.games.some((g) => g[0] !== '' && g[1] !== '') ? '<p class="problem" role="status">' + icon('alert') + esc(now.why) + '</p>' : '');
  }
  const save = !now.ok ? 'Save' : now.sc ? 'Save ' + scoreText(now.side === 'a' ? now.sc : flip(now.sc)) : 'Save without a score';
  return (
    head(h ? 'Fix this result' : 'Who won on ' + courtName(D, court).toLowerCase() + '?', h && h.comp ? 'Changing the winner changes the draw too.' : '') +
    body('<div class="whos" role="group" aria-label="Who won">' + pickSide('a', 0) + pickSide('b', 1) + '</div>' + points) +
    foot(btn(save, 'saveScore', { cls: 'pri big', off: !now.ok }) + (h ? btn('Delete this result', 'deleteResult', { a: h.id, cls: 'bad', icon: 'trash' }) : ''))
  );
}

/* ---------- courts ---------- */
function moreSheet() {
  const d = D;
  const live = d.courts.some((c) => isLive(c.m));
  const any = d.courts.some((c) => c.m);
  const comp = isComp(d);
  return (
    head('Courts') +
    body(
      '<div class="items">' +
        item('tv', 'TV mode', 'tv') +
        item('score', 'Scoreboard', 'go', { a: 'score' }) +
        item('swap', 'Swap players', 'swapMode', { off: !any || !live }) +
        (comp ? '' : item('play', 'Start a new round now', 'newRound', { off: !live })) +
        item('x', comp ? 'Scrap this ' + (d.s.style === 'tour' ? 'tournament' : 'league') : 'Clear every court', 'clearCourts', { off: !any && !d.comp, cls: 'bad' }) +
        '</div>'
    )
  );
}
function courtSheet(sh) {
  const d = D;
  const c = d.courts.find((x) => x.id === sh.id);
  if (!c) return '';
  const m = c.m;
  const live = isLive(m);
  const name = courtName(d, c);
  return (
    head(name, m ? esc(m.t1.map((id) => nm(d, id)).join(' & ')) + (live ? ' v ' + esc(m.t2.map((id) => nm(d, id)).join(' & ')) : '') : '') +
    body(
      '<div class="items">' +
        (live
          ? item('check', 'Enter the result', 'score', { a: c.id }) + item('score', 'Score it live', 'liveScore', { a: c.id }) + item('swap', 'Swap players', 'swapMode')
          : '') +
        (live && m.clk ? item('reset', 'Reset this clock', 'courtClock', { a: c.id, v: 'reset' }) : '') +
        (!m || isDone(m)
          ? item('play', 'Fill this ' + SPORTS[d.s.sport].place.toLowerCase(), 'fillOne', { a: c.id }) +
            (isComp(d) ? '' : item('users', 'Choose who plays', 'pickMode', { a: c.id }))
          : '') +
        (m && !isDone(m) ? item('x', 'Take this match off', 'takeOff', { a: c.id, cls: 'bad' }) : '') +
        '</div>'
    )
  );
}
function pickSheet(sh) {
  const d = D;
  const c = d.courts.find((x) => x.id === sh.cid);
  if (!c) return '';
  const n = per(d);
  const busy = seated(d);
  const order = queue(d).map((p) => p.id);
  const free = d.players.filter((p) => p.status === 'in' && !busy.has(p.id)).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const team = (from, to) =>
    sh.ids
      .slice(from, to)
      .map((id) => esc(nm(d, id)))
      .join(' & ') || 'Nobody yet';
  return (
    head('Choose who plays', courtName(d, c)) +
    body(
      '<p class="versus"><b>' +
        team(0, n / 2) +
        '</b> v <b>' +
        team(n / 2, n) +
        '</b></p>' +
        '<div class="pickers">' +
        free
          .map((p) => {
            const i = sh.ids.indexOf(p.id);
            return (
              '<button type="button" class="picker" data-c="pickOne" data-a="' +
              p.id +
              '" aria-pressed="' +
              (i >= 0) +
              '"' +
              (i < 0 && sh.ids.length >= n ? ' disabled' : '') +
              '>' +
              esc(p.name) +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        (free.length < n ? '<p class="quiet">Only ' + plural(free.length, ' player is', ' players are') + ' free right now.</p>' : '')
    ) +
    foot(btn('Start the match', 'pickDone', { cls: 'pri big', off: sh.ids.length !== n }))
  );
}

/* ---------- people ---------- */
function playerSheet(sh) {
  const d = D;
  const p = Pl(d, sh.id);
  if (!p) return '';
  const mates = d.players.filter((x) => x.id !== p.id && (!d.pairs[x.id] || d.pairs[x.id] === p.id)).sort((a, b) => a.name.localeCompare(b.name));
  const stats = p.games
    ? plural(p.games, ' game', ' games') + ', ' + p.wins + ' won, ' + p.losses + ' lost' + (p.pf || p.pa ? ', ' + p.pf + ' points scored and ' + p.pa + ' against' : '')
    : 'Not played yet';
  return (
    head(esc(p.name), stats) +
    body(
      field(
        'Here today',
        '',
        seg(
          'Here today',
          'status',
          p.status,
          [
            ['in', 'Here'],
            ['away', 'Away']
          ],
          { a: p.id }
        )
      ) +
        '<label class="label" for="rename">Name</label><div class="add-row"><input class="input" id="rename" value="' +
        esc(sh.name != null ? sh.name : p.name) +
        '" maxlength="40" data-i="rename" data-enter="rename" autocomplete="off">' +
        btn('Rename', 'rename') +
        '</div>' +
        field(
          'Skill',
          'Used when “Even skill” is on',
          seg(
            'Skill',
            'skill',
            p.skill,
            [
              [0, '–'],
              [1, '1'],
              [2, '2'],
              [3, '3'],
              [4, '4'],
              [5, '5']
            ],
            { a: p.id }
          )
        ) +
        (d.s.fmt === 'doubles'
          ? field('Doubles partner', 'Always play on the same side', select('Doubles partner', 'mate', d.pairs[p.id] || '', [['', 'Nobody'], ...mates.map((x) => [x.id, x.name])]))
          : '')
    ) +
    foot(btn('Remove ' + esc(p.name), 'removeOne', { a: p.id, cls: 'bad', icon: 'trash' }))
  );
}

/* ---------- settings ---------- */
function settingsSheet() {
  const o = D.s.o;
  return (
    head('Settings', 'For this device') +
    body(
      field(
        'Theme',
        '',
        seg('Theme', 'theme', P.theme, [
          ['dark', 'Dark'],
          ['light', 'Light'],
          ['auto', 'Device']
        ])
      ) +
        field('Sound', 'A buzzer when time is up', toggle('Sound', 'flip', o.sound, { a: 'o.sound' })) +
        field('Vibrate', 'On phones that can', toggle('Vibrate', 'flip', o.vibrate, { a: 'o.vibrate' })) +
        (canWake() ? field('Keep the screen on', 'While SmashTrack is open', toggle('Keep the screen on', 'awake', P.awake)) : '') +
        '<div class="items">' +
        item('sound', 'Test the buzzer', 'testBuzz') +
        item('tv', 'TV mode', 'tv') +
        (U.install ? item('phone', 'Install SmashTrack', 'install') : '') +
        item('history', 'Automatic backups', 'sheet', { a: 'backups' }) +
        item('keyboard', 'Shortcuts and help', 'go', { a: 'about' }) +
        '</div>'
    )
  );
}
function backupsSheet() {
  const when = (ts) => new Date(ts).toLocaleString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const list = store.backups();
  const old = store.oldCopy();
  return (
    head('Automatic backups', 'The last three, kept on this device') +
    body(
      '<p class="quiet">SmashTrack copies your session before anything that clears it.</p><div class="items">' +
        list
          .map((b) =>
            item(
              'history',
              '<b>' + esc(b.why) + '</b><small>' + when(b.at) + ', ' + plural(b.players, ' player', ' players') + ', ' + plural(b.matches, ' match', ' matches') + '</small>',
              'restore',
              { a: b.id }
            )
          )
          .join('') +
        (old ? item('history', '<b>Before SmashTrack 1.0</b><small>Your session as the old version left it</small>', 'restore', { a: 'old' }) : '') +
        '</div>' +
        (list.length || old ? '' : '<p class="quiet">No backups yet.</p>')
    ) +
    (list.length || old ? foot(btn('Delete these backups', 'dropBackups', { cls: 'bad', icon: 'trash' })) : '')
  );
}

const SHEETS = { score: scoreSheet, more: moreSheet, court: courtSheet, pick: pickSheet, player: playerSheet, settings: settingsSheet, backups: backupsSheet };
export function sheetView() {
  return U.sheet ? SHEETS[U.sheet.type](U.sheet) : '';
}
export function askView() {
  const a = U.ask;
  if (!a) return '';
  return (
    '<div class="ask"><h2 id="ask-title">' +
    esc(a.title) +
    '</h2><p>' +
    esc(a.body) +
    '</p><div class="buttons">' +
    btn('Cancel', 'askNo') +
    btn(esc(a.ok), 'askYes', { cls: a.danger ? 'danger' : 'pri' }) +
    '</div></div>'
  );
}
