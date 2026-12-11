/* The welcome screen, and the page about the app. */
import { D, U } from '../../app.js';
import { esc } from '../../core/util.js';
import { KEYS } from '../../core/constants.js';
import { btn } from '../parts.js';
import { logo } from '../icons.js';
import { binding, keyLabel } from '../keys.js';

const STEPS = [
  ['Add who turned up', 'Type names, or paste a whole list. Mark people away when they leave.'],
  ['Fill the courts', 'SmashTrack picks who plays. It keeps turns even and mixes up partners and opponents.'],
  ['Tap who won', 'Add the score if you like. The winners show on the standings, and the next match is one tap away.']
];
const steps = () => '<ol class="steps">' + STEPS.map(([t, b]) => '<li><b>' + t + '</b><p>' + b + '</p></li>').join('') + '</ol>';

export function welcomeView() {
  const seat = (n, cls) => '<span class="nm ' + cls + '">' + n + '</span>';
  return (
    '<div class="welcome"><div class="welcome-text"><p class="wordmark">' +
    logo +
    'SmashTrack</p>' +
    '<h1>Everyone gets a fair go on court</h1>' +
    '<p class="lead">Run a badminton, table tennis or squash session from your phone. It’s free, and it works without wifi.</p>' +
    btn('Add your players', 'begin', { a: 'sess', cls: 'pri big' }) +
    '</div>' +
    '<div class="welcome-court" aria-hidden="true"><div class="mat"><div class="half a"><span class="people">' +
    seat('Ava', '') +
    seat('Ben', '') +
    '</span><span class="pts">21</span></div><div class="half b"><span class="people">' +
    seat('Chloe', '') +
    seat('Dan', '') +
    '</span><span class="pts">18</span></div></div></div>' +
    steps() +
    '</div>'
  );
}
export function aboutView() {
  const keys = binding(D);
  return (
    '<h1>About</h1><div class="two-up"><section class="panel prose"><h2>How it works</h2>' +
    steps() +
    '<h2>Good to know</h2><ul><li>Made a mistake? Undo takes back your last ten changes, and you can fix any result from History.</li>' +
    '<li>The clock keeps time even if you refresh the page or your screen goes to sleep.</li>' +
    '<li>Nothing you type leaves this device. There are no accounts and no tracking. <a href="./privacy.html">Privacy and terms</a></li>' +
    '<li>To see every court on a projector, open TV mode from the courts page. It follows this screen.</li></ul>' +
    (U.install
      ? btn('Install SmashTrack', 'install', { cls: 'pri', icon: 'phone' })
      : '<p class="quiet">To install it, open your browser’s menu and choose “Install” or “Add to Home Screen”.</p>') +
    '</section><section class="panel"><div class="panel-head"><h2>Keyboard shortcuts</h2>' +
    btn('Reset', 'resetKeys') +
    '</div>' +
    '<p class="quiet" role="status">' +
    (U.keyMsg ? esc(U.keyMsg) : U.listen ? 'Press the new key now.' : 'Tap a key to change it.') +
    '</p><dl class="keys">' +
    KEYS.map(
      ([id, what]) =>
        '<div><dt>' +
        what +
        '</dt><dd><button type="button" class="key" data-c="rebind" data-a="' +
        id +
        '" aria-pressed="' +
        (U.listen === id) +
        '" aria-label="Change the key for ' +
        esc(what.toLowerCase()) +
        ', now ' +
        keyLabel(keys[id]) +
        '">' +
        (U.listen === id ? '…' : keyLabel(keys[id])) +
        '</button></dd></div>'
    ).join('') +
    '</dl></section></div>' +
    '<footer class="credit"><p>Made by Keshav for Albany Senior High School. Version ' +
    __APP_VERSION__ +
    '.</p><p><a href="https://github.com/ketchupboi7/SmashTrack" rel="noopener">Source code</a> <a href="https://github.com/ketchupboi7/SmashTrack/issues" rel="noopener">Report a problem</a> <a href="./privacy.html">Privacy</a></p></footer>'
  );
}
