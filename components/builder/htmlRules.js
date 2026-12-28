const RULES = `.me-hide-desktop{display:none;mso-hide:all}
.me-mob-only{display:none;max-height:0;overflow:hidden;mso-hide:all}
@media only screen and (max-width:600px){.me-hide-mobile{display:none!important}.me-hide-desktop{display:block!important;max-height:none!important}.me-desk-only{display:none!important}.me-mob-only{display:block!important;max-height:none!important;overflow:visible!important}}`;

const SMALL_SCREEN = /max-(?:device-)?width\s*:\s*(\d+(?:\.\d+)?)px/i;

const MOB_MQ = 'only screen and (max-width:600px)';
const MOB_RULE = /\[data-me-m="([^"]+)"\]\{([^}]*)\}/g;

function mobileStyleEl(doc, create) {
  let st = doc.querySelector('style[data-me-mobile]');
  if (!st && create) {
    st = doc.createElement('style');
    st.setAttribute('data-me-mobile', '');
    if (doc.__meIsDoc && doc.head) doc.head.appendChild(st);
    else doc.body.prepend(st);
  }
  return st;
}

export function readMobileRules(doc) {
  const map = new Map();
  const st = doc && mobileStyleEl(doc, false);
  if (!st) return map;
  for (const m of st.textContent.matchAll(MOB_RULE)) {
    const decls = {};
    m[2].split(';').forEach((d) => {
      const i = d.indexOf(':');
      if (i > 0) decls[d.slice(0, i).trim()] = d.slice(i + 1).replace(/!important/i, '').trim();
    });
    map.set(m[1], decls);
  }
  return map;
}

function writeMobileRules(doc, map) {
  const st = mobileStyleEl(doc, true);
  const body = [...map].filter(([, d]) => Object.keys(d).length)
    .map(([id, d]) => `[data-me-m="${id}"]{${Object.entries(d).map(([k, v]) => `${k}:${v}!important`).join(';')}}`).join('');
  st.textContent = body ? `@media ${MOB_MQ}{${body}}` : '';
}

const stash = (el) => {
  if (el.hasAttribute('data-me-d')) return;
  el.setAttribute('data-me-d', JSON.stringify({ s: el.getAttribute('style'), w: el.getAttribute('width'), h: el.getAttribute('height') }));
};

export function restoreDesktop(el) {
  let d = null;
  try { d = JSON.parse(el.getAttribute('data-me-d')); } catch { d = null; }
  el.removeAttribute('data-me-d');
  if (!d) return;
  for (const [attr, v] of [['style', d.s], ['width', d.w], ['height', d.h]]) {
    if (v == null) el.removeAttribute(attr);
    else el.setAttribute(attr, v);
  }
}

function enterMobileInline(doc) {
  for (const [id, decls] of readMobileRules(doc)) {
    const el = doc.querySelector(`[data-me-m="${id}"]`);
    if (!el) continue;
    if (el.hasAttribute('data-me-d')) restoreDesktop(el);
    stash(el);
    for (const [k, v] of Object.entries(decls)) {
      el.style.setProperty(k, v);
      if ((k === 'width' || k === 'height') && el.hasAttribute(k) && /^\d+(\.\d+)?px$/.test(v)) el.setAttribute(k, String(parseFloat(v)));
    }
  }
}

function exitMobileInline(doc) {
  doc.querySelectorAll('[data-me-d]').forEach(restoreDesktop);
}

const LAYOUT = /^(width|height|max-width|min-width|max-height|min-height|padding|margin|text-align|border-radius|border-(top|bottom)-(left|right)-radius|object-fit|font-size|line-height|letter-spacing|gap|float|vertical-align)/;

const TRACK = (el) => !el.closest('[data-editor],[data-me-tools]') && el.tagName !== 'STYLE' && el.tagName !== 'SCRIPT';

export function snapshotDevice(doc) {
  if (!doc?.__meMobile || !doc.body) return null;
  const snap = new Map();
  doc.body.querySelectorAll('*').forEach((el) => {
    if (TRACK(el)) snap.set(el, { s: el.getAttribute('style'), w: el.getAttribute('width'), h: el.getAttribute('height') });
  });
  return snap;
}

export function finishDevice(doc, snap) {
  if (!snap || !doc) return;
  const scratch = doc.createElement('div');
  const decl = (txt) => { scratch.setAttribute('style', txt || ''); const o = {}; for (let i = 0; i < scratch.style.length; i++) { const k = scratch.style[i]; o[k] = scratch.style.getPropertyValue(k); } return o; };
  const map = readMobileRules(doc);
  let touched = false;
  for (const [el, old] of snap) {
    if (!el.isConnected) continue;
    const now = { s: el.getAttribute('style'), w: el.getAttribute('width'), h: el.getAttribute('height') };
    if (now.s === old.s && now.w === old.w && now.h === old.h) continue;
    const a = decl(old.s);
    const b = decl(now.s);
    const diff = {};
    const other = {};
    new Set([...Object.keys(a), ...Object.keys(b)]).forEach((k) => {
      if (a[k] === b[k]) return;
      const v = b[k] === undefined || b[k] === '' ? '' : b[k];
      if (LAYOUT.test(k)) diff[k] = v || 'initial';
      else other[k] = v;
    });
    if (Object.keys(other).length && el.hasAttribute('data-me-d')) {
      let d = null;
      try { d = JSON.parse(el.getAttribute('data-me-d')); } catch { d = null; }
      if (d) {
        scratch.setAttribute('style', d.s || '');
        Object.entries(other).forEach(([k, v]) => (v ? scratch.style.setProperty(k, v) : scratch.style.removeProperty(k)));
        d.s = scratch.getAttribute('style') || null;
        el.setAttribute('data-me-d', JSON.stringify(d));
      }
    }
    if (now.w !== old.w && !('width' in diff)) diff.width = now.w == null ? 'auto' : /^\d+(\.\d+)?$/.test(now.w) ? `${now.w}px` : now.w;
    if (now.h !== old.h && !('height' in diff)) diff.height = now.h == null ? 'auto' : /^\d+(\.\d+)?$/.test(now.h) ? `${now.h}px` : now.h;
    if (!Object.keys(diff).length) continue;
    if (!el.hasAttribute('data-me-d')) el.setAttribute('data-me-d', JSON.stringify(old));
    let id = el.getAttribute('data-me-m');
    if (!id) { id = Math.random().toString(36).slice(2, 9); el.setAttribute('data-me-m', id); }
    map.set(id, { ...(map.get(id) || {}), ...diff });
    touched = true;
  }
  if (touched) writeMobileRules(doc, map);
}

export function deviceEdit(doc, fn) {
  const snap = snapshotDevice(doc);
  fn();
  finishDevice(doc, snap);
}

export function clearMobile(doc, el) {
  const id = el?.getAttribute('data-me-m');
  if (!id) return false;
  const map = readMobileRules(doc);
  if (!map.has(id)) return false;
  map.delete(id);
  writeMobileRules(doc, map);
  if (el.hasAttribute('data-me-d')) restoreDesktop(el);
  return true;
}

export function hasMobileRule(doc, el) {
  const id = el?.getAttribute('data-me-m');
  return !!id && readMobileRules(doc).has(id);
}

export function applyDevice(doc, mobile) {
  if (!doc) return;
  if (doc.body) { if (mobile) enterMobileInline(doc); else exitMobileInline(doc); }
  doc.__meMobile = mobile;
  doc.body?.setAttribute('data-me-device', mobile ? 'mobile' : 'desktop');
  for (const sheet of doc.styleSheets) {
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of rules) {
      if (rule.type !== 4) continue;
      if (rule.__meOrig == null) rule.__meOrig = rule.media.mediaText;
      const m = rule.__meOrig.match(SMALL_SCREEN);
      const off = !mobile && m && Number(m[1]) < 1000;
      const want = off ? 'not all' : rule.__meOrig;
      if (rule.media.mediaText !== want) rule.media.mediaText = want;
    }
  }
}

export function ensureRules(doc) {
  if (!doc || doc.querySelector('style[data-me-rules]')) return;
  const st = doc.createElement('style');
  st.setAttribute('data-me-rules', '');
  st.textContent = RULES;
  if (doc.__meIsDoc && doc.head) doc.head.appendChild(st);
  else doc.body.prepend(st);
  applyDevice(doc, !!doc.__meMobile);
}

const LIB_KEY = 'rishab.imageLibrary';

export function libraryList() {
  try {
    return JSON.parse(localStorage.getItem(LIB_KEY)) || [];
  } catch {
    return [];
  }
}

export function libraryAdd(url, name) {
  if (!url || url.startsWith('data:')) return libraryList();
  const next = [{ url, name: name || url.split('/').pop().split('?')[0], at: Date.now() }, ...libraryList().filter((x) => x.url !== url)].slice(0, 200);
  localStorage.setItem(LIB_KEY, JSON.stringify(next));
  return next;
}

export function libraryRemove(url) {
  const next = libraryList().filter((x) => x.url !== url);
  localStorage.setItem(LIB_KEY, JSON.stringify(next));
  return next;
}
