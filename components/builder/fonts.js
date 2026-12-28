import { createContext, useContext } from 'react';
import { FONTS, fontLabel } from './model.js';
import { customFontsHead } from './render.js';

export const FontsCtx = createContext({ options: FONTS, custom: [], addFont: null });
export const useFonts = () => useContext(FontsCtx);

export const googleFontUrl = (name) =>
  `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name.trim()).replace(/%20/g, '+')}:wght@300;400;500;600;700;800&display=swap`;

export function parseGoogleFont(input) {
  const v = input.trim();
  if (!v) return '';
  const specimen = v.match(/fonts\.google\.com\/specimen\/([^/?#]+)/i);
  if (specimen) return decodeURIComponent(specimen[1].replace(/\+/g, ' '));
  const css = v.match(/[?&]family=([^:&;]+)/i);
  if (css) return decodeURIComponent(css[1].replace(/\+/g, ' '));
  if (/^https?:/i.test(v)) return '';
  return v.replace(/['"]/g, '').replace(/\s+/g, ' ');
}

export async function checkGoogleFont(name) {
  const r = await fetch(googleFontUrl(name));
  if (!r.ok) throw new Error(`"${name}" was not found on Google Fonts. Check the spelling (e.g. Poppins, Open Sans).`);
  const css = await r.text();
  const real = css.match(/font-family:\s*'([^']+)'/);
  return real ? real[1] : name;
}

export function ensureFont(doc, family, custom) {
  if (!doc || !family) return;
  const name = fontLabel(family).replace(/"/g, '').trim();
  const f = custom.find((c) => c.name.toLowerCase() === name.toLowerCase());
  if (!f) return;
  const key = f.name.replace(/"/g, '');
  if (doc.querySelector(`[data-me-font="${key}"]`)) return;
  const holder = doc.createElement('div');
  holder.innerHTML = customFontsHead({ customFonts: [f] });
  const node = holder.firstElementChild;
  if (!node) return;
  node.setAttribute('data-me-font', key);
  if (doc.__meIsDoc && doc.head) doc.head.appendChild(node);
  else doc.body.prepend(node);
}
