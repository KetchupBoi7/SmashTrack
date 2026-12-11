/* The shared pieces every screen is built from. They return HTML, so anything a
   person typed must go through esc() first. */
import { esc } from '../core/util.js';
import { icon } from './icons.js';

const act = (c, a, v) => ' data-c="' + c + '"' + (a != null ? ' data-a="' + esc(a) + '"' : '') + (v != null ? ' data-v="' + esc(v) + '"' : '');

/** A button. o: {a, v, cls, icon, off, label, pressed, attrs} */
export function btn(text, c, o = {}) {
  return (
    '<button type="button" class="btn' +
    (o.cls ? ' ' + o.cls : '') +
    '"' +
    act(c, o.a, o.v) +
    (o.off ? ' disabled' : '') +
    (o.label ? ' aria-label="' + esc(o.label) + '"' : '') +
    (o.pressed != null ? ' aria-pressed="' + !!o.pressed + '"' : '') +
    (o.attrs ? ' ' + o.attrs : '') +
    '>' +
    (o.icon ? icon(o.icon) : '') +
    (text ? '<span>' + text + '</span>' : '') +
    '</button>'
  );
}
/** A button that is only an icon, so it must have a label. */
export function iconBtn(name, label, c, o = {}) {
  return btn('', c, { ...o, icon: name, label, cls: 'icon-btn' + (o.cls ? ' ' + o.cls : ''), attrs: (o.attrs || '') + ' title="' + esc(label) + '"' });
}
/** A choice of a few things. opts: [[value, label], ...] */
export function seg(label, c, cur, opts, o = {}) {
  return (
    '<div class="seg" role="group" aria-label="' +
    esc(label) +
    '">' +
    opts
      .map(
        ([v, l]) =>
          '<button type="button"' +
          act(c, o.a != null ? o.a : v, o.a != null ? v : null) +
          ' aria-pressed="' +
          (String(cur) === String(v)) +
          '"' +
          (o.off ? ' disabled' : '') +
          '>' +
          l +
          '</button>'
      )
      .join('') +
    '</div>'
  );
}
/** Less and more, around a value. */
export function stepper(label, c, value, o = {}) {
  const side = (v, name, word) =>
    '<button type="button"' + act(c, o.a, v) + ' aria-label="' + word + ' ' + esc(label.toLowerCase()) + '"' + (o.off ? ' disabled' : '') + '>' + icon(name) + '</button>';
  return '<div class="step" role="group" aria-label="' + esc(label) + '">' + side(-1, 'minus', 'Less') + '<output>' + value + '</output>' + side(1, 'plus', 'More') + '</div>';
}
export function toggle(label, c, on, o = {}) {
  return (
    '<button type="button" class="switch" role="switch" aria-checked="' +
    !!on +
    '" aria-label="' +
    esc(label) +
    '"' +
    act(c, o.a, o.v) +
    (o.off ? ' disabled' : '') +
    '><i></i></button>'
  );
}
/** One setting: what it is on the left, its control on the right. */
export function field(label, note, control, cls = '') {
  return (
    '<div class="field' + (cls ? ' ' + cls : '') + '"><div class="field-text"><b>' + label + '</b>' + (note ? '<span>' + note + '</span>' : '') + '</div>' + control + '</div>'
  );
}
export function select(label, i, cur, opts) {
  return (
    '<select class="input" aria-label="' +
    esc(label) +
    '" data-i="' +
    i +
    '" data-value="' +
    esc(cur) +
    '">' +
    opts.map(([v, l]) => '<option value="' + esc(v) + '"' + (cur === v ? ' selected' : '') + '>' + esc(l) + '</option>').join('') +
    '</select>'
  );
}
export function searchBox(label, i, value) {
  return (
    '<label class="search">' +
    icon('search') +
    '<input class="input" type="search" aria-label="' +
    esc(label) +
    '" placeholder="' +
    esc(label) +
    '" value="' +
    esc(value) +
    '" data-i="' +
    i +
    '" autocomplete="off"></label>'
  );
}
/** Somewhere with nothing in it yet, and what to do about it. */
export function empty(title, body, button = '') {
  return '<div class="empty"><b>' + title + '</b><p>' + body + '</p>' + button + '</div>';
}
/** A ring that empties as a clock runs down. */
export function ring(clock, inside) {
  return (
    '<svg class="ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/>' +
    '<circle class="ring-left" cx="24" cy="24" r="21" pathLength="100" data-ring="' +
    esc(clock) +
    '"/></svg>' +
    inside
  );
}
