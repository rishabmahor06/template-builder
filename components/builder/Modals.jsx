import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './icons.jsx';
import { templateHtml } from './render.js';
import { STARTERS, MODULES } from './starters.js';
import * as store from './store.js';
import { createBlock, createRow } from './model.js';
import { importHtml } from './htmlImport.js';
import { CodeArea, readClipboard, useFlash, writeClipboard } from './CodeBox.jsx';
import { MdDarkMode, MdLightMode } from 'react-icons/md';
import { applyDarkMode } from './darkMode.js';

export function Modal({ title, onClose, children, wide, footer }) {
  return (
    <div className="modal-back" onMouseDown={onClose}>
      <div className={`modal${wide ? ' wide' : ''}`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose}><Icon name="x" /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

const download = (name, text, type) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
/** A design holding one full-width HTML block with the given email. */
export function htmlDesign(code, settings) {
  // Fit the canvas to the email's widest fixed-width table (most emails are 600–700px).
  const widths = [...code.matchAll(/<table[^>]*\bwidth\s*=\s*["']?(\d{3})["'\s>]/gi), ...code.matchAll(/max-width\s*:\s*(\d{3})px/gi)]
    .map((m) => Number(m[1])).filter((w) => w >= 300 && w <= 800);
  const width = widths.length ? Math.max(500, Math.max(...widths)) : settings.width;
  return {
    settings: { ...settings, width, bg: '#FFFFFF', contentBg: '#FFFFFF', border: false, spacing: { ...settings.spacing, margin: [0, 0, 0, 0], padding: [0, 0, 0, 0] } },
    rows: [createRow([1], [[createBlock('html', { code })]], { padding: '0px', gap: 0 })],
  };
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'template';

function useCopy() {
  const [copied, setCopied] = useState(false);
  return [copied, async (text) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }];
}

export function ExportModal({ tpl, onClose, onImport }) {
  const html = useMemo(() => templateHtml(tpl), [tpl]);
  const [copied, copy] = useCopy();
  const importJson = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    f.text().then((txt) => {
      try {
        const d = JSON.parse(txt);
        if (!Array.isArray(d.rows) || !d.settings) throw new Error('not a template');
        onImport(d);
        onClose();
      } catch {
        alert('This file is not a template exported from this editor.');
      }
    });
  };
  return (
    <Modal title="Export" onClose={onClose}>
      <div className="export-grid">
        <button className="export-card" onClick={() => download(`${slug(tpl.name)}.html`, html, 'text/html')}>
          <Icon name="download" size={22} /><b>Download HTML</b><span>Email-ready, table-based HTML with inline styles</span>
        </button>
        <button className="export-card" onClick={() => copy(html)}>
          <Icon name="copy" size={22} /><b>{copied ? 'Copied!' : 'Copy HTML'}</b><span>Paste into Mailchimp, Brevo, SendGrid, Gmail…</span>
        </button>
        <button className="export-card" onClick={() => download(`${slug(tpl.name)}.json`, JSON.stringify(tpl, null, 2), 'application/json')}>
          <Icon name="file" size={22} /><b>Download JSON</b><span>Editable design file to import later</span>
        </button>
        <label className="export-card">
          <Icon name="plus" size={22} /><b>Import JSON</b><span>Replace this design with a saved JSON file</span>
          <input type="file" accept="application/json,.json" hidden onChange={importJson} />
        </label>
        <label className="export-card">
          <Icon name="code" size={22} /><b>Import HTML</b><span>Open any existing .html email and edit it on the canvas</span>
          <input type="file" accept=".html,.htm,text/html" hidden onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) f.text().then((code) => { onImport(htmlDesign(code, tpl.settings)); onClose(); });
          }} />
        </label>
      </div>
    </Modal>
  );
}

function CodePreview({ code }) {
  const [html, setHtml] = useState(code);
  const [device, setDevice] = useState('desktop');
  useEffect(() => {
    const t = setTimeout(() => setHtml(code), 300);
    return () => clearTimeout(t);
  }, [code]);
  return (
    <div className="cm-preview">
      <div className="cm-preview-head">
        <span>Preview</span>
        <div className="device-toggle">
          <button className={device === 'desktop' ? 'on' : ''} onClick={() => setDevice('desktop')} title="Desktop"><Icon name="monitor" size={16} /></button>
          <button className={device === 'mobile' ? 'on' : ''} onClick={() => setDevice('mobile')} title="Mobile"><Icon name="phone" size={16} /></button>
        </div>
      </div>
      <div className="cm-preview-stage">
        {html.trim()
          ? <iframe title="Code preview" sandbox="" srcDoc={html} style={{ width: device === 'mobile' ? 375 : '100%' }} />
          : <p className="cm-empty">Paste HTML on the left to see the preview here</p>}
      </div>
    </div>
  );
}

export function CodeModal({ tpl, onClose, onApply }) {
  const html = useMemo(() => templateHtml(tpl), [tpl]);
  const [tab, setTab] = useState('copy');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, flash] = useFlash();
  const ta = useRef(null);

  const copy = async () => {
    await writeClipboard(html);
    flash('Copied to clipboard');
  };
  const paste = async () => {
    try {
      const text = await readClipboard();
      if (!text.trim()) return flash('Clipboard is empty', 'err');
      setCode(text);
      flash('Pasted — check the preview, then Apply');
    } catch {
      ta.current?.focus();
      flash('Browser blocked clipboard access — press Ctrl+V in the editor', 'err');
    }
  };
  const apply = async () => {
    if (!code.trim() || busy) return;
    setBusy(true);
    try {
      const { settings, rows } = await importHtml(code, tpl.settings, { onProgress: (text, pct) => setBusy(`${text} ${pct}%`) });
      onApply({ settings, rows });
      onClose();
    } catch {
      flash('Could not read this HTML', 'err');
      setBusy(false);
    }
  };

  const footer = tab === 'copy' ? (
    <div className="code-foot">
      <span className={`code-msg ${msg?.tone || ''}`}>{msg?.text || `${html.split('\n').length} lines · ${(new Blob([html]).size / 1024).toFixed(1)} KB`}</span>
      <div className="code-foot-btns">
        <button className="btn primary" onClick={copy}><Icon name="copy" size={16} /> Copy code</button>
      </div>
    </div>
  ) : (
    <div className="code-foot">
      <span className={`code-msg ${msg?.tone || ''}`}>{msg?.text || 'Applying replaces the current design with this HTML'}</span>
      <div className="code-foot-btns">
        {code && <button className="btn outline" disabled={busy} onClick={() => setCode('')}>Clear</button>}
        <button className="btn outline" disabled={busy} onClick={paste}><Icon name="clipboard" size={16} /> Paste from clipboard</button>
        <button className="btn primary" disabled={busy || !code.trim()} onClick={apply}>
          {busy ? <><span className="btn-spin" /> {typeof busy === 'string' ? busy : 'Converting…'}</> : 'Apply to template'}
        </button>
      </div>
    </div>
  );

  return (
    <Modal title="HTML Code" wide onClose={busy ? () => {} : onClose} footer={footer}>
      <div className="cm-tabs">
        <button className={tab === 'copy' ? 'on' : ''} onClick={() => setTab('copy')}><Icon name="copy" size={15} /> Copy code</button>
        <button className={tab === 'paste' ? 'on' : ''} onClick={() => setTab('paste')}><Icon name="clipboard" size={15} /> Paste code</button>
      </div>
      {tab === 'copy' ? (
        <CodeArea value={html} readOnly height="58vh" />
      ) : (
        <div className="cm-split">
          <CodeArea value={code} onChange={setCode} height="58vh" taRef={ta} autoFocus />
          <CodePreview code={code} />
        </div>
      )}
    </Modal>
  );
}

export function PreviewModal({ tpl, onClose }) {
  const [device, setDevice] = useState('desktop');
  const [theme, setTheme] = useState('light');
  const html = useMemo(() => templateHtml(tpl), [tpl]);
  const onLoad = (e) => {
    if (theme !== 'dark') return;
    try { applyDarkMode(e.currentTarget.contentDocument); } catch { }
  };
  return (
    <Modal title="Preview" wide onClose={onClose}>
      <div className="preview-switch">
        <div className="device-toggle">
          <button title="Desktop" className={device === 'desktop' ? 'on' : ''} onClick={() => setDevice('desktop')}><Icon name="monitor" size={18} /></button>
          <button title="Mobile" className={device === 'mobile' ? 'on' : ''} onClick={() => setDevice('mobile')}><Icon name="phone" size={18} /></button>
        </div>
        <div className={`theme-toggle${theme === 'dark' ? ' is-dark' : ''}`} role="radiogroup" aria-label="Color mode">
          <span className="theme-thumb" />
          <button role="radio" aria-checked={theme === 'light'} className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')}><MdLightMode size={16} /> Light</button>
          <button role="radio" aria-checked={theme === 'dark'} className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')}><MdDarkMode size={16} /> Dark</button>
        </div>
      </div>
      {theme === 'dark' && <p className="preview-note">Simulated dark mode, like the Gmail and Outlook apps. Light backgrounds turn dark and dark text turns light; images stay as they are. Real results vary by email client.</p>}
      <div className={`preview-stage${theme === 'dark' ? ' dark' : ''}`}>
        <iframe key={theme} title="preview" srcDoc={html} onLoad={onLoad} style={{ width: device === 'mobile' ? 375 : '100%' }} />
      </div>
    </Modal>
  );
}

export function HistoryModal({ tpl, onClose, onRestore }) {
  const [list, setList] = useState(() => store.versions(tpl.id));
  return (
    <Modal title="Version History" onClose={onClose}
      footer={<button className="btn primary" onClick={() => { store.addVersion(tpl); setList(store.versions(tpl.id)); }}>Save current version</button>}>
      {list.length === 0 && <p className="hint">No versions yet. Versions are saved automatically every 5 minutes while you edit.</p>}
      <div className="versions">
        {list.map((v) => (
          <div key={v.at} className="version">
            <div>
              <b>{new Date(v.at).toLocaleString()}</b>
              <span>{v.label} · {v.data.rows.length} rows</span>
            </div>
            <button className="btn small" onClick={() => { onRestore(v.data); onClose(); }}>Restore</button>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export function StartersModal({ onClose, onApply, onInsertRow }) {
  return (
    <Modal title="Templates & Sections" wide onClose={onClose}>
      <h4 className="sub">Start from a template (replaces current design)</h4>
      <div className="starter-grid">
        {STARTERS.map((s) => {
          const t = s.make();
          return (
            <button key={s.name} className="starter" onClick={() => { if (confirm(`Replace the current design with "${s.name}"? You can undo this.`)) { onApply(t); onClose(); } }}>
              <div className="thumb"><iframe title={s.name} srcDoc={templateHtml(t)} tabIndex={-1} /></div>
              <span>{s.name}</span>
            </button>
          );
        })}
      </div>
      <h4 className="sub">Add a section to the end</h4>
      <div className="chips">
        {MODULES.map((m) => <button key={m.name} className="chip" onClick={() => { onInsertRow(m.make()); onClose(); }}>{m.name}</button>)}
      </div>
    </Modal>
  );
}
