export const uid = () => Math.random().toString(36).slice(2, 10);

export const FONTS = [
  'Arial, Helvetica, sans-serif',
  "'Public Sans', Arial, sans-serif",
  'Georgia, serif',
  "'Times New Roman', Times, serif",
  'Verdana, Geneva, sans-serif',
  'Tahoma, Geneva, sans-serif',
  "'Trebuchet MS', Helvetica, sans-serif",
  "'Courier New', Courier, monospace",
];
export const fontLabel = (f) => f.split(',')[0].replace(/'/g, '');

export const HEADINGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
export const WEIGHTS = [[100, 'Thin'], [300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'Semibold'], [700, 'Bold'], [800, 'Extra bold'], [900, 'Black']];

/** Typography settings shared by headings, body text and buttons. lineHeight/letterSpacing are px ('' = automatic). */
const typo = (o) => ({ font: 'Arial, Helvetica, sans-serif', weight: 400, size: 16, lineHeight: '', letterSpacing: '', align: 'left', transform: 'none', underline: false, color: '#212B36', ...o });
const HEADING_SIZES = { h1: 36, h2: 28, h3: 22, h4: 18, h5: 16, h6: 14 };
const mobileTypo = () => ({ size: '', lineHeight: '', letterSpacing: '', align: '' });

export const DEFAULT_SETTINGS = {
  width: 600,
  bg: '#F2F2F2',
  contentBg: '#FFFFFF',
  previewText: '',
  underlineLinks: true,
  responsive: true,
  border: false,
  borderColor: '#DFE3E8',
  esp: '',
  spacing: { margin: [0, 0, 0, 0], padding: [0, 0, 0, 0], align: 'center' },
  headings: Object.fromEntries(HEADINGS.map((h) => [h, typo({ font: 'Georgia, serif', weight: 700, size: HEADING_SIZES[h], lineHeight: Math.round(HEADING_SIZES[h] * 1.25) })])),
  body: typo({ lineHeight: 26 }),
  linkColor: '#00AB55',
  button: { ...typo({ weight: 600, align: 'center', color: '#FFFFFF' }), bg: '#00AB55', borderColor: '', borderWidth: [0, 0, 0, 0], borderStyle: 'solid', radius: [6, 6, 6, 6], padding: '12px 28px' },
  mobile: { stack: true, buttonFull: false, sidePadding: 16, headings: Object.fromEntries(HEADINGS.map((h) => [h, mobileTypo()])), body: mobileTypo() },
  customFonts: [],
};

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function deepMerge(base, over) {
  const out = structuredClone(base);
  for (const [k, v] of Object.entries(over || {})) out[k] = isObj(v) && isObj(out[k]) ? deepMerge(out[k], v) : v;
  return out;
}

/**
 * The one place settings are interpreted: fills defaults and converts templates saved
 * with the older flat settings (fontFamily, buttonBg, …) to the current structure.
 */
export function normalizeSettings(raw = {}) {
  const { fontFamily, fontSize, textColor, lineHeight, headingFont, headingColor, buttonBg, buttonColor, buttonRadius, buttonPadding, buttonFontSize, mobileFontSize, mobilePadding, ...rest } = raw;
  const legacy = {};
  if (fontFamily || fontSize || textColor || lineHeight) {
    const size = fontSize || 16;
    legacy.body = { ...(fontFamily && { font: fontFamily }), size, ...(textColor && { color: textColor }), ...(lineHeight && { lineHeight: lineHeight < 4 ? Math.round(size * lineHeight) : lineHeight }) };
  }
  if (headingFont || headingColor) legacy.headings = Object.fromEntries(HEADINGS.map((h) => [h, { ...(headingFont && { font: headingFont }), ...(headingColor && { color: headingColor }) }]));
  if (buttonBg || buttonColor || buttonRadius != null || buttonPadding || buttonFontSize) {
    legacy.button = { ...(buttonBg && { bg: buttonBg }), ...(buttonColor && { color: buttonColor }), ...(buttonRadius != null && { radius: [buttonRadius, buttonRadius, buttonRadius, buttonRadius] }), ...(buttonPadding && { padding: buttonPadding }), ...(buttonFontSize && { size: buttonFontSize }), ...(fontFamily && { font: fontFamily }) };
  }
  if (mobileFontSize || mobilePadding != null) legacy.mobile = { ...(mobileFontSize && { body: { size: mobileFontSize } }), ...(mobilePadding != null && { sidePadding: mobilePadding }) };
  if (rest.esp === 'generic') rest.esp = '';
  if (rest.spacing?.margin && rest.spacing.margin.join(',') === '24,0,24,0') rest.spacing = { ...rest.spacing, margin: [0, 0, 0, 0] };
  return deepMerge(deepMerge(DEFAULT_SETTINGS, legacy), rest);
}

/** Fonts offered in pickers: web-safe fonts, fonts already used in the design, and custom fonts. */
export function fontOptions(s) {
  const used = [s.body.font, s.button.font, ...HEADINGS.map((h) => s.headings[h].font)];
  const custom = s.customFonts.map((f) => `'${f.name}', Arial, sans-serif`);
  return [...new Set([...FONTS, ...custom, ...used])];
}

/** Distinct colors used anywhere in the design, most used first. */
export function templateColors(t) {
  const counts = {};
  const json = JSON.stringify({ s: t.settings, r: t.rows });
  for (const m of json.matchAll(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi)) {
    const c = m[0].length === 4 ? `#${[...m[0].slice(1)].map((x) => x + x).join('')}`.toUpperCase() : m[0].toUpperCase();
    counts[c] = (counts[c] || 0) + 1;
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([c]) => c);
}

/** Replace one hex color with another everywhere in the design (settings, rows, blocks, HTML code). */
export function replaceColorIn(t, from, to) {
  const f = from.toUpperCase();
  const short = /^#(.)\1(.)\2(.)\3$/i.test(f) ? `#${f[1]}${f[3]}${f[5]}` : null;
  const re = new RegExp(`${f}${short ? `|${short}` : ''}(?![0-9a-f])`, 'gi');
  const next = JSON.parse(JSON.stringify({ settings: t.settings, rows: t.rows }).replace(re, to));
  t.settings = next.settings;
  t.rows = next.rows;
}


export const ESPS = {
  generic: { label: 'Generic', tags: { 'First name': '{{first_name}}', 'Last name': '{{last_name}}', Email: '{{email}}', Unsubscribe: '{{unsubscribe_url}}' } },
  mailchimp: { label: 'Mailchimp', tags: { 'First name': '*|FNAME|*', 'Last name': '*|LNAME|*', Email: '*|EMAIL|*', Unsubscribe: '*|UNSUB|*', 'Unsubscribe (InOptics page)': 'https://inoptics.in/unsubscribe?u=*|UNIQID|*&l=*|LIST:UID|*&c=*|CAMPAIGN_UID|*&m=*|URL:EMAIL|*' } },
  sendgrid: { label: 'SendGrid', tags: { 'First name': '{{first_name}}', 'Last name': '{{last_name}}', Email: '{{email}}', Unsubscribe: '{{{unsubscribe}}}' } },
  brevo: { label: 'Brevo', tags: { 'First name': '{{ contact.FIRSTNAME }}', 'Last name': '{{ contact.LASTNAME }}', Email: '{{ contact.EMAIL }}', Unsubscribe: '{{ unsubscribe }}' } },
  hubspot: { label: 'HubSpot', tags: { 'First name': '{{ contact.firstname }}', 'Last name': '{{ contact.lastname }}', Email: '{{ contact.email }}', Unsubscribe: '{{ unsubscribe_link }}' } },
  klaviyo: { label: 'Klaviyo', tags: { 'First name': '{{ first_name }}', 'Last name': '{{ last_name }}', Email: '{{ email }}', Unsubscribe: '{% unsubscribe %}' } },
};

export const BLOCKS = [
  { type: 'image', label: 'Image' },
  { type: 'text', label: 'Text' },
  { type: 'button', label: 'Button' },
  { type: 'spacer', label: 'Spacer' },
  { type: 'divider', label: 'Divider' },
  { type: 'heading', label: 'Heading' },
  { type: 'video', label: 'Video' },
  { type: 'social', label: 'Social' },
  { type: 'timer', label: 'Timer' },
  { type: 'date', label: 'Date' },
  { type: 'box', label: 'Box' },
  { type: 'slider', label: 'Slider' },
  { type: 'banner', label: 'Banner' },
  { type: 'menu', label: 'Menu' },
  { type: 'html', label: 'HTML' },
  { type: 'table', label: 'Table' },
  { type: 'form', label: 'Form' },
];
export const blockLabel = (type) => BLOCKS.find((b) => b.type === type)?.label ?? type;

export const LAYOUTS = [[1], [1, 1], [1, 1, 1], [1, 1, 1, 1], [2, 1], [1, 2]];

const img = (w, h, text) => `https://placehold.co/${w}x${h}/png?text=${encodeURIComponent(text)}`;
const inAWeek = () => {
  const d = new Date(Date.now() + 7 * 864e5);
  d.setMinutes(0, 0, 0);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:00`;
};
const inDays = (n) => {
  const d = new Date(Date.now() + n * 864e5);
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const DEFAULTS = {
  image: () => ({ src: img(600, 300, 'Your Image'), alt: '', link: '', width: 100, align: 'center', radius: 0, valign: '', padding: '8px 0' }),
  // '' means "use the template's Text Formatting / Button settings"
  text: () => ({ html: 'Write your text here. Select words to make them <b>bold</b>, <i>italic</i> or add a link.', fontSize: '', color: '', align: '', lineHeight: '', fontFamily: '', padding: '8px 0' }),
  heading: () => ({ html: 'Your heading here', level: 'h2', fontSize: '', weight: '', color: '', align: '', fontFamily: '', padding: '8px 0' }),
  button: () => ({ text: 'Click here', link: 'https://', bg: '', color: '', radius: '', width: '', height: '', valign: '', align: '', fontSize: '', innerPadding: '', borderColor: '', fullWidth: false, padding: '8px 0' }),
  spacer: () => ({ height: 24 }),
  divider: () => ({ color: '#DCDFE4', thickness: 1, style: 'solid', width: 100, widthUnit: '%', widthPx: 300, radius: 0, padding: '12px 0' }),
  video: () => ({ url: '', thumbnail: img(600, 338, 'Video'), width: 100, align: 'center', padding: '8px 0' }),
  social: () => ({
    items: [
      { network: 'facebook', url: 'https://www.facebook.com/inopticsonoptics' },
      { network: 'instagram', url: 'https://www.instagram.com/inoptic99/' },
      { network: 'linkedin', url: 'https://www.linkedin.com/company/inoptics' },
      { network: 'youtube', url: 'https://www.youtube.com/channel/UCZzX2F7ztBatHyOkZo2cmQw' },
      { network: 'x', url: 'https://x.com/in_inoptics' },
    ],
    type: 'circle', iconColor: 'brand', size: 34, spacing: 12, align: 'center', padding: '8px 0', margin: '0px',
  }),
  timer: () => ({ end: inAWeek(), bg: '#212B36', color: '#FFFFFF', labelColor: '#637381', align: 'center', padding: '8px 0' }),
  box: () => ({ col: { id: uid(), blocks: [] }, dir: 'column', justify: 'start', alignItems: 'middle', gap: 12, wrap: false, stackMobile: true, bg: '#F4F6F8', bg2: '', gradDir: 'diagonal', borderWidth: 1, borderColor: '#DFE3E8', borderStyle: 'solid', radius: 12, innerPadding: '20px', shadow: false, width: 100, align: 'center', padding: '8px 0' }),
  date: () => ({ start: inDays(30), end: inDays(32), bg: '#212B36', color: '#FFFFFF', labelColor: '#637381', labels: true, weekday: false, align: 'center', padding: '8px 0' }),
  slider: () => ({
    images: [
      { src: img(600, 300, 'Slide 1'), link: '' },
      { src: img(600, 300, 'Slide 2'), link: '' },
      { src: img(600, 300, 'Slide 3'), link: '' },
    ],
    padding: '8px 0', margin: '0px', autoplay: true, duration: 3, effect: 'fade', radius: 0, dots: false, dotColor: '#212B36', width: 100, widthUnit: '%', height: 0, fit: 'cover', align: 'center', bg: '',
    _fresh: true,
  }),
  banner: () => ({ src: '', design: null, alt: 'Banner', linkOn: false, link: '', mobileOn: false, mobileSrc: '', mobileDesign: null, width: 100, align: 'center', padding: '0px', margin: '0px', borderOn: false, borderWidth: 1, borderStyle: 'solid', borderColor: '#DCDFE4', radiusOn: false, radius: 8, containerBg: '', cBorderOn: false, cBorderWidth: 1, cBorderStyle: 'solid', cBorderColor: '#DCDFE4', cRadiusOn: false, cRadius: 8, _fresh: true }),
  menu: () => ({ items: [{ label: 'Home', url: 'https://' }, { label: 'About', url: 'https://' }, { label: 'Contact', url: 'https://' }], separator: '|', color: '', fontSize: 14, align: 'center', padding: '8px 0' }),
  html: () => ({ code: '<p style="margin:0;text-align:center">Custom HTML block</p>' }),
  table: () => ({ data: 'Event | Date | Time\nOpen House | Jan 12 | 10:00 AM\nSports Day | Feb 03 | 9:00 AM', headerBg: '#F4F6F8', borderColor: '#DCDFE4', fontSize: 14, padding: '8px 0' }),
  form: () => ({
    action: 'https://', method: 'post', buttonText: 'Submit', padding: '8px 0',
    fields: [{ label: 'Name', type: 'text', name: 'name' }, { label: 'Email', type: 'email', name: 'email' }],
  }),
};

export function createBlock(type, props = {}) {
  return { id: uid(), type, props: { ...DEFAULTS[type](), ...props } };
}

export const ROW_STYLE = { bg: '', bgImage: '', padding: '16px 24px', cardBg: '', borderWidth: 0, borderColor: '#212B36', radius: 0, innerPadding: '0px', gap: 16, valign: 'top', hideMobile: false, width: 100, widthUnit: '%', height: 0, align: 'center' };

export const MOBILE_KEYS = new Set(['width', 'widthUnit', 'widthPx', 'height', 'size', 'thickness', 'padding', 'margin', 'align', 'fit', 'innerPadding', 'gap', 'radius']);
export const MOBILE_SKIP = new Set(['text', 'heading', 'html']);
export const hasMobile = (o) => !!o && typeof o === 'object' && Object.keys(o).length > 0;
export const mobileBlock = (b) => (hasMobile(b.props?.mobile) ? { ...b, props: { ...b.props, ...b.props.mobile } } : b);
export const mobileRow = (r) => (hasMobile(r.style?.mobile) ? { ...r, style: { ...r.style, ...r.style.mobile } } : r);

export function createRow(layout = [1], columnsBlocks = [], style = {}) {
  return {
    id: uid(),
    layout,
    style: { ...ROW_STYLE, ...style },
    columns: layout.map((_, i) => ({ id: uid(), blocks: columnsBlocks[i] ?? [] })),
  };
}

export function boxGridRow(twoOnTop = true) {
  const pair = createBlock('box', { dir: 'row', justify: 'between', alignItems: 'stretch', gap: 12, stackMobile: true, bg: '', bg2: '', borderWidth: 0, radius: 0, innerPadding: '0px', padding: twoOnTop ? '0px 0px 12px 0px' : '12px 0px 0px 0px' });
  pair.props.col.blocks = [createBlock('box', { padding: '0px' }), createBlock('box', { padding: '0px' })];
  const full = createBlock('box', { padding: '0px' });
  return createRow([1], [twoOnTop ? [pair, full] : [full, pair]]);
}

export function createTemplate(name = 'Untitled template', rows = [], settings = {}) {
  return { id: uid(), name, settings: normalizeSettings(settings), rows, updatedAt: Date.now() };
}

/** Deep clone that gives every nested object with an `id` a fresh id. */
export function cloneWithIds(value) {
  if (Array.isArray(value)) return value.map(cloneWithIds);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = k === 'id' ? uid() : cloneWithIds(v);
    return out;
  }
  return value;
}

export function boxColumns(col) {
  const out = [];
  for (const b of col.blocks) if (b.type === 'box' && b.props?.col) out.push(b.props.col, ...boxColumns(b.props.col));
  return out;
}

export function allColumns(t) {
  const out = [];
  for (const row of t.rows) for (const col of row.columns) out.push({ row, col }, ...boxColumns(col).map((c) => ({ row, col: c })));
  return out;
}

export function locateBlock(t, blockId) {
  for (const { row, col } of allColumns(t)) {
    const index = col.blocks.findIndex((b) => b.id === blockId);
    if (index >= 0) return { row, col, index, block: col.blocks[index] };
  }
  return null;
}

export function findColumn(t, colId) {
  return allColumns(t).find((x) => x.col.id === colId)?.col ?? null;
}

/** Change a row's column layout, keeping blocks; extra columns' blocks move into the last kept column. */
export function setRowLayout(row, layout) {
  const cols = row.columns;
  const next = layout.map((_, i) => cols[i] ?? { id: uid(), blocks: [] });
  for (let i = layout.length; i < cols.length; i++) next[next.length - 1].blocks.push(...cols[i].blocks);
  row.layout = layout;
  row.columns = next;
}
