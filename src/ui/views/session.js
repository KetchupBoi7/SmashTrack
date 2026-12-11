/* Setting a session up: who is here, how the games work, and filing it away. */
import { D, U } from '../../app.js';
import { esc, plural } from '../../core/util.js';
import { isComp, liveMatches, nm, playersIn } from '../../core/model.js';
import { SPORTS, rulesOf, rulesText } from '../../core/sports.js';
import { ST } from '../../core/constants.js';
import { btn, empty, field, searchBox, seg, select, stepper, toggle } from '../parts.js';
import { icon } from '../icons.js';

/* ---------- players ---------- */
export function playerList(d) {
  const f = U.find.trim().toLowerCase();
  const list = f ? d.players.filter((p) => p.name.toLowerCase().includes(f)) : [...d.players];
  const name = (a, b) => a.name.localeCompare(b.name);
  const by = {
    in: (a, b) => (a.status === 'away') - (b.status === 'away') || name(a, b),
    az: name,
    games: (a, b) => b.games - a.games || name(a, b),
    wins: (a, b) => b.wins - a.wins || name(a, b)
  };
  return list.sort(by[U.sortPlayers] || by.in);
}
function playerRow(d, p) {
  const ticked = U.select && U.select.includes(p.id);
  const bits = [];
  if (d.pairs[p.id]) bits.push('with ' + nm(d, d.pairs[p.id]));
  if (p.skill) bits.push('skill ' + p.skill);
  if (p.games) bits.push(plural(p.games, ' game', ' games'));
  const note = esc(bits.join(', '));
  const inNow = p.status === 'in';
  if (U.select)
    return (
      '<li data-key="p' +
      p.id +
      '" class="player"><button type="button" class="player-main" role="checkbox" aria-checked="' +
      !!ticked +
      '" data-c="tick" data-a="' +
      p.id +
      '">' +
      '<i class="tickbox">' +
      icon('check') +
      '</i><b>' +
      esc(p.name) +
      '</b><span>' +
      (inNow ? note : 'away') +
      '</span></button></li>'
    );
  return (
    '<li data-key="p' +
    p.id +
    '" class="player' +
    (inNow ? '' : ' away') +
    '" draggable="true" data-drag="' +
    p.id +
    '">' +
    '<button type="button" class="player-main" data-c="sheet" data-a="player" data-v="' +
    p.id +
    '" aria-label="' +
    esc(p.name) +
    (note ? ', ' + note : '') +
    ', details"><b>' +
    esc(p.name) +
    '</b> <span>' +
    note +
    '</span></button>' +
    '<button type="button" class="here" data-c="here" data-a="' +
    p.id +
    '" aria-pressed="' +
    inNow +
    '" aria-label="' +
    esc(p.name) +
    ' is here">' +
    (inNow ? icon('check') + 'Here' : 'Away') +
    '</button></li>'
  );
}
function players(d) {
  const all = d.players.length;
  const here = playersIn(d).length;
  const list = playerList(d);
  const s = U.select;
  const some = s && s.length;
  return (
    '<section class="panel" data-tab="players"><div class="panel-head"><h2>Players</h2><p>' +
    (all ? here + ' of ' + all + ' here' : '') +
    '</p></div>' +
    '<div class="add-row"><input class="input" aria-label="Add players" placeholder="Add a name, or paste a list" value="' +
    esc(U.nameIn) +
    '" data-i="nameIn" data-enter="addPlayers" autocomplete="off" autocapitalize="words" enterkeyhint="done">' +
    btn('Add', 'addPlayers', { cls: 'pri', icon: 'plus' }) +
    '</div>' +
    (all
      ? '<div class="list-tools">' +
        (all > 8 ? searchBox('Find a player', 'find', U.find) : '') +
        select('Sort players', 'sortPlayers', U.sortPlayers, [
          ['in', 'Here first'],
          ['az', 'Name'],
          ['games', 'Most games'],
          ['wins', 'Most wins']
        ]) +
        btn(s ? 'Done' : 'Select', 'selectMode', { pressed: !!s }) +
        '</div>'
      : '') +
    (s
      ? '<div class="select-bar" role="group" aria-label="Selected players"><b>' +
        s.length +
        ' selected</b>' +
        btn(s.length === list.length ? 'Select none' : 'Select all', 'tickAll') +
        btn('Here', 'bulk', { a: 'in', off: !some }) +
        btn('Away', 'bulk', { a: 'away', off: !some }) +
        btn('Pair up', 'bulk', { a: 'pair', off: !some || s.length % 2 === 1 }) +
        btn('Remove', 'bulk', { a: 'remove', off: !some, cls: 'bad' }) +
        '</div>'
      : '') +
    (list.length
      ? '<ul class="players">' + list.map((p) => playerRow(d, p)).join('') + '</ul>'
      : empty(
          all ? 'Nobody by that name' : 'No players yet',
          all ? 'Check the spelling, or add them above.' : 'Type a name above and press Add. You can paste a whole list, one name per line or split by commas.'
        )) +
    '</section>'
  );
}

/* ---------- rules ---------- */
function styleFields(d) {
  const s = d.s;
  const st = s.style;
  const off = !!(d.comp && d.comp.phase !== 'done');
  const num = (key, label, v, note, o = {}) => field(label, note, stepper(label, 'num', v || o.zero || '0', { a: key, off: o.off }));
  const pick = (key, label, cur, opts, note, o = {}) => field(label, note, seg(label, 'pick', cur, opts, { a: key, off: o.off }));
  const tog = (key, label, on, note, o = {}) => field(label, note, toggle(label, 'flip', on, { a: key, off: o.off }));
  if (st === 'casual')
    return (
      num('casual.rounds', 'Stop after', s.casual.rounds, 'Rounds to play', { zero: 'No limit' }) +
      num('casual.cap', 'Games each', s.casual.cap, 'The most anyone plays', { zero: 'No limit' }) +
      num('casual.rest', 'Extra rest', s.casual.rest > 1 ? '1 in ' + s.casual.rest : 0, 'Share of people who sit out each round', { zero: 'None' })
    );
  if (st === 'kotc')
    return (
      num('kotc.cap', 'Wins in a row', s.kotc.cap, 'Then the winners come off', { zero: 'No limit' }) +
      num('kotc.cool', 'Rest after that', s.kotc.cool ? plural(s.kotc.cool, ' match', ' matches') : 0, 'Before they queue again', { zero: 'None', off: !s.kotc.cap }) +
      pick(
        'kotc.src',
        'Challengers',
        s.kotc.src,
        [
          ['fewest', 'Fewest games'],
          ['random', 'Random']
        ],
        'Who comes on next'
      ) +
      tog('kotc.noRematch', 'No instant rematch', s.kotc.noRematch, 'Whoever just lost goes to the back')
    );
  const lock = off ? 'Set until this one finishes' : '';
  if (st === 'tour')
    return (
      pick(
        'tour.seed',
        'Draw',
        s.tour.seed,
        [
          ['random', 'Random'],
          ['record', 'Seeded']
        ],
        lock || 'Seeded keeps the best apart until late',
        { off }
      ) +
      tog('tour.third', '3rd place match', s.tour.third, lock || 'The losing semi-finalists play', { off }) +
      tog('tour.cons', 'Consolation draw', s.tour.cons, lock || 'First-round losers get their own draw', { off })
    );
  return (
    num('league.rounds', 'Play each other', s.league.rounds === 2 ? 'Twice' : 'Once', lock, { off }) +
    pick(
      'league.pools',
      'Pools',
      s.league.pools,
      [
        ['one', 'One'],
        ['two', 'Two']
      ],
      lock || 'Two splits everyone in half',
      { off }
    ) +
    pick(
      'league.finals',
      'Finals',
      s.league.finals,
      [
        ['off', 'None'],
        ['top2', 'Top 2'],
        ['top4', 'Top 4']
      ],
      lock || 'After everyone has played',
      { off }
    )
  );
}
function rules(d) {
  const s = d.s;
  const o = s.o;
  const locked = !!(d.comp && d.comp.phase !== 'done');
  const sp = SPORTS[s.sport];
  const custom = !sp.presets.includes(s.score.target);
  const courtWord = sp.place + 's';
  return (
    '<div class="rules" data-tab="rules"><section class="panel"><h2>The game</h2>' +
    '<div class="sports" role="group" aria-label="Sport">' +
    Object.keys(SPORTS)
      .map(
        (k) =>
          '<button type="button" class="sport ' +
          k +
          '" data-c="sport" data-a="' +
          k +
          '" aria-pressed="' +
          (s.sport === k) +
          '"><i class="mini-mat"></i>' +
          SPORTS[k].n +
          '</button>'
      )
      .join('') +
    '</div>' +
    field(
      'Format',
      locked ? 'Set until this competition finishes' : 'Two a side, or one on one',
      seg(
        'Format',
        'fmt',
        s.fmt,
        [
          ['doubles', 'Doubles'],
          ['singles', 'Singles']
        ],
        { off: locked }
      )
    ) +
    field(
      'Play to',
      rulesText({ ...rulesOf(s), best: 1 }),
      seg('Points in a game', 'target', custom ? 'other' : s.score.target, [...sp.presets.map((n) => [n, n]), ['other', 'Other']])
    ) +
    (custom ? field('Points', 'Any number from 3 to 99', stepper('Points', 'targetStep', s.score.target)) : '') +
    field(
      'Games in a match',
      s.score.best === 1 ? 'One game decides it' : 'Best of ' + s.score.best,
      seg('Games in a match', 'best', s.score.best, [
        [1, '1'],
        [3, '3'],
        [5, '5']
      ])
    ) +
    field('Ask for the score', 'After each match. Off records just the winner', toggle('Ask for the score', 'flip', s.ask, { a: 'ask' })) +
    field(courtWord, 'How many you have', stepper(courtWord, 'courts', d.courts.length)) +
    '</section>' +
    '<section class="panel"><h2>Play style</h2><div class="styles" role="group" aria-label="Play style">' +
    Object.keys(ST)
      .map(
        (k) =>
          '<button type="button" class="style" data-c="style" data-a="' + k + '" aria-pressed="' + (s.style === k) + '"><b>' + ST[k].n + '</b><span>' + ST[k].d + '</span></button>'
      )
      .join('') +
    '</div>' +
    styleFields(d) +
    '</section>' +
    '<section class="panel"><h2>Clock</h2>' +
    field('Match length', 'Minutes', stepper('Match length', 'len', s.len)) +
    field(
      'Clocks',
      s.clock === 'court' ? 'Each court has its own' : 'One clock for the whole hall',
      seg(
        'Clocks',
        'pick',
        s.clock,
        [
          ['all', 'One'],
          ['court', 'Per court']
        ],
        { a: 'clock' }
      )
    ) +
    (s.clock === 'all'
      ? field('Next round by itself', 'Moves on when the clock runs out', toggle('Next round by itself', 'flip', o.auto, { a: 'o.auto' })) +
        (o.auto ? field('Break first', 'Time to change over', stepper('Break first', 'brk', breakText(s.brk))) : '')
      : '') +
    field('Sound', 'A buzzer when time is up', toggle('Sound', 'flip', o.sound, { a: 'o.sound' })) +
    field('Vibrate', 'On phones that can', toggle('Vibrate', 'flip', o.vibrate, { a: 'o.vibrate' })) +
    '</section>' +
    (isComp(d)
      ? ''
      : '<section class="panel"><h2>Who plays who</h2>' +
        field(
          'Who goes next',
          o.rest ? 'Whoever has waited longest' : 'Whoever has played least',
          seg(
            'Who goes next',
            'pick',
            o.rest ? 'wait' : 'least',
            [
              ['wait', 'Waited'],
              ['least', 'Played least']
            ],
            { a: 'next' }
          )
        ) +
        field('New opponents', 'Avoid playing the same people', toggle('New opponents', 'flip', o.newOpp, { a: 'o.newOpp' })) +
        (s.fmt === 'doubles' ? field('New partners', 'Avoid the same doubles partner', toggle('New partners', 'flip', o.noPtn, { a: 'o.noPtn' })) : '') +
        field('Even skill', 'Balance the sides by skill level, or by wins', toggle('Even skill', 'flip', o.skill, { a: 'o.skill' })) +
        '</section>') +
    '</div>'
  );
}
export const breakText = (m) => (!m ? 'None' : m < 1 ? '30 sec' : Number.isInteger(m) ? m + ' min' : Math.floor(m) + '½ min');

/* ---------- saving ---------- */
function data(d) {
  const n = liveMatches(d);
  const stale = d.touchedAt > d.savedAt && (d.hist.length > 0 || d.players.length > 0);
  return (
    '<section class="panel data" data-tab="data"><div class="panel-head"><h2>Save and share</h2><p>' +
    (d.hist.length ? plural(d.hist.filter((h) => !h.nr).length, ' match', ' matches') + ' recorded' : 'Nothing recorded yet') +
    '</p></div>' +
    '<p class="quiet">Everything is saved on this device as you go. A season file is a copy you can keep, or move to another device.</p>' +
    (stale ? '<p class="notice slim">' + icon('info') + 'There are changes since your last season file.</p>' : '') +
    '<div class="buttons">' +
    btn('End session', 'endSession', { icon: 'check', off: !n }) +
    btn('Download season file', 'download', { icon: 'down' }) +
    btn('Open season file', 'openFile', { icon: 'file' }) +
    btn('Results as a spreadsheet', 'csv', { a: 'results', icon: 'down', off: !d.hist.length }) +
    btn('Automatic backups', 'sheet', { a: 'backups', icon: 'history' }) +
    '</div>' +
    '<p class="quiet">Ending a session clears the courts, keeps everyone’s stats and downloads a season file.</p>' +
    '<div class="buttons end">' +
    btn('Erase everything', 'erase', { cls: 'bad', icon: 'trash' }) +
    '</div></section>'
  );
}
export function sessionView() {
  const d = D;
  return (
    '<h1 class="sr">Session</h1><div class="tabs">' +
    seg('Part of the session', 'tab', U.tab, [
      ['players', 'Players'],
      ['rules', 'Rules'],
      ['data', 'Save']
    ]) +
    '</div>' +
    '<div class="session" data-show="' +
    U.tab +
    '">' +
    players(d) +
    rules(d) +
    data(d) +
    '</div>' +
    (d.players.length >= 2 ? '<div class="to-courts">' + btn('Go to the courts', 'go', { a: 'dash', cls: 'pri big', icon: 'layout' }) + '</div>' : '')
  );
}
