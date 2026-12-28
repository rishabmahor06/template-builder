import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MdLink, MdLinkOff, MdClose } from 'react-icons/md';

export const normalizeUrl = (raw) => {
  const v = raw.trim();
  if (!v) return '';
  if (/^(https?:|mailto:|tel:|sms:|#|\/|\{\{|\*\||%%|\[)/i.test(v)) return v;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return `mailto:${v}`;
  if (/^\+?[\d\s()-]{6,}$/.test(v)) return `tel:${v.replace(/[^\d+]/g, '')}`;
  return `https://${v}`;
};

export const LINK_DEFAULT = { kind: 'default', color: '#1A73E8', underline: true, bold: false, hl: '', btnBg: '#1A73E8', btnColor: '#FFFFFF', shape: 'rounded', size: 'm' };

const SIZES = { s: '7px 14px', m: '10px 22px', l: '14px 30px' };
const FONT = { s: 13, m: 15, l: 17 };
const RADIUS = { square: '0px', rounded: '6px', pill: '999px' };
const SWATCHES = ['#1A73E8', '#111827', '#D4141C', '#16A34A', '#F59E0B', '#7B6CF6', '#EC4899', '#FFFFFF'];
const HL = ['', '#FFF59D', '#C8E6C9', '#BBDEFB', '#FFCDD2', '#E1BEE7'];

export function linkCss(st) {
  if (st.kind === 'button') {
    return `display:inline-block;background-color:${st.btnBg};color:${st.btnColor};padding:${SIZES[st.size] || SIZES.m};border-radius:${RADIUS[st.shape] || RADIUS.rounded};font-size:${FONT[st.size] || FONT.m}px;font-weight:700;line-height:1.2;text-decoration:none;text-align:center`;
  }
  if (st.kind === 'custom') {
    return [`color:${st.color}`, `text-decoration:${st.underline ? 'underline' : 'none'}`, st.bold && 'font-weight:700', st.hl && `background-color:${st.hl}`, st.hl && 'padding:0 2px'].filter(Boolean).join(';');
  }
  return '';
}

const toHex = (v) => {
  const c = String(v || '').match(/[\d.]+/g);
  if (!c || c.length < 3 || (c.length > 3 && Number(c[3]) === 0)) return '';
  return `#${c.slice(0, 3).map((x) => Number(x).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
};

export function readLinkStyle(a) {
  if (!a) return { ...LINK_DEFAULT };
  const s = a.style;
  if (a.getAttribute('data-me-btn')) {
    const pad = Object.entries(SIZES).find(([, v]) => v === s.padding)?.[0] || 'm';
    const shape = Object.entries(RADIUS).find(([, v]) => v === s.borderRadius)?.[0] || 'rounded';
    return { ...LINK_DEFAULT, kind: 'button', btnBg: toHex(s.backgroundColor) || LINK_DEFAULT.btnBg, btnColor: toHex(s.color) || LINK_DEFAULT.btnColor, size: pad, shape };
  }
  if (s.color || s.backgroundColor || s.textDecoration || s.fontWeight) {
    return { ...LINK_DEFAULT, kind: 'custom', color: toHex(s.color) || LINK_DEFAULT.color, underline: !/none/.test(s.textDecoration || s.textDecorationLine || ''), bold: Number(s.fontWeight) >= 600 || s.fontWeight === 'bold', hl: toHex(s.backgroundColor) };
  }
  return { ...LINK_DEFAULT };
}

function Swatches({ value, onChange, list, allowNone }) {
  return (
    <div className="lp-sw">
      {list.map((c) => (
        <button key={c || 'none'} type="button" title={c || 'None'} className={`lp-dot ${value === c ? 'on' : ''} ${c ? '' : 'none'}`} style={c ? { background: c } : undefined} onClick={() => onChange(c)} />
      ))}
      {allowNone !== false && (
        <label className="lp-dot pick" title="Custom color">
          <input type="color" value={value || '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())} />
        </label>
      )}
    </div>
  );
}

export default function LinkPopover({ anchor, initial, onApply, onRemove, onClose, extraDocs = [], text = '' }) {
  const [url, setUrl] = useState(initial?.href || '');
  const [newTab, setNewTab] = useState(initial ? initial.newTab : true);
  const [st, setSt] = useState(initial?.style || { ...LINK_DEFAULT });
  const box = useRef(null);
  const input = useRef(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const set = (k, v) => setSt((o) => ({ ...o, [k]: v }));

  useLayoutEffect(() => {
    const r = anchor?.getBoundingClientRect();
    if (!r) return;
    const w = 480;
    setPos({ top: r.bottom + 8, left: Math.max(8, Math.min(r.left - w / 2 + r.width / 2, window.innerWidth - w - 8)) });
    requestAnimationFrame(() => input.current?.focus());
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
  }, [anchor, onClose]);

  const apply = () => {
    const href = normalizeUrl(url);
    if (!href) return;
    onApply(href, newTab, st);
  };

  const label = (text || '').trim().slice(0, 40) || 'Your link text';

  return (
    <div ref={box} className="lp-pop" style={{ top: pos.top, left: Math.max(8, pos.left) }}>
      <div className="lp-head">
        <h4>Link</h4>
        <button className="lp-x" onClick={onClose} title="Close"><MdClose size={18} /></button>
      </div>
      <input
        ref={input}
        className="lp-input"
        value={url}
        placeholder="Enter the URL"
        onChange={(e) => setUrl(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && apply()}
      />
      <label className="lp-check">
        <input type="checkbox" checked={newTab} onChange={(e) => setNewTab(e.target.checked)} />
        <span>Open in new tab</span>
      </label>

      <div className="lp-tabs">
        {[['default', 'Default'], ['custom', 'Styled link'], ['button', 'Button']].map(([k, l]) => (
          <button key={k} type="button" className={st.kind === k ? 'on' : ''} onClick={() => set('kind', k)}>{l}</button>
        ))}
      </div>

      {st.kind === 'custom' && (
        <div className="lp-opts">
          <div className="lp-row"><span>Text color</span><Swatches value={st.color} onChange={(c) => set('color', c)} list={SWATCHES.slice(0, 7)} /></div>
          <div className="lp-row"><span>Highlight</span><Swatches value={st.hl} onChange={(c) => set('hl', c)} list={HL} /></div>
          <div className="lp-row">
            <span>Format</span>
            <div className="lp-seg">
              <button type="button" className={st.underline ? 'on' : ''} onClick={() => set('underline', !st.underline)} style={{ textDecoration: 'underline' }}>U</button>
              <button type="button" className={st.bold ? 'on' : ''} onClick={() => set('bold', !st.bold)} style={{ fontWeight: 800 }}>B</button>
            </div>
          </div>
        </div>
      )}

      {st.kind === 'button' && (
        <div className="lp-opts">
          <div className="lp-row"><span>Button color</span><Swatches value={st.btnBg} onChange={(c) => set('btnBg', c)} list={SWATCHES.slice(0, 7)} /></div>
          <div className="lp-row"><span>Text color</span><Swatches value={st.btnColor} onChange={(c) => set('btnColor', c)} list={['#FFFFFF', '#111827', '#1A73E8', '#D4141C']} /></div>
          <div className="lp-row">
            <span>Shape</span>
            <div className="lp-seg">
              {[['square', 'Square'], ['rounded', 'Rounded'], ['pill', 'Pill']].map(([k, l]) => <button key={k} type="button" className={st.shape === k ? 'on' : ''} onClick={() => set('shape', k)}>{l}</button>)}
            </div>
          </div>
          <div className="lp-row">
            <span>Size</span>
            <div className="lp-seg">
              {[['s', 'S'], ['m', 'M'], ['l', 'L']].map(([k, l]) => <button key={k} type="button" className={st.size === k ? 'on' : ''} onClick={() => set('size', k)}>{l}</button>)}
            </div>
          </div>
        </div>
      )}

      {st.kind !== 'default' && (
        <div className="lp-preview">
          <a href="#" onClick={(e) => e.preventDefault()} style={Object.fromEntries(linkCss(st).split(';').filter(Boolean).map((d) => { const i = d.indexOf(':'); return [d.slice(0, i).replace(/-([a-z])/g, (_, c) => c.toUpperCase()), d.slice(i + 1)]; }))}>{label}</a>
        </div>
      )}

      <div className="lp-foot">
        <button className="lp-btn ghost" disabled={!initial} onClick={onRemove}><MdLinkOff size={17} /> Remove Link</button>
        <button className="lp-btn dark" disabled={!url.trim()} onClick={apply}><MdLink size={17} /> Apply Link</button>
      </div>
    </div>
  );
}
