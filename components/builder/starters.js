// Starter templates and prebuilt modules (rows) shown in the Modules tab.
import { createBlock as B, createRow as R, createTemplate } from './model.js';

const ph = (w, h, t, bg = 'DDE5DC', fg = '4A6B4E') => `https://placehold.co/${w}x${h}/${bg}/${fg}/png?text=${encodeURIComponent(t)}`;
const GREEN = '#4A6B4E';

export const MODULES = [
  {
    name: 'Header',
    make: () => R([1, 2], [
      [B('heading', { html: 'Oakridge', level: 'h3', fontSize: 24, color: GREEN, padding: '4px 0' })],
      [B('menu', { align: 'right', padding: '10px 0', items: [{ label: 'News', url: 'https://' }, { label: 'Events', url: 'https://' }, { label: 'Contact', url: 'https://' }] })],
    ], { padding: '20px 24px', valign: 'middle' }),
  },
  {
    name: 'Hero banner',
    make: () => R([1], [[B('banner', { image: ph(600, 260, 'Hero image', '4A6B4E', 'FFFFFF') })]], { padding: '0px' }),
  },
  {
    name: 'Feature card',
    make: () => R([1], [[
      B('heading', { html: 'Global Leadership Tracks', fontSize: 24, color: '#FFFFFF', padding: '0 0 8px' }),
      B('text', { html: 'We are launching new honors seminars in Environmental Policy, World Literature, and Data Ethics.', color: '#FFFFFF', lineHeight: 1.8 }),
      B('button', { text: 'View Curriculum ›', bg: '#FFFFFF', color: '#212B36', radius: 4, align: 'left', fontSize: 15, innerPadding: '10px 18px', padding: '16px 0 0' }),
    ]], { padding: '16px 24px', cardBg: GREEN, radius: 14, innerPadding: '24px 26px' }),
  },
  {
    name: 'Profile note',
    make: () => R([1, 2], [
      [B('image', { src: ph(160, 160, 'Photo'), width: 100, radius: '50%', padding: '0' })],
      [
        B('heading', { html: 'Note from Our Principal', level: 'h3', fontSize: 20, weight: 600, fontFamily: "'Public Sans', Arial, sans-serif", padding: '4px 0 10px' }),
        B('text', { html: 'Your partnership makes our community thrive. Together, we will make this our best year yet!', fontSize: 15 }),
        B('text', { html: '- Elena Vance, Principal', fontSize: 14, color: GREEN, padding: '6px 0 0' }),
      ],
    ], { padding: '56px 24px', borderWidth: 1, borderColor: '#212B36', radius: 14, innerPadding: '32px 24px', gap: 24, valign: 'middle' }),
  },
  {
    name: 'Footer',
    make: () => R([1], [[
      B('social', { bg: 'transparent', color: '#FFFFFF', style: 'filled', size: 36 }),
      B('text', { html: 'You are receiving this newsletter as an Oakridge family member.', color: '#FFFFFF', align: 'center', fontSize: 15, padding: '16px 0 8px' }),
      B('text', { html: '1209 Mountain Road, Albuquerque, NM 87110<br><a href="https://" style="color:#FFFFFF">Unsubscribe</a> or <a href="https://" style="color:#FFFFFF">Update Preferences</a>', color: '#FFFFFF', align: 'center', fontSize: 15 }),
    ]], { bg: GREEN, padding: '36px 24px' }),
  },
  {
    name: 'Unsubscribe footer (Mailchimp)',
    make: () => R([1], [[
      B('text', {
        html: '<span style="color:#696969">*|LIST:ADDRESSLINE|*</span><br><a href="https://inoptics.in" target="_blank" style="color:#1a73e8;text-decoration:underline">https://inoptics.in</a><br><a href="https://inoptics.in/unsubscribe?u=*|UNIQID|*&l=*|LIST:UID|*&c=*|CAMPAIGN_UID|*&m=*|URL:EMAIL|*" target="_blank" style="color:#696969;text-decoration:underline">Unsubscribe (InOptics)</a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="*|UNSUB|*" target="_blank" style="color:#696969;text-decoration:underline">Unsubscribe</a>',
        align: 'center',
        color: '#696969',
        fontSize: 13,
        lineHeight: 1.6,
      }),
    ]], { padding: '20px 24px' }),
  },
  {
    name: 'Unsubscribe footer (InOptics)',
    make: () => R([1], [[
      B('text', {
        html: '<span style="color:#696969">RSD Expositions (InOptics) · A-99 Defence Colony, New Delhi, Delhi 110024</span><br><a href="https://inoptics.in" target="_blank" style="color:#1a73e8;text-decoration:underline">https://inoptics.in</a><br><a href="https://inoptics.in/email-unsubscribe" target="_blank" style="color:#696969;text-decoration:underline">Unsubscribe</a>',
        align: 'center',
        color: '#696969',
        fontSize: 13,
        lineHeight: 1.6,
      }),
    ]], { padding: '20px 24px' }),
  },
];

const mod = (name) => MODULES.find((m) => m.name === name).make();

export function schoolNewsletter() {
  return createTemplate('School Newsletter Email Template', [
    mod('Header'),
    R([1], [[B('image', { src: ph(600, 300, 'Campus photo'), padding: '0' })]], { padding: '0px' }),
    R([1], [[
      B('heading', { html: 'Welcome back, families!', fontSize: 30, align: 'center' }),
      B('text', { html: 'A new term brings new opportunities. Here is everything happening at Oakridge this month, from new programs to upcoming events.', align: 'center', color: '#454F5B' }),
    ]], { padding: '32px 32px 8px' }),
    R([1, 1], [
      [B('image', { src: ph(270, 170, 'Science fair'), radius: 10 }), B('heading', { html: 'Science Fair', level: 'h3', fontSize: 20 }), B('text', { html: 'Projects open to grades 6–12. Registrations close on the 20th.', fontSize: 15 })],
      [B('image', { src: ph(270, 170, 'Sports day'), radius: 10 }), B('heading', { html: 'Sports Day', level: 'h3', fontSize: 20 }), B('text', { html: 'Join us on the main field for a day of friendly competition.', fontSize: 15 })],
    ], { padding: '16px 24px', gap: 24 }),
    mod('Feature card'),
    mod('Profile note'),
    mod('Footer'),
  ], { bg: '#F2F2F2', linkColor: GREEN, buttonBg: GREEN });
}

export function productLaunch() {
  return createTemplate('Product Launch', [
    R([1], [[B('heading', { html: 'Acme', level: 'h3', fontSize: 22, align: 'center', color: '#1D63C9' })]], { padding: '20px 24px' }),
    R([1], [[B('banner', { image: ph(600, 280, 'New product', '1D63C9', 'FFFFFF'), title: 'Meet the all-new Acme One', subtitle: 'Faster, lighter and built for the way you work.', buttonText: 'Shop now' })]], { padding: '0px' }),
    R([1, 1, 1], [
      [B('heading', { html: 'Fast', level: 'h3', fontSize: 18, align: 'center' }), B('text', { html: 'Twice the speed of the previous model.', align: 'center', fontSize: 14 })],
      [B('heading', { html: 'Light', level: 'h3', fontSize: 18, align: 'center' }), B('text', { html: 'Weighs just 900 grams.', align: 'center', fontSize: 14 })],
      [B('heading', { html: 'Durable', level: 'h3', fontSize: 18, align: 'center' }), B('text', { html: 'Two-year warranty included.', align: 'center', fontSize: 14 })],
    ], { padding: '32px 24px' }),
    R([1], [[B('timer', { bg: '#1D63C9' }), B('text', { html: 'Launch offer ends soon.', align: 'center', fontSize: 14 })]], { padding: '8px 24px 32px' }),
    R([1], [[B('social', { bg: '#1D63C9' }), B('text', { html: 'Acme Inc · 100 Market St · <a href="https://">Unsubscribe</a>', align: 'center', fontSize: 13, color: '#637381' })]], { bg: '#F4F6F8', padding: '24px' }),
  ], { bg: '#EEF4FB', buttonBg: '#1D63C9', linkColor: '#1D63C9', headingFont: 'Arial, Helvetica, sans-serif' });
}

export const STARTERS = [
  { name: 'School Newsletter', make: schoolNewsletter },
  { name: 'Product Launch', make: productLaunch },
  { name: 'Blank', make: () => createTemplate('Untitled template') },
];
