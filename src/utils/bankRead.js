// ════════════════════════════════════════════════════════════════════════════
// utils/bankRead.js — 🏦 बैंक स्टेटमेंट पढ़ना (Excel, CSV, PDF): महीने-वार जमा, निकासी, नक़द जमा, बाक़ी रक़म 🆕
// ════════════════════════════════════════════════════════════════════════════
// file फ़ोन में ही पढ़ी जाती है. असली file मालिक के ताले में रखना: utils/docIn.js
//   openBank(file)            → { list, acc, type, bank, det:{ no, ifsc, br, rate, lim, lk } }   खाता नंबर, IFSC, ब्याज दर भी; कई साल की file चलती है 🆕
//   bankYears(o)              → [{ fy, data }]  हर वित्तीय साल का अलग सार 🆕
//   regular(list)             → [{ bank, l4, emi, day, n }]  हर महीने कटने वाली किस्त किस लोन की है (लोन के कार्ड इसी से भरते हैं) 🆕
// असली file जिनसे जाँचा: SBI (चालू, सेविंग, OD), Axis, Bajaj Flexi, Indifi. SBI एक file में 299 लेन-देन पर काट देता है: तब short = जिस तारीख़ से आगे चाहिए.
//   readBank(file, {from,to}) → { acc, bank, type, from, to, open, close, n, cr, dr, months:[{m,cr,dr,cash,n,end}], tx, big:[{d,t,cr,dr}], bad, cut }
// tx = हर लेन-देन का दिन, रक़म, किस्म (छोटे रूप में, utils/bankMatch.js): अपने खातों के बीच का पैसा इसी से पहचाना जाता है
// जाँच: हर पंक्ति पर पिछली बाक़ी रक़म + जमा − निकासी = अगली बाक़ी रक़म. bad = जितनी पंक्तियों पर यह नहीं मिला.
// ════════════════════════════════════════════════════════════════════════════
import { dayOf } from './gstFiled';
import { pack } from './bankMatch';

const r2 = n => Math.round((Number(n) || 0) * 100) / 100, S = v => String(v ?? '').replace(/\s+/g, ' ').trim(), bad = m => Object.assign(new Error(m), { say: true });
const AMT = /^[₹\s]*-?\(?\d[\d,]*(?:\.\d{1,2})?\)?\s*(?:cr|dr)?\.?$/i, N = v => { if (typeof v === 'number') return v; const s = S(v); if (!AMT.test(s)) return 0; const x = parseFloat(s.replace(/[^\d.]/g, '')); return Number.isFinite(x) ? (/dr\.?$/i.test(s) || /^[₹\s]*-|\(/.test(s) ? -x : x) : 0; };
const KINDS = [['ret', 'एकमुश्त: सेवानिवृत्ति, बीमा, शेयर, refund', /army\s*group|principal\s*contro|cgdaep|angel\s*one|zerodha|groww|upstox|dhan\b|itd\s*tax|tax\s*refund|gratuity|\bdcrg\b|commutat/i], ['pen', 'पेंशन', /\bpension\b|\bsparsh\b|\bpcda\b|corps\s*of\s*signals|pay\s*accounts?\s*office/i], ['cash', 'नक़द जमा / निकासी', /\bcash\b|\bcdm\b|\bcam\b|atm\s*(wdl|cash)|\batw\b|नकद/i], ['int', 'ब्याज', /interest|\bint\.?\s*(paid|credit|cr\b|pd|coll|chg|debit|recov)|sbint/i], ['chg', 'बैंक charge', /charge|\bchrg|\bsms\b|\bamc\b|min(imum)?\s*bal|commission|penal|processing\s*fee|scheme\s*fee|stamp\s*duty|premium\s*deducted|^\W*\d+\/rental\b/i], ['loan', 'लोन / EMI', /\bemi\b|\bloan\b|\bnach\b|\bach(?:dr)?\b|\becs\b|bajaj\s*fin|^withdrawal\s*transfer\W+transfer\s*to\s*\d{11}\W*$/i], ['chq', 'cheque', /\bch(e)?q(ue)?\b|clearing|\bclg\b/i], ['upi', 'UPI / QR', /upi|paytm|phonepe|gpay|google\s*pay|bharatpe|\bqr\b/i], ['trf', 'NEFT / IMPS / RTGS / transfer', /neft|imps|rtgs|\binb\b|transfer|\btrf\b|\btfr\b/i]];
const SELF = /vishnu|dangi|v\s*p\s*honda|vphonda|md\s*auto|vishesh\s*fin|\bself\b|own\s*a\/?c/i;      // अपने नाम का लेन-देन
const kindOf = t => (KINDS.find(([, , re]) => re.test(t)) || ['oth'])[0];

/** list = [{d,t,cr,dr,bal}] किसी भी क्रम में → जाँचा हुआ सार */
export function summary(list, acc = '', { from = '', to = '', type = '', bank = '' } = {}) {
  const every = list.filter(x => x.d && (x.cr || x.dr)); if (!every.length) throw bad('इस file में लेन-देन की सूची नहीं मिली।');
  const l = every.filter(x => (!from || x.d >= from) && (!to || x.d <= to)); if (!l.length) throw bad(`यह ${every.map(x => x.d).sort()[0].split('-').reverse().join('-')} से ${every.map(x => x.d).sort().at(-1).split('-').reverse().join('-')} का स्टेटमेंट है, इस साल का नहीं। ऊपर से सही साल चुनें।`);
  const miss = a => a.reduce((n, x, i) => n + (i && x.bal !== null && a[i - 1].bal !== null && Math.abs(a[i - 1].bal + x.cr - x.dr - x.bal) > 0.05 ? 1 : 0), 0), rev = [...l].reverse(), up = miss(l), dn = miss(rev), a = dn < up || (dn === up && l[0].d > l.at(-1).d) ? rev : l, M = new Map();
  // OD के स्टेटमेंट में कुछ बैंक "बाक़ी" को बिना minus के लिखते हैं (जितना उधार लिया): तब जमा से वह घटती है. उसे उधार (minus) में बदलो
  const neg = a.map(x => ({ ...x, bal: x.bal === null ? null : -x.bal })); let flip = false; if (miss(a) > a.length * 0.3 && miss(neg) < miss(a) * 0.3) { a.forEach(x => { if (x.bal !== null) x.bal = -x.bal; }); flip = true; }
  const lent = new Set(regular(every).map(g => g.l4).filter(Boolean));      // जिस लोन खाते में किस्त जाती है, उसी से आई बड़ी रक़म लोन है, कमाई नहीं
  for (const x of a) { x.k = kindOf(x.t); if (x.cr > 50000 && lent.has(/transfer\s*from\W*\d{7}(\d{4})\b/i.exec(x.t)?.[1])) x.k = 'loan'; if (x.k === 'pen' && (!x.cr || /atal\s*pension|yojana/i.test(x.t))) x.k = 'oth'; if (x.k === 'pen' && x.cr > 150000) x.k = 'ret'; if (x.k === 'ret' && !x.cr) x.k = 'oth'; x.self = SELF.test(x.t); const m = x.d.slice(0, 7), g = M.get(m) || { m, cr: 0, dr: 0, cash: 0, n: 0, end: null }, k = x.k; g.cr = r2(g.cr + x.cr); g.dr = r2(g.dr + x.dr); g.n++; if (k === 'cash') g.cash = r2(g.cash + x.cr); if (x.bal !== null) g.end = r2(x.bal); M.set(m, g); }
  const f = a[0], z = a.at(-1), t = k => r2(a.reduce((s, x) => s + x[k], 0));
  return { acc, bank, type: type || (flip || (z.bal !== null && a.filter(x => x.bal < 0).length > a.length / 2) ? 'od' : ''), cut: every.length - l.length, from: a.reduce((m, x) => (x.d < m ? x.d : m), f.d), to: a.reduce((m, x) => (x.d > m ? x.d : m), z.d), open: f.bal === null ? null : r2(f.bal - f.cr + f.dr), close: z.bal === null ? null : r2(z.bal), n: a.length, cr: t('cr'), dr: t('dr'), months: [...M.values()].sort((p, q) => (p.m < q.m ? -1 : 1)), tx: pack(a), big: a.filter(x => x.cr >= 50000 || x.dr >= 50000).sort((p, q) => Math.max(q.cr, q.dr) - Math.max(p.cr, p.dr)).slice(0, 40).map(x => ({ d: x.d, t: x.t.replace(/\d{7,}/g, s => `…${s.slice(-4)}`).slice(0, 60), cr: x.cr, dr: x.dr })), bad: miss(a), noBal: a.every(x => x.bal === null) };
}
/** ऊपर के शब्दों से खाते का प्रकार. पक्का न हो तो ख़ाली: मालिक चुनेंगे. SBI हर खाते पर "Drawing Power : 0.00" छापता है, इसलिए वह 0 हो तो OD नहीं */
const DESC = /(?:account|a\/?c)\s*(?:description|type|variant|category)|scheme|product/i, KIND = { od: /over\s*draft|\bod\b|cash\s*credit|\bcc(?:od)?\b|flexi|\be-?dfs\b|\babl\b|bajaj\s*fin/i, loan: /home\s*loan|hous(?:e|ing)\s*loan|term\s*loan|personal\s*loan|xpress\s*credit|loan\s*(?:a\/?c|account)|\btl\b/i, sav: /saving|\bsb\b|\bsbchq/i, cur: /current\s*(?:a\/?c|account|deposit)|\bca[-\s]|curr\.?\s*a\/?c/i };
const kindIn = s => Object.keys(KIND).find(k => KIND[k].test(s)) || '';
const typeOf = t => { const l = t.split('\n').find(x => DESC.test(x)), d = l ? l.slice(l.search(DESC)).replace(DESC, '') : ''; return (d && (kindIn(d) || (/current|\bca\b/i.test(d) ? 'cur' : ''))) || kindIn(t.replace(/drawing\s*power\W*[\d.,]*/gi, m => (/[1-9]/.test(m) ? ' overdraft ' : ' '))); };
const BANKS = [['Axis', /axis|utib0?/i], ['SBI', /state\s*bank|\bsbi\b|sbin0|yono/i], ['Bajaj', /bajaj/i], ['Indifi', /indi\s?fi/i], ['Bandhan', /bandhan/i], ['HDFC', /hdfc/i], ['ICICI', /icici|\bicic0/i], ['PNB', /punjab\s*national|\bpunb0/i], ['BOB', /bank\s*of\s*baroda|\bbarb0/i], ['Union', /union\s*bank|\bubin0/i], ['BOI', /bank\s*of\s*india|\bbkid0/i], ['Kotak', /kotak|\bkkbk0/i], ['Canara', /canara|\bcnrb0/i], ['Central', /central\s*bank|\bcbin0/i]];
/** सबसे पहले जिस बैंक का नाम आए (नीचे लेन-देन में दूसरे बैंकों के नाम भी होते हैं) */
const bankOf = t => BANKS.map(([n, re]) => [n, String(t || '').search(re)]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1])[0]?.[0] || '';
const last4 = txt => { const m = /(?:account|a\/?c|खाता|loan)\s*(?:account|a\/?c)?\s*(?:no|number|num|नं)?\.?\s*[:\-]?\s*[_'"]*([X*x\d][X*x\d\s-]{6,22}\d)/i.exec(txt); return m ? m[1].replace(/\D/g, '').slice(-4) : ''; };

/** 🆕 ऊपर लिखी बातें: पूरा खाता नंबर, IFSC, शाखा, ब्याज दर, limit, लोन की किस्म. न मिले तो ख़ाली */
export function detailOf(txt) {
  const t = String(txt || ''), one = re => (re.exec(t) || [])[1] || '', a = /(?:account|a\/?c|खाता|loan)\s*(?:account|a\/?c)?\s*(?:no|number|num|नं)\.?\s*[:\-]?\s*[_'"]*([A-Z0-9*][A-Z0-9*\s-]{6,24}\d)/i.exec(t) || /STATEMENT\s+OF\s+ACCOUNT\s+FOR\s+([A-Z0-9]{8,24})/i.exec(t), raw = (a ? a[1] : '').split(/\s{2,}|\n/)[0].replace(/[\s-]/g, '').toUpperCase();
  const no = raw && !/\*|X{2,}/.test(raw) && /\d{5,}/.test(raw) ? (/^\d+$/.test(raw) && raw.length > 11 ? raw.replace(/^0+(?=\d{9,})/, '') : raw) : '', rate = Number(one(/(?:interest\s*rate|rate\s*of\s*interest|\broi\b)[^\d\n]{0,24}(\d{1,2}(?:\.\d{1,3})?)/i)), lim = N(one(/(?:drawing\s*power|sanction(?:ed)?\s*(?:limit|amount)|total\s*limit|credit\s*limit)[^\d\n]{0,14}([\d,]+(?:\.\d{1,2})?)/i));
  const d = t.split('\n').find(x => DESC.test(x)) || '', lk = /hous|home/i.test(d) ? 'home' : /xpress|personal|pension/i.test(d) ? 'me' : /term|\btl\b|msme|mudra|sme|business/i.test(d) ? 'biz' : '';
  return { no, ifsc: one(/(?:^|[^A-Za-z0-9])([A-Z]{4}0[A-Z0-9]{6})(?![A-Za-z0-9])/), br: one(/(?:^|\n)\s*branch(?:\s*name)?\s*[:\-]\s*([^\n:]{3,40})/i).trim(), rate: rate > 1 && rate < 40 ? rate : 0, lim: lim > 0 ? lim : 0, lk, ...(joint(t) ? { jt: 1 } : {}), ...spanOf(t) };
}
/** खाते पर दो नाम छपे हैं (SBI: "Mr. A,Mrs. B") → जॉइंट. Axis "Joint Holder" के आगे पता भी छाप देता है, इसलिए वहाँ नहीं देखते */
const joint = t => /account\s*name\s*:?\s*:?\s*(?:mr|mrs|ms|smt|shri)\.?\s[^\n,&]{3,50}(?:,|&|\band\b)\s*(?:mr|mrs|ms|smt|shri)\.?\s/i.test(t);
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
  for (const x of L) { x.l.sort((a, b) => a.x - b.x); x.s = S(x.l.map(c => c.s).join(' ')); } const loan = bajaj(L) || indifi(L); if (loan) return loan;
  const D = new RegExp(`^(?:\\d{1,4}\\s+(?=\\d{1,2}[-/]))?(${DT})(?=$|[\\s|])`), HALF = /^(\d{1,2})[- ]([A-Za-z]{3})$/, MONEY = /^[₹\s]*-?\d[\d,]*\.\d{2}\s*(?:cr|dr)?\.?$/i, text = L.map(x => x.s).join('\n'), rows = [], odd = []; let open = null, X = null, T = 1e9;
  for (const x of L) {
    const { l, s, p: pg, y } = x, hw = l.find(c => H.w.test(S(c.s))), hc = l.find(c => H.c.test(S(c.s)) && c !== hw), isHead = /balance|\bbal\b/i.test(s) && /date/i.test(s) && (hw || hc); if (isHead) { const t = l.find(c => H.t.test(S(c.s))); if (t) T = t.x; X = hw && hc ? { w: hw.x + (hw.w || 0) / 2, c: hc.x + (hc.w || 0) / 2 } : null; continue; }
    if (hw && hc && /balance|\bbal\b/i.test(s)) { X = { w: hw.x + (hw.w || 0) / 2, c: hc.x + (hc.w || 0) / 2 }; continue; }
    const money = l.filter(c => MONEY.test(S(c.s))); if (/opening\s*balance|brought\s*forward|\bb\/f\b|^balance\s+as\s+on/i.test(s) && open === null) { const m = s.match(/-?\d[\d,]*\.\d{2}/g); if (m) { open = N(m.at(-1)); continue; } }
    if (money.length >= 2) { const nz = money.slice(0, -1).filter(c => Math.abs(N(c.s)) > 0), a = nz.at(-1); if (a) rows.push({ pg, y, l, s, a, b: money.at(-1), x0: Math.min(...money.map(c => c.x)), money }); continue; }
    if (!money.length && s && !/\bpage\b|statement|balance\s+as|^(txn|transaction|value)?\s*date\b|^(date\s+)?(no\.?|number)(\s+code)?$|please do not|computer generated|with anyone/i.test(s)) odd.push(x);
  }
  // तारीख़: उसी पंक्ति में, या "19 Sep" के नीचे "2024", या पास की पंक्ति में (Axis में रक़म ऊपर, तारीख़ बीच में छपती है)
  const near2 = (r, f, d) => odd.filter(o => o.p === r.pg && Math.abs(o.y - r.y) <= d && f(o)).sort((p, q) => Math.abs(p.y - r.y) - Math.abs(q.y - r.y))[0], list = [];
  for (const r of rows) {
    let d = dayOf((D.exec(r.s) || [])[1] || ''), left = r.l.filter(c => c.x < r.x0 && !r.money.includes(c)); if (!d) { const h = left.map(c => HALF.exec(S(c.s))).find(Boolean), o = h && near2(r, z => z.y < r.y && /^20\d\d$/.test(S(z.l[0].s)), 13); if (o) d = dayOf(`${h[1]} ${h[2]} ${S(o.l[0].s)}`); }
    if (!d) { const o = near2(r, z => !z.used && z.l.some(c => c.x < T - 4 && c.x < r.x0 && D.test(S(c.s))), 14); if (o) { o.used = 1; d = dayOf(o.l.map(c => D.exec(S(c.s))?.[1]).find(Boolean) || ''); } }
    if (!d) continue; const cd = r.l.find(c => /^(cr|dr)\.?$/i.test(S(c.s)) && c.x > r.a.x && c.x < r.b.x), mid = r.a.x + (r.a.w || 0) / 2;
    list.push({ pg: r.pg, y: r.y, bx: r.b.x, d, t: words(r.l.filter(c => !r.money.includes(c) && c !== cd && c.x < r.b.x)), amt: Math.abs(N(r.a.s)), bal: N(r.b.s), side: cd ? (/^c/i.test(S(cd.s)) ? 'c' : 'w') : X ? (Math.abs(mid - X.w) <= Math.abs(mid - X.c) ? 'w' : 'c') : '' });
  }
  // विवरण कई पंक्ति में हो: रक़म वाली पंक्ति में विवरण शुरू हो चुका हो तो नीचे की पंक्तियाँ उसी की, नहीं तो जो सबसे पास है उसी की
  const top = list.length && list.filter(x => /[A-Za-z]{3}/.test(x.t)).length > list.length * 0.8; for (const o of odd) { const c = top ? list.filter(x => x.pg === o.p && x.y > o.y && x.y - o.y < 62).sort((a, b) => a.y - b.y)[0] : list.filter(x => x.pg === o.p && Math.abs(x.y - o.y) < 32).sort((a, b) => Math.abs(a.y - o.y) - Math.abs(b.y - o.y))[0]; if (c && c.t.length < 200) c.t += ` ${words(o.l.filter(z => z.x < c.bx))}`; }
  if (list.length < 2) return { list: [], acc: '' }; const near = (p, q) => Math.abs(p - q) < 0.02, ok = a => a.reduce((n, x, i) => n + (i && (near(a[i - 1].bal + x.amt, x.bal) || near(a[i - 1].bal - x.amt, x.bal)) ? 1 : 0), 0), rev = [...list].reverse(); let l = ok(rev) > ok(list) ? rev : list;
  const vote = l.reduce((n, x, i) => { const p = i ? l[i - 1].bal : open; if (p === null || !x.side) return n; return n + (near(p + x.amt, x.bal) ? (x.side === 'c' ? 1 : -1) : near(p - x.amt, x.bal) ? (x.side === 'w' ? 1 : -1) : 0); }, 0), inv = vote < 0;      // OD: बाक़ी बिना minus के, इसलिए फ़र्क़ उलटा चलता है → खाने की जगह सच है
  l = l.map((x, i) => { const p = i ? l[i - 1].bal : open, up = p !== null && near(p + x.amt, x.bal), dn = p !== null && near(p - x.amt, x.bal), cr = inv && x.side ? x.side === 'c' : up ? true : dn ? false : x.side === 'c'; return { d: x.d, t: S(x.t), cr: cr ? x.amt : 0, dr: cr ? 0 : x.amt, bal: x.bal }; });
  // SBI 299 लेन-देन पर काट देता है. कटा हुआ आख़िरी दिन अधूरा हो सकता है, इसलिए वह दिन अगली file से आएगा
  const z = l.reduce((m, x) => (x.d > m ? x.d : m), ''), short = /exceeds?\s+(?:the\s+limit\s+of\s+)?\d{3}\b/i.test(text) && l.some(x => x.d < z) ? z : ''; if (short) l = l.filter(x => x.d < z);
  const head = text.slice(0, 1500); return { acc: last4(text), type: typeOf(head), bank: bankOf(head), head, list: l, ...(short ? { short } : {}) };
}
/** 04/07/2026, 4-Jul-26, 1 Apr 2024. ⚠️ "19 Sep 19 Sep" (दो खाने) को 19 Sep 2019 न समझें: ख़ाली जगह वाली तारीख़ में पूरा साल चाहिए */
const DT = '\\d{1,2}(?: (?:[A-Za-z]{3,9}|\\d{1,2}) 20\\d\\d|[-/.](?:\\d{1,2}|[A-Za-z]{3,9})[-/.](?:20)?\\d\\d)', LEAD = new RegExp(`^(?:\\d{1,4}\\s+(?=\\d{1,2}[-/]))?${DT}(?=$|\\s)\\s*`);
/** विवरण: ऊपर की तारीख़ें और क्रम नंबर हटाकर */
const words = l => { let t = S(l.map(c => c.s).join(' ')); for (let i = 0; i < 3; i++) t = t.replace(LEAD, '').replace(/^\d{1,2}[- ][A-Za-z]{3}(?=$|\s)\s*/, '').replace(/^20\d\d(?=$|\s)\s*/, ''); return t; };

/** Bajaj Finance का "Statement of Account": तारीख़ | विवरण | Debit | Credit | Balance (Flexi: निकाली हुई रक़म). पुराने format में आख़िरी खाना सिर्फ़ बक़ाया किस्त होता था */
function bajaj(L) {
  const T = L.map(x => x.s), all = T.join('\n'), no = /STATEMENT\s+OF\s+ACCOUNT\s+FOR\s+([A-Z0-9]{8,})/i.exec(all); if (!no || !/bajaj\s*fin/i.test(all)) return null;
  const list = [], amt = re => { const m = re.exec(all); return m ? N(m[1]) : 0; }; let run = false, off = false; for (const s of T) {
    if (/part\s*prepayment|additional\s+disbursement\s+details/i.test(s)) off = true; if (/loan\s+transaction\s+details/i.test(s)) off = false; if (off) continue; if (/debit.*credit.*balance/i.test(s)) { run = !/bounce|penal|charges/i.test(s); continue; }
    const m = /^\s*(\d{1,2}[-/ ][A-Za-z]{3}[-/ ]\d{4}|\d{2}[-/]\d{2}[-/]\d{4})\s+(.*)$/.exec(s), d = m && dayOf(m[1]), v = m && (m[2].match(/-?\d[\d,]*\.\d{2}(?!\d)/g) || []).map(N); if (!d || v.length < 2) { const x = list.at(-1); if (x && !/^\W*(total|final)|\bpage\b|debit|statement|disclaimer|^\W*note/i.test(s) && x.t.length < 150) x.t += ` ${s}`; continue; }
    const w = v.length > 3 && run ? v.slice(-3) : v; if (w[0] || w[1]) list.push({ d, t: m[2].replace(/^\d{2}[-/]\d{2}[-/]\d{4}\s+/, '').replace(/\s*-?\d[\d,]*\.\d{2}(\s+-?\d[\d,]*\.\d{2})*\s*$/, '').trim(), dr: Math.abs(w[0]), cr: Math.abs(w[1]), bal: run && w.length === 3 ? -w[2] : null }); }
  for (const x of list) x.t = S(x.t.replace(/for\s+part\s+payment\s*\/\s*overdue\s+and\s+charges/i, '')); const B = new RegExp(`between\\s+(${DT})\\s+to\\s+(${DT})`, 'i').exec(all);
  const used = amt(/(?:utili[sz]ed\s+(?:loan\s+)?(?:limit|amount)|principal\s+outstanding|outstanding\s+principal)[^\d\n]{0,24}([\d,]+\.\d{2})/i), lim = amt(/dropline\s+loan\s+amount[^\d\n]{0,14}([\d,]+\.\d{2})/i) || amt(/\bloan\s+amount[^\d\n]{0,14}([\d,]+\.\d{2})/i), pay = /repayment\s+bank[\s\S]{0,160}?[xX*]{3,}\s?(\d{4})\b/.exec(all) || /[xX*]{3,}(\d{4})\s+[A-Z]{4}0[A-Z0-9]{6}/.exec(all), end = dayOf((/repayment\s+end\s+date\D{0,8}(\d{1,2}[-/ ][A-Za-z]{3}[-/ ]\d{4})/i.exec(all) || [])[1] || ''), flexi = /flexi|dropline|utili[sz]ed/i.test(all);
  return { acc: no[1].replace(/\D/g, '').slice(-4), type: flexi ? 'od' : 'loan', bank: 'Bajaj', list, left: used || null, head: all.slice(0, 1500), more: { ifsc: null, pf: dayOf(B?.[1] || ''), pt: dayOf(B?.[2] || ''), lim: flexi ? lim : 0, amt: amt(/\bloan\s+amount[^\d\n]{0,14}([\d,]+\.\d{2})/i), ...(end ? { end: end.slice(0, 7) } : {}), ...(pay ? { pay: pay[1] } : {}), ...(/unsecured|sme|business/i.test(all) ? { lk: 'biz' } : {}) } };
}
/** Indifi, MAS जैसी कंपनी का लोन: ऊपर कुल रक़म और दर, बीच में लेन-देन, नीचे आगे की हर किस्त का मूलधन और ब्याज. आगे की किस्तें जस की तस रखते हैं, अंदाज़ा नहीं */
function indifi(L) {
  const T = L.map(x => x.s), all = T.join('\n'); if (!/remaining\s+instal?lments/i.test(all) || !/loan\s*id/i.test(all)) return null;
  const one = re => (re.exec(all) || [])[1] || '', no = one(/loan\s*id\s*:?\s*([A-Z0-9-]{5,20})/i), num = v => (v === '-' ? 0 : Math.abs(N(v))), list = [], plan = []; let part = ''; for (const s of T) {
    if (/^transactions\b/i.test(s)) part = 't'; else if (/^remaining\s+instal/i.test(s)) part = 'r'; else if (/^note\b/i.test(s)) part = ''; const m = /^(\d{2}[-/]\d{2}[-/]\d{2,4})\s+(.*)$/.exec(s), d = m && dayOf(m[1]); if (!d) continue;
    if (part === 'r') { const v = m[2].split(/\s+/).map(num); if (v.length >= 3 && v.at(-1) > 0) plan.push([d, v[0], v[1], v.at(-1)]); }
    // तारीख़ तारीख़ विवरण Debit Credit मूलधन ब्याज fee penalty बाक़ी unsettled
    else if (part === 't') { const w = m[2].replace(/^\d{2}[-/]\d{2}[-/]\d{2,4}\s+/, '').split(/\s+/), v = []; while (w.length && /^(-|₹?-?\d[\d,]*(\.\d+)?)$/.test(w.at(-1)) && v.length < 8) v.unshift(num(w.pop())); if (v.length < 7) continue; const [dr, cr, , int, fee, pen, bal] = v, t = w.join(' '); if (int) list.push({ d, t: `Interest ${t}`, dr: int, cr: 0, bal: null }); if (fee + pen) list.push({ d, t: `Charges ${t}`, dr: fee + pen, cr: 0, bal: null }); if (dr || cr) list.push({ d, t, dr, cr, bal: bal ? -bal : null }); } }
  if (!list.length && !plan.length) return null; const amt = N(one(/(?:approved|sanctioned|loan)\s+amount\s*:?\s*₹?\s*([\d,]+)/i)), out = /^principal\s+[\d,]+\s+[\d,]+\s+([\d,]+)/im.exec(all), tot = +one(/tenure\s*:?\s*(\d{1,3})\s*month/i), rate = +one(/rate\s+of\s+interest[^\d\n]{0,14}(\d{1,2}(?:\.\d+)?)/i), e = plan.map(x => x[3]).sort((a, b) => a - b)[Math.floor(plan.length / 2)] || 0;
  return { acc: no.replace(/\D/g, '').slice(-4), type: 'loan', bank: /indi\s?fi/i.test(all) ? 'Indifi' : '', list, left: out ? N(out[1]) : null, head: all.slice(0, 1500), more: { no, amt, tot, rate, emi: e, day: plan[0] ? +plan[0][0].slice(8) : 0, ...(plan[0] && plan.length === tot ? { from: plan[0][0].slice(0, 7) } : {}), ...(plan.length ? { end: plan.at(-1)[0].slice(0, 7), sch: plan.map(x => [x[0], Math.round(x[1]), Math.round(x[2])].join(',')).join(';') } : {}), lk: 'biz' } };
}

/** 🆕 file खोलो: पूरी सूची विवरण समेत. ask = PDF पर password हो तो पूछने वाला */
export async function openBank(file, { ask, pdf } = {}) {
  const buf = await file.arrayBuffer(), sig = String.fromCharCode(...new Uint8Array(buf.slice(0, 5))); let o = null;
  if (sig.startsWith('%PDF')) { const p = pdf === undefined ? await (await import('./pdfRead')).readPdf(file, { ask }) : pdf; if (!p) throw bad('यह फ़ोटो / scan वाली PDF है। बैंक के ऐप या net banking से उतारी Excel या असली PDF डालें।'); o = parsePdfBank(p); }
  else { const X = await import('xlsx'); let wb; try { wb = X.read(buf, { type: 'array', cellDates: false }); } catch { throw bad('यह file पढ़ी नहीं गई। बैंक की Excel, CSV या PDF डालें।'); } for (const n of wb.SheetNames.slice(0, 5)) { o = parseSheet(X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', blankrows: false }).slice(0, 20000)); if (o) break; } }
  if (!o?.list.length) throw bad('इस file में तारीख़, जमा, निकासी वाली सूची नहीं मिली। बैंक से Excel में स्टेटमेंट उतारकर डालें।');
  const det = { ...detailOf(o.head), ...Object.fromEntries(Object.entries(o.more || {}).filter(([, v]) => v || v === null)) }; if (o.short) det.pt = new Date(Date.parse(o.short) - 864e5).toISOString().slice(0, 10); return { ...o, bank: o.bank || bankOf(file.name), det };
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
/** 🆕 बचत या चालू खाते से हर महीने एक ही रक़म किस लोन में जाती है: बैंक का नाम (ACH) या लोन खाते के आख़िरी 4 अंक से */
export function regular(list, bank = '') {
  const m = new Map(); for (const x of list) { if (!(x.dr >= 500)) continue; const ach = /\b(?:nach|ach(?:dr)?|ecs|emi)\b/i.test(x.t), to = /^withdrawal\s*transfer\W+transfer\s*to\s*(\d{11})\W*$/i.exec(x.t), who = ach ? bankOf(x.t.replace(/hdfc0\d{5,}\w*/i, ' ')) : ''; if (!to && !who) continue; const k = `${to ? to[1] : who}|${x.dr}`, g = m.get(k) || { bank: to ? bank : who, l4: to ? to[1].slice(-4) : '', emi: x.dr, d: [] }; g.d.push(x.d); m.set(k, g); }
  return [...m.values()].filter(g => new Set(g.d.map(d => d.slice(0, 7))).size > 1).map(({ d, ...g }) => { const days = d.map(x => +x.slice(8)); return { ...g, n: d.length, last: d.reduce((a, b) => (b > a ? b : a)), day: Math.min(...days) }; });
}
