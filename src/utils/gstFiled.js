// ════════════════════════════════════════════════════════════════════════════
// utils/gstFiled.js — 🔍 CA से मिली file पढ़ना: GSTR-1, GSTR-3B, GSTR-2B, CA की bill सूची, और MD ऐप का हिसाब 🆕
// ════════════════════════════════════════════════════════════════════════════
// file फ़ोन में ही पढ़ी जाती है, server पर सिर्फ़ उसके आँकड़े जाते हैं.
//   readFiled(file, slot) → { kind, q, fp, gstin, arn, filedOn, draft, data }      slot 'ca' | 'other' (MD ऐप की file)
// GSTR-1 में ग्राहक (B2C) के bill एक-एक नहीं दिखते, सिर्फ़ दर का जोड़. bill नंबर की कतार और HSN सिर्फ़ JSON / Excel में मिलते हैं, PDF में नहीं.
//   r1.data  = { from:'pdf'|'json'|'xlsx', rates:{ '18':{t,i,c,s} } | null, taxed:{t,i,c,s}, nil, b2b:[{no,d,ctin,t,i,c,s,v}], hsn:[{h,pct,q,t,c,s}] | null, hsnT, docs:[{from,to,n,x}] | null, docN }
//   r3b.data = { taxed:{t,i,c,s}, nil, itc:{i,c,s}, net:{i,c,s}, cash:{i,c,s}, late }     chal.data = { cpin, d, exp, i, c, s, int, fee, tot, paid, brn, on } 🆕     r2b.data = { list:[{gstin,name,no,d,t,i,c,s,ok}] }
//   reg.data / other.data = { app, bills:[{no,d,n,t,c,s,i,v,rates:{pct:{t,c,s}}}], hsn:[…], manual }
// ════════════════════════════════════════════════════════════════════════════
import { SHOP, flatNo, keyOf } from './gstBase';

const r2 = n => Math.round((Number(n) || 0) * 100) / 100, N = v => { const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[₹,\s]/g, '')); return Number.isFinite(x) ? x : 0; }, S = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const bad = m => Object.assign(new Error(m), { say: true });
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], GSTIN = /\b\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]\b/;
const qOfFp = fp => (/^\d{6}$/.test(fp || '') ? keyOf(`${fp.slice(2)}-${fp.slice(0, 2)}-01`) : '');
export const normNo = flatNo;
/** 23-11-2026, 23/11/2026, 2026-11-23, 23-Nov-26 या Excel का अंक → 2026-11-23 */
export function dayOf(v) {
  if (v instanceof Date && !Number.isNaN(+v)) return new Date(+v + 330 * 60000).toISOString().slice(0, 10);
  if (typeof v === 'number' && v > 40000 && v < 60000) return new Date(Math.round((Math.floor(v) - 25569) * 864e5)).toISOString().slice(0, 10);
  const s = S(v); let m = /(\d{4})-(\d\d)-(\d\d)/.exec(s); if (m) return m[0];
  m = /(\d{1,2})[-/. ](\d{1,2}|[A-Za-z]{3,9})[-/. ](\d{2,4})/.exec(s); if (!m) return ''; const mo = /^\d/.test(m[2]) ? +m[2] : MON.indexOf(m[2].slice(0, 3).toLowerCase()) + 1; return mo > 0 && mo < 13 ? `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${String(mo).padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
}
const zero = () => ({ t: 0, i: 0, c: 0, s: 0 }), plus = (a, b, k = 1) => { a.t = r2(a.t + k * N(b.t)); a.i = r2(a.i + k * N(b.i)); a.c = r2(a.c + k * N(b.c)); a.s = r2(a.s + k * N(b.s)); return a; };
const addRate = (R, pct, x, k = 1) => plus(R[String(+pct || 0)] = R[String(+pct || 0)] || zero(), x, k);
const pctOf = x => { const p = x.t ? (N(x.i) + N(x.c) + N(x.s)) / x.t * 100 : 0; return [0, 3, 5, 12, 18, 28, 40].reduce((a, b) => (Math.abs(b - p) < Math.abs(a - p) ? b : a), 0); };

// ── 📄 PDF ───────────────────────────────────────────────────────────────────
/** शब्दों की जगह से पंक्तियाँ बनाओ: एक ही ऊँचाई वाले शब्द एक पंक्ति */
export function linesOf({ text, cells }) {
  if (!cells?.length) return String(text || '').split('\n').map(S).filter(Boolean); const rows = [];
  for (const c of [...cells].sort((a, b) => a.p - b.p || b.y - a.y || a.x - b.x)) { const r = rows.at(-1); if (r && r.p === c.p && Math.abs(r.y - c.y) < 3.2) r.l.push(c); else rows.push({ p: c.p, y: c.y, l: [c] }); }
  return rows.map(r => S(r.l.sort((a, b) => a.x - b.x).map(c => c.s).join(' ')));
}
const nums = s => (String(s || '').match(/-?\d[\d,]*\.\d{1,2}(?!\d)/g) || []).map(N);
function periodOf(T) {
  const y = /(?:Financial\s+)?Year\s*[:·-]?\s*(20\d\d)\s*[-–]\s*\d{2}/i.exec(T), p = /(?:Tax\s+period|Period|Month|Quarter)\s*[:·-]?\s*([A-Za-z][^\n]{2,40})/i.exec(T); if (!y || !p) return '';
  const l = [...p[1].toLowerCase().matchAll(/jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/g)].map(m => MON.indexOf(m[0]) + 1); if (!l.length) return ''; const m = l.at(-1); return `${String(m).padStart(2, '0')}${m >= 4 ? y[1] : +y[1] + 1}`;
}
export function parsePdf(pdf) {
  const L = linesOf(pdf), T = L.join('\n'), head = L.slice(0, 40).join('\n'), what = /PMT\s*[-–]?\s*06/i.test(head) && /challan/i.test(head) ? 'chal' : /GSTR\s*-?\s*3B/i.test(head) ? 'r3b' : /GSTR\s*-?\s*2B/i.test(head) ? 'r2b' : /GSTR\s*-?\s*1\b/i.test(head) ? 'r1' : '';
  const base = { fp: periodOf(T), gstin: (GSTIN.exec(T) || [''])[0], arn: (/\bA[A-Z]\d{12}[0-9A-Z]\b/.exec(T) || [''])[0], filedOn: dayOf((/(?:Date\s+of\s+ARN|ARN\s+date)[^\d]{0,24}(\d{2}[/-]\d{2}[/-]\d{4})/i.exec(T) || [])[1] || '') };
  const per = /(?:Tax\s+period|Period)\s*[:·-]?\s*([A-Za-z][^\n]{2,40})/i.exec(T)?.[1] || '', one = !/\(Q|[A-Za-z]\s*[-–]\s*[A-Za-z]/.test(per);      // एक ही महीने की return (तिमाही वाली नहीं)
  base.q = qOfFp(base.fp); base.draft = !base.arn || /\bDRAFT\b|System Generated/i.test(T);
  if (what === 'chal') {
    // GST PMT-06. challan बनना और पैसा जमा होना अलग बातें हैं: नीचे "Paid Challan Information" में BRN, CIN भरे हों तभी जमा मानो
    const row = re => { const l = L.find(x => re.test(x)); return l ? l.replace(re, ' ').split(/\s+/).filter(x => /^(-|\d[\d,]*(\.\d+)?)$/.test(x)).map(N) : []; }, C = row(/^.*CGST\s*\(0005\)/i), G = row(/^.*SGST\s*\(0006\)/i), I = row(/^.*IGST\s*\(0008\)/i), at = L.findIndex(x => /paid\s+challan\s+information/i.test(x)), tail = at >= 0 ? L.slice(at + 1, at + 14).join('\n') : '', got = re => (re.exec(tail)?.[1] || '').trim(), cin = got(/^CIN[ \t:]*([A-Z0-9]{10,20})/im), brn = got(/UTR[ \t:]*([A-Z0-9]{6,24})/i), d = dayOf(/generated\s+on\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i.exec(T)?.[1] || ''), on = dayOf(got(/payment\s+date[ \t:]*(\d{2}\/\d{2}\/\d{4})/i)), k = [0, 1, 2, 3].map(i => r2((C[i] || 0) + (G[i] || 0) + (I[i] || 0))), tot = N(/total\s+amount\s+([\d,]+)/i.exec(T)?.[1]) || r2(k.reduce((a, b) => a + b, 0)); if (!d || !tot) throw bad('challan की तारीख़ या रक़म नहीं पढ़ी गई।');
    const ref = new Date(Date.parse(on || d) - 25 * 864e5).toISOString().slice(0, 10);      // challan अगले महीने की 25 तारीख़ तक पिछले महीने या तिमाही का होता है
    return { kind: 'chal', fp: '', q: keyOf(ref), gstin: (GSTIN.exec(T) || [''])[0], arn: '', filedOn: '', draft: false, data: { from: 'pdf', cpin: /CPIN\s*:?\s*(\d{14})/i.exec(T)?.[1] || '', d, exp: dayOf(/expiry\s+date\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i.exec(T)?.[1] || ''), i: I[0] || 0, c: C[0] || 0, s: G[0] || 0, int: k[1], fee: r2(k[2] + k[3]), tot, paid: cin || brn ? 1 : 0, brn: brn || cin, on } };
  }
  if (what === 'r1') {
    // हर table अपने नंबर से शुरू होती है: "7- Taxable supplies … B2CS (Others)", "12 - HSN-wise summary"
    const at = [], code = /^(4A|4B|4C|5A?|6A|6B|6C|7|8|9A|9B|9C|10|11A|11B|12|13|14|15)\s*(?:\([^)]*\)|,[^-–]*)*\s*[-–]\s*[A-Za-z]/; L.forEach((x, i) => { const m = code.exec(x); if (m) at.push([m[1], i]); else if (/^Total Liability/i.test(x)) at.push(['TL', i]); });
    const sec = c => { const out = []; at.forEach(([k, i], n) => { if (k === c) out.push(L.slice(i, at[n + 1]?.[1] ?? L.length).join('\n')); }); return out; };
    const row = c => sec(c).reduce((a, x) => { const m = /(?:^|\n)\s*Total\b([\s\S]*)/i.exec(x), v = nums(m ? m[1] : x); return plus(a, { t: v[0], i: v[1], c: c.startsWith('5') ? 0 : v[2], s: c.startsWith('5') ? 0 : v[3] }); }, zero());
    if (!at.some(([k]) => k === '7' || k === '4A')) throw bad('यह GSTR-1 लगती है, पर इसकी table पढ़ी नहीं गईं। portal से दोबारा PDF उतारें या JSON डालें।');
    const b2b = row('4A'), taxed = [b2b, row('5'), row('5A'), row('7')].reduce((a, x) => plus(a, x), zero()), n8 = nums((/(?:^|\n)\s*Total\b([\s\S]*)/i.exec(sec('8')[0] || '') || [])[1] || ''), h = row('12'), doc = /Net\s+issued\s+documents\s+([\d,]+)/i.exec(T);
    const amend = r2(['9A', '9C', '10'].flatMap(sec).reduce((a, x) => a + nums(x).reduce((p, v) => p + Math.abs(v), 0), 0));
    return { kind: 'r1', ...base, data: { from: 'pdf', rates: null, taxed, b2bT: b2b.t, nil: r2(n8[0] || 0), b2b: [], hsn: null, hsnT: h.t, docs: null, docN: doc ? N(doc[1]) : null, amend, one } };
  }
  if (what === 'r3b') {
    const cut = (a, b) => { const i = T.search(a); if (i < 0) return ''; const j = T.slice(i + 5).search(b); return j < 0 ? T.slice(i, i + 400) : T.slice(i, i + 5 + j); }, a = nums(cut(/\(a\)\s*Outward\s+taxable/i, /\(b\)\s*Outward/i)), c = nums(cut(/\(c\s*\)\s*Other\s+outward/i, /\(d\)\s*Inward/i)), o = nums(cut(/\(5\)\s*All\s+other\s+ITC/i, /\n\s*\(?B[.)]/i)), n = nums(cut(/Net\s+ITC\s+available/i, /\(?D[.)]/)), six = L.findIndex(x => /^6\.1\b.*payment/i.test(x)), end = L.findIndex((x, i) => i > six && /^\(B\)\s*Reverse/i.test(x)), pay = re => { const l = six < 0 ? '' : L.slice(six, end > six ? end : six + 40).find(x => re.test(x)); return l ? nums(l) : []; }, ca = [/^integrated\b/i, /^central\b/i, /^state\b/i].map(pay), z = ca.map(x => ({ cash: x.at(-3) ?? 0, late: x.at(-1) ?? 0, int: x.at(-2) ?? 0 }));      // आख़िरी तीन खाने: नक़द, ब्याज, late fee
    if (!a.length) throw bad('यह GSTR-3B लगती है, पर table 3.1 पढ़ी नहीं गई। portal से दोबारा PDF उतारें।');
    return { kind: 'r3b', ...base, data: { from: 'pdf', taxed: { t: a[0] || 0, i: a[1] || 0, c: a[2] || 0, s: a[3] || 0 }, nil: c[0] || 0, itc: { i: o[0] || 0, c: o[1] || 0, s: o[2] || 0 }, net: { i: n[0] || 0, c: n[1] || 0, s: n[2] || 0 }, ...(ca.some(x => x.length >= 6) ? { cash: { i: ca[0].length >= 8 ? z[0].cash : 0, c: z[1].cash, s: z[2].cash }, late: r2(z[1].late + z[2].late + z[1].int + z[2].int) } : {}) } };
  }
  if (what === 'r2b') throw bad('GSTR-2B की PDF में सप्लायर के bill नहीं होते। portal से इसकी Excel (Download GSTR-2B Details) डालें।');
  throw bad('यह GST return की PDF नहीं लगती। GSTR-1, GSTR-3B या challan की PDF, JSON या Excel डालें।');
}

// ── { } JSON (portal या CA के software से) ────────────────────────────────────
export function parseJson(o) {
  const d = o?.data?.docdata ? o.data : o?.data && !o.b2cs && !o.hsn ? o.data : o; if (!d || typeof d !== 'object') throw bad('यह JSON पढ़ी नहीं गई।');
  if (d.docdata) { const list = (d.docdata.b2b || []).flatMap(p => (p.inv || []).map(v => ({ gstin: p.ctin, name: S(p.trdnm), no: S(v.inum), d: dayOf(v.dt), t: r2(N(v.txval) || (v.items || []).reduce((a, x) => a + N(x.txval), 0)), i: N(v.igst), c: N(v.cgst), s: N(v.sgst), ok: v.itcavl !== 'N' }))); return { kind: 'r2b', gstin: d.gstin || '', fp: d.rtnprd || '', q: qOfFp(d.rtnprd), data: { from: 'json', list } }; }
  if (!d.gstin || !(d.b2cs || d.b2b || d.hsn || d.doc_issue)) throw bad('यह GSTR-1 की JSON नहीं लगती।');
  const rates = {}, b2b = [], item = x => { const y = x.itm_det || x; return { pct: N(y.rt), t: N(y.txval), i: N(y.iamt), c: N(y.camt), s: N(y.samt) }; };
  const inv = (v, ctin) => { const e = { no: S(v.inum), d: dayOf(v.idt), ctin, v: N(v.val), ...zero() }; for (const it of v.itms || []) { const x = item(it); plus(e, x); addRate(rates, x.pct, x); } b2b.push(e); };
  for (const p of d.b2b || []) for (const v of p.inv || []) inv(v, p.ctin); for (const p of d.b2cl || []) for (const v of p.inv || []) inv(v, '');
  for (const x of d.b2cs || []) addRate(rates, x.rt, { t: x.txval, i: x.iamt, c: x.camt, s: x.samt });
  for (const p of d.cdnr || []) for (const v of p.nt || []) for (const it of v.itms || []) { const x = item(it); addRate(rates, x.pct, x, v.ntty === 'D' ? 1 : -1); }
  const nil = r2((d.nil?.inv || []).reduce((a, x) => a + N(x.expt_amt) + N(x.nil_amt) + N(x.ngsup_amt), 0)), H = [...(d.hsn?.data || []), ...(d.hsn?.hsn_b2b || []), ...(d.hsn?.hsn_b2c || [])];
  const docs = (d.doc_issue?.doc_det || []).filter(x => +x.doc_num === 1 || !x.doc_num).flatMap(x => x.docs || []).map(x => ({ from: S(x.from), to: S(x.to), n: N(x.totnum), x: N(x.cancel) }));
  return { kind: 'r1', gstin: d.gstin, fp: d.fp || '', q: qOfFp(d.fp), draft: null, data: { from: 'json', rates, ...sumR(rates), nil, b2b, hsn: H.length ? H.map(x => ({ h: S(x.hsn_sc), pct: x.rt === undefined ? pctOf({ t: N(x.txval), i: x.iamt, c: x.camt, s: x.samt }) : N(x.rt), q: N(x.qty), t: N(x.txval), c: N(x.camt), s: N(x.samt) })) : null, docs: docs.length ? docs : null, docN: docs.length ? docs.reduce((a, x) => a + x.n - x.x, 0) : null } };
}
/** दर-वार से: GST वाली का जोड़ (0% अलग) */
const sumR = R => ({ taxed: Object.entries(R).filter(([p]) => +p > 0).reduce((a, [, x]) => plus(a, x), zero()) });

// ── 📗 Excel ─────────────────────────────────────────────────────────────────
const COL = { no: /inv(oice)?\.?\s*(no|num|#)|bill\s*(no|num)|voucher\s*(no|num)|vch\s*no|document\s*(no|num)|बिल\s*(नं|क्र)/i, d: /date|तारीख/i, n: /customer|party|receiver|buyer|trade|legal|particular|recipient|ग्राहक|^name/i, t: /taxable/i, c: /cgst|central/i, s: /sgst|state|utgst/i, i: /igst|integrated/i, v: /invoice\s*(value|total|amount)|grand\s*total|bill\s*(value|amount)|total\s*(amount|value)|^total$|कुल/i, pct: /rate|gst\s*%|tax\s*%/i, h: /hsn|sac/i, type: /^type|बिक्री का प्रकार/i };
/** heading कहीं भी हो (ऊपर कंपनी का नाम, दो पंक्ति की heading): सबसे ज़्यादा मेल वाली पंक्ति */
function table(rows, need, extra = {}) {
  let best = null; const C = { ...COL, ...extra };
  for (let r = 0; r < Math.min(rows.length, 30); r++) for (const two of [0, 1]) {
    const a = rows[r] || [], b = two ? rows[r + 1] || [] : [], w = Math.max(a.length, b.length), map = {}; let last = ''; if (two && b.some(x => typeof x === 'number')) continue;
    for (let k = 0; k < w; k++) { const up = S(a[k]) || (two ? last : ''); if (S(a[k])) last = S(a[k]); const t = S(two ? (S(b[k]) || up) : a[k]); if (!t || typeof a[k] === 'number') continue; for (const [n, re] of Object.entries(C)) if (map[n] === undefined && re.test(t) && !(n === 'v' && /taxable|tax\b/i.test(t)) && !(n === 'd' && /filing|due/i.test(t)) && !(n === 'pct' && /applicable/i.test(t))) { map[n] = k; break; } }
    if (need.every(n => map[n] !== undefined)) { const sc = Object.keys(map).length - two * 0.5; if (!best || sc > best.sc) best = { sc, map, from: r + 1 + two }; }
  }
  if (!best) return null; return { ...best, list: rows.slice(best.from).map(x => Object.fromEntries(Object.entries(best.map).map(([n, k]) => [n, (x || [])[k]]))) };
}
/** bill की सूची (CA की register, MD ऐप की Excel): एक bill कई पंक्ति में हो तो जोड़कर एक */
function register(T) {
  const m = new Map(), hsn = new Map(); let cur = '';
  for (const x of T.list) {
    const no = S(x.no); if (no && !/\d/.test(no)) continue; if (/total|जोड़|कुल/i.test(`${no} ${S(x.n)} ${S(x.d)}`) && !dayOf(x.d)) continue; if (no) cur = no; if (!cur) continue;
    let t = N(x.t); const v = N(x.v), e = { c: N(x.c), s: N(x.s), i: N(x.i) }; if (!t && v) t = r2(v - e.c - e.s - e.i); if (!t && !v) continue;
    const k = normNo(cur), b = m.get(k) || { no: cur, d: '', n: '', type: '', v: 0, rates: {}, ...zero() }; if (!m.has(k)) m.set(k, b); b.d = b.d || dayOf(x.d); b.n = b.n || S(x.n).slice(0, 60); b.type = b.type || S(x.type).slice(0, 20);
    const pct = x.pct !== undefined && S(x.pct) !== '' ? (N(x.pct) > 0 && N(x.pct) < 1 ? N(x.pct) * 100 : N(x.pct)) : pctOf({ t, ...e }), row = { t, ...e }; plus(b, row); addRate(b.rates, pct, row); b.v = no && b.v && v !== b.v ? b.v : v || b.v;
    const h = S(x.h).replace(/\.0$/, ''); if (h) { const q = hsn.get(`${h}|${pct}`) || { h, pct, q: 0, t: 0, c: 0, s: 0 }; q.t = r2(q.t + t); q.c = r2(q.c + e.c); q.s = r2(q.s + e.s); hsn.set(`${h}|${pct}`, q); }
  }
  const bills = [...m.values()].map(b => ({ ...b, v: b.v || r2(b.t + b.c + b.s + b.i) })); return { bills, hsn: [...hsn.values()] };
}
/** file किसके GST नंबर की है. ⚠️ GSTR-2B में सप्लायर के और bill सूची में ग्राहक के GSTIN भी होते हैं: उन्हें मालिक का मत समझो */
function ownerOf(tops) {
  const rows = tops.flat().map(r => (r || []).map(S)); if (rows.some(r => r.some(x => x.toUpperCase().includes(SHOP.gstin)))) return SHOP.gstin;
  for (const r of rows) for (const [i, x] of r.entries()) if (/^GSTIN\b/i.test(x) && !/supplier|customer|recipient|receiver|party|buyer|UIN/i.test(x)) { const m = GSTIN.exec(`${x} ${r[i + 1] || ''}`); if (m) return m[0]; } return '';
}
export function parseBook(sheets, slot) {
  const names = Object.keys(sheets), find = re => names.find(n => re.test(n.trim())), g = ownerOf(names.map(n => sheets[n].slice(0, 12)));
  const mil = find(/^milan$/i); if (mil) {
    const rows = sheets[mil], head = (rows[0] || []).map(S), at = n => head.findIndex(h => h.toLowerCase() === n), app = S(rows[1]?.[at('app')]), q = S(rows[1]?.[at('quarter')]), T = table(rows, ['no', 't']); if (!T) throw bad('Milan sheet में bill नहीं मिले।');
    if (/vp\s*honda/i.test(app)) throw bad('यह इसी ऐप की file है। यहाँ MD Automobile ऐप से निकली file डालें।'); return { kind: 'other', gstin: g, q: /^20\d\d-[1-4]$/.test(q) ? q : '', data: { app: app || 'MD Automobile', ...register(T) } };
  }
  // अपनी ही रिपोर्ट CA की मानकर डाल दी तो सब "चढ़ा" दिखेगा, इसलिए ऊपर के नाम से पहचानकर मना करो
  const topText = names.flatMap(n => sheets[n].slice(0, 3)).map(r => (r || []).map(S).join(' ')).join('\n');
  if (/Parts, Accessories & Service Tax Invoices|Invoice Register: Parts & Service/i.test(topText)) throw bad('यह आपकी अपनी "हिसाब" Excel है, CA या MD Automobile की नहीं।'); if (slot === 'ca' && /MD Automobile \(YAKUZA, Mini Metro\)/i.test(topText)) throw bad('यह MD Automobile ऐप की file है, CA की नहीं। इसे "MD Automobile की file" वाले बटन से डालें।');
  const two = names.find(n => sheets[n].slice(0, 12).some(r => (r || []).some(x => /GSTIN\s+of\s+supplier/i.test(S(x))))); if (two) {
    const list = names.filter(n => /^b2b$/i.test(n.trim()) || n === two).slice(0, 1).flatMap(n => { const T = table(sheets[n], ['g', 't'], { g: /GSTIN\s+of\s+supplier/i, ok: /ITC\s+availab/i }); return T ? T.list.filter(x => GSTIN.test(S(x.g))).map(x => ({ gstin: S(x.g), name: S(x.n), no: S(x.no), d: dayOf(x.d), t: N(x.t), i: N(x.i), c: N(x.c), s: N(x.s), ok: !/^no/i.test(S(x.ok)) })) : []; }), per = names.flatMap(n => sheets[n].slice(0, 12)).map(r => (r || []).map(S).join(' ')).join('\n');
    if (!list.length) throw bad('GSTR-2B की file है, पर B2B sheet में कोई bill नहीं मिला।'); const fp = periodOf(per); return { kind: 'r2b', gstin: g, fp, q: qOfFp(fp), data: { from: 'xlsx', list } };
  }
  const cs = find(/^b2cs$/i), hs = names.filter(n => /^hsn/i.test(n.trim())), dc = find(/^docs?$/i), bb = find(/^b2b/i); if (cs || (hs.length && dc)) {
    const rates = {}, b2b = []; let nil = 0; const T = cs && table(sheets[cs], ['t', 'pct']); for (const x of T?.list || []) { const t = N(x.t), p = N(x.pct); if (t) addRate(rates, p, { t, i: 0, c: r2(t * p / 200), s: r2(t * p / 200) }); }
    const Q = bb && table(sheets[bb], ['no', 't']); if (Q) for (const b of register(Q).bills) { b2b.push({ no: b.no, d: b.d, ctin: '', v: b.v, t: b.t, i: 0, c: b.c, s: b.s }); for (const [p, x] of Object.entries(b.rates)) addRate(rates, p, { t: x.t, c: r2(x.t * p / 200), s: r2(x.t * p / 200) }); }
    const ex = find(/^exemp/i); if (ex) for (const r of sheets[ex].slice(1)) if (/intra|inter/i.test(S(r?.[0]))) nil = r2(nil + (r || []).slice(1, 4).reduce((a, v) => a + N(v), 0));
    const hsn = hs.flatMap(n => { const H = table(sheets[n], ['h', 't']); return (H?.list || []).filter(x => /^\d{4,8}$/.test(S(x.h))).map(x => { const y = { t: N(x.t), i: N(x.i), c: N(x.c), s: N(x.s) }; return { h: S(x.h), pct: S(x.pct) !== '' && x.pct !== undefined ? N(x.pct) : pctOf(y), q: 0, t: y.t, c: y.c, s: y.s }; }); });
    const D = dc && table(sheets[dc], ['from', 'to'], { from: /from/i, to: /\bto\b/i, n: /total\s*num/i, x: /cancel/i }), docs = (D?.list || []).filter(x => /\d/.test(S(x.from))).map(x => ({ from: S(x.from), to: S(x.to), n: N(x.n), x: N(x.x) }));
    return { kind: 'r1', gstin: g, q: '', draft: null, data: { from: 'xlsx', rates, ...sumR(rates), nil, b2b, hsn: hsn.length ? hsn : null, docs: docs.length ? docs : null, docN: docs.length ? docs.reduce((a, x) => a + x.n - x.x, 0) : null } };
  }
  const T = names.map(n => table(sheets[n], ['no', 't']) || table(sheets[n], ['no', 'v'])).filter(Boolean).map(t => ({ t, r: register(t) })).filter(x => x.r.bills.length).sort((a, b) => b.t.sc - a.t.sc || b.r.bills.length - a.r.bills.length)[0];
  if (!T) throw bad('इस Excel में bill नंबर और रक़म वाली सूची नहीं मिली।'); const ds = T.r.bills.map(b => b.d).filter(Boolean).map(keyOf), q = [...new Set(ds)].sort((a, b) => ds.filter(x => x === b).length - ds.filter(x => x === a).length)[0] || '';
  return { kind: slot === 'other' ? 'other' : 'reg', gstin: g, q, data: { app: slot === 'other' ? 'MD Automobile' : '', ...T.r } };
}

export async function readFiled(file, slot = 'ca') {
  const buf = await file.arrayBuffer(), b = new Uint8Array(buf.slice(0, 5)), sig = String.fromCharCode(...b); let out;
  if (sig.startsWith('%PDF')) { if (slot === 'other') throw bad('MD ऐप की Excel file डालें, PDF नहीं।'); const p = await (await import('./pdfRead')).readPdf(file); if (!p) throw bad('यह फ़ोटो / scan वाली PDF है। GST portal से उतारी हुई असली PDF या JSON डालें।'); out = parsePdf(p); }
  else {
    let json = ''; if (sig.startsWith('PK')) { const Z = (await import('./xlsmBack')).openZip(buf), j = Z.names().find(n => /\.json$/i.test(n)); if (j) json = await Z.text(j); } else if (/^\s*[{[]/.test(sig.replace(/^\u00ef\u00bb\u00bf/, ''))) json = new TextDecoder().decode(buf);
    if (json) { let o; try { o = JSON.parse(json.replace(/^\ufeff/, '')); } catch { throw bad('JSON file अधूरी है। दोबारा मँगाएँ।'); } out = parseJson(o); }
    else { const X = await import('xlsx'); let wb; try { wb = X.read(buf, { type: 'array', cellDates: false }); } catch { throw bad('यह file पढ़ी नहीं गई। PDF, JSON या Excel डालें।'); } out = parseBook(Object.fromEntries(wb.SheetNames.slice(0, 30).map(n => [n, X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', blankrows: false }).slice(0, 6000)])), slot); }
  }
  if (slot === 'other' && out.kind !== 'other') throw bad('यह CA वाली file लगती है। इसे "CA से मिली file" वाले बटन से डालें।'); if (slot === 'ca' && out.kind === 'other') throw bad('यह MD ऐप की file है। इसे "MD Automobile की file" वाले बटन से डालें।');
  return { fp: '', ...out, name: file.name };
}
