// ════════════════════════════════════════════════════════════════════════════
// utils/msgText.js — 📨 ग्राहक संदेश: { } वाली जगह भरना, SMS गिनना, रिमाइंडर से सही संदेश चुनना 🆕
// ════════════════════════════════════════════════════════════════════════════
// भरने का नियम backend utils/msgTemplates.js वाला ही है (पन्ने पर जो दिखे, वही जाए). दोनों साथ बदलें.
// ════════════════════════════════════════════════════════════════════════════
import { apiFetch } from './apiConfig';
import { longDay, nthHindi } from './reminderText';

export const nk = s => String(s || '').normalize('NFD').replace(/\u093c/g, '').normalize('NFC').trim();
const slot = /\{([^{}\n]{1,24})\}/g;
export const slots = t => [...new Set([...String(t || '').matchAll(slot)].map(m => nk(m[1])))];
export function fill(text, vars = {}) {
  const v = new Map(Object.entries(vars).map(([k, x]) => [nk(k), String(x ?? '').trim()])), val = k => v.get(nk(k)) || '';
  return String(text || '').split('\n').filter((l, i) => !i || slots(l).every(k => val(k))).map(l => l.replace(slot, (_, k) => val(k)).replace(/\(\s*\)/g, '').replace(/ {2,}/g, ' ').replace(/ +([,.!।])/g, '$1').trimEnd()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
/** v.d = 'YYYY-MM-DD' → {तारीख़} */
export const varsOf = v => { const o = { ...v }; if (o.d) o['तारीख़'] = longDay(o.d); delete o.d; return o; };
const GSM = /^[A-Za-z0-9 \r\n@£$¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ!"#¤%&'()*+,\-./:;<=>?¡ÄÖÑÜ§¿äöñüà^{}\\[~\]|€]*$/;
export const isGsm = t => GSM.test(String(t || ''));
export const smsParts = t => { const s = String(t || ''), g = GSM.test(s), n = g ? s.length + (s.match(/[\^{}\\[~\]|€]/g) || []).length : s.length; return !n ? 0 : g ? (n <= 160 ? 1 : Math.ceil(n / 153)) : n <= 70 ? 1 : Math.ceil(n / 67); };
/** भरने के बाद SMS क़रीब कितना लंबा होगा (हर जगह में औसत 12 अक्षर) */
export const smsGuess = t => smsParts(String(t || '').replace(slot, 'xxxxxxxxxxxx'));
export const FOOT = '\n\n📍 *V P HONDA*\nनरसिंहगढ़ रोड, परवलिया सड़क, भोपाल\n📞 9713394738';
export const waUrl = (p, text) => `https://wa.me/91${p}?text=${encodeURIComponent(text.includes('9713394738') ? text : text + FOOT)}`;
export const nice = s => (/[\u0900-\u097F]/.test(s || '') ? String(s).trim() : String(s || '').replace(/^\d+\s*/, '').trim().toLowerCase().replace(/(^|[\s.])([a-z])/g, (_, a, b) => a + b.toUpperCase()));
export const carOf = v => String(v || '').replace(/[-\s]*OBD\s*2?B?/i, '').replace(/\s+/g, ' ').trim().slice(0, 28);

/** सारे template, 2 मिनट याद */
let memo = null;
export const loadTexts = fresh => { if (!fresh && memo && Date.now() - memo.at < 120000) return memo.p; const p = apiFetch('/api/msg/texts'); memo = { at: Date.now(), p }; p.catch(() => { memo = null; }); return p; };
export const dropTexts = () => { memo = null; };

/** रिमाइंडर → { t: कौन सा संदेश, v: भरने की बातें, k: वही पहचान जो "अपने-आप" में है (ताकि दो बार न जाए) } */
export function msgOf(r) {
  const reg = /^[A-Z]{2}\d/.test(r.regNo || '') ? r.regNo : '', d = r.daysRemaining, v = { 'गाड़ी': carOf(r.vehicle), 'नंबर': reg, d: r.dueDate || '' }, due = r.dueDate, id = r.id;
  if (r.type === 'service') return r.lapsed ? { t: 'recall', v } : { t: d < 0 ? 'svclate' : 'svcdue', v: { ...v, 'सर्विस': nthHindi(r.serviceNo) }, k: due ? `svc:${id}:${due}:${d < 0 ? 'b' : 'a'}` : '' };
  if (r.type === 'insurance-renewal') return { t: 'ins', v, k: d > 3 && d <= 15 ? `ins:${id}:${due}:a` : d >= 0 && d <= 3 ? `ins:${id}:${due}:b` : '' };
  if (r.type === 'payment') return { t: d < 0 ? 'duelate' : 'due', v: { ...v, 'रक़म': r.amount ? `₹${Number(r.amount).toLocaleString('en-IN')}` : '' }, k: d === 0 ? `due:${id}:${due}:0` : '' };
  if (r.need === 'ins' || r.type === 'insurance') return { t: 'docs', v: { ...v, 'बात': 'आधार, PAN, फ़ोटो, नॉमिनी का नाम और जन्म तारीख़' } };
  if (r.type === 'booking') return { t: 'book', v };
  if (r.source === 'quote') return { t: r.callCount || d <= -5 ? 'quote2' : 'quote', v };
  if (r.source === 'lead') return { t: 'visit', v: { ...v, 'गाड़ी': carOf(r.vehicle) || 'नई Honda' } };
  if (r.after) return { t: 'after', v: { ...v, d: r.after } };
  return { t: 'notice', v };
}
/** 🆕 दूसरा नंबर किसका है, शब्दों में: { who, whoN, rel } */
export const whoSay = y => (!y.who ? 'पता नहीं' : y.who === 'self' ? 'ख़ुद का' : y.who === 'bad' ? 'ग़लत नंबर' : `${y.who === 'nom' ? 'नॉमिनी' : y.who === 'fam' ? 'परिवार' : 'कोई और'}${y.whoN || y.rel ? `: ${[nice(y.whoN), y.rel && `(${y.rel})`].filter(Boolean).join(' ')}` : ''}`);
