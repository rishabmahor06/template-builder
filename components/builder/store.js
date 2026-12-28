// localStorage persistence: templates, version snapshots and saved modules.
import { createTemplate, normalizeSettings } from './model.js';

const T_KEY = 'rishab.templates';
const V_KEY = (id) => `rishab.versions.${id}`;
const M_KEY = 'rishab.modules';

const listeners = new Set();
export const onChange = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const emit = (type, t) => listeners.forEach((fn) => fn(type, t));

const read = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));

function all() {
  return read(T_KEY, []);
}

export const raw = () => all();
export const getRaw = (id) => all().find((x) => x.id === id) || null;
export const findByServerId = (sid) => all().find((x) => String(x.serverId) === String(sid)) || null;

export function patchMeta(id, patch) {
  const list = all();
  const i = list.findIndex((x) => x.id === id);
  if (i < 0) return null;
  list[i] = { ...list[i], ...patch };
  write(T_KEY, list);
  return list[i];
}

export function putFromServer(t) {
  const list = all();
  const i = list.findIndex((x) => x.id === t.id);
  if (i >= 0) list[i] = t;
  else list.push(t);
  write(T_KEY, list);
}

export function dropLocal(id) {
  write(T_KEY, all().filter((t) => t.id !== id));
  localStorage.removeItem(V_KEY(id));
}

// Settings are normalized when loaded, so older saved templates get the current structure.
const load = (t) => ({ ...t, settings: normalizeSettings(t.settings) });
export const list = () => all().map(load).sort((a, b) => b.updatedAt - a.updatedAt);
export const get = (id) => {
  const t = all().find((x) => x.id === id);
  return t ? load(t) : null;
};

export function save(t) {
  const list = all();
  const i = list.findIndex((x) => x.id === t.id);
  const prev = i >= 0 ? list[i] : {};
  const sig = (x) => JSON.stringify([x.name, x.settings, x.rows, x.mcTemplateId || null]);
  if (i >= 0 && sig(prev) === sig(t)) return prev;
  const next = { ...t, serverId: prev.serverId ?? t.serverId, serverUpdatedAt: prev.serverUpdatedAt ?? t.serverUpdatedAt, syncedAt: prev.syncedAt ?? t.syncedAt, updatedAt: Date.now() };
  if (i >= 0) list[i] = next;
  else list.push(next);
  write(T_KEY, list);
  emit('save', next);
  return next;
}

export function create(t = createTemplate()) {
  return save(t);
}

export function remove(id) {
  const t = getRaw(id);
  dropLocal(id);
  if (t) emit('remove', t);
}

export function duplicate(id) {
  const t = get(id);
  if (!t) return null;
  const copy = structuredClone(t);
  delete copy.serverId;
  delete copy.serverUpdatedAt;
  delete copy.syncedAt;
  delete copy.mcTemplateId;
  return save({ ...copy, id: Math.random().toString(36).slice(2, 10), name: `${t.name} (copy)` });
}

// ---- versions ----
export const versions = (id) => read(V_KEY(id), []);

export function addVersion(t, label = 'Manual save') {
  const v = versions(t.id);
  v.unshift({ at: Date.now(), label, data: { name: t.name, settings: t.settings, rows: t.rows } });
  write(V_KEY(t.id), v.slice(0, 30));
}

/** Snapshot at most every 5 minutes while editing. */
export function autoVersion(t) {
  const v = versions(t.id);
  if (!v.length || Date.now() - v[0].at > 5 * 60 * 1000) addVersion(t, 'Autosave');
}

// ---- saved modules ----
export const modules = () => read(M_KEY, []);
export function addModule(name, row) {
  write(M_KEY, [{ id: Math.random().toString(36).slice(2, 10), name, row }, ...modules()]);
}
export function removeModule(id) {
  write(M_KEY, modules().filter((m) => m.id !== id));
}
