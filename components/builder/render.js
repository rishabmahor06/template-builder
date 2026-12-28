// Single owner of how blocks/rows/templates look. The canvas and the exported
// HTML both use these functions, so what you see is what gets exported.
import { HEADINGS, MOBILE_SKIP, hasMobile, mobileBlock, mobileRow } from './model.js';

export const esc = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const or = (v, d) => (v === '' || v == null ? d : v);
/** Line heights below 4 are multipliers (older designs), otherwise px. */
const lh = (v) => (v === '' || v == null ? '' : Number(v) < 4 ? String(v) : `${v}px`);

export function cssToObj(css) {
  const o = {};
  for (const part of css.split(';')) {
    const i = part.indexOf(':');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (!k) continue;
    o[k.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = part.slice(i + 1).trim();
  }
  return o;
}

/** CSS declarations for a typography object (see model.js typo()). */
function typoCss(t, { align = true } = {}) {
  return [
    `font-family:${t.font}`,
    `font-weight:${t.weight}`,
    `font-size:${t.size}px`,
    lh(t.lineHeight) && `line-height:${lh(t.lineHeight)}`,
    t.letterSpacing !== '' && t.letterSpacing != null && `letter-spacing:${t.letterSpacing}px`,
    align && t.align && `text-align:${t.align}`,
    t.transform && t.transform !== 'none' && `text-transform:${t.transform}`,
    t.underline && 'text-decoration:underline',
    `color:${t.color}`,
  ].filter(Boolean);
}

const withMobile = (t, m, mobile) => (mobile ? { ...t, size: or(m.size, t.size), lineHeight: or(m.lineHeight, t.lineHeight), letterSpacing: or(m.letterSpacing, t.letterSpacing), align: or(m.align, t.align) } : t);

/** Effective typography of a text or heading block: template settings, then block overrides, then mobile overrides. */
function blockTypo(b, s, mobile) {
  const p = b.props;
  const h = b.type === 'heading';
  const base = h ? s.headings[p.level] ?? s.headings.h2 : s.body;
  const t = { ...base, font: or(p.fontFamily, base.font), size: or(p.fontSize, base.size), color: or(p.color, base.color), align: or(p.align, base.align), lineHeight: or(p.lineHeight, base.lineHeight), weight: or(p.weight, base.weight) };
  return withMobile(t, h ? s.mobile.headings[p.level] ?? {} : s.mobile.body, mobile && s.responsive);
}

export function textBoxStyle(p) {
  const w = Number(p.boxWidth) || 0;
  if (w <= 0) return null;
  const unit = p.boxWidthUnit === 'px' ? 'px' : '%';
  const val = unit === '%' ? Math.min(100, w) : w;
  return { maxWidth: `${val}${unit}`, marginLeft: p.boxAlign === 'left' || !p.boxAlign ? 0 : 'auto', marginRight: p.boxAlign === 'right' ? 0 : 'auto' };
}

function textBox(p) {
  const w = Number(p.boxWidth) || 0;
  if (w <= 0) return ['margin:0'];
  const unit = p.boxWidthUnit === 'px' ? 'px' : '%';
  const val = unit === '%' ? Math.min(100, w) : w;
  const m = p.boxAlign === 'center' ? '0 auto' : p.boxAlign === 'right' ? '0 0 0 auto' : '0 auto 0 0';
  return [`max-width:${val}${unit}`, 'box-sizing:border-box', `margin:${m}`];
}

export function textCss(b, s, mobile = false, box = true) {
  return [...typoCss(blockTypo(b, s, mobile)), `padding:${b.props.padding || '0'}`, ...(box ? textBox(b.props) : ['margin:0']), 'word-break:break-word'].join(';');
}

export const isHtmlDocument = (code) => /<html[\s>]/i.test(code || '');

/**
 * A pasted email is a whole document. Inside our email it can only contribute its
 * head styles (moved to our <head>) and its body (wrapped in a div carrying the body's styles).
 */
export function splitHtmlDocument(code) {
  if (!isHtmlDocument(code)) return { head: '', body: code };
  const head = (code.match(/<head[^>]*>([\s\S]*?)<\/head>/i) || [])[1] || '';
  const headParts = head.match(/<style[\s\S]*?<\/style>|<!--\[if[\s\S]*?<!\[endif\]-->/gi) || [];
  const bm = code.match(/<body([^>]*)>([\s\S]*)<\/body>/i);
  const attrs = bm?.[1] || '';
  const style = (attrs.match(/style\s*=\s*"([^"]*)"/i) || [])[1] || '';
  const bg = (attrs.match(/bgcolor\s*=\s*"([^"]*)"/i) || [])[1];
  const bodyStyle = [style, bg ? `background-color:${bg}` : ''].filter(Boolean).join(';');
  return { head: headParts.join('\n'), body: `<div style="${bodyStyle}">${bm ? bm[2] : code}</div>` };
}

const FIT_TAGS = /<(table|img|div|center|video)\b([^>]*?)(\/?)>/gi;
export function fitHtml(html) {
  return `<div style="max-width:100%;overflow:hidden">${String(html).replace(FIT_TAGS, (m, tag, attrs, self) => {
    if (/max-width\s*:/i.test(attrs) && !/min-width\s*:/i.test(attrs)) return m;
    const extra = tag.toLowerCase() === 'img' && !/style\s*=\s*["'][^"']*height\s*:/i.test(attrs) && !/\sheight\s*=/i.test(attrs) ? 'max-width:100%;height:auto' : 'max-width:100%';
    const st = attrs.match(/\sstyle\s*=\s*(["'])([\s\S]*?)\1/i);
    if (st) {
      const body = st[2].replace(/min-width\s*:\s*[^;]+;?/gi, '').trim().replace(/;?\s*$/, ';').replace(/^;$/, '');
      return `<${tag}${attrs.replace(st[0], ` style=${st[1]}${body}${extra}${st[1]}`)}${self}>`;
    }
    return `<${tag}${attrs} style="${extra}"${self}>`;
  })}</div>`;
}

export function youtubeId(url) {
  const m = String(url || '').match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export const SOCIAL_ICON_BASE = typeof window !== 'undefined' ? `${window.location.origin}/social-icons` : '/social-icons';
export const SOCIAL_BRANDS = {
  facebook: '#1877F2', x: '#000000', linkedin: '#0A66C2', instagram: '#E4405F', youtube: '#FF0000', tiktok: '#000000',
  pinterest: '#E60023', whatsapp: '#25D366', website: '#4B5563', email: '#16A34A', google: '#EA4335', location: '#16A34A',
  phone: '#16A34A', reddit: '#FF4500', telegram: '#26A5E4', vimeo: '#1AB7EA', yelp: '#D32323', link: '#16A34A', threads: '#000000', snapchat: '#FFC400',
};
export const SOCIAL_NETWORKS = Object.keys(SOCIAL_BRANDS);

const isLight = (hex) => {
  const m = /^#?([0-9a-f]{6})/i.exec(hex || '');
  if (!m) return false;
  const n = parseInt(m[1], 16);
  return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 160;
};

export function socialView(p) {
  const type = p.type || (p.style === 'plain' ? 'none' : 'circle');
  const custom = p.iconColor !== undefined ? (p.iconColor === 'brand' ? null : p.iconColor) : p.bg || null;
  return { type, custom, size: Number(p.size) || 34, spacing: Number(p.spacing ?? 8) };
}

/** Button using the template's Button settings, with optional per-button overrides. radius is [tl, tr, bl, br]. */
function buttonHtml(s, o, mobile) {
  const B = s.button;
  const t = { ...B, color: or(o.color, B.color), size: or(o.fontSize, B.size), weight: or(o.weight, B.weight), font: or(o.fontFamily, B.font) };
  const bg = or(o.bg, B.bg) || 'transparent';
  const radius = o.radius !== '' && o.radius != null ? cornerCss(o.radius) : `${B.radius[0]}px ${B.radius[1]}px ${B.radius[3]}px ${B.radius[2]}px`;
  const bw = B.borderWidth;
  const borderColor = or(o.borderColor, B.borderColor);
  const border = borderColor && bw.some((w) => w > 0) ? `border-style:${B.borderStyle};border-color:${borderColor};border-width:${bw.map((w) => `${w}px`).join(' ')};` : '';
  const align = or(o.align, B.align) || 'center';
  const full = o.fullWidth || (mobile && s.responsive && s.mobile.buttonFull);
  const w = !full && Number(o.width) > 0 ? Number(o.width) : 0;
  const h = Number(o.height) > 0 ? Number(o.height) : 0;
  const va = ['top', 'middle', 'bottom'].includes(o.valign) ? o.valign : 'middle';
  const pad = or(o.innerPadding, B.padding);
  const pp = String(pad || '').trim().split(/\s+/).filter(Boolean);
  const padX = pp.length > 1 ? `${pp[1]} ${pp[3] ?? pp[1]}` : `${pp[0] || '0'} ${pp[0] || '0'}`;
  const [pr, pl] = padX.split(' ');
  const aPad = h ? `${va === 'top' ? '8px' : '0'} ${pr} ${va === 'bottom' ? '8px' : '0'} ${pl}` : pad;
  const block = full || align === 'justify' || w;
  const tw = full || align === 'justify' ? ' width="100%"' : w ? ` width="${w}"` : '';
  const tws = w ? ` style="width:${w}px;max-width:100%"` : '';
  const tdSize = `${w ? `width:${w}px;` : ''}${h ? `height:${h}px;` : ''}`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="${align === 'justify' ? 'center' : align}" style="padding:${o.padding}">` +
    `<table class="me-btn-t" role="presentation" cellpadding="0" cellspacing="0" border="0"${tw}${tws}><tr>` +
    `<td align="center"${h ? ` height="${h}" valign="${va}"` : ''} bgcolor="${bg}" style="${tdSize}border-radius:${radius};background:${bg};${border}">` +
    `<a class="me-btn-a" href="${esc(o.link)}" target="_blank" style="display:${block ? 'block' : 'inline-block'};padding:${aPad};${typoCss(t, { align: false }).join(';')};${t.underline ? '' : 'text-decoration:none;'}text-align:center;border-radius:${radius}">${esc(o.text)}</a>` +
    `</td></tr></table></td></tr></table>`;
}

function countdown(end) {
  const diff = Math.max(0, new Date(end).getTime() - Date.now()) / 1000;
  return [
    [Math.floor(diff / 86400), 'Days'],
    [Math.floor((diff % 86400) / 3600), 'Hours'],
    [Math.floor((diff % 3600) / 60), 'Minutes'],
    [Math.floor(diff % 60), 'Seconds'],
  ];
}

const FF = 'font-family:Arial,Helvetica,sans-serif;';
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad2 = (n) => String(n).padStart(2, '0');
const plainLen = (h) => String(h).replace(/&ndash;/g, '-').length;

function centerTable(p, tds) {
  return `<div style="padding:${p.padding}"><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="${p.align}" style="margin:${p.align === 'center' ? '0 auto' : '0'};border-collapse:separate"><tr>${tds}</tr></table></div>`;
}

function labelHtml(p, l) {
  return p.labels === false ? '' : `<div style="${FF}font-size:11px;color:${p.labelColor};padding-top:5px;text-transform:uppercase;letter-spacing:1px">${l}</div>`;
}

const CONDENSED = "font-family:'Oswald','Bebas Neue',Impact,'Arial Narrow Bold','Arial Narrow',Arial,sans-serif;";

function shade(hex, f) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return 'rgba(0,0,0,0.35)';
  const n = parseInt(m[1], 16);
  const c = (x) => Math.max(0, Math.min(255, Math.round(x * f)));
  return `#${[c(n >> 16), c((n >> 8) & 255), c(n & 255)].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

function cellBox(p, kind, v) {
  const n = plainLen(v);
  if (kind === 'flipcard') {
    const fs = n <= 2 ? 64 : n <= 4 ? 46 : 34;
    const tab = `<td valign="middle" style="padding:0;font-size:0;line-height:0"><div style="width:5px;height:16px;background:${shade(p.bg, 0.72)};font-size:0;line-height:0">&nbsp;</div></td>`;
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr>${tab}<td align="center" valign="middle" style="background-color:${p.bg};background-image:linear-gradient(rgba(255,255,255,0.06) 49%,${shade(p.bg, 0.72)} 49%,${shade(p.bg, 0.72)} 51%,rgba(0,0,0,0.06) 51%);border-radius:10px;height:96px;min-width:80px;padding:0 10px;${CONDENSED}font-size:${fs}px;font-weight:700;color:${p.color};line-height:96px;white-space:nowrap;text-align:center">${v}</td>${tab}</tr></table>`;
  }
  if (kind === 'circles') {
    const size = 72;
    const fs = n <= 3 ? 24 : n <= 6 ? 17 : 12;
    return `<div style="width:${size}px;height:${size}px;line-height:${size}px;border-radius:50%;background:${p.bg};color:${p.color};${FF}font-size:${fs}px;font-weight:700;text-align:center;white-space:nowrap">${v}</div>`;
  }
  if (kind === 'outline') {
    return `<div style="border:2px solid ${p.bg};color:${p.bg};${FF}font-size:26px;font-weight:700;border-radius:8px;padding:8px 12px;min-width:40px;white-space:nowrap;text-align:center">${v}</div>`;
  }
  if (kind === 'flip') {
    return `<div style="background-color:${p.bg};background-image:linear-gradient(rgba(255,255,255,0.10) 50%,rgba(0,0,0,0.22) 50%);color:${p.color};${FF}font-size:30px;font-weight:700;border-radius:8px;padding:12px 10px;min-width:44px;white-space:nowrap;text-align:center;box-shadow:0 2px 4px rgba(0,0,0,0.25)">${v}</div>`;
  }
  return `<div style="background:${p.bg};color:${p.color};${FF}font-size:26px;font-weight:700;border-radius:6px;padding:10px 12px;min-width:40px;white-space:nowrap;text-align:center">${v}</div>`;
}

function cellLabel(p, kind, l) {
  if (kind === 'flipcard') {
    return p.labels === false ? '' : `<div style="${CONDENSED}font-size:18px;font-weight:700;color:${p.labelColor};padding-top:6px;text-transform:uppercase;letter-spacing:0.5px">${l}</div>`;
  }
  return labelHtml(p, l);
}

function cellsTds(p, kind, cells) {
  return cells.map(([v, l]) => `<td align="center" valign="top" style="padding:0 ${kind === 'flipcard' ? 6 : 4}px">${cellBox(p, kind, v)}${cellLabel(p, kind, l)}</td>`).join('');
}

function cellsFlow(p, kind, cells) {
  const gap = kind === 'flipcard' ? 6 : 4;
  const items = cells.map(([v, l]) => `<div style="display:inline-block;vertical-align:top;margin:0 ${gap}px 8px;text-align:center">${cellBox(p, kind, v)}${cellLabel(p, kind, l)}</div>`).join('');
  return `<div style="text-align:${p.align || 'center'};line-height:normal;max-width:100%">${items}</div>`;
}

function cellsRow(p, kind, cells) {
  return `<div style="padding:${p.padding}">${cellsFlow(p, kind, cells)}</div>`;
}

function panelWrap(p, tds, pad = '14px 18px') {
  if (!p.panel) return centerTable(p, tds);
  const bgImg = p.panel2 ? `background-image:linear-gradient(90deg,${p.panel},${p.panel2});` : '';
  return `<div style="padding:${p.padding}"><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="${p.align}" style="margin:${p.align === 'center' ? '0 auto' : '0'};border-collapse:separate"><tr><td style="background-color:${p.panel};${bgImg}border-radius:10px;padding:${pad}${p.style === 'poster' ? `;border-top:4px solid ${p.bg}` : ''}"><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto"><tr>${tds}</tr></table></td></tr></table></div>`;
}

const SEGS = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };

function segDigit(d, on, off, round) {
  const S = SEGS[d] || '';
  const t = 4;
  const L = 16;
  const H = 17;
  const r = round ? 'border-radius:3px;' : '';
  const c = (k) => (S.includes(k) ? on : off);
  const cell = (w, h, bg) => `<td width="${w}" height="${h}" style="width:${w}px;height:${h}px;padding:0;font-size:0;line-height:0;${bg ? `background:${bg};${r}` : ''}">&nbsp;</td>`;
  const row = (x) => `<tr>${x}</tr>`;
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;border-spacing:${round ? 1 : 0}px"><tbody>`
    + row(cell(t, t, '') + cell(L, t, c('a')) + cell(t, t, ''))
    + row(cell(t, H, c('f')) + cell(L, H, '') + cell(t, H, c('b')))
    + row(cell(t, t, '') + cell(L, t, c('g')) + cell(t, t, ''))
    + row(cell(t, H, c('e')) + cell(L, H, '') + cell(t, H, c('c')))
    + row(cell(t, t, '') + cell(L, t, c('d')) + cell(t, t, ''))
    + '</tbody></table>';
}

function timerHtml(p) {
  const kind = p.style || 'boxes';
  const cells = countdown(p.end).map(([n, l]) => [pad2(n), l]);
  const lab = (l, extra = '') => (p.labels === false ? '' : `<div style="${FF}font-size:10px;font-weight:700;color:${p.labelColor};padding-top:6px;text-transform:uppercase;letter-spacing:1px;${extra}">${l}</div>`);
  const groups = (digitFn, sepFn) => cells.map(([v, l], i) => `${i ? sepFn() : ''}<td align="center" valign="top" style="padding:0 2px"><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr>${v.split('').map(digitFn).join('')}</tr></table>${lab(l)}</td>`).join('');
  const colon = (size, color, padTop) => () => `<td valign="top" style="${FF}font-size:${size}px;font-weight:700;color:${color};padding:${padTop}px 3px 0;line-height:1">:</td>`;

  if (kind === 'plain') {
    const tds = cells.map(([v, l], i) => `${i ? `<td valign="top" style="${FF}font-size:32px;color:${p.color};padding:0 8px;line-height:1.1">:</td>` : ''}<td align="center" valign="top"><div style="${FF}font-size:34px;color:${p.color};line-height:1.1">${v}</div>${p.labels === false ? '' : `<div style="${FF}font-size:14px;color:${p.labelColor};padding-top:2px">${l.charAt(0) + l.slice(1).toLowerCase()}</div>`}</td>`).join('');
    return panelWrap(p, tds);
  }
  if (kind === 'tiles' || kind === 'split' || kind === 'glassblocks') {
    const look = kind === 'glassblocks'
      ? `background-color:rgba(255,255,255,0.18);border:1px solid rgba(255,255,255,0.6);`
      : kind === 'split'
        ? `background-color:${p.bg};background-image:linear-gradient(rgba(255,255,255,0.08) 49%,rgba(0,0,0,0.35) 49%,rgba(0,0,0,0.35) 52%,rgba(0,0,0,0.10) 52%);`
        : `background-color:${p.bg};`;
    const digit = (d) => `<td style="padding:0 1px"><div style="${look}color:${p.color};${FF}font-size:28px;font-weight:700;width:30px;height:44px;line-height:44px;text-align:center;border-radius:5px">${d}</div></td>`;
    return panelWrap(p, groups(digit, colon(26, kind === 'glassblocks' ? p.color : p.bg, 7)), '12px 16px');
  }
  if (kind === 'orbit') {
    const tds = cells.map(([v, l], i) => `${i ? `<td valign="top" style="${FF}font-size:22px;font-weight:700;color:${p.labelColor};padding:20px 4px 0;line-height:1">:</td>` : ''}<td align="center" valign="top" style="padding:0 2px"><div style="width:58px;height:58px;line-height:58px;border:3px solid rgba(255,255,255,0.16);border-top-color:${p.bg};border-right-color:${p.bg};border-radius:50%;${FF}font-size:22px;font-weight:700;color:${p.color};text-align:center">${v}</div>${lab(l)}</td>`).join('');
    return panelWrap(p, tds, '14px 16px');
  }
  if (kind === 'ribbon') {
    const notch = (side) => `<td style="padding:0;font-size:0;line-height:0"><div style="width:0;height:0;border-top:20px solid ${p.bg};border-bottom:20px solid ${p.bg};border-${side}:10px solid transparent"></div></td>`;
    const tds = cells.map(([v, l], i) => `${i ? `<td valign="top" style="${FF}font-size:22px;font-weight:700;color:${p.labelColor};padding:8px 5px 0;line-height:1">:</td>` : ''}<td align="center" valign="top"><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr>${notch('left')}<td style="background:${p.bg};height:40px;line-height:40px;padding:0 6px;${FF}font-size:22px;font-weight:700;color:${p.color};white-space:nowrap">${v}</td>${notch('right')}</tr></table>${lab(l)}</td>`).join('');
    return panelWrap(p, tds, '12px 16px');
  }
  if (kind === 'poster') {
    const tds = cells.map(([v, l], i) => `${i ? `<td valign="top" style="${FF}font-size:44px;font-weight:700;color:${p.bg};padding:0 2px;line-height:1">:</td>` : ''}<td align="center" valign="top"><div style="${FF}font-size:48px;font-weight:700;color:${p.color};line-height:1">${v}</div>${lab(l, 'font-size:11px')}</td>`).join('');
    return panelWrap(p, tds, '12px 20px');
  }
  if (kind === 'glass') {
    const tds = cells.map(([v, l], i) => `${i ? `<td valign="top" style="${FF}font-size:40px;color:${p.color};opacity:0.6;padding:0 6px;line-height:1">:</td>` : ''}<td align="center" valign="top"><div style="${FF}font-size:44px;font-weight:300;letter-spacing:8px;color:${p.color};opacity:0.6;line-height:1">${v}</div>${lab(l, 'opacity:0.75')}</td>`).join('');
    return panelWrap(p, tds, '14px 22px');
  }
  if (kind === 'seg7' || kind === 'seg7smooth') {
    const round = kind === 'seg7smooth';
    const off = round ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    const digit = (d) => `<td style="padding:0 3px">${segDigit(Number(d), p.bg, off, round)}</td>`;
    const sep = () => `<td valign="top" style="padding:12px 4px 0"><div style="width:5px;height:5px;background:${p.bg};font-size:0;line-height:0;${round ? 'border-radius:50%;' : ''}">&nbsp;</div><div style="height:12px;font-size:0;line-height:0">&nbsp;</div><div style="width:5px;height:5px;background:${p.bg};font-size:0;line-height:0;${round ? 'border-radius:50%;' : ''}">&nbsp;</div></td>`;
    return panelWrap(p, groups(digit, sep), '12px 16px');
  }
  if (kind === 'single') {
    const tds = cells.map(([v, l], i) => `${i ? `<td valign="top" style="${FF}font-size:30px;font-weight:700;color:${p.color};padding:0 4px;opacity:0.6">:</td>` : ''}<td align="center" valign="top" style="padding:0 8px"><div style="${FF}font-size:32px;font-weight:700;color:${p.color};line-height:1.1">${v}</div>${p.labels === false ? '' : `<div style="${FF}font-size:10px;color:${p.color};opacity:0.7;padding-top:4px;text-transform:uppercase;letter-spacing:1px">${l}</div>`}</td>`).join('');
    return `<div style="padding:${p.padding}"><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="${p.align}" style="margin:${p.align === 'center' ? '0 auto' : '0'};background:${p.bg};border-radius:12px"><tr><td style="padding:14px 16px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${tds}</tr></table></td></tr></table></div>`;
  }
  if (kind === 'minimal') {
    const tds = cells.map(([v, l], i) => `${i ? `<td valign="top" style="${FF}font-size:34px;font-weight:700;color:${p.labelColor};padding:0 2px">:</td>` : ''}<td align="center" valign="top" style="padding:0 6px"><div style="${FF}font-size:40px;font-weight:700;color:${p.bg};line-height:1.1">${v}</div>${labelHtml(p, l)}</td>`).join('');
    return panelWrap(p, tds);
  }
  if (!p.panel) return cellsRow(p, kind, cells);
  const bgImg = p.panel2 ? `background-image:linear-gradient(90deg,${p.panel},${p.panel2});` : '';
  return `<div style="padding:${p.padding}"><div style="background-color:${p.panel};${bgImg}border-radius:10px;padding:12px 10px 4px;max-width:100%">${cellsFlow(p, kind, cells)}</div></div>`;
}

function parseDay(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || ''));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

function weekMobileFont(n, kind) {
  const w = kind === 'weekred' ? 1.6 : 1.3;
  return Math.max(14, Math.min(40, Math.floor((310 / n - 6) / w)));
}

function weekStrip(p, a, e, kind, mobile = false) {
  const end = e || a;
  const around = Math.max(0, Math.min(3, Number(p.around ?? 1)));
  const days = [];
  const d0 = new Date(a);
  d0.setDate(d0.getDate() - around);
  const last = new Date(end);
  last.setDate(last.getDate() + around);
  for (let d = d0; d <= last && days.length < 10; d.setDate(d.getDate() + 1)) days.push(new Date(d));
  const n = days.length;
  const on = (d) => d >= a && d <= end;
  const W = 100 / n;
  const fsD = n <= 4 ? 64 : n <= 5 ? 56 : n <= 7 ? 44 : 34;
  const fsM = weekMobileFont(n, kind);
  const fs = mobile ? fsM : fsD;
  const line = p.line || '#222222';
  const hl = p.hl || '#FFD21F';
  const hlColor = p.hlColor || p.color;
  const dim = p.dim || p.color;
  const wdShort = (d) => {
    const t = WEEKDAY[d.getDay()].slice(0, 3);
    return kind === 'weekcircle' ? t.toLowerCase() : t.toUpperCase();
  };
  const wdLabel = (d) => (mobile ? wdShort(d) : `<span class="me-wkf">${wdName(d)}</span><span class="me-wks" style="display:none">${wdShort(d)}</span>`);
  const wdName = (d) => {
    const full = WEEKDAY[d.getDay()];
    if (kind === 'weekdark') return `${full.slice(0, d.getDay() === 4 ? 4 : 3).toUpperCase()}.`;
    if (kind === 'weekcircle') return full.toLowerCase();
    return full.toUpperCase();
  };
  const numFont = kind === 'weekred' ? "font-family:'Arial Black',Arial,Helvetica,sans-serif;font-weight:900;" : `${FF}font-weight:700;`;
  const title = kind === 'weekred' || p.monthTitle
    ? `<div style="${FF}font-size:13px;font-weight:700;color:${p.labelColor};letter-spacing:1px;text-transform:uppercase;padding:0 0 4px">${MON[a.getMonth()]} ${a.getFullYear()}</div>`
    : '';
  const raised = kind === 'weeklime';
  const topRow = raised ? `<tr>${days.map((d) => `<td height="10" style="height:10px;font-size:0;line-height:0;${on(d) ? `background:${hl};border-left:1px solid ${line};border-right:1px solid ${line};border-top:1px solid ${line}` : ''}">&nbsp;</td>`).join('')}</tr>` : '';
  const botRow = raised ? `<tr>${days.map((d) => `<td height="10" style="height:10px;font-size:0;line-height:0;${on(d) ? `background:${hl};border-left:1px solid ${line};border-right:1px solid ${line};border-bottom:1px solid ${line}` : ''}">&nbsp;</td>`).join('')}</tr>` : '';
  const cellBg = (d) => (on(d) && kind !== 'weekcircle' ? hl : p.bg);
  const bd = `border:1px solid ${line};`;
  const head = `<tr>${days.map((d) => {
    const pin = kind === 'weekdark' && on(d) && d.getTime() === a.getTime() ? ' &#128204;' : '';
    const hc = on(d) && kind !== 'weekcircle' && kind !== 'weeklime' ? hlColor : p.labelColor;
    const size = mobile ? 10 : kind === 'weekcircle' ? 15 : 13;
    return `<td class="me-wkl" align="center" width="${W}%" style="width:${W}%;background:${cellBg(d)};${bd}${FF}font-size:${size}px;font-weight:${kind === 'weekcircle' ? 400 : 700};color:${hc};padding:${mobile ? '6px 1px' : '8px 2px'};white-space:nowrap;overflow:hidden;letter-spacing:${mobile ? 0 : 0.5}px">${wdLabel(d)}${mobile ? '' : pin}</td>`;
  }).join('')}</tr>`;
  const body = `<tr>${days.map((d) => {
    const num = kind === 'weekred' || kind === 'weekcircle' ? String(d.getDate()) : pad2(d.getDate());
    const col = on(d) ? hlColor : dim;
    const inner = kind === 'weekcircle' && on(d)
      ? `<span class="me-wkc" style="display:inline-block;border:3px solid ${hl};border-radius:50%;padding:${mobile ? '2px 4px' : '2px 14px'};line-height:1.1">${num}</span>`
      : num;
    return `<td class="me-wk me-wk${fsM}" align="center" valign="middle" width="${W}%" style="width:${W}%;background:${cellBg(d)};${bd}${numFont}font-size:${fs}px;color:${col};padding:${mobile ? '10px 1px' : `${kind === 'weekred' ? 18 : 12}px 2px`};line-height:1.1;overflow:hidden">${inner}</td>`;
  }).join('')}</tr>`;
  const grid = `${title}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:100%;min-width:0;margin:0;box-sizing:border-box;border-collapse:collapse;table-layout:fixed">${topRow}${head}${body}${botRow}</table>`;
  const wrap = 'max-width:100%;box-sizing:border-box;overflow:hidden;';
  if (kind === 'weekred') return `<div style="padding:${p.padding};${wrap}"><div style="background:${p.bg};padding:10px 12px 12px;border-radius:4px;${wrap}">${grid}</div></div>`;
  return `<div style="padding:${p.padding};${wrap}">${grid}</div>`;
}

function dateHtml(p, mobile = false) {
  const a = parseDay(p.start);
  if (!a) return '';
  const e0 = parseDay(p.end);
  const e = e0 && e0 > a ? e0 : null;
  const span = (x, y) => (x === y ? x : `${x}&ndash;${y}`);
  const kind = p.style || 'boxes';
  const day = e ? span(pad2(a.getDate()), pad2(e.getDate())) : pad2(a.getDate());
  const mon = e ? span(MON[a.getMonth()], MON[e.getMonth()]) : MON[a.getMonth()];
  const monthFull = e && e.getMonth() !== a.getMonth() ? `${MONTH[a.getMonth()]} &ndash; ${MONTH[e.getMonth()]}` : MONTH[a.getMonth()];
  const year = e ? span(String(a.getFullYear()), String(e.getFullYear())) : String(a.getFullYear());
  const wd = e ? span(WD[a.getDay()], WD[e.getDay()]) : WD[a.getDay()];
  const sameMonth = !e || (e.getMonth() === a.getMonth() && e.getFullYear() === a.getFullYear());
  const sentence = () => {
    const w = (d) => (p.weekday ? `${WEEKDAY[d.getDay()]}, ` : '');
    if (!e) return `${w(a)}${a.getDate()} ${MONTH[a.getMonth()]} ${a.getFullYear()}`;
    if (sameMonth) return `${w(a)}${a.getDate()} &ndash; ${w(e)}${e.getDate()} ${MONTH[a.getMonth()]} ${a.getFullYear()}`;
    const y = e.getFullYear() !== a.getFullYear() ? ` ${a.getFullYear()}` : '';
    return `${w(a)}${a.getDate()} ${MONTH[a.getMonth()].slice(0, 3)}${y} &ndash; ${w(e)}${e.getDate()} ${MONTH[e.getMonth()].slice(0, 3)} ${e.getFullYear()}`;
  };

  if (kind.startsWith('week')) return weekStrip(p, a, e, kind, mobile);
  if (kind === 'single') {
    const top = p.weekday ? `<div style="${FF}font-size:12px;color:${p.labelColor};letter-spacing:2px;text-transform:uppercase;padding-bottom:2px">${wd}</div>` : '';
    return centerTable(p, `<td align="center" style="background:${p.bg};border-radius:12px;padding:14px 26px">${top}<div style="${FF}font-size:38px;font-weight:700;color:${p.color};line-height:1.1;white-space:nowrap">${day}</div><div style="${FF}font-size:13px;font-weight:700;color:${p.color};letter-spacing:3px;text-transform:uppercase;padding-top:4px;white-space:nowrap">${monthFull} ${year}</div></td>`);
  }
  if (kind === 'calendar') {
    const foot = p.weekday ? `${wd} &middot; ${year}` : year;
    return centerTable(p, `<td align="center" style="padding:0"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="150" style="width:150px;border:1px solid #E5E7EB;border-radius:10px;border-collapse:separate;overflow:hidden;background:#FFFFFF"><tr><td align="center" style="background:${p.bg};color:${p.color};${FF}font-size:13px;font-weight:700;letter-spacing:2px;text-transform:uppercase;padding:8px 6px;border-radius:9px 9px 0 0">${monthFull}</td></tr><tr><td align="center" style="${FF}font-size:${plainLen(day) > 3 ? 36 : 48}px;font-weight:700;color:${p.bg};padding:12px 8px 0;line-height:1.1;white-space:nowrap">${day}</td></tr><tr><td align="center" style="${FF}font-size:12px;color:${p.labelColor};text-transform:uppercase;letter-spacing:1px;padding:4px 8px 12px">${foot}</td></tr></table></td>`);
  }
  if (kind === 'stacked') {
    const wdLine = p.weekday ? `<div style="${FF}font-size:12px;color:${p.labelColor};text-transform:uppercase;letter-spacing:1px">${wd}</div>` : '';
    return centerTable(p, `<td valign="middle" style="${FF}font-size:${plainLen(day) > 3 ? 44 : 58}px;font-weight:700;color:${p.bg};padding:0 14px 0 0;line-height:1;white-space:nowrap">${day}</td><td valign="middle" style="border-left:3px solid ${p.bg};padding:2px 0 2px 14px">${wdLine}<div style="${FF}font-size:18px;font-weight:700;color:${p.bg};text-transform:uppercase;letter-spacing:1px;white-space:nowrap">${monthFull}</div><div style="${FF}font-size:15px;color:${p.labelColor};padding-top:2px">${year}</div></td>`);
  }
  if (kind === 'pill') {
    return centerTable(p, `<td align="center" style="background:${p.bg};border-radius:999px;padding:11px 20px;${FF}font-size:16px;font-weight:700;color:${p.color};line-height:1.35">${sentence()}</td>`);
  }
  if (kind === 'text') {
    return `<div style="padding:${p.padding};text-align:${p.align};${FF}font-size:22px;font-weight:700;color:${p.bg};line-height:1.3">${sentence()}</div>`;
  }
  const days = [];
  if (e) {
    for (let d = new Date(a); d <= e && days.length < 15; d.setDate(d.getDate() + 1)) days.push(new Date(d));
  }
  if (days.length > 1 && days.length <= 10) {
    const cross = !sameMonth;
    const cells = days.map((d) => [pad2(d.getDate()), p.weekday ? WD[d.getDay()] : cross ? MON[d.getMonth()] : 'Date']);
    if (!cross) cells.push([MON[a.getMonth()], 'Month']);
    cells.push([year, 'Year']);
    return cellsRow(p, kind, cells);
  }
  const cells = [];
  if (p.weekday) cells.push([wd, 'Day']);
  cells.push([day, 'Date'], [mon, 'Month'], [year, 'Year']);
  return cellsRow(p, kind, cells);
}

/** HTML of one block. `mobile` renders the mobile variant (used by the canvas's phone view). */
export function blockHtml(b, s, mobile = false, canvas = false) {
  const p = b.props;
  const body = s.body;
  switch (b.type) {
    case 'text':
      return `<div class="me-t-body" style="${textCss(b, s, mobile)}">${p.html}</div>`;
    case 'heading':
      return `<${p.level} class="me-t-${p.level}" style="${textCss(b, s, mobile)}">${p.html}</${p.level}>`;
    case 'image': {
      const wpx = Number(p.widthPx) || 0;
      const hpx = Number(p.height) || 0;
      const im = `<img src="${esc(p.src)}" alt="${esc(p.alt)}" width="${wpx || Math.round((s.width * p.width) / 100)}"${hpx ? ` height="${hpx}"` : ''} style="display:inline-block;width:${wpx ? `${wpx}px` : `${p.width}%`};max-width:100%;height:${hpx ? `${hpx}px;object-fit:cover;object-position:center ${{ top: 'top', middle: 'center', bottom: 'bottom' }[p.valign] || 'center'}` : 'auto'};border:0;border-radius:${cornerCss(p.radius)}">`;
      return `<div style="padding:${p.padding};text-align:${p.align};line-height:0">${p.link ? `<a href="${esc(p.link)}" target="_blank">${im}</a>` : im}</div>`;
    }
    case 'button':
      return buttonHtml(s, p, mobile);
    case 'spacer':
      return `<div style="height:${p.height}px;line-height:${p.height}px;font-size:1px">&nbsp;</div>`;
    case 'box': {
      const bp = boxParts(p);
      const fx = boxFlex(p);
      const kids = fx
        ? `<div class="${fx.cls}" style="${fx.container}">${(p.col?.blocks || []).map((k) => { const it = boxItem(k, p); return `<div class="me-box-item" style="${it.css}">${deviceBlockHtml(it.block, s)}</div>`; }).join('')}</div>`
        : (p.col?.blocks || []).map((k) => deviceBlockHtml(k, s)).join('\n');
      return `<div style="${bp.outer}"><table role="presentation" width="${bp.width}%" cellpadding="0" cellspacing="0" border="0"${bp.width < 100 ? ` align="${p.align || 'center'}"` : ''} style="${bp.box}"><tr><td valign="top"${p.bg ? ` bgcolor="${p.bg}"` : ''} style="vertical-align:top;${bp.inner}">${kids || '&nbsp;'}</td></tr></table></div>`;
    }
    case 'divider':
    {
      const h = Math.max(1, Number(p.thickness) || 1);
      const wt = p.w !== undefined ? String(p.w) : p.widthUnit === 'px' ? String(p.widthPx || 300) : `${Number(p.width ?? 100)}%`;
      const w = !wt || wt === '100%' ? '100%' : /%$/.test(wt) ? wt : `${parseInt(wt, 10) || 300}px;max-width:100%`;
      const r = Number(p.radius) || 0;
      const align = p.align || 'center';
      const mg = align === 'left' ? '0 auto 0 0' : align === 'right' ? '0 0 0 auto' : '0 auto';
      const bar = (p.style || 'solid') === 'solid'
        ? `background-color:${p.color};height:${h}px;line-height:${h}px;font-size:1px`
        : `border-top:${h}px ${p.style} ${p.color};height:0;line-height:0;font-size:0`;
      const border = p.borderOn ? `border:${Number(p.borderWidth) || 1}px ${p.borderStyle || 'solid'} ${p.borderColor || '#000000'};` : '';
      const cls = p.hideOn === 'mobile' ? ' class="me-mob-hide"' : p.hideOn === 'desktop' ? ' class="me-desk-hide"' : '';
      const hideDesk = p.hideOn === 'desktop' ? 'display:none;max-height:0;overflow:hidden;mso-hide:all;' : '';
      return `<div${cls} style="${hideDesk}padding:${p.padding};${p.margin ? `margin:${p.margin};` : ''}"><div style="${bar};width:${w};margin:${mg};${border}${r ? `border-radius:${r}px;` : ''}">&nbsp;</div></div>`;
    }
    case 'video': {
      const id = youtubeId(p.url);
      const thumb = p.thumbnail || (id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : '');
      return `<div style="padding:${p.padding};text-align:${p.align}"><a href="${esc(p.url || '#')}" target="_blank" style="display:inline-block;width:${p.width}%;max-width:100%;text-decoration:none">` +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" valign="middle" background="${esc(thumb)}" style="background:#000 url('${esc(thumb)}') center/cover no-repeat;height:${Math.round(((s.width * p.width) / 100) * 0.5625)}px">` +
        `<span style="display:inline-block;width:64px;height:64px;line-height:64px;border-radius:50%;background:rgba(0,0,0,0.6);color:#fff;font-size:26px;font-family:Arial">&#9654;</span>` +
        `</td></tr></table></a></div>`;
    }
    case 'social': {
      const { type, custom, size, spacing } = socialView(p);
      const icons = p.items.map((it) => {
        const net = SOCIAL_BRANDS[it.network] ? it.network : 'link';
        const plain = type === 'none';
        const own = it.icon && /^https?:\/\//.test(it.icon);
        const variant = plain ? (custom ? (isLight(custom) ? 'white' : 'black') : 'brand') : 'white';
        const g = plain ? size : Math.round(size * (own ? 0.56 : 0.5));
        const src = own ? it.icon : `${SOCIAL_ICON_BASE}/${variant}/${net}.png`;
        const img = `<img src="${esc(src)}" width="${g}" height="${g}" alt="${esc(it.label || net)}" style="display:inline-block;vertical-align:middle;border:0;outline:none;text-decoration:none;object-fit:contain">`;
        const radius = type === 'circle' ? '50%' : type === 'rounded' ? `${Math.round(size * 0.25)}px` : '0';
        const fill = own ? custom || it.bg || '#F3F4F6' : custom || SOCIAL_BRANDS[net];
        const box = plain ? 'display:inline-block;' : `display:inline-block;width:${size}px;height:${size}px;line-height:${size}px;background-color:${fill};border-radius:${radius};text-align:center;`;
        return `<a href="${esc(it.url)}" target="_blank" style="${box}text-decoration:none;margin:0 ${spacing / 2}px ${Math.min(spacing, 8)}px">${img}</a>`;
      });
      const cls = p.hideOn === 'mobile' ? ' class="me-mob-hide"' : p.hideOn === 'desktop' ? ' class="me-desk-hide"' : '';
      const hideDesk = p.hideOn === 'desktop' ? 'display:none;max-height:0;overflow:hidden;mso-hide:all;' : '';
      return `<div${cls} style="${hideDesk}padding:${p.padding};${p.margin ? `margin:${p.margin};` : ''}text-align:${p.align};font-size:0;line-height:0">${icons.join('')}</div>`;
    }
    case 'timer':
      return timerHtml(p);
    case 'date':
      return dateHtml(p, mobile);
    case 'slider': {
      const imgs = (p.images || []).filter((im) => im.src).slice(0, 8);
      if (!imgs.length) return '';
      const id = `mesl${String(b.id || 'x').replace(/[^a-z0-9]/gi, '')}`;
      const radius = Number(p.radius) || 0;
      const H = Math.max(0, Math.round(Number(p.height) || 0));
      const fit = ['cover', 'contain', 'fill'].includes(p.fit) ? p.fit : 'cover';
      const wNum = Math.max(1, Number(p.width) || 100);
      const pct = p.widthUnit !== 'px';
      const boxW = pct ? `${Math.min(100, wNum)}%` : `${wNum}px`;
      const imgW = pct ? Math.round((s.width * Math.min(100, wNum)) / 100) : Math.min(s.width, wNum);
      const align = ['left', 'right'].includes(p.align) ? p.align : 'center';
      const boxMargin = align === 'left' ? '0 auto 0 0' : align === 'right' ? '0 0 0 auto' : '0 auto';
      const slideHtml = (im, i) => {
        const tag = im.link ? 'a' : 'div';
        const href = im.link ? ` href="${esc(im.link)}" target="_blank"` : '';
        return `<${tag} class="${id}-s"${href} style="display:${i === 0 ? 'block' : 'none'};text-decoration:none"><img src="${esc(im.src)}" width="${imgW}"${H ? ` height="${H}"` : ''} alt="${esc(im.alt || `Slide ${i + 1}`)}" style="display:block;width:100%;height:${H ? `${H}px` : 'auto'};${H ? `object-fit:${fit};object-position:center;` : ''}border:0"></${tag}>`;
      };
      const n = imgs.length;
      const auto = n > 1 && p.autoplay !== false;
      const T = Math.min(15, Math.max(1, Number(p.duration) || 3));
      const total = n * T;
      const fadePct = Math.min(100 / n / 2, (0.6 / total) * 100);
      const win = 100 / n;
      const f = (x) => `${Math.max(0, Math.min(100, x)).toFixed(3)}%`;
      const slide = p.effect === 'slide';
      const frames = slide
        ? `0%{transform:translateX(0);z-index:3}${f(win - fadePct)}{transform:translateX(0);z-index:3}${f(win)}{transform:translateX(-100%);z-index:1}${f(win + 0.01)}{transform:translateX(100%);z-index:1}${f(100 - fadePct)}{transform:translateX(100%);z-index:1}100%{transform:translateX(0);z-index:3}`
        : `0%{opacity:1;z-index:3}${f(win - fadePct)}{opacity:1;z-index:3}${f(win)}{opacity:0;z-index:1}${f(100 - fadePct)}{opacity:0;z-index:1}100%{opacity:1;z-index:3}`;
      const css = auto
        ? `<style>@keyframes ${id}k{${frames}}.${id}-w{display:grid!important;overflow:hidden}.${id}-s{display:block!important;grid-area:1/1;min-width:0;animation:${id}k ${total}s infinite linear}${imgs.map((_, i) => (i ? `.${id}-s:nth-child(${i + 1}){animation-delay:-${(total - i * T).toFixed(2)}s${slide ? '' : ';opacity:0'}}` : '')).join('')}</style>`
        : '';
      const dots = p.dots && n > 1
        ? `<div style="text-align:center;padding-top:8px;font-size:0;line-height:0">${imgs.map((_, i) => `<span style="display:inline-block;width:8px;height:8px;margin:0 3px;border-radius:50%;background:${i === 0 ? p.dotColor || '#212B36' : '#D1D5DB'}"></span>`).join('')}</div>`
        : '';
      return `<div style="padding:${p.padding};${p.margin ? `margin:${p.margin};` : ''}">${css}<div style="width:${boxW};max-width:100%;margin:${boxMargin}"><div class="${id}-w" style="position:relative;overflow:hidden;${H ? `height:${H}px;` : ''}${H && fit === 'contain' && p.bg ? `background:${p.bg};` : ''}${radius ? `border-radius:${radius}px;` : ''}">${imgs.map(slideHtml).join('')}</div>${dots}</div></div>`;
    }
    case 'banner': {
      if (!p.src && p.title !== undefined && !p._fresh && p.design === undefined) {
      const h = s.headings.h2;
      return `<div style="padding:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td background="${esc(p.image)}" align="${p.align}" style="background:linear-gradient(${p.overlay},${p.overlay}),url('${esc(p.image)}') center/cover no-repeat;border-radius:${p.radius}px;padding:${p.padding};text-align:${p.align}">` +
        `<h2 style="margin:0 0 8px;font-family:${h.font};font-weight:${h.weight};font-size:30px;line-height:1.2;color:${p.color}">${esc(p.title)}</h2>` +
        `<p style="margin:0;font-family:${body.font};font-size:16px;line-height:1.5;color:${p.color}">${esc(p.subtitle)}</p>` +
        (p.buttonText ? buttonHtml(s, { text: p.buttonText, link: p.buttonLink, align: p.align, padding: '20px 0 0' }, mobile) : '') +
        `</td></tr></table></div>`;
      }
      const src = p.src || 'https://placehold.co/600x300/png?text=Banner';
      const wp = Math.min(100, Math.max(10, Number(p.width) || 100));
      const imgW = Math.round((s.width * wp) / 100);
      const border = p.borderOn ? `border:${Number(p.borderWidth) || 1}px ${p.borderStyle || 'solid'} ${p.borderColor || '#000000'};` : 'border:0;';
      const radius = p.radiusOn && Number(p.radius) ? `border-radius:${Number(p.radius)}px;` : '';
      const align = ['left', 'right'].includes(p.align) ? p.align : 'center';
      const img = (u) => `<img src="${esc(u)}" alt="${esc(p.alt || '')}" width="${imgW}" style="display:inline-block;width:${wp}%;max-width:100%;height:auto;${border}${radius}">`;
      const link = (h) => (p.linkOn && p.link ? `<a href="${esc(p.link)}" target="_blank" style="text-decoration:none">${h}</a>` : h);
      const cBorder = p.cBorderOn ? `border:${Number(p.cBorderWidth) || 1}px ${p.cBorderStyle || 'solid'} ${p.cBorderColor || '#DCDFE4'};` : '';
      const cRadius = p.cRadiusOn && Number(p.cRadius) ? `border-radius:${Number(p.cRadius)}px;overflow:hidden;` : '';
      const box = `padding:${p.padding || '0px'};${p.margin ? `margin:${p.margin};` : ''}${p.containerBg ? `background-color:${p.containerBg};` : ''}${cBorder}${cRadius}text-align:${align};line-height:0;font-size:0`;
      const hasMobile = p.mobileOn && p.mobileSrc;
      let inner;
      if (!hasMobile) inner = link(img(src));
      else if (canvas) inner = link(img(mobile ? p.mobileSrc : src));
      else inner = `<div class="me-mob-hide">${link(img(src))}</div><div class="me-desk-hide" style="display:none;max-height:0;overflow:hidden;mso-hide:all">${link(img(p.mobileSrc))}</div>`;
      return `<div style="${box}">${inner}</div>`;
    }
    case 'menu': {
      const color = or(p.color, body.color);
      const sep = p.separator ? `<span style="padding:0 10px;color:${color};opacity:.5">${esc(p.separator)}</span>` : '<span style="padding:0 10px"></span>';
      const links = p.items.map((it) => `<a href="${esc(it.url)}" target="_blank" style="color:${color};text-decoration:none">${esc(it.label)}</a>`);
      return `<div style="padding:${p.padding};text-align:${p.align};font-family:${body.font};font-size:${p.fontSize}px">${links.join(sep)}</div>`;
    }
    case 'html':
      return fitHtml(splitHtmlDocument(p.code).body);
    case 'table': {
      const rows = String(p.data).split('\n').filter((l) => l.trim()).map((l) => l.split('|').map((c) => c.trim()));
      const cell = (c, head) => `<td style="border:1px solid ${p.borderColor};padding:8px 10px;font-family:${body.font};font-size:${p.fontSize}px;color:${body.color};${head ? `background:${p.headerBg};font-weight:700` : ''}">${esc(c)}</td>`;
      return `<div style="padding:${p.padding}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">${rows.map((r, i) => `<tr>${r.map((c) => cell(c, i === 0)).join('')}</tr>`).join('')}</table></div>`;
    }
    case 'form': {
      const B = s.button;
      const fields = p.fields.map((f) =>
        `<div style="margin-bottom:12px"><label style="display:block;font-family:${body.font};font-size:14px;color:${body.color};margin-bottom:4px">${esc(f.label)}</label>` +
        (f.type === 'textarea'
          ? `<textarea name="${esc(f.name)}" rows="4" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #DCDFE4;border-radius:6px;font-family:${body.font}"></textarea>`
          : `<input type="${esc(f.type)}" name="${esc(f.name)}" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #DCDFE4;border-radius:6px;font-family:${body.font}">`) +
        `</div>`).join('');
      return `<div style="padding:${p.padding}"><form action="${esc(p.action)}" method="${esc(p.method)}" target="_blank">${fields}` +
        `<button type="submit" style="background:${B.bg};color:${B.color};border:0;border-radius:${B.radius[0]}px;padding:${B.padding};font-family:${B.font};font-size:${B.size}px;font-weight:${B.weight};cursor:pointer">${esc(p.buttonText)}</button></form></div>`;
    }
    default:
      return '';
  }
}

export function boxParts(p) {
  const bw = Math.max(0, Number(p.borderWidth) || 0);
  const radius = cornerCss(p.radius);
  const dir = { diagonal: '135deg', horizontal: '90deg', vertical: '180deg' }[p.gradDir || 'diagonal'];
  const grad = p.gradDir === 'radial' ? `radial-gradient(circle at center,${p.bg || '#FFFFFF'},${p.bg2})` : `linear-gradient(${dir || '135deg'},${p.bg || '#FFFFFF'},${p.bg2})`;
  const bgImg = p.bg2 ? `background-image:${grad};` : '';
  const width = Math.max(10, Math.min(100, Number(p.width) || 100));
  const margin = width < 100 ? (p.align === 'left' ? '0 auto 0 0' : p.align === 'right' ? '0 0 0 auto' : '0 auto') : '0';
  const box = `width:${width}%;margin:${margin};border-collapse:separate;${p.bg ? `background-color:${p.bg};` : ''}${bgImg}${bw ? `border:${bw}px ${p.borderStyle || 'solid'} ${p.borderColor || '#DFE3E8'};` : ''}border-radius:${radius};${p.shadow ? 'box-shadow:0 6px 18px rgba(16,24,40,0.12);' : ''}`;
  return { outer: `padding:${p.padding}${p._fill ? ';flex:1 1 auto;display:flex;flex-direction:column' : ''}`, box: `${box}${p._fill ? 'height:100%;flex:1 1 auto;' : ''}`, inner: `padding:${p.innerPadding || '0'};border-radius:${radius}`, width };
}

const JUSTIFY = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between', around: 'space-around', evenly: 'space-evenly' };
const ALIGN_ITEMS = { top: 'flex-start', middle: 'center', bottom: 'flex-end', stretch: 'stretch' };

export function boxFlex(p, mobile = false) {
  const row = p.dir === 'row' && !(mobile && p.stackMobile !== false);
  if (!row) return null;
  const gap = Math.max(0, Number(p.gap ?? 12) || 0);
  return {
    container: `display:flex;flex-direction:row;flex-wrap:${p.wrap ? 'wrap' : 'nowrap'};justify-content:${JUSTIFY[p.justify] || 'flex-start'};align-items:${ALIGN_ITEMS[p.alignItems] || 'flex-start'};gap:${gap}px`,
    cls: p.stackMobile !== false ? 'me-box-row me-box-stack' : 'me-box-row',
  };
}

export function boxItem(b, parent = {}) {
  const p = b.props || {};
  if (b.type === 'box' && parent.alignItems === 'stretch') return { css: 'flex:1 1 0%;min-width:0;display:flex;flex-direction:column', block: { ...b, props: { ...p, _fill: true } } };
  const push = p.align === 'left' ? ';margin-right:auto' : p.align === 'right' ? ';margin-left:auto' : '';
  if (b.type === 'image') {
    if (Number(p.widthPx) > 0) return { css: `flex:0 0 auto;min-width:0${push}`, block: b };
    const w = Math.max(1, Math.min(100, Number(p.width) || 100));
    return { css: `flex:0 1 ${w}%;min-width:0${push}`, block: { ...b, props: { ...p, width: 100 } } };
  }
  if (b.type === 'spacer') return { css: `flex:0 0 ${Number(p.height) || 0}px`, block: b };
  if (b.type === 'button' || b.type === 'social') return { css: 'flex:0 0 auto;min-width:0', block: b };
  if (b.type === 'divider' || b.type === 'box') return { css: 'flex:1 1 0%;min-width:0', block: b };
  return { css: 'flex:0 1 auto;min-width:0', block: b };
}

export function colValign(c, row) {
  const own = c.blocks.find((b) => b.type === 'image' && ['top', 'middle', 'bottom'].includes(b.props?.valign));
  return own ? own.props.valign : row.style.valign;
}

export function cornerCss(v) {
  const parts = String(v ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 4);
  if (!parts.length) return '0px';
  return parts.map((x) => (/^-?[\d.]+$/.test(x) ? `${x}px` : x)).join(' ');
}

export function hasSidePadding(padding) {
  const v = String(padding ?? '').trim().split(/\s+/).filter(Boolean).map((x) => parseFloat(x) || 0);
  if (!v.length) return false;
  const right = v.length > 1 ? v[1] : v[0];
  const left = v.length > 3 ? v[3] : right;
  return right > 0 || left > 0;
}

export function mobilePadding(padding, side) {
  const t = String(padding ?? '').trim().split(/\s+/).filter(Boolean);
  const top = t[0] || '0px';
  const bottom = t.length > 2 ? t[2] : top;
  return `${top} ${side}px ${bottom} ${side}px`;
}

export function rowParts(row, s) {
  const st = row.style;
  const total = row.layout.reduce((a, b) => a + b, 0);
  const n = row.layout.length;
  const outer = [
    `background-color:${st.bg || s.contentBg}`,
    st.bgImage ? `background-image:url('${st.bgImage}');background-size:cover;background-position:center` : '',
    `padding:${st.padding}`,
  ].filter(Boolean).join(';');
  const w = Number(st.width) || 100;
  const unit = st.widthUnit === 'px' ? 'px' : '%';
  const sized = unit === 'px' || w < 100;
  const align = st.align || 'center';
  const card = [
    sized ? `width:${w}${unit};max-width:100%` : '',
    sized ? (align === 'left' ? 'margin-right:auto' : align === 'right' ? 'margin-left:auto' : 'margin-left:auto;margin-right:auto') : '',
    `background-color:${st.cardBg || 'transparent'}`,
    st.borderWidth > 0 ? `border:${st.borderWidth}px solid ${st.borderColor}` : '',
    `border-radius:${st.radius}px`,
  ].filter(Boolean).join(';');
  const cols = row.layout.map((w, i) => ({
    pct: +((w / total) * 100).toFixed(4),
    padding: `padding:0 ${i < n - 1 ? st.gap / 2 : 0}px 0 ${i > 0 ? st.gap / 2 : 0}px`,
  }));
  const h = Number(st.height) || 0;
  return {
    outer,
    card,
    inner: `padding:${st.innerPadding}${h ? `;height:${h}px` : ''}`,
    cols,
    height: h,
    tableWidth: sized ? (unit === 'px' ? String(w) : `${w}%`) : '100%',
    align,
  };
}

const DESK_HIDE = 'display:none;max-height:0;overflow:hidden;mso-hide:all';

function deviceBlockHtml(b, s) {
  if (MOBILE_SKIP.has(b.type) || !hasMobile(b.props?.mobile)) return blockHtml(b, s);
  return `<div class="me-mob-hide">${blockHtml(b, s)}</div><div class="me-desk-hide" style="${DESK_HIDE}">${blockHtml(mobileBlock(b), s)}</div>`;
}

function rowHtml(row, s) {
  if (!hasMobile(row.style?.mobile)) return rowOne(row, s, '', '');
  if (row.style.hideMobile) return rowOne(row, s, '', '');
  const m = mobileRow(row);
  return rowOne(row, s, ' me-mob-hide', '') + '\n' + rowOne(m, s, ' me-desk-hide', DESK_HIDE, 'padding' in row.style.mobile);
}

function rowOne(row, s, cls, hide, ownPad = false) {
  const { outer, card, inner, cols, height, tableWidth, align } = rowParts(row, s);
  const tds = row.columns.map((c, i) => {
    const v = colValign(c, row) || 'top';
    return `<td class="me-col" width="${cols[i].pct}%" valign="${v}" style="width:${cols[i].pct}%;vertical-align:${v};${cols[i].padding}">${c.blocks.map((b) => deviceBlockHtml(b, s)).join('\n')}</td>`;
  }).join('');
  return `<tr><td class="row-outer${hasSidePadding(row.style.padding) && !ownPad ? ' me-row-pad' : ''}${row.style.hideMobile ? ' me-mob-hide' : ''}${cls}" style="${outer}${hide ? `;${hide}` : ''}">` +
    `<table role="presentation" width="${tableWidth}"${tableWidth !== '100%' ? ` align="${align}"` : ''} cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;${card}"><tr><td${height ? ` height="${height}" valign="${row.style.valign}"` : ''} style="${inner}">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${tds}</tr></table>` +
    `</td></tr></table></td></tr>`;
}

/** <link>/<style> tags that load the template's custom fonts (used in the export and the canvas). */
export function customFontsHead(s) {
  return s.customFonts.map((f) => (/\.(woff2?|ttf|otf)(\?|$)/i.test(f.url)
    ? `<style>@font-face{font-family:'${f.name}';src:url('${f.url}') format('${/\.woff2/i.test(f.url) ? 'woff2' : /\.woff/i.test(f.url) ? 'woff' : 'truetype'}');font-display:swap;}</style>`
    : `<link href="${esc(f.url)}" rel="stylesheet">`)).join('\n');
}

const WEEK_FONTS = [...new Set(Array.from({ length: 10 }, (_, i) => ['', 'weekred'].map((k) => weekMobileFont(i + 1, k))).flat())].map((f) => `.me-wk${f}{font-size:${f}px!important}`).join('');

function mobileCss(s) {
  const rule = (sel, m) => {
    const d = [m.size !== '' && `font-size:${m.size}px!important`, m.lineHeight !== '' && `line-height:${lh(m.lineHeight)}!important`,
      m.letterSpacing !== '' && `letter-spacing:${m.letterSpacing}px!important`, m.align && `text-align:${m.align}!important`].filter(Boolean);
    return d.length ? `${sel}{${d.join(';')}}` : '';
  };
  return [
    '.me-container{width:100%!important}',
    '.me-wkf{display:none!important}.me-wks{display:inline!important}.me-wkl{font-size:10px!important;padding:6px 1px!important;letter-spacing:0!important}.me-wk{padding:10px 1px!important}.me-wkc{padding:2px 4px!important}',
    WEEK_FONTS,
    s.mobile.stack ? '.me-col{display:block!important;width:100%!important;padding-left:0!important;padding-right:0!important}' : '',
    `.me-row-pad{padding-left:${s.mobile.sidePadding}px!important;padding-right:${s.mobile.sidePadding}px!important}`,
    '.me-mob-hide{display:none!important}.me-desk-hide{display:block!important;max-height:none!important;overflow:visible!important}',
    s.mobile.buttonFull ? '.me-btn-t{width:100%!important}.me-btn-a{display:block!important}' : '',
    '.me-box-stack{flex-direction:column!important;align-items:stretch!important}.me-box-stack>.me-box-item{flex:0 0 auto!important;width:100%!important}',
    ...HEADINGS.map((h) => rule(`.me-t-${h}`, s.mobile.headings[h])),
    rule('.me-t-body', s.mobile.body),
  ].join('');
}

export function templateHtml(t) {
  const s = t.settings;
  const sp = s.spacing;
  const px4 = (a) => a.map((v) => `${v}px`).join(' ');
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<title>${esc(t.name)}</title>
${customFontsHead(s)}
<style>
body{margin:0;padding:0;-webkit-text-size-adjust:100%;}
${t.rows.some((r) => r.columns.some((c) => c.blocks.some((b) => b.type === 'html'))) ? '' : 'table,td{border-collapse:collapse;}'}
img{border:0;outline:none;text-decoration:none;}
a{color:${s.linkColor};text-decoration:${s.underlineLinks ? 'underline' : 'none'};}
${s.responsive ? `@media only screen and (max-width:${s.width + 20}px){${mobileCss(s)}}` : ''}
</style>
${[...new Set(t.rows.flatMap((r) => r.columns.flatMap((c) => c.blocks)).filter((b) => b.type === 'html').map((b) => splitHtmlDocument(b.props.code).head).filter(Boolean))].join('\n')}
</head>
<body style="margin:0;padding:0;background-color:${s.bg};">
${s.previewText ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(s.previewText)}</div>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${s.bg}" style="background-color:${s.bg};">
<tr><td align="${sp.align}" style="padding:${px4(sp.margin)};">
<table role="presentation" class="me-container" width="${s.width}" align="${sp.align}" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:${s.width}px;background-color:${s.contentBg};${s.border ? `border:1px solid ${s.borderColor};` : ''}">
<tr><td style="padding:${px4(sp.padding)};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${t.rows.map((r) => rowHtml(r, s)).join('\n')}
</table>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
