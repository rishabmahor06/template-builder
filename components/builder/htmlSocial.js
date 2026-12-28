import { SOCIAL_BRANDS, SOCIAL_ICON_BASE } from './render.js';

const HREF = [
  ['facebook', /facebook\.com|fb\.com|fb\.me|m\.me\//i],
  ['x', /(^|\/\/|\.)(twitter|x)\.com/i],
  ['linkedin', /linkedin\.com|lnkd\.in/i],
  ['instagram', /instagram\.com|instagr\.am/i],
  ['youtube', /youtube\.com|youtu\.be/i],
  ['tiktok', /tiktok\.com/i],
  ['pinterest', /pinterest\.|pin\.it/i],
  ['whatsapp', /whatsapp\.com|wa\.me/i],
  ['telegram', /telegram\.|t\.me\//i],
  ['reddit', /reddit\.com/i],
  ['vimeo', /vimeo\.com/i],
  ['yelp', /yelp\./i],
  ['snapchat', /snapchat\.com/i],
  ['threads', /threads\.net/i],
  ['location', /maps\.google|google\.[a-z.]+\/maps|goo\.gl\/maps|maps\.app\.goo/i],
  ['google', /g\.page|google\.com/i],
  ['email', /^mailto:/i],
  ['phone', /^tel:/i],
];

const ASSET = [
  ['facebook', /facebook|\bfb\b/i], ['x', /twitter|x-twitter|[/_-]x[._-]|\bx\.png/i], ['linkedin', /linkedin/i], ['instagram', /instagram/i],
  ['youtube', /youtube/i], ['tiktok', /tiktok/i], ['pinterest', /pinterest/i], ['whatsapp', /whatsapp/i], ['telegram', /telegram/i],
  ['reddit', /reddit/i], ['vimeo', /vimeo/i], ['yelp', /yelp/i], ['snapchat', /snapchat/i], ['threads', /threads/i],
];

export function networkOf(a) {
  if (!a || a.tagName !== 'A') return null;
  const href = a.getAttribute('href') || '';
  for (const [k, re] of HREF) if (re.test(href)) return k;
  const img = a.querySelector('img');
  const hay = `${img?.getAttribute('src') || ''} ${img?.getAttribute('alt') || ''} ${a.getAttribute('title') || ''} ${a.getAttribute('aria-label') || ''}`;
  for (const [k, re] of ASSET) if (re.test(hay)) return k;
  return null;
}

const visualLink = (a) => !!a.querySelector('img') || (a.textContent || '').trim().length <= 3;

export function socialGroupOf(el) {
  if (!el) return null;
  const a = el.closest('a') || (el.querySelectorAll?.('a').length === 1 ? el.querySelector('a') : null);
  if (!a || !networkOf(a) || !visualLink(a)) return null;
  let n = a.parentElement;
  for (let d = 0; d < 8 && n && n.tagName !== 'BODY'; d++, n = n.parentElement) {
    const links = [...n.querySelectorAll('a')];
    const social = links.filter((x) => networkOf(x) && visualLink(x));
    if (social.length >= 2) return social.length === links.length ? n : null;
  }
  return null;
}

export function groupItems(group) {
  const links = [...group.querySelectorAll('a')];
  const items = [];
  links.forEach((a) => {
    let it = a;
    while (it.parentElement && it.parentElement !== group) it = it.parentElement;
    if (!items.some((x) => x.item === it)) items.push({ item: it, a, img: a.querySelector('img'), network: networkOf(a) || 'link' });
  });
  return items;
}

export const boxOf = (group) => (/^(TR|TBODY|THEAD)$/.test(group.tagName) ? group.closest('table') : group);

const opaque = (el) => {
  const cs = el.ownerDocument.defaultView.getComputedStyle(el);
  const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/);
  const a = m ? parseFloat(m[1].split(',')[3] ?? '1') : 0;
  return a > 0.05 || (el.getAttribute('bgcolor') || '').trim() !== '';
};

export function bgOf(entry) {
  const stop = entry.item.parentElement;
  for (let n = entry.img || entry.a; n && n !== stop; n = n.parentElement) {
    if (n !== entry.img && opaque(n)) return n;
  }
  return null;
}

const hexOf = (el) => {
  const attr = el.getAttribute('bgcolor');
  if (attr && /^#[0-9a-f]{6}$/i.test(attr) && !el.style.backgroundColor) return attr.toUpperCase();
  const m = el.ownerDocument.defaultView.getComputedStyle(el).backgroundColor.match(/\d+(\.\d+)?/g);
  if (!m) return null;
  return `#${m.slice(0, 3).map((x) => Math.round(Number(x)).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
};

const light = (hex) => {
  const n = parseInt((hex || '#000000').slice(1), 16);
  return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 160;
};

export function readGroup(group) {
  const items = groupItems(group);
  const first = items[0];
  const bg = first ? bgOf(first) : null;
  const win = group.ownerDocument.defaultView;
  let type = 'none';
  let size = Math.round(first?.img?.getBoundingClientRect().width || 32);
  if (bg) {
    const r = bg.getBoundingClientRect();
    const rad = parseFloat(win.getComputedStyle(bg).borderTopLeftRadius) || 0;
    type = rad >= Math.min(r.width, r.height) * 0.4 ? 'circle' : rad > 0 ? 'rounded' : 'square';
    size = Math.round(r.width);
  }
  const colors = items.map((e) => { const b = bgOf(e); return b ? hexOf(b) : null; }).filter(Boolean);
  const same = colors.length === items.length && colors.every((c) => c === colors[0]);
  const brand = colors.length === items.length && items.every((e, i) => colors[i] === (SOCIAL_BRANDS[e.network] || '').toUpperCase());
  let spacing = 8;
  if (items.length > 1) {
    const a = items[0].item.getBoundingClientRect();
    const b = items[1].item.getBoundingClientRect();
    const ia = (items[0].img || items[0].a).getBoundingClientRect();
    const ib = (items[1].img || items[1].a).getBoundingClientRect();
    spacing = Math.max(0, Math.round(b.top === a.top || Math.abs(b.top - a.top) < 4 ? ib.left - ia.right - (bg ? (size - ia.width) : 0) : 0));
  }
  return { items, type, size, spacing, color: brand ? 'brand' : same ? colors[0] : 'brand' };
}

const iconSrc = (network, variant) => `${SOCIAL_ICON_BASE}/${variant}/${SOCIAL_BRANDS[network] ? network : 'link'}.png`;

export function addItem(group, network, href, customIcon) {
  const items = groupItems(group);
  const tpl = items[items.length - 1];
  if (!tpl) return;
  const clone = tpl.item.cloneNode(true);
  const a = clone.tagName === 'A' ? clone : clone.querySelector('a');
  a.setAttribute('href', href);
  const img = a.querySelector('img');
  const bgEl = bgOf(tpl);
  if (img) {
    const variant = customIcon ? null : bgEl ? (light(hexOf(bgEl)) ? 'black' : 'white') : 'brand';
    img.setAttribute('src', customIcon || iconSrc(network, variant));
    img.setAttribute('alt', network);
    img.removeAttribute('srcset');
  } else {
    a.textContent = network.slice(0, 2).toUpperCase();
  }
  tpl.item.after(clone);
  if (bgEl && !customIcon) {
    const path = [];
    for (let n = bgEl; n && n !== tpl.item; n = n.parentElement) path.unshift([...n.parentElement.children].indexOf(n));
    let target = clone;
    for (const i of path) target = target?.children[i];
    const keepBrand = (hexOf(bgEl) || '') === (SOCIAL_BRANDS[tpl.network] || '').toUpperCase();
    if (target && keepBrand) {
      target.style.backgroundColor = SOCIAL_BRANDS[network] || hexOf(bgEl);
      if (target.hasAttribute('bgcolor')) target.setAttribute('bgcolor', SOCIAL_BRANDS[network] || hexOf(bgEl));
    }
  }
}

export function removeItem(group, index) {
  const items = groupItems(group);
  if (items.length <= 1) return;
  items[index]?.item.remove();
}

export function moveItem(group, from, to) {
  const items = groupItems(group);
  if (!items[from] || !items[to] || from === to) return;
  const node = items[from].item;
  const ref = items[to].item;
  if (from < to) ref.after(node);
  else ref.before(node);
}

export function setIcon(group, index, url) {
  const e = groupItems(group)[index];
  if (!e) return;
  if (e.img) {
    e.img.setAttribute('src', url);
    e.img.removeAttribute('srcset');
  } else {
    e.a.textContent = '';
    const img = e.a.ownerDocument.createElement('img');
    img.setAttribute('src', url);
    img.setAttribute('width', '20');
    img.setAttribute('height', '20');
    img.style.display = 'inline-block';
    img.style.verticalAlign = 'middle';
    e.a.appendChild(img);
  }
}

function ensureBg(e) {
  let bg = bgOf(e);
  if (bg) return bg;
  bg = e.a;
  bg.style.display = 'inline-block';
  bg.style.textAlign = 'center';
  return bg;
}

function retint(e, variant) {
  const src = e.img?.getAttribute('src') || '';
  if (!src.startsWith(SOCIAL_ICON_BASE)) return;
  e.img.setAttribute('src', iconSrc(e.network, variant));
}

export function applyLook(group, { type, color, size }) {
  groupItems(group).forEach((e) => {
    if (type === 'none') {
      retint(e, 'brand');
      const bg = bgOf(e);
      if (bg) {
        bg.style.backgroundColor = 'transparent';
        bg.removeAttribute('bgcolor');
        bg.style.borderRadius = '0';
      }
      if (e.img) {
        e.img.setAttribute('width', String(size));
        e.img.setAttribute('height', String(size));
        e.img.style.width = `${size}px`;
        e.img.style.height = `${size}px`;
      }
      return;
    }
    const bg = ensureBg(e);
    const fill = color === 'brand' ? SOCIAL_BRANDS[e.network] || '#4B5563' : color;
    bg.style.backgroundColor = fill;
    if (bg.hasAttribute('bgcolor')) bg.setAttribute('bgcolor', fill);
    retint(e, light(fill) ? 'black' : 'white');
    bg.style.borderRadius = type === 'circle' ? '50%' : type === 'rounded' ? `${Math.round(size * 0.25)}px` : '0';
    bg.style.width = `${size}px`;
    bg.style.height = `${size}px`;
    bg.style.lineHeight = `${size}px`;
    if (/^(TD|TH)$/.test(bg.tagName)) {
      bg.setAttribute('width', String(size));
      bg.setAttribute('height', String(size));
      bg.style.padding = '0';
      bg.setAttribute('align', 'center');
      bg.setAttribute('valign', 'middle');
    }
    if (e.img) {
      const g = Math.round(size * 0.55);
      e.img.setAttribute('width', String(g));
      e.img.setAttribute('height', String(g));
      e.img.style.width = `${g}px`;
      e.img.style.height = `${g}px`;
      e.img.style.verticalAlign = 'middle';
      e.img.style.display = 'inline-block';
    }
  });
}

export function applySpacing(group, spacing) {
  const half = `${Math.round(spacing / 2)}px`;
  groupItems(group).forEach(({ item }) => {
    if (/^(TD|TH)$/.test(item.tagName)) {
      item.style.paddingLeft = half;
      item.style.paddingRight = half;
    } else {
      item.style.marginLeft = half;
      item.style.marginRight = half;
      if (item.ownerDocument.defaultView.getComputedStyle(item).display === 'inline') item.style.display = 'inline-block';
    }
  });
}

export function applyAlign(group, align) {
  const box = boxOf(group);
  if (box.tagName === 'TABLE') {
    box.setAttribute('align', align);
    box.style.marginLeft = align === 'left' ? '0' : 'auto';
    box.style.marginRight = align === 'right' ? '0' : 'auto';
    const cell = box.parentElement;
    if (cell && /^(TD|TH)$/.test(cell.tagName)) {
      cell.setAttribute('align', align);
      cell.style.textAlign = align;
    }
  } else {
    box.style.textAlign = align;
  }
}

export function readAlign(group) {
  const box = boxOf(group);
  const attr = box.getAttribute('align');
  if (attr) return attr.toLowerCase();
  if (box.tagName === 'TABLE') {
    const cs = box.ownerDocument.defaultView.getComputedStyle(box);
    if (cs.marginLeft === cs.marginRight) return 'center';
    return parseFloat(cs.marginLeft) > parseFloat(cs.marginRight) ? 'right' : 'left';
  }
  const ta = box.ownerDocument.defaultView.getComputedStyle(box).textAlign;
  return ta === 'right' || ta === 'end' ? 'right' : ta === 'center' ? 'center' : 'left';
}
