import { FaEnvelope, FaFacebookF, FaGlobe, FaGoogle, FaInstagram, FaLink, FaLinkedinIn, FaPhoneAlt, FaPinterestP, FaRedditAlien, FaSnapchatGhost, FaTelegramPlane, FaTiktok, FaVimeoV, FaWhatsapp, FaYelp, FaYoutube } from 'react-icons/fa';
import { FaLocationDot, FaThreads, FaXTwitter } from 'react-icons/fa6';
import { SOCIAL_BRANDS } from './render.js';

const ICONS = {
  facebook: [FaFacebookF, 'Facebook', 'https://www.facebook.com/inopticsonoptics'], x: [FaXTwitter, 'X (Twitter)', 'https://x.com/in_inoptics'], linkedin: [FaLinkedinIn, 'LinkedIn', 'https://www.linkedin.com/company/inoptics'],
  instagram: [FaInstagram, 'Instagram', 'https://www.instagram.com/inoptic99/'], youtube: [FaYoutube, 'YouTube', 'https://www.youtube.com/channel/UCZzX2F7ztBatHyOkZo2cmQw'], tiktok: [FaTiktok, 'TikTok', 'https://tiktok.com/'],
  pinterest: [FaPinterestP, 'Pinterest', 'https://pinterest.com/'], whatsapp: [FaWhatsapp, 'WhatsApp', 'https://wa.me/'], website: [FaGlobe, 'Website', 'https://'],
  email: [FaEnvelope, 'Email', 'mailto:'], google: [FaGoogle, 'Google', 'https://g.page/'], location: [FaLocationDot, 'Location', 'https://maps.google.com/'],
  phone: [FaPhoneAlt, 'Phone', 'tel:'], reddit: [FaRedditAlien, 'Reddit', 'https://reddit.com/'], telegram: [FaTelegramPlane, 'Telegram', 'https://t.me/'],
  vimeo: [FaVimeoV, 'Vimeo', 'https://vimeo.com/'], yelp: [FaYelp, 'Yelp', 'https://yelp.com/'], link: [FaLink, 'Link', 'https://'],
  threads: [FaThreads, 'Threads', 'https://threads.net/'], snapchat: [FaSnapchatGhost, 'Snapchat', 'https://snapchat.com/'],
};

export const SOCIAL_META = Object.fromEntries(Object.entries(ICONS).map(([k, [Icon, label, url]]) => [k, { Icon, label, url, brand: SOCIAL_BRANDS[k] }]));
