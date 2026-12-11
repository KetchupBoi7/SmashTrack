/* Lucide icons (ISC licence), built into the app so they need no downloads. */
import alert from 'lucide-static/icons/triangle-alert.svg?raw';
import back from 'lucide-static/icons/arrow-left.svg?raw';
import check from 'lucide-static/icons/check.svg?raw';
import crown from 'lucide-static/icons/crown.svg?raw';
import down from 'lucide-static/icons/download.svg?raw';
import file from 'lucide-static/icons/folder-open.svg?raw';
import history from 'lucide-static/icons/history.svg?raw';
import info from 'lucide-static/icons/info.svg?raw';
import keyboard from 'lucide-static/icons/keyboard.svg?raw';
import layout from 'lucide-static/icons/layout-grid.svg?raw';
import link from 'lucide-static/icons/link-2.svg?raw';
import max from 'lucide-static/icons/maximize.svg?raw';
import min from 'lucide-static/icons/minimize.svg?raw';
import minus from 'lucide-static/icons/minus.svg?raw';
import more from 'lucide-static/icons/ellipsis.svg?raw';
import pause from 'lucide-static/icons/pause.svg?raw';
import pencil from 'lucide-static/icons/pencil.svg?raw';
import phone from 'lucide-static/icons/smartphone.svg?raw';
import play from 'lucide-static/icons/play.svg?raw';
import plus from 'lucide-static/icons/plus.svg?raw';
import print from 'lucide-static/icons/printer.svg?raw';
import reset from 'lucide-static/icons/rotate-ccw.svg?raw';
import score from 'lucide-static/icons/tally-5.svg?raw';
import search from 'lucide-static/icons/search.svg?raw';
import settings from 'lucide-static/icons/settings.svg?raw';
import share from 'lucide-static/icons/share-2.svg?raw';
import sound from 'lucide-static/icons/volume-2.svg?raw';
import star from 'lucide-static/icons/star.svg?raw';
import swap from 'lucide-static/icons/arrow-left-right.svg?raw';
import trash from 'lucide-static/icons/trash-2.svg?raw';
import trophy from 'lucide-static/icons/trophy.svg?raw';
import tv from 'lucide-static/icons/tv.svg?raw';
import undo from 'lucide-static/icons/undo-2.svg?raw';
import users from 'lucide-static/icons/users.svg?raw';
import x from 'lucide-static/icons/x.svg?raw';

const raw = {
  alert,
  back,
  check,
  crown,
  down,
  file,
  history,
  info,
  keyboard,
  layout,
  link,
  max,
  min,
  minus,
  more,
  pause,
  pencil,
  phone,
  play,
  plus,
  print,
  reset,
  score,
  search,
  settings,
  share,
  sound,
  star,
  swap,
  trash,
  trophy,
  tv,
  undo,
  users,
  x
};
const shapes = {};
for (const k in raw)
  shapes[k] = raw[k]
    .replace(/^[\s\S]*?<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .replace(/\s*\n\s*/g, '');

/** An icon for somebody who can see it. Anything that matters is in words too. */
export const icon = (name, cls = '') => '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + shapes[name] + '</svg>';

export const logo =
  '<svg class="logo" viewBox="0 0 42 42" aria-hidden="true"><rect width="42" height="42" rx="9" fill="#17704F"/>' +
  '<path d="M6 6h30v30H6zM21 3v36M6 21h30" fill="none" stroke="#F4F7F2" stroke-width="1.6" opacity=".75"/>' +
  '<path d="M11 32L29 12" stroke="#FFC93C" stroke-width="4" stroke-linecap="round"/><circle cx="31" cy="10" r="5" fill="#FFC93C"/></svg>';
