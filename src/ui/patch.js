/* Views are strings of HTML. patch() makes the page match one by changing only
   what differs, so focus, scrolling and animations carry on undisturbed.
   Give an element a data-key to have it follow its content when order changes. */
export function patch(parent, html) {
  if (parent._html === html) return;
  parent._html = html;
  const t = document.createElement('template');
  t.innerHTML = html;
  morph(parent, t.content);
}
const keyOf = (n) => (n.nodeType === 1 ? n.getAttribute('data-key') : null);

function morph(old, next) {
  const want = [...next.childNodes];
  const keyed = new Map();
  for (const n of old.childNodes) if (keyOf(n)) keyed.set(keyOf(n), n);
  want.forEach((n, i) => {
    const cur = old.childNodes[i] || null;
    const key = keyOf(n);
    let match = null;
    if (key) {
      const k = keyed.get(key);
      if (k && k.nodeName === n.nodeName) match = k;
      keyed.delete(key);
    } else if (cur && cur.nodeType === n.nodeType && cur.nodeName === n.nodeName && !keyOf(cur)) match = cur;
    if (!match) old.insertBefore(n, cur);
    else {
      if (match !== cur) old.insertBefore(match, cur);
      sync(match, n);
    }
  });
  while (old.childNodes.length > want.length) old.lastChild.remove();
}
function sync(el, n) {
  if (el.nodeType !== 1) {
    if (el.nodeValue !== n.nodeValue) el.nodeValue = n.nodeValue;
    return;
  }
  for (const { name, value } of n.attributes) if (el.getAttribute(name) !== value) el.setAttribute(name, value);
  for (const { name } of [...el.attributes]) if (!n.hasAttribute(name)) el.removeAttribute(name);
  if (el.nodeName === 'INPUT') {
    const v = n.getAttribute('value') || '';
    if (el.type !== 'file' && el.value !== v) el.value = v;
    return;
  }
  morph(el, n);
  if (el.nodeName === 'SELECT') {
    const v = n.getAttribute('data-value');
    if (v != null && el.value !== v) el.value = v;
  }
}
