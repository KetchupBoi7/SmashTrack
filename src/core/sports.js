/* Sports and their scoring rules.

   Sources, checked December 2026:
   - Badminton: BWF Laws of Badminton. 21 points, win by 2, capped at 30. From
     4 January 2027 the standard game is 15, win by 2, capped at 21, and 21
     stays an approved alternative, so both are offered.
   - Table tennis: ITTF Laws. 11 points, win by 2, no cap.
   - Squash: World Squash Rules. PAR 11, win by 2, no cap. */
export const SPORTS = {
  badminton: { n: 'Badminton', place: 'Court', presets: [21, 15, 11], target: 21, icon: 'badminton' },
  tt: { n: 'Table tennis', place: 'Table', presets: [11, 21], target: 11, icon: 'tt' },
  squash: { n: 'Squash', place: 'Court', presets: [11, 15], target: 11, icon: 'squash' }
};
const CAPS = { badminton: { 21: 30, 15: 21 } };
export const MIN_TARGET = 3;
export const MAX_TARGET = 99;

/** The score a game stops at whatever the lead, or 0 when it has no cap. */
export function capFor(sport, target) {
  return (CAPS[sport] && CAPS[sport][target]) || 0;
}
export function rulesOf(s) {
  const target = s.score.target;
  return { sport: s.sport, target, cap: capFor(s.sport, target), best: s.score.best };
}
export function rulesText(r) {
  return r.target + ' points, win by 2' + (r.cap ? ', capped at ' + r.cap : '') + (r.best > 1 ? ', best of ' + r.best + ' games' : '');
}

const whole = (n) => Number.isInteger(n) && n >= 0 && n <= 199;

/** Is the game over at this score? Returns 'a', 'b' or null. */
export function gameWinner(a, b, r) {
  const hi = Math.max(a, b),
    lo = Math.min(a, b);
  if (hi < r.target) return null;
  if ((r.cap && hi >= r.cap) || hi - lo >= 2) return a > b ? 'a' : 'b';
  return null;
}
/** One point from winning: 'a', 'b' or null. */
export function gamePoint(a, b, r) {
  if (gameWinner(a, b, r)) return null;
  if (gameWinner(a + 1, b, r)) return 'a';
  if (gameWinner(a, b + 1, r)) return 'b';
  return null;
}

/** Could a game really have finished at this score? timeUp allows a game the
 *  clock cut short. Returns {ok, winner, why}. */
export function checkGame(a, b, r, timeUp = false) {
  const no = (why) => ({ ok: false, winner: null, why });
  if (!whole(a) || !whole(b)) return no('Enter a whole number for both sides.');
  if (a === b) return no(timeUp ? 'It is level. Play one more point to decide it.' : 'A game cannot end level.');
  const hi = Math.max(a, b),
    lo = Math.min(a, b),
    winner = a > b ? 'a' : 'b';
  if (r.cap && hi > r.cap) return no('A ' + r.target + '-point game stops at ' + r.cap + '.');
  const atCap = r.cap && hi === r.cap;
  // Past the target, a game ends the moment somebody leads by two.
  if (hi > r.target && hi - lo > 2) return no('Past ' + r.target + ', a game ends at a 2-point lead, so ' + hi + '–' + lo + ' is not possible.');
  if (timeUp) return { ok: true, winner, why: '' };
  if (hi < r.target) return no('Nobody has reached ' + r.target + ' yet. Choose “Time ran out” if the clock ended it.');
  if (hi - lo < 2 && !atCap) return no('At ' + hi + '–' + lo + ' somebody still has to lead by 2.');
  return { ok: true, winner, why: '' };
}
/** The winning score that goes with a losing score. */
export function winningScore(lo, r) {
  if (lo <= r.target - 2) return r.target;
  if (r.cap && lo >= r.cap - 1) return r.cap;
  return lo + 2;
}
/** Checks a whole match. games is [[a, b], ...]; returns {ok, winner, why}. */
export function checkMatch(games, r, timeUp = false) {
  const no = (why) => ({ ok: false, winner: null, why });
  if (!games.length) return no('Enter a score.');
  const need = Math.ceil(r.best / 2);
  const won = { a: 0, b: 0 };
  let pa = 0,
    pb = 0;
  for (let i = 0; i < games.length; i++) {
    if (won.a === need || won.b === need) return no('The match was already won after game ' + i + '.');
    const last = i === games.length - 1;
    const g = checkGame(games[i][0], games[i][1], r, timeUp && last);
    if (!g.ok) return no((games.length > 1 ? 'Game ' + (i + 1) + ': ' : '') + g.why);
    won[g.winner]++;
    pa += games[i][0];
    pb += games[i][1];
  }
  if (won.a === need || won.b === need) return { ok: true, winner: won.a === need ? 'a' : 'b', why: '' };
  if (!timeUp) return no('Somebody has to win ' + need + ' games.');
  if (won.a !== won.b) return { ok: true, winner: won.a > won.b ? 'a' : 'b', why: '' };
  if (pa !== pb) return { ok: true, winner: pa > pb ? 'a' : 'b', why: '' };
  return no('Games and points are level. Play one more point to decide it.');
}
/** Adds up games and points from a score list. */
export function totals(games) {
  const t = { ga: 0, gb: 0, pa: 0, pb: 0 };
  (games || []).forEach(([a, b]) => {
    t.pa += a;
    t.pb += b;
    if (a > b) t.ga++;
    else if (b > a) t.gb++;
  });
  return t;
}
export const flip = (games) => (games || []).map(([a, b]) => [b, a]);
export const scoreText = (games) => (games || []).map(([a, b]) => a + '–' + b).join(', ');
