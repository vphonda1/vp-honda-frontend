// ════════════════════════════════════════════════════════════════════════════
// utils/bankRead.js — 🏦 बैंक स्टेटमेंट पढ़ना (Excel, CSV, PDF): महीने-वार जमा, निकासी, नक़द जमा, बाक़ी रक़म 🆕
// ════════════════════════════════════════════════════════════════════════════
// file फ़ोन में ही पढ़ी जाती है. असली file मालिक के ताले में रखना: utils/docIn.js
//   openBank(file)            → { list, acc, type, bank, det:{ no, ifsc, br, rate, lim, lk } }   खाता नंबर, IFSC, ब्याज दर भी; कई साल की file चलती है 🆕
//   bankYears(o)              → [{ fy, data }]  हर वित्तीय साल का अलग सार 🆕
//   readBank(file, {from,to}) → { acc, bank, type, from, to, open, close, n, cr, dr, months:[{m,cr,dr,cash,n,end}], tx, big:[{d,t,cr,dr}], bad, cut }
// tx = हर लेन-देन का दिन, रक़म, किस्म (छोटे रूप में, utils/bankMatch.js): अपने खातों के बीच का पैसा इसी से पहचाना जाता है
// जाँच: हर पंक्ति पर पिछली बाक़ी रक़म + जमा − निकासी = अगली बाक़ी रक़म. bad = जितनी पंक्तियों पर यह नहीं मिला.
// ════════════════════════════════════════════════════════════════════════════
import { dayOf } from './gstFiled';
import { pack } from './bankMatch';

const r2 = n => Math.round((Number(n) || 0) * 100) / 100, S = v => String(v ?? '').replace(/\s+/g, ' ').trim(), bad = m => Object.assign(new Error(m), { say: true });
const AMT = /^[₹\s]*-?\(?\d[\d,]*(?:\.\d{1,2})?\)?\s*(?:cr|dr)?\.?$/i, N = v => { if (typeof v === 'number') return v; const s = S(v); if (!AMT.test(s)) return 0; const x = parseFloat(s.replace(/[^\d.]/g, '')); return Number.isFinite(x) ? (/dr\.?$/i.test(s) || /^[₹\s]*-|\(/.test(s) ? -x : x) : 0; };
const KINDS = [['pen', 'पेंशन', /\bpension\b|\bsparsh\b|\bpcda\b/i], ['cash', 'नक़द जमा / निकासी', /\bcash\b|\bcdm\b|\bcam\b|atm\s*(wdl|cash)|\batw\b|नकद/i], ['int', 'ब्याज', /interest|\bint\.?\s*(paid|credit|cr\b|pd|coll|chg|debit|recov)|sbint/i], ['chg', 'बैंक charge', /charge|\bchrg|\bsms\b|\bamc\b|min(imum)?\s*bal|commission|penal/i], ['loan', 'लोन / EMI', /\bemi\b|\bloan\b|\bnach\b|\bach\b|\becs\b|bajaj\s*fin/i], ['chq', 'cheque', /\bch(e)?q(ue)?\b|clearing|\bclg\b/i], ['upi', 'UPI / QR', /upi|paytm|phonepe|gpay|google\s*pay|bharatpe|\bqr\b/i], ['trf', 'NEFT / IMPS / RTGS / transfer', /neft|imps|rtgs|\binb\b|transfer|\btrf\b|\btfr\b/i]];
const SELF = /vishnu|dangi|v\s*p\s*honda|vphonda|md\s*auto|vishesh\s*fin|\bself\b|own\s*a\/?c/i;      // अपने नाम का लेन-देन
const kindOf = t => (KINDS.find(([, , re]) => re.test(t)) || ['oth'])[0];

/** list = [{d,t,cr,dr,bal}] किसी भी क्रम में → जाँचा हुआ सार */
export function summary(list, acc = '', { from = '', to = '', type = '', bank = '' } = {}) {
  const every = list.filter(x => x.d && (x.cr || x.dr)); if (!every.length) throw bad('इस file में लेन-देन की सूची नहीं मिली।');
  const l = every.filter(x => (!from || x.d >= from) && (!to || x.d <= to)); if (!l.length) throw bad(`यह ${every.map(x => x.d).sort()[0].split('-').reverse().join('-')} से ${every.map(x => x.d).sort().at(-1).split('-').reverse().join('-')} का स्टेटमेंट है, इस साल का नहीं। ऊपर से सही साल चुनें।`);
  const miss = a => a.reduce((n, x, i) => n + (i && x.bal !== null && a[i - 1].bal !== null && Math.abs(a[i - 1].bal + x.cr - x.dr - x.bal) > 0.05 ? 1 : 0), 0), rev = [...l].reverse(), up = miss(l), dn = miss(rev), a = dn < up || (dn === up && l[0].d > l.at(-1).d) ? rev : l, M = new Map();
  // OD के स्टेटमेंट में कुछ बैंक "बाक़ी" को बिना minus के लिखते हैं (जितना उधार लिया): तब जमा से वह घटती है. उसे उधार (minus) में बदलो
  const neg = a.map(x => ({ ...x, bal: x.bal === null ? null : -x.bal })); let flip = false; if (miss(a) > a.length * 0.3 && miss(neg) < miss(a) * 0.3) { a.forEach(x => { if (x.bal !== null) x.bal = -x.bal; }); flip = true; }
  for (const x of a) { x.k = kindOf(x.t); if (x.k === 'pen' && (!x.cr || /atal\s*pension|yojana/i.test(x.t))) x.k = 'oth'; x.self = SELF.test(x.t); const m = x.d.slice(0, 7), g = M.get(m) || { m, cr: 0, dr: 0, cash: 0, n: 0, end: null }, k = x.k; g.cr = r2(g.cr + x.cr); g.dr = r2(g.dr + x.dr); g.n++; if (k === 'cash') g.cash = r2(g.cash + x.cr); if (x.bal !== null) g.end = r2(x.bal); M.set(m, g); }
  const f = a[0], z = a.at(-1), t = k => r2(a.reduce((s, x) => s + x[k], 0));
  return { acc, bank, type: type || (flip || (z.bal !== null && a.filter(x => x.bal < 0).length > a.length / 2) ? 'od' : ''), cut: every.length - l.length, from: a.reduce((m, x) => (x.d < m ? x.d : m), f.d), to: a.reduce((m, x) => (x.d > m ? x.d : m), z.d), open: f.bal === null ? null : r2(f.bal - f.cr + f.dr), close: z.bal === null ? null : r2(z.bal), n: a.length, cr: t('cr'), dr: t('dr'), months: [...M.values()].sort((p, q) => (p.m < q.m ? -1 : 1)), tx: pack(a), big: a.filter(x => x.cr >= 50000 || x.dr >= 50000).sort((p, q) => Math.max(q.cr, q.dr) - Math.max(p.cr, p.dr)).slice(0, 40).map(x => ({ d: x.d, t: x.t.replace(/\d{7,}/g, s => `…${s.slice(-4)}`).slice(0, 60), cr: x.cr, dr: x.dr })), bad: miss(a), noBal: a.every(x => x.bal === null) };
}
/** ऊपर के शब्दों से खाते का प्रकार. पक्का न हो तो ख़ाली: मालिक चुनेंगे. SBI हर खाते पर "Drawing Power : 0.00" छापता है, इसलिए वह 0 हो तो OD नहीं */
const DESC = /(?:account|a\/?c)\s*(?:description|type|variant|category)|scheme|product/i, KIND = { od: /over\s*draft|\bod\b|cash\s*credit|\bcc(?:od)?\b|flexi|\be-?dfs\b|\babl\b|bajaj\s*fin/i, loan: /home\s*loan|hous(?:e|ing)\s*loan|term\s*loan|personal\s*loan|xpress\s*credit|loan\s*(?:a\/?c|account)|\btl\b/i, sav: /saving|\bsb\b|\bsbchq/i, cur: /current\s*(?:a\/?c|account|deposit)|\bca[-\s]|curr\.?\s*a\/?c/i };
const kindIn = s => Object.keys(KIND).find(k => KIND[k].test(s)) || '';
const typeOf = t => { const l = t.split('\n').find(x => DESC.test(x)), d = l ? l.slice(l.search(DESC)).replace(DESC, '') : ''; return (d && (kindIn(d) || (/current|\bca\b/i.test(d) ? 'cur' : ''))) || kindIn(t.replace(/drawing\s*power\W*[\d.,]*/gi, m => (/[1-9]/.test(m) ? ' overdraft ' : ' '))); };
const BANKS = [['Axis', /axis|utib0?/i], ['SBI', /state\s*bank|\bsbi\b|sbin0|yono/i], ['Bajaj', /bajaj/i], ['HDFC', /hdfc/i], ['ICICI', /icici|\bicic0/i], ['PNB', /punjab\s*national|\bpunb0/i], ['BOB', /bank\s*of\s*baroda|\bbarb0/i], ['Union', /union\s*bank|\bubin0/i], ['BOI', /bank\s*of\s*india|\bbkid0/i], ['Kotak', /kotak|\bkkbk0/i], ['Canara', /canara|\bcnrb0/i], ['Central', /central\s*bank|\bcbin0/i]];
/** सबसे पहले जिस बैंक का नाम आए (नीचे लेन-देन में दूसरे बैंकों के नाम भी होते हैं) */
const bankOf = t => BANKS.map(([n, re]) => [n, String(t || '').search(re)]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1])[0]?.[0] || '';
const last4 = txt => { const m = /(?:account|a\/?c|खाता|loan)\s*(?:account|a\/?c)?\s*(?:no|number|num|नं)?\.?\s*[:\-]?\s*[_'"]*([X*x\d][X*x\d\s-]{6,22}\d)/i.exec(txt); return m ? m[1].replace(/\D/g, '').slice(-4) : ''; };

/** 🆕 ऊपर लिखी बातें: पूरा खाता नंबर, IFSC, शाखा, ब्याज दर, limit, लोन की किस्म. न मिले तो ख़ाली */
export function detailOf(txt) {
  const t = String(txt || ''), one = re => (re.exec(t) || [])[1] || '', a = /(?:account|a\/?c|खाता|loan)\s*(?:account|a\/?c)?\s*(?:no|number|num|नं)\.?\s*[:\-]?\s*[_'"]*([A-Z0-9*][A-Z0-9*\s-]{6,24}\d)/i.exec(t) || /STATEMENT\s+OF\s+ACCOUNT\s+FOR\s+([A-Z0-9]{8,24})/i.exec(t), raw = (a ? a[1] : '').split(/\s{2,}|\n/)[0].replace(/[\s-]/g, '').toUpperCase();
  const no = raw && !/\*|X{2,}/.test(raw) && /\d{5,}/.test(raw) ? (/^\d+$/.test(raw) && raw.length > 11 ? raw.replace(/^0+(?=\d{9,})/, '') : raw) : '', rate = Number(one(/(?:interest\s*rate|rate\s*of\s*interest|\broi\b)[^\d\n]{0,24}(\d{1,2}(?:\.\d{1,3})?)/i)), lim = N(one(/(?:drawing\s*power|sanction(?:ed)?\s*(?:limit|amount)|total\s*limit|credit\s*limit)[^\d\n]{0,14}([\d,]+(?:\.\d{1,2})?)/i));
  const d = t.split('\n').find(x => DESC.test(x)) || '', lk = /hous|home/i.test(d) ? 'home' : /xpress|personal|pension/i.test(d) ? 'me' : /term|\btl\b|msme|mudra|sme|business/i.test(d) ? 'biz' : '';
  return { no, ifsc: one(/(?:^|[^A-Za-z0-9])([A-Z]{4}0[A-Z0-9]{6})(?![A-Za-z0-9])/), br: one(/(?:^|\n)\s*branch(?:\s*name)?\s*[:\-]\s*([^\n:]{3,40})/i).trim(), rate: rate > 1 && rate < 40 ? rate : 0, lim: lim > 0 ? lim : 0, lk, ...spanOf(t) };
}
/** स्टेटमेंट किस तारीख़ से किस तारीख़ का है (लेन-देन पहली तारीख़ को न हो तब भी) */
function spanOf(t) {
  const D = '(\\d{1,2}[-/. ](?:\\d{1,2}|[A-Za-z]{3,9})[-/. ]\\d{2,4})', m = new RegExp(`(?:from|period)\\W{0,12}(?:from\\W{0,6})?${D}\\W{0,6}to\\W{0,8}${D}`, 'i').exec(t), a = m ? m[1] : (new RegExp(`(?:start|from)\\s*date\\W{0,10}${D}`, 'i').exec(t) || [])[1], z = m ? m[2] : (new RegExp(`(?:end|to)\\s*date\\W{0,10}${D}`, 'i').exec(t) || [])[1], p = dayOf(a || ''), q = dayOf(z || '');
  return p && q && p <= q ? { pf: p, pt: q } : {};
}

// ── 📗 Excel / CSV ──
const H = { ty: /^(type|dr\s*\/\s*cr|cr\s*\/\s*dr|txn\s*type)$/i, w: /withdraw|debit|^dr\b|paid\s*out|निकासी/i, c: /deposit|credit|^cr\b|paid\s*in|जमा/i, b: /balance|^bal\.?$|शेष|बाक़ी/i, d: /date|तारीख/i, t: /narration|description|particular|remark|detail|विवरण/i, a: /^(transaction\s*)?amount/i };
export function parseSheet(rows) {
  let best = null; for (let r = 0; r < Math.min(rows.length, 60); r++) { const map = {}; (rows[r] || []).forEach((v, k) => { const s = S(v); if (!s || s.length > 40 || typeof v === 'number') return; for (const [n, re] of Object.entries(H)) if (map[n] === undefined && re.test(s)) { map[n] = k; break; } }); if (map.d !== undefined && ((map.w !== undefined && map.c !== undefined) || (map.a !== undefined && map.ty !== undefined))) { best = { r, map }; break; } }
  if (!best) return null; const { r, map: m } = best, out = [], head = rows.slice(0, r).map(x => (x || []).map(S).join(' ')).join('\n');
  for (const x of rows.slice(r + 1)) { const d = dayOf(x?.[m.d]); let cr = 0, dr = 0; if (m.w !== undefined && m.c !== undefined) { cr = Math.abs(N(x?.[m.c])); dr = Math.abs(N(x?.[m.w])); } else { const a = Math.abs(N(x?.[m.a])); if (/^\s*(cr|c|credit|deposit)/i.test(S(x?.[m.ty]))) cr = a; else dr = a; }
    if (!d) { if (out.length && !cr && !dr && S(x?.[m.t])) out.at(-1).t += ` ${S(x[m.t])}`; continue; } const b = m.b === undefined || S(x[m.b]) === '' ? null : N(x[m.b]); out.push({ d, t: S(x[m.t]), cr: r2(cr), dr: r2(dr), bal: b }); }
  return { list: out, acc: last4(head), type: typeOf(head), bank: bankOf(head), head };
}

// ── 📄 PDF: हर पंक्ति = तारीख़ … रक़म … बाक़ी. जमा है या निकासी, यह बाक़ी रक़म के फ़र्क़ से तय होता है ──
export function parsePdfBank({ cells = [] }) {
  const L = []; for (const c of [...cells].sort((a, b) => a.p - b.p || b.y - a.y || a.x - b.x)) { const e = L.at(-1); if (e && e.p === c.p && Math.abs(e.y - c.y) < 3.2) e.l.push(c); else L.push({ p: c.p, y: c.y, l: [c] }); }
  const loan = bajaj(L); if (loan) return loan;
  const D = /^(\d{1,2}[-/. ](?:\d{1,2}|[A-Za-z]{3,9})[-/. ]\d{2,4})/, MONEY = /^[₹\s]*-?\d[\d,]*\.\d{2}\s*(?:cr|dr)?\.?$/i, list = [], odd = []; let open = null, X = null; const text = L.map(x => x.l.sort((a, b) => a.x - b.x).map(c => c.s).join(' ')).join('\n');
  for (const { l, p: pg, y } of L) {
    const s = S(l.map(c => c.s).join(' ')), hw = l.find(c => H.w.test(S(c.s))), hc = l.find(c => H.c.test(S(c.s)) && c !== hw); if (hw && hc && /balance|\bbal\b/i.test(s)) { X = { w: hw.x + (hw.w || 0) / 2, c: hc.x + (hc.w || 0) / 2 }; continue; }
    const money = l.filter(c => MONEY.test(S(c.s))); if (/opening\s*balance|brought\s*forward|\bb\/f\b/i.test(s) && money.length && open === null) { open = N(money.at(-1).s); continue; }
    const m = D.exec(s); if (!m || !dayOf(m[1]) || money.length < 2) { if (!money.length && s && !/page|statement|balance as/i.test(s)) odd.push({ pg, y, s }); continue; }
    const nz = money.slice(0, -1).filter(c => Math.abs(N(c.s)) > 0), a = nz.at(-1); if (!a) continue; const mid = a.x + (a.w || 0) / 2;
    list.push({ pg, y, d: dayOf(m[1]), t: S(l.filter(c => !money.includes(c)).map(c => c.s).join(' ').replace(D, '')), amt: Math.abs(N(a.s)), bal: N(money.at(-1).s), side: X ? (Math.abs(mid - X.w) <= Math.abs(mid - X.c) ? 'w' : 'c') : '' });
  }
  // विवरण दो पंक्ति में हो तो जिस लेन-देन के सबसे पास है उसी का
  for (const o of odd) { const c = list.filter(x => x.pg === o.pg && Math.abs(x.y - o.y) < 32).sort((a, b) => Math.abs(a.y - o.y) - Math.abs(b.y - o.y))[0]; if (c && c.t.length < 200) c.t += ` ${o.s}`; }
  if (list.length < 2) return { list: [], acc: '' }; const near = (p, q) => Math.abs(p - q) < 0.02, ok = a => a.reduce((n, x, i) => n + (i && (near(a[i - 1].bal + x.amt, x.bal) || near(a[i - 1].bal - x.amt, x.bal)) ? 1 : 0), 0), rev = [...list].reverse(), l = ok(rev) > ok(list) ? rev : list;
  const vote = l.reduce((n, x, i) => { const p = i ? l[i - 1].bal : open; if (p === null || !x.side) return n; return n + (near(p + x.amt, x.bal) ? (x.side === 'c' ? 1 : -1) : near(p - x.amt, x.bal) ? (x.side === 'w' ? 1 : -1) : 0); }, 0), inv = vote < 0;      // OD: बाक़ी बिना minus के, इसलिए फ़र्क़ उलटा चलता है → खाने की जगह सच है
  return { acc: last4(text), type: typeOf(text.slice(0, 1500)), bank: bankOf(text.slice(0, 1500)), head: text.slice(0, 1500), list: l.map((x, i) => { const p = i ? l[i - 1].bal : open, up = p !== null && near(p + x.amt, x.bal), dn = p !== null && near(p - x.amt, x.bal), cr = inv && x.side ? x.side === 'c' : up ? true : dn ? false : x.side === 'c'; return { d: x.d, t: S(x.t), cr: cr ? x.amt : 0, dr: cr ? 0 : x.amt, bal: x.bal }; }) };
}

/** Bajaj Finance का "Statement of Account": तारीख़ | विवरण | Debit | Credit | bounce, penal… | Balance (यह सिर्फ़ बक़ाया किस्त है, लोन की बाक़ी रक़म नहीं) */
function bajaj(L) {
  const T = L.map(x => x.l.sort((a, b) => a.x - b.x).map(c => c.s).join(' ')), all = T.join('\n'), no = /STATEMENT\s+OF\s+ACCOUNT\s+FOR\s+([A-Z0-9]{8,})/i.exec(all); if (!no || !/bajaj\s*fin/i.test(all)) return null;
  const list = []; for (const s of T) { const m = /^\s*(\d{1,2}[-/ ][A-Za-z]{3}[-/ ]\d{4}|\d{2}[-/]\d{2}[-/]\d{4})\s+(.*)$/.exec(S(s)), d = m && dayOf(m[1]), v = m && (m[2].match(/-?\d[\d,]*\.\d{2}/g) || []).map(N); if (!d || v.length < 2) { const x = list.at(-1); if (x && !/\d\.\d{2}|page|date|debit|statement/i.test(s) && x.t.length < 120) x.t += ` ${S(s)}`; continue; } if (v[0] || v[1]) list.push({ d, t: m[2].replace(/-?\d[\d,]*\.\d{2}.*$/, '').trim(), dr: Math.abs(v[0]), cr: Math.abs(v[1]), bal: null }); }
  const o = /(?:principal\s+outstanding|outstanding\s+principal|utili[sz]ed\s+(?:limit|amount)|loan\s+outstanding)[^\d\n]{0,24}([\d,]+\.\d{2})/i.exec(all); return { acc: no[1].replace(/\D/g, '').slice(-4), type: 'od', bank: 'Bajaj', list, left: o ? N(o[1]) : null, head: all.slice(0, 1500) };
}

/** 🆕 file खोलो: पूरी सूची विवरण समेत. ask = PDF पर password हो तो पूछने वाला */
export async function openBank(file, { ask, pdf } = {}) {
  const buf = await file.arrayBuffer(), sig = String.fromCharCode(...new Uint8Array(buf.slice(0, 5))); let o = null;
  if (sig.startsWith('%PDF')) { const p = pdf === undefined ? await (await import('./pdfRead')).readPdf(file, { ask }) : pdf; if (!p) throw bad('यह फ़ोटो / scan वाली PDF है। बैंक के ऐप या net banking से उतारी Excel या असली PDF डालें।'); o = parsePdfBank(p); }
  else { const X = await import('xlsx'); let wb; try { wb = X.read(buf, { type: 'array', cellDates: false }); } catch { throw bad('यह file पढ़ी नहीं गई। बैंक की Excel, CSV या PDF डालें।'); } for (const n of wb.SheetNames.slice(0, 5)) { o = parseSheet(X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', blankrows: false }).slice(0, 20000)); if (o) break; } }
  if (!o?.list.length) throw bad('इस file में तारीख़, जमा, निकासी वाली सूची नहीं मिली। बैंक से Excel में स्टेटमेंट उतारकर डालें।');
  return { ...o, bank: o.bank || bankOf(file.name), det: detailOf(o.head) };
}
const oneYear = (o, year) => { const s = summary(o.list, o.acc, { ...year, type: o.type, bank: o.bank }), { pf, pt } = o.det || {}, now = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), top = [pt, year.to, now].filter(Boolean).sort()[0]; if (pf) { const a = year.from && pf < year.from ? year.from : pf; if (a < s.from) s.from = a; if (top > s.to) s.to = top; } return { ...s, ...(o.det?.lk ? { lk: o.det.lk } : {}), ...(o.left ? { close: -o.left } : {}) }; };
export async function readBank(file, year = {}) { return oneYear(await openBank(file), year); }
/** 🆕 अप्रैल से मार्च के हिसाब से बाँटो. जितने साल का स्टेटमेंट, उतने हिस्से; आख़िरी साल सबसे पहले */
export function bankYears(o) {
  const fy = d => (+d.slice(5, 7) >= 4 ? +d.slice(0, 4) : +d.slice(0, 4) - 1), ys = [...new Set(o.list.filter(x => x.d && (x.cr || x.dr)).map(x => fy(x.d)))].sort((a, b) => b - a); if (!ys.length) throw bad('इस file में लेन-देन की सूची नहीं मिली।');
  return ys.slice(0, 4).map((y, i) => ({ fy: y, data: { ...oneYear(i ? { ...o, left: null } : o, { from: `${y}-04-01`, to: `${y + 1}-03-31` }), cut: 0 } }));
}
/** 🆕 लोन खाते में सबसे ज़्यादा बार जमा हुई रक़म = किस्त, और किस तारीख़ को */
export function emiOf(list) {
  const m = new Map(); for (const x of list) if (x.cr >= 500) { const q = m.get(x.cr) || { v: x.cr, n: 0, d: [] }; q.n++; q.d.push(+x.d.slice(8, 10)); m.set(x.cr, q); } const b = [...m.values()].sort((p, q) => q.n - p.n || q.v - p.v)[0]; if (!b || b.n < 2) return null;
  const day = [...new Set(b.d)].sort((p, q) => b.d.filter(x => x === q).length - b.d.filter(x => x === p).length)[0]; return { emi: b.v, day };
}
