// ════════════════════════════════════════════════════════════════════════════
// utils/perms.js — 🔐 इस कर्मचारी को कौन से हिस्से दिखें 🆕
// ════════════════════════════════════════════════════════════════════════════
// सूची सर्वर से आती है (login पर, और ऐप खुलने पर /api/auth/me): backend utils/perms.js. यहाँ से सिर्फ़ मेनू और पन्ने छिपते हैं;
// असली ताला सर्वर पर है. मालिक के लिए सब खुला. सूची अभी आई न हो तो भी मेनू पूरा दिखता है (सर्वर फिर भी रोकता है).
// बदलना: Reports → सेटिंग्स → "किसको क्या दिखे" (components/PermsBox.jsx)
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
import { isOwner } from './owner';

const KEY = 'vpPerms';
export const getPerms = () => { try { const l = JSON.parse(localStorage.getItem(KEY) || 'null'); return Array.isArray(l) ? l : null; } catch { return null; } };
export function savePerms(l) { try { const was = localStorage.getItem(KEY), now = Array.isArray(l) ? JSON.stringify([...l].sort()) : null; if (was === now) return; if (now) localStorage.setItem(KEY, now); else localStorage.removeItem(KEY); window.dispatchEvent(new Event('vp-perms')); } catch { /* */ } }
/** इनमें से कोई एक हक़ है? */
export const can = (...keys) => { if (!keys.length || isOwner()) return true; const l = getPerms(); return !l || keys.some(k => l.includes(k)); };

/** पन्ना → इनमें से कोई एक चाहिए. जो यहाँ नहीं वह सबके लिए (Dashboard, चैट, छुट्टी, SOP, Price List, Calendar, मदद…) */
const PAGES = [
  [/^\/customers/, ['customers']], [/^\/(customer-profile|customer-service-profile)\//, ['customers', 'service']], [/^\/birthdays/, ['customers', 'msg']],
  [/^\/(sale-form|veh-dashboard|gate-pass)/, ['sale']], [/^\/vehicle-stock/, ['sale', 'enquiry', 'service']], [/^\/(service-form|job-cards)/, ['service']], [/^\/pickup-drop/, ['service', 'customers']],
  [/^\/demand-form/, ['parts', 'service', 'customers', 'sale', 'capp']], [/^\/parts-form|^\/accessory-form/, ['parts', 'bills']], [/^\/parts/, ['parts', 'service', 'sale', 'bills']], [/^\/(payments|received-payments)/, ['money']], [/^\/(rto|ew)(\/|$|\?)/, ['legal']],
  [/^\/visitors/, ['enquiry', 'capp', 'customers']], [/^\/visit-form/, ['capp', 'customers', 'sale', 'enquiry', 'msg', 'service']], [/^\/quotation/, ['enquiry']], [/^\/documents/, ['docs']], [/^\/(invoice-management|invoice)(\/|$|\?)/, ['bills', 'service', 'money', 'sale', 'parts']],
  [/^\/data-import/, ['bills', 'parts']], [/^\/cust-app/, ['capp']], [/^\/reminders\?v=list/, ['msg', 'customers']],
];
export const pageOk = path => { const p = PAGES.find(([re]) => re.test(path)); return !p || can(...p[1]); };
/** सूची बदले तो पन्ना ख़ुद ताज़ा */
export function usePerms() { const [, n] = useState(0); useEffect(() => { const f = () => n(x => x + 1); window.addEventListener('vp-perms', f); return () => window.removeEventListener('vp-perms', f); }, []); return pageOk; }
