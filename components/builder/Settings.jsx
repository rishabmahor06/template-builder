import { Suspense, createContext, lazy, useContext, useEffect, useRef, useState } from 'react';

const BannerStudio = lazy(() => import('./BannerStudio.jsx'));
import Icon from './icons.jsx';
import { FONTS, LAYOUTS, WEIGHTS, blockLabel, fontLabel } from './model.js';
import { AlignButtons, BoxModel, GoogleFontAdd, IconNumber, TransformButtons } from './GeneralSettings.jsx';
import { ensureFont, useFonts } from './fonts.js';
import CodeBox from './CodeBox.jsx';
import { SOCIAL_NETWORKS, blockHtml, socialView } from './render.js';
import { SOCIAL_META } from './socialIcons.js';
import ImagePicker, { altFromName } from './ImagePicker.jsx';
import { addItem, applyAlign, applyLook, applySpacing, boxOf, moveItem, readAlign, readGroup, removeItem, setIcon, socialGroupOf } from './htmlSocial.js';
import { uploadImage } from './upload.js';
import { clearMobile, deviceEdit, ensureRules, hasMobileRule, libraryAdd, libraryList, libraryRemove } from './htmlRules.js';
import TypeNum from './TypeNum.jsx';

/* ---------------- generic controls ---------------- */

const AccordionCtx = createContext(null);

export function AccordionGroup({ initial = null, children }) {
  const [openId, setOpenId] = useState(initial);
  return <AccordionCtx.Provider value={{ openId, setOpenId }}>{children}</AccordionCtx.Provider>;
}

export function Section({ title, defaultOpen = false, right, children }) {
  const group = useContext(AccordionCtx);
  const [own, setOwn] = useState(defaultOpen);
  const open = group ? group.openId === title : own;
  const toggle = () => (group ? group.setOpenId(open ? null : title) : setOwn(!open));
  return (
    <div className={`acc${open ? ' open' : ''}`}>
      <div className="acc-head" onClick={toggle}>
        <p>{title}</p>
        <div className="acc-right">
          {right}
          <Icon name="chevron" size={20} className={open ? 'rot' : ''} />
        </div>
      </div>
      <div className="acc-collapse" aria-hidden={!open}>
        <div className="acc-collapse-inner">
          <div className="acc-body">{children}</div>
        </div>
      </div>
    </div>
  );
}

const Row = ({ label, children, inline }) => (
  <div className={`field${inline ? ' inline' : ''}`}>
    <label>{label}</label>
    {children}
  </div>
);

export function ColorInput({ value, onChange, allowEmpty = true, placeholder = 'inherit' }) {
  return (
    <div className="color-input">
      <label className="swatch" style={{ background: value || 'transparent' }}>
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff'} onChange={(e) => onChange(e.target.value.toUpperCase())} />
      </label>
      <input className="hex" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      {allowEmpty && value && (
        <button className="clear" onClick={() => onChange('')} title="Clear">
          <Icon name="x" size={14} />
        </button>
      )}
    </div>
  );
}

export const Toggle = ({ value, onChange }) => (
  <button className={`toggle${value ? ' on' : ''}`} onClick={() => onChange(!value)} role="switch" aria-checked={value}>
    <span />
  </button>
);

const Select = ({ value, onChange, options }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)}>
    {options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o} value={o}>{o}</option>))}
  </select>
);

const Align = ({ value, onChange }) => (
  <div className="seg">
    {['left', 'center', 'right'].map((a) => (
      <button key={a} className={value === a ? 'on' : ''} onClick={() => onChange(value === a ? '' : a)}>{a[0].toUpperCase() + a.slice(1)}</button>
    ))}
  </div>
);

const VAlign = ({ value, onChange }) => (
  <div className="seg">
    {['top', 'middle', 'bottom'].map((a) => (
      <button key={a} className={value === a ? 'on' : ''} onClick={() => onChange(value === a ? '' : a)}>{a[0].toUpperCase() + a.slice(1)}</button>
    ))}
  </div>
);

function ImageInput({ value, onChange }) {
  const upload = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) return alert('Images must be under 10 MB.');
    e.target.value = '';
    uploadImage(f).then(onChange).catch((err) => {
      if (!confirm(`Upload to the server failed (${err.message}). Embed the image in the HTML instead?`)) return;
      const r = new FileReader();
      r.onload = () => onChange(r.result);
      r.readAsDataURL(f);
    });
  };
  return (
    <div className="img-input">
      {value && <img src={value} alt="" />}
      <input value={value.startsWith('data:') ? '(uploaded image)' : value} placeholder="https://…" onChange={(e) => onChange(e.target.value)} />
      <label className="btn small">
        Upload
        <input type="file" accept="image/*" hidden onChange={upload} />
      </label>
    </div>
  );
}

function ListEditor({ items, onChange, fields, make }) {
  const set = (i, k, v) => onChange(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
  const move = (i, d) => {
    const n = items.slice();
    const [x] = n.splice(i, 1);
    n.splice(i + d, 0, x);
    onChange(n);
  };
  return (
    <div className="list-ed">
      {items.map((it, i) => (
        <div className="list-item" key={i}>
          {fields.map((f) => (
            <div key={f.k} className="li-field">
              {f.type === 'select' ? <Select value={it[f.k]} onChange={(v) => set(i, f.k, v)} options={f.options} />
                : f.type === 'image' ? <ImageInput value={it[f.k]} onChange={(v) => set(i, f.k, v)} />
                : <input value={it[f.k]} placeholder={f.label} onChange={(e) => set(i, f.k, e.target.value)} />}
            </div>
          ))}
          <div className="li-actions">
            <button disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" size={14} /></button>
            <button disabled={i === items.length - 1} onClick={() => move(i, 1)}><Icon name="chevron" size={14} /></button>
            <button onClick={() => onChange(items.filter((_, j) => j !== i))}><Icon name="trash" size={14} /></button>
          </div>
        </div>
      ))}
      <button className="btn small ghost" onClick={() => onChange([...items, make()])}><Icon name="plus" size={14} /> Add</button>
    </div>
  );
}

const typeMax = (max, unit) => (unit === '%' ? max : Math.max(max, max * 5));

function FitPreview({ html }) {
  const box = useRef(null);
  const inner = useRef(null);
  useEffect(() => {
    const b = box.current;
    const el = inner.current;
    if (!b || !el) return;
    el.style.transform = 'none';
    const w = el.scrollWidth || 1;
    const h = el.scrollHeight || 1;
    const k = Math.min(1, (b.clientWidth - 6) / w, (b.clientHeight - 4) / h);
    el.style.transform = `translate(-50%, -50%) scale(${k})`;
  }, [html]);
  return (
    <div className="style-prev" ref={box}>
      <div className="style-prev-in" ref={inner} dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

function StylePick({ f, value, values, onChange, setKey }) {
  const cur = value || f.options[0][0];
  return (
    <div className="style-grid">
      {f.options.map(([k, label]) => (
        <button key={k} type="button" className={`style-tile${cur === k ? ' on' : ''}`} onClick={() => { Object.entries(f.presets?.[k] || {}).forEach(([pk, pv]) => setKey(pk, pv)); onChange(k); }} title={label}>
          <FitPreview html={blockHtml({ type: f.block, props: { ...values, ...(f.presets?.[k] || {}), style: k, padding: '0px', align: 'center', mobile: undefined } }, {})} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

const CORNERS = [['tl', 'Top left'], ['tr', 'Top right'], ['br', 'Bottom right'], ['bl', 'Bottom left']];

function Corners({ value, onChange }) {
  const parts = String(value ?? '').trim().split(/\s+/).filter(Boolean);
  const num = (x) => parseFloat(x) || 0;
  const vals = parts.length >= 4 ? parts.slice(0, 4).map(num) : parts.length === 2 ? [num(parts[0]), num(parts[1]), num(parts[0]), num(parts[1])] : Array(4).fill(num(parts[0]));
  const pct = /%/.test(String(value ?? ''));
  const same = vals.every((x) => x === vals[0]);
  const [linked, setLinked] = useState(same);
  const unit = pct ? '%' : '';
  const emit = (arr) => onChange(arr.every((x) => x === arr[0]) ? (pct ? `${arr[0]}%` : arr[0]) : arr.map((x) => `${x}${unit}`).join(' '));
  const setAll = (v) => emit([v, v, v, v]);
  const setOne = (i, v) => emit(vals.map((x, j) => (j === i ? v : x)));
  const box = (i) => (
    <input className="bm-in" type="number" min={0} max={pct ? 50 : 500} value={vals[i]} title={CORNERS[i][1]}
      onChange={(e) => { const v = e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)); if (linked) setAll(v); else setOne(i, v); }} />
  );
  const prev = vals.map((x) => `${Math.min(pct ? x : x * 0.6, pct ? 50 : 40)}${pct ? '%' : 'px'}`).join(' ');
  return (
    <div className="corners">
      <div className="cr-box">
        <div className="cr-c cr-tl">{box(0)}</div>
        <div className="cr-c cr-tr">{box(1)}</div>
        <div className="cr-prev" style={{ borderRadius: prev }}>
          <button type="button" className={`four-link${linked ? ' on' : ''}`} title={linked ? 'All corners same (click to set each corner)' : 'Each corner separately (click to make all same)'}
            onClick={() => { if (!linked) setAll(vals[0]); setLinked(!linked); }}><Icon name="link" size={13} /></button>
        </div>
        <div className="cr-c cr-bl">{box(3)}</div>
        <div className="cr-c cr-br">{box(2)}</div>
      </div>
      <div className="corners-preset">
        {[['None', [0, 0, 0, 0]], ['Round', [12, 12, 12, 12]], ['Top', [16, 16, 0, 0]], ['Bottom', [0, 0, 16, 16]], ['Leaf', [24, 0, 24, 0]]].map(([l, arr]) => (
          <button key={l} type="button" onClick={() => { setLinked(arr.every((x) => x === arr[0])); onChange(arr.every((x) => x === arr[0]) ? arr[0] : arr.join(' ')); }}>{l}</button>
        ))}
        <button type="button" onClick={() => { setLinked(true); onChange('50%'); }}>Circle</button>
      </div>
    </div>
  );
}

function Control({ f, value, values, onChange, setKey }) {
  switch (f.type) {
    case 'corners': return <Corners value={value} onChange={onChange} />;
    case 'stylepick': return <StylePick f={f} value={value} values={values} onChange={onChange} setKey={setKey} />;
    case 'color': return <ColorInput value={value} onChange={onChange} allowEmpty={f.empty !== false} />;
    case 'number': return <input type="number" value={value} placeholder={f.placeholder ?? 'inherit'} min={f.min} max={f.max} step={f.step}
      onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />;
    case 'range': return (
      <div className="range">
        <input type="range" min={f.min} max={f.max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
        <TypeNum value={value} min={f.min} max={typeMax(f.max, f.unit)} unit={f.unit ?? ''} onChange={onChange} />
      </div>
    );
    case 'select': return <Select value={value} onChange={onChange} options={f.options} />;
    case 'font': return <FontSelect value={value} onChange={onChange} />;
    case 'align': return <Align value={value} onChange={onChange} />;
    case 'valign': return <VAlign value={value} onChange={onChange} />;
    case 'seg': return (
      <div className={`seg${f.wrap ? ' seg-wrap' : ''}`}>
        {f.options.map(([v, l]) => <button key={v} type="button" className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>)}
      </div>
    );
    case 'toggle': return <Toggle value={value} onChange={onChange} />;
    case 'date': return <input type="date" value={value || ''} onChange={(e) => onChange(e.target.value)} />;
    case 'datetime': return <input type="datetime-local" value={value || ''} onChange={(e) => onChange(e.target.value)} />;
    case 'code': return <CodeBox value={value} onChange={onChange} label={f.label} height={f.height ?? 300} />;
    case 'textarea': return <textarea rows={f.rows ?? 4} value={value} onChange={(e) => onChange(e.target.value)} spellCheck={false} className={f.mono ? 'mono' : ''} />;
    case 'image': return <ImageInput value={value} onChange={onChange} />;
    case 'list': return <ListEditor items={value} onChange={onChange} fields={f.fields} make={f.make} />;
    default: return <input value={value} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />;
  }
}

const Fields = ({ schema, values, set }) =>
  schema.filter((f) => !f.when || f.when(values)).map((f) => (
    <Row key={f.k} label={f.type === 'code' ? null : f.label} inline={f.type === 'toggle'}>
      <Control f={f} value={values[f.k] ?? f.default} values={values} onChange={(v) => set(f.k, v)} setKey={set} />
    </Row>
  ));

const DARK = { bg: '#212B36', color: '#FFFFFF', labelColor: '#637381', panel: '', panel2: '' };
const TIMER_PRESETS = {
  boxes: DARK, outline: DARK, circles: DARK, single: DARK, minimal: DARK, flip: DARK,
  plain: { bg: '#3BAA4A', color: '#3BAA4A', labelColor: '#3BAA4A', panel: '#F3FBF4', panel2: '' },
  tiles: { bg: '#B5533C', color: '#FFFFFF', labelColor: '#4B4B4B', panel: '#F4E9DF', panel2: '' },
  split: { bg: '#1E9E5A', color: '#FFFFFF', labelColor: '#4B4B4B', panel: '', panel2: '' },
  orbit: { bg: '#2BB3A0', color: '#FFFFFF', labelColor: '#C9D3DA', panel: '#0F2530', panel2: '' },
  ribbon: { bg: '#C8553D', color: '#FFFFFF', labelColor: '#4B4B4B', panel: '#F7EBDD', panel2: '' },
  poster: { bg: '#C0306A', color: '#4A1530', labelColor: '#4A1530', panel: '#F6E3EA', panel2: '' },
  glassblocks: { bg: '#FFFFFF', color: '#FFFFFF', labelColor: '#FFFFFF', panel: '#7B4FE0', panel2: '#E85AA8' },
  glass: { bg: '#FFFFFF', color: '#FFFFFF', labelColor: '#FFFFFF', panel: '#BFE6F5', panel2: '#2F5FA8' },
  seg7: { bg: '#111111', color: '#111111', labelColor: '#666666', panel: '#FAFAFA', panel2: '' },
  seg7smooth: { bg: '#FF5A1F', color: '#FF5A1F', labelColor: '#A24A26', panel: '#141414', panel2: '' },
  flipcard: { bg: '#7B6CF6', color: '#FFFFFF', labelColor: '#1F1F1F', panel: '', panel2: '' },
};
const DATE_DARK = { bg: '#212B36', color: '#FFFFFF', labelColor: '#637381' };
const DATE_PRESETS = {
  boxes: DATE_DARK, outline: DATE_DARK, circles: DATE_DARK, single: DATE_DARK, calendar: DATE_DARK, stacked: DATE_DARK, pill: DATE_DARK, text: DATE_DARK,
  flipcard: { bg: '#7B6CF6', color: '#FFFFFF', labelColor: '#1F1F1F' },
  weeklime: { bg: '#A6E01C', color: '#111111', labelColor: '#111111', hl: '#FFD21F', hlColor: '#111111', dim: '#111111', line: '#1E1E1E', around: 2 },
  weekdark: { bg: '#141414', color: '#FFFFFF', labelColor: '#8A8A8A', hl: '#D4141C', hlColor: '#FFFFFF', dim: '#5A5A5A', line: '#6B6B6B', around: 1 },
  weekred: { bg: '#0B0B0B', color: '#FFFFFF', labelColor: '#E8D9C8', hl: '#B5121B', hlColor: '#FFFFFF', dim: '#7A5A55', line: '#C9A98F', around: 1 },
  weekcircle: { bg: '#FFFFFF', color: '#111111', labelColor: '#111111', hl: '#E0262E', hlColor: '#111111', dim: '#111111', line: '#111111', around: 1 },
};

/* ---------------- schemas ---------------- */

const padding = { k: 'padding', label: 'Padding (top right bottom left)', placeholder: '8px 0' };
const align = { k: 'align', label: 'Alignment (click again to inherit)', type: 'align' };

const textWidth = [
  { k: 'boxWidth', label: 'Text width (empty = full)', type: 'number', min: 0, placeholder: 'full' },
  { k: 'boxWidthUnit', label: 'Width unit', type: 'seg', options: [['%', '%'], ['px', 'px']], default: '%', when: (p) => Number(p.boxWidth) > 0 },
  { k: 'boxAlign', label: 'Text box position', type: 'seg', options: [['left', 'Left'], ['center', 'Center'], ['right', 'Right']], default: 'left', when: (p) => Number(p.boxWidth) > 0 },
];

const BLOCK_SCHEMA = {
  text: [{ k: 'fontFamily', label: 'Font', type: 'font' }, { k: 'fontSize', label: 'Font size (px)', type: 'number' }, { k: 'color', label: 'Text color', type: 'color' },
    { k: 'lineHeight', label: 'Line height', type: 'number', step: 0.1 }, align, ...textWidth, padding],
  heading: [{ k: 'level', label: 'Heading level', type: 'select', options: ['h1', 'h2', 'h3', 'h4'] }, { k: 'fontFamily', label: 'Font', type: 'font' },
    { k: 'fontSize', label: 'Font size (px)', type: 'number' }, { k: 'weight', label: 'Weight', type: 'select', options: [['', 'Inherit'], '400', '500', '600', '700', '800'] },
    { k: 'color', label: 'Text color', type: 'color' }, align, ...textWidth, padding],
  image: [{ k: 'src', label: 'Image', type: 'image' }, { k: 'alt', label: 'Alt text' }, { k: 'link', label: 'Link URL', placeholder: 'https://' },
    { k: 'radius', label: 'Corner radius', type: 'corners' }, align, { k: 'valign', label: 'Vertical alignment (click again to inherit)', type: 'valign' }, padding],
  box: [
    { k: 'dir', label: 'Direction', type: 'seg', options: [['column', 'Vertical'], ['row', 'Horizontal']], default: 'column' },
    { k: 'justify', label: 'Justify content', type: 'seg', wrap: true, options: [['start', 'Start'], ['center', 'Center'], ['end', 'End'], ['between', 'Between'], ['around', 'Around'], ['evenly', 'Evenly']], default: 'start', when: (p) => p.dir === 'row' },
    { k: 'alignItems', label: 'Align items (vertical)', type: 'seg', options: [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom'], ['stretch', 'Stretch']], default: 'top', when: (p) => p.dir === 'row' },
    { k: 'gap', label: 'Gap between items (px)', type: 'number', min: 0, placeholder: '12', default: 12, when: (p) => p.dir === 'row' },
    { k: 'wrap', label: 'Wrap to next line', type: 'toggle', when: (p) => p.dir === 'row' },
    { k: 'stackMobile', label: 'Stack on mobile', type: 'toggle', default: true, when: (p) => p.dir === 'row' },
    { k: 'bg', label: 'Background', type: 'color' },
    { k: 'bg2', label: 'Gradient to (optional)', type: 'color' },
    { k: 'gradDir', label: 'Gradient direction', type: 'select', options: [['diagonal', 'Diagonal ↘'], ['horizontal', 'Left → Right'], ['vertical', 'Top ↓ Bottom'], ['radial', 'Radial (center)']], when: (p) => !!p.bg2 },
    { k: 'radius', label: 'Corner radius', type: 'corners' },
    { k: 'borderWidth', label: 'Border width', type: 'range', min: 0, max: 10, unit: 'px', default: 0 },
    { k: 'borderColor', label: 'Border color', type: 'color', empty: false },
    { k: 'borderStyle', label: 'Border style', type: 'select', options: [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted'], ['double', 'Double']] },
    { k: 'shadow', label: 'Shadow', type: 'toggle' },
    { k: 'innerPadding', label: 'Inner padding (top right bottom left)', placeholder: '20px' },
    { k: 'width', label: 'Width', type: 'range', min: 20, max: 100, unit: '%', default: 100 },
    align, padding],
  button: [{ k: 'text', label: 'Button text' }, { k: 'link', label: 'Link URL' }, { k: 'bg', label: 'Background', type: 'color' }, { k: 'color', label: 'Text color', type: 'color' },
    { k: 'borderColor', label: 'Border color', type: 'color' },
    { k: 'width', label: 'Width (px, empty = auto)', type: 'number', min: 0, placeholder: 'auto', when: (p) => !p.fullWidth },
    { k: 'height', label: 'Height (px, empty = auto)', type: 'number', min: 0, placeholder: 'auto' },
    { k: 'radius', label: 'Corner radius', type: 'corners' }, { k: 'fontSize', label: 'Font size (px)', type: 'number' },
    { k: 'innerPadding', label: 'Inner padding', placeholder: 'inherit' }, { k: 'fullWidth', label: 'Full width', type: 'toggle' },
    { k: 'align', label: 'Horizontal alignment (click again to inherit)', type: 'align' },
    { k: 'valign', label: 'Vertical text alignment (needs height)', type: 'valign' }, padding],
  spacer: [{ k: 'height', label: 'Height', type: 'range', min: 4, max: 160, unit: 'px' }],
  divider: [{ k: 'color', label: 'Color', type: 'color', empty: false },
    { k: 'thickness', label: 'Height', type: 'range', min: 1, max: 100, unit: 'px' },
    { k: 'widthUnit', label: 'Width unit', type: 'select', options: ['%', 'px'], default: '%' },
    { k: 'width', label: 'Width', type: 'range', min: 5, max: 100, unit: '%', when: (p) => (p.widthUnit || '%') === '%' },
    { k: 'widthPx', label: 'Width', type: 'range', min: 10, max: 800, unit: 'px', default: 300, when: (p) => p.widthUnit === 'px' },
    { k: 'radius', label: 'Corner radius', type: 'range', min: 0, max: 50, unit: 'px', default: 0 },
    { k: 'style', label: 'Style', type: 'select', options: ['solid', 'dashed', 'dotted'] }, padding],
  video: [{ k: 'url', label: 'Video URL (YouTube or any link)', placeholder: 'https://youtube.com/watch?v=…' },
    { k: 'thumbnail', label: 'Thumbnail (empty = YouTube thumbnail)', type: 'image' }, { k: 'width', label: 'Width', type: 'range', min: 30, max: 100, unit: '%' }, align, padding],
  social: [{ k: 'items', label: 'Icons', type: 'list', make: () => ({ network: 'website', url: 'https://' }),
    fields: [{ k: 'network', type: 'select', options: SOCIAL_NETWORKS }, { k: 'url', label: 'URL' }] },
    { k: 'style', label: 'Style', type: 'select', options: ['filled', 'plain'] }, { k: 'bg', label: 'Icon background', type: 'color', empty: false },
    { k: 'color', label: 'Icon color', type: 'color', empty: false }, { k: 'size', label: 'Size', type: 'range', min: 20, max: 56, unit: 'px' }, align, padding],
  timer: [{ k: 'style', label: 'Design', type: 'stylepick', block: 'timer', presets: TIMER_PRESETS,
    options: [['boxes', 'Boxes'], ['plain', 'Plain'], ['tiles', 'Solid tiles'], ['split', 'Split tiles'], ['orbit', 'Orbit dials'], ['ribbon', 'Ribbon'],
      ['poster', 'Poster'], ['glassblocks', 'Liquid Glass Blocks'], ['glass', 'Liquid Glass'], ['seg7', '7-segment digits'], ['seg7smooth', 'Smooth 7-segment'],
      ['flipcard', 'Flip cards'], ['outline', 'Outline'], ['circles', 'Circles'], ['single', 'Single box'], ['minimal', 'Minimal'], ['flip', 'Flip']] },
    { k: 'end', label: 'Ends at', type: 'datetime' }, { k: 'labels', label: 'Show labels', type: 'toggle', default: true },
    { k: 'bg', label: 'Tile / accent color', type: 'color', empty: false }, { k: 'color', label: 'Number color', type: 'color', empty: false },
    { k: 'labelColor', label: 'Label color', type: 'color', empty: false },
    { k: 'panel', label: 'Background' , type: 'color' }, { k: 'panel2', label: 'Background gradient to', type: 'color', when: (p) => !!p.panel }, align, padding],
  date: [{ k: 'style', label: 'Design', type: 'stylepick', block: 'date', presets: DATE_PRESETS, options: [['boxes', 'Boxes'], ['flipcard', 'Flip cards'], ['outline', 'Outline'], ['circles', 'Circles'], ['single', 'Single box'], ['calendar', 'Calendar'], ['stacked', 'Stacked'], ['pill', 'Pill'], ['text', 'Text'],
      ['weeklime', 'Week (lime)'], ['weekdark', 'Week (dark)'], ['weekred', 'Week (red)'], ['weekcircle', 'Week (circle)']] },
    { k: 'start', label: 'Date', type: 'date' }, { k: 'end', label: 'End date (optional)', type: 'date' },
    { k: 'weekday', label: 'Show weekday', type: 'toggle' }, { k: 'labels', label: 'Show labels', type: 'toggle', default: true },
    { k: 'bg', label: 'Box color', type: 'color', empty: false }, { k: 'color', label: 'Text color', type: 'color', empty: false },
    { k: 'labelColor', label: 'Label color', type: 'color', empty: false },
    { k: 'around', label: 'Extra days before / after', type: 'range', min: 0, max: 3, default: 1, when: (p) => String(p.style || '').startsWith('week') },
    { k: 'hl', label: 'Highlight color', type: 'color', empty: false, when: (p) => String(p.style || '').startsWith('week') },
    { k: 'hlColor', label: 'Highlight text color', type: 'color', empty: false, when: (p) => String(p.style || '').startsWith('week') },
    { k: 'dim', label: 'Other days number color', type: 'color', empty: false, when: (p) => String(p.style || '').startsWith('week') },
    { k: 'line', label: 'Line color', type: 'color', empty: false, when: (p) => String(p.style || '').startsWith('week') },
    { k: 'monthTitle', label: 'Show month above', type: 'toggle', when: (p) => String(p.style || '').startsWith('week') }, align, padding],
  slider: [{ k: 'images', label: 'Slides', type: 'list', make: () => ({ src: 'https://placehold.co/600x300/png?text=Slide', link: '' }),
    fields: [{ k: 'src', type: 'image' }, { k: 'link', label: 'Link URL' }] }, padding],
  banner: [{ k: 'image', label: 'Background image', type: 'image' }, { k: 'overlay', label: 'Overlay (rgba)' }, { k: 'title', label: 'Title' },
    { k: 'subtitle', label: 'Subtitle', type: 'textarea', rows: 3 }, { k: 'buttonText', label: 'Button text (empty = none)' }, { k: 'buttonLink', label: 'Button link' },
    { k: 'color', label: 'Text color', type: 'color', empty: false }, { k: 'radius', label: 'Corner radius (px)', type: 'number' }, align, padding],
  menu: [{ k: 'items', label: 'Links', type: 'list', make: () => ({ label: 'Link', url: 'https://' }), fields: [{ k: 'label', label: 'Label' }, { k: 'url', label: 'URL' }] },
    { k: 'separator', label: 'Separator' }, { k: 'color', label: 'Link color', type: 'color' }, { k: 'fontSize', label: 'Font size (px)', type: 'number' }, align, padding],
  html: [{ k: 'code', label: 'HTML code', type: 'code', height: 320 }],
  table: [{ k: 'data', label: 'Rows (one per line, cells separated by | , first row = header)', type: 'textarea', rows: 7, mono: true },
    { k: 'headerBg', label: 'Header background', type: 'color', empty: false }, { k: 'borderColor', label: 'Border color', type: 'color', empty: false },
    { k: 'fontSize', label: 'Font size (px)', type: 'number' }, padding],
  form: [{ k: 'action', label: 'Form action URL' }, { k: 'method', label: 'Method', type: 'select', options: ['post', 'get'] },
    { k: 'fields', label: 'Fields', type: 'list', make: () => ({ label: 'Field', type: 'text', name: 'field' }),
      fields: [{ k: 'label', label: 'Label' }, { k: 'type', type: 'select', options: ['text', 'email', 'tel', 'number', 'date', 'textarea'] }, { k: 'name', label: 'name' }] },
    { k: 'buttonText', label: 'Button text' }, padding],
};

const ROW_SCHEMA = [
  { k: 'bg', label: 'Row background', type: 'color' },
  { k: 'bgImage', label: 'Row background image', type: 'image' },
  { k: 'padding', label: 'Row padding', placeholder: '16px 24px' },
  { k: 'cardBg', label: 'Card background', type: 'color' },
  { k: 'borderWidth', label: 'Card border width', type: 'range', min: 0, max: 8, unit: 'px' },
  { k: 'borderColor', label: 'Card border color', type: 'color', empty: false },
  { k: 'radius', label: 'Card corner radius', type: 'range', min: 0, max: 40, unit: 'px' },
  { k: 'innerPadding', label: 'Card inner padding', placeholder: '0px' },
  { k: 'gap', label: 'Column gap', type: 'range', min: 0, max: 60, unit: 'px' },
  { k: 'valign', label: 'Vertical align', type: 'select', options: ['top', 'middle', 'bottom'] },
  { k: 'hideMobile', label: 'Hide on mobile', type: 'toggle' },
];

/* ---------------- panels ---------------- */

const rgbToHex = (v) => {
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(v || '');
  if (!m) return v || '';
  if (m[4] === '0') return '';
  return `#${[m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
};

const px = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? Math.round(n) : 0;
};
const sides = (cs, prop) => ['Top', 'Right', 'Bottom', 'Left'].map((k) => px(cs[`${prop}${k}`]));
const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());

export function elementKind(el) {
  if (!el) return '';
  const tag = el.tagName.toLowerCase();
  if (tag === 'img') return 'Image';
  const a = el.closest('a');
  if (a) {
    const cs = el.ownerDocument.defaultView.getComputedStyle(a);
    const bg = cs.backgroundColor && !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor);
    return bg || px(cs.paddingTop) + px(cs.paddingLeft) > 8 ? 'Button' : 'Link';
  }
  if (/^h[1-6]$/.test(tag)) return 'Heading';
  if (ownText(el) || ['p', 'span', 'b', 'strong', 'em', 'i', 'u', 'li', 'font'].includes(tag)) return 'Text';
  return 'Section';
}

const MAX_IMG = 3 * 1024 * 1024;
const fileName = (u) => (u || '').startsWith('data:') ? 'embedded image' : decodeURIComponent((u || '').split('/').pop().split('?')[0] || 'image');

function ToggleRow({ label, value, onChange, children }) {
  return (
    <div className="img-sec">
      <div className="field inline"><label>{label}</label><Toggle value={value} onChange={onChange} /></div>
      {value && children}
    </div>
  );
}

function BorderFields({ el, edit }) {
  const cs = el.ownerDocument.defaultView.getComputedStyle(el);
  const w = px(cs.borderTopWidth) || 1;
  const st = cs.borderTopStyle === 'none' ? 'solid' : cs.borderTopStyle;
  const c = rgbToHex(cs.borderTopColor) || '#000000';
  const set = (nw, ns, nc) => edit(() => { el.style.border = `${nw}px ${ns} ${nc}`; });
  return (
    <div className="img-grid3">
      <input type="number" min={1} max={20} value={w} title="Width (px)" onChange={(e) => set(Number(e.target.value) || 1, st, c)} />
      <select value={st} onChange={(e) => set(w, e.target.value, c)}>
        {['solid', 'dashed', 'dotted', 'double'].map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
      <ColorInput value={c} allowEmpty={false} onChange={(v) => set(w, st, v || '#000000')} />
    </div>
  );
}

function RadiusField({ el, edit }) {
  const cs = el.ownerDocument.defaultView.getComputedStyle(el);
  const vals = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map(px);
  const value = vals.every((x) => x === vals[0]) ? vals[0] : vals.join(' ');
  return (
    <Corners value={value} onChange={(v) => edit(() => { el.style.borderRadius = String(v).trim().split(/\s+/).map((x) => (/%$/.test(x) ? x : `${parseFloat(x) || 0}px`)).join(' '); })} />
  );
}

function ImagePanel({ img, onChange }) {
  const doc = img.ownerDocument;
  const win = doc.defaultView;
  const cs = win.getComputedStyle(img);
  const edit = (fn) => { deviceEdit(doc, fn); onChange(); };
  const container = img.closest('td,th') || (img.parentElement && img.parentElement.tagName !== 'BODY' ? img.parentElement : null);
  const link = img.parentElement?.tagName === 'A' ? img.parentElement : null;
  const mob = img.nextElementSibling?.hasAttribute('data-me-mob') ? img.nextElementSibling : null;
  const src = img.getAttribute('src') || '';

  const [source, setSource] = useState('library');
  const [extUrl, setExtUrl] = useState('');
  useEffect(() => setExtUrl(''), [img]);
  const [lib, setLib] = useState(libraryList);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [over, setOver] = useState(false);
  const [menu, setMenu] = useState(null);
  const fileRef = useRef(null);

  const setSrc = (url) => edit(() => img.setAttribute('src', url));

  const upload = async (f) => {
    if (!f) return;
    if (!/^image\//.test(f.type)) return setErr('Only image files are allowed.');
    if (f.size > MAX_IMG) return setErr('Image must be 3 MB or smaller.');
    setErr('');
    setBusy(true);
    try {
      const url = await uploadImage(f);
      setLib(libraryAdd(url, f.name));
      setSrc(url);
    } catch (e) {
      setErr(e.message || 'Upload failed.');
    }
    setBusy(false);
  };

  const fullWidth = img.style.width === '100%';
  const width = fullWidth ? '' : px(img.getAttribute('width') || cs.width);
  const height = img.style.height && img.style.height !== 'auto' ? px(img.style.height) : img.getAttribute('height') ? px(img.getAttribute('height')) : '';
  const ml = img.style.marginLeft;
  const mr = img.style.marginRight;
  const align = ml === 'auto' && mr === 'auto' ? 'center' : ml === 'auto' ? 'right' : mr === 'auto' ? 'left' : (container?.getAttribute('align') || win.getComputedStyle(container || img).textAlign || 'left').replace('start', 'left');
  const hide = img.classList.contains('me-hide-mobile') ? 'mobile' : img.classList.contains('me-hide-desktop') ? 'desktop' : '';

  const setAlign = (a) => edit(() => {
    img.style.display = 'block';
    img.style.marginLeft = a === 'left' ? '0' : 'auto';
    img.style.marginRight = a === 'right' ? '0' : 'auto';
    if (container && /^(TD|TH)$/.test(container.tagName)) container.setAttribute('align', a);
  });

  const setWidth = (v) => edit(() => {
    if (v === '') { img.removeAttribute('width'); img.style.width = ''; return; }
    img.setAttribute('width', String(v));
    img.style.width = `${v}px`;
    img.style.maxWidth = '100%';
    if (!img.style.height) img.style.height = 'auto';
  });
  const setHeight = (v) => edit(() => {
    if (v === '') { img.removeAttribute('height'); img.style.height = 'auto'; return; }
    img.setAttribute('height', String(v));
    img.style.height = `${v}px`;
  });
  const setFull = (on) => edit(() => {
    if (on) {
      img.removeAttribute('width');
      img.removeAttribute('height');
      img.style.width = '100%';
      img.style.maxWidth = '100%';
      img.style.height = 'auto';
      img.style.display = 'block';
    } else {
      const w = px(cs.width);
      img.style.width = `${w}px`;
      img.setAttribute('width', String(w));
    }
  });

  const setLink = (on) => edit(() => {
    if (on && !link) {
      const a = doc.createElement('a');
      a.href = 'https://';
      a.target = '_blank';
      img.replaceWith(a);
      a.appendChild(img);
      if (mob) a.appendChild(mob);
    } else if (!on && link) {
      link.replaceWith(...link.childNodes);
    }
  });

  const setMobile = (on) => edit(() => {
    if (on && !mob) {
      ensureRules(doc);
      const m = img.cloneNode(false);
      m.removeAttribute('data-me-sel');
      m.removeAttribute('data-me-hover');
      m.classList.remove('me-desk-only', 'me-hide-mobile', 'me-hide-desktop');
      m.classList.add('me-mob-only');
      m.setAttribute('data-me-mob', '');
      img.classList.add('me-desk-only');
      img.after(m);
    } else if (!on && mob) {
      mob.remove();
      img.classList.remove('me-desk-only');
    }
  });

  const setHide = (v) => edit(() => {
    img.classList.remove('me-hide-mobile', 'me-hide-desktop');
    if (v) {
      ensureRules(doc);
      img.classList.add(v === 'mobile' ? 'me-hide-mobile' : 'me-hide-desktop');
    }
    if (!img.classList.length) img.removeAttribute('class');
  });

  const hasBorder = cs.borderTopStyle !== 'none' && px(cs.borderTopWidth) > 0;
  const hasRadius = px(cs.borderTopLeftRadius) > 0 || img.style.borderRadius !== '';
  const ccs = container ? win.getComputedStyle(container) : null;
  const cBorder = !!ccs && ccs.borderTopStyle !== 'none' && px(ccs.borderTopWidth) > 0;
  const cRadius = !!ccs && (px(ccs.borderTopLeftRadius) > 0 || container.style.borderRadius !== '');
  const cBg = container ? container.getAttribute('bgcolor') || rgbToHex(ccs.backgroundColor) : '';

  return (
    <div className="img-panel">
      <div className="img-sec">
        <p className="img-title">Size &amp; Alignment</p>
        <BoxModel
          margin={sides(cs, 'margin')}
          padding={sides(cs, 'padding')}
          onMargin={(v) => edit(() => { img.style.margin = v.map((x) => `${x}px`).join(' '); })}
          onPadding={(v) => edit(() => { img.style.padding = v.map((x) => `${x}px`).join(' '); })}
        />
        <div className="seg icons img-align">
          {[['left', 'alignLeft'], ['center', 'alignCenter'], ['right', 'alignRight']].map(([a, icon]) => (
            <button key={a} title={`Align ${a}`} className={align === a ? 'on' : ''} onClick={() => setAlign(a)}><Icon name={icon} size={16} /></button>
          ))}
        </div>
        <div className="typo-row">
          <label className="icon-num" title="Width (px)"><b>W</b><input type="number" min={1} disabled={fullWidth} value={width} placeholder="auto" onChange={(e) => setWidth(e.target.value === '' ? '' : Number(e.target.value))} /></label>
          <label className="icon-num" title="Height (px), empty = auto"><b>H</b><input type="number" min={1} value={height} placeholder={String(px(cs.height))} onChange={(e) => setHeight(e.target.value === '' ? '' : Number(e.target.value))} /></label>
        </div>
        <div className="field inline"><label>Full Width</label><Toggle value={fullWidth} onChange={setFull} /></div>
      </div>

      <div className="img-sec">
        <div
          className={`img-drop${over ? ' over' : ''}`}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files?.[0]); }}
        >
          <span className="img-drop-icon"><Icon name="upload" size={18} /></span>
          <b>{busy ? 'Uploading…' : 'Browse File’s'}</b>
          <small>Drag your file or browse max 3MB is allowed</small>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
        {err && <p className="hint warn">{err}</p>}
        <div className="seg img-src-tabs">
          <button className={source === 'library' ? 'on' : ''} onClick={() => setSource('library')}>My Library</button>
          <button className={source === 'url' ? 'on' : ''} onClick={() => setSource('url')}>External URL</button>
        </div>
        {source === 'url' ? (
          <input
            className="img-url"
            value={extUrl}
            placeholder="Paste image URL (https://…)"
            onChange={(e) => setExtUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && /^https?:\/\/\S+$/i.test(extUrl.trim())) { setSrc(extUrl.trim()); libraryAdd(extUrl.trim()); setExtUrl(''); } }}
            onBlur={() => { if (/^https?:\/\/\S+$/i.test(extUrl.trim())) { setSrc(extUrl.trim()); libraryAdd(extUrl.trim()); setExtUrl(''); } }}
          />
        ) : (
          <div className="img-lib">
            {[{ url: src, name: fileName(src), current: true }, ...lib.filter((x) => x.url !== src)].filter((x) => x.url).map((x) => (
              <div key={x.url} className={`img-lib-item${x.current ? ' on' : ''}`} onClick={() => !x.current && setSrc(x.url)}>
                <img src={x.url} alt="" />
                <span>{x.name}</span>
                <button title="More" onClick={(e) => { e.stopPropagation(); setMenu(menu === x.url ? null : x.url); }}>⋯</button>
                {menu === x.url && (
                  <div className="img-lib-menu" onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => { navigator.clipboard?.writeText(x.url); setMenu(null); }}>Copy URL</button>
                    <button onClick={() => { window.open(x.url, '_blank', 'noopener'); setMenu(null); }}>Open</button>
                    {!x.current && <button className="danger" onClick={() => { setLib(libraryRemove(x.url)); setMenu(null); }}>Remove from library</button>}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        <button className="img-edit" onClick={() => fileRef.current?.click()}>Replace image</button>
      </div>

      <div className="img-sec">
        <p className="img-title">Alt Text</p>
        <input value={img.getAttribute('alt') || ''} placeholder="Image" onChange={(e) => edit(() => { img.setAttribute('alt', e.target.value); if (mob) mob.setAttribute('alt', e.target.value); })} />
      </div>

      <ToggleRow label="Link" value={!!link} onChange={setLink}>
        <input value={link?.getAttribute('href') === 'https://' ? '' : link?.getAttribute('href') || ''} placeholder="Image Link" onChange={(e) => edit(() => link.setAttribute('href', e.target.value || 'https://'))} />
      </ToggleRow>

      <ToggleRow label="Mobile Version" value={!!mob} onChange={setMobile}>
        {mob && <ImageInput value={mob.getAttribute('src') || ''} onChange={(v) => edit(() => mob.setAttribute('src', v))} />}
        <p className="hint">Shown instead of this image on phones.</p>
      </ToggleRow>

      <ToggleRow label="Border" value={hasBorder} onChange={(on) => edit(() => { img.style.border = on ? '1px solid #000000' : ''; if (!on) img.removeAttribute('border'); })}>
        <BorderFields el={img} edit={edit} />
      </ToggleRow>

      <ToggleRow label="Border Radius" value={hasRadius} onChange={(on) => edit(() => { img.style.borderRadius = on ? '8px' : ''; })}>
        <RadiusField el={img} edit={edit} />
      </ToggleRow>

      {container && (
        <>
          <div className="img-sec">
            <p className="img-title">Container Background Color</p>
            <ColorInput value={cBg} onChange={(v) => edit(() => {
              container.style.backgroundColor = v;
              if (v && /^(TD|TH)$/.test(container.tagName)) container.setAttribute('bgcolor', v);
              if (!v) container.removeAttribute('bgcolor');
            })} placeholder="CHOOSE" />
          </div>
          <ToggleRow label="Container Border" value={cBorder} onChange={(on) => edit(() => { container.style.border = on ? '1px solid #000000' : ''; })}>
            <BorderFields el={container} edit={edit} />
          </ToggleRow>
          <ToggleRow label="Container Border Radius" value={cRadius} onChange={(on) => edit(() => { container.style.borderRadius = on ? '8px' : ''; container.style.overflow = on ? 'hidden' : ''; })}>
            <RadiusField el={container} edit={edit} />
          </ToggleRow>
        </>
      )}

      <div className="img-sec">
        <p className="img-title">Hide On</p>
        <div className="img-hide">
          <span>{hide === 'mobile' ? 'Mobile' : hide === 'desktop' ? 'Desktop' : 'None'}</span>
          <div className="seg icons">
            <button title="Hide on mobile" className={hide === 'mobile' ? 'on' : ''} onClick={() => setHide(hide === 'mobile' ? '' : 'mobile')}><Icon name="phone" size={16} /></button>
            <button title="Hide on desktop" className={hide === 'desktop' ? 'on' : ''} onClick={() => setHide(hide === 'desktop' ? '' : 'desktop')}><Icon name="monitor" size={16} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}

function HtmlSocialPanel({ group, onChange, onSingle }) {
  const edit = (fn) => { deviceEdit(group.ownerDocument, fn); onChange(); };
  const { items, type, size, spacing, color } = readGroup(group);
  const box = boxOf(group);
  const win = group.ownerDocument.defaultView;
  const cs = win.getComputedStyle(box);
  const align = readAlign(group);
  const [dragIdx, setDragIdx] = useState(null);
  const [overIdx, setOverIdx] = useState(null);
  const [picking, setPicking] = useState(null);
  const [sizeIn, setSizeIn] = useState(size);
  const [gapIn, setGapIn] = useState(spacing);
  useEffect(() => { setSizeIn(size); setGapIn(spacing); }, [group]);
  const custom = color !== 'brand' ? color : null;
  const TYPES = [['circle', 'Circle'], ['square', 'Square'], ['rounded', 'Rounded'], ['none', 'No background']];
  const look = (patch) => edit(() => applyLook(group, { type, color, size, ...patch }));

  const onIcon = (url) => {
    edit(() => {
      if (picking === 'new') addItem(group, 'link', 'https://', url);
      else setIcon(group, picking, url);
    });
    setPicking(null);
  };

  return (
    <div className="img-panel">
      <div className="img-sec">
        <div className="soc-badge">
          <span>Social icons · {items.length} links</span>
          <button onClick={onSingle}>Edit this icon only</button>
        </div>
        <p className="img-title">Size &amp; Alignment</p>
        <BoxModel
          margin={sides(cs, 'margin')}
          padding={sides(cs, 'padding')}
          onMargin={(v) => edit(() => { box.style.margin = v.map((x) => `${x}px`).join(' '); })}
          onPadding={(v) => edit(() => { box.style.padding = v.map((x) => `${x}px`).join(' '); })}
        />
        <div className="seg icons img-align">
          {[['left', 'alignLeft'], ['center', 'alignCenter'], ['right', 'alignRight']].map(([a, icon]) => (
            <button key={a} title={`Align ${a}`} className={align === a ? 'on' : ''} onClick={() => edit(() => applyAlign(group, a))}><Icon name={icon} size={16} /></button>
          ))}
        </div>
      </div>

      <div className="img-sec">
        <p className="img-title">Social Links</p>
        <div className="soc-list">
          {items.map((it, i) => {
            const meta = SOCIAL_META[it.network] || SOCIAL_META.link;
            const I = meta.Icon;
            return (
              <div
                key={i}
                className={`soc-row${dragIdx === i ? ' dragging' : ''}${overIdx === i && dragIdx !== i ? ' over' : ''}`}
                draggable
                onDragStart={(e) => { setDragIdx(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); }}
                onDragOver={(e) => { e.preventDefault(); setOverIdx(i); }}
                onDrop={(e) => { e.preventDefault(); const from = dragIdx; setDragIdx(null); setOverIdx(null); if (from !== null) edit(() => moveItem(group, from, i)); }}
                onDragEnd={() => { setDragIdx(null); setOverIdx(null); }}
              >
                <span className="soc-grip" title="Drag to reorder">⠿</span>
                <div className="soc-field">
                  <button className="soc-ico" title="Change icon" onClick={() => setPicking(i)}><I size={15} /></button>
                  <input value={it.a.getAttribute('href') || ''} placeholder={meta.url} onChange={(e) => edit(() => it.a.setAttribute('href', e.target.value))} />
                  <button className="soc-del" title="Remove" disabled={items.length <= 1} onClick={() => edit(() => removeItem(group, i))}><Icon name="trash" size={15} /></button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="img-sec">
        <p className="img-title">More Options</p>
        <div className="soc-grid">
          {Object.entries(SOCIAL_META).map(([k, m]) => {
            const I = m.Icon;
            return (
              <button key={k} title={`Add ${m.label}`} style={{ background: m.brand }} onClick={() => edit(() => addItem(group, k, m.url))}>
                <I size={14} />
              </button>
            );
          })}
          <button className="soc-add" title="Add a custom icon" onClick={() => setPicking('new')}><Icon name="plus" size={16} /></button>
        </div>
        {picking !== null && <ImagePicker title="Insert Image" initialTab="icons" onPick={onIcon} onClose={() => setPicking(null)} />}
      </div>

      <div className="img-sec">
        <p className="img-title">Icon Type</p>
        <div className="soc-types">
          {TYPES.map(([t, label]) => (
            <button key={t} title={label} className={type === t ? 'on' : ''} onClick={() => look({ type: t })}>
              <i className={`soc-shape ${t}`} />
            </button>
          ))}
        </div>
      </div>

      <div className="img-sec">
        <p className="img-title">Icon Color</p>
        <div className="soc-color">
          <select value={custom ? 'custom' : 'brand'} disabled={type === 'none'} onChange={(e) => look({ color: e.target.value === 'brand' ? 'brand' : custom || '#212B36' })}>
            <option value="brand">Brand colors</option>
            <option value="custom">Custom color</option>
          </select>
          {custom && type !== 'none' && <ColorInput value={custom} allowEmpty={false} onChange={(v) => look({ color: v || '#212B36' })} />}
        </div>
        {type === 'none' && <p className="hint">Pick an icon type with a shape to color the icon background.</p>}
      </div>

      <div className="img-sec soc-num">
        <label>Icon Size</label>
        <span><input type="number" min={16} max={80} value={sizeIn} onChange={(e) => { const v = Number(e.target.value); setSizeIn(e.target.value); if (v >= 16 && v <= 80) look({ size: v }); }} /><i>px</i></span>
      </div>
      <div className="img-sec soc-num">
        <label>Icon Spacing</label>
        <span><input type="number" min={0} max={60} value={gapIn} onChange={(e) => { const v = Number(e.target.value); setGapIn(e.target.value); if (v >= 0 && v <= 60 && e.target.value !== '') edit(() => applySpacing(group, v)); }} /><i>px</i></span>
      </div>

      <HideOn el={box} edit={edit} />
    </div>
  );
}

function ElementPanel({ el, onChange }) {
  const [single, setSingle] = useState(false);
  const [, bump] = useState(0);
  useEffect(() => setSingle(false), [el]);
  const group = single ? null : socialGroupOf(el);
  const doc = el.ownerDocument;
  const target = group ? boxOf(group) : el;
  const note = doc.__meMobile && (
    <div className="mob-note in-panel">
      <Icon name="phone" size={16} />
      <div>
        <b>Editing mobile view</b>
        <span>Size, spacing and alignment changes apply only on mobile.</span>
      </div>
      {(hasMobileRule(doc, el) || hasMobileRule(doc, target)) && (
        <button onClick={() => { clearMobile(doc, el); clearMobile(doc, target); onChange(); bump((n) => n + 1); }}>Reset</button>
      )}
    </div>
  );
  if (group) return <>{note}<HtmlSocialPanel group={group} onChange={onChange} onSingle={() => setSingle(true)} /></>;
  if (el.tagName === 'IMG') return <>{note}<ImagePanel img={el} onChange={onChange} /></>;
  return <>{note}<TextElementPanel el={el} onChange={onChange} /></>;
}

const parseColor = (v) => {
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(v || '');
  if (!m) return { hex: '', alpha: 1 };
  const alpha = m[4] == null ? 1 : Number(m[4]);
  if (alpha === 0) return { hex: '', alpha: 1 };
  return { hex: `#${[m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`.toUpperCase(), alpha };
};

const toCss = (hex, alpha) => {
  if (!hex) return '';
  if (alpha >= 1) return hex;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

const TRANSPARENCY = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90];

function ColorAlpha({ value, onChange, placeholder = 'CHOOSE' }) {
  const { hex, alpha } = parseColor(value);
  const t = Math.round((1 - alpha) * 100);
  return (
    <div className="color-alpha">
      <div className="color-alpha-pick"><ColorInput value={hex} onChange={(v) => onChange(toCss(v, alpha))} placeholder={placeholder} /></div>
      <select value={TRANSPARENCY.includes(t) ? t : 0} title="Transparency" disabled={!hex} onChange={(e) => onChange(toCss(hex, 1 - Number(e.target.value) / 100))}>
        {TRANSPARENCY.map((x) => <option key={x} value={x}>{x}%</option>)}
      </select>
    </div>
  );
}

function HideOn({ el, edit }) {
  const doc = el.ownerDocument;
  const hide = el.classList.contains('me-hide-mobile') ? 'mobile' : el.classList.contains('me-hide-desktop') ? 'desktop' : '';
  const set = (v) => edit(() => {
    el.classList.remove('me-hide-mobile', 'me-hide-desktop');
    if (v) {
      ensureRules(doc);
      el.classList.add(v === 'mobile' ? 'me-hide-mobile' : 'me-hide-desktop');
    }
    if (!el.classList.length) el.removeAttribute('class');
  });
  return (
    <div className="img-sec">
      <p className="img-title">Hide On</p>
      <div className="img-hide">
        <span>{hide === 'mobile' ? 'Mobile' : hide === 'desktop' ? 'Desktop' : 'None'}</span>
        <div className="seg icons">
          <button title="Hide on mobile" className={hide === 'mobile' ? 'on' : ''} onClick={() => set(hide === 'mobile' ? '' : 'mobile')}><Icon name="phone" size={16} /></button>
          <button title="Hide on desktop" className={hide === 'desktop' ? 'on' : ''} onClick={() => set(hide === 'desktop' ? '' : 'desktop')}><Icon name="monitor" size={16} /></button>
        </div>
      </div>
    </div>
  );
}

const coversSpan = (r, span) =>
  r.startContainer === span && r.startOffset === 0 && r.endContainer === span && r.endOffset === span.childNodes.length;

function useTextSelection(el) {
  const doc = el.ownerDocument;
  const [range, setRange] = useState(null);
  const span = useRef(null);

  useEffect(() => {
    span.current = null;
    setRange(null);
    const read = () => {
      const sel = doc.getSelection();
      const r = sel?.rangeCount ? sel.getRangeAt(0) : null;
      const ok = r && !r.collapsed && el.contains(r.commonAncestorContainer) && r.toString().trim() !== '';
      if (!ok) {
        if (r && doc.hasFocus()) { span.current = null; setRange(null); }
        return;
      }
      if (!span.current || !coversSpan(r, span.current)) span.current = null;
      setRange(r.cloneRange());
    };
    read();
    doc.addEventListener('selectionchange', read);
    return () => doc.removeEventListener('selectionchange', read);
  }, [el, doc]);

  const apply = (props) => {
    let target = span.current?.isConnected && range && coversSpan(range, span.current) ? span.current : null;
    if (!target) {
      if (!range || !el.contains(range.commonAncestorContainer)) return false;
      target = doc.createElement('span');
      target.appendChild(range.extractContents());
      range.insertNode(target);
      span.current = target;
    }
    Object.entries(props).forEach(([k, v]) => {
      target.style[k] = v;
      target.querySelectorAll('[style]').forEach((n) => { n.style[k] = ''; if (!n.getAttribute('style')) n.removeAttribute('style'); });
    });
    if (!target.getAttribute('style')) target.removeAttribute('style');
    const r = doc.createRange();
    r.selectNodeContents(target);
    const sel = doc.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
    setRange(r.cloneRange());
    return true;
  };

  const clear = () => {
    span.current = null;
    setRange(null);
    const sel = doc.getSelection();
    if (sel?.rangeCount) sel.collapseToEnd();
  };

  return { range, apply, clear };
}

function FontSelect({ value, onChange }) {
  const { options } = useFonts();
  return <Select value={value} onChange={onChange} options={[['', 'Inherit'], ...options.map((x) => [x, fontLabel(x)])]} />;
}

function TextElementPanel({ el, onChange }) {
  const fontsCtx = useFonts();
  const [gfOpen, setGfOpen] = useState(false);
  const tag = el.tagName.toLowerCase();
  const win = el.ownerDocument.defaultView;
  const sel = useTextSelection(el);
  const selNode = sel.range ? (sel.range.startContainer.nodeType === 1 ? sel.range.startContainer : sel.range.startContainer.parentElement) : null;
  const ecs = win.getComputedStyle(el);
  const cs = selNode && el.contains(selNode) ? win.getComputedStyle(selNode) : ecs;
  const link = el.closest('a');
  const hasText = (el.textContent || '').trim().length > 0;
  const edit = (fn) => { deviceEdit(el.ownerDocument, fn); onChange(); };
  const INLINE = ['color', 'fontFamily', 'fontWeight', 'fontSize', 'letterSpacing', 'textDecoration', 'textTransform', 'backgroundColor'];
  const setStyle = (prop, v) => edit(() => {
    if (prop === 'fontFamily') ensureFont(el.ownerDocument, v, fontsCtx.custom);
    if (sel.range && INLINE.includes(prop) && sel.apply({ [prop]: v })) return;
    el.style[prop] = v;
  });
  const setBg = (v) => edit(() => {
    if (sel.range && sel.apply({ backgroundColor: v })) return;
    el.style.backgroundColor = v;
    const solid = v && !v.startsWith('rgba');
    if (solid && (el.hasAttribute('bgcolor') || /^(td|th|table|tr)$/.test(tag))) el.setAttribute('bgcolor', v);
    else el.removeAttribute('bgcolor');
  });
  const setFour = (prop, arr) => edit(() => { el.style[prop] = arr.map((v) => `${v}px`).join(' '); });

  const family = cs.fontFamily || '';
  const fonts = [...new Set([family, ...fontsCtx.options].filter(Boolean))];
  const weight = Math.round(Number(cs.fontWeight) / 100) * 100 || 400;
  const size = px(cs.fontSize);
  const lh = cs.lineHeight === 'normal' ? '' : px(cs.lineHeight);
  const ls = cs.letterSpacing === 'normal' ? '' : px(cs.letterSpacing);
  const align = el.style.textAlign || el.getAttribute('align') || ecs.textAlign.replace('start', 'left').replace('end', 'right');
  const underline = /underline/.test(cs.textDecorationLine || cs.textDecoration || '');
  const bg = sel.range ? cs.backgroundColor : el.getAttribute('bgcolor') && !el.style.backgroundColor ? el.getAttribute('bgcolor') : ecs.backgroundColor;
  const hasBorder = ecs.borderTopStyle !== 'none' && px(ecs.borderTopWidth) > 0;
  const hasRadius = px(ecs.borderTopLeftRadius) > 0 || el.style.borderRadius !== '';

  return (
    <div className="img-panel">
      <div className="img-sec">
        <p className="img-title">Padding &amp; Margin</p>
        <BoxModel margin={sides(ecs, 'margin')} padding={sides(ecs, 'padding')} onMargin={(v) => setFour('margin', v)} onPadding={(v) => setFour('padding', v)} />
      </div>

      {hasText && (
        <div className="img-sec">
          <p className="img-title">Text</p>
          {sel.range && (
            <div className="sel-scope">
              <span>Styling selected text: <b>“{sel.range.toString().trim().slice(0, 28)}{sel.range.toString().trim().length > 28 ? '…' : ''}”</b></span>
              <button onClick={sel.clear}>Whole text</button>
            </div>
          )}
          <div className="typo">
            <select value={family} onChange={(e) => setStyle('fontFamily', e.target.value)} style={{ fontFamily: family }}>
              {fonts.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{fontLabel(f)}</option>)}
            </select>
            <button className="gf-toggle" onClick={() => setGfOpen((o) => !o)}>{gfOpen ? '− Close' : '+ Import Google Font'}</button>
            {gfOpen && <GoogleFontAdd compact onAdded={(family, font) => { ensureFont(el.ownerDocument, family, [font]); setStyle('fontFamily', family); setGfOpen(false); }} />}
            <div className="typo-row">
              <select value={weight} onChange={(e) => setStyle('fontWeight', e.target.value)}>
                {WEIGHTS.map(([w, l]) => <option key={w} value={w}>{l}</option>)}
              </select>
              <input className="size" type="number" min={6} max={160} value={size} title="Font size (px)" onChange={(e) => setStyle('fontSize', e.target.value ? `${e.target.value}px` : '')} />
            </div>
            <div className="typo-row">
              <IconNumber icon="lineHeight" title="Line height (px)" value={lh} placeholder={String(Math.round(size * 1.4))} onChange={(v) => setStyle('lineHeight', v === '' ? '' : `${v}px`)} />
              <IconNumber icon="letterSpacing" title="Letter spacing (px)" value={ls} placeholder="0" onChange={(v) => setStyle('letterSpacing', v === '' ? '' : `${v}px`)} />
            </div>
            <AlignButtons value={align} onChange={(v) => edit(() => { el.style.textAlign = v || ''; if (el.hasAttribute('align')) el.setAttribute('align', v || 'left'); })} />
            <TransformButtons
              value={{ transform: cs.textTransform, underline }}
              onChange={(p) => edit(() => {
                const props = {};
                if ('transform' in p) props.textTransform = p.transform;
                if ('underline' in p) props.textDecoration = p.underline ? 'underline' : 'none';
                if (sel.range && sel.apply(props)) return;
                Object.assign(el.style, props);
              })}
            />
            <ColorAlpha value={cs.color} placeholder="inherit" onChange={(v) => setStyle('color', v)} />
          </div>
        </div>
      )}

      {link && (
        <div className="img-sec">
          <p className="img-title">Link</p>
          <input value={link.getAttribute('href') || ''} placeholder="https://" onChange={(e) => edit(() => link.setAttribute('href', e.target.value))} />
        </div>
      )}

      <div className="img-sec">
        <p className="img-title">{sel.range ? 'Highlight (selected text)' : 'Area Background'}</p>
        <ColorAlpha value={bg} onChange={setBg} />
      </div>

      <ToggleRow label="Border" value={hasBorder} onChange={(on) => edit(() => { el.style.border = on ? '1px solid #000000' : ''; })}>
        <BorderFields el={el} edit={edit} />
      </ToggleRow>

      <ToggleRow label="Border Radius" value={hasRadius} onChange={(on) => edit(() => { el.style.borderRadius = on ? '8px' : ''; })}>
        <RadiusField el={el} edit={edit} />
      </ToggleRow>

      <HideOn el={el} edit={edit} />
    </div>
  );
}

const four = (v) => {
  const a = String(v || '0').trim().split(/\s+/).map((x) => parseFloat(x) || 0);
  if (a.length === 1) return [a[0], a[0], a[0], a[0]];
  if (a.length === 2) return [a[0], a[1], a[0], a[1]];
  if (a.length === 3) return [a[0], a[1], a[2], a[1]];
  return a.slice(0, 4);
};
const fourCss = (arr) => arr.map((x) => `${x}px`).join(' ');

export function dividerWidthText(p) {
  if (p.w !== undefined) return p.w;
  if (p.widthUnit === 'px') return String(p.widthPx || 300);
  return Number(p.width ?? 100) >= 100 ? '' : `${p.width}%`;
}

function DividerPanel({ p, set }) {
  const [w, setW] = useState(dividerWidthText(p));
  const align = p.align || 'center';
  const borderOn = !!p.borderOn;
  const radiusOn = Number(p.radius) > 0 || !!p.radiusOn;
  const hide = p.hideOn || '';
  const typeW = (v) => {
    const clean = v.replace(/[^0-9%]/g, '');
    setW(clean);
    if (clean === '' || /^\d+%?$/.test(clean)) set('w', clean);
  };
  return (
    <div className="img-panel">
      <div className="img-sec">
        <p className="img-title">Size &amp; Alignment</p>
        <BoxModel
          margin={four(p.margin)}
          padding={four(p.padding)}
          onMargin={(v) => set('margin', fourCss(v))}
          onPadding={(v) => set('padding', fourCss(v))}
        />
        <div className="seg icons img-align">
          {[['left', 'alignLeft'], ['center', 'alignCenter'], ['right', 'alignRight']].map(([a, icon]) => (
            <button key={a} title={`Align ${a}`} className={align === a ? 'on' : ''} onClick={() => set('align', a)}><Icon name={icon} size={16} /></button>
          ))}
        </div>
        <div className="typo-row">
          <label className="icon-num" title="Width: px, or % (e.g. 50%). Empty = full width"><b>W</b><input value={w} placeholder="-" onChange={(e) => typeW(e.target.value)} /></label>
          <label className="icon-num" title="Height (px)"><b>H</b><input type="number" min={1} max={200} value={p.thickness ?? 1} onChange={(e) => set('thickness', Math.max(1, Number(e.target.value) || 1))} /></label>
        </div>
      </div>

      <div className="img-sec">
        <p className="img-title">Background Color</p>
        <ColorAlpha value={p.color} onChange={(v) => set('color', v || '#DCDFE4')} />
        <div className="field inline"><label>Line style</label>
          <select value={p.style || 'solid'} onChange={(e) => set('style', e.target.value)} style={{ width: 110 }}>
            {['solid', 'dashed', 'dotted'].map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </div>
      </div>

      <ToggleRow label="Border" value={borderOn} onChange={(on) => set('borderOn', on)}>
        <div className="img-grid3">
          <input type="number" min={1} max={20} value={p.borderWidth ?? 1} title="Width (px)" onChange={(e) => set('borderWidth', Math.max(1, Number(e.target.value) || 1))} />
          <select value={p.borderStyle || 'solid'} onChange={(e) => set('borderStyle', e.target.value)}>
            {['solid', 'dashed', 'dotted', 'double'].map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
          <ColorInput value={p.borderColor || '#000000'} allowEmpty={false} onChange={(v) => set('borderColor', v || '#000000')} />
        </div>
      </ToggleRow>

      <ToggleRow label="Border Radius" value={radiusOn} onChange={(on) => { set('radiusOn', on); set('radius', on ? Math.max(4, Number(p.radius) || 0) : 0); }}>
        <div className="img-range">
          <input type="range" min={0} max={100} value={Number(p.radius) || 0} onChange={(e) => set('radius', Number(e.target.value))} />
          <TypeNum value={Number(p.radius) || 0} min={0} max={500} unit="px" onChange={(v) => set('radius', v)} />
        </div>
      </ToggleRow>

      <div className="img-sec">
        <p className="img-title">Hide On</p>
        <div className="img-hide">
          <span>{hide === 'mobile' ? 'Mobile' : hide === 'desktop' ? 'Desktop' : 'None'}</span>
          <div className="seg icons">
            <button title="Hide on mobile" className={hide === 'mobile' ? 'on' : ''} onClick={() => set('hideOn', hide === 'mobile' ? '' : 'mobile')}><Icon name="phone" size={16} /></button>
            <button title="Hide on desktop" className={hide === 'desktop' ? 'on' : ''} onClick={() => set('hideOn', hide === 'desktop' ? '' : 'desktop')}><Icon name="monitor" size={16} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SocialPanel({ p, set }) {
  const { type, custom, size, spacing } = socialView(p);
  const [dragIdx, setDragIdx] = useState(null);
  const [overIdx, setOverIdx] = useState(null);
  const hide = p.hideOn || '';
  const items = p.items || [];
  const [picking, setPicking] = useState(null);
  const onIcon = (url) => {
    if (picking === 'new') setItems([...items, { network: 'link', icon: url, url: 'https://' }]);
    else if (typeof picking === 'number') setItems(items.map((x, j) => (j === picking ? { ...x, icon: url } : x)));
    setPicking(null);
  };
  const setItems = (next) => set('items', next);
  const move = (from, to) => {
    if (from === null || to === null || from === to) return;
    const next = [...items];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    setItems(next);
  };
  const colorFor = (net) => custom || SOCIAL_META[net]?.brand || '#4B5563';
  const TYPES = [['circle', 'Circle'], ['square', 'Square'], ['rounded', 'Rounded'], ['none', 'No background']];

  return (
    <div className="img-panel">
      <div className="img-sec">
        <p className="img-title">Size &amp; Alignment</p>
        <BoxModel margin={four(p.margin)} padding={four(p.padding)} onMargin={(v) => set('margin', fourCss(v))} onPadding={(v) => set('padding', fourCss(v))} />
        <div className="seg icons img-align">
          {[['left', 'alignLeft'], ['center', 'alignCenter'], ['right', 'alignRight']].map(([a, icon]) => (
            <button key={a} title={`Align ${a}`} className={(p.align || 'center') === a ? 'on' : ''} onClick={() => set('align', a)}><Icon name={icon} size={16} /></button>
          ))}
        </div>
      </div>

      <div className="img-sec">
        <p className="img-title">Social Links</p>
        <div className="soc-list">
          {items.map((it, i) => {
            const meta = SOCIAL_META[it.network] || SOCIAL_META.link;
            const I = meta.Icon;
            return (
              <div
                key={i}
                className={`soc-row${dragIdx === i ? ' dragging' : ''}${overIdx === i && dragIdx !== i ? ' over' : ''}`}
                draggable
                onDragStart={(e) => { setDragIdx(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); }}
                onDragOver={(e) => { e.preventDefault(); setOverIdx(i); }}
                onDrop={(e) => { e.preventDefault(); move(dragIdx, i); setDragIdx(null); setOverIdx(null); }}
                onDragEnd={() => { setDragIdx(null); setOverIdx(null); }}
              >
                <span className="soc-grip" title="Drag to reorder">⠿</span>
                <div className="soc-field">
                  <button className="soc-ico" title="Change icon" onClick={() => setPicking(i)}>
                    {it.icon ? <img src={it.icon} alt="" /> : <I size={15} />}
                  </button>
                  <input value={it.url} placeholder={meta.url} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                  <button className="soc-del" title="Remove" onClick={() => setItems(items.filter((_, j) => j !== i))}><Icon name="trash" size={15} /></button>
                </div>
              </div>
            );
          })}
          {!items.length && <p className="hint">No icons yet — pick one below.</p>}
        </div>
      </div>

      <div className="img-sec">
        <p className="img-title">More Options</p>
        <div className="soc-grid">
          {Object.entries(SOCIAL_META).map(([k, m]) => {
            const I = m.Icon;
            return (
              <button key={k} title={`Add ${m.label}`} style={{ background: m.brand }} onClick={() => setItems([...items, { network: k, url: m.url }])}>
                <I size={14} />
              </button>
            );
          })}
          <button className="soc-add" title="Add a custom icon" onClick={() => setPicking('new')}><Icon name="plus" size={16} /></button>
        </div>
        {picking !== null && <ImagePicker title="Insert Image" initialTab="icons" onPick={onIcon} onClose={() => setPicking(null)} />}
      </div>

      <div className="img-sec">
        <p className="img-title">Icon Type</p>
        <div className="soc-types">
          {TYPES.map(([t, label]) => (
            <button key={t} title={label} className={type === t ? 'on' : ''} onClick={() => set('type', t)}>
              <i className={`soc-shape ${t}`} />
            </button>
          ))}
        </div>
      </div>

      <div className="img-sec">
        <p className="img-title">Icon Color</p>
        <div className="soc-color">
          <select value={custom ? 'custom' : 'brand'} onChange={(e) => set('iconColor', e.target.value === 'brand' ? 'brand' : custom || '#212B36')}>
            <option value="brand">Brand colors</option>
            <option value="custom">Custom color</option>
          </select>
          {custom && <ColorInput value={custom} allowEmpty={false} onChange={(v) => set('iconColor', v || '#212B36')} />}
        </div>
        <div className="soc-preview">
          {items.slice(0, 6).map((it, i) => {
            const m = SOCIAL_META[it.network] || SOCIAL_META.link;
            const I = m.Icon;
            const plain = type === 'none';
            const bg = it.icon ? custom || '#F3F4F6' : colorFor(it.network);
            return (
              <span key={i} className={`soc-pv ${type}`} style={plain ? { color: colorFor(it.network) } : { background: bg }}>
                {it.icon ? <img src={it.icon} alt="" style={{ width: plain ? 18 : 14, height: plain ? 18 : 14, objectFit: 'contain' }} /> : <I size={plain ? 18 : 13} />}
              </span>
            );
          })}
        </div>
      </div>

      <div className="img-sec soc-num">
        <label>Icon Size</label>
        <span><input type="number" min={16} max={80} value={size} onChange={(e) => set('size', Math.min(80, Math.max(16, Number(e.target.value) || 16)))} /><i>px</i></span>
      </div>
      <div className="img-sec soc-num">
        <label>Icon Spacing</label>
        <span><input type="number" min={0} max={60} value={spacing} onChange={(e) => set('spacing', Math.min(60, Math.max(0, Number(e.target.value) || 0)))} /><i>px</i></span>
      </div>

      <div className="img-sec">
        <p className="img-title">Hide On</p>
        <div className="img-hide">
          <span>{hide === 'mobile' ? 'Mobile' : hide === 'desktop' ? 'Desktop' : 'None'}</span>
          <div className="seg icons">
            <button title="Hide on mobile" className={hide === 'mobile' ? 'on' : ''} onClick={() => set('hideOn', hide === 'mobile' ? '' : 'mobile')}><Icon name="phone" size={16} /></button>
            <button title="Hide on desktop" className={hide === 'desktop' ? 'on' : ''} onClick={() => set('hideOn', hide === 'desktop' ? '' : 'desktop')}><Icon name="monitor" size={16} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}

const MAX_SLIDES = 8;

function BorderTrio({ p, set, prefix }) {
  const k = (x) => `${prefix}${x}`;
  return (
    <div className="img-grid3">
      <input type="number" min={1} max={20} value={p[k('Width')] ?? 1} title="Width (px)" onChange={(e) => set(k('Width'), Math.max(1, Number(e.target.value) || 1))} />
      <select value={p[k('Style')] || 'solid'} onChange={(e) => set(k('Style'), e.target.value)}>
        {['solid', 'dashed', 'dotted', 'double'].map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
      <ColorInput value={p[k('Color')] || '#DCDFE4'} allowEmpty={false} onChange={(v) => set(k('Color'), v || '#DCDFE4')} />
    </div>
  );
}

function RadiusRange({ value, onChange }) {
  return (
    <div className="img-range">
      <input type="range" min={0} max={60} value={Number(value) || 0} onChange={(e) => onChange(Number(e.target.value))} />
      <TypeNum value={Number(value) || 0} min={0} max={500} unit="px" onChange={onChange} />
    </div>
  );
}

function BannerPanel({ p, set }) {
  const [studio, setStudio] = useState(null);
  const legacy = !p.src && p.title !== undefined && p.design === undefined;
  const align = p.align || 'center';
  useEffect(() => {
    if (!p._fresh) return;
    set('_fresh', undefined);
    setStudio('desktop');
  }, []);
  const onInsert = (res) => {
    if (studio === 'mobile') {
      set('mobileSrc', res.src);
      set('mobileDesign', res.design);
    } else {
      if (legacy) { set('align', 'center'); set('padding', '0px'); set('alt', p.title || 'Banner'); }
      set('src', res.src);
      set('design', res.design);
    }
    setStudio(null);
  };
  const studioDesign = studio === 'mobile' ? p.mobileDesign || p.design : studio === 'desktop' ? p.design : null;
  return (
    <div className="img-panel">
      <div className="img-sec">
        <p className="img-title">Size &amp; Alignment</p>
        <BoxModel margin={four(p.margin)} padding={four(p.padding)} onMargin={(v) => set('margin', fourCss(v))} onPadding={(v) => set('padding', fourCss(v))} />
        <div className="seg icons img-align">
          {[['left', 'alignLeft'], ['center', 'alignCenter'], ['right', 'alignRight']].map(([a, icon]) => (
            <button key={a} title={`Align ${a}`} className={align === a ? 'on' : ''} onClick={() => set('align', a)}><Icon name={icon} size={16} /></button>
          ))}
        </div>
        <div className="field">
          <label>Width</label>
          <div className="img-range">
            <input type="range" min={10} max={100} value={Number(p.width) || 100} onChange={(e) => set('width', Number(e.target.value))} />
            <TypeNum value={Number(p.width) || 100} min={1} max={100} unit="%" onChange={(v) => set('width', v)} />
          </div>
        </div>
      </div>

      <div className="img-sec">
        {p.src && <div className="bn-preview"><img src={p.src} alt="" /></div>}
        {legacy && <p className="hint">This is an older banner. Design a new one to switch to the banner editor.</p>}
        <button className="bn-edit" onClick={() => setStudio('desktop')}>{p.design ? 'Edit Banner' : 'Design Banner'}</button>
        {p.design && <button className="bn-link" onClick={() => setStudio('library')}>Start from a template instead</button>}
      </div>

      <div className="img-sec">
        <p className="img-title">Alt Text</p>
        <input className="bn-in" value={p.alt || ''} placeholder="Describe the banner" onChange={(e) => set('alt', e.target.value)} />
      </div>

      <ToggleRow label="Link" value={!!p.linkOn} onChange={(on) => set('linkOn', on)}>
        <input className="bn-in" value={p.link || ''} placeholder="https://example.com" onChange={(e) => set('link', e.target.value)} />
      </ToggleRow>

      <ToggleRow label="Mobile Version" value={!!p.mobileOn} onChange={(on) => set('mobileOn', on)}>
        {p.mobileSrc && <div className="bn-preview sm"><img src={p.mobileSrc} alt="" /></div>}
        <button className="bn-edit ghost" onClick={() => setStudio('mobile')}>{p.mobileDesign ? 'Edit Mobile Banner' : 'Design Mobile Banner'}</button>
        <p className="hint">Shown instead of the main banner on phones.</p>
      </ToggleRow>

      <ToggleRow label="Border" value={!!p.borderOn} onChange={(on) => set('borderOn', on)}>
        <BorderTrio p={p} set={set} prefix="border" />
      </ToggleRow>

      <ToggleRow label="Border Radius" value={!!p.radiusOn} onChange={(on) => set('radiusOn', on)}>
        <RadiusRange value={p.radius} onChange={(v) => set('radius', v)} />
      </ToggleRow>

      <div className="img-sec">
        <p className="img-title">Container Background Color</p>
        <ColorInput value={p.containerBg || ''} placeholder="Choose" onChange={(v) => set('containerBg', v)} />
      </div>

      <ToggleRow label="Container Border" value={!!p.cBorderOn} onChange={(on) => set('cBorderOn', on)}>
        <BorderTrio p={p} set={set} prefix="cBorder" />
      </ToggleRow>

      <ToggleRow label="Container Border Radius" value={!!p.cRadiusOn} onChange={(on) => set('cRadiusOn', on)}>
        <RadiusRange value={p.cRadius} onChange={(v) => set('cRadius', v)} />
      </ToggleRow>

      {studio && (
        <Suspense fallback={<div className="ip-back"><span className="ip-spin" /></div>}>
          <BannerStudio
            design={studio === 'library' ? null : studioDesign}
            title={studio === 'mobile' ? 'Mobile Banner Editor' : 'Image Editor'}
            onInsert={onInsert}
            onClose={() => setStudio(null)}
          />
        </Suspense>
      )}
    </div>
  );
}

const isPlaceholder = (src) => /placehold\.co\//i.test(src || '');

function NumStep({ value, min, max, step = 1, unit, disabled, placeholder, onChange }) {
  const [text, setText] = useState(value === '' || value == null ? '' : String(value));
  useEffect(() => { setText(value === '' || value == null ? '' : String(value)); }, [value]);
  const clamp = (n) => Math.min(max, Math.max(min, Math.round(n * 10) / 10));
  const commit = (raw) => {
    const str = String(raw).trim();
    if (!str && placeholder) { setText(''); if (value !== '') onChange(''); return; }
    const n = Number(str.replace(',', '.'));
    if (!Number.isFinite(n)) return setText(value === '' ? '' : String(value));
    const v = clamp(n);
    setText(String(v));
    if (v !== value) onChange(v);
  };
  const base = value === '' || value == null ? min : Number(value);
  const bump = (d) => commit(clamp(base + d));
  return (
    <div className={`sc-speed${disabled ? ' off' : ''}`}>
      <button disabled={disabled || base <= min} onClick={() => bump(-step)}>−</button>
      <input value={text} disabled={disabled} inputMode="decimal" placeholder={placeholder}
        onChange={(e) => setText(e.target.value.replace(/[^0-9.,]/g, ''))}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'ArrowUp') { e.preventDefault(); bump(step); }
          if (e.key === 'ArrowDown') { e.preventDefault(); bump(-step); }
        }} />
      {unit && <i>{unit}</i>}
      <button disabled={disabled || base >= max} onClick={() => bump(step)}>+</button>
    </div>
  );
}

function SliderPanel({ p, set }) {
  const slides = p.images || [];
  const [picking, setPicking] = useState(null);
  const [url, setUrl] = useState('');
  const [urlErr, setUrlErr] = useState('');
  const [dragIdx, setDragIdx] = useState(null);
  const [overIdx, setOverIdx] = useState(null);
  const real = slides.filter((x) => !isPlaceholder(x.src));
  const full = real.length >= MAX_SLIDES;
  const setSlides = (next) => set('images', next.slice(0, MAX_SLIDES));
  useEffect(() => {
    if (!p._fresh) return;
    set('_fresh', undefined);
    setPicking('new');
  }, []);
  const onImage = (src, name) => {
    if (typeof picking === 'number') setSlides(slides.map((x, j) => (j === picking ? { ...x, src, alt: x.alt && !isPlaceholder(x.src) ? x.alt : altFromName(name || src) } : x)));
    setPicking(null);
  };
  const onMany = (items) => {
    setSlides([...real, ...items.map((it) => ({ src: it.url, link: '', alt: altFromName(it.name || it.url) }))]);
    setPicking(null);
  };
  const addUrl = () => {
    const v = url.trim();
    if (!/^https?:\/\/\S+$/i.test(v)) return setUrlErr('Enter a full image URL starting with https://');
    if (full) return setUrlErr(`Maximum ${MAX_SLIDES} slides`);
    setSlides([...real, { src: v, link: '', alt: altFromName(v) }]);
    libraryAdd(v);
    setUrl('');
    setUrlErr('');
  };
  const move = (from, to) => {
    if (from === null || from === to) return;
    const next = [...slides];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    setSlides(next);
  };
  const auto = p.autoplay !== false;

  return (
    <div className="img-panel">
      <div className="img-sec">
        <div className="sl-head">
          <p className="img-title">Slides</p>
          <span className={full ? 'full' : ''}>{real.length}/{MAX_SLIDES}</span>
        </div>
        <div className="sl-list">
          {slides.map((sl, i) => (
            <div
              key={i}
              className={`sl-row${dragIdx === i ? ' dragging' : ''}${overIdx === i && dragIdx !== i ? ' over' : ''}`}
              draggable
              onDragStart={(e) => { setDragIdx(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); }}
              onDragOver={(e) => { e.preventDefault(); setOverIdx(i); }}
              onDrop={(e) => { e.preventDefault(); move(dragIdx, i); setDragIdx(null); setOverIdx(null); }}
              onDragEnd={() => { setDragIdx(null); setOverIdx(null); }}
            >
              <div className="sl-top">
                <span className="sl-grip" title="Drag to reorder"><Icon name="grip" size={14} /></span>
                <button className="sl-thumb" title="Change image" onClick={() => setPicking(i)}>
                  <img src={sl.src} alt="" />
                  <span className="sl-thumb-edit"><Icon name="image" size={14} /></span>
                </button>
                <div className="sl-meta">
                  <b>Slide {i + 1}</b>
                  {isPlaceholder(sl.src) && <span>Sample</span>}
                </div>
                <button className="sl-del" title="Remove slide" onClick={() => setSlides(slides.filter((_, j) => j !== i))}><Icon name="trash" size={15} /></button>
              </div>
              <label className="sl-in">
                <Icon name="link" size={13} />
                <input value={sl.link || ''} placeholder="https://link (optional)" onChange={(e) => setSlides(slides.map((x, j) => (j === i ? { ...x, link: e.target.value } : x)))} />
              </label>
              <label className="sl-in">
                <span className="sl-in-tag">ALT</span>
                <input value={sl.alt || ''} placeholder="Describe the image" onChange={(e) => setSlides(slides.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} />
              </label>
            </div>
          ))}
          {!slides.length && <p className="hint">No slides yet. Add images below.</p>}
          {slides.length > 0 && !real.length && <p className="hint">These are sample slides. Images you add will replace them.</p>}
        </div>
        <button className="sl-add" disabled={full} onClick={() => setPicking('new')}>
          <Icon name="plus" size={15} /> {full ? `Maximum ${MAX_SLIDES} slides` : 'Add slides'}
        </button>
        <div className="sl-url">
          <Icon name="link" size={14} />
          <input value={url} disabled={full} placeholder="Paste image URL" onChange={(e) => { setUrl(e.target.value); setUrlErr(''); }} onKeyDown={(e) => e.key === 'Enter' && addUrl()} />
          <button disabled={full || !url.trim()} onClick={addUrl}>Add</button>
        </div>
        {urlErr && <p className="sl-err">{urlErr}</p>}
        {picking === 'new' && <ImagePicker title="Insert Image" initialTab="library" tabs={['library', 'upload', 'esp']} multiple max={MAX_SLIDES - real.length} onPickMany={onMany} onClose={() => setPicking(null)} />}
        {typeof picking === 'number' && <ImagePicker title="Change Image" initialTab="library" tabs={['library', 'upload', 'esp']} onPick={onImage} onClose={() => setPicking(null)} />}
      </div>

      <div className="img-sec">
        <p className="img-title">Carousel</p>
        <div className="sc-card">
          <div className="sc-row">
            <div><b>Auto play</b><span>Slides change automatically</span></div>
            <Toggle value={auto} onChange={(v) => set('autoplay', v)} />
          </div>
          <div className={`sc-block${auto ? '' : ' off'}`}>
            <b>Effect</b>
            <div className="sc-seg">
              {[['fade', 'Fade'], ['slide', 'Slide']].map(([k, l]) => (
                <button key={k} className={(p.effect || 'fade') === k ? 'on' : ''} disabled={!auto} onClick={() => set('effect', k)}>{l}</button>
              ))}
            </div>
          </div>
          <div className={`sc-block${auto ? '' : ' off'}`}>
            <div className="sc-label">
              <b>Time per slide</b>
              <NumStep value={Number(p.duration) || 3} min={1} max={10} step={0.5} unit="s" disabled={!auto} onChange={(v) => set('duration', v)} />
            </div>
            <input className="sc-range" type="range" min={1} max={10} step={0.5} disabled={!auto} value={Number(p.duration) || 3} onChange={(e) => set('duration', Number(e.target.value))}
              style={{ '--fill': `${(((Number(p.duration) || 3) - 1) / 9) * 100}%` }} />
            <div className="sc-chips">
              {[2, 3, 5, 8].map((v) => (
                <button key={v} disabled={!auto} className={(Number(p.duration) || 3) === v ? 'on' : ''} onClick={() => set('duration', v)}>{v}s</button>
              ))}
            </div>
          </div>
        </div>
        <div className="sc-card">
          <div className="sc-row">
            <div><b>Show dots</b><span>Small indicators under the slider</span></div>
            <Toggle value={!!p.dots} onChange={(v) => set('dots', v)} />
          </div>
          {p.dots && <div className="sc-row"><div><b>Dot color</b></div><ColorInput value={p.dotColor || '#212B36'} allowEmpty={false} onChange={(v) => set('dotColor', v || '#212B36')} /></div>}
        </div>
        <p className="sc-note">Auto-play works in Apple Mail, iOS Mail and Samsung Mail. Gmail and Outlook show the first slide.</p>
      </div>

      <div className="img-sec">
        <p className="img-title">Image Size</p>
        <div className="sc-card">
          <div className="sc-stack">
            <b>Width</b>
            <div className="sc-inline">
              <NumStep value={Number(p.width) || 100} min={p.widthUnit === 'px' ? 50 : 10} max={p.widthUnit === 'px' ? 1200 : 100} step={p.widthUnit === 'px' ? 10 : 5} onChange={(v) => set('width', v)} />
              <div className="sc-unit">
                {['%', 'px'].map((u) => (
                  <button key={u} className={(p.widthUnit || '%') === u ? 'on' : ''} onClick={() => { if ((p.widthUnit || '%') !== u) { set('widthUnit', u); set('width', u === 'px' ? 600 : 100); } }}>{u}</button>
                ))}
              </div>
            </div>
          </div>
          <div className="sc-block">
            <div className="sc-label">
              <div className="sc-title"><b>Height</b><span>{Number(p.height) ? 'Fixed — all slides same size' : 'Auto — tallest image sets height'}</span></div>
              <Toggle value={!!Number(p.height)} onChange={(v) => set('height', v ? 300 : 0)} />
            </div>
            {!!Number(p.height) && (
              <>
                <div className="sc-label">
                  <span className="sc-sub">Height</span>
                  <NumStep value={Number(p.height)} min={50} max={1200} step={10} unit="px" onChange={(v) => set('height', v)} />
                </div>
                <div className="sc-label"><span className="sc-sub">Image fit</span></div>
                <div className="sc-seg three">
                  {[['cover', 'Crop'], ['contain', 'Fit'], ['fill', 'Stretch']].map(([k, l]) => (
                    <button key={k} className={(p.fit || 'cover') === k ? 'on' : ''} onClick={() => set('fit', k)}>{l}</button>
                  ))}
                </div>
                {(p.fit || 'cover') === 'contain' && <div className="sc-label"><span className="sc-sub">Background</span><ColorInput value={p.bg || ''} onChange={(v) => set('bg', v || '')} /></div>}
              </>
            )}
          </div>
          <div className="sc-block">
            <b>Align</b>
            <div className="sc-seg three">
              {[['left', 'alignLeft'], ['center', 'alignCenter'], ['right', 'alignRight']].map(([k, ic]) => (
                <button key={k} title={k} className={(p.align || 'center') === k ? 'on' : ''} onClick={() => set('align', k)}><Icon name={ic} size={15} /></button>
              ))}
            </div>
          </div>
        </div>
        <p className="sc-note">Images no longer get cut: in Auto the tallest slide decides the height. Use a fixed height to make every slide the same size.</p>
      </div>

      <div className="img-sec">
        <p className="img-title">Size &amp; Spacing</p>
        <BoxModel margin={four(p.margin)} padding={four(p.padding)} onMargin={(v) => set('margin', fourCss(v))} onPadding={(v) => set('padding', fourCss(v))} />
        <div className="field">
          <label>Corner radius</label>
          <div className="img-range">
            <input type="range" min={0} max={40} value={Number(p.radius) || 0} onChange={(e) => set('radius', Number(e.target.value))} />
            <TypeNum value={Number(p.radius) || 0} min={0} max={500} unit="px" onChange={(v) => set('radius', v)} />
          </div>
        </div>
      </div>
    </div>
  );
}

function ImageSize({ p, set }) {
  const wpx = Number(p.widthPx) || 0;
  const hpx = Number(p.height) || 0;
  return (
    <div className="img-size-box">
      <div className="field">
        <label>Width</label>
        <div className="range">
          <input type="range" min={10} max={100} value={wpx ? 100 : p.width} disabled={!!wpx} onChange={(e) => set('width', Number(e.target.value))} />
          <TypeNum value={p.width} min={10} max={100} unit="%" onChange={(v) => { set('widthPx', 0); set('width', v); }} />
        </div>
      </div>
      <div className="typo-row">
        <label className="icon-num" title="Width in px (empty = use %)"><b>W</b><input type="number" min={10} value={wpx || ''} placeholder="auto" onChange={(e) => set('widthPx', e.target.value === '' ? 0 : Number(e.target.value))} /></label>
        <label className="icon-num" title="Height in px (empty = auto)"><b>H</b><input type="number" min={10} value={hpx || ''} placeholder="auto" onChange={(e) => set('height', e.target.value === '' ? 0 : Number(e.target.value))} /></label>
      </div>
      {(wpx > 0 || hpx > 0) && <button className="btn small" onClick={() => { set('widthPx', 0); set('height', 0); }}>Reset to auto size</button>}
      <p className="hint">Drag the corner handle on the image to resize. Hold Shift to change height freely.</p>
    </div>
  );
}

export function BlockPanel({ block, set, picked, onPickedChange, onPick, onFullWidth }) {
  const isHtml = block.type === 'html';
  if (block.type === 'slider') return <div className="panel-sections"><SliderPanel key={block.id} p={block.props} set={set} /></div>;
  if (block.type === 'social') return <div className="panel-sections"><SocialPanel key={block.id} p={block.props} set={set} /></div>;
  if (block.type === 'divider') return <div className="panel-sections"><DividerPanel key={block.id} p={block.props} set={set} /></div>;
  if (block.type === 'banner') return <div className="panel-sections"><BannerPanel key={block.id} p={block.props} set={set} /></div>;
  return (
    <div className="panel-sections">
      {isHtml && picked && <ElementPanel el={picked} onChange={onPickedChange} onPick={onPick} />}
      {isHtml && !picked && <p className="hint box">Click any text, image, button or link inside the HTML on the canvas to edit it. Type directly to change text.</p>}
      {!(isHtml && picked) && (
      <Section title={`${blockLabel(block.type)} Settings`} defaultOpen={!isHtml}>
        {(block.type === 'text' || block.type === 'heading') && <p className="hint">Click the text on the canvas to edit it. Use the toolbar above for bold, links, merge tags and more.</p>}
        {isHtml && <div className="field"><button className="btn small" onClick={onFullWidth}>Remove row padding (full width)</button></div>}
        <Fields schema={BLOCK_SCHEMA[block.type]} values={block.props} set={set} />
        {block.type === 'image' && <ImageSize p={block.props} set={set} />}
      </Section>
      )}
    </div>
  );
}

export function RowPanel({ row, set, setLayout }) {
  return (
    <div className="panel-sections">
      <Section title="Columns" defaultOpen>
        <div className="layout-pick">
          {LAYOUTS.map((l) => (
            <button key={l.join()} className={l.join() === row.layout.join() ? 'on' : ''} onClick={() => setLayout(l)}>
              {l.map((g, i) => <span key={i} style={{ flexGrow: g }} />)}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Container Size" defaultOpen>
        <div className="sc-card">
          <div className="sc-stack">
            <b>Width</b>
            <div className="sc-inline">
              <NumStep value={Number(row.style.width) || 100} min={row.style.widthUnit === 'px' ? 100 : 10} max={row.style.widthUnit === 'px' ? 1200 : 100} step={row.style.widthUnit === 'px' ? 10 : 5} onChange={(v) => set('width', v)} />
              <div className="sc-unit">
                {['%', 'px'].map((u) => (
                  <button key={u} className={(row.style.widthUnit || '%') === u ? 'on' : ''} onClick={() => { if ((row.style.widthUnit || '%') !== u) { set('widthUnit', u); set('width', u === 'px' ? 600 : 100); } }}>{u}</button>
                ))}
              </div>
            </div>
          </div>
          <div className="sc-block">
            <div className="sc-label">
              <div className="sc-title"><b>Height</b><span>{Number(row.style.height) ? 'Fixed — content can still grow taller' : 'Auto — fits the content'}</span></div>
              <Toggle value={!!Number(row.style.height)} onChange={(v) => set('height', v ? 200 : 0)} />
            </div>
            {!!Number(row.style.height) && (
              <div className="sc-label">
                <span className="sc-sub">Height</span>
                <NumStep value={Number(row.style.height)} min={20} max={1500} step={10} unit="px" onChange={(v) => set('height', v)} />
              </div>
            )}
          </div>
          {((row.style.widthUnit || '%') === 'px' || (Number(row.style.width) || 100) < 100) && (
            <div className="sc-block">
              <b>Align</b>
              <div className="sc-seg three">
                {[['left', 'alignLeft'], ['center', 'alignCenter'], ['right', 'alignRight']].map(([k, ic]) => (
                  <button key={k} title={k} className={(row.style.align || 'center') === k ? 'on' : ''} onClick={() => set('align', k)}><Icon name={ic} size={15} /></button>
                ))}
              </div>
            </div>
          )}
        </div>
      </Section>
      <Section title="Row Style" defaultOpen>
        <Fields schema={ROW_SCHEMA} values={row.style} set={set} />
      </Section>
    </div>
  );
}
