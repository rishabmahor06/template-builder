import { restoreDesktop } from './htmlRules.js';
// Owner of reading and cutting the live DOM of an HTML block (the iframe document).

/** Serialize an (cloned) <html> root back to block code, removing everything the editor added. */
export function serializeRoot(root, isDoc) {
  root.querySelectorAll('[data-editor]').forEach((n) => n.remove());
  root.querySelectorAll('[data-me-d]').forEach(restoreDesktop);
  root.querySelectorAll('[data-me-sel],[data-me-hover],[data-me-dragging]').forEach((n) => { n.removeAttribute('data-me-sel'); n.removeAttribute('data-me-hover'); n.removeAttribute('data-me-dragging'); });
  root.removeAttribute('data-me-drag');
  root.removeAttribute('data-me-resizing');
  const body = root.querySelector('body');
  body?.removeAttribute('contenteditable');
  body?.removeAttribute('spellcheck');
  body?.removeAttribute('data-me-device');
  return isDoc ? `<!DOCTYPE html>\n${root.outerHTML}` : body?.innerHTML ?? '';
}

const visible = (n) => {
  if (n.hasAttribute?.('data-editor')) return false;
  const r = n.getBoundingClientRect();
  return r.height > 2 && r.width > 2;
};

function pathOf(doc, node) {
  const path = [];
  for (let n = node; n !== doc.documentElement; n = n.parentNode) path.unshift([...n.parentNode.childNodes].indexOf(n));
  return path;
}

/**
 * Find where a drop at (x, y) — iframe coordinates — would go: the outermost element that is part of a
 * vertical stack of visible siblings (e.g. the sections/rows of an email). Returns null if none.
 */
export function findSplit(doc, x, y) {
  const hit = doc.elementFromPoint(Math.max(1, x), Math.max(1, y));
  if (!hit) return null;
  const chain = [];
  for (let n = hit; n && n !== doc.body && n !== doc.documentElement; n = n.parentElement) chain.unshift(n);
  for (const n of chain) {
    if (!visible(n)) continue;
    const sibs = [...n.parentElement.children].filter(visible);
    if (sibs.length < 2) continue;
    const rects = sibs.map((s) => s.getBoundingClientRect());
    if (!rects.every((r, i) => i === 0 || r.top >= rects[i - 1].bottom - 2)) continue; // side by side, not stacked
    const r = n.getBoundingClientRect();
    const before = y < r.top + r.height / 2;
    return { path: pathOf(doc, n), before, lineY: before ? r.top : r.bottom };
  }
  return null;
}

const hasContent = (root) => {
  const body = root.querySelector('body');
  return !!body && (body.textContent.trim() !== '' || !!body.querySelector('img,hr,table[background],[style*="background"]'));
};

/**
 * Cut the document at a split point into the part above and the part below it.
 * Every wrapper (tables, centering divs, head styles) is kept in both parts so each
 * looks exactly like that part of the original. Empty parts come back as null.
 */
export function splitDocument(doc, { path, before }, isDoc) {
  const part = (above) => {
    const root = doc.documentElement.cloneNode(true);
    let node = root;
    for (const i of path) node = node.childNodes[i];
    const body = root.querySelector('body');
    const parent = node.parentNode; // read before node may be removed
    // at the split level
    if (above) {
      let n = before ? node : node.nextSibling;
      while (n) { const next = n.nextSibling; n.remove(); n = next; }
    } else {
      let n = before ? node.previousSibling : node;
      while (n) { const prev = n.previousSibling; n.remove(); n = prev; }
    }
    // every level above it, up to <body>
    for (let cur = parent; cur && cur !== body; cur = cur.parentNode) {
      if (above) while (cur.nextSibling) cur.nextSibling.remove();
      else while (cur.previousSibling) cur.previousSibling.remove();
    }
    return hasContent(root) ? serializeRoot(root, isDoc) : null;
  };
  return [part(true), part(false)];
}
