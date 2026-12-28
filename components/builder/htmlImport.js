import { createBlock, createRow } from './model.js';
import { isHtmlDocument } from './render.js';
import { serializeRoot } from './htmlSplit.js';
import { applyDevice } from './htmlRules.js';
import { convertHtml } from './htmlConvert.js';

const META = /^(STYLE|SCRIPT|LINK|META|TITLE|BASE|NOSCRIPT|TEMPLATE)$/;
const MEASURE_CSS = 'html,body{height:auto!important;min-height:0!important}';
const MAX_SECTIONS = 40;

export function detectWidth(code, fallback) {
  const widths = [...code.matchAll(/<table[^>]*\bwidth\s*=\s*["']?(\d{3})["'\s>]/gi), ...code.matchAll(/max-width\s*:\s*(\d{3})px/gi)]
    .map((m) => Number(m[1])).filter((w) => w >= 300 && w <= 800);
  return widths.length ? Math.max(500, Math.max(...widths)) : fallback;
}

export function designSettings(code, settings) {
  return {
    ...settings,
    width: detectWidth(code, settings.width),
    bg: '#FFFFFF',
    contentBg: '#FFFFFF',
    border: false,
    spacing: { ...settings.spacing, margin: [0, 0, 0, 0], padding: [0, 0, 0, 0] },
  };
}

const singleRow = (code) => [createRow([1], [[createBlock('html', { code })]], { padding: '0px', gap: 0 })];

function sanitize(doc) {
  doc.querySelectorAll('script, base, meta[http-equiv="refresh" i]').forEach((n) => n.remove());
  doc.querySelectorAll('*').forEach((el) => {
    [...el.attributes].forEach((a) => {
      if (/^on/i.test(a.name)) el.removeAttribute(a.name);
      else if (/^(href|src|action|formaction)$/i.test(a.name) && /^\s*javascript:/i.test(a.value)) el.setAttribute(a.name, '#');
    });
  });
}

function frame(width) {
  const f = document.createElement('iframe');
  f.setAttribute('sandbox', 'allow-same-origin');
  f.setAttribute('aria-hidden', 'true');
  f.tabIndex = -1;
  f.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;height:400px;border:0;visibility:hidden;pointer-events:none`;
  document.body.appendChild(f);
  return f;
}

function load(f, html) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve(f.contentDocument);
    };
    f.addEventListener('load', finish, { once: true });
    setTimeout(finish, 6000);
    f.srcdoc = html;
  });
}

function prepare(doc) {
  const st = doc.createElement('style');
  st.setAttribute('data-me-measure', '');
  st.textContent = MEASURE_CSS;
  (doc.head || doc.documentElement).appendChild(st);
  doc.__meIsDoc = true;
  applyDevice(doc, false);
}

function toHex(c) {
  const m = String(c || '').match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const [r, g, b, a = 1] = m[1].split(',').map((x) => parseFloat(x));
  if (a < 0.5) return null;
  return `#${[r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

function outerBackground(doc, width) {
  const win = doc.defaultView;
  const own = toHex(win.getComputedStyle(doc.body).backgroundColor) || toHex(win.getComputedStyle(doc.documentElement).backgroundColor);
  if (own) return own;
  let n = doc.body;
  for (let d = 0; d < 12 && n; d++) {
    const kids = contentKids(n).filter(visible);
    if (kids.length !== 1) break;
    n = kids[0];
    if (n.getBoundingClientRect().width < width * 0.95) break;
    const bg = toHex(win.getComputedStyle(n).backgroundColor) || (n.getAttribute('bgcolor') || '').toUpperCase() || null;
    if (bg) return bg;
  }
  return null;
}

function heightOf(doc) {
  const b = doc.body;
  if (!b) return 0;
  const cs = doc.defaultView.getComputedStyle(b);
  return b.getBoundingClientRect().height + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
}

const visible = (el) => {
  const r = el.getBoundingClientRect();
  return r.width > 1 && r.height > 1;
};

const contentKids = (n) => [...n.children].filter((c) => !META.test(c.tagName));

function stackOf(node) {
  let n = node;
  for (let d = 0; d < 40; d++) {
    const kids = contentKids(n).filter(visible);
    if (!kids.length) return null;
    if (kids.length === 1) {
      n = kids[0];
      continue;
    }
    const rects = kids.map((k) => k.getBoundingClientRect());
    const stacked = rects.every((r, i) => i === 0 || r.top >= rects[i - 1].bottom - 2);
    return stacked ? n : null;
  }
  return null;
}

function collect(parent, depth, groups, pending) {
  for (const c of contentKids(parent)) {
    if (!visible(c)) {
      pending.push(c);
      continue;
    }
    const h = c.getBoundingClientRect().height;
    const inner = depth < 5 && h > 480 ? stackOf(c) : null;
    if (inner && inner !== c.parentElement) {
      collect(inner, depth + 1, groups, pending);
      continue;
    }
    if (h < 12 && groups.length && !pending.length && groups[groups.length - 1].at(-1).parentElement === c.parentElement) {
      groups[groups.length - 1].push(c);
      continue;
    }
    groups.push([...pending.splice(0), c]);
  }
}

function pathOf(root, node) {
  const path = [];
  for (let n = node; n && n !== root; n = n.parentNode) path.unshift([...n.parentNode.childNodes].indexOf(n));
  return path;
}

const nodeAt = (root, path) => path.reduce((n, i) => n?.childNodes[i], root);

const SIDES = {
  top: ['paddingTop', 'marginTop', 'borderTopWidth'],
  bottom: ['paddingBottom', 'marginBottom', 'borderBottomWidth'],
};
const RADII = {
  top: ['borderTopLeftRadius', 'borderTopRightRadius'],
  bottom: ['borderBottomLeftRadius', 'borderBottomRightRadius'],
};

function strip(el, cs, side) {
  SIDES[side].forEach((p) => {
    if (parseFloat(cs[p]) > 0) el.style[p] = p.startsWith('border') ? '0px' : '0px';
  });
  RADII[side].forEach((p) => {
    if (parseFloat(cs[p]) > 0) el.style[p] = '0px';
  });
}

function buildParts(doc, groups) {
  const root = doc.documentElement;
  const owner = new Map();
  groups.forEach((g, k) => g.forEach((n) => {
    for (let a = n.parentElement; a; a = a.parentElement) {
      const o = owner.get(a) || { first: k, last: k, cs: doc.defaultView.getComputedStyle(a) };
      o.first = Math.min(o.first, k);
      o.last = Math.max(o.last, k);
      owner.set(a, o);
    }
  }));
  const assigned = new Set(groups.flat());
  const looseInvisible = [...root.querySelectorAll('body *')].filter((el) => !META.test(el.tagName) && !assigned.has(el) && !owner.has(el) && !visible(el) && owner.has(el.parentElement));
  const loosePaths = looseInvisible.map((el) => pathOf(root, el).join('.'));
  const ancestorInfo = [...owner.entries()].map(([el, o]) => ({ path: pathOf(root, el), ...o }));
  const groupPaths = groups.map((g) => g.map((n) => pathOf(root, n)));

  return groupPaths.map((paths, k) => {
    const clone = root.cloneNode(true);
    const keep = paths.map((p) => nodeAt(clone, p));
    const chain = new Set();
    keep.forEach((n) => { for (let x = n; x; x = x.parentNode) chain.add(x); });
    const keepLoose = new Set(k === 0 ? loosePaths.map((p) => nodeAt(clone, p.split('.').map(Number))) : []);
    const anc = ancestorInfo.map((a) => ({ ...a, el: nodeAt(clone, a.path) }));

    const prune = (node) => {
      for (const ch of [...node.childNodes]) {
        if (keep.includes(ch) || keepLoose.has(ch)) continue;
        if (chain.has(ch)) {
          prune(ch);
          continue;
        }
        if (ch.nodeType === 1 && (META.test(ch.tagName) || ch.tagName === 'HEAD')) continue;
        if (ch.nodeType === 3 && !ch.textContent.trim()) continue;
        ch.remove();
      }
    };
    prune(clone);

    anc.forEach(({ el, first, last, cs }) => {
      if (!el || el.nodeType !== 1) return;
      if (k > first) strip(el, cs, 'top');
      if (k < last) strip(el, cs, 'bottom');
    });
    return serializeRoot(clone, true);
  });
}

async function measure(html, width) {
  const f = frame(width);
  try {
    const doc = await load(f, html);
    prepare(doc);
    return heightOf(doc);
  } finally {
    f.remove();
  }
}

export async function importHtml(code, settings, { convert = true, onProgress } = {}) {
  const s = designSettings(code, settings);
  if (convert) {
    try {
      const r = await convertHtml(code, settings, s.width, onProgress);
      if (r?.rows?.length) return r;
    } catch {
      onProgress?.('Keeping original HTML…', 80);
    }
  }
  const isDoc = isHtmlDocument(code);
  const f = frame(s.width);
  try {
    const source = isDoc ? code : `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="margin:0">${code}</body></html>`;
    const doc = await load(f, source);
    if (!doc?.body) return { settings: s, rows: singleRow(code), sections: 1 };
    sanitize(doc);
    const clean = serializeRoot(doc.documentElement.cloneNode(true), isDoc);
    prepare(doc);
    let width = s.width;
    for (let i = 0; i < 3; i++) {
      const sw = Math.ceil(doc.documentElement.scrollWidth);
      if (sw <= width || sw > 800) break;
      width = sw;
      f.style.width = `${width}px`;
    }
    s.width = width;
    const bg = outerBackground(doc, width);
    if (bg) s.bg = s.contentBg = bg;

    const total = heightOf(doc);
    const top = stackOf(doc.body);
    const groups = [];
    if (top) {
      const pending = [];
      collect(top, 0, groups, pending);
      if (pending.length && groups.length) groups[groups.length - 1].push(...pending);
    }
    if (groups.length < 2 || groups.length > MAX_SECTIONS) return { settings: s, rows: singleRow(clean), sections: 1 };

    doc.querySelectorAll('[data-me-measure]').forEach((n) => n.remove());
    const parts = buildParts(doc, groups).map((p) => (isDoc ? p : p.replace(/^[\s\S]*<body[^>]*>|<\/body>[\s\S]*$/gi, '')));

    const heights = await Promise.all(parts.map((p) => measure(isDoc ? p : `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="margin:0">${p}</body></html>`, width)));
    const sum = heights.reduce((a, b) => a + b, 0);
    if (Math.abs(sum - total) > Math.max(16, total * 0.015)) return { settings: s, rows: singleRow(clean), sections: 1 };

    return {
      settings: s,
      rows: parts.map((p) => createRow([1], [[createBlock('html', { code: p })]], { padding: '0px', gap: 0 })),
      sections: parts.length,
    };
  } catch {
    return { settings: s, rows: singleRow(code), sections: 1 };
  } finally {
    f.remove();
  }
}
