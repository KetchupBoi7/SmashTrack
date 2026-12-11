export const ST = {
  casual: { n: 'Casual', d: 'fair rotation' },
  kotc: { n: 'King of the Court', d: 'winners stay on' },
  tour: { n: 'Tournament', d: 'single-elimination knockout' },
  league: { n: 'League', d: 'round robin' }
};
export const COMP = ['tour', 'league'];
export const VIEWS = [
  ['dash', 'Courts', 'Courts'],
  ['sess', 'Session', 'Session'],
  ['stats', 'Standings', 'Standings'],
  ['hist', 'History', 'History'],
  ['score', 'Scoreboard', 'Score'],
  ['about', 'About', 'About']
];
// Every rebindable action: [id, what it does, default key token].
// Ids are stored in the season file, so never renumber or reuse one.
export const KEYS = [
  ['timer', 'Start or pause clock', 'space'],
  ['round', 'Fill free courts', 'g'],
  ['undoAct', 'Undo last change', 'u'],
  ['tv', 'Open TV mode', 't'],
  ['fs', 'Fullscreen scoreboard', 'f'],
  ['save', 'Download season file', 'd'],
  ['pta', 'Scoreboard: point to side A', 'a'],
  ['ptb', 'Scoreboard: point to side B', 'b'],
  ['undo', 'Scoreboard: undo point', 'z'],
  ['sbreset', 'Scoreboard: back to 0-0', '0'],
  ['swap', 'Scoreboard: swap sides', 'x'],
  ['v.dash', 'Go to Courts', '1'],
  ['v.sess', 'Go to Session', '2'],
  ['v.stats', 'Go to Standings', '3'],
  ['v.hist', 'Go to History', '4'],
  ['v.score', 'Go to Scoreboard', '5'],
  ['v.about', 'Go to About', '6']
];
export const KTOK = /^([a-z0-9]|space|escape|enter)$/;
export const MAX_PLAYERS = 400;
export const MAX_COURTS = 12;
export const MAX_HIST = 4000;
