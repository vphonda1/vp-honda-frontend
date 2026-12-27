// ════════════════════════════════════════════════════════════════════════════
// utils/bankRead.js — 🏦 बैंक स्टेटमेंट पढ़ना (Excel, CSV, PDF): महीने-वार जमा, निकासी, नक़द जमा, बाक़ी रक़म 🆕
// ════════════════════════════════════════════════════════════════════════════
// file फ़ोन में ही पढ़ी जाती है. server पर सिर्फ़ जोड़ जाते हैं: पूरा खाता नंबर कभी नहीं, बस आख़िरी 4 अंक.
//   readBank(file) → { acc, from, to, open, close, n, cr, dr, months:[{m,cr,dr,cash,n,end}], kinds:{…}, big:[{d,t,cr,dr}], bad }
// जाँच: हर पंक्ति पर पिछली बाक़ी रक़म + जमा − निकासी = अगली बाक़ी रक़म. bad = जितनी पंक्तियों पर यह नहीं मिला.
// ════════════════════════════════════════════════════════════════════════════
import { dayOf } from './gstFiled';

const r2 = n => Math.round((Number(n) || 0) * 100) / 100, S = v => String(v ?? '').replace(/\s+/g, ' ').trim(), bad = m => Object.assign(new Error(m), { say: true });
const AMT = /^[₹\s]*-?\(?\d[\d,]*(?:\.\d{1,2})?\)?\s*(?:cr|dr)?\.?$/i, N = v => { if (typeof v === 'number') return v; const s = S(v); if (!AMT.test(s)) return 0; const x = parseFloat(s.replace(/[^\d.]/g, '')); return Number.isFinite(x) ? (/dr\.?$/i.test(s) || /^[₹\s]*-|\(/.test(s) ? -x : x) : 0; };
export const KINDS = [['cash', 'नक़द जमा / निकासी', /\bcash\b|\bcdm\b|\bcam\b|atm\s*(wdl|cash)|\batw\b|नकद/i], ['int', 'बैंक का ब्याज', /credit\s*interest|int(erest)?\.?\s*(paid|credit|cr\b|pd)|sbint/i], ['chg', 'बैंक charge', /charge|\bchrg|\bsms\b|\bamc\b|min(imum)?\s*bal|commission|penal/i], ['loan', 'लोन / EMI', /\bemi\b|\bloan\b|\bnach\b|\bach\b|\becs\b/i], ['chq', 'cheque', /\bch(e)?q(ue)?\b|clearing|\bclg\b/i], ['upi', 'UPI / QR', /upi|paytm|phonepe|gpay|google\s*pay|bharatpe|\bqr\b/i], ['trf', 'NEFT / IMPS / RTGS / transfer', /neft|imps|rtgs|\binb\b|transfer|\btrf\b|\btfr\b/i]];
const kindOf = t => (KINDS.find(([, , re]) => re.test(t)) || ['oth'])[0];

/** list = [{d,t,cr,dr,bal}] किसी भी क्रम में → जाँचा हुआ सार */
export function summary(list, acc = '') {
  const l = list.filter(x => x.d && (x.cr || x.dr)); if (!l.length) throw bad('इस file में लेन-देन की सूची नहीं मिली।');
  const miss = a => a.reduce((n, x, i) => n + (i && x.bal !== null && a[i - 1].bal !== null && Math.abs(a[i - 1].bal + x.cr - x.dr - x.bal) > 0.05 ? 1 : 0), 0), rev = [...l].reverse(), up = miss(l), dn = miss(rev), a = dn < up || (dn === up && l[0].d > l.at(-1).d) ? rev : l, M = new Map(), K = {};
  for (const x of a) { const m = x.d.slice(0, 7), g = M.get(m) || { m, cr: 0, dr: 0, cash: 0, n: 0, end: null }, k = kindOf(x.t); g.cr = r2(g.cr + x.cr); g.dr = r2(g.dr + x.dr); g.n++; if (k === 'cash') g.cash = r2(g.cash + x.cr); if (x.bal !== null) g.end = r2(x.bal); M.set(m, g); const q = K[k] || (K[k] = { cr: 0, dr: 0, n: 0 }); q.cr = r2(q.cr + x.cr); q.dr = r2(q.dr + x.dr); q.n++; }
  const f = a[0], z = a.at(-1), t = k => r2(a.reduce((s, x) => s + x[k], 0));
  return { acc, from: a.reduce((m, x) => (x.d < m ? x.d : m), f.d), to: a.reduce((m, x) => (x.d > m ? x.d : m), z.d), open: f.bal === null ? null : r2(f.bal - f.cr + f.dr), close: z.bal === null ? null : r2(z.bal), n: a.length, cr: t('cr'), dr: t('dr'), months: [...M.values()].sort((p, q) => (p.m < q.m ? -1 : 1)), kinds: K, big: a.filter(x => x.cr >= 50000 || x.dr >= 50000).sort((p, q) => Math.max(q.cr, q.dr) - Math.max(p.cr, p.dr)).slice(0, 40).map(x => ({ d: x.d, t: x.t.replace(/\d{7,}/g, s => `…${s.slice(-4)}`).slice(0, 60), cr: x.cr, dr: x.dr })), bad: miss(a), noBal: a.every(x => x.bal === null) };
}
const last4 = txt => { const m = /(?:account|a\/?c|खाता)\s*(?:no|number|num|नं)?\.?\s*[:\-]?\s*[_'"]*([X*x\d][X*x\d\s-]{6,22}\d)/i.exec(txt); return m ? m[1].replace(/\D/g, '').slice(-4) : ''; };

// ── 📗 Excel / CSV ──
const H = { ty: /^(type|dr\s*\/\s*cr|cr\s*\/\s*dr|txn\s*type)$/i, w: /withdraw|debit|^dr\b|paid\s*out|निकासी/i, c: /deposit|credit|^cr\b|paid\s*in|जमा/i, b: /balance|शेष|बाक़ी/i, d: /date|तारीख/i, t: /narration|description|particular|remark|detail|विवरण/i, a: /^(transaction\s*)?amount/i };
export function parseSheet(rows) {
  let best = null; for (let r = 0; r < Math.min(rows.length, 60); r++) { const map = {}; (rows[r] || []).forEach((v, k) => { const s = S(v); if (!s || s.length > 40 || typeof v === 'number') return; for (const [n, re] of Object.entries(H)) if (map[n] === undefined && re.test(s)) { map[n] = k; break; } }); if (map.d !== undefined && ((map.w !== undefined && map.c !== undefined) || (map.a !== undefined && map.ty !== undefined))) { best = { r, map }; break; } }
  if (!best) return null; const { r, map: m } = best, out = [];
  for (const x of rows.slice(r + 1)) { const d = dayOf(x?.[m.d]); let cr = 0, dr = 0; if (m.w !== undefined && m.c !== undefined) { cr = Math.abs(N(x?.[m.c])); dr = Math.abs(N(x?.[m.w])); } else { const a = Math.abs(N(x?.[m.a])); if (/^\s*(cr|c|credit|deposit)/i.test(S(x?.[m.ty]))) cr = a; else dr = a; }
    if (!d) { if (out.length && !cr && !dr && S(x?.[m.t])) out.at(-1).t += ` ${S(x[m.t])}`; continue; } const b = m.b === undefined || S(x[m.b]) === '' ? null : N(x[m.b]); out.push({ d, t: S(x[m.t]), cr: r2(cr), dr: r2(dr), bal: b }); }
  return { list: out, acc: last4(rows.slice(0, r).map(x => (x || []).map(S).join(' ')).join('\n')) };
}

// ── 📄 PDF: हर पंक्ति = तारीख़ … रक़म … बाक़ी. जमा है या निकासी, यह बाक़ी रक़म के फ़र्क़ से तय होता है ──
export function parsePdfBank({ cells = [] }) {
  const L = []; for (const c of [...cells].sort((a, b) => a.p - b.p || b.y - a.y || a.x - b.x)) { const e = L.at(-1); if (e && e.p === c.p && Math.abs(e.y - c.y) < 3.2) e.l.push(c); else L.push({ p: c.p, y: c.y, l: [c] }); }
  const D = /^(\d{1,2}[-/. ](?:\d{1,2}|[A-Za-z]{3,9})[-/. ]\d{2,4})/, MONEY = /^[₹\s]*-?\d[\d,]*\.\d{2}\s*(?:cr|dr)?\.?$/i, list = [], odd = []; let open = null, X = null; const text = L.map(x => x.l.sort((a, b) => a.x - b.x).map(c => c.s).join(' ')).join('\n');
  for (const { l, p: pg, y } of L) {
    const s = S(l.map(c => c.s).join(' ')), hw = l.find(c => H.w.test(S(c.s))), hc = l.find(c => H.c.test(S(c.s)) && c !== hw); if (hw && hc && /balance/i.test(s)) { X = { w: hw.x + (hw.w || 0) / 2, c: hc.x + (hc.w || 0) / 2 }; continue; }
    const money = l.filter(c => MONEY.test(S(c.s))); if (/opening\s*balance|brought\s*forward|\bb\/f\b/i.test(s) && money.length && open === null) { open = N(money.at(-1).s); continue; }
    const m = D.exec(s); if (!m || !dayOf(m[1]) || money.length < 2) { if (!money.length && s && !/page|statement|balance as/i.test(s)) odd.push({ pg, y, s }); continue; }
    const nz = money.slice(0, -1).filter(c => Math.abs(N(c.s)) > 0), a = nz.at(-1); if (!a) continue; const mid = a.x + (a.w || 0) / 2;
    list.push({ pg, y, d: dayOf(m[1]), t: S(l.filter(c => !money.includes(c)).map(c => c.s).join(' ').replace(D, '')), amt: Math.abs(N(a.s)), bal: N(money.at(-1).s), side: X ? (Math.abs(mid - X.w) <= Math.abs(mid - X.c) ? 'w' : 'c') : '' });
  }
  // विवरण दो पंक्ति में हो तो जिस लेन-देन के सबसे पास है उसी का
  for (const o of odd) { const c = list.filter(x => x.pg === o.pg && Math.abs(x.y - o.y) < 32).sort((a, b) => Math.abs(a.y - o.y) - Math.abs(b.y - o.y))[0]; if (c && c.t.length < 200) c.t += ` ${o.s}`; }
  if (list.length < 2) return { list: [], acc: '' }; const near = (p, q) => Math.abs(p - q) < 0.02, ok = a => a.reduce((n, x, i) => n + (i && (near(a[i - 1].bal + x.amt, x.bal) || near(a[i - 1].bal - x.amt, x.bal)) ? 1 : 0), 0), rev = [...list].reverse(), l = ok(rev) > ok(list) ? rev : list;
  return { acc: last4(text), list: l.map((x, i) => { const p = i ? l[i - 1].bal : open, up = p !== null && near(p + x.amt, x.bal), dn = p !== null && near(p - x.amt, x.bal), cr = up ? true : dn ? false : x.side === 'c'; return { d: x.d, t: S(x.t), cr: cr ? x.amt : 0, dr: cr ? 0 : x.amt, bal: x.bal }; }) };
}

export async function readBank(file) {
  const buf = await file.arrayBuffer(), sig = String.fromCharCode(...new Uint8Array(buf.slice(0, 5))); let o = null;
  if (sig.startsWith('%PDF')) { const p = await (await import('./pdfRead')).readPdf(file); if (!p) throw bad('यह फ़ोटो / scan वाली PDF है। बैंक के ऐप या net banking से उतारी Excel या असली PDF डालें।'); o = parsePdfBank(p); }
  else { const X = await import('xlsx'); let wb; try { wb = X.read(buf, { type: 'array', cellDates: false }); } catch { throw bad('यह file पढ़ी नहीं गई। बैंक की Excel, CSV या PDF डालें।'); } for (const n of wb.SheetNames.slice(0, 5)) { o = parseSheet(X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', blankrows: false }).slice(0, 20000)); if (o) break; } }
  if (!o?.list.length) throw bad('इस file में तारीख़, जमा, निकासी वाली सूची नहीं मिली। बैंक से Excel में स्टेटमेंट उतारकर डालें।');
  return summary(o.list, o.acc);
}
