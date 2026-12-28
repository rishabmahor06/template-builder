import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MdClose, MdSearch, MdCloudUpload, MdDeleteOutline, MdLink } from 'react-icons/md';
import ColorPopover from './ColorPopover.jsx';
import { uploadImage } from './upload.js';
import { libraryAdd, libraryList, libraryRemove } from './htmlRules.js';

const ICONIFY = 'https://api.iconify.design';
const PAGE = 180;
const MAX_BYTES = 3 * 1024 * 1024;
const FIRST = ['material-symbols', 'material-symbols-light', 'ic', 'mdi', 'mdi-light', 'line-md', 'solar', 'tabler', 'iconoir', 'lucide', 'ri', 'bx', 'mingcute', 'ph', 'fa6-solid', 'fa6-brands', 'simple-icons', 'logos', 'fluent', 'carbon'];

let collectionsCache = null;
const iconCache = new Map();

async function getCollections() {
  if (collectionsCache) return collectionsCache;
  const r = await fetch(`${ICONIFY}/collections`);
  if (!r.ok) throw new Error('Icon library is not reachable right now');
  const j = await r.json();
  const list = Object.entries(j)
    .filter(([, c]) => !c.hidden)
    .map(([prefix, c]) => ({ prefix, name: c.name, total: c.total || 0 }));
  list.sort((a, b) => {
    const ia = FIRST.indexOf(a.prefix);
    const ib = FIRST.indexOf(b.prefix);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    return a.name.localeCompare(b.name);
  });
  collectionsCache = list;
  return list;
}

async function getIcons(prefix, query) {
  const key = `${prefix}|${query}`;
  if (iconCache.has(key)) return iconCache.get(key);
  let names = [];
  if (query) {
    const r = await fetch(`${ICONIFY}/search?query=${encodeURIComponent(query)}&prefix=${encodeURIComponent(prefix)}&limit=999`);
    const j = await r.json();
    names = (j.icons || []).map((x) => x.split(':')[1]).filter(Boolean);
  } else {
    const r = await fetch(`${ICONIFY}/collection?prefix=${encodeURIComponent(prefix)}`);
    const j = await r.json();
    const cats = Object.values(j.categories || {}).flat();
    names = [...new Set([...(j.uncategorized || []), ...cats])];
  }
  iconCache.set(key, names);
  return names;
}

const dataCache = new Map();

async function getIconData(prefix, names) {
  const need = names.filter((n) => !dataCache.has(`${prefix}:${n}`));
  for (let i = 0; i < need.length; i += 90) {
    const chunk = need.slice(i, i + 90);
    let r;
    try {
      r = await fetch(`${ICONIFY}/${prefix}.json?icons=${chunk.map(encodeURIComponent).join(',')}`);
    } catch {
      throw new Error('Icon library is not reachable right now (it may be rate-limiting). Please wait a minute and try again.');
    }
    if (r.status === 429 || r.status === 403) throw new Error('Icon library is busy (too many requests). Please wait a minute and try again.');
    if (!r.ok) throw new Error('Could not load icons');
    const j = await r.json();
    const W = j.width || 16;
    const H = j.height || 16;
    const resolve = (n, depth = 0) => {
      if (j.icons?.[n]) return j.icons[n];
      const al = j.aliases?.[n];
      if (al && depth < 5) return { ...resolve(al.parent, depth + 1), ...al, body: resolve(al.parent, depth + 1)?.body };
      return null;
    };
    chunk.forEach((n) => {
      const d = resolve(n);
      dataCache.set(`${prefix}:${n}`, d?.body ? { body: d.body, width: d.width || W, height: d.height || H, left: d.left || 0, top: d.top || 0 } : null);
    });
  }
  return names.map((n) => dataCache.get(`${prefix}:${n}`));
}

const buildSvg = (d, color, size) => {
  const w = d.width;
  const h = d.height;
  const ow = w >= h ? size : Math.round((size * w) / h);
  const oh = w >= h ? Math.round((size * h) / w) : size;
  const body = d.body.replace(/currentColor/g, color);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${ow}" height="${oh}" viewBox="${d.left} ${d.top} ${w} ${h}">${body}</svg>`;
};

const svgUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

async function iconToFile(prefix, name, color, size = 128) {
  const [d] = await getIconData(prefix, [name]);
  if (!d) throw new Error('Could not load this icon');
  const svg = buildSvg(d, color, size);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const ratio = (img.naturalWidth || size) / (img.naturalHeight || size);
  const w = ratio >= 1 ? size : Math.round(size * ratio);
  const h = ratio >= 1 ? Math.round(size / ratio) : size;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(img, 0, 0, w, h);
  const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
  return new File([blob], `${prefix}-${name}-${color.replace('#', '')}.png`, { type: 'image/png' });
}

function Spinner({ label }) {
  return (
    <div className="ip-busy">
      <span className="ip-spin" />
      {label && <p>{label}</p>}
    </div>
  );
}

export function altFromName(name = '') {
  const base = String(name).split('/').pop().split('?')[0].replace(/\.[a-z0-9]{2,5}$/i, '');
  const words = base
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ' ')
    .replace(/[-_.+]+/g, ' ')
    .replace(/\b(?=[a-z]*\d)[0-9a-f]{12,}\b/gi, ' ')
    .replace(/\b\d{10,}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';
}

function Tile({ url, name, thumb, selected, onPick, onRemove }) {
  return (
    <div className="ip-item">
      <div className={`ip-tile img${selected ? ' sel' : ''}`} title={name}>
        <button className="ip-tile-pick" onClick={() => onPick(url, name)}><img src={thumb || url} alt={name} loading="lazy" /></button>
        {selected && <span className="ip-check">{selected}</span>}
        {onRemove && <button className="ip-tile-del" title="Remove from library" onClick={onRemove}><MdDeleteOutline size={15} /></button>}
      </div>
      <span className="ip-name" title={name}>{name || 'Untitled'}</span>
    </div>
  );
}

function LibraryTab({ onPick, selIndex }) {
  const [items, setItems] = useState(libraryList);
  const [query, setQuery] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const addUrl = () => {
    const v = url.trim();
    if (!/^https?:\/\/\S+$/i.test(v)) return setError('Enter a full image URL starting with https://');
    setError('');
    const next = libraryAdd(v);
    setItems(next);
    setUrl('');
    onPick(v, next[0]?.name || v, true);
  };
  const q = query.trim().toLowerCase();
  const shown = q ? items.filter((it) => (it.name || it.url).toLowerCase().includes(q)) : items;
  return (
    <>
      <div className="ip-bar">
        <label className="ip-search">
          <MdSearch size={20} />
          <input value={query} placeholder="Search Images" onChange={(e) => setQuery(e.target.value)} />
          {query && <button onClick={() => setQuery('')}><MdClose size={16} /></button>}
        </label>
        <label className="ip-search ip-url">
          <MdLink size={18} />
          <input value={url} placeholder="Paste image URL" onChange={(e) => { setUrl(e.target.value); setError(''); }} onKeyDown={(e) => e.key === 'Enter' && addUrl()} />
        </label>
        <button className="ip-btn" disabled={!url.trim()} onClick={addUrl}>Add</button>
      </div>
      {error && <p className="ip-error">{error}</p>}
      <div className="ip-scroll">
        {!items.length ? <p className="ip-empty">Your library is empty. Upload an image or paste an image URL above.</p>
          : !shown.length ? <p className="ip-empty">No images match “{query}”.</p> : (
          <div className="ip-grid img">
            {shown.map((it) => (
              <Tile key={it.url} url={it.url} name={it.name} selected={selIndex(it.url)} onPick={onPick} onRemove={() => setItems(libraryRemove(it.url))} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function IconTab({ onPick }) {
  const [sets, setSets] = useState(collectionsCache || []);
  const [prefix, setPrefix] = useState('mdi');
  const [query, setQuery] = useState('');
  const [q, setQ] = useState('');
  const [names, setNames] = useState([]);
  const [shown, setShown] = useState(PAGE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [color, setColor] = useState('#000000');
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState('');
  const [data, setData] = useState({});
  const colorBtn = useRef(null);

  useEffect(() => {
    if (sets.length) return;
    getCollections().then(setSets).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setQ(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    setShown(PAGE);
    getIcons(prefix, q)
      .then((n) => alive && setNames(n))
      .catch(() => alive && setError('Could not load icons. Check your internet connection.'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [prefix, q]);

  useEffect(() => {
    const page = names.slice(0, shown).filter((n) => !(`${prefix}:${n}` in data));
    if (!page.length) return;
    let alive = true;
    getIconData(prefix, page)
      .then((list) => {
        if (!alive) return;
        setData((cur) => {
          const next = { ...cur };
          page.forEach((n, i) => { next[`${prefix}:${n}`] = list[i]; });
          return next;
        });
      })
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [names, shown, prefix]);

  const pick = async (name) => {
    if (busy) return;
    setBusy(name);
    try {
      const file = await iconToFile(prefix, name, color);
      const url = await uploadImage(file);
      libraryAdd(url, `${prefix}:${name}`);
      onPick(url);
    } catch (e) {
      setError(e.message || 'Could not add this icon');
      setBusy('');
    }
  };

  const hex = /^#[0-9a-f]{6}$/i.test(color) ? color : '#000000';

  return (
    <>
      <div className="ip-bar">
        <select value={prefix} onChange={(e) => setPrefix(e.target.value)} className="ip-select">
          {!sets.length && <option value="mdi">Mdi</option>}
          {sets.map((c) => <option key={c.prefix} value={c.prefix}>{c.name}</option>)}
        </select>
        <label className="ip-search">
          <MdSearch size={20} />
          <input value={query} placeholder="Search Icon" onChange={(e) => setQuery(e.target.value)} />
          {query && <button onClick={() => setQuery('')}><MdClose size={16} /></button>}
        </label>
        <div className="ip-color" ref={colorBtn}>
          <button className="ip-color-chip" style={{ background: hex }} onClick={() => setPicker((o) => !o)} title="Icon color" />
          <input value={color} maxLength={7} spellCheck={false} onChange={(e) => setColor(e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`)} />
          {color.toUpperCase() !== '#000000' && <button onClick={() => setColor('#000000')} title="Reset"><MdClose size={16} /></button>}
          {picker && <ColorPopover anchor={colorBtn.current} value={hex} onChange={setColor} onClose={() => setPicker(false)} />}
        </div>
      </div>
      {error && <p className="ip-error">{error}</p>}
      <div className="ip-scroll">
        {loading ? <Spinner label="Loading icons…" /> : !names.length ? <p className="ip-empty">No icons found{q ? ` for “${q}”` : ''}.</p> : (
          <>
            <div className="ip-grid">
              {names.slice(0, shown).map((n) => (
                <button key={n} className={`ip-tile${busy === n ? ' busy' : ''}`} title={n} disabled={!!busy} onClick={() => pick(n)}>
                  {busy === n ? <span className="ip-spin sm" /> : data[`${prefix}:${n}`] ? <img src={svgUrl(buildSvg(data[`${prefix}:${n}`], hex, 28))} alt={n} width="28" height="28" /> : `${prefix}:${n}` in data ? <span className="ip-miss">?</span> : <span className="ip-ph" />}
                </button>
              ))}
            </div>
            {shown < names.length && <button className="ip-more" onClick={() => setShown((s) => s + PAGE)}>Load more ({names.length - shown} left)</button>}
          </>
        )}
      </div>
    </>
  );
}

function UploadTab({ onPick, multiple, onDone }) {
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const input = useRef(null);
  const take = async (list) => {
    const files = [...(list || [])].slice(0, multiple ? 8 : 1);
    if (!files.length) return;
    const bad = files.find((f) => !/^image\//.test(f.type));
    if (bad) return setError(`${bad.name} is not an image file`);
    const big = files.find((f) => f.size > MAX_BYTES);
    if (big) return setError(`${big.name} is larger than 3 MB`);
    setError('');
    try {
      for (let i = 0; i < files.length; i++) {
        setBusy(files.length > 1 ? `Uploading ${i + 1} of ${files.length}…` : 'Uploading…');
        const url = await uploadImage(files[i]);
        libraryAdd(url, files[i].name);
        onPick(url, files[i].name, true);
      }
      setBusy('');
      if (multiple) onDone?.();
    } catch (e) {
      setError(e.message || 'Upload failed');
      setBusy('');
    }
  };
  return (
    <div
      className={`ip-drop${over ? ' over' : ''}`}
      onClick={() => !busy && input.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}
    >
      {busy ? <Spinner label={busy} /> : (
        <>
          <MdCloudUpload size={40} />
          <b>Drag your image{multiple ? 's' : ''} here or browse</b>
          <span>PNG, JPG, GIF or WEBP · up to 3 MB{multiple ? ' each' : ''}</span>
          {error && <em>{error}</em>}
        </>
      )}
      <input ref={input} type="file" accept="image/*" multiple={!!multiple} hidden onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
    </div>
  );
}


const TABS = [['library', 'My Library'], ['icons', 'Icon Library'], ['upload', 'Upload']];

export default function ImagePicker({ title = 'Insert Image', initialTab = 'icons', tabs, multiple = false, max = 8, onPick, onPickMany, onClose }) {
  const list = tabs ? TABS.filter(([k]) => tabs.includes(k)) : TABS;
  const [tab, setTab] = useState(list.some(([k]) => k === initialTab) ? initialTab : list[0][0]);
  const [picked, setPicked] = useState([]);
  const [warn, setWarn] = useState('');
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const choose = useCallback((url, name, add) => {
    if (!multiple) return onPick(url, name);
    setPicked((cur) => {
      const has = cur.some((x) => x.url === url);
      if (has) {
        setWarn('');
        return add ? cur : cur.filter((x) => x.url !== url);
      }
      if (cur.length >= max) {
        setWarn(`You can add up to ${max} image${max === 1 ? '' : 's'}`);
        return cur;
      }
      setWarn('');
      return [...cur, { url, name: name || '' }];
    });
  }, [multiple, max, onPick]);
  const selIndex = useCallback((url) => {
    const i = picked.findIndex((x) => x.url === url);
    return i < 0 ? 0 : i + 1;
  }, [picked]);
  const body = useMemo(() => {
    if (tab === 'library') return <LibraryTab onPick={choose} selIndex={selIndex} />;
    if (tab === 'upload') return <UploadTab onPick={choose} multiple={multiple} onDone={() => setTab('library')} />;
    return <IconTab onPick={choose} />;
  }, [tab, choose, selIndex, multiple]);
  return (
    <div className="ip-back" onMouseDown={onClose}>
      <div className={`ip-modal${multiple ? ' multi' : ''}`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="ip-head">
          <h3>{title}</h3>
          <button className="ip-x" onClick={onClose}><MdClose size={20} /></button>
        </div>
        <div className="ip-tabs">
          {list.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
        </div>
        <div className="ip-body">{body}</div>
        {multiple && (
          <div className="ip-foot">
            <span className={picked.length >= max ? 'full' : ''}>{picked.length} of {max}</span>
            {warn && <em>{warn}</em>}
            {picked.length > 0 && <button className="ip-btn" onClick={() => setPicked([])}>Clear</button>}
            <button className="ip-btn" onClick={onClose}>Cancel</button>
            <button className="ip-btn primary" disabled={!picked.length} onClick={() => onPickMany(picked)}>Insert{picked.length ? ` (${picked.length})` : ''}</button>
          </div>
        )}
      </div>
    </div>
  );
}
