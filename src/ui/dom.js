/** Kleine DOM-Hilfe: h('div.klasse', {style}, kinder...) */
export function h(spec, attrs = {}, ...children) {
  const [tag, ...cls] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function bar(value, max, cls = '') {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return h('div.bar' + (cls ? '.' + cls : ''), {}, h('div.fill', { style: { width: pct + '%' } }));
}
