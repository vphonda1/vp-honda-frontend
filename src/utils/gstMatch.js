// ════════════════════════════════════════════════════════════════════════════
// utils/gstMatch.js — 🔍 जो CA को भेजा और जो उसने भरा: मिलान, वजह समेत 🆕
// ════════════════════════════════════════════════════════════════════════════
// एक GST नंबर, दो ऐप: return एक ही भरता है, उसमें VP Honda (parts, सर्विस) और MD Automobile (गाड़ी, सर्विस, parts) दोनों के bill होते हैं.
//   compare(X, files, sent)   X = utils/gstReport.js build(), files = GET /api/ca-report/filed, sent = CA को भेजी आख़िरी रिपोर्ट
// हर bill की हालत कितनी पक्की है, यह साफ़ बताते हैं:
//   ok = नंबर CA की file में मिला · fit = नंबर नहीं दिखता पर पूरा जोड़ मिल गया · no = नहीं चढ़ा · may = शायद यही छूटा · wait = file से पता नहीं चलता
// वजह: sure = हिसाब से साबित · maybe = अंदाज़ा, CA से पूछना है
// ════════════════════════════════════════════════════════════════════════════
import { dmy, keyOf, quarterOf } from './gstReport';
import { normNo } from './gstFiled';
import { htmlToPdf } from './domPdf';

const r2 = n => Math.round((Number(n) || 0) * 100) / 100, sum = (l, f) => r2(l.reduce((s, x) => s + (Number(f(x)) || 0), 0)), rs = n => `${n < 0 ? '−' : ''}₹${Math.abs(r2(n)).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`, some = (l, n = 10) => l.slice(0, n).join(', ') + (l.length > n ? ` और ${l.length - n}` : '');
const Z = () => ({ t: 0, i: 0, c: 0, s: 0 }), add = (a, b) => ({ t: r2(a.t + b.t), i: r2(a.i + (b.i || 0)), c: r2(a.c + b.c), s: r2(a.s + b.s) }), tax = x => r2((x.i || 0) + x.c + x.s);
const okHsn = h => /^(\d{4}|\d{6}|\d{8})$/.test(h);
/** 788, 789, 790, 792 → "788-790, 792" */
export function ranges(nos) {
  const n = [...new Set(nos.filter(x => /^\d+$/.test(x)).map(Number))].sort((a, b) => a - b), out = []; for (const v of n) { const l = out.at(-1); if (l && l[1] === v - 1) l[1] = v; else out.push([v, v]); }
  return [...out.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)), ...nos.filter(x => !/^\d+$/.test(x))].join(', ');
}
const inRanges = (txt, no) => String(txt || '').split(',').map(s => s.trim()).some(s => { const m = /^(\d+)-(\d+)$/.exec(s); return m ? /^\d+$/.test(no) && +no >= +m[1] && +no <= +m[2] : normNo(s) === normNo(no); });
const split = no => { const m = /^(.*?)(\d+)$/.exec(normNo(no)); return m ? [m[1], +m[2]] : [normNo(no), NaN]; };
const covers = (d, no) => { const [p, n] = split(no), [a, x] = split(d.from), [b, y] = split(d.to || d.from); return p === a && a === b && n >= x && n <= y; };

/** इस ऐप के bill एक जैसे रूप में */
const mine = X => X.bills.map(b => { const rates = {}; for (const r of b.rows) if (r.taxable) { const k = String(r.pct); rates[k] = add(rates[k] || Z(), { t: r.taxable, c: r.half, s: r.half }); } return { no: b.no, d: b.day, n: b.name, svc: b.svc, t: b.taxable, c: b.cgst, s: b.sgst, i: 0, v: b.total, zero: b.zero, rates, badHsn: [...new Set(b.rows.filter(r => /^\d+$/.test(r.hsn) && !okHsn(r.hsn)).map(r => r.hsn))], badT: sum(b.rows.filter(r => r.pct && /^\d+$/.test(r.hsn) && !okHsn(r.hsn)), r => r.taxable) }; });
const theirs = f => (f?.data?.bills || []).map(b => ({ ...b, no: String(b.no), zero: r2(b.rates?.['0']?.t || 0), badHsn: [], badT: 0, svc: '' }));
const total = l => { const R = {}; for (const b of l) for (const [p, x] of Object.entries(b.rates || {})) R[p] = add(R[p] || Z(), x); return { R, taxed: Object.entries(R).filter(([p]) => +p > 0).reduce((a, [, x]) => add(a, x), Z()), zero: r2(R['0']?.t || 0), n: l.length, v: sum(l, b => b.v) }; };

export function compare(X, files, sent) {
  const get = k => files.filter(f => f.kind === k), r1 = get('r1'), r3 = get('r3b'), r2b = get('r2b')[0], reg = get('reg')[0], oth = get('other')[0];
  const A = mine(X), B = theirs(oth), a = total(A), man = oth?.data?.manual, b = man ? { R: man.R, taxed: Object.entries(man.R).filter(([p]) => +p > 0).reduce((s, [, x]) => add(s, x), Z()), zero: r2(man.R['0']?.t || 0), n: man.n || 0, v: man.v || 0 } : total(B), hasB = !!oth && (B.length > 0 || !!man);
  // ── CA ने कुल क्या दिखाया: GSTR-1 → CA की सूची → GSTR-3B, जो सबसे साफ़ मिले ──
  let F = null, from = '';
  if (r1.length) { from = 'GSTR-1'; F = r1.map(f => f.data).reduce((s, d) => ({ taxed: add(s.taxed, d.taxed), zero: r2(s.zero + (d.nil || 0) + (d.rates?.['0']?.t || 0)), R: d.rates && s.R ? Object.entries(d.rates).reduce((m, [p, x]) => ({ ...m, [p]: add(m[p] || Z(), x) }), s.R) : null, b2b: [...s.b2b, ...(d.b2b || [])], hsn: d.hsn ? [...(s.hsn || []), ...d.hsn] : s.hsn, docs: d.docs ? [...(s.docs || []), ...d.docs] : s.docs, docN: d.docN === null || d.docN === undefined ? s.docN : (s.docN || 0) + d.docN }), { taxed: Z(), zero: 0, R: {}, b2b: [], hsn: null, docs: null, docN: null }); }
  else if (reg) { from = 'CA की bill सूची'; const t = total(theirs(reg)); F = { taxed: t.taxed, zero: t.zero, R: t.R, b2b: [], hsn: null, docs: null, docN: t.n }; }
  else if (r3.length) { from = 'GSTR-3B'; F = r3.map(f => f.data).reduce((s, d) => ({ ...s, taxed: add(s.taxed, d.taxed), zero: r2(s.zero + (d.nil || 0)) }), { taxed: Z(), zero: 0, R: null, b2b: [], hsn: null, docs: null, docN: null }); }
  // CA की सूची में एक bill की एक ही पंक्ति हो तो 0% वाली रक़म भी taxable में जुड़ी आती है: उसी bill में GST बराबर हो तो उसे अलग कर दो
  if (F && from === 'CA की bill सूची') { let z = 0; const own = new Map([...B, ...A].map(y => [normNo(y.no), y])); for (const h of theirs(reg)) { const y = own.get(normNo(h.no)); if (y?.zero > 0 && !h.zero && Math.abs(h.t - y.t) <= 2 && Math.abs(tax(h) - tax(y)) <= 2) z += y.zero; } F = { ...F, zero: r2(F.zero + z), taxed: { ...F.taxed, t: r2(F.taxed.t - z) }, R: null }; }
  const list = reg ? theirs(reg) : [], why = [], put = (lv, t, x, nos) => why.push({ lv, t, x, nos }), out = { from, hasB, manual: !!man, files, a, b, F, why, rows: [], hsn: [], stray: [], itc: null };
  if (r3[0]) out.r3 = r3.map(f => f.data).reduce((s, d) => ({ taxed: add(s.taxed, d.taxed), zero: r2(s.zero + (d.nil || 0)), itc: r2(s.itc + tax({ ...Z(), ...d.itc })), net: r2(s.net + tax({ ...Z(), ...d.net })) }), { taxed: Z(), zero: 0, itc: 0, net: 0 });
  if (r2b) { const m = new Map(); for (const x of r2b.data.list || []) { const g = m.get(x.gstin) || { gstin: x.gstin, name: x.name, n: 0, t: 0, g: 0, no: 0 }; g.n++; g.t = r2(g.t + x.t); g.g = r2(g.g + x.i + x.c + x.s); if (!x.ok) g.no++; m.set(x.gstin, g); } out.itc = { sup: [...m.values()].sort((p, q) => q.g - p.g), g: sum(r2b.data.list, x => x.i + x.c + x.s) }; }
  // 📥 हमारी ख़रीद का GST: सप्लायर GSTR-2B में दिखता है या नहीं
  out.buy = X.B.sup.filter(s => s.gst > 0).map(s => { const w = s.sup.split(/[^A-Z]+/).filter(x => x.length > 2 && !/^(THE|AND|SHRI|SHREE|AUTO|PARTS|HONDA|MOTORS?|ACCESSOR.*)$/.test(x)), hit = out.itc?.sup.find(g => w.some(x => String(g.name).toUpperCase().includes(x))); return { ...s, in2b: out.itc ? (hit ? hit.g : 0) : null, as: hit?.name || '' }; });
  for (const s of out.itc ? out.buy.filter(s => !s.as) : []) put('maybe', `${s.sup} की ख़रीद GSTR-2B में नहीं दिखी`, `ऐप में इस पर GST ${rs(s.gst)} है। सप्लायर ने अपनी return नहीं भरी या bill पर आपका GSTIN नहीं डाला। तब तक यह GST वापस नहीं मिलता। सप्लायर से बात करें।`);
  if (!F) return { ...out, bills: A.map(x => ({ ...x, st: 'wait' })), other: B.map(x => ({ ...x, st: 'wait' })), verdict: null };

  // ── दर-वार: भरा, हमारा, MD का, फ़र्क़ ──
  const tolT = Math.min(60, 5 + (a.n + b.n) * 0.5), line = (l, f, x, y, kind) => ({ l, f: r2(f), x: r2(x), y: r2(y), d: r2(f - x - y), kind });
  if (F.R) for (const p of [...new Set([...Object.keys(F.R), ...Object.keys(a.R), ...Object.keys(b.R)])].filter(p => +p > 0).sort((p, q) => q - p)) out.rows.push(line(`GST ${p}% वाली बिक्री`, F.R[p]?.t || 0, a.R[p]?.t || 0, b.R[p]?.t || 0, p));
  else out.rows.push(line('GST लगी हुई बिक्री', F.taxed.t, a.taxed.t, b.taxed.t, 'taxed'));
  out.rows.push(line('GST 0% वाली रक़म', F.zero, a.zero, b.zero, '0'), line('GST (CGST + SGST)', tax(F.taxed), tax(a.taxed), tax(b.taxed), 'gst'));
  // PDF में दर नहीं लिखी होती: कुल रक़म और कुल GST से 18% और 5% का हिस्सा निकल आता है
  if (!F.R && F.taxed.t) { const g = tax(F.taxed), t18 = (g - 0.05 * F.taxed.t) / 0.13; if (t18 >= -tolT && t18 <= F.taxed.t + tolT) out.guess = { t18: r2(Math.max(0, t18)), t5: r2(Math.max(0, F.taxed.t - t18)) }; }

  // ── bill-वार ──
  const L = new Map(); const inReg = new Set(list.map(x => normNo(x.no))); for (const x of [...list, ...F.b2b.filter(x => !inReg.has(normNo(x.no)))]) { const k = normNo(x.no); (L.get(k) || L.set(k, []).get(k)).push(x); } const dupNo = new Set(B.map(x => normNo(x.no)).filter(k => A.some(y => normNo(y.no) === k))), used = new Set();
  const near = (l, y) => l.filter(x => !used.has(x)).sort((p, q) => Math.abs(p.t - y.t) + (p.d && p.d !== y.d ? 50 : 0) - Math.abs(q.t - y.t) - (q.d && q.d !== y.d ? 50 : 0))[0];
  const D = (F.docs || []), full = !!reg, state = y => {
    const h = near(L.get(normNo(y.no)) || [], y); if (h && !(dupNo.has(normNo(y.no)) && Math.abs(h.t - y.t) > Math.max(5, y.t * 0.2))) { used.add(h); const df = Math.min(Math.abs(h.t - y.t), Math.abs(h.t - (y.t - y.zero))); return df <= 2 ? { st: 'ok' } : { st: 'ok', diff: r2(h.t - y.t), dx: r2(h.t - y.t + y.zero), note: Math.abs(h.t - y.v) <= 2 ? `CA ने GST समेत ${rs(h.t)} को बिना GST वाली रक़म लिखा, सही ${rs(y.t)} है` : `CA ने ${rs(h.t)} लिखा, bill ${rs(y.t)} का है` }; }
    if (full) return { st: 'no' }; if (D.length) return D.some(d => covers(d, y.no)) ? { st: 'in' } : { st: 'no' }; return { st: 'wait' };
  };
  const SA = A.map(y => ({ ...y, ...state(y) })), SB = B.map(y => ({ ...y, ...state(y) }));
  out.stray = [...L.values()].flat().filter(x => !used.has(x)).map(x => ({ no: x.no, d: x.d, n: x.n || x.ctin || '', t: x.t, v: x.v }));

  // ── फ़र्क़ और उसकी वजह ──
  const a18 = a.R['18']?.t || 0, av18 = F.R ? F.R['18']?.t || 0 : out.guess ? out.guess.t18 : null, less = !hasB && av18 !== null && av18 < a18 - tolT ? r2(a18 - av18) : 0;      // MD की file न हो तब भी: 18% का हिस्सा हमारे bill से कम है तो हमारा छूटा है
  const dT = r2(F.taxed.t - a.taxed.t - b.taxed.t), dZ = r2(F.zero - a.zero - b.zero), dG = r2(tax(F.taxed) - tax(a.taxed) - tax(b.taxed)), okT = Math.abs(dT) <= tolT, okG = Math.abs(dG) <= Math.max(5, tolT * 0.3), zAll = r2(a.zero + b.zero), eq = (p, q, k = 1.6) => Math.abs(p - q) <= k;
  const nameB = oth?.data?.app || 'MD Automobile', cand = (hasB ? [...SA.map(y => ({ y, w: 'VP Honda' })), ...SB.map(y => ({ y, w: nameB }))] : SA.map(y => ({ y, w: 'VP Honda' }))), tt = y => r2(y.t - y.zero); let missing = null;
  const tests = (short) => {
    // sent में bill नंबर लिखे हों तभी पता चलता है कि रिपोर्ट के बाद क्या जुड़ा
    const late = sent?.nos ? SA.filter(y => !inRanges(sent.nos, y.no)) : []; if (late.length && eq(sum(late, tt), short, tolT)) return ['sure', `${late.length} bill CA को भेजी रिपोर्ट में थे ही नहीं`, 'ये bill रिपोर्ट भेजने के बाद ऐप में आए। CA को नई रिपोर्ट भेजें, अगली return में जुड़ जाएँगे।', late];
    if (hasB && b.taxed.t > tolT && eq(b.taxed.t, short, tolT)) return ['sure', `${nameB} का पूरा हिसाब छूटा है`, `छूटी रक़म ${rs(short)} ठीक ${nameB} के जोड़ जितनी है। CA को शायद सिर्फ़ VP Honda की रिपोर्ट मिली।`, SB];
    if (a.taxed.t > tolT && eq(a.taxed.t, short, tolT)) return ['sure', 'VP Honda का पूरा हिसाब छूटा है', `छूटी रक़म ${rs(short)} ठीक VP Honda के parts और सर्विस के जोड़ जितनी है। CA को शायद यह रिपोर्ट मिली ही नहीं।`, SA];
    for (const [l, w] of [[SA, 'VP Honda'], ...(hasB ? [[SB, nameB]] : [])]) for (const m of X.q.months) { const x = l.filter(y => y.d?.startsWith(m)); if (x.length && x.length < l.length && eq(sum(x, tt), short, Math.min(tolT, 5 + x.length * 0.5))) return ['sure', `${w} के ${MH[+m.slice(5) - 1]} के ${x.length} bill छूटे हैं`, `इस महीने का जोड़ ${rs(sum(x, tt))} है और छूटा भी इतना ही है।`, x]; }
    const cross = SA.filter(y => y.svc && keyOf(y.svc) !== X.q.k); if (cross.length && eq(sum(cross, tt), short, 5 + cross.length * 0.5)) return ['sure', `${cross.length} bill CA ने दूसरी तिमाही के माने`, 'इनकी सर्विस पिछली तिमाही में हुई थी, bill इस तिमाही में बना। CA से पूछें कि किस return में डाले।', cross];
    const badT = sum(SA, y => y.badT); if (badT > 5 && eq(badT, short, 10)) return ['sure', 'ग़लत HSN वाले parts छोड़ दिए', `छूटी रक़म उन parts जितनी है जिनका HSN bill पर ग़लत छपा है (${some([...new Set(SA.flatMap(y => y.badHsn))], 4)})। portal ऐसे HSN नहीं लेता।`, SA.filter(y => y.badT), 'part'];
    const one = cand.filter(c => eq(tt(c.y), short)); if (one.length && one.length <= 6) return [one.length === 1 ? 'sure' : 'maybe', one.length === 1 ? `Bill ${one[0].y.no} (${one[0].w}) छूटा है` : `इन ${one.length} में से कोई एक bill छूटा है`, `छूटी रक़म ${rs(short)} इसी के बराबर है।`, one.map(c => c.y)];
    if (cand.length <= 500) { const two = []; for (let i = 0; i < cand.length && two.length < 4; i++) for (let j = i + 1; j < cand.length; j++) if (eq(tt(cand[i].y) + tt(cand[j].y), short, 0.6)) { two.push([cand[i], cand[j]]); if (two.length > 3) break; } if (two.length && two.length <= 3) return ['maybe', `शायद ये दो bill छूटे: ${two[0].map(c => `${c.y.no} (${c.w})`).join(' और ')}`, 'इन दोनों का जोड़ छूटी रक़म के बराबर है। CA से पक्का करें।', two[0].map(c => c.y)]; }
    return null;
  };
  const listNo = [...SA.filter(y => y.st === 'no'), ...SB.filter(y => y.st === 'no')], short = dT < -tolT ? -dT : less, wrong = [...SA, ...SB].filter(y => y.diff), extra = sum(out.stray, x => x.t);
  const left = r2(dT + sum(listNo, tt) - extra - sum(wrong, y => y.dx)), byList = !!(listNo.length || out.stray.length || wrong.length) && Math.abs(left) <= tolT;      // बिना नंबर मिले bill से ही पूरा फ़र्क़ समझ आ गया
  if (short && !listNo.length) { const h = tests(short); if (h) { put(...h); missing = h; } else put('maybe', `${less ? 'कम से कम ' : ''}${rs(short)} की बिक्री कम दिखाई, वजह हिसाब से नहीं निकली`, hasB ? 'CA से GSTR-1 की JSON या bill की सूची मँगाकर डालें, तब एक-एक bill का पता चलेगा।' : 'MD Automobile की file भी डालें, हो सकता है फ़र्क़ उधर का हो।'); }
  let solved = byList;
  if (dT > tolT && !byList) {
    if (!hasB) { if (!less) put('maybe', `${rs(dT)} की बिक्री VP Honda के bill से ज़्यादा है`, `यह MD Automobile का हिस्सा होना चाहिए। MD ऐप की file डालें या उसका जोड़ हाथ से लिखें, तब पक्का होगा।`); }
    else { const z = eq(zAll, dT, tolT) && zAll > 5 && dG > zAll * 0.15, dup = cand.filter(c => eq(tt(c.y), dT)); solved = z; if (z) put('sure', '0% वाली रक़म पर भी GST लगा दिया', `सर्विस चार्ज, consumable वग़ैरह के ${rs(zAll)} को CA ने GST वाली बिक्री में जोड़ा है। आपके bill पर इन पर GST नहीं लिया गया था, इसलिए यह GST आपकी जेब से जाएगा।`); else if (eq(a.v + b.v - zAll, F.taxed.t, tolT * 2)) put('sure', 'GST समेत वाली रक़म को बिना GST वाली मान लिया', 'CA ने bill का कुल taxable में लिख दिया, इससे GST दो बार लगा।'); else if (dup.length && dup.length < 4) put('maybe', `Bill ${dup.map(c => c.y.no).join(' या ')} शायद दो बार चढ़ा`, `ज़्यादा दिखाई रक़म ${rs(dT)} इसी के बराबर है।`, dup.map(c => c.y.no)); else put('maybe', `${rs(dT)} की बिक्री ज़्यादा दिखाई`, 'यह न VP Honda के bill में है, न MD Automobile के। CA से पूछें कि कौन से bill हैं।'); }
  }
  const zLeft = r2(-dZ - sum(missing ? missing[3].filter(y => y?.no) : listNo, y => y.zero));      // छूटे bill की 0% रक़म दोबारा मत गिनाओ
  if (zAll > 5 && zLeft > Math.max(5, zAll * 0.02) && !why.some(w => /0% वाली रक़म पर/.test(w.t))) put(F.zero < 5 ? 'sure' : 'maybe', `GST 0% वाली ${rs(zLeft)} की रक़म नहीं दिखाई`, `सर्विस चार्ज, consumable, धुलाई, नंबर प्लेट कवर। return में इनकी जगह Table 8 (Nil / Exempted) है। GST पर असर नहीं, पर कुल बिक्री कम दिखती है। CA तय करें कि इन पर GST लगना चाहिए या नहीं।`);
  if (okT && !okG) put('maybe', `बिक्री मिल गई, पर GST में ${rs(dG)} का फ़र्क़ है`, 'किसी bill पर दर अलग लगी है, जैसे 5% की जगह 18%। नीचे दर-वार देखें।');
  for (const p of F.R ? out.rows.filter(r => +r.kind > 0 && hasB && Math.abs(r.d) > tolT) : []) if (okT) put('maybe', `${p.kind}% में ${rs(p.d)} का फ़र्क़`, 'कुल मिल रहा है पर दर बदल गई है। CA से पूछें।');
  if (dupNo.size) put('sure', `${dupNo.size} bill नंबर दोनों ऐप में एक जैसे हैं: ${some([...dupNo], 8)}`, 'एक GST नंबर पर एक साल में हर bill का नंबर अलग होना चाहिए। MD Automobile के bill के आगे कोई पहचान लगाएँ, जैसे MD/1। इससे CA भी bill नहीं छोड़ेगा।', [...dupNo]);
  if (out.stray.length) put('maybe', `${out.stray.length} bill CA की file में हैं पर ${hasB ? 'दोनों ऐप में नहीं' : 'VP Honda में नहीं'}`, `${some(out.stray.map(x => x.no), 12)}। ${hasB ? 'CA से पूछें कि ये किसके हैं।' : 'ये MD Automobile के हो सकते हैं। MD की file डालें।'}`);
  const canc = sum(D, d => d.x); if (canc) put('maybe', `CA ने ${canc} bill cancelled दिखाए`, 'कौन से रद्द दिखाए, CA से पूछें। आपकी तरफ़ से कोई रद्द नहीं है तो ग़लती है।');
  if (F.docN !== null && F.docN !== undefined && !F.docs && hasB && F.docN && F.docN !== a.n + b.n && a.n + b.n - F.docN !== (missing ? missing[3].length : listNo.length - out.stray.length)) put('maybe', `CA ने ${F.docN} bill दिखाए, दोनों ऐप में मिलाकर ${a.n + b.n} हैं`, `${F.docN < a.n + b.n ? 'कम' : 'ज़्यादा'}: ${Math.abs(a.n + b.n - F.docN)}। Table 13 की गिनती CA से मिलाएँ।`);
  if (r1.length && r3.length) { const d = r2(out.r3.taxed.t - F.taxed.t); if (Math.abs(d) > 5) put('sure', `GSTR-3B में बिक्री GSTR-1 से ${rs(Math.abs(d))} ${d < 0 ? 'कम' : 'ज़्यादा'} है`, 'दोनों return में एक ही रक़म होनी चाहिए, नहीं तो विभाग से notice आ सकता है। CA से तुरंत पूछें।'); }
  const mo = r1.filter(f => f.data.one && f.fp); if (mo.length && mo.length < 3) put('sure', `सिर्फ़ ${mo.map(f => MH[+f.fp.slice(0, 2) - 1]).join(', ')} की GSTR-1 डाली है`, 'यह महीने वाली return है। पूरी तिमाही के मिलान के लिए तीनों महीनों की file डालें।');
  for (const f of r1.filter(f => f.data.pdfT && Math.abs(f.data.pdfT.t - f.data.taxed.t) > 5)) put('sure', 'GSTR-1 की JSON / Excel और PDF की रक़म अलग है', `JSON / Excel में ${rs(f.data.taxed.t)}, PDF में ${rs(f.data.pdfT.t)}। शायद बीच में कुछ बदला गया। मिलान JSON / Excel से हुआ है, आख़िरी वाली file CA से मँगाएँ।`);
  if (r1.some(f => f.data.amend > 0)) put('maybe', 'इस return में पुरानी तिमाही का सुधार भी है', 'Table 9A, 9C या 10 में रक़म है। CA से पूछें कि कौन सा पुराना bill बदला।');
  const draft = files.filter(f => f.data?.draft); if (draft.length) put('sure', 'यह return अभी भरा नहीं गया लगता है', `${draft.map(f => f.name).join(', ')} में ARN नंबर नहीं है। ARN return भरने की रसीद का नंबर होता है। भरने के बाद वाली PDF डालें।`);

  // ── हर bill की आख़िरी हालत और उसकी वजह ──
  const calm = okT && okG && hasB, mis = new Set((missing?.[3] || []).map(y => y.no + y.d)), end = (y, w) => {
    if (y.st === 'ok') return y; if (mis.has(y.no + y.d)) return { ...y, st: missing[4] || (missing[0] === 'sure' ? 'no' : 'may'), note: missing[1] };
    if (y.st === 'in') return short && !missing && !byList ? { ...y, st: 'wait', note: 'नंबर की कतार में है, पर कुल रक़म कम है' } : { ...y, st: 'ok', note: '' };
    if (y.st === 'wait') return calm || missing || solved || (w && !hasB && !less && av18 !== null) ? { ...y, st: 'fit', note: missing ? 'बाक़ी जोड़ मिलता है' : hasB ? 'पूरा जोड़ मिल गया' : '18% वाले हिस्से में समाता है' } : y;
    return { ...y, note: reason(y, w) };
  };
  const inn = f => [...SA, ...SB].some(y => (y.st === 'ok' || y.st === 'in') && f(y)), hsnIn = inn(y => y.badHsn.length), crossIn = inn(y => y.svc && keyOf(y.svc) !== X.q.k), dayIn = inn(y => Date.parse(X.q.to) - Date.parse(y.d) < 3 * 864e5);      // वैसे ही दूसरे bill चढ़ गए हों तो वह वजह नहीं हो सकती
  const numOf = y => (/^\d+$/.test(y.no) ? +y.no : 0), lastIn = Math.max(0, ...SA.filter(y => y.st === 'ok' || y.st === 'in').map(numOf)), noneB = SB.length > 1 && SB.every(y => y.st === 'no'), noneA = SA.length > 1 && SA.every(y => y.st === 'no');
  const reason = (y, w) => (!w && noneB ? `${nameB} का एक भी bill CA की file में नहीं है, शायद उसकी रिपोर्ट CA को मिली ही नहीं` : w && noneA ? 'VP Honda का एक भी bill CA की file में नहीं है, शायद यह रिपोर्ट CA को मिली ही नहीं' : w && sent?.nos && !inRanges(sent.nos, y.no) ? 'CA को भेजी रिपोर्ट में यह bill नहीं था, बाद में ऐप में आया' : w && lastIn && numOf(y) > lastIn ? `CA की file bill ${lastIn} पर ख़त्म है, यह उसके बाद का है` : dupNo.has(normNo(y.no)) ? `यही नंबर ${w ? nameB : 'VP Honda'} के bill पर भी है, CA ने दोहरा समझा होगा` : !crossIn && y.svc && keyOf(y.svc) !== X.q.k ? `सर्विस ${dmy(y.svc)} को हुई थी, CA ने पिछली तिमाही में डाला होगा` : !hsnIn && y.badHsn.length ? `HSN ग़लत छपा है (${y.badHsn[0]}), portal ऐसा HSN नहीं लेता, इसलिए छूटा होगा` : y.t - y.zero < 1 ? 'पूरा bill 0% GST का है, CA ने छोड़ा होगा' : !dayIn && Date.parse(X.q.to) - Date.parse(y.d) < 3 * 864e5 ? 'तिमाही के आख़िरी दिनों का है, CA तक देर से पहुँचा होगा' : 'वजह ऐप से पता नहीं चलती, CA से पूछें');
  out.bills = SA.map(y => end(y, true)); out.other = SB.map(y => end(y, false)); const no = [...out.bills, ...out.other].filter(y => y.st === 'no');
  if (wrong.length) put('sure', `${wrong.length} bill की रक़म अलग चढ़ी: ${some(wrong.map(y => y.no), 10)}`, `${wrong.slice(0, 3).map(y => `${y.no}: ${y.note}`).join('। ')}।`, wrong.map(y => y.no));
  if (listNo.length) { const g = new Map(); for (const [w, li] of [['VP Honda', out.bills], [nameB, out.other]]) for (const y of li.filter(y => y.st === 'no')) { const k = `${w}|${y.note}`; (g.get(k) || g.set(k, []).get(k)).push(y.no); } for (const [k, l] of g) { const [w, t] = k.split('|'); put(/पता नहीं|होगा|शायद/.test(t) ? 'maybe' : 'sure', `${w} के ${l.length} bill नहीं चढ़े: ${ranges(l).length < 90 ? ranges(l) : some(l, 12)}`, `${t}।`, l); } }

  // ── HSN ──
  if (F.hsn) { const m = new Map(), row = h => m.get(h) || m.set(h, { h, f: 0, x: 0, y: 0 }).get(h); for (const x of F.hsn) row(String(x.h)).f += x.t; for (const x of X.hsn) if (x.hsn) row(x.hsn).x += x.taxable; for (const x of oth?.data?.hsn || []) row(String(x.h)).y += x.t; out.hsn = [...m.values()].map(x => ({ ...x, f: r2(x.f), x: r2(x.x), y: r2(x.y), d: r2(x.f - x.x - x.y) })).sort((p, q) => Math.abs(q.d) - Math.abs(p.d) || q.f - p.f); }
  // ── फ़ैसला ──
  const nOk = out.bills.filter(y => y.st === 'ok' || y.st === 'fit').length, sureNo = no.length;
  out.verdict = sureNo ? { lv: 'red', t: `${sureNo} bill नहीं चढ़े`, x: `VP Honda के ${out.bills.filter(y => y.st === 'no').length}${hasB ? `, ${nameB} के ${out.other.filter(y => y.st === 'no').length}` : ''}। वजह नीचे है।` }
    : short ? { lv: 'red', t: `${less ? 'कम से कम ' : ''}${rs(short)} की बिक्री कम चढ़ी है`, x: 'वजह नीचे देखें और CA से पूछें।' }
      : !hasB && dT > tolT ? { lv: 'amber', t: 'VP Honda का चढ़ा लगता है, पक्का MD की file से होगा', x: `CA ने कुल ${rs(F.taxed.t)} दिखाए। उसमें VP Honda के ${rs(a.taxed.t)} हैं, बाक़ी ${rs(dT)} MD Automobile का होना चाहिए।` }
        : dT > tolT || !okG || why.some(w => w.lv === 'sure') || out.stray.length ? { lv: 'amber', t: 'बिक्री चढ़ गई, पर कुछ बातें पूछनी हैं', x: 'नीचे लिखी बातें CA से साफ़ करें।' }
          : { lv: 'green', t: 'सब चढ़ गया', x: `${from} का जोड़ ${hasB ? 'दोनों ऐप के' : 'VP Honda के'} bill से मिलता है।` };
  out.nOk = nOk; out.dT = dT; out.dZ = dZ; out.dG = dG; out.nameB = nameB; return out;
}
const MH = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
export const ST = { ok: ['✅', 'चढ़ा', '#166534'], fit: ['✅', 'जोड़ से मिला', '#15803d'], no: ['❌', 'नहीं चढ़ा', '#b91c1c'], may: ['🟡', 'शायद छूटा', '#b45309'], part: ['🟠', 'कुछ हिस्सा छूटा', '#c2410c'], wait: ['❔', 'पता नहीं', '#64748b'] };

/** CA से पूछने का संदेश */
export function askText(R, X, ca) {
  // पढ़ने वाला CA है: "CA से पूछें" जैसी बातें हटाओ, "CA ने" की जगह "आपने"
  const you = s => s.replace(/CA ने/g, 'आपने').replace(/CA को/g, 'आपको').replace(/CA की file/g, 'आपकी file'), skip = /CA से|CA तय|वजह ऐप से|(file|PDF) (भी )?डालें|file डालें या|सप्लायर से|आपकी तरफ़/;
  const q = R.why.filter(w => !/file नहीं|सिर्फ़ .* की GSTR-1 डाली/.test(w.t)).map((w, i) => { const x = w.x.split('।').map(s => s.trim()).filter(s => s && !skip.test(s)).join('। '); return `${i + 1}. ${you(w.t)}।${x ? ` ${you(x)}।` : /नहीं चढ़े|अलग/.test(w.t) ? ' कृपया बताएँ क्यों।' : ' कृपया देख लें।'}`; }); return `नमस्ते${ca ? ` ${ca} जी` : ''},\n\nV P HONDA (GSTIN 23BCYPD9538B1ZG) की ${X.q.hi} (${X.q.fq}) की ${R.from} अपने bill से मिलाई।\n\nआपने दिखाया: ${rs(R.F.taxed.t)} (GST वाली) + ${rs(R.F.zero)} (0%)\nVP Honda parts, सर्विस: ${rs(R.a.taxed.t)} + ${rs(R.a.zero)}${R.hasB ? `\n${R.nameB}: ${rs(R.b.taxed.t)} + ${rs(R.b.zero)}` : ''}\n\n${q.length ? `कृपया ये बातें देख लें:\n\n${q.join('\n\n')}` : 'सब मिल रहा है, धन्यवाद।'}\n\nV P HONDA, भोपाल\n9713394738`;
}

// ── 📄 मिलान की PDF ─────────────────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), n2 = v => r2(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const CSS = 'body{margin:0;background:#fff;color:#111;font:11.5px/1.45 Arial,"Noto Sans Devanagari",sans-serif}.pg{width:734px;margin:0 auto;padding:24px 0}h1{font-size:19px;margin:0;color:#9f1239}h2{font-size:13.5px;margin:13px 0 4px;color:#1e3a5f}.sub{font-size:11.5px;color:#475569;margin:2px 0}table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 8px}td,th{border:1px solid #cbd5e1;padding:3.5px 6px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#1e3a5f;color:#fff}.r{text-align:right}.c{text-align:center}.big td{font-size:14px;padding:8px 10px;font-weight:700}.bad{color:#b91c1c;font-weight:700}.nt td{border:0;padding:3px 0}';
const tbl = (w, head, rows) => `<table><colgroup>${w.map(x => `<col style="width:${x}%">`).join('')}</colgroup><tr class="rep nb">${head.map(([h, c]) => `<th class="${c || ''}">${h}</th>`).join('')}</tr>${rows.map((r, i) => `<tr${i ? '' : ' class="nb"'}>${r.map((v, k) => `<td class="${head[k][1] || ''}">${v}</td>`).join('')}</tr>`).join('')}</table>`;
export function matchHtml(R, X) {
  const V = { red: '#fef2f2', amber: '#fffbeb', green: '#f0fdf4' }[R.verdict.lv], show = l => l.filter(y => y.st !== 'ok' && y.st !== 'fit' || y.note?.startsWith('CA ने')), bills = (l, t) => (l.length ? `<h2>${t}</h2>${tbl([11, 13, 27, 13, 14, 22], [['Bill No', 'c'], ['तारीख़', 'c'], ['ग्राहक'], ['रक़म', 'r'], ['हालत'], ['वजह']], l.map(y => [esc(y.no), dmy(y.d), esc(y.n), n2(y.v), ST[y.st][1], esc(y.note || '')]))}` : '');
  return `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><title>GST_Milan</title><style>${CSS}</style></head><body><div class="pg"><h1>V P HONDA</h1><div class="sub">GSTIN: <b>23BCYPD9538B1ZG</b></div><h2 style="font-size:15px">CA ने जो भरा, उसका अपने bill से मिलान</h2><div class="sub">${X.q.hi} (${X.q.fq}) &nbsp;|&nbsp; किससे मिलाया: ${esc(R.files.filter(f => f.kind !== 'other').map(f => f.name).join(', '))} &nbsp;|&nbsp; ${dmy(X.today)}</div>
<table class="big" style="margin-top:8px"><tr><td style="background:${V}">${esc(R.verdict.t)}<br><span style="font-size:11.5px;font-weight:400">${esc(R.verdict.x)}</span></td></tr></table>
<h2>किसका कितना</h2>${tbl([28, 18, 18, 18, 18], [['क्या'], ['CA ने दिखाया', 'r'], ['VP Honda', 'r'], [R.hasB ? esc(R.nameB) : 'MD (file नहीं डाली)', 'r'], ['फ़र्क़', 'r']], R.rows.map(r => [r.l, n2(r.f), n2(r.x), R.hasB ? n2(r.y) : '', Math.abs(r.d) > 5 ? `<span class="bad">${n2(r.d)}</span>` : n2(r.d)]))}
${R.why.length ? `<h2>क्या नहीं मिला और क्यों</h2><table class="nt"><colgroup><col style="width:4%"><col style="width:96%"></colgroup>${R.why.map((w, i) => `<tr><td>${i + 1}.</td><td><b>${esc(w.t)}</b> (${w.lv === 'sure' ? 'पक्का' : 'अंदाज़ा'})<br>${esc(w.x)}</td></tr>`).join('')}</table>` : ''}
${bills(show(R.bills), 'VP Honda के bill जो नहीं चढ़े या देखने हैं')}${bills(show(R.other), `${esc(R.nameB)} के bill जो नहीं चढ़े या देखने हैं`)}
${R.stray.length ? `<h2>CA की file में हैं, पर ${R.hasB ? 'दोनों ऐप में नहीं' : 'VP Honda में नहीं'}</h2>${tbl([20, 18, 42, 20], [['Bill No', 'c'], ['तारीख़', 'c'], ['नाम'], ['Taxable', 'r']], R.stray.slice(0, 200).map(x => [esc(x.no), dmy(x.d), esc(x.n), n2(x.t)]))}` : ''}
${R.hsn.some(h => Math.abs(h.d) > 5) ? `<h2>HSN का फ़र्क़</h2>${tbl([20, 20, 20, 20, 20], [['HSN'], ['CA ने दिखाया', 'r'], ['VP Honda', 'r'], ['MD', 'r'], ['फ़र्क़', 'r']], R.hsn.filter(h => Math.abs(h.d) > 5).map(h => [esc(h.h), n2(h.f), n2(h.x), n2(h.y), n2(h.d)]))}` : ''}
</div></body></html>`;
}
export async function matchPdf(R, X) { const n = `GST_Milan_CA_${X.q.file}_${dmy(X.today)}`; return new File([await htmlToPdf(matchHtml(R, X), n, { foot: `V P HONDA   |   GST Milan ${X.q.en}` })], `${n}.pdf`, { type: 'application/pdf' }); }
export { quarterOf };
