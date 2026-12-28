import { Circle, Ellipse, cache, FabricImage, FabricText, Gradient, Group, Line, Polygon, Rect, StaticCanvas, Textbox, filters as F, util } from 'fabric';
import { loadEditorFonts } from './bannerTemplates.js';

export const PROPS = ['uid', 'name', 'kind', 'btn', 'adj', 'preset', 'locked', 'selectable', 'evented', 'hasControls', 'lockMovementX', 'lockMovementY', 'lockScalingX', 'lockScalingY', 'lockRotation', 'shapeName', 'blend'];

export const uid = () => Math.random().toString(36).slice(2, 10);

export function gradientFill(from, to, angle, w, h) {
  const a = ((Number(angle) || 0) * Math.PI) / 180;
  const cx = w / 2;
  const cy = h / 2;
  const len = (Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))) / 2;
  const dx = Math.sin(a) * len;
  const dy = -Math.cos(a) * len;
  return new Gradient({
    type: 'linear',
    gradientUnits: 'pixels',
    coords: { x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy },
    colorStops: [{ offset: 0, color: from }, { offset: 1, color: to }],
  });
}

export function makeBackground(w, h, fill) {
  const r = new Rect({
    left: 0, top: 0, width: w, height: h, strokeWidth: 0,
    selectable: true, evented: true, hasControls: false, hoverCursor: 'default',
    lockMovementX: true, lockMovementY: true, lockScalingX: true, lockScalingY: true, lockRotation: true,
  });
  r.set({ uid: uid(), name: 'Background', kind: 'background' });
  if (fill && typeof fill === 'object') {
    r.set('fill', gradientFill(fill.from, fill.to, fill.angle, w, h));
    r.set('bgGrad', fill);
  } else r.set('fill', fill || '#FFFFFF');
  return r;
}

const regular = (n, w, h, rot = -Math.PI / 2) => Array.from({ length: n }, (_, i) => {
  const a = rot + (i * 2 * Math.PI) / n;
  return { x: w / 2 + (w / 2) * Math.cos(a), y: h / 2 + (h / 2) * Math.sin(a) };
});

const star = (w, h, points = 5, inner = 0.45) => Array.from({ length: points * 2 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / points;
  const r = i % 2 ? inner : 1;
  return { x: w / 2 + (w / 2) * r * Math.cos(a), y: h / 2 + (h / 2) * r * Math.sin(a) };
});

const pts = (list, w, h) => list.map(([x, y]) => ({ x: x * w, y: y * h }));

export const SHAPES = [
  ['rect', 'Rectangle'], ['rounded', 'Rounded'], ['circle', 'Circle'], ['triangle', 'Triangle'], ['ellipse', 'Ellipse'],
  ['pentagon', 'Pentagon'], ['hexagon', 'Hexagon'], ['octagon', 'Octagon'], ['star', 'Star'], ['arrow', 'Arrow'],
  ['diamond', 'Diamond'], ['cross', 'Cross'], ['trapezoid', 'Trapezoid'], ['parallelogram', 'Parallelogram'], ['line', 'Line'],
];

export function shapePoints(shape, w, h) {
  switch (shape) {
    case 'triangle': return pts([[0.5, 0], [1, 1], [0, 1]], w, h);
    case 'pentagon': return regular(5, w, h);
    case 'hexagon': return regular(6, w, h, 0);
    case 'octagon': return regular(8, w, h, Math.PI / 8);
    case 'star': return star(w, h);
    case 'arrow': return pts([[0.5, 0], [1, 0.45], [0.7, 0.45], [0.7, 1], [0.3, 1], [0.3, 0.45], [0, 0.45]], w, h);
    case 'diamond': return pts([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]], w, h);
    case 'cross': return pts([[0.35, 0], [0.65, 0], [0.65, 0.35], [1, 0.35], [1, 0.65], [0.65, 0.65], [0.65, 1], [0.35, 1], [0.35, 0.65], [0, 0.65], [0, 0.35], [0.35, 0.35]], w, h);
    case 'trapezoid': return pts([[0.2, 0], [0.8, 0], [1, 1], [0, 1]], w, h);
    case 'parallelogram': return pts([[0.25, 0], [1, 0], [0.75, 1], [0, 1]], w, h);
    default: return null;
  }
}

export function shapeSvg(shape) {
  const p = shapePoints(shape, 40, 28);
  const st = 'fill="#E5E7EB" stroke="#374151" stroke-width="1.5"';
  if (p) return `<svg viewBox="-2 -2 44 32" width="44" height="32"><polygon points="${p.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ')}" ${st}/></svg>`;
  if (shape === 'circle') return `<svg viewBox="-2 -2 44 32" width="44" height="32"><circle cx="20" cy="14" r="14" ${st}/></svg>`;
  if (shape === 'ellipse') return `<svg viewBox="-2 -2 44 32" width="44" height="32"><ellipse cx="20" cy="14" rx="20" ry="13" ${st}/></svg>`;
  if (shape === 'line') return `<svg viewBox="-2 -2 44 32" width="44" height="32"><line x1="2" y1="26" x2="38" y2="2" stroke="#374151" stroke-width="3" stroke-linecap="round"/></svg>`;
  return `<svg viewBox="-2 -2 44 32" width="44" height="32"><rect x="0" y="0" width="40" height="28" rx="${shape === 'rounded' ? 7 : 1}" ${st}/></svg>`;
}

export function makeShape(shape, o = {}) {
  const w = o.w || 120;
  const h = o.h || 120;
  const base = { left: o.x ?? 0, top: o.y ?? 0, fill: o.fill ?? '#2CA437', opacity: o.opacity ?? 1, stroke: o.stroke || null, strokeWidth: o.strokeWidth || 0 };
  let obj;
  const p = shapePoints(shape, w, h);
  if (p) obj = new Polygon(p, base);
  else if (shape === 'circle') obj = new Circle({ ...base, radius: Math.min(w, h) / 2 });
  else if (shape === 'ellipse') obj = new Ellipse({ ...base, rx: w / 2, ry: h / 3 });
  else if (shape === 'line') obj = new Line([0, 0, w, 0], { left: base.left, top: base.top, stroke: o.stroke || o.fill || '#111827', strokeWidth: o.strokeWidth || 4, strokeLineCap: 'round' });
  else obj = new Rect({ ...base, width: w, height: h, rx: shape === 'rounded' ? 16 : o.rx || 0, ry: shape === 'rounded' ? 16 : o.rx || 0 });
  obj.set({ uid: uid(), kind: 'shape', shapeName: shape, name: SHAPES.find(([k]) => k === shape)?.[1] || 'Shape' });
  return obj;
}

export const BTN_DEFAULT = { text: 'Button', bg: '#111111', color: '#FFFFFF', size: 18, font: 'Poppins', weight: 700, rx: 8, padX: 28, padY: 12, border: 0, borderColor: '#111111' };

export function makeButton(spec) {
  const b = { ...BTN_DEFAULT, ...spec };
  const label = new FabricText(b.text || ' ', { fontFamily: b.font, fontSize: b.size, fontWeight: b.weight, fill: b.color, originX: 'center', originY: 'center', left: 0, top: 0 });
  const w = Math.max(label.width + b.padX * 2, 40);
  const h = label.height + b.padY * 2;
  const rect = new Rect({
    width: w, height: h, rx: Math.min(b.rx, h / 2), ry: Math.min(b.rx, h / 2), originX: 'center', originY: 'center', left: 0, top: 0,
    fill: b.bg || 'rgba(0,0,0,0)', stroke: b.border ? b.borderColor : null, strokeWidth: b.border || 0,
  });
  const g = new Group([rect, label], { subTargetCheck: false, interactive: false });
  g.set({ uid: uid(), kind: 'button', name: 'Button', btn: b });
  return g;
}

export function makeText(text, o = {}) {
  const t = new Textbox(text, {
    left: o.x ?? 0, top: o.y ?? 0, width: o.w ?? 300,
    fontFamily: o.font || 'Poppins', fontSize: o.size || 32, fontWeight: o.weight || 400, fontStyle: o.style || 'normal',
    fill: o.color || '#111111', textAlign: o.align || 'left', lineHeight: o.lineHeight || 1.16, charSpacing: o.spacing || 0,
    underline: !!o.underline, backgroundColor: o.bgColor || '', opacity: o.opacity ?? 1,
    splitByGrapheme: false,
  });
  t.set({ uid: uid(), kind: 'text', name: 'Text' });
  return t;
}

export async function buildTemplate(canvas, tpl) {
  await loadEditorFonts();
  canvas.add(makeBackground(tpl.w, tpl.h, tpl.bg));
  for (const it of tpl.items) {
    let o;
    if (it.type === 'text') o = makeText(it.text, it);
    else if (it.type === 'rect') {
      o = new Rect({ left: it.x, top: it.y, width: it.w, height: it.h, fill: it.fill, rx: it.rx || 0, ry: it.rx || 0, opacity: it.opacity ?? 1, stroke: it.stroke || null, strokeWidth: it.strokeWidth || 0 });
      o.set({ uid: uid(), kind: 'shape', shapeName: 'rect', name: 'Rectangle' });
    } else if (it.type === 'circle') {
      o = new Circle({ left: it.x, top: it.y, radius: it.r, fill: it.fill, opacity: it.opacity ?? 1 });
      o.set({ uid: uid(), kind: 'shape', shapeName: 'circle', name: 'Circle' });
    } else if (it.type === 'shape') o = makeShape(it.shape, it);
    else if (it.type === 'button') {
      o = makeButton(it);
      if (it.cx !== undefined) o.set({ left: it.cx - o.width / 2, top: it.cy - o.height / 2 });
      else o.set({ left: it.x, top: it.y });
    }
    if (o) { o.setCoords(); canvas.add(o); }
  }
}

export function relayoutText(canvas) {
  cache.clearFontCache();
  canvas.getObjects().forEach((o) => {
    if (o.kind === 'text' && o.initDimensions) { o.initDimensions(); o.setCoords(); }
  });
  canvas.requestRenderAll();
}

const thumbCache = new Map();

export async function templateThumb(tpl, width = 360) {
  if (thumbCache.has(tpl.id)) return thumbCache.get(tpl.id);
  const el = document.createElement('canvas');
  const sc = new StaticCanvas(el, { width: tpl.w, height: tpl.h, renderOnAddRemove: false });
  await buildTemplate(sc, tpl);
  relayoutText(sc);
  sc.renderAll();
  const url = sc.toDataURL({ format: 'png', multiplier: width / tpl.w });
  sc.dispose();
  thumbCache.set(tpl.id, url);
  return url;
}

export async function loadImage(url) {
  try {
    return await FabricImage.fromURL(url, { crossOrigin: 'anonymous' });
  } catch {
    throw new Error('This image could not be loaded. It may block use in editors (CORS). Upload it to your library and try again.');
  }
}

export const ADJUST = [
  ['brightness', 'Brightness', -1, 1, 0.01, 0],
  ['contrast', 'Contrast', -1, 1, 0.01, 0],
  ['saturation', 'Saturation', -1, 1, 0.01, 0],
  ['vibrance', 'Vibrance', -1, 1, 0.01, 0],
  ['hue', 'Hue', -1, 1, 0.01, 0],
  ['noise', 'Noise', 0, 400, 1, 0],
  ['pixelate', 'Pixelate', 1, 24, 1, 1],
  ['blur', 'Blur', 0, 1, 0.01, 0],
];

export const PRESETS = [
  ['none', 'None', 'none'],
  ['BlackWhite', 'Black & White', 'grayscale(1) contrast(1.8)'],
  ['Brownie', 'Brownie', 'sepia(.6) contrast(1.15) saturate(1.2)'],
  ['Grayscale', 'Grayscale', 'grayscale(1)'],
  ['Invert', 'Invert', 'invert(1)'],
  ['Polaroid', 'Polaroid', 'contrast(1.1) saturate(1.35) sepia(.12)'],
  ['Sepia', 'Sepia', 'sepia(1)'],
  ['Technicolor', 'Technicolor', 'saturate(1.9) contrast(1.2)'],
  ['Vintage', 'Vintage', 'sepia(.45) contrast(1.2) brightness(.92)'],
  ['Kodachrome', 'Kodachrome', 'saturate(1.5) contrast(1.15) hue-rotate(-8deg)'],
];

export function applyImageFilters(img) {
  const a = img.adj || {};
  const list = [];
  if (img.preset && img.preset !== 'none' && F[img.preset]) list.push(new F[img.preset]());
  if (a.brightness) list.push(new F.Brightness({ brightness: a.brightness }));
  if (a.contrast) list.push(new F.Contrast({ contrast: a.contrast }));
  if (a.saturation) list.push(new F.Saturation({ saturation: a.saturation }));
  if (a.vibrance) list.push(new F.Vibrance({ vibrance: a.vibrance }));
  if (a.hue) list.push(new F.HueRotation({ rotation: a.hue }));
  if (a.noise) list.push(new F.Noise({ noise: a.noise }));
  if (a.pixelate && a.pixelate > 1) list.push(new F.Pixelate({ blocksize: a.pixelate }));
  if (a.blur) list.push(new F.Blur({ blur: a.blur }));
  img.filters = list;
  img.applyFilters();
}

export const BLENDS = [
  ['source-over', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['darken', 'Darken'], ['lighten', 'Lighten'],
  ['color-dodge', 'Color dodge'], ['color-burn', 'Color burn'], ['hard-light', 'Hard light'], ['soft-light', 'Soft light'], ['difference', 'Difference'],
  ['exclusion', 'Exclusion'], ['hue', 'Hue'], ['saturation', 'Saturation'], ['color', 'Color'], ['luminosity', 'Luminosity'],
];

export const cloneObject = async (o) => {
  const c = await o.clone(PROPS);
  c.set({ uid: uid(), left: (o.left || 0) + 16, top: (o.top || 0) + 16 });
  return c;
};

export const enlivenAll = (objs) => util.enlivenObjects(objs);

export const FX_DEFAULT = { brightness: 0, contrast: 0, saturation: 0, vibrance: 0, hue: 0, noise: 0, pixelate: 1, blur: 0, preset: 'none' };

export const fxActive = (fx) => !!fx && Object.keys(FX_DEFAULT).some((k) => (fx[k] ?? FX_DEFAULT[k]) !== FX_DEFAULT[k]);

export function fxCss(fx, scale = 1) {
  const f = { ...FX_DEFAULT, ...fx };
  const parts = [];
  if (f.brightness) parts.push(`brightness(${Math.max(0, 1 + f.brightness)})`);
  if (f.contrast) parts.push(`contrast(${Math.max(0, 1 + f.contrast)})`);
  const sat = 1 + f.saturation + f.vibrance * 0.6;
  if (sat !== 1) parts.push(`saturate(${Math.max(0, sat)})`);
  if (f.hue) parts.push(`hue-rotate(${Math.round(f.hue * 180)}deg)`);
  if (f.blur) parts.push(`blur(${(f.blur * 12 * scale).toFixed(2)}px)`);
  const preset = PRESETS.find(([k]) => k === f.preset);
  if (preset && preset[0] !== 'none') parts.push(preset[2]);
  return parts.join(' ') || 'none';
}

export function renderFx(src, fx, out, scale = 1) {
  const f = { ...FX_DEFAULT, ...fx };
  const w = src.width;
  const h = src.height;
  if (out.width !== w) out.width = w;
  if (out.height !== h) out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: !!f.noise });
  ctx.clearRect(0, 0, w, h);
  let source = src;
  const px = Math.max(1, Math.round((f.pixelate || 1) * scale));
  if (px > 1) {
    const t = document.createElement('canvas');
    t.width = Math.max(1, Math.ceil(w / px));
    t.height = Math.max(1, Math.ceil(h / px));
    t.getContext('2d').drawImage(src, 0, 0, t.width, t.height);
    source = t;
  }
  ctx.imageSmoothingEnabled = px === 1;
  ctx.filter = fxCss(f, scale);
  ctx.drawImage(source, 0, 0, w, h);
  ctx.filter = 'none';
  ctx.imageSmoothingEnabled = true;
  if (f.noise) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const amt = f.noise / 2;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * amt;
      d[i] += n;
      d[i + 1] += n;
      d[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
  }
  return out;
}
