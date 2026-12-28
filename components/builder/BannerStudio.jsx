import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActiveSelection, Canvas, FabricObject, PencilBrush, Rect, cache, util } from 'fabric';
import {
  MdAdd, MdClose, MdUndo, MdRedo, MdLayers, MdChevronRight, MdChevronLeft, MdVisibility, MdVisibilityOff, MdContentCopy,
  MdLock, MdLockOpen, MdMoreHoriz, MdTextFields, MdImage, MdSmartButton, MdCrop, MdTune, MdFilterVintage, MdCategory,
  MdBrush, MdZoomIn, MdZoomOut, MdSearch, MdDeleteOutline, MdFormatBold, MdFormatItalic, MdFormatUnderlined,
  MdFormatAlignLeft, MdFormatAlignCenter, MdFormatAlignRight, MdFlipToFront, MdFlipToBack, MdKeyboardArrowDown,
  MdDownload, MdArrowBack, MdOpacity, MdFitScreen, MdGradient, MdSquare, MdHelpOutline, MdEdit, MdTonality,
  MdBrightness6, MdContrast, MdWaterDrop, MdAutoFixHigh, MdPalette, MdGrain, MdGridOn, MdBlurOn,
} from 'react-icons/md';
import ColorPopover from './ColorPopover.jsx';
import ImagePicker from './ImagePicker.jsx';
import { uploadImage } from './upload.js';
import { ALL_FONTS, BANNER_TEMPLATES, loadEditorFonts } from './bannerTemplates.js';
import {
  ADJUST, BLENDS, FX_DEFAULT, PRESETS, PROPS, SHAPES, applyImageFilters, fxActive, renderFx, buildTemplate, cloneObject, gradientFill, loadImage,
  makeBackground, makeButton, makeShape, makeText, relayoutText, shapeSvg, templateThumb, uid,
} from './bannerCanvas.js';

const SAVE_PROPS = [...PROPS, 'bgGrad', 'ovl', 'editable'];

const ADJUST_ICONS = { brightness: MdBrightness6, contrast: MdContrast, saturation: MdWaterDrop, vibrance: MdAutoFixHigh, hue: MdPalette, noise: MdGrain, pixelate: MdGridOn, blur: MdBlurOn };

const TEXT_PRESETS = [
  { label: 'Heading 1', css: { fontFamily: 'Arial', fontWeight: 700, fontSize: 26 }, add: { text: 'Heading 1', font: 'Arial', weight: 700, size: 64, w: 420 } },
  { label: 'HEADING 2', css: { fontFamily: 'Arial', fontWeight: 700, fontSize: 22, letterSpacing: 2 }, add: { text: 'HEADING 2', font: 'Arial', weight: 700, size: 46, spacing: 120, w: 420 } },
  { label: 'Elegant Title', css: { fontFamily: 'Playfair Display', fontStyle: 'italic', fontSize: 24 }, add: { text: 'Elegant Title', font: 'Playfair Display', style: 'italic', size: 56, w: 420 } },
  { label: 'Subheading', css: { fontFamily: 'Poppins', fontSize: 20, color: '#555' }, add: { text: 'Subheading', font: 'Poppins', size: 36, color: '#555555', w: 380 } },
  { label: 'Body text paragraph', css: { fontFamily: 'Poppins', fontSize: 14 }, add: { text: 'Body text paragraph. Click twice to edit this text.', font: 'Poppins', size: 20, w: 360, lineHeight: 1.4 } },
  { label: 'SALE', css: { fontFamily: 'Anton', fontSize: 30, color: '#E53935' }, add: { text: 'SALE', font: 'Anton', size: 110, color: '#E53935', w: 300, align: 'center' } },
  { label: '50% OFF', css: { fontFamily: 'Anton', fontSize: 20, color: '#fff', background: '#E53935', padding: '2px 6px' }, add: { text: '50% OFF', font: 'Anton', size: 64, color: '#FFFFFF', bgColor: '#E53935', w: 260, align: 'center' } },
  { label: 'Thank you', css: { fontFamily: 'Great Vibes', fontSize: 28 }, add: { text: 'Thank you', font: 'Great Vibes', size: 72, w: 380, align: 'center' } },
  { label: 'LIMITED', css: { fontFamily: 'Montserrat', fontWeight: 800, fontSize: 15, letterSpacing: 3, color: '#fff', background: '#111', padding: '4px 8px' }, add: { text: 'LIMITED OFFER', font: 'Montserrat', weight: 800, size: 22, spacing: 300, color: '#FFFFFF', bgColor: '#111111', w: 260, align: 'center' } },
];

const BUTTON_PRESETS = [
  { label: 'Button', spec: { bg: '#111111', color: '#FFFFFF', rx: 8 } },
  { label: 'Button', spec: { bg: '', color: '#111111', border: 2, borderColor: '#111111', rx: 8 } },
  { label: 'Button', spec: { bg: '', color: '#FFFFFF', border: 2, borderColor: '#FFFFFF', rx: 8 }, dark: true },
  { label: 'Button', spec: { bg: '', color: '#111111', rx: 0, padX: 8 } },
  { label: 'Large Button', spec: { text: 'Large Button', bg: '#111111', color: '#FFFFFF', size: 24, padX: 40, padY: 16, rx: 10 } },
  { label: 'Small', spec: { text: 'Small', bg: '#111111', color: '#FFFFFF', size: 14, padX: 18, padY: 8, rx: 6 } },
  { label: 'Round', spec: { text: 'Round', bg: '#FFF7E6', color: '#111111', border: 2, borderColor: '#111111', rx: 999 } },
  { label: 'Shop Now', spec: { text: 'Shop Now', bg: '#2CA437', color: '#FFFFFF', rx: 999 } },
];

const TOOLS = [
  ['overlay', 'Overlay', MdLayers], ['text', 'Text', MdTextFields], ['images', 'Images', MdImage], ['buttons', 'Buttons', MdSmartButton],
  ['crop', 'Crop', MdCrop], ['adjust', 'Adjust', MdTune], ['filters', 'Filters', MdFilterVintage], ['shapes', 'Shapes', MdCategory],
  ['draw', 'Draw', MdBrush],
];

const HEX = /^#[0-9a-f]{6}$/i;
const toHex = (v) => {
  if (HEX.test(v || '')) return v.toUpperCase();
  const m = String(v || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (m) return `#${[m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
  return '#000000';
};
const rgba = (hex, a) => {
  const h = toHex(hex);
  return `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;
};
const isTyping = (t) => /^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName) || t?.isContentEditable;

function ColorBtn({ value, onChange, title, allowNone }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const none = !value || value === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(value);
  return (
    <div className="be-color" ref={ref} title={title}>
      <button className={`be-chip${none ? ' none' : ''}`} style={{ background: none ? undefined : value }} onClick={() => setOpen((o) => !o)} />
      <input value={none ? '' : toHex(value)} placeholder="None" maxLength={7} spellCheck={false}
        onChange={(e) => { const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`; if (HEX.test(v)) onChange(v.toUpperCase()); }} />
      {allowNone && !none && <button className="be-x" title="No color" onClick={() => onChange('')}><MdClose size={13} /></button>}
      {open && <ColorPopover anchor={ref.current} value={none ? '#000000' : toHex(value)} onChange={onChange} onClose={() => setOpen(false)} />}
    </div>
  );
}

function Num({ value, min, max, step = 1, unit, onChange, width = 58 }) {
  const [t, setT] = useState(String(value));
  useEffect(() => setT(String(value)), [value]);
  const commit = (raw) => {
    const n = Number(String(raw).replace(',', '.'));
    if (!Number.isFinite(n)) return setT(String(value));
    const v = Math.min(max, Math.max(min, Math.round(n / step) * step));
    const r = Math.round(v * 100) / 100;
    setT(String(r));
    if (r !== value) onChange(r);
  };
  return (
    <label className="be-num" style={{ width }}>
      <input value={t} inputMode="decimal" onChange={(e) => setT(e.target.value)} onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'ArrowUp') { e.preventDefault(); commit(Number(value) + step); }
          if (e.key === 'ArrowDown') { e.preventDefault(); commit(Number(value) - step); }
        }} />
      {unit && <i>{unit}</i>}
    </label>
  );
}

function Slider({ label, value, min, max, step, onChange, onReset, unit, fmt }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="be-slider">
      <div className="be-slider-top"><span className="be-slider-lbl">{label}</span>{onReset && <button onClick={onReset}>Reset</button>}</div>
      <div className="be-slider-row">
        <input type="range" min={min} max={max} step={step} value={value} style={{ '--fill': `${pct}%` }} onChange={(e) => onChange(Number(e.target.value))} />
        {<Num value={fmt ? fmt(value) : value} min={fmt ? fmt(min) : min} max={fmt ? fmt(max) : max} step={fmt ? 1 : step} unit={unit ?? ''} onChange={(v) => onChange(fmt ? v / 100 : v)} width={70} />}
      </div>
    </div>
  );
}

function Library({ onUse, onImage, onClose }) {
  const [q, setQ] = useState('');
  const [thumbs, setThumbs] = useState({});
  const [picker, setPicker] = useState(false);
  useEffect(() => {
    let alive = true;
    (async () => {
      for (const t of BANNER_TEMPLATES) {
        try {
          const url = await templateThumb(t);
          if (!alive) return;
          setThumbs((cur) => ({ ...cur, [t.id]: url }));
        } catch { }
      }
    })();
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && !picker && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose, picker]);
  const s = q.trim().toLowerCase();
  const list = s ? BANNER_TEMPLATES.filter((t) => `${t.name} ${t.tags}`.toLowerCase().includes(s)) : BANNER_TEMPLATES;
  return (
    <div className="ip-back be-lib-back" onMouseDown={onClose}>
      <div className="ip-modal be-lib" onMouseDown={(e) => e.stopPropagation()}>
        <div className="ip-head">
          <h3>Banner Library</h3>
          <button className="ip-x" onClick={onClose}><MdClose size={20} /></button>
        </div>
        <label className="ip-search be-lib-search">
          <MdSearch size={20} />
          <input value={q} placeholder="Search banners" onChange={(e) => setQ(e.target.value)} autoFocus />
          {q && <button onClick={() => setQ('')}><MdClose size={16} /></button>}
        </label>
        <div className="ip-scroll">
          <div className="be-lib-grid">
            {!s && (
              <button className="be-card be-card-own" onClick={() => setPicker(true)}>
                <div className="be-card-img own"><MdImage size={34} /><b>Start with your image</b><span>Upload or pick from library</span></div>
                <p>Your image</p>
              </button>
            )}
            {list.map((t) => (
              <button key={t.id} className="be-card" onClick={() => onUse(t)}>
                <div className="be-card-img" style={{ aspectRatio: `${t.w} / ${t.h}` }}>
                  {thumbs[t.id] ? <img src={thumbs[t.id]} alt={t.name} /> : <span className="be-shimmer" />}
                  <span className="be-use"><MdAdd size={18} /> Use</span>
                </div>
                <p>{t.name}</p>
              </button>
            ))}
          </div>
          {!list.length && <p className="ip-empty">No banners match “{q}”.</p>}
        </div>
      </div>
      {picker && <ImagePicker title="Choose an image" initialTab="library" tabs={['library', 'upload', 'esp']} onPick={(url) => { setPicker(false); onImage(url); }} onClose={() => setPicker(false)} />}
    </div>
  );
}

function Editor({ seed, title, onInsert, onClose, onBack }) {
  const hostRef = useRef(null);
  const stageRef = useRef(null);
  const fcRef = useRef(null);
  const sizeRef = useRef({ w: 600, h: 300 });
  const zoomRef = useRef(1);
  const hist = useRef({ stack: [], idx: -1, lock: false, timer: 0 });
  const cropRef = useRef(null);
  const fxRef = useRef({ ...FX_DEFAULT });
  const fxCanvasRef = useRef(null);
  const fxFrame = useRef(0);
  const [size, setSize] = useState({ w: 600, h: 300 });
  const [zoom, setZoomState] = useState(1);
  const [ready, setReady] = useState(false);
  const [tool, setTool] = useState(null);
  const [tick, setTick] = useState(0);
  const [layersOpen, setLayersOpen] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [picker, setPicker] = useState(null);
  const [menu, setMenu] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [layerMenu, setLayerMenu] = useState(null);
  const [dragLayer, setDragLayer] = useState(null);
  const [brush, setBrush] = useState({ color: '#000000', width: 10, opacity: 100, smooth: 4 });
  const [layerOpacity, setLayerOpacity] = useState(null);
  const [inlineBtn, setInlineBtn] = useState(null);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const fc = fcRef.current;

  const applySize = (w, h, z) => {
    const c = fcRef.current;
    sizeRef.current = { w, h };
    zoomRef.current = z;
    c.setDimensions({ width: Math.round(w * z), height: Math.round(h * z) });
    c.setZoom(z);
    c.requestRenderAll();
    setSize({ w, h });
    setZoomState(z);
  };
  const fitZoom = (w = sizeRef.current.w, h = sizeRef.current.h) => {
    const st = stageRef.current;
    if (!st) return 1;
    const z = Math.min((st.clientWidth - 64) / w, (st.clientHeight - 96) / h, 1.6);
    return Math.max(0.1, Math.floor(z * 100) / 100);
  };
  const setZoom = (z) => applySize(sizeRef.current.w, sizeRef.current.h, Math.min(4, Math.max(0.1, Math.round(z * 100) / 100)));

  const objects = () => (fcRef.current ? fcRef.current.getObjects().filter((o) => !o.excludeFromExport) : []);
  const snapshot = () => JSON.stringify({ w: sizeRef.current.w, h: sizeRef.current.h, fx: fxActive(fxRef.current) ? fxRef.current : undefined, objects: objects().map((o) => o.toObject(SAVE_PROPS)) });
  const commit = useCallback(() => {
    const h = hist.current;
    if (h.lock || !fcRef.current) return;
    clearTimeout(h.timer);
    const s = snapshot();
    if (h.stack[h.idx] === s) return refresh();
    h.stack = h.stack.slice(0, h.idx + 1);
    h.stack.push(s);
    if (h.stack.length > 60) h.stack.shift();
    h.idx = h.stack.length - 1;
    refresh();
  }, [refresh]);
  const commitSoon = () => {
    clearTimeout(hist.current.timer);
    hist.current.timer = setTimeout(commit, 350);
  };

  const loadDesign = async (data) => {
    const c = fcRef.current;
    const d = typeof data === 'string' ? JSON.parse(data) : data;
    const objs = await util.enlivenObjects(d.objects || []);
    c.discardActiveObject();
    c.remove(...c.getObjects());
    objs.forEach((o) => c.add(o));
    fxRef.current = { ...FX_DEFAULT, ...(d.fx || {}) };
    applySize(d.w || 600, d.h || 300, zoomRef.current);
  };

  useEffect(() => {
    Object.assign(FabricObject.ownDefaults, {
      transparentCorners: false, cornerColor: '#FFFFFF', cornerStrokeColor: '#2CA437', borderColor: '#2CA437',
      cornerStyle: 'circle', cornerSize: 10, borderScaleFactor: 1.5, padding: 2,
    });
    const el = document.createElement('canvas');
    hostRef.current.appendChild(el);
    const c = new Canvas(el, { preserveObjectStacking: true, backgroundColor: '#FFFFFF', selectionColor: 'rgba(44,164,55,0.08)', selectionBorderColor: '#2CA437', stopContextMenu: true });
    fcRef.current = c;
    const fxc = document.createElement('canvas');
    fxc.className = 'be-fx';
    c.wrapperEl.insertBefore(fxc, c.upperCanvasEl);
    fxCanvasRef.current = fxc;
    const drawCropShade = () => {
      const r = cropRef.current;
      if (!r) return;
      const ctx = c.getContext();
      const z = zoomRef.current * c.getRetinaScaling();
      const { w, h } = sizeRef.current;
      ctx.save();
      ctx.setTransform(z, 0, 0, z, 0, 0);
      ctx.fillStyle = 'rgba(15,23,42,0.55)';
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.rect(r.left, r.top, r.width * r.scaleX, r.height * r.scaleY);
      ctx.fill('evenodd');
      ctx.restore();
    };
    const drawFx = () => {
      cancelAnimationFrame(fxFrame.current);
      fxFrame.current = requestAnimationFrame(() => {
        const fx = fxRef.current;
        const low = c.lowerCanvasEl;
        if (!fxActive(fx) || !low) { fxc.style.display = 'none'; return; }
        fxc.style.display = 'block';
        fxc.style.width = low.style.width;
        fxc.style.height = low.style.height;
        try { renderFx(low, fx, fxc, zoomRef.current * c.getRetinaScaling()); } catch { fxc.style.display = 'none'; }
      });
    };
    c.on('after:render', () => { drawCropShade(); drawFx(); });
    let alive = true;
    (async () => {
      await loadEditorFonts();
      if (!alive) return;
      if (seed?.design) {
        hist.current.lock = true;
        await loadDesign(seed.design);
        hist.current.lock = false;
      } else if (seed?.image) {
        const img = await loadImage(seed.image);
        const w = 600;
        const h = Math.max(80, Math.min(1400, Math.round((600 * img.height) / img.width)));
        c.add(makeBackground(w, h, '#FFFFFF'));
        img.scaleToWidth(w);
        img.set({ left: 0, top: 0, uid: uid(), kind: 'image', name: 'Image' });
        c.add(img);
        sizeRef.current = { w, h };
      } else {
        const tpl = seed?.tpl || BANNER_TEMPLATES.find((t) => t.id === 'blank');
        await buildTemplate(c, tpl);
        sizeRef.current = { w: tpl.w, h: tpl.h };
      }
      if (!alive) return;
      relayoutText(c);
      applySize(sizeRef.current.w, sizeRef.current.h, fitZoom());
      commit();
      setReady(true);
    })().catch((e) => alive && setError(e.message || 'Could not open the editor'));

    const sel = () => { setLayerMenu(null); refresh(); };
    c.on('selection:created', sel);
    c.on('selection:updated', sel);
    c.on('selection:cleared', sel);
    c.on('object:modified', (e) => { if (e.target?.kind === 'crop') return refresh(); commit(); });
    c.on('text:changed', () => commitSoon());
    c.on('text:editing:exited', () => commit());
    c.on('object:scaling', (e) => { if (e.target?.kind === 'crop') refresh(); });
    c.on('mouse:dblclick', (e) => {
      const t = e.target;
      if (!t || t.locked) return;
      if (t.kind === 'button') openInlineButton(t);
      else if (t.kind === 'text') { c.setActiveObject(t); if (!t.isEditing) t.enterEditing(); setTimeout(() => { if (!t.isEditing) return; t.selectAll(); if (t.hiddenTextarea) { t.hiddenTextarea.selectionStart = 0; t.hiddenTextarea.selectionEnd = t.text.length; } c.requestRenderAll(); }, 0); refresh(); }
    });
    c.on('object:moving', (e) => {
      const t = e.target;
      if (t?.kind !== 'crop') return;
      const { w, h } = sizeRef.current;
      const cw = t.width * t.scaleX;
      const ch = t.height * t.scaleY;
      t.set({ left: Math.min(Math.max(0, t.left), Math.max(0, w - cw)), top: Math.min(Math.max(0, t.top), Math.max(0, h - ch)) });
      refresh();
    });
    c.on('path:created', (e) => {
      e.path.set({ uid: uid(), kind: 'drawing', name: 'Drawing' });
      commit();
    });
    return () => {
      alive = false;
      clearTimeout(hist.current.timer);
      cancelAnimationFrame(fxFrame.current);
      c.dispose();
      if (hostRef.current) hostRef.current.innerHTML = '';
    };
  }, []);

  useEffect(() => {
    const onResize = () => fcRef.current && ready && setZoom(fitZoom());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [ready]);

  const active = fc?.getActiveObject() || null;
  const isMulti = active instanceof ActiveSelection;
  const h = hist.current;
  const canUndo = h.idx > 0;
  const canRedo = h.idx < h.stack.length - 1;

  const undo = async () => {
    if (!canUndo) return;
    exitTool();
    h.idx -= 1;
    h.lock = true;
    await loadDesign(h.stack[h.idx]);
    h.lock = false;
    refresh();
  };
  const redo = async () => {
    if (!canRedo) return;
    exitTool();
    h.idx += 1;
    h.lock = true;
    await loadDesign(h.stack[h.idx]);
    h.lock = false;
    refresh();
  };

  const center = (o) => {
    const { w, h: H } = sizeRef.current;
    o.set({ left: (w - o.getScaledWidth()) / 2, top: (H - o.getScaledHeight()) / 2 });
    o.setCoords();
  };
  const addObject = (o, at) => {
    const c = fcRef.current;
    if (typeof at === 'number') c.insertAt(at, o);
    else c.add(o);
    c.setActiveObject(o);
    c.requestRenderAll();
    commit();
  };

  const remove = () => {
    const c = fcRef.current;
    const list = c.getActiveObjects().filter((o) => o.kind !== 'background');
    if (!list.length) return;
    c.discardActiveObject();
    c.remove(...list);
    c.requestRenderAll();
    commit();
  };
  const duplicate = async (o = active) => {
    if (!o || o.kind === 'background') return;
    const c = fcRef.current;
    if (o instanceof ActiveSelection) return;
    const copy = await cloneObject(o);
    copy.set({ name: o.name });
    const idx = c.getObjects().indexOf(o);
    addObject(copy, idx + 1);
  };
  const bgIndex = () => (objects()[0]?.kind === 'background' ? 1 : 0);
  const moveLayer = (o, dir) => {
    const c = fcRef.current;
    if (!o || o.kind === 'background') return;
    const all = c.getObjects();
    const i = all.indexOf(o);
    const min = bgIndex();
    const to = dir === 'front' ? all.length - 1 : dir === 'back' ? min : Math.min(all.length - 1, Math.max(min, i + dir));
    c.moveObjectTo(o, to);
    c.requestRenderAll();
    commit();
  };
  const setLock = (o, on) => {
    o.set({ locked: on, lockMovementX: on, lockMovementY: on, lockScalingX: on, lockScalingY: on, lockRotation: on, hasControls: !on });
    if ('editable' in o) o.set('editable', !on);
    if (o.kind === 'background') o.set({ lockMovementX: true, lockMovementY: true, lockScalingX: true, lockScalingY: true, lockRotation: true, hasControls: false });
    fcRef.current.requestRenderAll();
    commit();
  };
  const setVisible = (o, on) => {
    o.set({ visible: on });
    if (!on && fcRef.current.getActiveObject() === o) fcRef.current.discardActiveObject();
    fcRef.current.requestRenderAll();
    commit();
  };

  const patch = (o, values, soon) => {
    o.set(values);
    if (o.isType?.('textbox', 'i-text', 'text')) o.initDimensions?.();
    o.setCoords();
    fcRef.current.requestRenderAll();
    if (soon) commitSoon(); else commit();
  };
  const setFont = async (o, family) => {
    try { await document.fonts.load(`${o.fontWeight || 400} 32px "${family}"`); } catch { }
    cache.clearFontCache(family);
    patch(o, { fontFamily: family });
  };
  const patchButton = (g, values, soon) => {
    const c = fcRef.current;
    const spec = { ...g.btn, ...values };
    const ng = makeButton(spec);
    const pt = g.getCenterPoint();
    ng.set({ angle: g.angle, scaleX: g.scaleX, scaleY: g.scaleY, opacity: g.opacity, uid: g.uid, name: g.name, locked: g.locked, visible: g.visible });
    ng.setPositionByOrigin(pt, 'center', 'center');
    ng.setCoords();
    const idx = c.getObjects().indexOf(g);
    c.remove(g);
    c.insertAt(idx, ng);
    c.setActiveObject(ng);
    c.requestRenderAll();
    if (soon) commitSoon(); else commit();
  };
  const setBackground = (patchBg) => {
    const bg = objects().find((o) => o.kind === 'background');
    if (!bg) return;
    const cur = bg.bgGrad || null;
    const next = { ...(cur || { from: typeof bg.fill === 'string' ? bg.fill : '#FFFFFF', to: '#2CA437', angle: 135 }), ...patchBg };
    if (patchBg.mode === 'solid' || (!cur && !patchBg.mode && !patchBg.to && !patchBg.angle)) {
      bg.set({ fill: patchBg.from || next.from, bgGrad: null });
    } else {
      bg.set({ fill: gradientFill(next.from, next.to, next.angle, sizeRef.current.w, sizeRef.current.h), bgGrad: { from: next.from, to: next.to, angle: next.angle } });
    }
    fcRef.current.requestRenderAll();
    commitSoon();
  };
  const resizeCanvas = (w, h) => {
    const bg = objects().find((o) => o.kind === 'background');
    if (bg) {
      bg.set({ width: w, height: h });
      if (bg.bgGrad) bg.set('fill', gradientFill(bg.bgGrad.from, bg.bgGrad.to, bg.bgGrad.angle, w, h));
      bg.setCoords();
    }
    const ov = objects().find((o) => o.kind === 'overlay');
    if (ov) { ov.set({ width: w, height: h }); if (ov.ovl?.mode === 'gradient') ov.set('fill', gradientFill(ov.ovl.color, ov.ovl.color2, ov.ovl.angle, w, h)); ov.setCoords(); }
    applySize(w, h, fitZoom(w, h));
    commit();
  };

  const overlay = objects().find((o) => o.kind === 'overlay');
  const setOverlay = (values) => {
    const c = fcRef.current;
    let ov = overlay;
    const { w, h: H } = sizeRef.current;
    if (!ov) {
      ov = new Rect({ left: 0, top: 0, width: w, height: H, fill: '#000000', opacity: 0.35, selectable: false, evented: false, strokeWidth: 0 });
      ov.set({ uid: uid(), kind: 'overlay', name: 'Overlay', ovl: { mode: 'solid', color: '#000000', color2: '#2CA437', angle: 180 } });
      const all = c.getObjects();
      const first = all.findIndex((o) => ['text', 'button', 'drawing'].includes(o.kind));
      c.insertAt(first < 0 ? all.length : first, ov);
    }
    const o = { ...ov.ovl, ...values };
    ov.set({ ovl: { mode: o.mode, color: o.color, color2: o.color2, angle: o.angle } });
    if (values.opacity !== undefined) ov.set('opacity', values.opacity);
    if (values.blend) ov.set('globalCompositeOperation', values.blend);
    ov.set('fill', o.mode === 'gradient' ? gradientFill(o.color, o.color2, o.angle, w, H) : o.color);
    c.requestRenderAll();
    commitSoon();
  };
  const removeOverlay = () => {
    if (!overlay) return;
    fcRef.current.remove(overlay);
    fcRef.current.requestRenderAll();
    commit();
  };

  const imageTargets = () => {
    if (active?.kind === 'image') return [active];
    if (isMulti) return active.getObjects().filter((o) => o.kind === 'image');
    return [];
  };
  const setFx = (patchFx, soon = true) => {
    fxRef.current = { ...fxRef.current, ...patchFx };
    fcRef.current.requestRenderAll();
    if (soon) commitSoon(); else commit();
    refresh();
  };
  const setAdjust = (k, v) => {
    if (!imageTargets().length) return setFx({ [k]: v });
    imageTargets().forEach((img) => {
      img.adj = { ...(img.adj || {}), [k]: v };
      applyImageFilters(img);
    });
    fcRef.current.requestRenderAll();
    commitSoon();
    refresh();
  };
  const setPreset = (p) => {
    if (!imageTargets().length) return setFx({ preset: p }, false);
    imageTargets().forEach((img) => { img.preset = p; applyImageFilters(img); });
    fcRef.current.requestRenderAll();
    commit();
  };

  const addImage = async (url) => {
    setBusy('Adding image…');
    try {
      const img = await loadImage(url);
      const { w, h: H } = sizeRef.current;
      const sc = Math.min((w * 0.6) / img.width, (H * 0.8) / img.height, 1);
      img.set({ scaleX: sc, scaleY: sc, uid: uid(), kind: 'image', name: 'Image' });
      center(img);
      addObject(img);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  };
  const replaceImage = async (o, url) => {
    setBusy('Replacing image…');
    try {
      const img = await loadImage(url);
      const tw = o.getScaledWidth();
      const sc = tw / img.width;
      img.set({ left: o.left, top: o.top, angle: o.angle, scaleX: sc, scaleY: sc, opacity: o.opacity, uid: o.uid, name: o.name, kind: 'image', adj: o.adj, preset: o.preset });
      applyImageFilters(img);
      const c = fcRef.current;
      const idx = c.getObjects().indexOf(o);
      c.remove(o);
      c.insertAt(idx, img);
      c.setActiveObject(img);
      c.requestRenderAll();
      commit();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  };
  const fillCanvas = (o) => {
    const { w, h: H } = sizeRef.current;
    const sc = Math.max(w / o.width, H / o.height);
    o.set({ scaleX: sc, scaleY: sc, angle: 0, left: (w - o.width * sc) / 2, top: (H - o.height * sc) / 2 });
    o.setCoords();
    fcRef.current.moveObjectTo(o, bgIndex());
    fcRef.current.requestRenderAll();
    commit();
  };

  const startCrop = () => {
    const c = fcRef.current;
    const { w, h: H } = sizeRef.current;
    c.discardActiveObject();
    c.getObjects().forEach((o) => { o._prevSel = o.selectable; o._prevEv = o.evented; o.set({ selectable: false, evented: false }); });
    const r = new Rect({
      left: 0, top: 0, width: w, height: H, fill: 'rgba(44,164,55,0.10)', stroke: '#2CA437', strokeWidth: 1.5, strokeDashArray: [6, 4], strokeUniform: true,
      lockRotation: true, excludeFromExport: true, hasRotatingPoint: false, lockScalingFlip: true,
    });
    r.setControlsVisibility({ mtr: false });
    r.set({ kind: 'crop' });
    c.add(r);
    c.setActiveObject(r);
    cropRef.current = r;
    c.requestRenderAll();
  };
  const endCrop = () => {
    const c = fcRef.current;
    if (!cropRef.current) return;
    c.remove(cropRef.current);
    cropRef.current = null;
    c.getObjects().forEach((o) => { if (o._prevSel !== undefined) { o.set({ selectable: o._prevSel, evented: o._prevEv }); delete o._prevSel; delete o._prevEv; } });
    c.discardActiveObject();
    c.requestRenderAll();
  };
  const cropBox = () => {
    const r = cropRef.current;
    if (!r) return { l: 0, t: 0, w: size.w, h: size.h };
    return { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width * r.scaleX), h: Math.round(r.height * r.scaleY) };
  };
  const setCrop = (w, H, keepCenter = true) => {
    const r = cropRef.current;
    if (!r) return;
    const s = sizeRef.current;
    const nw = Math.min(s.w, Math.max(20, w));
    const nh = Math.min(s.h, Math.max(20, H));
    const cx = keepCenter ? r.left + (r.width * r.scaleX) / 2 : s.w / 2;
    const cy = keepCenter ? r.top + (r.height * r.scaleY) / 2 : s.h / 2;
    r.set({ width: nw, height: nh, scaleX: 1, scaleY: 1, left: Math.min(Math.max(0, cx - nw / 2), s.w - nw), top: Math.min(Math.max(0, cy - nh / 2), s.h - nh) });
    r.setCoords();
    fcRef.current.requestRenderAll();
    refresh();
  };
  const cropRatio = (rw, rh) => {
    const s = sizeRef.current;
    let w = s.w;
    let H = (w * rh) / rw;
    if (H > s.h) { H = s.h; w = (H * rw) / rh; }
    setCrop(Math.round(w), Math.round(H), false);
  };
  const applyCrop = () => {
    const b = cropBox();
    const s = sizeRef.current;
    const l = Math.max(0, Math.min(b.l, s.w - 20));
    const t = Math.max(0, Math.min(b.t, s.h - 20));
    const w = Math.min(b.w, s.w - l);
    const H = Math.min(b.h, s.h - t);
    endCrop();
    objects().forEach((o) => {
      if (o.kind === 'background' || o.kind === 'overlay') return;
      o.set({ left: o.left - l, top: o.top - t });
      o.setCoords();
    });
    setTool(null);
    resizeCanvas(w, H);
  };

  const enterDraw = (b = brush) => {
    const c = fcRef.current;
    c.discardActiveObject();
    const pb = new PencilBrush(c);
    pb.color = rgba(b.color, b.opacity / 100);
    pb.width = b.width;
    pb.decimate = b.smooth;
    c.freeDrawingBrush = pb;
    c.isDrawingMode = true;
    c.requestRenderAll();
  };
  const updateBrush = (v) => {
    const b = { ...brush, ...v };
    setBrush(b);
    if (fcRef.current?.isDrawingMode) enterDraw(b);
  };

  function exitTool() {
    const c = fcRef.current;
    if (!c) return;
    if (tool === 'crop') endCrop();
    if (c.isDrawingMode) c.isDrawingMode = false;
    setTool(null);
  }
  function openInlineButton(g) {
    const z = zoomRef.current;
    const r = g.getBoundingRect();
    setInlineBtn({ obj: g, text: g.btn?.text || '', left: r.left * z, top: r.top * z, width: Math.max(120, r.width * z), height: r.height * z, size: (g.btn?.size || 18) * (g.scaleY || 1) * z, font: g.btn?.font, weight: g.btn?.weight || 700, color: g.btn?.color, bg: g.btn?.bg });
  }
  const closeInlineButton = (apply) => {
    const ib = inlineBtn;
    setInlineBtn(null);
    if (apply && ib && ib.text !== (ib.obj.btn?.text || '')) patchButton(ib.obj, { text: ib.text || 'Button' });
  };
  const editText = (o, atEnd = false) => {
    const c = fcRef.current;
    if (!o || o.locked) return;
    c.setActiveObject(o);
    o.enterEditing();
    if (atEnd) {
      o.selectionStart = o.selectionEnd = o.text.length;
      if (o.hiddenTextarea) o.hiddenTextarea.selectionStart = o.hiddenTextarea.selectionEnd = o.text.length;
    } else o.selectAll();
    c.requestRenderAll();
    refresh();
  };

  const openTool = (t) => {
    if (t === tool) return exitTool();
    const c = fcRef.current;
    if (tool === 'crop') endCrop();
    if (c.isDrawingMode) c.isDrawingMode = false;
    if (t === 'images') { setTool(null); setPicker('add'); return; }
    setTool(t);
    if (t === 'crop') startCrop();
    if (t === 'draw') enterDraw();
    refresh();
  };

  useEffect(() => {
    const k = (e) => {
      const c = fcRef.current;
      if (!c || isTyping(e.target) || picker || exportOpen || inlineBtn) return;
      const a = c.getActiveObject();
      if (a?.isEditing) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(); return; }
      if (a?.kind === 'text' && !a.locked && tool !== 'crop' && !mod && !e.altKey && (e.key === 'Enter' || e.key.length === 1)) {
        if (e.key === 'Enter') e.preventDefault();
        editText(a, e.key !== 'Enter');
        return;
      }
      if (a?.kind === 'button' && !a.locked && e.key === 'Enter') { e.preventDefault(); openInlineButton(a); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && a && tool !== 'crop') { e.preventDefault(); remove(); return; }
      if (e.key === 'Escape') { if (tool) exitTool(); else if (a) { c.discardActiveObject(); c.requestRenderAll(); } }
      if (a && !a.locked && a.kind !== 'background' && e.key.startsWith('Arrow')) {
        e.preventDefault();
        const d = e.shiftKey ? 10 : 1;
        a.set({ left: a.left + (e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0), top: a.top + (e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0) });
        a.setCoords();
        c.requestRenderAll();
        commitSoon();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const exportUrl = async (format, scale) => {
    const c = fcRef.current;
    const prev = c.getActiveObject();
    if (prev?.isEditing) prev.exitEditing();
    c.discardActiveObject();
    c.renderAll();
    const multiplier = scale / zoomRef.current;
    const fx = fxRef.current;
    let url;
    if (!fxActive(fx)) {
      url = c.toDataURL({ format, quality: 0.92, multiplier, enableRetinaScaling: false });
    } else {
      const raw = c.toDataURL({ format: 'png', multiplier, enableRetinaScaling: false });
      const img = new Image();
      img.src = raw;
      await img.decode();
      const src = document.createElement('canvas');
      src.width = img.naturalWidth;
      src.height = img.naturalHeight;
      src.getContext('2d').drawImage(img, 0, 0);
      const out = renderFx(src, fx, document.createElement('canvas'), scale);
      if (format === 'jpeg') {
        const flat = document.createElement('canvas');
        flat.width = out.width;
        flat.height = out.height;
        const ctx = flat.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, flat.width, flat.height);
        ctx.drawImage(out, 0, 0);
        url = flat.toDataURL('image/jpeg', 0.92);
      } else url = out.toDataURL(`image/${format}`, 0.92);
    }
    if (prev && prev.kind !== 'crop') c.setActiveObject(prev);
    c.requestRenderAll();
    return url;
  };
  const autoFormat = () => (objects().some((o) => o.kind === 'image') ? 'jpeg' : 'png');

  const insert = async () => {
    exitTool();
    setMenu(false);
    setBusy('Saving banner…');
    setError('');
    try {
      const fmt = autoFormat();
      const url = await exportUrl(fmt, 2);
      const blob = await (await fetch(url)).blob();
      const file = new File([blob], `banner-${Date.now()}.${fmt === 'jpeg' ? 'jpg' : 'png'}`, { type: blob.type });
      const src = await uploadImage(file);
      onInsert({ src, design: snapshot(), width: sizeRef.current.w, height: sizeRef.current.h });
    } catch (e) {
      setBusy('');
      setError(/tainted|insecure|security/i.test(e.message || '') ? 'One of the images blocks export (CORS). Replace it with an image from your library and try again.' : e.message || 'Could not save the banner');
    }
  };

  const layerList = useMemo(() => {
    if (!fc || !layersOpen) return [];
    return objects().slice().reverse().map((o) => {
      let thumb = '';
      try {
        const max = Math.max(o.getScaledWidth(), o.getScaledHeight()) || 1;
        thumb = o.visible === false ? '' : o.toDataURL({ multiplier: Math.min(1, 72 / max), format: 'png' });
      } catch { }
      return { o, thumb };
    });
  }, [fc, layersOpen, tick]);

  const onLayerDrop = (target) => {
    if (!dragLayer || dragLayer === target) return;
    const c = fcRef.current;
    const to = Math.max(bgIndex(), c.getObjects().indexOf(target));
    c.moveObjectTo(dragLayer, to);
    c.requestRenderAll();
    setDragLayer(null);
    commit();
  };

  const selectLayer = (o) => {
    const c = fcRef.current;
    if (tool === 'crop' || o.visible === false || o.kind === 'overlay') return;
    if (c.isDrawingMode) exitTool();
    c.setActiveObject(o);
    c.requestRenderAll();
    refresh();
  };

  const kind = active?.kind || (isMulti ? 'multi' : null);
  const targets = tool === 'adjust' || tool === 'filters' ? imageTargets() : [];
  const wholeBanner = !targets.length;
  const adj = wholeBanner ? fxRef.current : targets[0]?.adj || {};
  const currentPreset = wholeBanner ? fxRef.current.preset || 'none' : targets[0]?.preset || 'none';
  const filterThumb = useMemo(() => {
    if (tool !== 'filters' || !fcRef.current) return '';
    if (targets[0]?.getSrc) return targets[0].getSrc();
    try { return fcRef.current.toDataURL({ format: 'jpeg', quality: 0.7, multiplier: 160 / (sizeRef.current.w * zoomRef.current) }); } catch { return ''; }
  }, [tool, active, h.idx]);
  const targetChip = (
    <span className="be-target">{wholeBanner ? <><MdLayers size={14} /> Whole banner</> : <><MdImage size={14} /> Selected image</>}<i>{wholeBanner ? 'Select an image to edit only that photo' : 'Click empty space to edit the whole banner'}</i></span>
  );
  const crop = tool === 'crop' ? cropBox() : null;
  const bgObj = objects().find((o) => o.kind === 'background');

  const props = active && tool !== 'crop' && !fc?.isDrawingMode && (
    <div className="be-props" onMouseDown={(e) => e.stopPropagation()}>
      {kind === 'text' && (
        <>
          {!active.isEditing && <button className="be-pbtn accent" title="Edit text (double-click or press Enter)" onClick={() => editText(active)}><MdEdit size={16} /> Edit text</button>}
          <select className="be-select" value={active.fontFamily} onChange={(e) => setFont(active, e.target.value)}>
            {ALL_FONTS.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
          </select>
          <Num value={Math.round(active.fontSize * (active.scaleY || 1))} min={6} max={400} unit="px" onChange={(v) => patch(active, { fontSize: v / (active.scaleY || 1) })} />
          <ColorBtn value={active.fill} title="Text color" onChange={(v) => patch(active, { fill: v }, true)} />
          <div className="be-seg">
            <button className={Number(active.fontWeight) >= 600 || active.fontWeight === 'bold' ? 'on' : ''} title="Bold" onClick={() => patch(active, { fontWeight: Number(active.fontWeight) >= 600 || active.fontWeight === 'bold' ? 400 : 700 })}><MdFormatBold size={18} /></button>
            <button className={active.fontStyle === 'italic' ? 'on' : ''} title="Italic" onClick={() => patch(active, { fontStyle: active.fontStyle === 'italic' ? 'normal' : 'italic' })}><MdFormatItalic size={18} /></button>
            <button className={active.underline ? 'on' : ''} title="Underline" onClick={() => patch(active, { underline: !active.underline })}><MdFormatUnderlined size={18} /></button>
          </div>
          <div className="be-seg">
            {[['left', MdFormatAlignLeft], ['center', MdFormatAlignCenter], ['right', MdFormatAlignRight]].map(([a, I]) => (
              <button key={a} className={active.textAlign === a ? 'on' : ''} title={`Align ${a}`} onClick={() => patch(active, { textAlign: a })}><I size={18} /></button>
            ))}
          </div>
          <label className="be-lbl" title="Line height">LH<Num value={Number(active.lineHeight.toFixed(2))} min={0.6} max={3} step={0.05} onChange={(v) => patch(active, { lineHeight: v })} width={52} /></label>
          <label className="be-lbl" title="Letter spacing">LS<Num value={Math.round(active.charSpacing)} min={-200} max={1500} step={10} onChange={(v) => patch(active, { charSpacing: v })} width={56} /></label>
          <ColorBtn value={active.backgroundColor} allowNone title="Text background" onChange={(v) => patch(active, { backgroundColor: v || '' }, true)} />
        </>
      )}
      {kind === 'button' && (
        <>
          <button className="be-pbtn accent" title="Edit on canvas (double-click)" onClick={() => openInlineButton(active)}><MdEdit size={16} /> Edit</button>
          <input className="be-text-in" value={active.btn?.text || ''} placeholder="Button text" onChange={(e) => patchButton(active, { text: e.target.value }, true)} />
          <select className="be-select" value={active.btn?.font} onChange={async (e) => { const f = e.target.value; try { await document.fonts.load(`700 20px "${f}"`); } catch { } patchButton(active, { font: f }); }}>
            {ALL_FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <Num value={active.btn?.size || 18} min={8} max={120} unit="px" onChange={(v) => patchButton(active, { size: v })} />
          <span className="be-cap">Fill</span><ColorBtn value={active.btn?.bg} allowNone title="Button color" onChange={(v) => patchButton(active, { bg: v }, true)} />
          <span className="be-cap">Text</span><ColorBtn value={active.btn?.color} title="Text color" onChange={(v) => patchButton(active, { color: v }, true)} />
          <label className="be-lbl" title="Corner radius">R<Num value={Math.min(999, active.btn?.rx ?? 8)} min={0} max={999} onChange={(v) => patchButton(active, { rx: v })} width={52} /></label>
          <label className="be-lbl" title="Border width">B<Num value={active.btn?.border || 0} min={0} max={12} onChange={(v) => patchButton(active, { border: v })} width={46} /></label>
          {!!active.btn?.border && <ColorBtn value={active.btn?.borderColor} title="Border color" onChange={(v) => patchButton(active, { borderColor: v }, true)} />}
        </>
      )}
      {kind === 'shape' && (
        <>
          {active.shapeName !== 'line' && <><span className="be-cap">Fill</span><ColorBtn value={active.fill} allowNone title="Fill" onChange={(v) => patch(active, { fill: v || 'rgba(0,0,0,0)' }, true)} /></>}
          <span className="be-cap">Stroke</span><ColorBtn value={active.stroke} allowNone title="Stroke" onChange={(v) => patch(active, { stroke: v || null, strokeWidth: v ? active.strokeWidth || 2 : 0 }, true)} />
          <label className="be-lbl" title="Stroke width">W<Num value={active.strokeWidth || 0} min={0} max={60} onChange={(v) => patch(active, { strokeWidth: v })} width={48} /></label>
          {active.type === 'rect' && <label className="be-lbl" title="Corner radius">R<Num value={active.rx || 0} min={0} max={500} onChange={(v) => patch(active, { rx: v, ry: v })} width={52} /></label>}
        </>
      )}
      {kind === 'drawing' && (
        <>
          <span className="be-cap">Color</span><ColorBtn value={active.stroke} title="Stroke" onChange={(v) => patch(active, { stroke: v }, true)} />
          <label className="be-lbl" title="Width">W<Num value={active.strokeWidth || 1} min={1} max={100} onChange={(v) => patch(active, { strokeWidth: v })} width={48} /></label>
        </>
      )}
      {kind === 'image' && (
        <>
          <button className="be-pbtn" onClick={() => setPicker('replace')}><MdImage size={16} /> Replace</button>
          <button className="be-pbtn" onClick={() => fillCanvas(active)}><MdFitScreen size={16} /> Fill canvas</button>
          <button className="be-pbtn" onClick={() => openTool('adjust')}><MdTune size={16} /> Adjust</button>
          <button className="be-pbtn" onClick={() => openTool('filters')}><MdFilterVintage size={16} /> Filters</button>
        </>
      )}
      {kind === 'background' && (
        <>
          <div className="be-seg">
            <button className={!active.bgGrad ? 'on' : ''} title="Solid" onClick={() => setBackground({ mode: 'solid', from: active.bgGrad?.from || toHex(active.fill) })}><MdSquare size={16} /></button>
            <button className={active.bgGrad ? 'on' : ''} title="Gradient" onClick={() => setBackground({ mode: 'gradient' })}><MdGradient size={16} /></button>
          </div>
          {active.bgGrad ? (
            <>
              <ColorBtn value={active.bgGrad.from} title="From" onChange={(v) => setBackground({ from: v, mode: 'gradient' })} />
              <ColorBtn value={active.bgGrad.to} title="To" onChange={(v) => setBackground({ to: v, mode: 'gradient' })} />
              <label className="be-lbl" title="Angle">∠<Num value={active.bgGrad.angle || 0} min={0} max={360} unit="°" onChange={(v) => setBackground({ angle: v, mode: 'gradient' })} width={60} /></label>
            </>
          ) : <ColorBtn value={typeof active.fill === 'string' ? active.fill : '#FFFFFF'} title="Background color" onChange={(v) => setBackground({ mode: 'solid', from: v })} />}
          <span className="be-cap">Size</span>
          <Num value={size.w} min={100} max={1400} unit="W" onChange={(v) => resizeCanvas(v, size.h)} width={74} />
          <Num value={size.h} min={40} max={2000} unit="H" onChange={(v) => resizeCanvas(size.w, v)} width={74} />
        </>
      )}
      {kind !== 'background' && (
        <>
          <span className="be-div" />
          <label className="be-lbl" title="Opacity"><MdOpacity size={16} /><Num value={Math.round((active.opacity ?? 1) * 100)} min={0} max={100} unit="%" onChange={(v) => patch(active, { opacity: v / 100 })} width={60} /></label>
          {!isMulti && (
            <>
              <button className="be-ibtn" title="Bring forward" onClick={() => moveLayer(active, 1)}><MdFlipToFront size={18} /></button>
              <button className="be-ibtn" title="Send backward" onClick={() => moveLayer(active, -1)}><MdFlipToBack size={18} /></button>
              <button className="be-ibtn" title="Duplicate (Ctrl+D)" onClick={() => duplicate()}><MdContentCopy size={17} /></button>
              <button className="be-ibtn" title={active.locked ? 'Unlock' : 'Lock'} onClick={() => setLock(active, !active.locked)}>{active.locked ? <MdLock size={17} /> : <MdLockOpen size={17} />}</button>
            </>
          )}
          <button className="be-ibtn danger" title="Delete (Del)" onClick={remove}><MdDeleteOutline size={18} /></button>
        </>
      )}
    </div>
  );

  let dock;
  if (!tool) {
    dock = (
      <div className="be-tools">
        {TOOLS.map(([k, l, I]) => (
          <button key={k} className="be-tool" onClick={() => openTool(k)}><I size={21} /><span>{l}</span></button>
        ))}
        <button className="be-tool" onClick={() => openTool('zoom')}><MdZoomIn size={21} /><span>{Math.round(zoom * 100)}%</span></button>
      </div>
    );
  } else {
    let body = null;
    if (tool === 'overlay') {
      const o = overlay?.ovl || { mode: 'solid', color: '#000000', color2: '#2CA437', angle: 180 };
      body = (
        <div className="be-sub-row">
          <div className="be-modes">
            <button className={o.mode === 'solid' ? 'on' : ''} onClick={() => setOverlay({ mode: 'solid' })}><MdSquare size={15} /> Solid</button>
            <button className={o.mode === 'gradient' ? 'on' : ''} onClick={() => setOverlay({ mode: 'gradient' })}><MdGradient size={15} /> Gradient</button>
          </div>
          <div className="be-field"><span>Color</span><ColorBtn value={o.color} onChange={(v) => setOverlay({ color: v })} /></div>
          {o.mode === 'gradient' && <div className="be-field"><span>To</span><ColorBtn value={o.color2} onChange={(v) => setOverlay({ color2: v })} /></div>}
          {o.mode === 'gradient' && <div className="be-field"><span>Angle</span><Num value={o.angle} min={0} max={360} unit="°" onChange={(v) => setOverlay({ angle: v })} width={66} /></div>}
          <div className="be-field grow">
            <span>Opacity</span>
            <Slider value={Math.round((overlay?.opacity ?? 0) * 100)} min={0} max={100} step={1} unit="%" onChange={(v) => setOverlay({ opacity: v / 100 })} />
          </div>
          <div className="be-field"><span>Mode</span>
            <select className="be-select" value={overlay?.globalCompositeOperation || 'source-over'} onChange={(e) => setOverlay({ blend: e.target.value })}>
              {BLENDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
          {overlay && <button className="be-pbtn" onClick={removeOverlay}><MdDeleteOutline size={16} /> Remove</button>}
        </div>
      );
    } else if (tool === 'text') {
      body = (
        <div className="be-strip">
          {TEXT_PRESETS.map((p) => (
            <button key={p.label} className="be-preset" onClick={async () => {
              try { await document.fonts.load(`${p.add.weight || 400} 32px "${p.add.font}"`); } catch { }
              const t = makeText(p.add.text, p.add);
              center(t);
              addObject(t);
            }}><span style={p.css}>{p.label}</span></button>
          ))}
        </div>
      );
    } else if (tool === 'buttons') {
      body = (
        <div className="be-strip">
          {BUTTON_PRESETS.map((p, i) => {
            const s = { ...p.spec };
            return (
              <button key={i} className={`be-preset btn${p.dark ? ' dark' : ''}`} onClick={() => { const g = makeButton(s); center(g); addObject(g); }}>
                <span style={{ background: s.bg || 'transparent', color: s.color, border: s.border ? `${s.border}px solid ${s.borderColor}` : '0', borderRadius: Math.min(s.rx ?? 8, 40), padding: `${Math.round((s.padY ?? 12) * 0.6)}px ${Math.round((s.padX ?? 28) * 0.7)}px`, fontSize: Math.min(15, (s.size || 18) * 0.75), fontWeight: 700, fontFamily: 'Poppins' }}>{p.label}</span>
              </button>
            );
          })}
        </div>
      );
    } else if (tool === 'crop') {
      body = (
        <div className="be-sub-row">
          <div className="be-field"><span>Width</span><Num value={crop.w} min={20} max={size.w} unit="px" onChange={(v) => setCrop(v, crop.h)} width={92} /></div>
          <div className="be-field"><span>Height</span><Num value={crop.h} min={20} max={size.h} unit="px" onChange={(v) => setCrop(crop.w, v)} width={92} /></div>
          <div className="be-ratios">
            {[['1:1', 1, 1], ['4:3', 4, 3], ['16:9', 16, 9], ['2:1', 2, 1], ['3:1', 3, 1]].map(([l, a, b]) => <button key={l} onClick={() => cropRatio(a, b)}>{l}</button>)}
            <button onClick={() => setCrop(size.w, size.h, false)}>Full</button>
          </div>
          <button className="be-apply" onClick={applyCrop}>Apply ✓</button>
        </div>
      );
    } else if (tool === 'adjust') {
      body = (
        <div className="be-adjust-wrap">
          {targetChip}
          <div className="be-adjust">
            {ADJUST.map(([k, l, min, max, step, def]) => {
              const I = ADJUST_ICONS[k];
              return <Slider key={k} label={<><I size={15} /> {l}</>} value={adj[k] ?? def} min={min} max={max} step={step} onChange={(v) => setAdjust(k, v)} onReset={() => setAdjust(k, def)} />;
            })}
          </div>
        </div>
      );
    } else if (tool === 'filters') {
      body = (
        <div className="be-strip">
          <div className="be-strip-lead">{targetChip}</div>
          {PRESETS.map(([k, l, css]) => (
            <button key={k} className={`be-filter${currentPreset === k ? ' on' : ''}`} onClick={() => setPreset(k)}>
              {currentPreset === k && <span className="be-filter-check">✓</span>}
              <span className="be-filter-img" style={{ backgroundImage: filterThumb ? `url("${filterThumb}")` : undefined, filter: css }} />
              <b>{l}</b>
            </button>
          ))}
        </div>
      );
    } else if (tool === 'shapes') {
      body = (
        <div className="be-strip">
          {SHAPES.map(([k, l]) => (
            <button key={k} className="be-shape" title={l} onClick={() => { const s = makeShape(k, { w: 140, h: k === 'line' ? 4 : 140 }); center(s); addObject(s); }} dangerouslySetInnerHTML={{ __html: shapeSvg(k) }} />
          ))}
        </div>
      );
    } else if (tool === 'draw') {
      body = (
        <div className="be-sub-row">
          <div className="be-field"><span>Color</span><ColorBtn value={brush.color} onChange={(v) => updateBrush({ color: v })} /></div>
          <div className="be-field grow"><span>Width</span><Slider value={brush.width} min={1} max={80} step={1} unit="px" onChange={(v) => updateBrush({ width: v })} /></div>
          <div className="be-field grow"><span>Opacity</span><Slider value={brush.opacity} min={5} max={100} step={1} unit="%" onChange={(v) => updateBrush({ opacity: v })} /></div>
          <div className="be-field grow"><span>Smoothing</span><Slider value={brush.smooth} min={0} max={20} step={1} unit="" onChange={(v) => updateBrush({ smooth: v })} /></div>
        </div>
      );
    } else if (tool === 'zoom') {
      body = (
        <div className="be-sub-row center">
          <button className="be-pbtn" onClick={() => setZoom(zoom - 0.1)}><MdZoomOut size={18} /></button>
          <Num value={Math.round(zoom * 100)} min={10} max={400} unit="%" onChange={(v) => setZoom(v / 100)} width={80} />
          <button className="be-pbtn" onClick={() => setZoom(zoom + 0.1)}><MdZoomIn size={18} /></button>
          <button className="be-pbtn" onClick={() => setZoom(fitZoom())}><MdFitScreen size={17} /> Fit</button>
          <button className="be-pbtn" onClick={() => setZoom(1)}>100%</button>
        </div>
      );
    }
    dock = (
      <div className="be-sub">
        <button className="be-sub-x" title="Close" onClick={exitTool}><MdClose size={22} /></button>
        <div className="be-sub-body">{body}</div>
      </div>
    );
  }

  return (
    <div className="be-back">
      <div className="be-shell">
        <header className="be-head">
          <div className="be-title">
            {onBack && <button className="be-back-btn" title="Back to library" onClick={onBack}><MdArrowBack size={18} /></button>}
            <b>{title}</b>
            <span className="be-help" title="Double-click text to edit · Del removes · Ctrl+Z undo · Ctrl+D duplicate · Arrow keys nudge"><MdHelpOutline size={17} /></span>
          </div>
          <div className="be-hist">
            <button disabled={!canUndo} onClick={undo}><MdUndo size={17} /> Undo</button>
            <button disabled={!canRedo} onClick={redo}><MdRedo size={17} /> Redo</button>
          </div>
          <div className="be-actions">
            <button className="be-cancel" onClick={onClose}>Cancel</button>
            <div className="be-split">
              <button className="be-insert" disabled={!ready || !!busy} onClick={insert}><MdAdd size={18} /> Insert</button>
              <button className="be-insert caret" disabled={!ready || !!busy} onClick={() => setMenu((m) => !m)}><MdKeyboardArrowDown size={20} /></button>
              {menu && (
                <div className="be-menu" onMouseLeave={() => setMenu(false)}>
                  <button onClick={() => { setMenu(false); insert(); }}><MdAdd size={16} /> Insert into email</button>
                  <button onClick={() => { setMenu(false); setExportOpen(true); }}><MdDownload size={16} /> Download image…</button>
                </div>
              )}
            </div>
          </div>
        </header>
        <div className="be-main">
          <aside className={`be-layers${layersOpen ? ' open' : ''}`}>
            <p className="be-layers-title">Layers</p>
            <div className="be-layers-list">
              {layerList.map(({ o, thumb }) => (
                <div key={o.uid || o.name}
                  className={`be-layer${active === o ? ' on' : ''}${o.visible === false ? ' hidden' : ''}${dragLayer === o ? ' dragging' : ''}`}
                  draggable={o.kind !== 'background'}
                  onDragStart={() => setDragLayer(o)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); onLayerDrop(o); }}
                  onDragEnd={() => setDragLayer(null)}
                  onClick={() => selectLayer(o)}
                >
                  <span className="be-layer-thumb">{thumb ? <img src={thumb} alt="" /> : null}{o.locked || o.kind === 'background' ? <MdLock size={10} className="be-layer-lock" /> : null}</span>
                  <span className="be-layer-name">{o.name || o.kind}</span>
                  <button title={o.visible === false ? 'Show' : 'Hide'} onClick={(e) => { e.stopPropagation(); setVisible(o, o.visible === false); }}>{o.visible === false ? <MdVisibilityOff size={16} /> : <MdVisibility size={16} />}</button>
                  {o.kind !== 'background' && <button title="Duplicate" onClick={(e) => { e.stopPropagation(); duplicate(o); }}><MdContentCopy size={14} /></button>}
                  {o.kind !== 'background' && <button title="Opacity" className={layerOpacity === o ? 'on' : ''} onClick={(e) => { e.stopPropagation(); setLayerMenu(null); setLayerOpacity(layerOpacity === o ? null : o); }}><MdTonality size={15} /></button>}
                  <button title={o.locked ? 'Unlock' : 'Lock'} onClick={(e) => { e.stopPropagation(); setLock(o, !o.locked); }}>{o.locked ? <MdLock size={15} /> : <MdLockOpen size={15} />}</button>
                  {o.kind !== 'background' && (
                    <button title="More" onClick={(e) => { e.stopPropagation(); setLayerOpacity(null); setLayerMenu(layerMenu === o ? null : o); }}><MdMoreHoriz size={17} /></button>
                  )}
                  {layerOpacity === o && (
                    <div className="be-layer-op" onClick={(e) => e.stopPropagation()}>
                      <span>Opacity</span>
                      <input type="range" min={0} max={100} value={Math.round((o.opacity ?? 1) * 100)} style={{ '--fill': `${Math.round((o.opacity ?? 1) * 100)}%` }} onChange={(e) => patch(o, { opacity: Number(e.target.value) / 100 }, true)} />
                      <Num value={Math.round((o.opacity ?? 1) * 100)} min={0} max={100} unit="%" onChange={(v) => patch(o, { opacity: v / 100 }, true)} width={62} />
                    </div>
                  )}
                  {layerMenu === o && (
                    <div className="be-layer-menu" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => { moveLayer(o, 'front'); setLayerMenu(null); }}>Bring to front</button>
                      <button onClick={() => { moveLayer(o, 1); setLayerMenu(null); }}>Bring forward</button>
                      <button onClick={() => { moveLayer(o, -1); setLayerMenu(null); }}>Send backward</button>
                      <button onClick={() => { moveLayer(o, 'back'); setLayerMenu(null); }}>Send to back</button>
                      <button className="danger" onClick={() => { const c = fcRef.current; c.remove(o); c.discardActiveObject(); c.requestRenderAll(); setLayerMenu(null); commit(); }}>Delete</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </aside>
          <button className={`be-layers-tab${layersOpen ? ' open' : ''}`} onClick={() => setLayersOpen((v) => !v)}>
            {layersOpen ? <MdChevronLeft size={18} /> : <><span>LAYERS</span><MdChevronRight size={16} /></>}
          </button>
          <div className="be-stage" ref={stageRef} onMouseDown={(e) => {
            if (e.target === e.currentTarget && fcRef.current && tool !== 'crop') { fcRef.current.discardActiveObject(); fcRef.current.requestRenderAll(); }
          }}>
            {props}
            <div className="be-art" style={{ width: Math.round(size.w * zoom), height: Math.round(size.h * zoom) }}>
              <div ref={hostRef} />
              {crop && (
                <span className="be-crop-size" style={{ left: (crop.l + crop.w / 2) * zoom, top: Math.min((crop.t + crop.h) * zoom + 8, size.h * zoom - 26) }}>{crop.w} × {crop.h}</span>
              )}
              {inlineBtn && (
                <input className="be-inline" autoFocus value={inlineBtn.text}
                  style={{ left: inlineBtn.left, top: inlineBtn.top, width: inlineBtn.width, height: inlineBtn.height, fontSize: inlineBtn.size, fontFamily: inlineBtn.font, fontWeight: inlineBtn.weight, color: inlineBtn.color, background: inlineBtn.bg || '#FFFFFF' }}
                  onChange={(e) => setInlineBtn({ ...inlineBtn, text: e.target.value })}
                  onFocus={(e) => e.target.select()}
                  onBlur={() => closeInlineButton(true)}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.preventDefault(); closeInlineButton(false); } }} />
              )}
            </div>
            {!ready && !error && <div className="be-loading"><span className="ip-spin" /><p>Preparing editor…</p></div>}
          </div>
          <div className="be-dock">{dock}</div>
          {error && <div className="be-error" onClick={() => setError('')}>{error}<MdClose size={15} /></div>}
          {busy && <div className="be-busy"><span className="ip-spin" /><p>{busy}</p></div>}
        </div>
      </div>
      {picker && (
        <ImagePicker title={picker === 'replace' ? 'Replace Image' : 'Add Image'} initialTab="library"
          onPick={(url) => { const mode = picker; setPicker(null); if (mode === 'replace' && active?.kind === 'image') replaceImage(active, url); else addImage(url); }}
          onClose={() => setPicker(null)} />
      )}
      {exportOpen && <ExportDialog onClose={() => setExportOpen(false)} auto={autoFormat()} exportUrl={exportUrl} size={size} />}
    </div>
  );
}

function ExportDialog({ onClose, auto, exportUrl, size }) {
  const [format, setFormat] = useState('auto');
  const [scale, setScale] = useState(1);
  const fmt = format === 'auto' ? auto : format;
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    let url;
    try { url = await exportUrl(fmt, scale); } catch { setBusy(false); return; }
    const a = document.createElement('a');
    a.href = url;
    a.download = `banner.${fmt === 'jpeg' ? 'jpg' : fmt}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    onClose();
  };
  return (
    <div className="ip-back be-exp-back" onMouseDown={onClose}>
      <div className="be-exp" onMouseDown={(e) => e.stopPropagation()}>
        <div className="be-exp-head">
          <div><h3>Export image</h3><p>Download the canvas as an image file</p></div>
          <button className="ip-x" onClick={onClose}><MdClose size={20} /></button>
        </div>
        <label className="be-exp-l">Format</label>
        <select className="be-select wide" value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="auto">Auto ({auto.toUpperCase()})</option>
          <option value="png">PNG</option>
          <option value="jpeg">JPEG</option>
          <option value="webp">WEBP</option>
        </select>
        <div className="be-exp-l row"><span>Scale</span><span>{scale.toFixed(2)}x · {Math.round(size.w * scale)}×{Math.round(size.h * scale)}px</span></div>
        <div className="be-exp-row">
          <input className="be-range" type="range" min={0.5} max={4} step={0.25} value={scale} style={{ '--fill': `${((scale - 0.5) / 3.5) * 100}%` }} onChange={(e) => setScale(Number(e.target.value))} />
          <Num value={scale} min={0.25} max={4} step={0.25} unit="x" onChange={setScale} width={66} />
        </div>
        <div className="be-exp-foot">
          <button className="be-cancel" onClick={onClose}>Cancel</button>
          <button className="be-insert solo" disabled={busy} onClick={download}><MdDownload size={17} /> {busy ? 'Preparing…' : 'Download'}</button>
        </div>
      </div>
    </div>
  );
}

export default function BannerStudio({ design, title = 'Banner Editor', onInsert, onClose }) {
  const [seed, setSeed] = useState(design ? { design } : null);
  const [view, setView] = useState(design ? 'editor' : 'library');
  if (view === 'library') {
    return <Library onClose={onClose} onUse={(tpl) => { setSeed({ tpl }); setView('editor'); }} onImage={(image) => { setSeed({ image }); setView('editor'); }} />;
  }
  return <Editor key={JSON.stringify(Object.keys(seed || {})) + (seed?.tpl?.id || '')} seed={seed} title={title} onInsert={onInsert} onClose={onClose} onBack={design ? null : () => setView('library')} />;
}
