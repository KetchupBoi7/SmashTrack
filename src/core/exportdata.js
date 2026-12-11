/* Turning a session into files and text to share. */
import { leaderboard } from './standings.js';
import { leagueTable, poolsOf } from './competition.js';
import { SPORTS, scoreText } from './sports.js';
import { ST } from './constants.js';

/** One CSV value. Text a spreadsheet would run as a formula is made harmless. */
export function cell(v) {
  let s = v == null ? '' : String(v);
  if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
// The mark at the start tells Excel the file is UTF-8, so names keep their accents.
const csv = (rows) => '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
const two = (n) => String(n).padStart(2, '0');
export function stamp(ts) {
  const t = new Date(ts);
  return t.getFullYear() + '-' + two(t.getMonth() + 1) + '-' + two(t.getDate());
}
const time = (ts) => two(new Date(ts).getHours()) + ':' + two(new Date(ts).getMinutes());

export function resultsCsv(d) {
  const head = ['Match', 'Date', 'Time', 'Sport', 'Format', 'Play style', 'Where', 'Winner', 'Loser', 'Score', 'Minutes'];
  const rows = [...d.hist]
    .reverse()
    .map((h) => [
      h.n,
      h.ts ? stamp(h.ts) : '',
      h.ts ? time(h.ts) : '',
      h.sport ? SPORTS[h.sport].n : '',
      h.fmt === 'singles' ? 'Singles' : 'Doubles',
      ST[h.style].n,
      h.lbl,
      h.nr ? '' : h.w.join(' & '),
      h.nr ? '' : h.l.join(' & '),
      h.nr ? 'No result: ' + h.w.join(' & ') + ' v ' + h.l.join(' & ') : scoreText(h.sc) + (h.to ? ' (time)' : ''),
      Math.round(h.dur / 6) / 10
    ]);
  return csv([head, ...rows]);
}
export function standingsCsv(d) {
  const head = ['Rank', 'Player', 'Played', 'Won', 'Lost', 'Win %', 'Points for', 'Points against', 'Points difference', 'Best streak'];
  const rows = leaderboard(d).map((r) => [r.rank || '', r.name, r.p, r.w, r.l, Math.round(r.pct * 100), r.pf, r.pa, r.diff, r.best]);
  return csv([head, ...rows]);
}
/** The standings as a short message, for a chat or email. */
export function shareText(d, max = 10) {
  const c = d.comp;
  const lines = [];
  if (c && c.style === 'league') {
    for (const p of poolsOf(c)) {
      lines.push(p ? 'League standings, pool ' + p : 'League standings');
      for (const r of leagueTable(d, p)) lines.push(r.rank + '. ' + r.name + ' ' + r.w + '–' + r.l);
    }
  } else {
    const rows = leaderboard(d).filter((r) => r.p);
    lines.push('SmashTrack standings');
    for (const r of rows.slice(0, max)) lines.push(r.rank + '. ' + r.name + ' ' + r.w + '–' + r.l);
    if (rows.length > max) lines.push('and ' + (rows.length - max) + ' more');
  }
  if (c && c.champ) lines.push('Winner: ' + c.champ);
  return lines.join('\n');
}
