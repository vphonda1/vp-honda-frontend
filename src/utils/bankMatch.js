// ════════════════════════════════════════════════════════════════════════════
// utils/bankMatch.js — 🔀 अपने ही खातों के बीच का पैसा पहचानना: बचत, चालू, OD / flexi loan 🆕
// ════════════════════════════════════════════════════════════════════════════
// एक खाते से निकला और दूसरे में आया पैसा न कमाई है न ख़र्च. OD से निकाला पैसा उधार है, OD में डाला पैसा उधार वापसी.
//   pack(list) / open(txt)   लेन-देन छोटे रूप में: दिन.रक़म.किस्म+अपना-नाम (एक लेन-देन लगभग 15 अक्षर; नाम और खाता नंबर सेव नहीं होते)
//   match(accs, own)         accs = [{ a, id, type, tx:[…] }], own = मालिक ने जिस जोड़ी पर हाँ / ना कहा
//     sure  = रक़म और तारीख़ मिली, और अपना नाम, OD खाता या अनोखी रक़म भी   ·   maybe = सिर्फ़ रक़म और तारीख़ मिली, मालिक हाँ कहें तभी घटेगा
// ════════════════════════════════════════════════════════════════════════════
export const TYPES = [['sav', 'सेविंग (पर्सनल) खाता'], ['cur', 'चालू खाता (current)'], ['od', 'OD / flexi loan'], ['loan', 'लोन खाता (किस्त वाला)']];
/** किस काम का खाता है. ख़ाली हो तो प्रकार और बैंक से अंदाज़ा: बचत = घर, Axis चालू = MD Automobile और फ़ाइनेंस */
export const WHOSE = [['vp', 'VP Honda'], ['md', 'MD Auto, फ़ाइनेंस'], ['me', 'घर, पर्सनल']];
export const whoseOf = (type, bank) => (type === 'sav' ? 'me' : type === 'cur' && bank === 'Axis' ? 'md' : 'vp');
const SHORT = { sav: 'सेविंग खाता', cur: 'चालू खाता', od: 'OD', loan: 'लोन खाता' };
export const accName = (acc, name, bank, type) => (acc ? `${bank ? `${bank} ` : ''}${SHORT[type] || 'खाता'} …${acc}` : name);
const CODE = { cash: 'c', int: 'i', chg: 'g', loan: 'l', chq: 'q', upi: 'u', trf: 't', oth: 'o', pen: 'p', ret: 'r' }, BACK = Object.fromEntries(Object.entries(CODE).map(([k, v]) => [v, k])), D0 = Date.UTC(2024, 0, 1), r2 = n => Math.round(n * 100) / 100;
/** 🆕 छोटे कोड का हिंदी नाम (स्क्रीन पर लेन-देन की किस्म) */
export const CODE_L = { u: 'UPI / QR', t: 'NEFT, IMPS, transfer', c: 'नक़द', q: 'cheque', l: 'लोन, किस्त', i: 'ब्याज', g: 'बैंक charge', p: 'पेंशन, सेना का वेतन', r: 'शेयर, बीमा, एकमुश्त, refund', o: 'बाक़ी' };
export const codeOf = k => CODE[k] || 'o';
/** खाते की पहचान: आख़िरी 4 अंक, न मिलें तो file के नाम से 4 अंक */
export const idOf = (acc, name) => { if (acc) return acc; let h = 7; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) % 9973; return String(h).padStart(4, '0'); };
export const pack = list => list.map(x => `${Math.round((Date.parse(x.d) - D0) / 864e5).toString(36)}.${Math.round((x.cr - x.dr) * 100).toString(36)}.${CODE[x.k] || 'o'}${x.self ? 1 : 0}`).join(';');
export const open = txt => String(txt || '').split(';').filter(Boolean).map(s => { const [d, a, k] = s.split('.'), n = parseInt(d, 36), p = parseInt(a, 36); return { n, d: new Date(D0 + n * 864e5).toISOString().slice(0, 10), p, cr: p > 0 ? p / 100 : 0, dr: p < 0 ? -p / 100 : 0, k: BACK[k?.[0]] || 'oth', self: k?.[1] === '1' }; });

/** 🆕 एक ही खाते की कई file: एक समय की दो file हों तो बाद में डाली हुई गिनो (server utils/ownerAcs.js जैसा) */
export function merge(list) {
  const done = [], out = []; for (const b of [...list].sort((p, q) => String(q.at || '').localeCompare(String(p.at || '')) || (p.to < q.to ? 1 : -1))) { for (const t of open(b.tx)) if (!done.some(([a, z]) => t.d >= a && t.d <= z)) out.push(t); done.push([b.from, b.to]); }
  return out.sort((a, b) => a.n - b.n);
}

export function match(accs, own = {}) {
  const E = accs.flatMap((A, i) => A.tx.map(x => ({ ...x, i, od: ['od', 'loan'].includes(A.type) }))).filter(x => !['int', 'chg', 'cash', 'pen', 'ret'].includes(x.k)), C = new Map(), pairs = [], used = new Set(), outs = E.filter(x => x.p < 0).sort((a, b) => a.n - b.n);
  for (const x of E) if (x.p > 0) (C.get(x.p) || C.set(x.p, []).get(x.p)).push(x);
  // बैंक एक-दो दिन बाद जमा दिखाता है: निकासी से 1 दिन पहले से 3 दिन बाद तक
  const pass = (ok, lv) => { for (const o of outs) { if (used.has(o)) continue; const c = (C.get(-o.p) || []).filter(x => !used.has(x) && x.i !== o.i && x.n - o.n >= -1 && x.n - o.n <= 3 && ok(o, x)).sort((a, b) => Math.abs(a.n - o.n) - Math.abs(b.n - o.n) || b.self - a.self)[0]; if (!c) continue; used.add(o); used.add(c); pairs.push({ d: o.d, d2: c.d, a: accs[o.i].a, b: accs[c.i].a, ia: o.i, ib: c.i, amt: c.cr, lv, key: `${o.n}_${c.p}_${accs[o.i].id}_${accs[c.i].id}` }); } };
  pass((o, c) => o.self && c.self, 'sure'); pass((o, c) => o.self || c.self, 'sure'); pass((o, c) => (o.od || c.od) && Math.abs(c.n - o.n) <= 1, 'sure'); pass((o, c) => c.p >= 200000 && c.p % 100000 !== 0 && Math.abs(c.n - o.n) <= 1, 'sure'); pass((o, c) => c.p >= 200000 && (o.od || c.od || Math.abs(c.n - o.n) <= 1), 'maybe');
  for (const p of pairs) p.on = own[p.key] === undefined ? p.lv === 'sure' : !!own[p.key];
  pairs.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)); const sum = (l, f) => r2(l.reduce((s, x) => s + f(x), 0)), on = pairs.filter(p => p.on);
  // अपने नाम का transfer जिसकी दूसरी तरफ़ नहीं मिली: कोई खाता छूटा है
  const lone = E.filter(x => x.self && !used.has(x) && Math.abs(x.p) >= 100000).map(x => ({ a: accs[x.i].a, d: x.d, cr: x.cr, dr: x.dr }));
  return { pairs, on, maybe: pairs.filter(p => p.lv === 'maybe' && own[p.key] === undefined), total: sum(on, p => p.amt), lone, accs: accs.map((A, i) => { const t = (k, s) => sum(A.tx.filter(x => x.k === k), x => x[s]), cr = sum(A.tx, x => x.cr), dr = sum(A.tx, x => x.dr), oi = sum(on.filter(p => p.ib === i), p => p.amt), oo = sum(on.filter(p => p.ia === i), p => p.amt), intIn = t('int', 'cr'), penIn = t('pen', 'cr'), retIn = t('ret', 'cr'), loanIn = sum(A.tx.filter((x, n) => x.k === 'loan' && x.cr && !on.some(p => p.ib === i && p.d2 === x.d && Math.round(p.amt * 100) === x.p && n >= 0)), x => x.cr); return { a: A.a, type: A.type, cr, dr, ownIn: oi, ownOut: oo, intIn, intOut: t('int', 'dr'), chg: t('chg', 'dr'), cash: t('cash', 'cr'), loanIn, penIn, retIn, real: r2(cr - oi - intIn - loanIn - penIn - retIn) }; }) };
}
