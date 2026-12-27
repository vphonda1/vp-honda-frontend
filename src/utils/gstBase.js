// ════════════════════════════════════════════════════════════════════════════
// utils/gstBase.js — 🧾 GST की छोटी बातें: दुकान का नाम-GSTIN, तिमाही, तारीख़, bill नंबर, GSTIN की जाँच 🆕
// ════════════════════════════════════════════════════════════════════════════
// भारी चीज़ें (PDF, Excel, bill का हिसाब) utils/gstReport.js में. जिन पन्नों को सिर्फ़ तिमाही या तारीख़ चाहिए वे यहीं से लें, ताकि जल्दी खुलें.
// ════════════════════════════════════════════════════════════════════════════
const p2 = n => String(n).padStart(2, '0');
const M3 = ['Jan-Mar', 'Apr-Jun', 'Jul-Sep', 'Oct-Dec'], H3 = ['जनवरी से मार्च', 'अप्रैल से जून', 'जुलाई से सितंबर', 'अक्टूबर से दिसंबर'];
export const SHOP = { name: 'V P HONDA', legal: 'VISHNU PRASAD DANGI', gstin: '23BCYPD9538B1ZG', addr: 'Narsinghgarh Road, Parwaliya Sadak, Bhopal, M.P. 462030', phone: '9713394738' };
export const todayIst = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
/** '2026-4' → सारी जानकारी (अक्टूबर से दिसंबर 2026) */
export function quarterOf(k) {
  const [y, n] = k.split('-').map(Number), m = n * 3 - 2, last = new Date(Date.UTC(y, m + 2, 0)).getUTCDate(), fy = n === 1 ? y - 1 : y;
  return { k, from: `${y}-${p2(m)}-01`, to: `${y}-${p2(m + 2)}-${last}`, hi: `${H3[n - 1]} ${y}`, en: `${M3[n - 1]} ${y}`, fq: `Q${n === 1 ? 4 : n - 1} FY ${fy}-${p2((fy + 1) % 100)}`, file: `${M3[n - 1]}_${y}`, months: [0, 1, 2].map(i => `${y}-${p2(m + i)}`) };
}
export const keyOf = d => `${d.slice(0, 4)}-${Math.ceil(+d.slice(5, 7) / 3)}`;
export const before = (k, n = 1) => { let [y, q] = k.split('-').map(Number); for (; n > 0; n--) if (--q < 1) { q = 4; y--; } return `${y}-${q}`; };
/** पन्ना खुलते ही कौन सी तिमाही: नई शुरू हुए 45 दिन न हुए हों तो पिछली (उसी का return भरना है) */
export function firstKey(today = todayIst()) { const k = keyOf(today); return (Date.parse(today) - Date.parse(quarterOf(k).from)) / 864e5 < 45 ? before(k) : k; }
export const dmy = d => (d ? `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : '');

// ── bill नंबर ─────────────────────────────────────────────────────────────────
/** 'VPHY/25-26 001', 'vphy/25-26/001' और '#788' : निशान, space हटाकर एक ही रूप */
export const flatNo = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^0+(?=\d+$)/, '');
export const serial = no => { const m = /^(.*?)(\d+)$/.exec(String(no ?? '').trim()); return m ? [m[1].trim().toUpperCase(), +m[2]] : [String(no ?? '').trim().toUpperCase(), NaN]; };
/** नंबरों की छोटी सूची: '788 से 791, 793' · 'VPHY/25-26 002 से 007' */
export function ranges(nos) {
  const m = new Map(), odd = []; for (const x of nos.map(String)) { const [p, v] = serial(x), q = /(\d+)$/.exec(x); if (!q) { odd.push(x); continue; } (m.get(p) || m.set(p, []).get(p)).push([v, x, q[1]]); }
  return [...[...m.values()].map(l => { l.sort((a, b) => a[0] - b[0]); const g = []; for (const x of l) { const e = g.at(-1); if (e && x[0] <= e[1][0] + 1) e[1] = x; else g.push([x, x]); } return g.map(([a, b], i) => `${i ? a[2] : a[1]}${a[0] === b[0] ? '' : ` से ${b[2]}`}`).join(', '); }), ...odd].join('; ');
}
/** GSTIN का आख़िरी अक्षर बाक़ी 14 से बनता है: ग़लत टाइप पकड़ में आ जाता है */
export function gstinOk(g) { const C = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'; if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(g)) return false; let s = 0; for (let i = 0; i < 14; i++) { const v = C.indexOf(g[i]) * (i % 2 ? 2 : 1); s += Math.floor(v / 36) + (v % 36); } return C[(36 - (s % 36)) % 36] === g[14]; }
export const goodHsn = h => /^(\d{4}|\d{6}|\d{8})$/.test(h);
