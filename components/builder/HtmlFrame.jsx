import { useEffect, useLayoutEffect, useRef } from 'react';
import { isHtmlDocument } from './render.js';
import { findSplit, serializeRoot, splitDocument } from './htmlSplit.js';
import { applyDevice, finishDevice, snapshotDevice } from './htmlRules.js';

const EDITOR_CSS = `[data-me-sel]{outline:2px solid #1f6b45!important;outline-offset:-2px}
[data-me-hover]:not([data-me-sel]){outline:1px solid #1f6b4599!important;outline-offset:-1px}
html,body{height:auto!important;min-height:0!important;max-width:100%!important;overflow-x:hidden!important}
body table,body div,body center,body section,body article,body header,body footer,body p,body img,body video,body iframe{max-width:100%!important;min-width:0!important}
body img:not([style*="height"]){height:auto!important}
body td,body th{word-break:break-word}
body[contenteditable]{outline:none;min-height:24px}
[data-me-tools]{position:absolute;z-index:2147483647;display:none;align-items:center;gap:2px;padding:3px 5px;background:#1f6b45;border-radius:6px 6px 0 0;box-shadow:0 2px 6px rgba(0,0,0,.18);user-select:none;font:0/0 a}
[data-me-tools] button{all:unset;display:flex;align-items:center;justify-content:center;width:22px;height:20px;border-radius:4px;color:#fff;cursor:pointer}
[data-me-tools] button:hover{background:rgba(255,255,255,.18)}
[data-me-tools] button[disabled]{opacity:.35;cursor:default;background:none}
body[data-me-device=desktop] .me-hide-desktop,body[data-me-device=mobile] .me-hide-mobile{display:block!important;max-height:none!important;opacity:.35}
[data-me-tools] svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
[data-me-tools] button[data-drag]{cursor:grab}
[data-me-tools] button[data-drag] svg{stroke-width:3.2}
[data-me-drop]{position:absolute;z-index:2147483646;height:3px;margin-top:-1px;background:#2ca437;border-radius:2px;box-shadow:0 0 0 1px #fff;pointer-events:none}
[data-me-drop]::before,[data-me-drop]::after{content:'';position:absolute;top:-3px;width:9px;height:9px;border-radius:50%;background:#2ca437}
[data-me-drop]::before{left:-4px}[data-me-drop]::after{right:-4px}
[data-me-dragging]{opacity:.35!important}
[data-me-resize],[data-me-resize-w]{position:absolute;z-index:2147483647;display:none;align-items:center;justify-content:center;background:#1f6b45;color:#fff;box-shadow:0 1px 4px rgba(0,0,0,.3);box-sizing:border-box}
[data-me-resize]{width:20px;height:20px;border-radius:4px 0 0 0;cursor:nwse-resize}
[data-me-resize-w]{width:22px;height:20px;margin:-10px 0 0 -11px;border-radius:5px;cursor:ew-resize}
[data-me-resize] svg,[data-me-resize-w] svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
[data-me-size]{position:absolute;z-index:2147483646;display:none;padding:2px 6px;border-radius:4px;background:rgba(17,24,39,.78);color:#fff;font:600 11px/16px Arial,sans-serif;white-space:nowrap;pointer-events:none}
html[data-me-resizing],html[data-me-resizing] *{cursor:nwse-resize!important;user-select:none!important}
html[data-me-resizing=w],html[data-me-resizing=w] *{cursor:ew-resize!important}
html[data-me-drag],html[data-me-drag] *{cursor:grabbing!important;user-select:none!important}`;

const TOOL_ICONS = {
  drag: 'M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01',
  parent: 'M12 19V5M5 12l7-7 7 7',
  up: 'M18 15l-6-6-6 6',
  down: 'M6 9l6 6 6-6',
  copy: 'M11 9h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  trash: 'M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
};
const TOOLS = [['drag', 'Drag to move'], ['parent', 'Select parent'], ['up', 'Move up'], ['down', 'Move down'], ['copy', 'Duplicate'], ['trash', 'Delete']];

const pickable = (n) => n && n.nodeType === 1 && n.tagName !== 'BODY' && n.tagName !== 'HTML' && !n.closest('[data-me-tools],[data-editor]');
const prevEl = (el) => { let n = el.previousElementSibling; while (n && !pickable(n)) n = n.previousElementSibling; return n; };
const nextEl = (el) => { let n = el.nextElementSibling; while (n && !pickable(n)) n = n.nextElementSibling; return n; };
const CELL = /^(TD|TH)$/;
const TABLE_PART = /^(TR|TD|TH|TBODY|THEAD|TFOOT|TABLE|COLGROUP|COL|CAPTION)$/;
const INLINE_ONLY = /^(A|SPAN|B|STRONG|I|EM|U|S|SUP|SUB|FONT|SMALL|BIG|LABEL|IMG|BR)$/;

function dropSpot(el, hit, y) {
  let n = hit;
  while (n && pickable(n)) {
    if (n !== el && !el.contains(n)) {
      if (CELL.test(el.tagName) || el.tagName === 'TR') {
        if (n.tagName === el.tagName) break;
      } else if (CELL.test(n.tagName)) {
        const r = n.getBoundingClientRect();
        return { mode: y < r.top + r.height / 2 ? 'prepend' : 'append', node: n };
      } else if (!TABLE_PART.test(n.tagName) && !(INLINE_ONLY.test(n.parentElement?.tagName || '') && !INLINE_ONLY.test(el.tagName))) break;
    }
    n = n.parentElement;
  }
  if (!n || !pickable(n) || n === el || el.contains(n)) return null;
  const r = n.getBoundingClientRect();
  return { mode: y < r.top + r.height / 2 ? 'before' : 'after', node: n };
}

export default function HtmlFrame({ blockId, code, mobile = false, onChange, onActivate, onPick, onSelection, registry }) {
  const ref = useRef();
  const last = useRef(null); // the code currently shown, so our own edits don't trigger a rewrite
  const isDoc = isHtmlDocument(code);
  const cb = useRef();
  cb.current = { onChange, onActivate, onPick, onSelection };
  const mobileRef = useRef(mobile);
  mobileRef.current = mobile;

  const serialize = () => {
    const doc = ref.current?.contentDocument;
    if (!doc?.documentElement) return code;
    return serializeRoot(doc.documentElement.cloneNode(true), isDoc);
  };
  const commit = () => {
    const html = serialize();
    last.current = html;
    cb.current.onChange(html);
  };

  const placeTools = () => {
    const doc = ref.current?.contentDocument;
    const bar = doc?.querySelector('[data-me-tools]');
    if (!bar) return;
    const el = doc.querySelector('[data-me-sel]');
    if (!el) {
      bar.style.display = 'none';
      placeResize(doc, null);
      return;
    }
    const r = el.getBoundingClientRect();
    const win = doc.defaultView;
    placeResize(doc, el, r);
    bar.style.display = 'flex';
    const bw = bar.offsetWidth;
    const top = r.top + win.scrollY - bar.offsetHeight;
    bar.style.top = `${Math.max(0, top)}px`;
    bar.style.left = `${Math.max(0, Math.min(r.right + win.scrollX - bw, doc.documentElement.clientWidth - bw))}px`;
    const p = el.parentElement;
    bar.querySelector('[data-act="parent"]').disabled = !pickable(p);
    bar.querySelector('[data-act="up"]').disabled = !prevEl(el);
    bar.querySelector('[data-act="down"]').disabled = !nextEl(el);
  };

  const placeResize = (doc, el, rect) => {
    const grip = doc.querySelector('[data-me-resize]');
    const side = doc.querySelector('[data-me-resize-w]');
    const label = doc.querySelector('[data-me-size]');
    if (!grip || !label || !side) return;
    if (!el || el.tagName !== 'IMG') {
      grip.style.display = 'none';
      side.style.display = 'none';
      label.style.display = 'none';
      return;
    }
    const win = doc.defaultView;
    const r = rect || el.getBoundingClientRect();
    const sx = win.scrollX;
    const sy = win.scrollY;
    grip.style.display = 'flex';
    grip.style.left = `${r.right + sx - 20}px`;
    grip.style.top = `${r.bottom + sy - 20}px`;
    side.style.display = r.height >= 34 ? 'flex' : 'none';
    side.style.left = `${r.left + sx}px`;
    side.style.top = `${r.top + sy + r.height / 2}px`;
    label.textContent = `${Math.round(r.width)}x${Math.round(r.height)}px`;
    label.style.display = r.width >= 90 && r.height >= 30 ? 'block' : 'none';
    const lw = label.offsetWidth;
    label.style.left = `${r.right + sx - lw - 24}px`;
    label.style.top = `${r.bottom + sy - 20}px`;
  };

  const startResize = (e, mode = 'corner') => {
    const doc = ref.current.contentDocument;
    const img = doc.querySelector('[data-me-sel]');
    if (!img || img.tagName !== 'IMG') return;
    const start = img.getBoundingClientRect();
    const ratio = start.width / Math.max(1, start.height);
    const box = img.parentElement?.getBoundingClientRect();
    const maxW = Math.max(20, Math.round(box?.width || doc.documentElement.clientWidth));
    const x0 = e.clientX;
    const y0 = e.clientY;
    let moved = false;
    doc.documentElement.setAttribute('data-me-resizing', mode === 'left' ? 'w' : '');
    doc.getSelection()?.removeAllRanges();
    const snap = snapshotDevice(doc);
    if (!img.style.maxWidth) img.style.maxWidth = '100%';

    const move = (ev) => {
      ev.preventDefault();
      moved = true;
      const dx = mode === 'left' ? x0 - ev.clientX : ev.clientX - x0;
      const w = Math.round(Math.min(maxW, Math.max(20, start.width + dx)));
      const free = mode === 'corner' && ev.shiftKey;
      const h = Math.round(free ? Math.max(10, start.height + ev.clientY - y0) : w / ratio);
      img.style.width = `${w}px`;
      img.setAttribute('width', String(w));
      img.setAttribute('height', String(h));
      img.style.height = free ? `${h}px` : 'auto';
      if (free) img.style.objectFit = img.style.objectFit || 'cover';
      placeTools();
    };
    const end = () => {
      doc.removeEventListener('mousemove', move, true);
      doc.removeEventListener('mouseup', end, true);
      window.removeEventListener('mouseup', end, true);
      doc.documentElement.removeAttribute('data-me-resizing');
      if (moved) {
        finishDevice(doc, snap);
        commit();
        cb.current.onPick(img);
      }
      placeTools();
    };
    doc.addEventListener('mousemove', move, true);
    doc.addEventListener('mouseup', end, true);
    window.addEventListener('mouseup', end, true);
  };

  const select = (el) => {
    const doc = ref.current.contentDocument;
    doc.querySelectorAll('[data-me-sel]').forEach((n) => n.removeAttribute('data-me-sel'));
    if (el) el.setAttribute('data-me-sel', '');
    cb.current.onActivate(doc.body);
    cb.current.onPick(el || null);
    placeTools();
  };

  const act = (name) => {
    const doc = ref.current.contentDocument;
    const el = doc.querySelector('[data-me-sel]');
    if (!el) return;
    if (name === 'parent') return pickable(el.parentElement) && select(el.parentElement);
    if (name === 'up') { const p = prevEl(el); if (p) p.before(el); }
    if (name === 'down') { const n = nextEl(el); if (n) n.after(el); }
    if (name === 'copy') {
      const c = el.cloneNode(true);
      c.removeAttribute('data-me-sel');
      el.after(c);
    }
    if (name === 'trash') {
      const fallback = pickable(el.parentElement) ? el.parentElement : null;
      el.remove();
      commit();
      return select(fallback);
    }
    commit();
    placeTools();
  };

  const startDrag = (e) => {
    const doc = ref.current.contentDocument;
    const win = doc.defaultView;
    const el = doc.querySelector('[data-me-sel]');
    if (!el) return;
    const bar = doc.querySelector('[data-me-tools]');
    const line = doc.createElement('div');
    line.setAttribute('data-me-drop', '');
    line.setAttribute('data-editor', '');
    line.style.display = 'none';
    doc.body.appendChild(line);
    doc.documentElement.setAttribute('data-me-drag', '');
    el.setAttribute('data-me-dragging', '');
    bar.style.visibility = 'hidden';
    win.getSelection()?.removeAllRanges();
    let spot = null;
    const startY = e.clientY;
    let moved = false;
    const scroller = ref.current.closest('.canvas');

    const move = (ev) => {
      ev.preventDefault();
      if (!moved && Math.abs(ev.clientY - startY) < 4) return;
      moved = true;
      if (scroller) {
        const fr = ref.current.getBoundingClientRect();
        const sr = scroller.getBoundingClientRect();
        const py = fr.top + ev.clientY;
        if (py < sr.top + 50) scroller.scrollTop -= 14;
        else if (py > sr.bottom - 50) scroller.scrollTop += 14;
      }
      line.style.display = 'none';
      const hit = doc.elementFromPoint(ev.clientX, ev.clientY);
      spot = hit ? dropSpot(el, hit, ev.clientY) : null;
      if (!spot) return;
      const r = spot.node.getBoundingClientRect();
      const inside = spot.mode === 'prepend' || spot.mode === 'append';
      const pad = inside ? 6 : 0;
      const y = spot.mode === 'before' || spot.mode === 'prepend' ? r.top + pad : r.bottom - pad;
      line.style.display = 'block';
      line.style.top = `${y + win.scrollY}px`;
      line.style.left = `${r.left + win.scrollX + pad}px`;
      line.style.width = `${Math.max(20, r.width - pad * 2)}px`;
    };

    const end = () => {
      doc.removeEventListener('mousemove', move, true);
      doc.removeEventListener('mouseup', end, true);
      window.removeEventListener('mouseup', end, true);
      line.remove();
      doc.documentElement.removeAttribute('data-me-drag');
      el.removeAttribute('data-me-dragging');
      bar.style.visibility = '';
      if (moved && spot) {
        const { mode, node } = spot;
        if (mode === 'before') node.before(el);
        else if (mode === 'after') node.after(el);
        else if (mode === 'prepend') node.prepend(el);
        else node.append(el);
        commit();
      }
      placeTools();
    };

    doc.addEventListener('mousemove', move, true);
    doc.addEventListener('mouseup', end, true);
    window.addEventListener('mouseup', end, true);
  };

  const write = () => {
    const doc = ref.current.contentDocument;
    doc.open();
    doc.write(isDoc ? code : `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="margin:0">${code}</body></html>`);
    doc.close();
    last.current = code;
    doc.__meIsDoc = isDoc;

    const style = doc.createElement('style');
    style.setAttribute('data-editor', '');
    style.textContent = EDITOR_CSS;
    doc.head.appendChild(style);
    applyDevice(doc, mobileRef.current);
    doc.body.contentEditable = 'true';
    doc.body.spellcheck = false;

    const bar = doc.createElement('div');
    bar.setAttribute('data-me-tools', '');
    bar.setAttribute('data-editor', '');
    bar.setAttribute('contenteditable', 'false');
    bar.innerHTML = TOOLS.map(([k, t]) => `<button type="button" ${k === 'drag' ? 'data-drag' : `data-act="${k}"`} title="${t}"><svg viewBox="0 0 24 24"><path d="${TOOL_ICONS[k]}"/></svg></button>`).join('');
    bar.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.button === 0 && e.target.closest('[data-drag]')) startDrag(e);
    });
    bar.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const b = e.target.closest('[data-act]');
      if (b && !b.disabled) act(b.dataset.act);
    });
    doc.body.appendChild(bar);

    const grip = doc.createElement('div');
    grip.setAttribute('data-me-resize', '');
    grip.setAttribute('data-editor', '');
    grip.setAttribute('contenteditable', 'false');
    grip.title = 'Drag to resize (hold Shift to change height freely)';
    grip.innerHTML = '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>';
    grip.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.button === 0) startResize(e);
    });
    grip.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
    doc.body.appendChild(grip);
    const sideGrip = doc.createElement('div');
    sideGrip.setAttribute('data-me-resize-w', '');
    sideGrip.setAttribute('data-editor', '');
    sideGrip.setAttribute('contenteditable', 'false');
    sideGrip.title = 'Drag to change width';
    sideGrip.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M3 12h18"/></svg>';
    sideGrip.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.button === 0) startResize(e, 'left');
    });
    sideGrip.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
    doc.body.appendChild(sideGrip);
    const size = doc.createElement('div');
    size.setAttribute('data-me-size', '');
    size.setAttribute('data-editor', '');
    size.setAttribute('contenteditable', 'false');
    doc.body.appendChild(size);

    doc.addEventListener('input', () => { commit(); placeTools(); });
    doc.addEventListener('focusin', () => cb.current.onActivate(doc.body));
    doc.addEventListener('selectionchange', () => {
      const s = doc.getSelection();
      if (s.rangeCount) cb.current.onSelection(s.getRangeAt(0).cloneRange());
    });
    doc.addEventListener('mouseover', (e) => {
      doc.querySelectorAll('[data-me-hover]').forEach((n) => n.removeAttribute('data-me-hover'));
      if (e.target !== doc.body && e.target.setAttribute && pickable(e.target)) e.target.setAttribute('data-me-hover', '');
    });
    doc.addEventListener('mouseleave', () => doc.querySelectorAll('[data-me-hover]').forEach((n) => n.removeAttribute('data-me-hover')));
    doc.addEventListener('click', (e) => {
      if (e.target.closest?.('[data-me-tools],[data-editor]')) return;
      if (e.target.closest?.('a')) e.preventDefault();
      select(pickable(e.target) ? e.target : null);
    });
    doc.addEventListener('submit', (e) => e.preventDefault());
  };

  useLayoutEffect(() => {
    if (code !== last.current) write();
  }, [code]);

  useLayoutEffect(() => {
    applyDevice(ref.current?.contentDocument, mobile);
  }, [mobile]);

  // keep the iframe as tall as its content (images load late, fonts change size…)
  useEffect(() => {
    const t = setInterval(() => {
      const f = ref.current;
      const body = f?.contentDocument?.body;
      if (body) {
        const cs = f.contentDocument.defaultView.getComputedStyle(body);
        const h = Math.ceil(body.getBoundingClientRect().height + parseFloat(cs.marginTop || 0) + parseFloat(cs.marginBottom || 0));
        if (h && Math.abs(f.offsetHeight - h) > 1) f.style.height = `${h}px`;
      }
      placeTools();
    }, 300);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    registry.current[blockId] = {
      commit,
      iframe: ref.current,
      // x, y in iframe coordinates
      findSplit: (x, y) => (ref.current?.contentDocument?.body ? findSplit(ref.current.contentDocument, x, y) : null),
      split: (at) => splitDocument(ref.current.contentDocument, at, isDoc),
      boxAt: (at) => {
        const doc = ref.current?.contentDocument;
        if (!doc?.body) return null;
        let n = doc.documentElement;
        for (const i of at.path) n = n?.childNodes[i];
        const win = doc.defaultView;
        const full = doc.documentElement.clientWidth;
        const colorOf = (el) => {
          const attr = el.getAttribute?.('bgcolor');
          if (attr && /^#[0-9a-f]{3,6}$/i.test(attr)) return attr.toUpperCase();
          const m = win.getComputedStyle(el).backgroundColor.match(/rgba?\(([^)]+)\)/);
          if (!m) return null;
          const [r, g, b, a = 1] = m[1].split(',').map((x) => parseFloat(x));
          if (a < 0.5) return null;
          return `#${[r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
        };
        let box = null;
        for (let el = n?.parentElement; el && el !== doc.body && el !== doc.documentElement; el = el.parentElement) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.width < full - 2) box = { el, r };
        }
        if (!box) return null;
        let inner = null;
        for (let el = n?.parentElement; el; el = el.parentElement) {
          inner = colorOf(el);
          if (inner || el === box.el) break;
        }
        let outer = null;
        for (let el = box.el.parentElement; el; el = el.parentElement) {
          outer = colorOf(el);
          if (outer) break;
        }
        const left = Math.round(box.r.left);
        const right = Math.round(full - box.r.right);
        return {
          width: Math.round(box.r.width),
          align: Math.abs(left - right) <= 4 ? 'center' : left < right ? 'left' : 'right',
          inner: inner || colorOf(box.el),
          outer,
        };
      },
      bgAt: (at) => {
        const doc = ref.current?.contentDocument;
        if (!doc) return null;
        let n = doc.documentElement;
        for (const i of at.path) n = n?.childNodes[i];
        const win = doc.defaultView;
        for (let el = n?.parentElement; el; el = el.parentElement) {
          const attr = el.getAttribute('bgcolor');
          if (attr && /^#[0-9a-f]{3,6}$/i.test(attr)) return attr.toUpperCase();
          const m = win.getComputedStyle(el).backgroundColor.match(/rgba?\(([^)]+)\)/);
          if (!m) continue;
          const [r, g, b, a = 1] = m[1].split(',').map((x) => parseFloat(x));
          if (a < 0.5) continue;
          return `#${[r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
        }
        return null;
      },
    };
    return () => delete registry.current[blockId];
  });

  return <iframe ref={ref} title="HTML block" sandbox="allow-same-origin" className="html-frame" scrolling="no" />;
}
