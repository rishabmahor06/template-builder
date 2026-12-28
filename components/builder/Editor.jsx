import { Fragment, createElement, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon, { Logo } from './icons.jsx';
import Toolbar from './Toolbar.jsx';
import HtmlFrame from './HtmlFrame.jsx';
import { BlockPanel, RowPanel, elementKind } from './Settings.jsx';
import GeneralSettings from './GeneralSettings.jsx';
import { CodeModal, ExportModal, HistoryModal, PreviewModal, StartersModal } from './Modals.jsx';
import { FontsCtx } from './fonts.js';
import { BLOCKS, LAYOUTS, MOBILE_KEYS, MOBILE_SKIP, hasMobile, mobileBlock, mobileRow, blockLabel, fontOptions, cloneWithIds, boxColumns, boxGridRow, createBlock, createRow, findColumn, locateBlock, normalizeSettings, replaceColorIn, setRowLayout, uid } from './model.js';
import { SOCIAL_ICON_BASE, blockHtml, textBoxStyle, boxFlex, boxItem, boxParts, colValign, cssToObj, customFontsHead, hasSidePadding, mobilePadding, rowParts, textCss } from './render.js';
import { MODULES } from './starters.js';
import * as store from './store.js';

/* ---------- helpers ---------- */

const localIcons = (html) => (html.includes(SOCIAL_ICON_BASE) ? html.split(SOCIAL_ICON_BASE).join(`${window.location.origin}/social-icons`) : html);

function indexAt(container, y, x) {
  const items = container.querySelectorAll(':scope > [data-dnd-item]');
  const row = container.classList.contains('box-row');
  for (let i = 0; i < items.length; i++) {
    const r = items[i].getBoundingClientRect();
    if (row ? x < r.left + r.width / 2 : y < r.top + r.height / 2) return i;
  }
  return items.length;
}

const TAG_PREVIEW = {
  'HTML:LIST_ADDRESS_HTML': 'RSD Expositions (InOptics)<br>A-99 Defence Colony, New Delhi, Delhi 110024, India',
  'LIST:ADDRESSLINE': 'RSD Expositions (InOptics)<br> A-99 Defence Colony · New Delhi, Delhi 110024 · India',
  'LIST:ADDRESS': 'RSD Expositions (InOptics) <br>A-99 Defence Colony New Delhi, Delhi 110024 India',
};
const TAG_RE = /\*\|(HTML:LIST_ADDRESS_HTML|LIST:ADDRESSLINE|LIST:ADDRESS)\|\*/g;
const tagsToView = (html) => String(html ?? '').replace(TAG_RE, (_, k) => `<span data-mctag="${k}" contenteditable="false" title="Filled by Mailchimp from the audience address" style="display:inline-block;outline:1px dashed #b7c3d3;outline-offset:2px;border-radius:2px">${TAG_PREVIEW[k]}</span>`);
const tagsFromView = (html) => html.replace(/<span[^>]*data-mctag="([^"]+)"[^>]*>[\s\S]*?<\/span>/g, (_, k) => `*|${k}|*`);

function Editable({ tag, html, style, onChange, onFocus }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const view = tagsToView(html);
    if (ref.current && tagsFromView(ref.current.innerHTML) !== html) ref.current.innerHTML = view;
  }, [html]);
  return createElement(tag, {
    ref, style, className: 'editable', contentEditable: true, suppressContentEditableWarning: true,
    onInput: (e) => onChange(tagsFromView(e.currentTarget.innerHTML)),
    onFocus: (e) => onFocus(e.currentTarget),
  });
}

const BLOCK_DRAG_KINDS = ['new-block', 'move-block'];
const ROW_DRAG_KINDS = ['new-row', 'module', 'move-row', 'new-block'];

/* ---------- editor ---------- */

function ImgGrip({ block, setProp }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  const measure = useCallback(() => {
    const blk = ref.current?.parentElement;
    const img = blk?.querySelector('.blk-html img');
    if (!img) return setPos(null);
    const b = blk.getBoundingClientRect();
    const r = img.getBoundingClientRect();
    setPos((p) => {
      const n = { x: Math.round(r.right - b.left), y: Math.round(r.bottom - b.top), w: Math.round(r.width), h: Math.round(r.height) };
      return p && p.x === n.x && p.y === n.y && p.w === n.w && p.h === n.h ? p : n;
    });
  }, []);
  useLayoutEffect(() => {
    measure();
    const img = ref.current?.parentElement?.querySelector('.blk-html img');
    if (!img) return undefined;
    const ro = new ResizeObserver(() => requestAnimationFrame(measure));
    ro.observe(img);
    img.addEventListener('load', measure);
    return () => { ro.disconnect(); img.removeEventListener('load', measure); };
  }, [block, measure]);
  const start = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const blk = ref.current.parentElement;
    const img = blk.querySelector('.blk-html img');
    const box = img.parentElement.closest('div');
    const cs = getComputedStyle(box);
    const maxW = Math.max(20, box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
    const r = img.getBoundingClientRect();
    const ratio = r.height / Math.max(1, r.width);
    const align = block.props.align || 'center';
    const k = align === 'center' ? 2 : align === 'right' ? -1 : 1;
    const root = blk.closest('.mc-root');
    const st = { x: e.clientX, y: e.clientY, w: r.width, h: r.height };
    root?.classList.add('img-resizing');
    const move = (ev) => {
      const w = Math.round(Math.min(maxW, Math.max(20, st.w + (ev.clientX - st.x) * k)));
      setProp('widthPx', w);
      if (ev.shiftKey) setProp('height', Math.round(Math.max(20, st.h + (ev.clientY - st.y))));
      else if (Number(block.props.height)) setProp('height', Math.round(w * ratio));
    };
    const up = () => {
      root?.classList.remove('img-resizing');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  return (
    <>
      <span ref={ref} className="img-grip" title="Drag to resize (hold Shift to change height freely)" style={pos ? { left: pos.x, top: pos.y } : { display: 'none' }} onPointerDown={start} onClick={(e) => e.stopPropagation()}>
        <svg viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></svg>
      </span>
      {pos && <span className="img-size-tag" style={{ left: pos.x, top: pos.y }}>{pos.w}x{pos.h}px</span>}
    </>
  );
}

export default function Editor({ id, onBack }) {
  const [hist, setHist] = useState(() => ({ past: [], present: store.get(id), future: [] }));
  const tpl = hist.present;
  const s = tpl.settings;
  const last = useRef({ key: null, t: 0 });

  const update = useCallback((fn, key) => {
    const now = Date.now();
    const coalesce = key && last.current.key === key && now - last.current.t < 1200;
    last.current = { key, t: now };
    setHist((h) => {
      const d = structuredClone(h.present);
      fn(d);
      return { past: coalesce ? h.past : [...h.past.slice(-80), h.present], present: d, future: [] };
    });
  }, []);
  const undo = () => { last.current.key = null; setHist((h) => (h.past.length ? { past: h.past.slice(0, -1), present: h.past.at(-1), future: [h.present, ...h.future] } : h)); };
  const redo = () => { last.current.key = null; setHist((h) => (h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) } : h)); };

  const [saved, setSaved] = useState(true);
  useEffect(() => {
    setSaved(false);
    const t = setTimeout(() => {
      store.save(tpl);
      store.autoVersion(tpl);
      setSaved(true);
    }, 600);
    return () => clearTimeout(t);
  }, [tpl]);

  const [device, setDevice] = useState('desktop');
  const [tab, setTab] = useState('block');
  const [sel, setSel] = useState(null); // {type:'block'|'row', id}
  const [modal, setModal] = useState(null);
  const [ind, setInd] = useState(null); // drop indicator
  const [editing, setEditing] = useState(null);
  const [userModules, setUserModules] = useState(store.modules);
  const drag = useRef(null);
  const activeEl = useRef(null); // the contentEditable the toolbar acts on
  const activeBlockId = useRef(null);
  const savedRange = useRef(null);
  const frames = useRef({}); // HTML block iframes: blockId -> { commit }
  const [picked, setPicked] = useState(null); // element picked inside an HTML block: { blockId, el }
  const [, setTick] = useState(0);
  // While dragging, iframes (HTML blocks) must not swallow drag events, so CSS disables their pointer events.
  const [dragging, setDragging] = useState(false);
  const rowsRef = useRef(null);

  const activate = (blockId, el) => {
    activeEl.current = el;
    activeBlockId.current = blockId;
    setEditing(blockId);
    setSel({ type: 'block', id: blockId });
  };

  // remember the selection inside the editable so the toolbar can restore it
  useEffect(() => {
    const on = () => {
      const s = window.getSelection();
      if (s.rangeCount && activeEl.current?.contains(s.anchorNode)) savedRange.current = s.getRangeAt(0).cloneRange();
    };
    document.addEventListener('selectionchange', on);
    return () => document.removeEventListener('selectionchange', on);
  }, []);

  useEffect(() => {
    const end = () => { drag.current = null; setInd(null); setDragging(false); };
    window.addEventListener('dragend', end);
    window.addEventListener('drop', end);
    return () => { window.removeEventListener('dragend', end); window.removeEventListener('drop', end); };
  }, []);

  // load the template's custom fonts into the editor page
  const fontsHead = customFontsHead(s);
  useEffect(() => {
    document.querySelectorAll('[data-custom-font]').forEach((n) => n.remove());
    const tpl = document.createElement('template');
    tpl.innerHTML = fontsHead;
    for (const n of [...tpl.content.children]) { n.setAttribute('data-custom-font', ''); document.head.appendChild(n); }
  }, [fontsHead]);

  const selectedBlock = sel?.type === 'block' ? locateBlock(tpl, sel.id)?.block : null;
  const selectedRow = sel?.type === 'row' ? tpl.rows.find((r) => r.id === sel.id) : null;
  if (sel && !selectedBlock && !selectedRow) setTimeout(() => setSel(null));

  const select = (next) => {
    setSel(next);
    if (!(next?.type === 'block' && next.id === activeBlockId.current)) {
      setEditing(null);
      activeEl.current = null;
      activeBlockId.current = null;
    }
    if (picked && !(next?.type === 'block' && next.id === picked.blockId)) setPicked(null);
  };

  /* ---- block & row actions ---- */
  const blockAction = (id, action) => update((t) => {
    const loc = locateBlock(t, id);
    if (!loc) return;
    const { col, index } = loc;
    if (action === 'delete') col.blocks.splice(index, 1);
    if (action === 'duplicate') col.blocks.splice(index + 1, 0, cloneWithIds(loc.block));
    if (action === 'up' && index > 0) col.blocks.splice(index - 1, 0, col.blocks.splice(index, 1)[0]);
    if (action === 'down' && index < col.blocks.length - 1) col.blocks.splice(index + 1, 0, col.blocks.splice(index, 1)[0]);
  });
  const rowAction = (id, action) => {
    if (action === 'save') {
      const name = prompt('Module name', 'My module');
      if (name) {
        store.addModule(name, tpl.rows.find((r) => r.id === id));
        setUserModules(store.modules());
        setTab('modules');
      }
      return;
    }
    update((t) => {
      const i = t.rows.findIndex((r) => r.id === id);
      if (i < 0) return;
      if (action === 'delete') t.rows.splice(i, 1);
      if (action === 'duplicate') t.rows.splice(i + 1, 0, cloneWithIds(t.rows[i]));
      if (action === 'up' && i > 0) t.rows.splice(i - 1, 0, t.rows.splice(i, 1)[0]);
      if (action === 'down' && i < t.rows.length - 1) t.rows.splice(i + 1, 0, t.rows.splice(i, 1)[0]);
    });
  };

  const setBlockProp = (bid) => (k, v) => update((t) => {
    const blk = locateBlock(t, bid).block;
    if (mobile && MOBILE_KEYS.has(k) && !MOBILE_SKIP.has(blk.type)) blk.props.mobile = { ...(blk.props.mobile || {}), [k]: v };
    else blk.props[k] = v;
  }, `b:${bid}:${k}${mobile ? ':m' : ''}`);
  const setRowStyle = (rid) => (k, v) => update((t) => {
    const st = t.rows.find((r) => r.id === rid).style;
    if (mobile && MOBILE_KEYS.has(k)) st.mobile = { ...(st.mobile || {}), [k]: v };
    else st[k] = v;
  }, `r:${rid}:${k}${mobile ? ':m' : ''}`);
  const resetMobile = () => update((t) => {
    if (sel?.type === 'row') delete t.rows.find((r) => r.id === sel.id).style.mobile;
    else if (sel?.type === 'block') delete locateBlock(t, sel.id).block.props.mobile;
  });

  /* ---- keyboard ---- */
  useEffect(() => {
    const on = (e) => {
      const typing = e.target.closest?.('input,textarea,select,[contenteditable="true"]');
      if (document.querySelector('.be-back, .ip-back')) return;
      if ((e.ctrlKey || e.metaKey) && !typing && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if ((e.ctrlKey || e.metaKey) && !typing && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
      else if (!typing && (e.key === 'Delete' || e.key === 'Backspace') && sel) {
        e.preventDefault();
        sel.type === 'block' ? blockAction(sel.id, 'delete') : rowAction(sel.id, 'delete');
        setSel(null);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  /* ---- drag & drop ---- */
  const startDrag = (e, payload) => {
    drag.current = payload;
    setDragging(true);
    e.dataTransfer.effectAllowed = 'copyMove';
    e.dataTransfer.setData('text/plain', payload.kind);
    e.stopPropagation();
  };

  // Over an HTML block? Then the drop cuts that HTML at the nearest section boundary (see htmlSplit.js).
  const htmlDropAt = (x, y, skipRowId) => {
    for (const [blockId, f] of Object.entries(frames.current)) {
      const r = f.iframe?.getBoundingClientRect();
      if (!r || x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      if (skipRowId && locateBlock(tpl, blockId)?.row.id === skipRowId) return null;
      const at = f.findSplit(x - r.left, y - r.top);
      return at ? { blockId, at, frame: f } : null;
    }
    return null;
  };

  /**
   * Cut an HTML block where it was dropped on and put the dropped item between the two parts:
   * a block in the same column (mode 'block') or a row between two rows (mode 'row').
   * take(t) returns the item to insert, removing it from its old place when it is being moved.
   */
  const dropIntoHtml = (hit, mode, take, fresh = false) => {
    hit = { ...hit, rowPadding: locateBlock(tpl, hit.blockId)?.row.style.padding };
    const [above, below] = hit.frame.split(hit.at);
    const bg = hit.frame.bgAt?.(hit.at) || null;
    const box = hit.frame.boxAt?.(hit.at) || null;
    const fitBox = (style) => {
      if (!box) return style;
      const pv = String(hit.rowPadding || '0px').trim().split(/\s+/);
      const side = pv.length === 1 ? [pv[0], pv[0]] : pv.length === 2 || pv.length === 3 ? [pv[1], pv[1]] : [pv[1], pv[3]];
      return { ...style, bg: box.outer || style.bg || '', cardBg: box.inner || bg || style.cardBg || '', padding: `0px ${side[0]} 0px ${side[1]}`, innerPadding: '0px 24px', width: box.width, widthUnit: 'px', align: box.align };
    };
    update((t) => {
      let item = take(t);
      const loc = item && locateBlock(t, hit.blockId);
      if (!loc) return;
      const { row, col, index, block } = loc;
      const part = (code) => (code ? { ...structuredClone(block), id: uid(), props: { ...block.props, code } } : null);
      const [a, b] = [part(above), part(below)];
      if (mode === 'block' && !(row.columns.length === 1 && col.blocks.length === 1)) return void col.blocks.splice(index, 1, ...[a, item, b].filter(Boolean));
      if (mode === 'block') {
        item = createRow([1], [[item]], fitBox({ ...structuredClone(row.style), bg: bg || row.style.bg, padding: '0px 24px' }));
      } else if (fresh && box) {
        item.style = fitBox(item.style);
      } else if (fresh && bg && !item.style.bg) {
        item.style.bg = bg;
      }
      const ri = t.rows.indexOf(row);
      if (row.columns.length === 1 && col.blocks.length === 1) {
        const wrap = (blk) => ({ ...structuredClone(row), id: uid(), columns: [{ id: uid(), blocks: [blk] }] });
        t.rows.splice(ri, 1, ...[a && wrap(a), item, b && wrap(b)].filter(Boolean));
      } else {
        // the HTML shares its row with other content: cut the column instead, and split the row there
        const rowA = { ...structuredClone(row), id: uid(), columns: row.columns.map((c) => ({ ...c, blocks: c === col ? [...c.blocks.slice(0, index), a].filter(Boolean) : c.blocks })) };
        const rowB = { ...structuredClone(row), id: uid(), columns: row.columns.map((c) => ({ id: uid(), blocks: c === col ? [b, ...c.blocks.slice(index + 1)].filter(Boolean) : [] })) };
        t.rows.splice(ri, 1, rowA, item, rowB);
      }
    });
  };

  const takeBlock = (d, nb) => (t) => {
    if (nb) return nb;
    const loc = locateBlock(t, d.id);
    return loc ? loc.col.blocks.splice(loc.index, 1)[0] : null;
  };
  const takeRow = (d, newRow) => (t) => {
    if (newRow) return newRow;
    const i = t.rows.findIndex((r) => r.id === d.id);
    return i < 0 ? null : t.rows.splice(i, 1)[0];
  };
  const showHtmlLine = (hit) => {
    if (ind?.frame !== hit.blockId || ind.y !== hit.at.lineY) setInd({ frame: hit.blockId, y: hit.at.lineY });
  };
  const endDrop = () => { drag.current = null; setInd(null); setDragging(false); };

  const onColOver = (e, colId) => {
    const d = drag.current;
    if (!BLOCK_DRAG_KINDS.includes(d?.kind)) return;
    e.preventDefault();
    e.stopPropagation();
    const hit = htmlDropAt(e.clientX, e.clientY);
    if (hit && hit.blockId !== d.id) return showHtmlLine(hit);
    const index = indexAt(e.currentTarget, e.clientY, e.clientX);
    if (ind?.col !== colId || ind.index !== index) setInd({ col: colId, index });
  };
  const onColDrop = (e, colId) => {
    const d = drag.current;
    if (!BLOCK_DRAG_KINDS.includes(d?.kind)) return;
    e.preventDefault();
    e.stopPropagation();
    const nb = d.kind === 'new-block' ? createBlock(d.type) : null;
    const hit = htmlDropAt(e.clientX, e.clientY);
    if (hit && hit.blockId !== d.id) {
      dropIntoHtml(hit, 'block', takeBlock(d, nb));
    } else {
      const index = indexAt(e.currentTarget, e.clientY, e.clientX);
      update((t) => {
        const col = findColumn(t, colId);
        if (nb) return void col.blocks.splice(index, 0, nb);
        const loc = locateBlock(t, d.id);
        if (!loc) return;
        if (loc.block.type === 'box' && (loc.block.props.col.id === colId || boxColumns(loc.block.props.col).some((x) => x.id === colId))) return;
        const [b] = loc.col.blocks.splice(loc.index, 1);
        col.blocks.splice(loc.col.id === colId && loc.index < index ? index - 1 : index, 0, b);
      });
    }
    if (nb) select({ type: 'block', id: nb.id });
    endDrop();
  };
  // Row drops are handled on the whole canvas, so dropping above/below the email also works.
  const onRowsOver = (e) => {
    const d = drag.current;
    if (!ROW_DRAG_KINDS.includes(d?.kind)) return;
    e.preventDefault();
    const hit = htmlDropAt(e.clientX, e.clientY, d.kind === 'move-row' ? d.id : null);
    if (hit) return showHtmlLine(hit);
    const index = indexAt(rowsRef.current, e.clientY);
    if (ind?.rows !== index) setInd({ rows: index });
  };
  const onRowsDrop = (e) => {
    const d = drag.current;
    if (!ROW_DRAG_KINDS.includes(d?.kind)) return;
    e.preventDefault();
    let newRow = null;
    if (d.kind === 'new-row') newRow = createRow(d.layout);
    if (d.kind === 'module') newRow = cloneWithIds(d.row);
    if (d.kind === 'new-block') newRow = createRow([1], [[createBlock(d.type)]]);
    const hit = htmlDropAt(e.clientX, e.clientY, d.kind === 'move-row' ? d.id : null);
    if (hit) {
      dropIntoHtml(hit, 'row', takeRow(d, newRow), d.kind !== 'move-row');
    } else {
      const index = indexAt(rowsRef.current, e.clientY);
      update((t) => {
        if (newRow) return void t.rows.splice(index, 0, newRow);
        const from = t.rows.findIndex((r) => r.id === d.id);
        if (from < 0) return;
        const [r] = t.rows.splice(from, 1);
        t.rows.splice(from < index ? index - 1 : index, 0, r);
      });
    }
    if (newRow) select(d.kind === 'new-block' ? { type: 'block', id: newRow.columns[0].blocks[0].id } : { type: 'row', id: newRow.id });
    endDrop();
  };

  const insertRowAtEnd = (row) => update((t) => { t.rows.push(row); });
  const replaceColor = (from, to) => update((t) => replaceColorIn(t, from, to), `color:${from}`);
  const replaceDesign = (d) => update((t) => { t.rows = d.rows; t.settings = normalizeSettings(d.settings); if (d.name) t.name = d.name; });

  /* ---- render pieces ---- */
  const mobile = device === 'mobile';
  const DropLine = () => <div className="drop-line" />;
  const stackCols = mobile && s.responsive && s.mobile.stack;
  const sp = s.spacing;
  const emailMargin = `${sp.margin[0]}px ${sp.align === 'right' ? `${sp.margin[1]}px` : 'auto'} ${sp.margin[2]}px ${sp.align === 'left' ? `${sp.margin[3]}px` : 'auto'}`;

  const renderBlock = (b, i, col, itemStyle) => {
    const isSel = sel?.type === 'block' && sel.id === b.id;
    const isText = b.type === 'text' || b.type === 'heading';
    return (
      <Fragment key={b.id}>
        {ind?.col === col.id && ind.index === i && <DropLine />}
        <div data-dnd-item style={isText && textBoxStyle(b.props) ? { ...itemStyle, ...textBoxStyle(b.props) } : itemStyle} className={`blk${isSel ? ' sel' : ''}${isSel && picked?.blockId === b.id ? ' picking' : ''}`} onClick={(e) => { e.stopPropagation(); if (!isSel) select({ type: 'block', id: b.id }); }}>
          <span className="blk-tag">{blockLabel(b.type)}</span>
          {ind?.frame === b.id && <div className="drop-line abs" style={{ top: ind.y }} />}
          {isSel && (
            <div className="tools blk-tools" onClick={(e) => e.stopPropagation()}>
              <span className="handle" draggable onDragStart={(e) => startDrag(e, { kind: 'move-block', id: b.id })} title="Drag to move"><Icon name="grip" size={14} /></span>
              <button title="Move up" onClick={() => blockAction(b.id, 'up')}><Icon name="up" size={14} /></button>
              <button title="Move down" onClick={() => blockAction(b.id, 'down')}><Icon name="chevron" size={14} /></button>
              <button title="Duplicate" onClick={() => blockAction(b.id, 'duplicate')}><Icon name="copy" size={14} /></button>
              <button title="Delete" onClick={() => { blockAction(b.id, 'delete'); setSel(null); }}><Icon name="trash" size={14} /></button>
            </div>
          )}
          {isText ? (
            <Editable
              tag={b.type === 'heading' ? b.props.level : 'div'}
              html={b.props.html}
              style={cssToObj(textCss(b, s, mobile, false))}
              onChange={(html) => update((t) => { locateBlock(t, b.id).block.props.html = html; }, `text:${b.id}`)}
              onFocus={(el) => activate(b.id, el)}
            />
          ) : b.type === 'box' ? (() => {
            const bx = mobile ? mobileBlock(b) : b;
            const bp = boxParts(bx.props);
            const inner = bx.props.col;
            const fx = boxFlex(bx.props, mobile);
            return (
              <div style={cssToObj(bp.outer)}>
                <div style={{ ...cssToObj(bp.box), boxSizing: 'border-box', ...(bx.props._fill ? { display: 'flex', flexDirection: 'column' } : {}) }}>
                  <div className={`col box-col${bx.props._fill ? ' box-fill' : ''}${fx ? ' box-row' : ''}`} style={{ ...cssToObj(bp.inner), ...(fx ? cssToObj(fx.container) : {}), minHeight: 60 }}
                    onDragOver={(e) => onColOver(e, inner.id)} onDrop={(e) => onColDrop(e, inner.id)}>
                    {inner.blocks.map((bb, bj) => renderBlock(fx ? boxItem(bb, bx.props).block : bb, bj, inner, fx ? cssToObj(boxItem(bb, bx.props).css) : undefined))}
                    {ind?.col === inner.id && ind.index === inner.blocks.length && <DropLine />}
                    {inner.blocks.length === 0 && <div className="col-empty">Drop blocks inside the box</div>}
                  </div>
                </div>
              </div>
            );
          })() : b.type === 'html' ? (
            <HtmlFrame
              blockId={b.id}
              code={b.props.code}
              mobile={mobile}
              registry={frames}
              onChange={(code) => update((t) => { locateBlock(t, b.id).block.props.code = code; }, `html:${b.id}`)}
              onActivate={(el) => { if (activeEl.current !== el) activate(b.id, el); }}
              onPick={(el) => setPicked(el ? { blockId: b.id, el } : null)}
              onSelection={(r) => { savedRange.current = r; }}
            />
          ) : (
            <div className="blk-html" dangerouslySetInnerHTML={{ __html: localIcons(blockHtml(mobile && !MOBILE_SKIP.has(b.type) ? mobileBlock(b) : b, s, mobile, true)) }} />
          )}
          {isSel && b.type === 'image' && <ImgGrip block={mobile ? mobileBlock(b) : b} setProp={setBlockProp(b.id)} />}
        </div>
      </Fragment>
    );
  };

  const renderRow = (r, i) => {
    const isSel = sel?.type === 'row' && sel.id === r.id;
    const parts = rowParts(mobile ? mobileRow(r) : r, s);
    return (
      <Fragment key={r.id}>
        {ind?.rows === i && <DropLine />}
        <div data-dnd-item className={`row${isSel ? ' sel' : ''}${r.style.hideMobile && mobile ? ' hidden-mobile' : ''}`}
          onClick={(e) => { e.stopPropagation(); select({ type: 'row', id: r.id }); }}>
          <div className="tools row-tools" onClick={(e) => e.stopPropagation()}>
            <span className="handle" draggable onDragStart={(e) => startDrag(e, { kind: 'move-row', id: r.id })} title="Drag row"><Icon name="grip" size={14} /></span>
            <button title="Row settings" onClick={() => select({ type: 'row', id: r.id })}>Row</button>
            <button title="Move up" onClick={() => rowAction(r.id, 'up')}><Icon name="up" size={14} /></button>
            <button title="Move down" onClick={() => rowAction(r.id, 'down')}><Icon name="chevron" size={14} /></button>
            <button title="Duplicate" onClick={() => rowAction(r.id, 'duplicate')}><Icon name="copy" size={14} /></button>
            <button title="Save as module" onClick={() => rowAction(r.id, 'save')}><Icon name="bookmark" size={14} /></button>
            <button title="Delete" onClick={() => { rowAction(r.id, 'delete'); setSel(null); }}><Icon name="trash" size={14} /></button>
          </div>
          <div style={{ ...cssToObj(parts.outer), ...(mobile && hasSidePadding(r.style.padding) && !('padding' in (r.style.mobile || {})) ? { padding: mobilePadding(r.style.padding, s.mobile.sidePadding) } : {}) }}>
            <div style={cssToObj(parts.card)}>
              <div style={{ ...cssToObj(parts.inner), ...(parts.height ? { height: 'auto', minHeight: parts.height } : {}), display: 'flex', flexDirection: stackCols ? 'column' : 'row',
                alignItems: { top: 'flex-start', middle: 'center', bottom: 'flex-end' }[r.style.valign] }}>
                {r.columns.map((c, ci) => (
                  <div key={c.id} className="col"
                    style={stackCols ? { width: '100%' } : { width: `${parts.cols[ci].pct}%`, ...cssToObj(parts.cols[ci].padding), alignSelf: { top: 'flex-start', middle: 'center', bottom: 'flex-end' }[colValign(c, r)] }}
                    onDragOver={(e) => onColOver(e, c.id)} onDrop={(e) => onColDrop(e, c.id)}>
                    {c.blocks.map((b, bi) => renderBlock(b, bi, c))}
                    {ind?.col === c.id && ind.index === c.blocks.length && <DropLine />}
                    {c.blocks.length === 0 && <div className="col-empty">Drop block here</div>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Fragment>
    );
  };

  const leave = () => {
    store.save(tpl);
    onBack();
  };

  const liveEl = (el) => !!(el?.isConnected && el.ownerDocument?.defaultView);
  const pickedEl = selectedBlock && picked?.blockId === selectedBlock.id && liveEl(picked.el) ? picked.el : null;
  const panelTitle = pickedEl ? elementKind(pickedEl) : selectedBlock ? `${blockLabel(selectedBlock.type)} Settings` : selectedRow ? 'Row Settings' : 'General Settings';

  const fontsCtx = {
    options: fontOptions(s),
    custom: s.customFonts,
    addFont: (f) => update((t) => {
      if (!t.settings.customFonts.some((c) => c.name.toLowerCase() === f.name.toLowerCase())) t.settings.customFonts = [...t.settings.customFonts, f];
    }),
  };

  return (
    <FontsCtx.Provider value={fontsCtx}>
    <div className={`app${dragging ? ' dragging' : ''}`}>
      {/* ---------------- header ---------------- */}
      <header className="header">
        <div className="h-left">
          <a href="#/" onClick={(e) => { e.preventDefault(); leave(); }}><Logo /></a>
          <button className="back" onClick={leave} title="Back to templates"><Icon name="arrowLeft" size={18} /></button>
          <div className="name-box">
            <input maxLength={255} placeholder="Template name" value={tpl.name} onChange={(e) => update((t) => { t.name = e.target.value; }, 'name')} />
            {(() => {
              const busy = !saved;
              const state = busy ? 'busy' : 'done';
              const title = busy ? 'Saving…' : 'Saved in this browser';
              return (
                <span className={`save-ind ${state}`} title={title} aria-label={title}>
                  {busy ? <i className="save-spin" /> : <Icon name="file" size={18} stroke={1.5} />}
                </span>
              );
            })()}
          </div>
          <div className="hist-btns">
            <button className="hbtn green" disabled={!hist.past.length} onClick={undo} title="Undo (Ctrl+Z)"><Icon name="undo" size={18} /></button>
            <button className="hbtn" onClick={() => setModal('history')} title="Version history"><Icon name="history" size={18} /></button>
            <button className="hbtn green" disabled={!hist.future.length} onClick={redo} title="Redo (Ctrl+Y)"><Icon name="redo" size={18} /></button>
          </div>
        </div>
        <div className="device-toggle">
          <button className={!mobile ? 'on' : ''} onClick={() => setDevice('desktop')} title="Desktop"><Icon name="monitor" size={19} stroke={1.6} /></button>
          <button className={mobile ? 'on' : ''} onClick={() => setDevice('mobile')} title="Mobile"><Icon name="phone" size={19} stroke={1.6} /></button>
        </div>
        <div className="h-right">
          <button className="hbtn" title="Templates & sections" onClick={() => setModal('starters')}><Icon name="sparkles" size={16} /></button>
          <button className="hbtn" title="HTML code" onClick={() => setModal('code')}><Icon name="code" size={18} /></button>
          <button className="hbtn" title="Preview" onClick={() => setModal('preview')}><Icon name="eye" size={16} /></button>
          <button className="btn export" onClick={() => setModal('export')}>Export <Icon name="download" size={16} /></button>
          
        </div>
      </header>

      <div className="main">
        {/* ---------------- left panel ---------------- */}
        <aside className="left">
          <div className="tabs">
            {['block', 'container', 'modules'].map((t) => (
              <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>
            ))}
          </div>
          <div className="left-scroll">
            {tab === 'block' && (
              <div className="block-grid">
                {BLOCKS.map((b) => (
                  <div key={b.type} className="block-item" draggable onDragStart={(e) => startDrag(e, { kind: 'new-block', type: b.type })}
                    onDoubleClick={() => { const nb = createBlock(b.type); insertRowAtEnd(createRow([1], [[nb]])); select({ type: 'block', id: nb.id }); }} title="Drag onto the email (double-click to add at the end)">
                    <Icon name={b.type} size={22} stroke={1.8} />
                    <span>{b.label}</span>
                  </div>
                ))}
              </div>
            )}
            {tab === 'container' && (
              <div className="containers">
                {LAYOUTS.map((l) => (
                  <div key={l.join()} className="container-item" draggable onDragStart={(e) => startDrag(e, { kind: 'new-row', layout: l })}
                    onDoubleClick={() => insertRowAtEnd(createRow(l))} title="Drag onto the email">
                    {l.map((g, i) => <div key={i} style={{ flexGrow: g }} />)}
                  </div>
                ))}
                <div className="container-item grid21" draggable onDragStart={(e) => startDrag(e, { kind: 'module', row: boxGridRow() })}
                  onDoubleClick={() => insertRowAtEnd(boxGridRow())} title="3 boxes: 2 on top, 1 full width below">
                  <div /><div /><div />
                </div>
                <div className="container-item grid12" draggable onDragStart={(e) => startDrag(e, { kind: 'module', row: boxGridRow(false) })}
                  onDoubleClick={() => insertRowAtEnd(boxGridRow(false))} title="3 boxes: 1 full width on top, 2 below">
                  <div /><div /><div />
                </div>
              </div>
            )}
            {tab === 'modules' && (
              <div className="modules">
                {userModules.length > 0 && <h5>Saved</h5>}
                {userModules.map((m) => (
                  <div key={m.id} className="module-item" draggable onDragStart={(e) => startDrag(e, { kind: 'module', row: m.row })}
                    onDoubleClick={() => insertRowAtEnd(cloneWithIds(m.row))}>{m.name}</div>
                ))}
                <h5>Prebuilt</h5>
                {MODULES.map((m) => (
                  <div key={m.name} className="module-item" draggable onDragStart={(e) => startDrag(e, { kind: 'module', row: m.make() })}
                    onDoubleClick={() => insertRowAtEnd(m.make())}>{m.name}</div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* ---------------- center ---------------- */}
        <section className="center">
          <Toolbar enabled={!!editing} activeEl={activeEl} savedRange={savedRange} esp={s.esp} current={pickedEl} />
          <div className="canvas" style={{ background: s.bg }} onClick={() => select(null)}
            onDragOver={onRowsOver} onDrop={onRowsDrop}
            onClickCapture={(e) => { if (e.target.closest('a')) e.preventDefault(); }}
            onSubmitCapture={(e) => e.preventDefault()}>
            <div className={`email${s.underlineLinks ? '' : ' no-underline'}`}
              style={{ width: mobile ? 375 : s.width, margin: emailMargin, padding: sp.padding.map((v) => `${v}px`).join(' '), boxSizing: 'content-box', background: s.contentBg, border: s.border ? `1px solid ${s.borderColor}` : 'none', '--link': s.linkColor }}>
              <div className="rows" ref={rowsRef}>
                {tpl.rows.map(renderRow)}
                {ind?.rows === tpl.rows.length && <DropLine />}
                {tpl.rows.length === 0 && (
                  <div className="empty">
                    <Icon name="plus" size={28} />
                    <p>Drag a <b>Container</b>, <b>Block</b> or <b>Module</b> here</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ---------------- right panel ---------------- */}
        <aside className="right">
          <div className="right-head">
            {(selectedBlock || selectedRow) && <button className="icon-btn" onClick={() => { if (pickedEl) { pickedEl.removeAttribute('data-me-sel'); setPicked(null); } else select(null); }} title={pickedEl ? 'Back to block settings' : 'Back to general settings'}><Icon name="arrowLeft" size={16} /></button>}
            {panelTitle}
          </div>
          <div className="right-scroll">
            {mobile && ((selectedBlock && !MOBILE_SKIP.has(selectedBlock.type)) || selectedRow) && (
              <div className="mob-note">
                <Icon name="phone" size={16} />
                <div>
                  <b>Editing mobile view</b>
                  <span>Size, spacing and alignment changes here apply only on mobile. Desktop stays as it is.</span>
                </div>
                {hasMobile(selectedBlock ? selectedBlock.props.mobile : selectedRow?.style.mobile) && (
                  <button onClick={resetMobile} title="Use the desktop values on mobile again">Reset</button>
                )}
              </div>
            )}
            {selectedBlock ? (
              <BlockPanel key={`${selectedBlock.id}${mobile ? ':m' : ''}`} block={mobile && !MOBILE_SKIP.has(selectedBlock.type) ? mobileBlock(selectedBlock) : selectedBlock} set={setBlockProp(selectedBlock.id)}
                picked={pickedEl}
                onPickedChange={() => { frames.current[selectedBlock.id]?.commit(); setTick((n) => n + 1); }}
                onPick={(el) => {
                  picked?.el.removeAttribute('data-me-sel');
                  el?.setAttribute('data-me-sel', '');
                  setPicked(el ? { blockId: selectedBlock.id, el } : null);
                }}
                onFullWidth={() => update((t) => { const { row } = locateBlock(t, selectedBlock.id); row.style.padding = '0px'; row.style.innerPadding = '0px'; row.style.gap = 0; })} />
            )
              : selectedRow ? <RowPanel key={`${selectedRow.id}${mobile ? ':m' : ''}`} row={mobile ? mobileRow(selectedRow) : selectedRow} set={setRowStyle(selectedRow.id)}
                  setLayout={(l) => update((t) => setRowLayout(t.rows.find((r) => r.id === selectedRow.id), l))} />
              : <GeneralSettings tpl={tpl} update={update} replaceColor={replaceColor} />}
          </div>
        </aside>
      </div>

      {modal === 'export' && <ExportModal tpl={tpl} onClose={() => setModal(null)} onImport={replaceDesign} />}
      {modal === 'code' && <CodeModal tpl={tpl} onClose={() => setModal(null)} onApply={replaceDesign} />}
      {modal === 'preview' && <PreviewModal tpl={tpl} onClose={() => setModal(null)} />}
      {modal === 'history' && <HistoryModal tpl={tpl} onClose={() => setModal(null)} onRestore={replaceDesign} />}
      {modal === 'starters' && <StartersModal onClose={() => setModal(null)} onApply={replaceDesign} onInsertRow={insertRowAtEnd} />}
    </div>
    </FontsCtx.Provider>
  );
}
