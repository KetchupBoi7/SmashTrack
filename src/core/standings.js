/* The player leaderboard. */
const value = {
  wins: (r) => [r.w, r.pct, r.diff, r.pf],
  pct: (r) => [r.pct, r.w, r.diff],
  games: (r) => [r.p, r.w, r.diff],
  diff: (r) => [r.diff, r.w, r.pf],
  pf: (r) => [r.pf, r.diff, r.w],
  pa: (r) => [r.pa],
  losses: (r) => [r.l],
  streak: (r) => [r.streak, r.w],
  best: (r) => [r.best, r.w]
};
export const SORTS = [
  ['wins', 'Most wins'],
  ['pct', 'Best win rate'],
  ['diff', 'Points difference'],
  ['games', 'Most games'],
  ['streak', 'Current streak'],
  ['az', 'Name']
];
/** Ranked rows. By default: wins, then win rate, then points difference, then
 *  points scored. Anyone level on all of them shares a rank. */
export function leaderboard(d, sort = 'wins') {
  const rows = d.players.map((p) => ({
    id: p.id,
    name: p.name,
    p: p.games,
    w: p.wins,
    l: p.losses,
    pct: p.games ? p.wins / p.games : 0,
    pf: p.pf || 0,
    pa: p.pa || 0,
    diff: (p.pf || 0) - (p.pa || 0),
    streak: p.streak || 0,
    best: p.best || 0
  }));
  const key = value[sort] || value.wins;
  const cmp = (a, b) => {
    if (sort === 'az') return a.name.localeCompare(b.name);
    if (!a.p !== !b.p) return a.p ? -1 : 1; // nobody who has not played ranks above somebody who has
    const x = key(a);
    const y = key(b);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i];
    return 0;
  };
  rows.sort((a, b) => cmp(a, b) || a.name.localeCompare(b.name));
  rows.forEach((r, i) => {
    r.rank = !r.p && sort !== 'az' ? null : i && !cmp(rows[i - 1], r) ? rows[i - 1].rank : i + 1;
  });
  return rows;
}
