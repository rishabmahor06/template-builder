const parse = (c) => {
  const m = String(c || '').match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/i);
  if (!m) return null;
  let a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  return { r: +m[1], g: +m[2], b: +m[3], a };
};

const toHsl = ({ r, g, b }) => {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
};

const css = (h, s, l, a) => `hsla(${h.toFixed(1)},${(s * 100).toFixed(1)}%,${(l * 100).toFixed(1)}%,${a})`;

const lum = ({ r, g, b }) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

function darkBg(c) {
  const [h, s, l] = toHsl(c);
  if (lum(c) < 0.42) return null;
  return css(h, Math.min(s, 0.55), Math.max(0.07, Math.min(0.24, 1 - l)) , c.a);
}

function lightText(c) {
  const [h, s, l] = toHsl(c);
  if (lum(c) > 0.55) return null;
  return css(h, Math.min(s, 0.6), Math.max(0.78, Math.min(0.93, 1 - l)), c.a);
}

function lightBorder(c) {
  const [h, s, l] = toHsl(c);
  return css(h, Math.min(s, 0.4), l > 0.5 ? Math.max(0.18, 1 - l) : l, c.a);
}

export function applyDarkMode(doc) {
  const win = doc.defaultView;
  if (!win || !doc.body) return;
  doc.documentElement.style.setProperty('background-color', '#121212', 'important');
  doc.documentElement.style.setProperty('color-scheme', 'dark');
  const els = [doc.body, ...doc.body.querySelectorAll('*')];
  const plan = els.map((el) => {
    if (/^(IMG|SVG|VIDEO|PICTURE|SOURCE|STYLE|SCRIPT|BR|HR)$/i.test(el.tagName)) return null;
    const cs = win.getComputedStyle(el);
    const out = {};
    const bg = parse(cs.backgroundColor);
    if (bg && bg.a > 0.05) { const v = darkBg(bg); if (v) out.bg = v; }
    else if (el === doc.body) out.bg = '#121212';
    const fg = parse(cs.color);
    if (fg) { const v = lightText(fg); if (v) out.fg = v; }
    ['Top', 'Right', 'Bottom', 'Left'].forEach((side) => {
      if (parseFloat(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== 'none') {
        const bc = parse(cs[`border${side}Color`]);
        if (bc && bc.a > 0) out[`b${side}`] = lightBorder(bc);
      }
    });
    return Object.keys(out).length ? [el, out] : null;
  });
  plan.forEach((p) => {
    if (!p) return;
    const [el, o] = p;
    if (o.bg) { el.style.setProperty('background-color', o.bg, 'important'); if (el.hasAttribute('bgcolor')) el.setAttribute('bgcolor', o.bg); }
    if (o.fg) el.style.setProperty('color', o.fg, 'important');
    ['Top', 'Right', 'Bottom', 'Left'].forEach((side) => {
      if (o[`b${side}`]) el.style.setProperty(`border-${side.toLowerCase()}-color`, o[`b${side}`], 'important');
    });
  });
}
