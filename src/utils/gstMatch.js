// ════════════════════════════════════════════════════════════════════════════
// utils/gstMatch.js — 🔍 जो CA को भेजा और जो उसने भरा: मिलान, वजह समेत 🆕
// ════════════════════════════════════════════════════════════════════════════
// एक GST नंबर, दो ऐप: return एक ही भरता है, उसमें VP Honda (parts, सर्विस) और MD Automobile (गाड़ी, parts, सर्विस) दोनों के bill होते हैं.
// ⚠️ MD Automobile ऐप में भी यही file है, बस "हमारा" और "दूसरा" उलटे हैं. मिलाने का नियम बदलें तो दोनों जगह.
//   compare(X, files, sent)   X = utils/gstReport.js build(), files = GET /api/ca-report/filed, sent = CA को भेजी आख़िरी रिपोर्ट
// हर bill की हालत कितनी पक्की है, यह साफ़ बताते हैं:
//   ok = नंबर CA की file में मिला · fit = नंबर नहीं दिखता पर पूरा जोड़ मिल गया · no = नहीं चढ़ा · may = शायद यही छूटा · wait = file से पता नहीं चलता
// वजह: sure = हिसाब से साबित · maybe = अंदाज़ा, CA से पूछना है
// ════════════════════════════════════════════════════════════════════════════
import { PDF_CSS, SHOP, dmy, flatNo, goodHsn, keyOf, pdfTable as tbl, ranges, serial } from './gstReport';
import { htmlToPdf } from './domPdf';

const US = 'VP Honda', r2 = n => Math.round((Number(n) || 0) * 100) / 100, sum = (l, f) => r2(l.reduce((s, x) => s + (Number(f(x)) || 0), 0)), rs = n => `${n < 0 ? '−' : ''}₹${Math.abs(r2(n)).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`, some = (l, n = 10) => l.slice(0, n).join(', ') + (l.length > n ? ` और ${l.length - n}` : '');
const Z = () => ({ t: 0, i: 0, c: 0, s: 0 }), add = (a, b) => ({ t: r2(a.t + b.t), i: r2(a.i + (b.i || 0)), c: r2(a.c + b.c), s: r2(a.s + b.s) }), tax = x => r2((x.i || 0) + x.c + x.s);
const eq = (p, q, k = 1.6) => Math.abs(p - q) <= k, tt = y => r2(y.t - y.zero);
// CA की "bill नंबर की कतार": VPHY/25-26 001 और VPHY/25-26/001 एक ही मानो
const split = no => { const m = /^(.*?)(\d+)$/.exec(flatNo(no)); return m ? [m[1], +m[2]] : [flatNo(no), NaN]; };
const span = l => some(l.map(d => (flatNo(d.from) === flatNo(d.to || d.from) ? d.from : `${d.from} से ${d.to}`)), 5);
const inDoc = (d, no) => { const [p, n] = split(no), [a, x] = split(d.from), [b, y] = split(d.to || d.from); return p === a && a === b && n >= x && n <= y; };

/** इस ऐप के bill एक जैसे रूप में */
const mine = X => X.bills.map(b => { const rates = {}; for (const r of b.rows) if (r.taxable) { const k = String(r.pct); rates[k] = add(rates[k] || Z(), { t: r.taxable, c: r.half, s: r.half }); } const bad = b.rows.filter(r => r.pct && /^\d+$/.test(r.hsn) && !goodHsn(r.hsn)); return { no: b.no, d: b.day, n: b.name, svc: b.svc, t: b.taxable, c: b.cgst, s: b.sgst, i: 0, v: b.total, zero: b.zero, disc: 0, cut: 0, rates, badHsn: [...new Set(bad.map(r => r.hsn))], badT: sum(bad, r => r.taxable) }; });
const theirs = f => (f?.data?.bills || []).map(b => ({ ...b, no: String(b.no), zero: r2(b.rates?.['0']?.t || 0), cut: 0, badHsn: [], badT: 0, svc: '' }));
// CA को भेजे bill नंबर 'nos' में "788-876, 878" जैसे लिखे हैं
const inRanges = (txt, no) => String(txt || '').split(',').map(x => x.trim()).some(x => { const m = /^(\d+)-(\d+)$/.exec(x); return m ? /^\d+$/.test(no) && +no >= +m[1] && +no <= +m[2] : flatNo(x) === flatNo(no); });
const total = l => { const R = {}; for (const b of l) for (const [p, x] of Object.entries(b.rates || {})) R[p] = add(R[p] || Z(), x); return { R, taxed: Object.entries(R).filter(([p]) => +p > 0).reduce((a, [, x]) => add(a, x), Z()), zero: r2(R['0']?.t || 0), n: l.length, v: sum(l, b => b.v) }; };
const notIn = k => (k === 1 ? 'नहीं चढ़ा' : 'नहीं चढ़े');
const MH = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];

export function compare(X, files, sent) {
  const get = k => files.filter(f => f.kind === k), r1 = get('r1'), r3 = get('r3b'), r2b = get('r2b')[0], reg = get('reg')[0], oth = get('other')[0];
  const A = mine(X), B = theirs(oth), a = total(A), man = oth?.data?.manual, b = man ? { R: man.R, taxed: Object.entries(man.R).filter(([p]) => +p > 0).reduce((s, [, x]) => add(s, x), Z()), zero: r2(man.R['0']?.t || 0), n: man.n || 0, v: man.v || 0 } : total(B), hasB = !!oth && (B.length > 0 || !!man), nameB = oth?.data?.app || 'MD Automobile';
  // ── CA ने कुल क्या दिखाया: GSTR-1 → CA की सूची → GSTR-3B, जो सबसे साफ़ मिले ──
  let F = null, from = '';
  if (r1.length) { from = 'GSTR-1'; F = r1.map(f => f.data).reduce((s, d) => ({ taxed: add(s.taxed, d.taxed), zero: r2(s.zero + (d.nil || 0) + (d.rates?.['0']?.t || 0)), R: d.rates && s.R ? Object.entries(d.rates).reduce((m, [p, x]) => ({ ...m, [p]: add(m[p] || Z(), x) }), s.R) : null, b2b: [...s.b2b, ...(d.b2b || [])], hsn: d.hsn ? [...(s.hsn || []), ...d.hsn] : s.hsn, docs: d.docs ? [...(s.docs || []), ...d.docs] : s.docs, docN: d.docN === null || d.docN === undefined ? s.docN : (s.docN || 0) + d.docN }), { taxed: Z(), zero: 0, R: {}, b2b: [], hsn: null, docs: null, docN: null }); }
  else if (reg) { from = 'CA की bill सूची'; const t = total(theirs(reg)); F = { taxed: t.taxed, zero: t.zero, R: t.R, b2b: [], hsn: reg.data.hsn?.length ? reg.data.hsn : null, docs: null, docN: t.n }; }
  else if (r3.length) { from = 'GSTR-3B'; F = r3.map(f => f.data).reduce((s, d) => ({ ...s, taxed: add(s.taxed, d.taxed), zero: r2(s.zero + (d.nil || 0)) }), { taxed: Z(), zero: 0, R: null, b2b: [], hsn: null, docs: null, docN: null }); }
  // CA की सूची में एक bill की एक ही पंक्ति हो तो 0% वाली रक़म भी taxable में जुड़ी आती है: उसी bill में GST बराबर हो तो उसे अलग कर दो
  if (F && from === 'CA की bill सूची') { let z = 0; const own = new Map([...B, ...A].map(y => [flatNo(y.no), y])); for (const h of theirs(reg)) { const y = own.get(flatNo(h.no)); if (y?.zero > 0 && !h.zero && eq(h.t, y.t, 2) && eq(tax(h), tax(y), 2)) z += y.zero; } if (z) F = { ...F, zero: r2(F.zero + z), taxed: { ...F.taxed, t: r2(F.taxed.t - z) }, R: null }; }
  const list = reg ? theirs(reg) : [], why = [], put = (lv, t, x, nos) => why.push({ lv, t, x, nos }), out = { from, hasB, manual: !!man, files, a, b, F, why, rows: [], hsn: [], stray: [], itc: null, nameB };
  if (r3[0]) out.r3 = r3.map(f => f.data).reduce((s, d) => ({ taxed: add(s.taxed, d.taxed), zero: r2(s.zero + (d.nil || 0)), itc: r2(s.itc + tax({ ...Z(), ...d.itc })), net: r2(s.net + tax({ ...Z(), ...d.net })) }), { taxed: Z(), zero: 0, itc: 0, net: 0 });
  purchases(X, r2b, out, put);
  if (!F) return { ...out, bills: A.map(x => ({ ...x, st: 'wait' })), other: B.map(x => ({ ...x, st: 'wait' })), verdict: null };

  // ── दर-वार: भरा, हमारा, MD Automobile का, फ़र्क़ ──
  const tolT = Math.min(60, 5 + (a.n + b.n) * 0.5), line = (l, f, x, y, kind, tol = 5) => ({ l, f: r2(f), x: r2(x), y: r2(y), d: r2(f - x - y), kind, tol });
  // PDF में दर नहीं लिखी होती: कुल रक़म और कुल GST से 18% और 5% का हिस्सा निकल आता है (तीसरी दर हो तो नहीं)
  const two = [...Object.keys(a.R), ...Object.keys(b.R)].every(p => ['0', '5', '18'].includes(p));
  if (!F.R && F.taxed.t && two) { const g = tax(F.taxed), t18 = (g - 0.05 * F.taxed.t) / 0.13; if (t18 >= -tolT && t18 <= F.taxed.t + tolT) out.guess = { t18: r2(Math.max(0, t18)), t5: r2(Math.min(F.taxed.t, F.taxed.t - t18)) }; }
  const tolG = Math.max(tolT, 40), part = p => (F.R ? F.R[p]?.t || 0 : out.guess ? (p === '5' ? out.guess.t5 : p === '18' ? out.guess.t18 : null) : null), tolP = F.R ? tolT : tolG;
  if (F.R || out.guess) for (const p of [...new Set(['18', '5', ...Object.keys(F.R || {}), ...Object.keys(a.R), ...Object.keys(b.R)])].filter(p => +p > 0).sort((p, q) => q - p)) out.rows.push({ ...line(`GST ${p}% वाली बिक्री`, part(p), a.R[p]?.t || 0, b.R[p]?.t || 0, p, F.R ? 5 : tolG), est: !F.R });
  else out.rows.push(line('GST लगी हुई बिक्री', F.taxed.t, a.taxed.t, b.taxed.t, 'taxed'));
  out.rows.push(line('GST 0% वाली रक़म', F.zero, a.zero, b.zero, '0'), line('GST (CGST + SGST)', tax(F.taxed), tax(a.taxed), tax(b.taxed), 'gst'));

  // ── bill-वार: पहले नंबर से, फिर वही आख़िरी अंक और वही रक़म ("001" लिखा हो तो भी) ──
  const inReg = new Set(list.map(x => flatNo(x.no))), rows = [...list, ...F.b2b.filter(x => !inReg.has(flatNo(x.no)))], used = new Set(), dupNo = new Set(B.map(x => flatNo(x.no)).filter(k => A.some(y => flatNo(y.no) === k)));
  const L = new Map(); for (const x of rows) { const k = flatNo(x.no); (L.get(k) || L.set(k, []).get(k)).push(x); }
  const near = (l, y) => l.filter(x => !used.has(x)).sort((p, q) => Math.abs(p.t - y.t) + (p.d && p.d !== y.d ? 50 : 0) - Math.abs(q.t - y.t) - (q.d && q.d !== y.d ? 50 : 0))[0];
  const D = F.docs || [], full = !!reg, hit = (h, y, extra = '') => { used.add(h); const df = Math.min(Math.abs(h.t - y.t), Math.abs(h.t - tt(y))); if (df <= 2) return { st: 'ok', note: extra };
    return { st: 'ok', diff: r2(h.t - y.t), dx: r2(h.t - tt(y)), note: Math.abs(h.t - y.v) <= 2 ? `CA ने GST समेत ${rs(h.t)} को बिना GST वाली रक़म लिखा, सही ${rs(y.t)} है` : y.cut && Math.abs(h.t - (tt(y) - y.cut)) <= 2 ? `CA ने DISCOUNT घटाकर ${rs(h.t)} लिखा, bill पर Taxable ${rs(y.t)} है` : `CA ने ${rs(h.t)} लिखा, bill ${rs(y.t)} का है` }; };
  const first = y => { const h = near(L.get(flatNo(y.no)) || [], y); return h && !(dupNo.has(flatNo(y.no)) && Math.abs(h.t - y.t) > Math.max(5, y.t * 0.2)) ? hit(h, y) : null; };
  const again = y => { if (/^\d+$/.test(flatNo(y.no))) return null; const s = split(y.no)[1], h = rows.find(x => !used.has(x) && split(x.no)[1] % 1000 === s % 1000 && [y.t, tt(y), y.v, tt(y) - y.cut].some(v => eq(x.t, v, 2)) && (!x.d || x.d === y.d)); return h ? hit(h, y, `CA ने नंबर "${h.no}" लिखा`) : null; };
  const f1 = A.map(first), pB = B.map(first), pA = f1.map((x, i) => x || again(A[i])), seenA = D.some(d => A.some(y => inDoc(d, y.no))), seenB = D.some(d => B.some(y => inDoc(d, y.no)));
  // कतार में हमारी series का एक भी नंबर नहीं: या तो पूरी छूटी, या CA ने नंबर अपने ढंग से लिखे. रक़म से तय होगा
  const state = (p, y, seen) => p || (full ? { st: 'no' } : D.length && seen ? (D.some(d => inDoc(d, y.no)) ? { st: 'in' } : { st: 'no', doc: 1 }) : { st: 'wait' });
  const SA = A.map((y, i) => ({ ...y, ...state(pA[i], y, seenA) })), SB = B.map((y, i) => ({ ...y, ...state(pB[i], y, seenB) }));
  out.stray = rows.filter(x => !used.has(x)).map(x => ({ no: x.no, d: x.d, n: x.n || x.ctin || '', t: x.t, v: x.v }));

  // ── फ़र्क़ और उसकी वजह ──
  // MD Automobile की file न हो तब भी: किसी दर का हिस्सा हमारे bill से कम है तो हमारा छूटा है
  const less = hasB ? 0 : r2(Object.entries(a.R).filter(([p]) => +p > 0).reduce((s, [p, x]) => { const v = part(p); return v !== null && v < x.t - tolP ? s + x.t - v : s; }, 0)), known = Object.keys(a.R).filter(p => +p > 0).every(p => part(p) !== null);
  const dT = r2(F.taxed.t - a.taxed.t - b.taxed.t), dZ = r2(F.zero - a.zero - b.zero), dG = r2(tax(F.taxed) - tax(a.taxed) - tax(b.taxed)), okT = Math.abs(dT) <= tolT, okG = Math.abs(dG) <= Math.max(5, tolT * 0.3), zAll = r2(a.zero + b.zero);
  const cand = [...SA.map(y => ({ y, w: US })), ...(hasB ? SB.map(y => ({ y, w: nameB })) : [])], late = sent?.nos ? SA.filter(y => !inRanges(sent.nos, y.no)) : []; let missing = null;
  const tests = short => {
    const all = (l, t, x, st) => (l.length && eq(sum(l, tt), short, Math.min(tolP, 5 + l.length * 0.5)) ? ['sure', t(l), x, l, st] : null), VH = 'CA को शायद यह रिपोर्ट मिली ही नहीं।';
    let h = late.length < SA.length && all(late, l => `${l.length} bill CA को भेजी रिपोर्ट में थे ही नहीं`, 'ये bill रिपोर्ट भेजने के बाद ऐप में आए। CA को नई रिपोर्ट भेजें, अगली return में जुड़ जाएँगे।'); if (h) return h;
    if (hasB && b.taxed.t > tolT && eq(b.taxed.t, short, tolT)) return ['sure', `${nameB} का पूरा हिसाब छूटा है`, `छूटी रक़म ${rs(short)} ठीक ${nameB} के जोड़ जितनी है। CA को शायद सिर्फ़ ${US} की रिपोर्ट मिली।`, SB];
    if (a.taxed.t > tolT && eq(a.taxed.t, short, tolP)) return ['sure', `${US} का पूरा हिसाब छूटा है`, `छूटी रक़म ${rs(short)} ठीक ${US} के जोड़ जितनी है। ${VH}`, SA];
    if (hasB) for (const [f, t] of [[y => y.type === 'vehicle', 'की सारी गाड़ियों'], [y => y.type !== 'vehicle', 'के parts और सर्विस']]) { const l = SB.filter(f); if (l.length < SB.length && (h = all(l, x => `${nameB} ${t} के ${x.length} bill छूटे हैं`, `छूटी रक़म ${rs(short)} ठीक इन्हीं के जोड़ जितनी है।`))) return h; }
    const cross = SA.filter(y => y.svc && keyOf(y.svc) !== X.q.k); if (cross.length < SA.length && (h = all(cross, l => `${l.length} bill CA ने दूसरी तिमाही के माने`, 'इनकी सर्विस पिछली तिमाही में हुई थी, bill इस तिमाही में बना। CA से पूछें कि किस return में डाले।'))) return h;
    for (const [l, w] of [[SA, US], ...(hasB ? [[SB, nameB]] : [])]) for (const m of X.q.months) { const x = l.filter(y => y.d?.startsWith(m)); if (x.length < l.length && (h = all(x, z => `${w} के ${MH[+m.slice(5) - 1]} के ${z.length} bill छूटे हैं`, `इस महीने का जोड़ ${rs(sum(x, tt))} है और छूटा भी इतना ही है।`))) return h; }
    const cut = SA.filter(y => y.cut > 0); if (cut.length && eq(sum(cut, y => y.cut), short, Math.max(6, F.R ? 0 : tolP))) return ['sure', `CA ने DISCOUNT घटाकर बिक्री दिखाई: ${cut.length} bill`, `छूटी रक़म ${rs(short)} इन bill की छूट (${rs(sum(cut, y => y.disc))}, GST समेत) जितनी है। छपे bill में छूट GST के बाद है, इसलिए CA से पूछें कि यह ठीक है या नहीं।`, cut, 'cut'];
    const badT = sum(SA, y => y.badT); if (badT > 5 && eq(badT, short, 10)) return ['sure', 'ग़लत HSN वाली चीज़ें छोड़ दीं', `छूटी रक़म उन चीज़ों जितनी है जिनका HSN bill पर ग़लत छपा है (${some([...new Set(SA.flatMap(y => y.badHsn))], 4)})। portal ऐसे HSN नहीं लेता।`, SA.filter(y => y.badT), 'part'];
    const k1 = F.R ? 1.6 : out.guess && !hasB ? 15 : 1.6, dn = [...SA, ...SB].filter(y => y.doc), rest = short - sum(dn, tt), o1 = dn.length && rest > tolT ? cand.filter(c => !c.y.doc && eq(tt(c.y), rest, k1)) : [];
    if (o1.length === 1) return ['maybe', `${dn.length + 1} bill छूटे लगते हैं: ${ranges([...dn.map(y => y.no), o1[0].y.no])}`, `${dn.length === 1 ? 'एक का नंबर' : `${dn.length} के नंबर`} Table 13 में नहीं है, और ${o1[0].y.no} मिलाकर जोड़ ठीक छूटी रक़म ${rs(short)} जितना है।`, [...dn, o1[0].y]];
    const one = cand.filter(c => eq(tt(c.y), short, k1)); if (one.length && one.length <= 6) return [one.length === 1 && k1 < 2 ? 'sure' : 'maybe', one.length === 1 ? `bill ${one[0].y.no} (${one[0].w}) छूटा है` : `इन ${one.length} में से कोई एक bill छूटा है`, `छूटी रक़म ${rs(short)} इसी के बराबर है।`, one.map(c => c.y)];
    if (cand.length <= 500) { const pr = []; for (let i = 0; i < cand.length && pr.length < 4; i++) for (let j = i + 1; j < cand.length; j++) if (eq(tt(cand[i].y) + tt(cand[j].y), short, k1 / 2)) { pr.push([cand[i], cand[j]]); if (pr.length > 3) break; } if (pr.length && pr.length <= 3) return ['maybe', `शायद ये दो bill छूटे: ${pr[0].map(c => `${c.y.no} (${c.w})`).join(' और ')}`, `इन दोनों का जोड़ छूटी रक़म के बराबर है।${pr.length > 1 ? ` ऐसे ${pr.length} जोड़े बनते हैं, इसलिए पक्का नहीं।` : ''} CA से पक्का करें।`, [...new Set(pr.flat().map(c => c.y))]]; }
    return null;
  };
  const gone = dT < -tolT ? -dT : 0, short = Math.max(gone, less), wrong = [...SA, ...SB].filter(y => y.diff), extra = sum(out.stray, x => x.t);
  // Table 13 में नंबर न हो तो भी रक़म जुड़ी हो सकती है: फ़र्क़ उन्हीं bill जितना हो तभी "नहीं चढ़ा" मानो
  const docNo = [...SA, ...SB].filter(y => y.doc); let docMiss = [];
  if (docNo.length && Math.abs(dT + sum(docNo, tt) - extra - sum(wrong, y => y.dx)) > tolT && (!short || tests(short))) { docMiss = docNo; for (const y of docNo) y.st = 'wait'; }
  const listNo = [...SA, ...SB].filter(y => y.st === 'no');
  const left = r2(dT + sum(listNo, tt) - extra - sum(wrong, y => y.dx)), byList = !!(listNo.length || out.stray.length || wrong.length) && Math.abs(left) <= tolT;      // बिना नंबर मिले bill से ही पूरा फ़र्क़ समझ आ गया
  if (short && !listNo.length && !byList) { const h = tests(short); if (h) { put(...h); missing = h; } else put('maybe', `${less ? 'कम से कम ' : ''}${rs(short)} की बिक्री कम दिखाई, वजह हिसाब से नहीं निकली`, hasB ? 'CA से GSTR-1 की JSON या bill की सूची मँगाकर डालें, तब एक-एक bill का पता चलेगा।' : 'MD Automobile की file भी डालें, हो सकता है फ़र्क़ उधर का हो।'); }
  let solved = byList;
  if (!hasB && okT && a.taxed.t > tolT) put('maybe', `CA का पूरा जोड़ सिर्फ़ ${US} जितना है`, 'MD Automobile की गाड़ी, parts, सर्विस वाले bill शायद return में नहीं गए। MD Automobile की file डालकर पक्का करें। उसकी इस तिमाही में बिक्री हुई ही न हो तो सब ठीक है।');
  if (dT > tolT && !byList) {
    if (!hasB) { if (!less) put('maybe', `${rs(dT)} की बिक्री ${US} के bill से ज़्यादा है`, 'यह MD Automobile का हिस्सा होना चाहिए। MD Automobile ऐप की file डालें या उसका जोड़ हाथ से लिखें, तब पक्का होगा।'); }
    else { const z = eq(zAll, dT, tolT) && zAll > 5 && dG > zAll * 0.15, dup = cand.filter(c => eq(tt(c.y), dT)); solved = z; if (z) put('sure', '0% वाली रक़म पर भी GST लगा दिया', `${rs(zAll)} को CA ने GST वाली बिक्री में जोड़ा है। आपके bill पर इस पर GST नहीं लिया गया था, इसलिए यह GST आपकी जेब से जाएगा।`); else if (eq(a.v + b.v - zAll, F.taxed.t, tolT * 2)) put('sure', 'GST समेत वाली रक़म को बिना GST वाली मान लिया', 'CA ने bill का कुल taxable में लिख दिया, इससे GST दो बार लगा।'); else if (dup.length && dup.length < 4) put('maybe', `bill ${dup.map(c => c.y.no).join(' या ')} शायद दो बार चढ़ा`, `ज़्यादा दिखाई रक़म ${rs(dT)} इसी के बराबर है।`, dup.map(c => c.y.no)); else put('maybe', `${rs(dT)} की बिक्री ज़्यादा दिखाई`, `यह न ${US} के bill में है, न ${nameB} के। CA से पूछें कि कौन से bill हैं।`); }
  }
  const zLeft = r2(-dZ - sum(missing ? missing[3].filter(y => y?.no) : listNo, y => y.zero));      // छूटे bill की 0% रक़म दोबारा मत गिनाओ
  if (zAll > 5 && zLeft > Math.max(5, zAll * 0.02) && !why.some(w => /0% वाली रक़म पर/.test(w.t))) put(F.zero < 5 ? 'sure' : 'maybe', `GST 0% वाली ${rs(zLeft)} की रक़म नहीं दिखाई`, 'सर्विस चार्ज, consumable, धुलाई, नंबर प्लेट कवर। return में इनकी जगह Table 8 (Nil / Exempted) है। GST पर असर नहीं, पर कुल बिक्री कम दिखती है। CA तय करें कि इन पर GST लगना चाहिए या नहीं।');
  if (hasB && okT && !okG) put('maybe', `बिक्री मिल गई, पर GST में ${rs(dG)} का फ़र्क़ है`, 'किसी bill पर दर अलग लगी है, जैसे 5% की जगह 18%। "किसका कितना" में दर-वार देखें।');
  for (const p of hasB && okT ? out.rows.filter(r => +r.kind > 0 && Math.abs(r.d) > (F.R ? tolT : tolG)) : []) put('maybe', `${p.kind}% में ${rs(p.d)} का फ़र्क़`, 'कुल मिल रहा है पर दर बदल गई है। CA से पूछें।');
  // एक ही नंबर दोनों ऐप में: इस तिमाही के bill, और इसी वित्तीय साल के हमारे बाक़ी bill
  const yr = new Set(X.nums.filter(x => x.d >= `${+X.q.from.slice(5, 7) >= 4 ? X.q.from.slice(0, 4) : X.q.from.slice(0, 4) - 1}-04-01`).map(x => flatNo(x.no))), clash = B.filter(y => dupNo.has(flatNo(y.no)) || yr.has(flatNo(y.no))).map(y => y.no); out.clash = clash;
  if (clash.length) put('sure', `${clash.length} bill नंबर दोनों ऐप में एक जैसे हैं: ${some(clash, 8)}`, 'एक GST नंबर पर एक साल में हर bill का नंबर अलग होना चाहिए। पुराने छपे bill न बदलें, आगे से एक ऐप की series अलग रखें, और CA को बता दें।', clash);
  if (D.length && !seenA && SA.length && !gone && !less) put('maybe', `bill नंबर की सूची (Table 13) में ${US} के नंबर नहीं दिखे`, `CA ने कतार ${span(D)} लिखी है। हमारे ${ranges(SA.map(y => y.no))} हैं। रक़म में ये शामिल हैं, पर Table 13 में भी लिखने चाहिए।`);
  docMiss = docMiss.filter(y => !missing?.[3].includes(y));
  if (docMiss.length) put('maybe', `${docMiss.length} bill नंबर Table 13 में नहीं दिखे: ${ranges(docMiss.map(y => y.no))}`, `CA ने कतार ${span(D)} लिखी है। रक़म का जोड़ मिलता है, इसलिए ये bill छूटे नहीं लगते, पर नंबर की सूची अधूरी है।`);
  if (out.stray.length) put('maybe', `${out.stray.length} bill CA की file में हैं पर ${hasB ? 'दोनों ऐप में नहीं' : `${US} में नहीं`}`, `${some(out.stray.map(x => x.no), 12)}। ${hasB ? 'CA से पूछें कि ये किसके हैं।' : 'ये MD Automobile के हो सकते हैं। MD Automobile की file डालें।'}`);
  const canc = sum(D, d => d.x), ours = X.cut.length; if (canc > ours) put('maybe', `CA ने ${canc} bill cancelled दिखाए${ours ? `, आपके हिसाब से ${ours} हैं` : ''}`, `कौन से रद्द दिखाए, CA से पूछें।${ours ? '' : ' आपकी तरफ़ से कोई रद्द नहीं है तो ग़लती है।'}`);
  if (F.docN !== null && F.docN !== undefined && !F.docs && from === 'GSTR-1' && hasB && F.docN && F.docN !== a.n + b.n && a.n + b.n - F.docN !== (missing && missing[4] !== 'cut' ? missing[3].length : listNo.length - out.stray.length)) put('maybe', `CA ने ${F.docN} bill दिखाए, दोनों ऐप में मिलाकर ${a.n + b.n} हैं`, `${F.docN < a.n + b.n ? 'कम' : 'ज़्यादा'}: ${Math.abs(a.n + b.n - F.docN)}। Table 13 की गिनती CA से मिलाएँ।`);
  if (r1.length && r3.length) { const d = r2(out.r3.taxed.t - F.taxed.t); if (Math.abs(d) > 5) put('sure', `GSTR-3B में बिक्री GSTR-1 से ${rs(Math.abs(d))} ${d < 0 ? 'कम' : 'ज़्यादा'} है`, 'दोनों return में एक ही रक़म होनी चाहिए, नहीं तो विभाग से notice आ सकता है। CA से तुरंत पूछें।'); }
  const mo = r1.filter(f => f.data.one && f.fp); if (mo.length && mo.length < 3) put('sure', `सिर्फ़ ${mo.map(f => MH[+f.fp.slice(0, 2) - 1]).join(', ')} की GSTR-1 डाली है`, 'यह महीने वाली return है। पूरी तिमाही के मिलान के लिए तीनों महीनों की file डालें।');
  for (const f of r1.filter(f => f.data.pdfT && Math.abs(f.data.pdfT.t - f.data.taxed.t) > 5)) put('sure', 'GSTR-1 की JSON / Excel और PDF की रक़म अलग है', `JSON / Excel में ${rs(f.data.taxed.t)}, PDF में ${rs(f.data.pdfT.t)}। शायद बीच में कुछ बदला गया। मिलान JSON / Excel से हुआ है, आख़िरी वाली file CA से मँगाएँ।`);
  if (r1.some(f => f.data.amend > 0)) put('maybe', 'इस return में पुरानी तिमाही का सुधार भी है', 'Table 9A, 9C या 10 में रक़म है। CA से पूछें कि कौन सा पुराना bill बदला।');
  const draft = files.filter(f => f.data?.draft); if (draft.length) put('sure', 'यह return अभी भरा नहीं गया लगता है', `${draft.map(f => f.name).join(', ')} में ARN नंबर नहीं है। ARN return भरने की रसीद का नंबर होता है। भरने के बाद वाली PDF डालें।`);

  // ── हर bill की आख़िरी हालत और उसकी वजह ──
  const calm = okT && okG && hasB, mis = new Set((missing?.[3] || []).map(y => y.no + y.d)), end = (y, w) => {
    if (y.st === 'ok') return y; if (mis.has(y.no + y.d)) return { ...y, st: missing[4] || (missing[0] === 'sure' ? 'no' : 'may'), note: missing[3].length === 1 ? 'छूटी रक़म ठीक इसी bill जितनी है' : missing[1] };
    if (y.st === 'in') return short && !missing && !byList ? { ...y, st: 'wait', note: 'नंबर की कतार में है, पर कुल रक़म कम है' } : { ...y, st: 'ok', note: '' };
    if (y.st === 'wait') return calm || missing || solved || (w && !hasB && !less && !gone && known) ? { ...y, st: 'fit', note: missing ? 'बाक़ी जोड़ मिलता है' : hasB ? 'पूरा जोड़ मिल गया' : `${Object.keys(y.rates).filter(p => +p > 0).join('%, ')}% वाले हिस्से में समाता है` } : y;
    return { ...y, note: reason(y, w) };
  };
  const got = y => y.st === 'ok' || y.st === 'in', hsnIn = [...SA, ...SB].some(y => got(y) && y.badHsn.length), nearEnd = y => Date.parse(X.q.to) - Date.parse(y.d) < 3 * 864e5, dayIn = [...SA, ...SB].some(y => got(y) && nearEnd(y)), isCross = y => y.svc && keyOf(y.svc) !== X.q.k, crossIn = SA.some(y => got(y) && isCross(y)), lateSet = new Set(late.map(y => y.no));      // वैसे ही दूसरे bill चढ़ गए हों तो वह वजह नहीं हो सकती
  const last = new Map(); for (const y of SA.filter(got)) { const [p, v] = serial(y.no); if (v > (last.get(p)?.v || 0)) last.set(p, { v, no: y.no }); }
  const noneB = SB.length > 1 && SB.every(y => y.st === 'no'), noneA = SA.length > 1 && SA.every(y => y.st === 'no');
  const reason = (y, w) => { const [p, v] = serial(y.no), z = w && last.get(p); return !w && noneB ? `${nameB} का एक भी bill CA की file में नहीं है, शायद उसकी रिपोर्ट CA को मिली ही नहीं` : w && noneA ? `${US} का एक भी bill CA की file में नहीं है, शायद यह रिपोर्ट CA को मिली ही नहीं` : w && lateSet.has(y.no) ? 'CA को भेजी रिपोर्ट में यह bill नहीं था, बाद में ऐप में आया' : z && v > z.v ? `CA की file bill ${z.no} पर ख़त्म है, यह उसके बाद का है` : dupNo.has(flatNo(y.no)) ? `यही नंबर ${w ? nameB : US} के bill पर भी है, CA ने दोहरा समझा होगा` : !crossIn && isCross(y) ? `सर्विस ${dmy(y.svc)} को हुई थी, CA ने पिछली तिमाही में डाला होगा` : !hsnIn && y.badHsn.length ? `HSN ग़लत छपा है (${y.badHsn[0]}), portal ऐसा HSN नहीं लेता, इसलिए छूटा होगा` : y.t - y.zero < 1 ? 'पूरा bill 0% GST का है, CA ने छोड़ा होगा' : !dayIn && nearEnd(y) ? 'तिमाही के आख़िरी दिनों का है, CA तक देर से पहुँचा होगा' : 'वजह ऐप से पता नहीं चलती, CA से पूछें'; };
  out.bills = SA.map(y => end(y, true)); out.other = SB.map(y => end(y, false)); const no = [...out.bills, ...out.other].filter(y => y.st === 'no');
  if (wrong.length) put('sure', `${wrong.length} bill की रक़म अलग चढ़ी: ${some(wrong.map(y => y.no), 10)}`, `${wrong.slice(0, 3).map(y => `${y.no}: ${y.note}`).join('। ')}।`, wrong.map(y => y.no));
  if (listNo.length) { const g = new Map(); for (const [w, li] of [[US, out.bills], [nameB, out.other]]) for (const y of li.filter(y => y.st === 'no')) { const k = `${w}|${y.note}`; (g.get(k) || g.set(k, []).get(k)).push(y.no); } for (const [k, l] of g) { const [w, t] = k.split('|'); put(/पता नहीं|होगा|शायद/.test(t) ? 'maybe' : 'sure', `${w} ${l.length === 1 ? 'का' : 'के'} ${l.length} bill ${notIn(l.length)}: ${ranges(l).length < 90 ? ranges(l) : some(l, 12)}`, `${t}।`, l); } }

  // ── HSN: CA 4, 6 या 8 अंक में लिख सकता है, इसलिए पहले 4 अंक से मिलाओ ──
  if (F.hsn) {
    const m = new Map(), row = h => { const k = String(h).slice(0, 4); return m.get(k) || m.set(k, { h: k, f: 0, x: 0, y: 0 }).get(k); }; for (const x of F.hsn) row(x.h).f += x.t; for (const x of X.hsn) if (x.hsn) row(x.hsn).x += x.taxable; for (const x of oth?.data?.hsn || []) row(x.h).y += x.t; out.hsn = [...m.values()].map(x => ({ ...x, f: r2(x.f), x: r2(x.x), y: r2(x.y), d: r2(x.f - x.x - x.y) })).sort((p, q) => Math.abs(q.d) - Math.abs(p.d) || q.f - p.f);
    const s = m.get('8711'), c = m.get('8703'); if (s && c && s.f - s.x - s.y < -tolT && c.f - c.x - c.y > tolT) put('sure', `MD Automobile की scooter के ${rs(Math.min(s.x + s.y - s.f, c.f - c.x - c.y))} HSN 8703 में दिखाए`, 'दोपहिया का HSN 8711 है, 8703 कार और सवारी तिपहिया का। GST की दर दोनों में 5% है, पर HSN Summary में सही लिखना चाहिए।');
  }
  // ── फ़ैसला ──
  const nOk = out.bills.filter(y => y.st === 'ok' || y.st === 'fit').length, cutOnly = missing?.[4] === 'cut';
  out.verdict = no.length ? { lv: 'red', t: `${no.length} bill ${notIn(no.length)}`, x: `${US} के ${out.bills.filter(y => y.st === 'no').length}${hasB ? `, ${nameB} के ${out.other.filter(y => y.st === 'no').length}` : ''}। वजह नीचे है।` }
    : short && !cutOnly && !byList ? { lv: 'red', t: `${less ? 'कम से कम ' : ''}${rs(short)} की बिक्री कम चढ़ी है`, x: 'वजह नीचे देखें और CA से पूछें।' }
      : !hasB && dT > tolT ? { lv: 'amber', t: `${US} का चढ़ा लगता है, पक्का MD Automobile की file से होगा`, x: `CA ने कुल ${rs(F.taxed.t)} दिखाए। उसमें ${US} के ${rs(a.taxed.t)} हैं, बाक़ी ${rs(dT)} MD Automobile का होना चाहिए।` }
        : cutOnly || dT > tolT || (hasB && !okG) || (!hasB && okT) || why.some(w => w.lv === 'sure') || out.stray.length || wrong.length ? { lv: 'amber', t: 'बिक्री चढ़ गई, पर कुछ बातें पूछनी हैं', x: 'नीचे लिखी बातें CA से साफ़ करें।' }
          : { lv: 'green', t: 'सब चढ़ गया', x: `${from} का जोड़ ${hasB ? 'दोनों ऐप के' : `${US} के`} bill से मिलता है।` };
  if (!SA.length && !SB.length) out.verdict = { lv: 'amber', t: 'मिलाने को कोई bill नहीं', x: `CA ने ${rs(F.taxed.t)} दिखाए, पर ऐप में इस तिमाही का कोई bill नहीं है। तिमाही सही चुनी है, यह देख लें।` };
  out.nOk = nOk; out.dT = dT; out.dZ = dZ; out.dG = dG; return out;
}

/** 📥 हमारी ख़रीद का GST सप्लायर की GSTR-2B में दिखता है या नहीं. Excel में सप्लायर का bill नंबर नहीं होता, इसलिए नाम से */
function purchases(X, r2b, out, put) {
  if (r2b) { const m = new Map(); for (const x of r2b.data.list || []) { const g = m.get(x.gstin) || { gstin: x.gstin, name: x.name, n: 0, t: 0, g: 0, no: 0 }; g.n++; g.t = r2(g.t + x.t); g.g = r2(g.g + x.i + x.c + x.s); if (!x.ok) g.no++; m.set(x.gstin, g); } out.itc = { sup: [...m.values()].sort((p, q) => q.g - p.g), g: sum(r2b.data.list || [], x => x.i + x.c + x.s) }; }
  const words = s => String(s).toUpperCase().split(/[^A-Z]+/).filter(x => x.length > 2 && !/^(THE|AND|SHRI|SHREE|AUTO|AUTOMOBILES?|PARTS|HONDA|MOTORS?|PVT|PRIVATE|LTD|LIMITED|LLP|INDIA|COMPANY|ENTERPRISES?|TRADERS?|ACCESSOR.*)$/.test(x));
  out.buy = X.B.sup.filter(s => s.gst > 0).map(s => { const w = words(s.sup), hit = out.itc?.sup.find(g => w.some(x => words(g.name).includes(x))); return { ...s, in2b: out.itc ? (hit ? hit.g : 0) : null, as: hit?.name || '' }; });
  if (!out.itc) return;
  for (const s of out.buy) {
    if (!s.as) put('maybe', `${s.sup} की ख़रीद GSTR-2B में नहीं दिखी`, `ऐप में इस पर GST ${rs(s.gst)} है। सप्लायर ने अपनी return नहीं भरी या bill पर आपका GSTIN नहीं डाला। तब तक यह GST वापस नहीं मिलता। सप्लायर से बात करें।`);
    else if (s.gst - s.in2b > Math.max(50, s.gst * 0.02)) put('maybe', `${s.sup} का GST GSTR-2B में ${rs(s.gst - s.in2b)} कम है`, `ऐप में ${rs(s.gst)}, GSTR-2B में ${rs(s.in2b)}। कोई bill सप्लायर ने नहीं चढ़ाया या अगले महीने में चढ़ाया। सप्लायर से बात करें।`);
  }
}
export const ST = { ok: ['✅', 'चढ़ा', '#166534'], fit: ['✅', 'जोड़ से मिला', '#15803d'], no: ['❌', 'नहीं चढ़ा', '#b91c1c'], may: ['🟡', 'शायद छूटा', '#b45309'], part: ['🟠', 'कुछ हिस्सा छूटा', '#c2410c'], cut: ['🟠', 'छूट घटाकर चढ़ा', '#c2410c'], wait: ['❔', 'पता नहीं', '#64748b'] };

/** CA से पूछने का संदेश */
export function askText(R, X, ca) {
  // पढ़ने वाला CA है: "CA से पूछें" जैसी बातें हटाओ, "CA ने" की जगह "आपने"
  const you = s => s.replace(/CA ने/g, 'आपने').replace(/CA को/g, 'आपको').replace(/CA की file/g, 'आपकी file'), skip = /CA से|CA तय|वजह ऐप से|(file|PDF) (भी )?डाल(ें|कर)|file डालें या|सप्लायर से|आपकी तरफ़|"किसका कितना"/;
  const q = R.why.filter(w => !/file नहीं|सिर्फ़ .* की GSTR-1 डाली/.test(w.t)).map((w, i) => { const x = w.x.split('।').map(s => s.trim()).filter(s => s && !skip.test(s)).join('। '); return `${i + 1}. ${you(w.t)}।${x ? ` ${you(x)}।` : /नहीं चढ़|अलग/.test(w.t) ? ' कृपया बताएँ क्यों।' : ' कृपया देख लें।'}`; }); return `नमस्ते${ca ? ` ${ca} जी` : ''},\n\n${SHOP.name} (GSTIN ${SHOP.gstin}) की ${X.q.hi} (${X.q.fq}) की ${R.from} अपने bill से मिलाई।\n\nआपने दिखाया: ${rs(R.F.taxed.t)} (GST वाली) + ${rs(R.F.zero)} (0%)\n${US} (parts, सर्विस): ${rs(R.a.taxed.t)} + ${rs(R.a.zero)}${R.hasB ? `\n${R.nameB} (गाड़ी, parts, सर्विस): ${rs(R.b.taxed.t)} + ${rs(R.b.zero)}` : ''}\n\n${q.length ? `कृपया ये बातें देख लें:\n\n${q.join('\n\n')}` : 'सब मिल रहा है, धन्यवाद।'}\n\n${SHOP.name}, भोपाल\n${SHOP.phone}`;
}

// ── 📄 मिलान की PDF ─────────────────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), n2 = v => r2(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function matchHtml(R, X) {
  const V = { red: '#fef2f2', amber: '#fffbeb', green: '#f0fdf4' }[R.verdict.lv], show = l => l.filter(y => !['ok', 'fit'].includes(y.st) || y.diff || y.note?.startsWith('CA ने')), bills = (l, t) => (l.length ? `<h2 class="cut">${t}</h2>${tbl([18, 12, 23, 12, 13, 22], [['Bill No'], ['तारीख़', 'c'], ['ग्राहक'], ['रक़म', 'r'], ['हालत'], ['वजह']], l.map(y => [esc(y.no), dmy(y.d), esc(y.n), n2(y.v), y.diff ? 'रक़म अलग' : ST[y.st][1], esc(y.note || '')]))}` : ''), hs = R.hsn.filter(h => Math.abs(h.d) > 5);
  return `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><title>GST_Milan</title><style>${PDF_CSS}.big td{font-size:14px;padding:8px 10px;font-weight:700}</style></head><body><div class="pg"><h1>${SHOP.name}</h1><div class="sub">GSTIN: <b>${SHOP.gstin}</b></div><h2 style="font-size:15px">CA ने जो भरा, उसका अपने bill से मिलान (${US} ऐप)</h2><div class="sub">${X.q.hi} (${X.q.fq}) &nbsp;|&nbsp; किससे मिलाया: ${esc(R.files.filter(f => f.kind !== 'other').map(f => f.name).join(', '))} &nbsp;|&nbsp; ${dmy(X.today)}</div>
<table class="big" style="margin-top:8px"><tr><td style="background:${V}">${esc(R.verdict.t)}<br><span style="font-size:11.5px;font-weight:400">${esc(R.verdict.x)}</span></td></tr></table>
<h2>किसका कितना</h2>${tbl([28, 18, 18, 18, 18], [['क्या'], ['CA ने दिखाया', 'r'], [US, 'r'], [R.hasB ? esc(R.nameB) : 'MD Automobile (file नहीं डाली)', 'r'], ['फ़र्क़', 'r']], R.rows.map(r => [r.l + (r.est ? '<br>(जोड़ से निकाला)' : ''), n2(r.f), n2(r.x), R.hasB ? n2(r.y) : '', Math.abs(r.d) > r.tol ? `<span class="bad">${n2(r.d)}</span>` : n2(r.d)]))}
${R.why.length ? `<h2 class="cut">क्या नहीं मिला और क्यों</h2><table class="nt"><colgroup><col style="width:4%"><col style="width:96%"></colgroup>${R.why.map((w, i) => `<tr><td>${i + 1}.</td><td><b>${esc(w.t)}</b> (${w.lv === 'sure' ? 'पक्का' : 'अंदाज़ा'})<br>${esc(w.x)}</td></tr>`).join('')}</table>` : ''}
${bills(show(R.bills), `${US} के bill जो नहीं चढ़े या देखने हैं`)}${bills(show(R.other), `${esc(R.nameB)} के bill जो नहीं चढ़े या देखने हैं`)}
${R.stray.length ? `<h2 class="cut">CA की file में हैं, पर ${R.hasB ? 'दोनों ऐप में नहीं' : `${US} में नहीं`}</h2>${tbl([20, 18, 42, 20], [['Bill No', 'c'], ['तारीख़', 'c'], ['नाम'], ['Taxable', 'r']], R.stray.slice(0, 200).map(x => [esc(x.no), dmy(x.d), esc(x.n), n2(x.t)]))}` : ''}
${hs.length ? `<h2 class="cut">HSN का फ़र्क़ (पहले 4 अंक)</h2>${tbl([20, 20, 20, 20, 20], [['HSN'], ['CA ने दिखाया', 'r'], [US, 'r'], [esc(R.nameB), 'r'], ['फ़र्क़', 'r']], hs.map(h => [esc(h.h), n2(h.f), n2(h.x), n2(h.y), n2(h.d)]))}` : ''}
</div></body></html>`;
}
export async function matchPdf(R, X) { const n = `GST_Milan_CA_${X.q.file}_${dmy(X.today)}`; return new File([await htmlToPdf(matchHtml(R, X), n, { foot: `${SHOP.name}   |   GST Milan ${X.q.en}   |   VP Honda` })], `${n}.pdf`, { type: 'application/pdf' }); }
