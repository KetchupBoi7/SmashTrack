/* Keyboard shortcuts. Only letters, numbers and three named keys can be used.
   Anything with Ctrl, Alt or Cmd stays with the browser. */
import { KEYS, KTOK } from '../core/constants.js';

/** The key pressed, as a token like 'a', '1' or 'space'; null if unusable. */
export function token(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  const k = e.key;
  if (k === ' ' || k === 'Spacebar') return 'space';
  if (k === 'Escape') return 'escape';
  if (k === 'Enter') return 'enter';
  return k && k.length === 1 && /[a-z0-9]/i.test(k) ? k.toLowerCase() : null;
}
export function keyLabel(t) {
  return { space: 'Space', escape: 'Esc', enter: 'Enter' }[t] || t.toUpperCase();
}
/** Which key does each thing: {action: token}. */
export function binding(d) {
  const out = {};
  for (const [id, , def] of KEYS) out[id] = KTOK.test(d.keys[id] || '') ? d.keys[id] : def;
  return out;
}
/** Which thing each key does. If two share a key, the first listed has it. */
export function keymap(d) {
  const b = binding(d);
  const out = {};
  for (const [id] of KEYS) if (!out[b[id]]) out[b[id]] = id;
  return out;
}
/** Why a key cannot be used for something, or ''. */
export function clash(d, id, t) {
  if (!t) return 'That key belongs to the browser. Use a letter, a number, Space, Enter or Esc.';
  const b = binding(d);
  const other = KEYS.find(([k]) => k !== id && b[k] === t);
  return other ? keyLabel(t) + ' is already used for “' + other[1] + '”.' : '';
}
