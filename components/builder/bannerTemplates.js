export const EDITOR_FONTS = [
  ['Poppins', 'wght@400;600;700;800'],
  ['Montserrat', 'wght@400;600;700;800'],
  ['Roboto', 'wght@400;700'],
  ['Open Sans', 'wght@400;700'],
  ['Lato', 'wght@400;700'],
  ['Raleway', 'wght@400;700'],
  ['DM Sans', 'wght@400;700'],
  ['Oswald', 'wght@400;700'],
  ['Anton', ''],
  ['Bebas Neue', ''],
  ['Playfair Display', 'ital,wght@0,400;0,700;1,400;1,700'],
  ['Merriweather', 'wght@400;700'],
  ['Lobster', ''],
  ['Pacifico', ''],
  ['Dancing Script', 'wght@400;700'],
  ['Great Vibes', ''],
];

export const SYSTEM_FONTS = ['Arial', 'Georgia', 'Times New Roman', 'Courier New', 'Verdana', 'Impact', 'Trebuchet MS'];

export const ALL_FONTS = [...EDITOR_FONTS.map(([f]) => f), ...SYSTEM_FONTS];

let fontsReady = null;

export function loadEditorFonts() {
  if (fontsReady) return fontsReady;
  const sheets = EDITOR_FONTS.map(([family, axes]) => {
    const id = `be-font-${family.replace(/\s+/g, '-')}`;
    let link = document.getElementById(id);
    if (!link) {
      link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}${axes ? `:${axes}` : ''}&display=swap`;
      document.head.appendChild(link);
    }
    if (link.sheet) return Promise.resolve();
    return new Promise((res) => { link.addEventListener('load', res, { once: true }); link.addEventListener('error', res, { once: true }); });
  });
  const faces = EDITOR_FONTS.flatMap(([family, axes]) => {
    const list = [`400 32px "${family}"`];
    if (/[;@]7|;700|800/.test(axes) || axes.includes('700')) list.push(`700 32px "${family}"`);
    if (axes.includes('800')) list.push(`800 32px "${family}"`);
    if (axes.includes('600')) list.push(`600 32px "${family}"`);
    if (axes.includes('ital')) list.push(`italic 400 32px "${family}"`);
    return list;
  });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const all = Promise.all(sheets).then(() => Promise.all(faces.map((f) => document.fonts.load(f).catch(() => null))));
  fontsReady = Promise.race([all, wait(8000)]).then(() => true);
  return fontsReady;
}

const T = (text, o) => ({ type: 'text', text, ...o });
const R = (o) => ({ type: 'rect', ...o });
const C = (o) => ({ type: 'circle', ...o });
const B = (text, o) => ({ type: 'button', text, ...o });
const S = (shape, o) => ({ type: 'shape', shape, ...o });

export const BANNER_TEMPLATES = [
  {
    id: 'mega-sale', name: 'Mega Sale', tags: 'sale discount offer red', w: 600, h: 320,
    bg: { from: '#B91C1C', to: '#F97316', angle: 135 },
    items: [
      C({ x: 470, y: -60, r: 150, fill: '#FFFFFF', opacity: 0.08 }),
      C({ x: -50, y: 220, r: 120, fill: '#FFFFFF', opacity: 0.08 }),
      T('WEEKEND ONLY', { x: 40, y: 46, w: 520, size: 16, font: 'Montserrat', weight: 700, color: '#FFE4D6', align: 'center', spacing: 400 }),
      T('MEGA SALE', { x: 40, y: 74, w: 520, size: 86, font: 'Anton', color: '#FFFFFF', align: 'center' }),
      T('Up to 50% off on every frame', { x: 40, y: 190, w: 520, size: 22, font: 'Poppins', color: '#FFFFFF', align: 'center' }),
      B('Shop Now', { cx: 300, cy: 262, bg: '#FFFFFF', color: '#B91C1C', size: 17, font: 'Poppins', weight: 700, rx: 24, padX: 30, padY: 12 }),
    ],
  },
  {
    id: 'new-arrivals', name: 'New Arrivals', tags: 'new launch collection dark', w: 600, h: 320,
    bg: '#0F172A',
    items: [
      C({ x: 380, y: 40, r: 130, fill: '#FACC15' }),
      C({ x: 470, y: 190, r: 60, fill: '#38BDF8', opacity: 0.85 }),
      S('star', { x: 300, y: 40, w: 36, h: 36, fill: '#FACC15' }),
      T('JUST LANDED', { x: 40, y: 70, w: 300, size: 14, font: 'Montserrat', weight: 700, color: '#FACC15', spacing: 300 }),
      T('New\nArrivals', { x: 40, y: 94, w: 320, size: 60, font: 'Poppins', weight: 800, color: '#FFFFFF', lineHeight: 1 }),
      T('Fresh styles for the new season.', { x: 40, y: 228, w: 300, size: 16, font: 'Poppins', color: '#CBD5E1' }),
      B('Explore', { x: 40, y: 258, bg: '#FACC15', color: '#0F172A', size: 15, font: 'Poppins', weight: 700, rx: 6, padX: 24, padY: 10 }),
    ],
  },
  {
    id: 'webinar', name: 'Live Webinar', tags: 'webinar event online purple', w: 600, h: 320,
    bg: { from: '#4C1D95', to: '#7C3AED', angle: 90 },
    items: [
      R({ x: 0, y: 0, w: 600, h: 320, fill: '#000000', opacity: 0.05 }),
      R({ x: 40, y: 48, w: 110, h: 30, fill: '#F472B6', rx: 15 }),
      T('● LIVE', { x: 40, y: 54, w: 110, size: 14, font: 'Poppins', weight: 700, color: '#FFFFFF', align: 'center' }),
      T('Join our free webinar', { x: 40, y: 96, w: 520, size: 44, font: 'Poppins', weight: 700, color: '#FFFFFF' }),
      T('Learn how to choose the right lenses for every lifestyle.', { x: 40, y: 156, w: 420, size: 18, font: 'Poppins', color: '#E9D5FF', lineHeight: 1.35 }),
      R({ x: 40, y: 232, w: 230, h: 46, fill: '#FFFFFF', opacity: 0.15, rx: 10 }),
      T('Thu, 18 Dec · 5:00 PM', { x: 40, y: 244, w: 230, size: 17, font: 'Poppins', weight: 600, color: '#FFFFFF', align: 'center' }),
      B('Register', { x: 290, y: 232, bg: '#F472B6', color: '#FFFFFF', size: 17, font: 'Poppins', weight: 700, rx: 10, padX: 26, padY: 12 }),
    ],
  },
  {
    id: 'eye-care', name: 'Eye Care Week', tags: 'health optical teal care', w: 600, h: 320,
    bg: '#0F766E',
    items: [
      C({ x: 400, y: 60, r: 110, fill: '#14B8A6' }),
      C({ x: 440, y: 100, r: 70, fill: '#5EEAD4' }),
      C({ x: 475, y: 135, r: 35, fill: '#0F766E' }),
      T('Eye Care\nWeek', { x: 40, y: 60, w: 340, size: 54, font: 'Playfair Display', weight: 700, color: '#FFFFFF', lineHeight: 1.05 }),
      T('Free eye check-up at all our stores this week.', { x: 40, y: 188, w: 320, size: 17, font: 'Lato', color: '#CCFBF1', lineHeight: 1.35 }),
      B('Book a Visit', { x: 40, y: 250, bg: '#FFFFFF', color: '#0F766E', size: 15, font: 'Lato', weight: 700, rx: 20, padX: 24, padY: 10 }),
    ],
  },
  {
    id: 'thank-you', name: 'Thank You', tags: 'thanks gratitude pastel', w: 600, h: 300,
    bg: '#FFF1F2',
    items: [
      C({ x: 40, y: 30, r: 8, fill: '#FDA4AF' }), C({ x: 520, y: 50, r: 12, fill: '#FCD34D' }), C({ x: 90, y: 230, r: 10, fill: '#93C5FD' }),
      C({ x: 540, y: 220, r: 7, fill: '#86EFAC' }), C({ x: 300, y: 260, r: 6, fill: '#FDA4AF' }), S('star', { x: 470, y: 120, w: 28, h: 28, fill: '#FCD34D' }),
      S('star', { x: 110, y: 100, w: 22, h: 22, fill: '#FDA4AF' }),
      T('Thank you', { x: 40, y: 72, w: 520, size: 80, font: 'Great Vibes', color: '#BE123C', align: 'center' }),
      T('for being part of our story', { x: 40, y: 182, w: 520, size: 20, font: 'Raleway', color: '#881337', align: 'center' }),
    ],
  },
  {
    id: 'save-date', name: 'Save the Date', tags: 'event date black gold', w: 600, h: 340,
    bg: '#111111',
    items: [
      R({ x: 20, y: 20, w: 560, h: 300, fill: 'rgba(0,0,0,0)', stroke: '#D4AF37', strokeWidth: 2 }),
      R({ x: 30, y: 30, w: 540, h: 280, fill: 'rgba(0,0,0,0)', stroke: '#D4AF37', strokeWidth: 1, opacity: 0.5 }),
      T('SAVE THE DATE', { x: 40, y: 70, w: 520, size: 18, font: 'Montserrat', weight: 600, color: '#D4AF37', align: 'center', spacing: 600 }),
      T('Grand Opening', { x: 40, y: 104, w: 520, size: 58, font: 'Playfair Display', style: 'italic', color: '#FFFFFF', align: 'center' }),
      R({ x: 270, y: 188, w: 60, h: 2, fill: '#D4AF37' }),
      T('20 · 12 · 2026', { x: 40, y: 206, w: 520, size: 26, font: 'Montserrat', weight: 600, color: '#FFFFFF', align: 'center', spacing: 200 }),
      T('New Delhi', { x: 40, y: 250, w: 520, size: 16, font: 'Montserrat', color: '#A3A3A3', align: 'center', spacing: 200 }),
    ],
  },
  {
    id: 'product-launch', name: 'Product Launch', tags: 'product launch introducing green white', w: 600, h: 320,
    bg: '#F8FAF5',
    items: [
      R({ x: 340, y: 0, w: 260, h: 320, fill: '#2CA437' }),
      C({ x: 330, y: 70, r: 90, fill: '#BBF7D0' }),
      S('hexagon', { x: 400, y: 170, w: 120, h: 120, fill: '#FFFFFF', opacity: 0.9 }),
      T('INTRODUCING', { x: 40, y: 70, w: 280, size: 14, font: 'DM Sans', weight: 700, color: '#2CA437', spacing: 300 }),
      T('The all-new\nBlue Shield lens', { x: 40, y: 94, w: 290, size: 36, font: 'DM Sans', weight: 700, color: '#111827', lineHeight: 1.1 }),
      T('Protects your eyes from screen glare all day.', { x: 40, y: 186, w: 260, size: 15, font: 'DM Sans', color: '#4B5563', lineHeight: 1.35 }),
      B('Learn More', { x: 40, y: 246, bg: '#111827', color: '#FFFFFF', size: 15, font: 'DM Sans', weight: 700, rx: 8, padX: 24, padY: 11 }),
    ],
  },
  {
    id: 'festive', name: 'Festive Greetings', tags: 'holiday festival greetings green', w: 600, h: 320,
    bg: { from: '#14532D', to: '#166534', angle: 180 },
    items: [
      S('star', { x: 60, y: 40, w: 30, h: 30, fill: '#FDE68A' }), S('star', { x: 520, y: 60, w: 22, h: 22, fill: '#FDE68A' }),
      S('star', { x: 480, y: 240, w: 34, h: 34, fill: '#FDE68A' }), S('star', { x: 90, y: 250, w: 18, h: 18, fill: '#FDE68A' }),
      T('Season’s', { x: 40, y: 64, w: 520, size: 40, font: 'Dancing Script', weight: 700, color: '#FDE68A', align: 'center' }),
      T('GREETINGS', { x: 40, y: 112, w: 520, size: 70, font: 'Bebas Neue', color: '#FFFFFF', align: 'center', spacing: 200 }),
      T('Wishing you joy, health and clear vision.', { x: 40, y: 196, w: 520, size: 18, font: 'Lato', color: '#DCFCE7', align: 'center' }),
      B('Celebrate with us', { cx: 300, cy: 260, bg: '#FDE68A', color: '#14532D', size: 15, font: 'Lato', weight: 700, rx: 22, padX: 24, padY: 10 }),
    ],
  },
  {
    id: 'newsletter', name: 'Newsletter Header', tags: 'newsletter header slim monthly', w: 600, h: 180,
    bg: '#1E3A8A',
    items: [
      R({ x: 0, y: 150, w: 600, h: 30, fill: '#2563EB' }),
      T('The Monthly Focus', { x: 32, y: 48, w: 400, size: 38, font: 'Merriweather', weight: 700, color: '#FFFFFF' }),
      T('News, tips and offers from our stores', { x: 32, y: 104, w: 400, size: 15, font: 'Lato', color: '#BFDBFE' }),
      T('ISSUE 12', { x: 440, y: 58, w: 128, size: 14, font: 'Montserrat', weight: 700, color: '#93C5FD', align: 'right', spacing: 200 }),
      T('DECEMBER', { x: 440, y: 82, w: 128, size: 20, font: 'Montserrat', weight: 800, color: '#FFFFFF', align: 'right' }),
      T('www.example.com', { x: 32, y: 156, w: 536, size: 12, font: 'Lato', color: '#DBEAFE', align: 'center', spacing: 100 }),
    ],
  },
  {
    id: 'flash-deal', name: 'Flash Deal', tags: 'flash deal sale yellow black', w: 600, h: 300,
    bg: '#FACC15',
    items: [
      S('parallelogram', { x: 300, y: -10, w: 340, h: 320, fill: '#111111' }),
      T('FLASH', { x: 36, y: 50, w: 280, size: 80, font: 'Anton', color: '#111111' }),
      T('DEAL', { x: 36, y: 140, w: 280, size: 80, font: 'Anton', color: '#111111' }),
      T('40%', { x: 380, y: 66, w: 200, size: 90, font: 'Anton', color: '#FACC15', align: 'center' }),
      T('OFF SUNGLASSES', { x: 380, y: 176, w: 200, size: 16, font: 'Montserrat', weight: 700, color: '#FFFFFF', align: 'center', spacing: 150 }),
      B('Grab it', { cx: 480, cy: 236, bg: '#FACC15', color: '#111111', size: 15, font: 'Montserrat', weight: 800, rx: 0, padX: 26, padY: 10 }),
    ],
  },
  {
    id: 'square-promo', name: 'Square Promo', tags: 'square social promo coral', w: 600, h: 600,
    bg: { from: '#FB7185', to: '#FDBA74', angle: 160 },
    items: [
      C({ x: 100, y: 100, r: 200, fill: '#FFFFFF', opacity: 0.12 }),
      T('NEW', { x: 40, y: 150, w: 520, size: 30, font: 'Montserrat', weight: 800, color: '#FFFFFF', align: 'center', spacing: 600 }),
      T('Summer\nCollection', { x: 40, y: 200, w: 520, size: 76, font: 'Playfair Display', weight: 700, color: '#FFFFFF', align: 'center', lineHeight: 1 }),
      T('Light frames. Bright days.', { x: 40, y: 380, w: 520, size: 22, font: 'Poppins', color: '#FFF7ED', align: 'center' }),
      B('Shop the look', { cx: 300, cy: 460, bg: '#FFFFFF', color: '#E11D48', size: 18, font: 'Poppins', weight: 700, rx: 28, padX: 32, padY: 14 }),
    ],
  },
  {
    id: 'blank', name: 'Blank Canvas', tags: 'blank empty white', w: 600, h: 300,
    bg: '#FFFFFF',
    items: [],
  },
];
