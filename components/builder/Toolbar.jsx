import { useCallback, useRef, useState } from 'react';
import ColorPopover from './ColorPopover.jsx';
import LinkPopover, { linkCss, readLinkStyle } from './LinkPopover.jsx';
import Icon from './icons.jsx';
import { ESPS, fontLabel } from './model.js';
import { ensureFont, useFonts } from './fonts.js';

const RECENT_KEY = 'rishab.recentColors';
const recentColors = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch { return []; } };

const SIZES = [10, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 42, 48];

/**
 * Rich-text toolbar. Works on the contentEditable that was last focused
 * (activeEl), restoring the user's saved selection before each command.
 */
export default function Toolbar({ enabled, activeEl, savedRange, esp, current }) {
  const view = current?.isConnected ? current.ownerDocument?.defaultView : null;
  const cs = view ? view.getComputedStyle(current) : null;
  const curSize = cs ? `${Math.round(parseFloat(cs.fontSize))}px` : '16px';
  const curFont = cs ? fontLabel(cs.fontFamily.split(',')[0].replace(/["']/g, '').trim()) : 'Font family';
  const w = cs ? Math.round(Number(cs.fontWeight) / 100) * 100 : 400;
  const curWeight = { 400: 'normal', 500: 'medium', 600: 'semibold', 700: 'bold', 800: 'extra bold', 900: 'black', 300: 'light' }[w] || 'normal';
  const { options: fontList, custom: customFonts } = useFonts();
  const colorRange = useRef(null);
  const colorSpan = useRef(null);
  const colorBtn = useRef(null);
  const bgBtn = useRef(null);
  const lastColor = useRef(null);
  const [colorOpen, setColorOpen] = useState(false);
  const [linkState, setLinkState] = useState(null);
  const linkBtn = useRef(null);
  const [startColor, setStartColor] = useState('#000000');
  const [startBg, setStartBg] = useState('#FFFF00');

  // The editable may live in this document (text/heading blocks) or inside an HTML block's iframe.
  const restore = () => {
    const el = activeEl.current;
    if (!el || !el.isConnected) return null;
    const doc = el.ownerDocument;
    if (!doc?.defaultView) return null;
    doc.defaultView.focus();
    el.focus();
    const r = savedRange.current;
    if (r && el.contains(r.commonAncestorContainer)) {
      const sel = doc.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
    }
    return doc;
  };
  const cmd = (name, value) => restore()?.execCommand(name, false, value);
  const wrap = (css) => {
    const doc = restore();
    if (!doc) return;
    const sel = doc.getSelection();
    if (!sel.rangeCount || sel.isCollapsed) return;
    const div = doc.createElement('div');
    div.appendChild(sel.getRangeAt(0).cloneContents());
    doc.execCommand('insertHTML', false, `<span style="${css}">${div.innerHTML}</span>`);
  };
  const grabRange = () => {
    const el = activeEl.current;
    if (!el?.isConnected) return null;
    const sel = el.ownerDocument.getSelection();
    const live = sel?.rangeCount ? sel.getRangeAt(0) : null;
    const pick = [live, savedRange.current].find((r) => r && !r.collapsed && el.contains(r.commonAncestorContainer) && r.toString().trim());
    return pick ? pick.cloneRange() : null;
  };
  const toHex = (v) => {
    const c = v.match(/[\d.]+/g);
    if (!c || (c.length > 3 && Number(c[3]) === 0)) return null;
    return `#${c.slice(0, 3).map((x) => Number(x).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
  };
  const openColor = (mode = 'color') => {
    if (colorOpen) { const was = colorOpen; setColorOpen(false); if (was === mode) return undefined; }
    const r = grabRange();
    const span = colorSpan.current;
    const same = r && span?.isConnected && r.startContainer === span && r.endContainer === span && r.startOffset === 0 && r.endOffset === span.childNodes.length;
    if (!same) colorSpan.current = null;
    colorRange.current = r;
    const target = r ? (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement) : current?.isConnected ? current : null;
    if (!target) return;
    const tcs = target.ownerDocument.defaultView.getComputedStyle(target);
    if (mode === 'bg') setStartBg(toHex(tcs.backgroundColor) || '#FFFF00');
    else setStartColor(toHex(tcs.color) || '#000000');
    setColorOpen(mode);
  };
  const closeColor = useCallback(() => {
    setColorOpen(false);
    if (lastColor.current) {
      const list = [lastColor.current, ...recentColors().filter((c) => c !== lastColor.current)].slice(0, 6);
      localStorage.setItem(RECENT_KEY, JSON.stringify(list));
      lastColor.current = null;
    }
  }, []);
  const paint = (color, mode = colorOpen || 'color') => {
    const prop = mode === 'bg' ? 'backgroundColor' : 'color';
    if (color) lastColor.current = color;
    if (mode === 'bg') setStartBg(color || '#FFFF00'); else setStartColor(color);
    const r = colorRange.current;
    const host = activeEl.current;
    if (!r) {
      if (!current?.isConnected) return;
      current.style[prop] = color;
      if (prop === 'color') current.querySelectorAll('font[color]').forEach((n) => n.removeAttribute('color'));
      (host?.isConnected ? host : current).dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    if (!host?.isConnected) return;
    const doc = r.startContainer.ownerDocument;
    let span = colorSpan.current?.isConnected ? colorSpan.current : null;
    if (!span) {
      span = doc.createElement('span');
      span.appendChild(r.extractContents());
      r.insertNode(span);
      colorSpan.current = span;
    }
    span.style[prop] = color;
    if (!span.getAttribute('style')) span.removeAttribute('style');
    span.querySelectorAll('[style]').forEach((n) => { n.style[prop] = ''; if (!n.getAttribute('style')) n.removeAttribute('style'); });
    if (prop === 'color') span.querySelectorAll('font[color]').forEach((n) => n.removeAttribute('color'));
    const nr = doc.createRange();
    nr.selectNodeContents(span);
    colorRange.current = nr;
    savedRange.current = nr.cloneRange();
    const sel = doc.getSelection();
    sel.removeAllRanges();
    sel.addRange(nr);
    host.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const link = () => {
    if (linkState) return setLinkState(null);
    const host = activeEl.current;
    const r = grabRange();
    const startNode = r ? (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement) : current?.isConnected ? current : null;
    if (!startNode) return;
    const a = startNode.closest('a') || (r && r.cloneContents().querySelector?.('a') && [...(host?.querySelectorAll('a') || [])].find((x) => r.intersectsNode(x))) || null;
    setLinkState({
      range: r,
      target: r ? null : startNode,
      a,
      initial: a ? { href: a.getAttribute('href') || '', newTab: a.getAttribute('target') === '_blank', style: readLinkStyle(a) } : null,
      text: a ? a.textContent : r ? r.toString() : startNode.textContent,
    });
  };
  const closeLink = useCallback(() => setLinkState(null), []);
  const notify = (node) => {
    const host = activeEl.current;
    (host?.isConnected ? host : node).dispatchEvent(new Event('input', { bubbles: true }));
  };
  const applyLink = (href, newTab, look) => {
    const st = linkState;
    if (!st) return;
    const styleA = (a) => {
      if (!look) return;
      a.removeAttribute('style');
      a.removeAttribute('data-me-btn');
      const css = linkCss(look);
      if (css) a.setAttribute('style', css);
      if (look.kind === 'button') a.setAttribute('data-me-btn', '1');
      if (look.kind !== 'default') {
        a.querySelectorAll('[style]').forEach((n) => {
          n.style.color = '';
          n.style.backgroundColor = '';
          if (look.kind === 'button') { n.style.textDecoration = ''; }
          if (!n.getAttribute('style')) n.removeAttribute('style');
        });
        a.querySelectorAll('font[color]').forEach((n) => n.removeAttribute('color'));
      }
    };
    const setA = (a) => {
      a.setAttribute('href', href);
      if (newTab) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); } else { a.removeAttribute('target'); a.removeAttribute('rel'); }
      styleA(a);
    };
    let node = null;
    if (st.a?.isConnected) {
      setA(st.a);
      node = st.a;
    } else if (st.range) {
      const doc = st.range.startContainer.ownerDocument;
      const a = doc.createElement('a');
      setA(a);
      const frag = st.range.extractContents();
      frag.querySelectorAll?.('a').forEach((x) => x.replaceWith(...x.childNodes));
      a.appendChild(frag);
      st.range.insertNode(a);
      node = a;
    } else if (st.target?.isConnected) {
      const doc = st.target.ownerDocument;
      const a = doc.createElement('a');
      setA(a);
      st.target.replaceWith(a);
      a.appendChild(st.target);
      node = a;
    }
    if (node) notify(node);
    setLinkState(null);
  };
  const removeLink = () => {
    const a = linkState?.a;
    if (a?.isConnected) {
      const parent = a.parentNode;
      a.replaceWith(...a.childNodes);
      notify(parent);
    }
    setLinkState(null);
  };
  const insertTag = (label) => {
    const tags = ESPS[esp]?.tags ?? ESPS.generic.tags;
    const tag = tags[label];
    if (!tag) return;
    if (!/^unsubscribe/i.test(label)) {
      cmd('insertText', tag);
      return;
    }
    const doc = restore();
    if (!doc) return;
    const sel = doc.getSelection();
    const text = sel && sel.rangeCount && !sel.isCollapsed ? sel.toString() : 'Unsubscribe';
    const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    doc.execCommand('insertHTML', false, `<a href="${tag.replace(/"/g, '&quot;')}" target="_blank" style="color:inherit;text-decoration:underline">${safe}</a>`);
  };
  const keep = (e) => e.preventDefault(); // keep editor selection when clicking buttons

  const Btn = ({ title, onClick, children, className = '' }) => (
    <button title={title} disabled={!enabled} onMouseDown={keep} onClick={onClick} className={`tb-btn ${className}`}>{children}</button>
  );

  return (
    <div className="toolbar">
      <div className="tb-group">
        <span ref={colorBtn} style={{ display: 'inline-flex' }}>
          <Btn title="Text color" className={colorOpen === 'color' ? 'on' : ''} onClick={() => openColor('color')}>
            <span className="tb-color"><Icon name="color" size={15} /><i style={{ background: startColor }} /></span>
          </Btn>
        </span>
        <span ref={bgBtn} style={{ display: 'inline-flex' }}>
          <Btn title="Text background color" className={colorOpen === 'bg' ? 'on' : ''} onClick={() => openColor('bg')}>
            <span className="tb-color"><Icon name="highlight" size={15} /><i style={{ background: startBg }} /></span>
          </Btn>
        </span>
        {colorOpen && (
          <ColorPopover
            key={colorOpen}
            anchor={colorOpen === 'bg' ? bgBtn.current : colorBtn.current}
            value={colorOpen === 'bg' ? startBg : startColor}
            onChange={(c) => paint(c, colorOpen)}
            onClose={closeColor}
            onClear={colorOpen === 'bg' ? () => { paint('', 'bg'); closeColor(); } : undefined}
            clearLabel="No background"
            extraDocs={activeEl.current?.ownerDocument && activeEl.current.ownerDocument !== document ? [activeEl.current.ownerDocument] : []}
            recent={recentColors()}
          />
        )}
        <Btn title="Bold" className="serif b" onClick={() => cmd('bold')}>B</Btn>
        <Btn title="Underline" className="serif u" onClick={() => cmd('underline')}>U</Btn>
        <Btn title="Italic" className="serif i" onClick={() => cmd('italic')}>I</Btn>
        <Btn title="Strikethrough" className="serif s" onClick={() => cmd('strikeThrough')}>S</Btn>
        <div className="tb-pair">
          <Btn title="Bulleted list" onClick={() => cmd('insertUnorderedList')}><Icon name="ul" size={15} /></Btn>
          <i>|</i>
          <Btn title="Numbered list" onClick={() => cmd('insertOrderedList')}><Icon name="ol" size={15} /></Btn>
        </div>
        <div className="tb-pair">
          <Btn title="Superscript" onClick={() => cmd('superscript')}><Icon name="sup" size={15} /></Btn>
          <i>|</i>
          <Btn title="Subscript" onClick={() => cmd('subscript')}><Icon name="sub" size={15} /></Btn>
        </div>
        <span ref={linkBtn} style={{ display: 'inline-flex' }}>
          <Btn title="Link" className={linkState ? 'on' : ''} onClick={link}><Icon name="link" size={15} /></Btn>
        </span>
        {linkState && (
          <LinkPopover
            anchor={linkBtn.current}
            initial={linkState.initial}
            text={linkState.text}
            onApply={applyLink}
            onRemove={removeLink}
            onClose={closeLink}
            extraDocs={activeEl.current?.ownerDocument && activeEl.current.ownerDocument !== document ? [activeEl.current.ownerDocument] : []}
          />
        )}
      </div>
      <select className="tb-select" disabled={!enabled} value="" onChange={(e) => wrap(`font-size:${e.target.value}px`)}>
        <option value="" disabled>{curSize}</option>
        {SIZES.map((s) => <option key={s} value={s}>{s}px</option>)}
      </select>
      <select className="tb-select wide" disabled={!enabled} value="" onChange={(e) => { ensureFont(activeEl.current?.ownerDocument, e.target.value, customFonts); wrap(`font-family:${e.target.value.replace(/"/g, "'")}`); }}>
        <option value="" disabled>{curFont}</option>
        {fontList.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{fontLabel(f)}</option>)}
      </select>
      <select className="tb-select" disabled={!enabled} value="" onChange={(e) => wrap(`font-weight:${e.target.value}`)}>
        <option value="" disabled>{curWeight}</option>
        {[['400', 'normal'], ['500', 'medium'], ['600', 'semibold'], ['700', 'bold']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <select className="tb-select wide" disabled={!enabled} value="" onChange={(e) => insertTag(e.target.value)}>
        <option value="" disabled>Merge tag</option>
        {Object.entries(ESPS[esp]?.tags ?? ESPS.generic.tags).map(([label, tag]) => <option key={label} value={label}>{/^unsubscribe/i.test(label) ? `${label} (link)` : `${label} – ${tag}`}</option>)}
      </select>
    </div>
  );
}
