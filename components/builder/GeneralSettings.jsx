import { useMemo, useRef, useState } from 'react';
import Icon from './icons.jsx';
import { AccordionGroup, ColorInput, Section, Toggle } from './Settings.jsx';
import { ESPS, HEADINGS, WEIGHTS, fontLabel, fontOptions, templateColors } from './model.js';
import { uploadFont } from './upload.js';
import { checkGoogleFont, googleFontUrl, parseGoogleFont, useFonts } from './fonts.js';

/* ---------------- small controls ---------------- */

const Field = ({ label, inline, children }) => (
  <div className={`field${inline ? ' inline' : ''}`}>
    {label && <label>{label}</label>}
    {children}
  </div>
);

const num = (v) => (v === '' || v == null ? '' : Number(v));

export function IconNumber({ icon, value, onChange, placeholder = '-', title, unit }) {
  return (
    <label className="icon-num" title={title}>
      <Icon name={icon} size={15} />
      <input type="number" value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(num(e.target.value))} />
      {unit && <span>{unit}</span>}
    </label>
  );
}

const ALIGNS = [['left', 'alignLeft'], ['center', 'alignCenter'], ['right', 'alignRight'], ['justify', 'alignJustify']];

export function AlignButtons({ value, onChange, options = ALIGNS }) {
  return (
    <div className="seg icons">
      {options.map(([v, icon]) => (
        <button key={v} title={v} className={value === v ? 'on' : ''} onClick={() => onChange(value === v ? '' : v)}><Icon name={icon} size={16} /></button>
      ))}
    </div>
  );
}

export function TransformButtons({ value, onChange }) {
  return (
    <div className="seg icons">
      <button title="Uppercase" className={value.transform === 'uppercase' ? 'on' : ''} onClick={() => onChange({ transform: value.transform === 'uppercase' ? 'none' : 'uppercase' })}><b className="tt">AA</b></button>
      <button title="Capitalize" className={value.transform === 'capitalize' ? 'on' : ''} onClick={() => onChange({ transform: value.transform === 'capitalize' ? 'none' : 'capitalize' })}><b className="tt">Aa</b></button>
      <button title="Underline" className={value.underline ? 'on' : ''} onClick={() => onChange({ underline: !value.underline })}><b className="tt u">A</b></button>
    </div>
  );
}

/** Font, weight, size, line height, letter spacing, alignment, transform and color. */
function Typography({ value, onChange, fonts }) {
  return (
    <div className="typo">
      <select value={value.font} onChange={(e) => onChange({ font: e.target.value })} style={{ fontFamily: value.font }}>
        {fonts.map((f) => <option key={f} value={f}>{fontLabel(f)}</option>)}
      </select>
      <div className="typo-row">
        <select value={value.weight} onChange={(e) => onChange({ weight: Number(e.target.value) })}>
          {WEIGHTS.map(([w, l]) => <option key={w} value={w}>{l}</option>)}
        </select>
        <input className="size" type="number" min={6} max={120} value={value.size} onChange={(e) => onChange({ size: num(e.target.value) || 16 })} title="Font size (px)" />
      </div>
      <div className="typo-row">
        <IconNumber icon="lineHeight" title="Line height (px)" value={value.lineHeight} placeholder={String(Math.round(value.size * 1.4))} onChange={(v) => onChange({ lineHeight: v })} />
        <IconNumber icon="letterSpacing" title="Letter spacing (px)" value={value.letterSpacing} onChange={(v) => onChange({ letterSpacing: v })} />
      </div>
      <AlignButtons value={value.align} onChange={(v) => onChange({ align: v || 'left' })} />
      <TransformButtons value={value} onChange={onChange} />
      <ColorInput value={value.color} onChange={(v) => onChange({ color: v })} placeholder="inherit" />
    </div>
  );
}

function LevelTabs({ value, onChange }) {
  return (
    <div className="level-tabs">
      {HEADINGS.map((h) => <button key={h} className={value === h ? 'on' : ''} onClick={() => onChange(h)}>{h}</button>)}
    </div>
  );
}

/** Four values (top, right, bottom, left or four corners) with a link toggle that edits all at once. */
function Four({ values, onChange, icons, unit = 'px' }) {
  const [linked, setLinked] = useState(values.every((v) => v === values[0]));
  const set = (i, v) => onChange(linked ? [v, v, v, v] : values.map((x, j) => (j === i ? v : x)));
  return (
    <div className="four">
      {values.map((v, i) => (
        <label key={i} className="four-cell">
          <Icon name={icons[i]} size={14} />
          <input type="number" min={0} value={v} onChange={(e) => set(i, num(e.target.value) || 0)} />
          <span>{unit}</span>
        </label>
      ))}
      <button className={`four-link${linked ? ' on' : ''}`} title={linked ? 'Linked: edit all four' : 'Edit each side separately'} onClick={() => setLinked(!linked)}><Icon name="link" size={13} /></button>
    </div>
  );
}

/** Margin (outer ring) and padding (inner box) around the email content, like a box-model diagram. */
export function BoxModel({ margin, padding, onMargin, onPadding }) {
  const [linked, setLinked] = useState(false);
  const cell = (arr, i, on, isPad) => (
    <input className="bm-in" type="number" min={0} value={arr[i]}
      onChange={(e) => {
        const v = num(e.target.value) || 0;
        on(isPad && linked ? [v, v, v, v] : arr.map((x, j) => (j === i ? v : x)));
      }} />
  );
  return (
    <div className="boxmodel" title="Outer: space around the email · Inner: space inside the email">
      <div className="bm-t">{cell(margin, 0, onMargin)}</div>
      <div className="bm-mid">
        <div className="bm-l">{cell(margin, 3, onMargin)}</div>
        <div className="bm-inner">
          <div>{cell(padding, 0, onPadding, true)}</div>
          <div className="bm-inner-mid">
            {cell(padding, 3, onPadding, true)}
            <button className={`four-link${linked ? ' on' : ''}`} onClick={() => setLinked(!linked)} title="Link inner padding"><Icon name="link" size={13} /></button>
            {cell(padding, 1, onPadding, true)}
          </div>
          <div>{cell(padding, 2, onPadding, true)}</div>
        </div>
        <div className="bm-r">{cell(margin, 1, onMargin)}</div>
      </div>
      <div className="bm-b">{cell(margin, 2, onMargin)}</div>
    </div>
  );
}

/** Colors used in the design; picking a new color replaces it everywhere. */
function ThemeSwatches({ tpl, replaceColor }) {
  const colors = useMemo(() => templateColors(tpl), [tpl]);
  const input = useRef();
  const [target, setTarget] = useState(null);
  return (
    <div className="themes">
      {colors.map((c) => (
        <button key={c} className="swatch-btn" title={`${c} – click to replace everywhere`} style={{ background: c }}
          onClick={() => { setTarget(c); input.current.value = /^#[0-9a-f]{6}$/i.test(c) ? c : '#000000'; input.current.click(); }} />
      ))}
      <input ref={input} type="color" hidden onChange={(e) => { if (target) { replaceColor(target, e.target.value.toUpperCase()); setTarget(e.target.value.toUpperCase()); } }} />
    </div>
  );
}

export function GoogleFontAdd({ onAdded, compact = false }) {
  const { custom, addFont } = useFonts();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const name = parseGoogleFont(value);

  const add = async () => {
    if (!name || busy || !addFont) return;
    setBusy(true);
    setMsg(null);
    try {
      const real = await checkGoogleFont(name);
      const exists = custom.some((c) => c.name.toLowerCase() === real.toLowerCase());
      const font = { name: real, url: googleFontUrl(real) };
      if (!exists) addFont(font);
      setMsg({ ok: true, text: exists ? `${real} is already added` : `${real} added — pick it from the font list` });
      setValue('');
      onAdded?.(`'${real}', Arial, sans-serif`, font);
    } catch (e) {
      setMsg({ ok: false, text: e.message || 'Could not load this font' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`gf-add${compact ? ' compact' : ''}`}>
      {!compact && <p className="gf-title">Import Google Font</p>}
      <div className="gf-row">
        <input
          value={value}
          placeholder="Google font name, e.g. Poppins"
          onChange={(e) => { setValue(e.target.value); setMsg(null); }}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <button className="gf-btn" disabled={!name || busy} onClick={add}>
          {busy ? <span className="gf-spin" /> : 'Add'}
        </button>
      </div>
      {msg ? <p className={`gf-msg ${msg.ok ? 'ok' : 'err'}`}>{msg.text}</p>
        : <p className="gf-hint">Type a name or paste a fonts.google.com link</p>}
    </div>
  );
}

function CustomFonts({ fonts, onChange }) {
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const add = (fontUrl, fontName) => {
    const n = (fontName || fontUrl.split('/').pop().split(/[.?]/)[0] || 'Custom font').replace(/['"]/g, '');
    onChange([...fonts, { name: n, url: fontUrl }]);
    setUrl('');
    setName('');
  };
  const upload = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!/\.woff2?$/i.test(f.name)) return alert('Please choose a .woff or .woff2 file.');
    e.target.value = '';
    uploadFont(f).then((url) => add(url, f.name.replace(/\.woff2?$/i, ''))).catch((err) => alert(`Upload failed: ${err.message}`));
  };
  return (
    <div className="custom-fonts">
      <GoogleFontAdd />
      {fonts.map((f, i) => (
        <div key={i} className="mod-row"><span style={{ fontFamily: `'${f.name}'` }}>{f.name}</span>
          <button onClick={() => onChange(fonts.filter((_, j) => j !== i))}><Icon name="trash" size={14} /></button></div>
      ))}
      <label className="font-drop">
        <Icon name="fontAdd" size={26} />
        <b>Add Custom Font</b>
        <span>Please add a URL or upload a font file in .woff or .woff2 format.</span>
        <input type="file" accept=".woff,.woff2" hidden onChange={upload} />
      </label>
      <div className="font-url">
        <input value={name} placeholder="Font name (e.g. Poppins)" onChange={(e) => setName(e.target.value)} />
        <input value={url} placeholder="https://…/font.woff2 or Google Fonts CSS URL" onChange={(e) => setUrl(e.target.value)} />
        <button className="btn small ghost" disabled={!/^https?:\/\//.test(url)} onClick={() => add(url, name)}>Add font from URL</button>
      </div>
    </div>
  );
}

/* ---------------- the panel ---------------- */

export default function GeneralSettings({ tpl, update, replaceColor }) {
  const s = tpl.settings;
  const [level, setLevel] = useState('h1');
  const [mLevel, setMLevel] = useState('h1');
  const fonts = fontOptions(s);
  // set('a.b.c', v) or patch an object at a path
  const set = (path, v) => update((t) => {
    const keys = path.split('.');
    let o = t.settings;
    for (const k of keys.slice(0, -1)) o = o[k];
    const last = keys.at(-1);
    o[last] = v !== null && typeof v === 'object' && !Array.isArray(v) ? { ...o[last], ...v } : v;
  }, `s:${path}`);

  return (
    <AccordionGroup>
    <div className="panel-sections">
      <Section title="General Settings">
        <Field label="Template Width">
          <div className="width-box">
            <div className="w-input"><span>W</span><input type="number" min={500} max={800} value={s.width} onChange={(e) => set('width', Math.min(800, Math.max(320, Number(e.target.value) || 600)))} /></div>
            <input type="range" min={500} max={800} value={s.width} onChange={(e) => set('width', Number(e.target.value))} />
            <div className="range-labels"><span>500</span><span>800</span></div>
          </div>
        </Field>
        <Field label="Template Background"><ColorInput value={s.bg} onChange={(v) => set('bg', v || '#F2F2F2')} /></Field>
        <Field label="Content Background"><ColorInput value={s.contentBg} onChange={(v) => set('contentBg', v || '#FFFFFF')} /></Field>
        <Field label="Theme"><ThemeSwatches tpl={tpl} replaceColor={replaceColor} /></Field>
        <Field label="Preview Text"><textarea rows={3} value={s.previewText} placeholder="Preheader Preview text here" onChange={(e) => set('previewText', e.target.value)} /></Field>
        <Field label="Underline Links" inline><Toggle value={s.underlineLinks} onChange={(v) => set('underlineLinks', v)} /></Field>
        <Field label="Responsive Design" inline><Toggle value={s.responsive} onChange={(v) => set('responsive', v)} /></Field>
        <Field label="Border" inline><Toggle value={s.border} onChange={(v) => set('border', v)} /></Field>
        {s.border && <Field label="Border color"><ColorInput value={s.borderColor} onChange={(v) => set('borderColor', v)} allowEmpty={false} /></Field>}
        <Field label="Email Service Platform">
          <select value={s.esp} onChange={(e) => set('esp', e.target.value)}>
            <option value="">Select ESP</option>
            {Object.entries(ESPS).filter(([k]) => k !== 'generic').map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <label className="sub-label">ESP Accounts</label>
          <select disabled value=""><option value="">{s.esp ? 'No connected accounts' : 'Select Account'}</option></select>
          {s.esp && <p className="hint flush">Merge tags in the toolbar now use {ESPS[s.esp].label} syntax.</p>}
        </Field>
        <Field label="Spacing & Alignment">
          <BoxModel margin={s.spacing.margin} padding={s.spacing.padding} onMargin={(v) => set('spacing.margin', v)} onPadding={(v) => set('spacing.padding', v)} />
          <AlignButtons value={s.spacing.align} onChange={(v) => set('spacing.align', v || 'center')}
            options={[['left', 'boxLeft'], ['center', 'boxCenter'], ['right', 'boxRight']]} />
        </Field>
      </Section>

      <Section title="Text Formatting">
        <Field label="Headings">
          <LevelTabs value={level} onChange={setLevel} />
          <Typography value={s.headings[level]} fonts={fonts} onChange={(p) => set(`headings.${level}`, p)} />
        </Field>
        <Field label="Body">
          <Typography value={s.body} fonts={fonts} onChange={(p) => set('body', p)} />
        </Field>
        <Field label="Link color"><ColorInput value={s.linkColor} onChange={(v) => set('linkColor', v)} allowEmpty={false} /></Field>
        <Field><CustomFonts fonts={s.customFonts} onChange={(v) => set('customFonts', v)} /></Field>
      </Section>

      <Section title="Button">
        <Field label="Text"><Typography value={s.button} fonts={fonts} onChange={(p) => set('button', p)} /></Field>
        <Field label="Background Colors"><ColorInput value={s.button.bg} onChange={(v) => set('button.bg', v)} placeholder="transparent" /></Field>
        <Field label="Border">
          <ColorInput value={s.button.borderColor} onChange={(v) => set('button.borderColor', v)} placeholder="none" />
          <Four values={s.button.borderWidth} onChange={(v) => set('button.borderWidth', v)} icons={['borderTop', 'borderRight', 'borderBottom', 'borderLeft']} />
          <label className="sub-label">Border Style</label>
          <div className="border-styles">
            {['solid', 'dashed', 'dotted'].map((st) => (
              <button key={st} className={s.button.borderStyle === st ? 'on' : ''} onClick={() => set('button.borderStyle', st)}><span style={{ borderTopStyle: st }} /></button>
            ))}
          </div>
        </Field>
        <Field label="Corner Radius">
          <Four values={s.button.radius} onChange={(v) => set('button.radius', v)} icons={['cornerTL', 'cornerTR', 'cornerBL', 'cornerBR']} /> {/* stored as [tl, tr, bl, br] */}
        </Field>
        <Field label="Inner padding"><input value={s.button.padding} placeholder="12px 28px" onChange={(e) => set('button.padding', e.target.value)} /></Field>
      </Section>

      <Section title="Mobile Formatting">
        <Field label="Stack On Mobile" inline><Toggle value={s.mobile.stack} onChange={(v) => set('mobile.stack', v)} /></Field>
        <Field label="Button Full Width" inline><Toggle value={s.mobile.buttonFull} onChange={(v) => set('mobile.buttonFull', v)} /></Field>
        <Field label="Headings">
          <LevelTabs value={mLevel} onChange={setMLevel} />
          <MobileTypo value={s.mobile.headings[mLevel]} desktop={s.headings[mLevel]} onChange={(p) => set(`mobile.headings.${mLevel}`, p)} />
        </Field>
        <Field label="Body">
          <MobileTypo value={s.mobile.body} desktop={s.body} onChange={(p) => set('mobile.body', p)} />
        </Field>
        {!s.responsive && <p className="hint">Turn on Responsive Design in General Settings for these to apply.</p>}
      </Section>

      <Section title="Module Settings">
        <p className="hint">Select a row on the canvas and use its bookmark button to save it as a reusable module. Saved modules appear in the Modules tab.</p>
      </Section>
    </div>
    </AccordionGroup>
  );
}

function MobileTypo({ value, desktop, onChange }) {
  return (
    <div className="typo">
      <IconNumber icon="fontSize" title="Mobile font size (px)" value={value.size} placeholder={String(desktop.size)} onChange={(v) => onChange({ size: v })} />
      <div className="typo-row">
        <IconNumber icon="lineHeight" title="Mobile line height (px)" value={value.lineHeight} placeholder={String(desktop.lineHeight || '-')} onChange={(v) => onChange({ lineHeight: v })} />
        <IconNumber icon="letterSpacing" title="Mobile letter spacing (px)" value={value.letterSpacing} placeholder={String(desktop.letterSpacing || 0)} onChange={(v) => onChange({ letterSpacing: v })} />
      </div>
      <AlignButtons value={value.align} onChange={(v) => onChange({ align: v })} />
    </div>
  );
}
