import { createBlock, createRow } from './model.js';
import { SOCIAL_BRANDS, isHtmlDocument } from './render.js';
import { networkOf } from './htmlSocial.js';
import { applyDevice } from './htmlRules.js';

const META = /^(STYLE|SCRIPT|LINK|META|TITLE|BASE|NOSCRIPT|TEMPLATE|HEAD|XML)$/;
const INLINE_TAGS = /^(A|SPAN|B|STRONG|I|EM|U|S|STRIKE|FONT|SUP|SUB|SMALL|BIG|BR|MARK|ABBR|CODE|DEL|INS|Q|CITE|IMG|WBR|LABEL|TIME)$/;
const KEEP_ATTR = /^(href|target|style|src|alt|width|height|title|rel)$/i;
const DROP_CSS = /^(display|float|width|max-width|min-width|height|max-height|min-height|line-height|mso-[\w-]+|-webkit-[\w-]+|position|top|left|right|bottom|margin[\w-]*|padding[\w-]*)$/i;

const tick = () => new Promise((r) => setTimeout(r, 0));

function frame(width) {
  const f = document.createElement('iframe');
  f.setAttribute('sandbox', 'allow-same-origin');
  f.setAttribute('aria-hidden', 'true');
  f.tabIndex = -1;
  f.style.cssText = `position:fixed;left:-20000px;top:0;width:${width}px;height:900px;border:0;visibility:hidden;pointer-events:none`;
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
    setTimeout(finish, 8000);
    f.srcdoc = html;
  });
}

function waitImages(doc, ms) {
  const imgs = [...doc.images].filter((i) => !i.complete);
  if (!imgs.length) return Promise.resolve();
  return Promise.race([
    Promise.all(imgs.map((i) => new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }))),
    new Promise((r) => setTimeout(r, ms)),
  ]);
}

function sanitize(doc) {
  doc.querySelectorAll('script, base, meta[http-equiv="refresh" i]').forEach((n) => n.remove());
  doc.querySelectorAll('*').forEach((el) => {
    [...el.attributes].forEach((a) => {
      if (/^on/i.test(a.name)) el.removeAttribute(a.name);
      else if (/^(href|src|action|formaction)$/i.test(a.name) && /^\s*javascript:/i.test(a.value)) el.setAttribute(a.name, '#');
    });
  });
}

function rgba(c) {
  const m = String(c || '').match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const [r, g, b, a = 1] = m[1].split(',').map((x) => parseFloat(x));
  return { r, g, b, a };
}

function hex(c) {
  const v = rgba(c);
  if (!v || v.a < 0.5) return null;
  return `#${[v.r, v.g, v.b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

const px = (v) => Math.round(parseFloat(v) || 0);
const near = (a, b, t = 3) => Math.abs(a - b) <= t;
const quote = (f) => String(f || '').replace(/"/g, "'");

function makeCtx(doc, W, X0 = 0) {
  const win = doc.defaultView;
  const cache = new Map();
  const cs = (el) => {
    let v = cache.get(el);
    if (!v) {
      v = win.getComputedStyle(el);
      cache.set(el, v);
    }
    return v;
  };
  const rect = (el) => el.getBoundingClientRect();
  const visible = (el) => {
    if (META.test(el.tagName)) return false;
    const s = cs(el);
    if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) === 0) return false;
    const r = rect(el);
    return r.width > 1 && r.height > 1;
  };
  const ownBg = (el) => {
    const s = cs(el);
    const color = hex(s.backgroundColor);
    const m = (s.backgroundImage || '').match(/url\(["']?([^"')]+)["']?\)/);
    return color || m ? { color: color || '', image: m ? m[1] : '' } : null;
  };
  return { doc, win, W, X0, cs, rect, visible, ownBg };
}

function hasText(el) {
  return (el.textContent || '').replace(/[\s\u00a0\u200b\u200c\u034f]+/g, '').length > 0;
}

function contentRect(ctx, el) {
  const r = ctx.rect(el);
  const s = ctx.cs(el);
  const bt = parseFloat(s.borderTopWidth) || 0;
  const bb = parseFloat(s.borderBottomWidth) || 0;
  return {
    top: r.top + parseFloat(s.paddingTop) + bt,
    bottom: r.bottom - parseFloat(s.paddingBottom) - bb,
    left: r.left + parseFloat(s.paddingLeft),
    right: r.right - parseFloat(s.paddingRight),
  };
}

function blockAncestor(ctx, el) {
  for (let a = el.parentElement; a; a = a.parentElement) {
    const d = ctx.cs(a).display;
    if (!/^inline/.test(d) || d === 'inline-table') return a;
  }
  return el.ownerDocument.body;
}

function laneOf(ctx, el) {
  const r = contentRect(ctx, blockAncestor(ctx, el));
  return { left: r.left, right: r.right };
}

function inlineOnly(ctx, el) {
  for (const n of el.childNodes) {
    if (n.nodeType === 3 || n.nodeType === 8) continue;
    if (n.nodeType !== 1) return false;
    if (META.test(n.tagName)) continue;
    if (!ctx.visible(n) && n.tagName !== 'BR') continue;
    if (n.tagName === 'IMG') {
      if (ctx.rect(n).height > 48) return false;
      continue;
    }
    const d = ctx.cs(n).display;
    if (!INLINE_TAGS.test(n.tagName) && d !== 'inline') return false;
    if (d === 'block' || d === 'table' || d === 'flex' || d === 'list-item') return false;
    if (!inlineOnly(ctx, n)) return false;
  }
  return true;
}

function cleanCss(style) {
  return String(style || '').split(';').map((d) => d.trim()).filter((d) => {
    const k = d.split(':')[0].trim();
    return k && !DROP_CSS.test(k);
  }).join(';');
}

function cleanNode(ctx, src) {
  const out = src.cloneNode(true);
  const walk = (o, s) => {
    const oKids = [...o.childNodes];
    const sKids = [...s.childNodes];
    oKids.forEach((n, i) => {
      if (n.nodeType === 8) return n.remove();
      if (n.nodeType !== 1) return;
      const orig = sKids[i];
      if (META.test(n.tagName) || (orig && n.tagName !== 'BR' && !ctx.visible(orig) && n.tagName !== 'IMG')) return n.remove();
      [...n.attributes].forEach((a) => {
        if (!KEEP_ATTR.test(a.name)) n.removeAttribute(a.name);
      });
      if (n.hasAttribute('style')) {
        const c = cleanCss(n.getAttribute('style'));
        if (n.tagName === 'IMG') n.setAttribute('style', `${c ? `${c};` : ''}display:inline-block;vertical-align:middle;border:0`);
        else if (c) n.setAttribute('style', c.replace(/"/g, "'"));
        else n.removeAttribute('style');
      }
      if (n.tagName === 'A' && orig) {
        const color = hex(ctx.cs(orig).color);
        const deco = ctx.cs(orig).textDecorationLine;
        const st = n.getAttribute('style') || '';
        const add = [!/color\s*:/i.test(st) && color && `color:${color}`, !/text-decoration/i.test(st) && `text-decoration:${deco && deco !== 'none' ? 'underline' : 'none'}`].filter(Boolean).join(';');
        if (add) n.setAttribute('style', st ? `${st};${add}` : add);
        if (!n.getAttribute('target')) n.setAttribute('target', '_blank');
      }
      if (n.tagName === 'SPAN' && !n.attributes.length) n.replaceWith(...n.childNodes);
      else if (orig) walk(n, orig);
    });
  };
  walk(out, src);
  return out;
}

function textHtml(ctx, el) {
  const c = cleanNode(ctx, el);
  let html = el.tagName === 'A' ? `<a ${[...c.attributes].map((a) => `${a.name}="${a.value.replace(/"/g, '&quot;')}"`).join(' ')}>${c.innerHTML}</a>` : c.innerHTML;
  html = html.replace(/^(\s|&nbsp;)+|(\s|&nbsp;|<br\s*\/?>)+$/gi, '').replace(/\n\s*/g, ' ');
  const s = ctx.cs(el);
  if (s.fontStyle === 'italic') html = `<em>${html}</em>`;
  if (s.textTransform === 'uppercase') html = `<span style="text-transform:uppercase">${html}</span>`;
  if (parseFloat(s.letterSpacing)) html = `<span style="letter-spacing:${parseFloat(s.letterSpacing)}px">${html}</span>`;
  return html;
}

function typo(ctx, el) {
  const s = ctx.cs(el);
  const size = Math.round(parseFloat(s.fontSize) || 16);
  const lhv = s.lineHeight === 'normal' ? '' : Math.round(parseFloat(s.lineHeight));
  const align = ['left', 'center', 'right', 'justify'].includes(s.textAlign) ? s.textAlign : s.textAlign === 'start' || s.textAlign === '-webkit-left' ? 'left' : s.textAlign === '-webkit-center' ? 'center' : s.textAlign === '-webkit-right' ? 'right' : 'left';
  return {
    fontSize: size,
    lineHeight: lhv,
    color: hex(s.color) || '',
    weight: Number(s.fontWeight) || 400,
    align,
    fontFamily: quote(s.fontFamily),
  };
}

function textItem(ctx, el) {
  const t = typo(ctx, el);
  const tag = el.tagName;
  const hTag = /^H[1-6]$/.test(tag) ? tag.toLowerCase() : '';
  const level = hTag || (t.fontSize >= 32 ? 'h1' : t.fontSize >= 24 ? 'h2' : t.fontSize >= 20 && t.weight >= 600 ? 'h3' : '');
  const html = textHtml(ctx, el);
  if (!html) return null;
  const r = contentRect(ctx, el);
  const lane = el.tagName === 'A' || /^inline/.test(ctx.cs(el).display) ? laneOf(ctx, el) : { left: r.left, right: r.right };
  const props = { html, fontSize: t.fontSize, lineHeight: t.lineHeight, color: t.color, align: t.align, fontFamily: t.fontFamily, weight: t.weight, padding: '0px' };
  const block = level ? createBlock('heading', { ...props, level }) : createBlock('text', props);
  return { kind: 'block', block, el, top: r.top, bottom: r.bottom, ...lane };
}

function alignIn(r, lane) {
  const l = r.left - lane.left;
  const rr = lane.right - r.right;
  if (near(l, rr, 4)) return 'center';
  return l < rr ? 'left' : 'right';
}

function radiusOf(s) {
  const v = [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius].map((x) => (/%/.test(x) ? x.split(' ')[0] : String(px(x))));
  if (v.every((x) => x === '0')) return 0;
  return v.every((x) => x === v[0]) ? (/%/.test(v[0]) ? v[0] : Number(v[0])) : v.join(' ');
}

function imageItem(ctx, img, nested) {
  const r = ctx.rect(img);
  const lane = laneOf(ctx, img);
  const a = img.closest('a');
  const full = !nested && r.width >= lane.right - lane.left - 2;
  const props = {
    src: img.getAttribute('src') || '',
    alt: img.getAttribute('alt') || '',
    link: a?.getAttribute('href') || '',
    align: full ? 'center' : alignIn(r, lane),
    radius: radiusOf(ctx.cs(img)),
    padding: '0px',
    ...(full ? { width: 100 } : { width: Math.max(1, Math.round((r.width / (lane.right - lane.left)) * 100)), widthPx: Math.round(r.width) }),
  };
  return { kind: 'block', block: createBlock('image', props), el: img, top: r.top, bottom: r.bottom, ...lane };
}

function buttonOf(ctx, el) {
  const a = el.tagName === 'A' ? el : null;
  if (!a || !hasText(a) || a.querySelector('table,div,p,h1,h2,h3,h4,h5,h6')) return null;
  const text = (a.textContent || '').replace(/\s+/g, ' ').trim();
  if (!text || text.length > 60) return null;
  const ar = ctx.rect(a);
  let bgEl = null;
  for (let n = a, d = 0; n && d < 4; n = n.parentElement, d++) {
    const r = ctx.rect(n);
    if (d > 0 && (r.width > ar.width + 24 || r.height > ar.height + 24)) break;
    const bg = ctx.ownBg(n);
    const bw = parseFloat(ctx.cs(n).borderTopWidth) || 0;
    if ((bg && bg.color) || (bw > 0 && ctx.cs(n).borderTopStyle !== 'none')) {
      bgEl = n;
      break;
    }
  }
  if (!bgEl) return null;
  const br = ctx.rect(bgEl);
  if (br.height > 90 || br.width > ctx.W * 0.95) return null;
  const bs = ctx.cs(bgEl);
  const as = ctx.cs(a);
  const t = typo(ctx, a);
  const lane = laneOf(ctx, bgEl);
  const bg = hex(bs.backgroundColor) || '';
  const bwid = parseFloat(bs.borderTopWidth) || 0;
  const props = {
    text,
    link: a.getAttribute('href') || '',
    bg: bg || 'transparent',
    color: t.color,
    fontSize: t.fontSize,
    weight: t.weight,
    fontFamily: t.fontFamily,
    radius: radiusOf(bs),
    width: Math.round(br.width),
    height: Math.round(br.height),
    valign: 'middle',
    innerPadding: `0px ${px(as.paddingRight) || 12}px`,
    borderColor: bwid > 0 ? hex(bs.borderTopColor) || '' : '',
    align: alignIn(br, lane),
    padding: '0px',
  };
  return { kind: 'block', block: createBlock('button', props), el: bgEl, top: br.top, bottom: br.bottom, ...lane };
}

function socialOf(ctx, el) {
  if (hasText(el) && (el.textContent || '').replace(/\s+/g, '').length > 6) return null;
  const links = [...el.querySelectorAll('a')].filter((a) => ctx.visible(a) && a.querySelector('img'));
  if (links.length < 2) return null;
  const nets = links.map((a) => networkOf(a));
  if (nets.some((n) => !n)) return null;
  if (el.querySelectorAll('img').length !== links.length) return null;
  const rs = links.map((a) => ctx.rect(a));
  if (!rs.every((r, i) => i === 0 || near(r.top, rs[0].top, 6))) return null;
  const first = ctx.cs(links[0]);
  const bgs = links.map((a) => hex(ctx.cs(a).backgroundColor));
  const round = parseFloat(first.borderTopLeftRadius) >= rs[0].width * 0.4 || /50%/.test(first.borderTopLeftRadius);
  const filled = bgs.every(Boolean);
  const size = Math.round(filled ? rs[0].width : ctx.rect(links[0].querySelector('img')).width);
  const brand = filled && bgs.every((c, i) => c === String(SOCIAL_BRANDS[nets[i]] || '').toUpperCase());
  const one = filled && bgs.every((c) => c === bgs[0]) ? bgs[0] : '';
  const items = links.map((a, i) => ({
    network: nets[i],
    url: a.getAttribute('href') || '',
    ...(filled ? {} : { icon: a.querySelector('img').getAttribute('src') || '' }),
  }));
  const spacing = rs.length > 1 ? Math.max(0, Math.round(rs[1].left - rs[0].right)) : 12;
  const union = { left: Math.min(...rs.map((r) => r.left)), right: Math.max(...rs.map((r) => r.right)), top: Math.min(...rs.map((r) => r.top)), bottom: Math.max(...rs.map((r) => r.bottom)) };
  let holder = links[0].parentElement;
  while (holder && holder !== el && !links.every((a) => holder.contains(a))) holder = holder.parentElement;
  holder = holder || el;
  const lane = laneOf(ctx, links[0]);
  const box = contentRect(ctx, holder);
  const ln = { left: Math.min(lane.left, box.left), right: Math.max(lane.right, box.right) };
  const props = {
    items,
    type: filled ? (round ? 'circle' : parseFloat(first.borderTopLeftRadius) > 0 ? 'rounded' : 'square') : 'none',
    iconColor: filled ? (brand ? 'brand' : one || 'brand') : 'brand',
    size,
    spacing,
    align: alignIn(union, ln),
    padding: '0px',
    margin: '0px',
  };
  return { kind: 'block', block: createBlock('social', props), el: holder, top: union.top, bottom: union.bottom + Math.min(spacing, 8), ...ln };
}

function dividerOf(ctx, el, side) {
  const s = ctx.cs(el);
  const cap = side === 'top' ? 'Top' : 'Bottom';
  const w = parseFloat(s[`border${cap}Width`]) || 0;
  if (w < 1 || s[`border${cap}Style`] === 'none') return null;
  const color = hex(s[`border${cap}Color`]);
  if (!color) return null;
  const r = ctx.rect(el);
  if (r.width < ctx.W * 0.3) return null;
  const top = side === 'top' ? r.top : r.bottom - w;
  const block = createBlock('divider', { color, thickness: Math.round(w), style: ['dashed', 'dotted'].includes(s[`border${cap}Style`]) ? s[`border${cap}Style`] : 'solid', width: 100, widthUnit: '%', padding: '0px' });
  return { kind: 'block', block, el, top, bottom: top + w, left: r.left, right: r.right };
}

function fallbackItem(ctx, el) {
  const r = ctx.rect(el);
  const c = cleanNode(ctx, el);
  return { kind: 'block', block: createBlock('html', { code: el.tagName === 'TD' || el.tagName === 'TR' || el.tagName === 'TBODY' ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td>${c.innerHTML}</td></tr></table>` : c.outerHTML }), el, top: r.top, bottom: r.bottom, left: r.left, right: r.right };
}

function kidsOf(ctx, el) {
  return [...el.children].filter((c) => ctx.visible(c));
}

function meaningful(ctx, el) {
  if (el.tagName === 'IMG' || el.tagName === 'HR') return true;
  if (hasText(el)) return true;
  if ([...el.querySelectorAll('img')].some((i) => ctx.visible(i))) return true;
  if (el.querySelector('hr')) return true;
  const s = ctx.cs(el);
  if ((parseFloat(s.borderTopWidth) || 0) + (parseFloat(s.borderBottomWidth) || 0) > 0 && ctx.rect(el).width > ctx.W * 0.3) return true;
  return [...el.querySelectorAll('*')].some((d) => ctx.visible(d) && (parseFloat(ctx.cs(d).borderTopWidth) || 0) + (parseFloat(ctx.cs(d).borderBottomWidth) || 0) > 0 && ctx.rect(d).width > ctx.W * 0.3);
}

function layoutOf(ctx, kids) {
  if (kids.length < 2) return 'single';
  const rs = kids.map((k) => ctx.rect(k));
  const stacked = rs.every((r, i) => i === 0 || r.top >= rs[i - 1].bottom - 2);
  if (stacked) return 'stack';
  const order = rs.map((r, i) => i).sort((a, b) => rs[a].left - rs[b].left);
  const side = order.every((k, j) => j === 0 || rs[k].left >= rs[order[j - 1]].right - 2);
  const overlap = rs.every((r) => Math.min(r.bottom, rs[0].bottom) - Math.max(r.top, rs[0].top) > 0);
  if (side && overlap) return 'side';
  const rows = [];
  for (const k of kids) {
    const r = ctx.rect(k);
    const last = rows[rows.length - 1];
    if (last && r.top < last.bottom - 2) {
      last.kids.push(k);
      last.bottom = Math.max(last.bottom, r.bottom);
    } else rows.push({ kids: [k], top: r.top, bottom: r.bottom });
  }
  return rows.length > 1 && rows.length < kids.length ? { rows } : 'mixed';
}

function walk(ctx, el, out, nested, stats) {
  stats.n++;
  if (el.tagName === 'IMG') {
    out.push(imageItem(ctx, el, nested));
    return;
  }
  if (el.tagName === 'HR') {
    const r = ctx.rect(el);
    const color = hex(ctx.cs(el).borderTopColor) || hex(ctx.cs(el).backgroundColor) || '#DCDFE4';
    out.push({ kind: 'block', block: createBlock('divider', { color, thickness: Math.max(1, Math.round(r.height)), width: 100, padding: '0px' }), el, top: r.top, bottom: r.bottom, left: r.left, right: r.right });
    return;
  }
  const btn = buttonOf(ctx, el);
  if (btn) {
    out.push(btn);
    return;
  }
  const soc = socialOf(ctx, el);
  if (soc) {
    out.push(soc);
    return;
  }
  if (el.tagName === 'UL' || el.tagName === 'OL') {
    const it = textItem(ctx, el);
    if (it) {
      it.block.props.html = `<${el.tagName.toLowerCase()} style="margin:0;padding-left:24px">${cleanNode(ctx, el).innerHTML}</${el.tagName.toLowerCase()}>`;
      out.push(it);
    }
    return;
  }
  const s = ctx.cs(el);
  if (hasText(el) && inlineOnly(ctx, el)) {
    const lone = [...el.children].filter((c) => ctx.visible(c));
    if (lone.length === 1 && lone[0].tagName === 'A' && !hasText({ textContent: [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('') })) {
      const b = buttonOf(ctx, lone[0]);
      if (b) {
        out.push(b);
        return;
      }
    }
    const top = dividerOf(ctx, el, 'top');
    if (top && el.tagName !== 'A') out.push(top);
    const it = textItem(ctx, el);
    if (it) out.push(it);
    const bot = dividerOf(ctx, el, 'bottom');
    if (bot && el.tagName !== 'A') out.push(bot);
    return;
  }
  const kids = kidsOf(ctx, el).filter((k) => meaningful(ctx, k));
  const topD = dividerOf(ctx, el, 'top');
  const botD = dividerOf(ctx, el, 'bottom');
  const sides = ['Left', 'Right'].every((k) => (parseFloat(s[`border${k}Width`]) || 0) > 0);
  if (topD && !sides) out.push(topD);
  const lay = layoutOf(ctx, kids);
  if (lay === 'single' || lay === 'stack') kids.forEach((k) => walk(ctx, k, out, nested, stats));
  else if (lay === 'side') {
    if (nested) out.push(fallbackItem(ctx, el));
    else {
      const cols = kids.map((k) => {
        const items = [];
        walk(ctx, k, items, true, stats);
        return { el: k, items, rect: contentRect(ctx, k), valign: ctx.cs(k).verticalAlign };
      }).filter((c) => c.items.length);
      if (cols.length === 1) out.push(...cols[0].items);
      else if (cols.length) {
        const top = Math.min(...cols.map((c) => Math.min(c.rect.top, ...c.items.map((i) => i.top))));
        const bottom = Math.max(...cols.map((c) => Math.max(c.rect.bottom, ...c.items.map((i) => i.bottom))));
        out.push({ kind: 'cols', el, cols, top, bottom, left: Math.min(...cols.map((c) => c.rect.left)), right: Math.max(...cols.map((c) => c.rect.right)) });
      }
    }
  } else if (lay.rows) {
    lay.rows.forEach((row) => {
      if (row.kids.length === 1) walk(ctx, row.kids[0], out, nested, stats);
      else {
        const fake = { rows: row.kids };
        if (nested) row.kids.forEach((k) => walk(ctx, k, out, nested, stats));
        else {
          const cols = fake.rows.map((k) => {
            const items = [];
            walk(ctx, k, items, true, stats);
            return { el: k, items, rect: contentRect(ctx, k), valign: ctx.cs(k).verticalAlign };
          }).filter((c) => c.items.length);
          if (cols.length === 1) out.push(...cols[0].items);
          else if (cols.length) out.push({ kind: 'cols', el, cols, top: Math.min(...cols.map((c) => c.rect.top)), bottom: Math.max(...cols.map((c) => c.rect.bottom)), left: Math.min(...cols.map((c) => c.rect.left)), right: Math.max(...cols.map((c) => c.rect.right)) });
        }
      }
    });
  } else out.push(fallbackItem(ctx, el));
  if (botD && !sides) out.push(botD);
}

function bgChain(ctx, el) {
  let card = null;
  let outer = null;
  for (let a = el; a && a !== ctx.doc.documentElement; a = a.parentElement) {
    const bg = ctx.ownBg(a);
    if (!bg) continue;
    const r = ctx.rect(a);
    if (r.width >= ctx.W - 4) {
      outer = { el: a, ...bg, rect: r };
      break;
    }
    if (!card) card = { el: a, ...bg, rect: r, cs: ctx.cs(a) };
  }
  return { card, outer };
}

function attachBg(ctx, it) {
  const { card, outer } = bgChain(ctx, it.block?.type === 'button' ? it.el.parentElement : it.el);
  it.card = card;
  it.outer = outer;
}

function spacer(h) {
  return createBlock('spacer', { height: Math.max(1, Math.round(h)) });
}

function stackBlocks(items, startTop) {
  const out = [];
  let y = startTop;
  items.forEach((it) => {
    const gap = it.top - y;
    if (gap >= 1 && y !== null) out.push(spacer(gap));
    out.push(...(it.kind === 'cols' ? [] : [it.block]));
    y = Math.max(y ?? it.bottom, it.bottom);
  });
  return { blocks: out, bottom: y };
}

function sameBg(a, b) {
  return (a?.el || null) === (b?.el || null);
}

function groupRows(items) {
  const groups = [];
  for (const it of items) {
    const g = groups[groups.length - 1];
    const fits = g && it.kind !== 'cols' && g.items[0].kind !== 'cols' && sameBg(g.outer, it.outer) && sameBg(g.card, it.card) && near(g.left, it.left, 3) && near(g.right, it.right, 3);
    if (fits) {
      g.items.push(it);
      g.bottom = Math.max(g.bottom, it.bottom);
    } else groups.push({ items: [it], outer: it.outer, card: it.card, left: it.left, right: it.right, top: it.top, bottom: it.bottom });
  }
  return groups;
}

function colLayout(cols, gap) {
  const n = cols.length;
  return cols.map((c, i) => Math.max(1, Math.round(c.rect.right - c.rect.left + (i > 0 ? gap / 2 : 0) + (i < n - 1 ? gap / 2 : 0))));
}

function buildRows(ctx, items, contentBg, docTop, docBottom) {
  items.forEach((it) => attachBg(ctx, it));
  const groups = groupRows(items);
  const bounds = [docTop];
  for (let i = 1; i < groups.length; i++) {
    const a = groups[i - 1];
    const b = groups[i];
    let y = a.bottom;
    const bt = b.card && !sameBg(a.card, b.card) ? b.card.rect.top : b.outer && !sameBg(a.outer, b.outer) ? b.outer.rect.top : null;
    const ab = a.card && !sameBg(a.card, b.card) ? a.card.rect.bottom : a.outer && !sameBg(a.outer, b.outer) ? a.outer.rect.bottom : null;
    if (bt !== null && bt >= a.bottom - 1 && bt <= b.top + 1) y = bt;
    else if (ab !== null && ab >= a.bottom - 1 && ab <= b.top + 1) y = ab;
    bounds.push(Math.min(Math.max(y, a.bottom), b.top));
  }
  bounds.push(Math.max(docBottom, groups.length ? groups[groups.length - 1].bottom : docBottom));

  const cardRows = new Map();
  groups.forEach((g) => g.card && cardRows.set(g.card.el, (cardRows.get(g.card.el) || 0) + 1));

  return groups.map((g, i) => {
    const top = bounds[i];
    const bottom = bounds[i + 1];
    const bgColor = g.outer?.color || '';
    const style = {
      bg: bgColor && bgColor !== contentBg ? bgColor : '',
      bgImage: g.outer?.image || '',
      gap: 0,
      valign: 'top',
      innerPadding: '0px',
    };
    let laneL = g.left;
    let laneR = g.right;
    let innerTop = 0;
    let innerBottom = 0;
    if (g.card) {
      const c = g.card.rect;
      const ct = Math.max(top, Math.min(c.top, g.top));
      const cb = Math.min(bottom, Math.max(c.bottom, g.bottom));
      innerTop = Math.max(0, Math.round(g.top - ct));
      innerBottom = Math.max(0, Math.round(cb - g.bottom));
      style.cardBg = g.card.color || '';
      if (cardRows.get(g.card.el) === 1) {
        const r = parseFloat(g.card.cs.borderTopLeftRadius) || 0;
        style.radius = Math.round(r);
      }
      const bw = parseFloat(g.card.cs.borderLeftWidth) || 0;
      if (bw > 0 && g.card.cs.borderLeftStyle !== 'none') {
        style.borderWidth = Math.round(bw);
        style.borderColor = hex(g.card.cs.borderLeftColor) || '#DFE3E8';
      }
      style.padding = `${Math.max(0, Math.round(ct - top))}px ${Math.max(0, Math.round(ctx.X0 + ctx.W - c.right))}px ${Math.max(0, Math.round(bottom - cb))}px ${Math.max(0, Math.round(c.left - ctx.X0))}px`;
      style.innerPadding = `${innerTop}px ${Math.max(0, Math.round(c.right - laneR))}px ${innerBottom}px ${Math.max(0, Math.round(laneL - c.left))}px`;
    } else {
      style.padding = `${Math.max(0, Math.round(g.top - top))}px ${Math.max(0, Math.round(ctx.X0 + ctx.W - laneR))}px ${Math.max(0, Math.round(bottom - g.bottom))}px ${Math.max(0, Math.round(laneL - ctx.X0))}px`;
    }

    const first = g.items[0];
    if (first.kind === 'cols') {
      const cols = first.cols;
      const gaps = cols.slice(1).map((c, k) => c.rect.left - cols[k].rect.right);
      style.gap = gaps.length ? Math.max(0, Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length)) : 0;
      const ws = colLayout(cols, style.gap);
      const va = cols.map((c) => c.valign).find((v) => ['middle', 'bottom'].includes(v)) || 'top';
      style.valign = va;
      cols.forEach((c) => c.items.forEach((it) => {
        const b = it.block;
        if (!b || (b.type !== 'text' && b.type !== 'heading')) return;
        const lineH = Number(b.props.lineHeight) || b.props.fontSize * 1.3;
        const plain = (it.el.textContent || '').replace(/\s+/g, ' ').trim();
        if (it.bottom - it.top <= lineH * 1.4 && plain.length <= 40) b.props.html = `<span style="white-space:nowrap">${b.props.html}</span>`;
      }));
      const blocks = cols.map((c) => {
        const sorted = [...c.items].sort((a, b) => a.top - b.top);
        const startY = va === 'top' ? c.rect.top : sorted[0]?.top ?? c.rect.top;
        return stackBlocks(sorted, startY).blocks;
      });
      return createRow(ws, blocks, style);
    }
    const { blocks } = stackBlocks(g.items, g.top);
    return createRow([1], [blocks], style);
  });
}

function fontsFrom(code) {
  const out = [];
  for (const m of code.matchAll(/https:\/\/fonts\.googleapis\.com\/css2?\?[^"'\s)]+/gi)) {
    const url = m[0].replace(/&amp;/g, '&');
    const fam = (url.match(/family=([^&]+)/) || [])[1];
    if (!fam) continue;
    fam.split('|').forEach((f) => {
      const name = decodeURIComponent(f.split(':')[0].replace(/\+/g, ' '));
      if (name && !out.some((x) => x.name.toLowerCase() === name.toLowerCase())) out.push({ name, url });
    });
  }
  return out;
}

function previewTextOf(doc) {
  const el = doc.querySelector('.preheader, [me-preview], .preview-text, .preheader-text');
  return el ? (el.textContent || '').replace(/[\s\u00a0\u200b\u200c\u034f]+/g, ' ').trim() : '';
}

function topFont(items) {
  const count = new Map();
  items.forEach((it) => {
    const f = it.block?.props?.fontFamily;
    if (f) count.set(f, (count.get(f) || 0) + (it.bottom - it.top));
  });
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}

function flatten(items) {
  return items.flatMap((it) => (it.kind === 'cols' ? [it, ...it.cols.flatMap((c) => c.items)] : [it]));
}

const FRAME = 1000;

function mainBox(doc) {
  let best = null;
  for (const el of doc.body.querySelectorAll('table,div,center,section,main,article')) {
    const r = el.getBoundingClientRect();
    if (r.width < 300 || r.width > FRAME - 60 || r.height < 40) continue;
    if (!best || r.height > best.h + 2 || (near(r.height, best.h, 2) && r.width > best.w)) best = { w: r.width, h: r.height, x: r.left };
  }
  return best;
}

export async function convertHtml(code, settings, width, onProgress = () => {}) {
  const f = frame(FRAME);
  try {
    onProgress('Loading HTML…', 5);
    const isDoc = isHtmlDocument(code);
    const source = isDoc ? code : `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="margin:0">${code}</body></html>`;
    const doc = await load(f, source);
    if (!doc?.body) return null;
    sanitize(doc);
    doc.__meIsDoc = true;
    applyDevice(doc, false);
    const st = doc.createElement('style');
    st.textContent = 'html,body{height:auto!important;min-height:0!important}';
    (doc.head || doc.documentElement).appendChild(st);
    onProgress('Loading images…', 15);
    await waitImages(doc, 10000);
    if (doc.fonts?.ready) await Promise.race([doc.fonts.ready, new Promise((r) => setTimeout(r, 3000))]);
    await tick();

    onProgress('Reading layout…', 35);
    const box = mainBox(doc);
    const W = box ? Math.round(box.w) : Math.min(width, FRAME);
    const X0 = box ? box.x : (FRAME - W) / 2;
    const ctx = makeCtx(doc, W, X0);
    const stats = { n: 0 };
    const items = [];
    walk(ctx, doc.body, items, false, stats);
    await tick();
    if (!items.length) return null;
    items.sort((a, b) => a.top - b.top);

    onProgress('Building blocks…', 70);
    const bodyBg = hex(ctx.cs(doc.body).backgroundColor) || hex(ctx.cs(doc.documentElement).backgroundColor) || '';
    items.forEach((it) => attachBg(ctx, it));
    const weight = new Map();
    items.forEach((it) => {
      const c = it.outer?.color || bodyBg || '#FFFFFF';
      weight.set(c, (weight.get(c) || 0) + (it.bottom - it.top));
    });
    const contentBg = [...weight.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '#FFFFFF';
        const docBottom = Math.max(...items.map((i) => i.bottom));
    const rows = buildRows(ctx, items, contentBg, 0, docBottom);
    const fonts = fontsFrom(code);
    const main = topFont(flatten(items));
    const s = {
      ...settings,
      width: W,
      bg: bodyBg || contentBg,
      contentBg,
      border: false,
      spacing: { ...settings.spacing, margin: [0, 0, 0, 0], padding: [0, 0, 0, 0] },
      previewText: previewTextOf(doc) || settings.previewText || '',
      customFonts: [...(settings.customFonts || []), ...fonts.filter((x) => !(settings.customFonts || []).some((c) => c.name.toLowerCase() === x.name.toLowerCase()))],
      ...(main ? { body: { ...settings.body, font: main } } : {}),
    };
    onProgress('Done', 100);
    return { settings: s, rows, sections: rows.length, blocks: flatten(items).length };
  } finally {
    f.remove();
  }
}
