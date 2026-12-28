import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function hexToHsv(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return { h: 0, s: 0, v: 0 };
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}

export function hsvToHex({ h, s, v }) {
  const f = (k) => {
    const x = (k + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(x, 4 - x, 1));
  };
  return `#${[f(5), f(3), f(1)].map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

const SWATCHES = ['#000000', '#FFFFFF', '#E53935', '#FB8C00', '#FDD835', '#43A047', '#00ACC1', '#1E88E5', '#3949AB', '#8E24AA', '#D81B60', '#6D4C41', '#757575', '#00AB55'];

function useDrag(onMove) {
  const ref = useRef(null);
  const start = (e) => {
    e.preventDefault();
    const el = ref.current;
    const at = (ev) => {
      const r = el.getBoundingClientRect();
      onMove(clamp((ev.clientX - r.left) / r.width, 0, 1), clamp((ev.clientY - r.top) / r.height, 0, 1));
    };
    at(e);
    el.setPointerCapture?.(e.pointerId);
    const move = (ev) => at(ev);
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  return [ref, start];
}

export default function ColorPopover({ anchor, value, onChange, onClose, extraDocs = [], recent = [], onClear, clearLabel = 'No color' }) {
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [text, setText] = useState(value || '#000000');
  const box = useRef(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  useLayoutEffect(() => {
    const r = anchor?.getBoundingClientRect();
    if (!r) return;
    const w = 232;
    setPos({ top: r.bottom + 6, left: clamp(r.left, 8, window.innerWidth - w - 8) });
  }, [anchor]);

  useEffect(() => {
    const away = (e) => {
      if (box.current?.contains(e.target) || anchor?.contains(e.target)) return;
      onClose();
    };
    const key = (e) => e.key === 'Escape' && onClose();
    const docs = [document, ...extraDocs.filter(Boolean)];
    docs.forEach((d) => { d.addEventListener('mousedown', away, true); d.addEventListener('keydown', key, true); });
    return () => docs.forEach((d) => { d.removeEventListener('mousedown', away, true); d.removeEventListener('keydown', key, true); });
  }, [anchor, onClose, extraDocs]);

  const emit = (next) => {
    setHsv(next);
    const hex = hsvToHex(next);
    setText(hex);
    onChange(hex);
  };

  const [svRef, svStart] = useDrag((x, y) => emit({ ...hsv, s: x, v: 1 - y }));
  const [hueRef, hueStart] = useDrag((x) => emit({ ...hsv, h: x * 359.9 }));

  const typeHex = (raw) => {
    const t = raw.startsWith('#') ? raw : `#${raw}`;
    setText(t.toUpperCase());
    if (/^#[0-9a-f]{6}$/i.test(t)) {
      setHsv(hexToHsv(t));
      onChange(t.toUpperCase());
    } else if (/^#[0-9a-f]{3}$/i.test(t)) {
      const full = `#${t.slice(1).split('').map((c) => c + c).join('')}`.toUpperCase();
      setHsv(hexToHsv(full));
      onChange(full);
    }
  };

  const pick = (hex) => {
    setHsv(hexToHsv(hex));
    setText(hex);
    onChange(hex);
  };

  const hueColor = hsvToHex({ h: hsv.h, s: 1, v: 1 });
  const current = hsvToHex(hsv);
  const swatches = [...new Set([...recent, ...SWATCHES])].slice(0, 14);

  return (
    <div ref={box} className="cp-pop" style={{ top: pos.top, left: pos.left }} onMouseDown={(e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }}>
      <div
        ref={svRef}
        className="cp-sv"
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hueColor})` }}
        onPointerDown={svStart}
      >
        <span className="cp-dot" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: current }} />
      </div>
      <div ref={hueRef} className="cp-hue" onPointerDown={hueStart}>
        <span className="cp-dot" style={{ left: `${(hsv.h / 360) * 100}%`, top: '50%', background: hueColor }} />
      </div>
      <div className="cp-row">
        <span className="cp-chip" style={{ background: current }} />
        <input
          className="cp-hex"
          value={text}
          maxLength={7}
          spellCheck={false}
          onChange={(e) => typeHex(e.target.value.trim())}
          onKeyDown={(e) => e.key === 'Enter' && onClose()}
        />
      </div>
      <div className="cp-swatches">
        {swatches.map((c) => (
          <button key={c} title={c} className={`cp-sw${c === current ? ' on' : ''}`} style={{ background: c }} onClick={() => pick(c)} />
        ))}
      </div>
      {onClear && <button className="cp-clear" onClick={onClear}>{clearLabel}</button>}
    </div>
  );
}
