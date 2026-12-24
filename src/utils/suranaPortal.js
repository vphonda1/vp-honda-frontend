// ════════════════════════════════════════════════════════════════════════════
// utils/suranaPortal.js — 🤝 सुराना पोर्टल का हिसाब 🆕   (पन्ना: components/SuranaPortal.jsx)
// ════════════════════════════════════════════════════════════════════════════
// suranaMatch.js दो काग़ज़ मिलाता है: सुराना का Statement और अपना Ledger. यहाँ उसी नतीजे को ऐप की बाक़ी चीज़ों से भी मिलाते हैं:
//   🔧 🎁 bill        ↔ Excel की Parts / AcS_SUR sheet (और ऐप से चढ़ी entry): कौन सा bill किस माल का है, कौन सा stock में चढ़ा ही नहीं
//   🚗 गाड़ी          ↔ बिक्री और स्टॉक: सुराना की लगाई गाड़ी किसे बिकी, कौन सी कहीं नहीं मिली
//   🛡️ EW policy      ↔ ग्राहक, और हर महीने की EW छूट ↔ उस महीने की policies
//   💳 भुगतान         ↔ पुराने bill पहले चुके मानकर: अब किस-किस का पैसा बाक़ी है
// build(R, X) → { dept, bills, lots, cars, pol, disc, owed, ask, … }   X = GET /api/surana/extra (न आए तो बाक़ी सब फिर भी चलता है)
// ask = "शक": पक्की ग़लती नहीं, पूछने या देखने की चीज़. पक्की गड़बड़ी वही है जो suranaStore.problems() देता है.
// ════════════════════════════════════════════════════════════════════════════
import { inr, dmy, fyOf, modelOf } from './suranaMatch';

export const DEPT = { veh: ['🚗', 'गाड़ियाँ'], parts: ['🔧', 'Parts'], acc: ['🎁', 'Accessories'], ew: ['🛡️', 'EW'], pay: ['💳', 'भुगतान'], disc: ['🏷️', 'EW की छूट'], tds: ['🧾', 'TDS, दूसरी'] };
export const DOF = { VEH: 'veh', EW: 'ew', PAY: 'pay', DISC: 'disc', TDS: 'tds', OTHER: 'tds' };
const ab = Math.abs, r2 = v => Math.round(v * 100) / 100, dn = s => Date.parse(`${s}T00:00:00Z`) / 864e5, gap = (a, b) => ab(dn(a) - dn(b)), nz = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''), t6 = s => nz(s).slice(-6), sum = (l, f) => l.reduce((t, x) => t + (f(x) || 0), 0);
/** एक अंक ज़्यादा, कम या अलग */
const edit1 = (a, b) => { if (ab(a.length - b.length) > 1 || a === b) return false; let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return a.length === b.length ? a.slice(i + 1) === b.slice(i + 1) : a.length > b.length ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i); };
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return `q${h.toString(36)}`; };
const near1 = (a, b) => { if (a.length !== b.length || a.length < 5) return false; const d = []; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d.push(i); return d.length === 1 || (d.length === 2 && d[1] - d[0] === 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]]); };
export const isAcc = g => g.L.some(l => /ACCES/i.test(l.desc));

// ══════════════ 🔧 🎁 bill ↔ Excel की sheet ═══════════════════════════════════════
/** bills: सुराना के parts के bill. lots: sheet में एक तारीख़ का सारा माल */
function matchBills(bills, buys) {
  const m = new Map(); for (const [id, d, k, code, name, q, t] of buys) { const key = `${k}|${d}`; if (!m.has(key)) m.set(key, { k, d, rows: [], b: [] }); m.get(key).rows.push({ id, code, name, q, t, on: null }); }
  const lots = [...m.values()].sort((a, b) => (a.d < b.d ? -1 : 1)), left = l => l.rows.filter(r => !r.on), sumL = l => r2(sum(left(l), r => r.t)), open = () => bills.filter(b => !b.st), liveL = () => lots.filter(l => left(l).length), tol = n => 2 + 2 * n;
  const take = (bs, ls, st) => { const rows = ls.flatMap(l => left(l).map(r => ({ ...r, k: l.k, d: l.d }))); ls.forEach(l => { left(l).forEach(r => { r.on = bs[0]; }); l.b.push(...bs); }); bs.forEach(b => { b.st = st; b.rows = rows; b.with = bs.length > 1 ? bs : null; b.lot = [...new Set(ls.map(l => l.k))].join(''); b.ld = ls[0].d; }); };
  const subset = (l, target, t0) => { let best = null; const dfs = (i, s, p) => { if (best) return; if (p.length && ab(s - target) <= t0 + 2 * p.length) { best = p.slice(); return; } if (p.length >= 4) return; for (let j = i; j < l.length; j++) { p.push(l[j]); dfs(j + 1, s + l[j].v, p); p.pop(); if (best) return; } }; dfs(0, 0, []); return best; };
  for (const l of lots) { const same = open().filter(b => b.d === l.d).sort((a, b) => (b.k === l.k) - (a.k === l.k)), one = same.find(b => ab(b.v - sumL(l)) <= tol(1)), f = one ? [one] : subset(same, sumL(l), 2); if (f) take(f, [l], 'ok'); }                    // उसी दिन, पूरा
  { const ds = [...new Set(open().map(b => b.d))]; for (const d of ds) { const ls = liveL().filter(l => l.d === d); if (ls.length < 2) continue; const f = subset(open().filter(b => b.d === d), sum(ls, sumL), 3); if (f) take(f, ls, 'ok'); } }          // दोनों sheet मिलाकर एक bill
  for (const w of [3, 12]) for (const b of open()) { const l = liveL().filter(x => gap(x.d, b.d) <= w && ab(sumL(x) - b.v) <= tol(1)).sort((x, y) => gap(x.d, b.d) - gap(y.d, b.d) || (y.k === b.k) - (x.k === b.k))[0]; if (l) take([b], [l], 'late'); }                                     // तारीख़ आगे-पीछे
  for (const b of open()) for (const l of liveL().filter(x => gap(x.d, b.d) <= 7).sort((x, y) => gap(x.d, b.d) - gap(y.d, b.d))) {                                                // एक दिन के माल में से लगातार कुछ पंक्तियाँ = यह bill
    const rows = l.rows; let hit = null; for (let i = 0; i < rows.length && !hit; i++) { if (rows[i].on) continue; let s = 0; for (let j = i; j < rows.length && !rows[j].on; j++) { s += rows[j].t; if (ab(s - b.v) <= 1.5) { hit = [i, j]; break; } if (s > b.v + 2) break; } }
    if (hit) { const x = rows.slice(hit[0], hit[1] + 1); x.forEach(r => { r.on = b; }); l.b.push(b); b.st = l.d === b.d ? 'ok' : 'late'; b.rows = x.map(r => ({ ...r, k: l.k, d: l.d })); b.lot = l.k; b.ld = l.d; break; }
  }
  for (const b of open()) { if (b.st) continue; const bs = [b, ...open().filter(x => x !== b && gap(x.d, b.d) <= 10)].slice(0, 6), ls = liveL().filter(l => gap(l.d, b.d) <= 10).slice(0, 6); let f = null; for (let i = 0; i < ls.length && !f; i++) for (let j = i; j < ls.length && !f; j++) { const L = i === j ? [ls[i]] : [ls[i], ls[j]], T = sum(L, sumL); for (const o of [null, ...bs.slice(1)]) { const B = o ? [b, o] : [b]; if (L.length + B.length > 2 && ab(sum(B, x => x.v) - T) <= tol(2)) { f = [B, L]; break; } } } if (f) take(f[0], f[1], 'late'); }      // दो bill = दो दिन का माल
  const yr = (a, b) => a.slice(5) === b.slice(5) && ab(+a.slice(0, 4) - +b.slice(0, 4)) === 1;                                                                                       // sheet में साल ग़लत लिखा (27-06-2025, असल में 27-06-2026)
  for (const b of open()) for (const y of liveL().filter(l => yr(l.d, b.d))) { if (b.st) break; const near = liveL().filter(l => l !== y && gap(l.d, b.d) <= 3); let f = ab(sumL(y) - b.v) <= tol(1) ? [y] : null; for (const n of near) if (!f && ab(sumL(y) + sumL(n) - b.v) <= tol(2)) f = [y, n]; if (f) { const v = sumL(y); take([b], f, 'year'); b.wrong = { k: y.k, d: y.d, t: v }; } }
  for (const b of open()) { const l = liveL().filter(x => gap(x.d, b.d) <= 3 && x.k === b.k && ab(sumL(x) - b.v) <= Math.max(20, b.v * .2))[0]; if (l) { const s = sumL(l); take([b], [l], 'diff'); b.dv = r2(b.v - s); } }                  // वही दिन, रक़म थोड़ी अलग
  bills.forEach(b => { if (!b.st) { b.st = 'none'; b.rows = []; } b.xs = r2(sum(b.rows, r => r.t)); });
  return lots.map(l => { const x = left(l); return x.length ? { k: l.k, d: l.d, t: sumL(l), n: x.length, rows: x, part: x.length < l.rows.length } : null; }).filter(Boolean);
}

// ══════════════ 🚗 गाड़ी ↔ बिक्री / स्टॉक ═════════════════════════════════════════
function matchCars(R, X) {
  const cu = X.cars.map(([id, n, d, m, ch, ew]) => ({ id, n: n || 'बिना नाम का ग्राहक', d, m, ch: nz(ch), k: t6(ch), ew })).filter(c => c.k.length >= 5), st = X.stock.map(([ch, m, no, s, to, d, ex, mg]) => ({ ch: nz(ch), k: t6(ch), m, no: String(no || ''), s, to, d, ex: ex || 0, mg: mg || 0 }));      // ex, mg = Challan sheet का EX SH और Margine
  const byC = new Map(cu.map(c => [c.k, c])), byS = new Map(st.map(s => [s.k, s])), byNo = new Map(st.filter(s => s.no).map(s => [s.no, s])), used = new Set(), out = [], V = R.G.filter(g => g.cat === 'VEH'), fr = new Set(V.map(g => t6(g.frame)).filter(Boolean));
  const put = (o, c, s, how) => { if (c) { o.c = c; used.add(c.k); } if (s) o.s = s; o.how = how; };
  for (const g of V) { const back = g.sC > 0 && g.sC >= g.sD - 1 || g.L.some(l => l.ret) && g.lC >= g.lD - 1, o = { g, back, c: null, s: null, how: '' }, k = t6(g.frame); out.push(o); if (k.length >= 5 && (byC.has(k) || byS.has(k))) { const s0 = byS.get(k) || (g.no && byNo.get(String(g.no))); put(o, byC.get(k), byS.has(k) || (s0 && !fr.has(s0.k)) ? s0 : null, 'frame'); continue; } const s = g.no && byNo.get(String(g.no)); if (s) { put(o, byC.get(s.k), s, 'no'); continue; } const dg = [...String(g.S.map(x => x.narr).join(' ')).matchAll(/\d{6}/g)].map(x => x[0]).find(x => byC.has(x)); if (dg) put(o, byC.get(dg), byS.get(dg), 'narr'); }
  const free = () => cu.filter(c => !used.has(c.k));
  // नंबर एक अंक इधर-उधर (360963 / 960963, 076169 / 76169, 235504 / 23550), वही मॉडल, आने के बाद बिकी. जो सीधे मिल गए वे इसमें नहीं आते
  const dg = x => String(x || '').replace(/\D/g, ''), fits = (o, c, n) => (!c.d || (dn(c.d) - dn(o.g.date) >= -15 && dn(c.d) - dn(o.g.date) <= n)) && (!o.g.model || !modelOf(c.m) || modelOf(c.m).split(' ').slice(0, 2).join() === o.g.model.split(' ').slice(0, 2).join());
  const lone = () => out.filter(o => !o.c && !o.back && o.s?.s !== 'sold').sort((a, b) => (a.g.date < b.g.date ? -1 : 1)), away = (o, c) => ab(dn(c.d || o.g.date) - dn(o.g.date));
  // 🆕 सर्वर ने स्टॉक में "बिकी" और ग्राहक का नाम लिख दिया, पर Challan sheet में frame का एक अंक ग़लत है (D1335505 / D133505): उसी नाम के ग्राहक से जोड़ो, वरना उस गाड़ी की EW नहीं गिनती थी
  const nk = s => String(s || '').toUpperCase().replace(/[^\p{L}\p{M}\d]/gu, '');
  for (const o of out.filter(z => !z.c && !z.back && z.s?.s === 'sold' && z.s.to)) { const l = free().filter(x => nk(x.n) === nk(o.s.to) && fits(o, x, 400)), near = l.filter(x => [o.g.frame, o.s.ch].map(dg).some(k => k.length >= 5 && (edit1(k, dg(x.k)) || near1(k, dg(x.k))))), c = near[0] || (l.length === 1 ? l[0] : null); if (c) put(o, c, o.s, 'typo'); }
  for (const o of lone()) { const ks = [o.g.frame, o.s?.ch, ...String(o.g.S.map(x => x.narr).join(' ')).match(/\d{6,7}/g) || []].map(dg).filter(x => x.length >= 5), c = free().filter(x => fits(o, x, 400) && ks.some(k => edit1(k, dg(x.k)) || near1(k, dg(x.k)))).sort((x, y) => away(o, x) - away(o, y))[0]; if (c) put(o, c, o.s || byS.get(c.k), 'typo'); }
  for (const o of lone()) { if (!o.g.model) continue; const c = free().filter(x => x.d && fits(o, x, 45) && modelOf(x.m) === o.g.model && x.d <= R.end); if (c.length === 1 && lone().filter(z => z.g.model === o.g.model && fits(z, c[0], 45)).length === 1) put(o, c[0], o.s, 'guess'); }      // अकेली बची गाड़ी और अकेला बचा ग्राहक, वही मॉडल, पास की तारीख़
  for (const o of out) { o.st = o.back ? 'back' : o.c ? 'sold' : o.s ? (o.s.s === 'sold' ? 'sold' : o.s.s === 'back' ? 'back' : 'stock') : 'none'; if (o.c?.d) o.days = Math.max(0, dn(o.c.d) - dn(o.g.sd || o.g.ld)); o.who = o.c?.n || (o.s?.s === 'sold' ? o.s.to : '') || ''; }
  const extra = free().filter(c => c.d && c.d >= R.start && c.d <= R.end && !out.some(o => o.s && o.s.k === c.k));
  return { cars: out, extra, cu };
}

// ══════════════ 🛡️ EW ═══════════════════════════════════════════════════════
const words = s => String(s || '').toUpperCase().replace(/\bMP\d+[A-Z]*\d*\b/g, ' ').replace(/\b(S|D|W)\s*\/?\s*O\b.*$/, '').replace(/(FRAME|FR|CH|CHASSIS|MR)\s*(NO)?\.?\s*[-:=.]*\s*[A-Z]?\d+.*/g, ' ').replace(/\b(MR|MRS|SMT|SHRI|KU|MS)\b\.?/g, ' ').replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(w => w.length > 1);
const wEq = (a, b) => a === b || (a.length > 3 && b.length > 3 && (a.slice(0, 4) === b.slice(0, 4) || near1(a, b)));
const MONTH = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
export function matchEW(R, cu, cars) {
  const pol = R.G.filter(g => g.cat === 'EW').flatMap(g => (g.S.length ? g.S.map(s => ({ g, d: s.date, v: s.amt, narr: s.narr, vno: s.vno, frame: s.frame, no: s.ch })) : g.L.map(l => ({ g, d: l.date, v: l.amt, narr: l.desc, vno: '', frame: '', no: null, only: true })))), used = new Set(), byNo = new Map(cars.filter(o => o.g.no).map(o => [o.g.no, o])), set = (p, c, how) => { p.c = c; p.how = how; used.add(c.k); };
  const count = p => !p.only && p.v > 10;                                                            // ₹0.01 जैसी entry policy नहीं गिनते
  for (const p of pol) { const k = t6(p.frame), c = k.length >= 5 && cu.find(x => x.k.endsWith(k.replace(/^\D+/, '')) || x.k === k), o = p.no && byNo.get(p.no); if (c) set(p, c, 'frame'); else if (o) { p.car = o; if (o.c) set(p, o.c, 'no'); } }
  for (const w of [[2, 1], [2, 2], [1, 1]]) for (const p of pol) { if (p.c || !p.narr) continue; const a = words(p.narr); if (!a.length) continue; const c = cu.filter(x => x.ew > 0 && !used.has(x.k) && x.d && dn(p.d) - dn(x.d) >= -15 && dn(p.d) - dn(x.d) <= (w[0] === 1 ? 45 : 100)).filter(x => { const b = words(x.n); return b.length && wEq(a[0], b[0]) && (w[0] === 1 ? a.length === 1 || b.length === 1 : a.length > 1 && b.length > 1 && (w[1] === 1 ? a[1] === b[1] : wEq(a[1], b[1]))); }).sort((x, y) => gap(x.d, p.d) - gap(y.d, p.d))[0]; if (c) set(p, c, 'name'); }
  // छूट: "189*29" से प्रति policy दर अपने-आप सीखते हैं, और जिस महीने की लिखी है उसी महीने की policies से मिलाते हैं
  const ds = R.G.filter(g => g.cat === 'DISC').map(g => { const s = g.S[0], T = String(s?.narr || g.L[0]?.desc || '').toUpperCase(), v = g.sC || 0, e = [...T.matchAll(/(\d+)\s*\*\s*(\d+)/g)][0], a = e ? [+e[1], +e[2]] : null, m0 = (s?.date || g.ld).slice(0, 7), w = (T.match(/\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)/) || [])[1]; let m = m0; if (w) { const y = +m0.slice(0, 4), mo = MONTH[w], x = `${mo > +m0.slice(5) ? y - 1 : y}-${String(mo).padStart(2, '0')}`; if (dn(`${m0}-01`) - dn(`${x}-01`) <= 100) m = x; } return { g, m, v, a }; });
  const cnt = {}; ds.forEach(d => { if (d.a && ab(d.a[0] * d.a[1] - d.v) < 1) d.a.forEach(x => { cnt[x] = (cnt[x] || 0) + 1; }); }); const rate = +(Object.entries(cnt).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] || 0);
  const mm = {}; pol.filter(count).forEach(p => { const x = (mm[p.d.slice(0, 7)] ||= { m: p.d.slice(0, 7), n: 0, cost: 0, got: 0, v: 0, ids: [] }); x.n++; x.cost += p.v; }); ds.forEach(d => { if (!d.v) return; const x = (mm[d.m] ||= { m: d.m, n: 0, cost: 0, got: 0, v: 0, ids: [] }); x.v += d.v; x.got += rate ? d.v / rate : 0; x.ids.push(d.g.id); });
  const months = Object.values(mm).sort((a, b) => (a.m < b.m ? -1 : 1)).map(x => ({ ...x, cost: r2(x.cost), got: Math.round(x.got), short: rate ? x.n - Math.round(x.got) : 0 }));
  months.forEach((x, i) => { for (let j = Math.max(0, i - 2); x.short < 0 && j < months.length && j <= i + 1; j++) { const y = months[j]; if (j === i || y.short <= 0) continue; const k = Math.min(-x.short, y.short); y.short -= k; x.short += k; y.adj = (y.adj || 0) + k; } });                        // एक महीने की कमी अगले-पिछले महीने की ज़्यादा छूट से पूरी
  const pr = {}; pol.filter(count).forEach(p => { const x = (pr[p.v] ||= { v: p.v, n: 0, a: p.d, z: p.d }); x.n++; if (p.d < x.a) x.a = p.d; if (p.d > x.z) x.z = p.d; });
  const twin = [], nm = {}; pol.filter(p => count(p) && words(p.narr).length > 1).forEach(p => (nm[words(p.narr).slice(0, 2).join(' ')] ||= []).push(p));
  for (const [n, l] of Object.entries(nm)) { l.sort((a, b) => (a.d < b.d ? -1 : 1)); if (l.length < 2 || gap(l[0].d, l.at(-1).d) > 120 || new Set(l.map(p => t6(p.frame)).filter(Boolean)).size > 1) continue; const a = n.split(' '), have = cu.filter(c => { const b = words(c.n); return b.length > 1 && wEq(a[0], b[0]) && wEq(a[1], b[1]); }).length; if (cu.length && have < l.length) twin.push({ n, l, have }); }      // एक ही नाम पर दो policy, ग्राहक एक
  const sold = cu.filter(c => c.ew > 0 && c.d >= R.start && c.d <= R.end);
  return { pol, months, rate, need: pol.filter(count).length * rate, got: r2(sum(ds, d => d.v)), prices: Object.values(pr).sort((a, b) => (a.a < b.a ? -1 : 1)), sold, noPol: sold.filter(c => !used.has(c.k)), blank: pol.filter(p => count(p) && !words(p.narr).length && !p.frame && !p.no).length, twin, n: pol.filter(count).length };
}

/** 🆕 EW पेज (/ew) की किताब हो तो policy उसी ग्राहक की, जो वहाँ तय है: दोनों पन्ने एक ही बात कहें. rows: [voucher, ग्राहक id, हाल, पहली policy] */
function fromBook(E, cu, rows) {
  const key = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(-10), B = new Map(rows.map(r => [r[0], r])), id = new Map(cu.map(c => [c.id, c])), P = new Map(E.pol.map(p => [key(p.vno), p])), used = new Set(rows.map(r => r[1]));
  for (const p of E.pol) { const b = B.get(key(p.vno)); if (b) { p.c = id.get(b[1]) || null; p.st = b[2]; } }
  E.book = true; E.noPol = E.sold.filter(c => !used.has(c.id)); E.twin = rows.filter(r => r[2] === 'twin').map(r => [P.get(r[3]), P.get(r[0])]).filter(l => l[0] && l[1]).map(l => ({ n: l[1].c?.n || words(l[1].narr).join(' '), l, have: 1 }));
}

// ══════════════ 💳 भुगतान ══════════════════════════════════════════════════════
const MODES = [[/HDB|IDFC|TATA|SHI?RI?RAM|BAJAJ|HERO|MAHINDRA|CHOLA|KOTAK|FINANC|CAPITAL|FINCORP/, 'Finance से'], [/PHONE\s*PA?Y|UPI|G\s?PAY|PAYTM/, 'UPI'], [/YONO|YONU|ONLINE|NEFT|RTGS|IMPS|BANK|ICICI|SBI|HDFC/, 'Bank से'], [/CASH|NAGAD|नक़द/, 'नक़द'], [/\bDD\b|CHEQUE|CHQ/, 'DD / Cheque']];
export const modeOf = g => { if (g.L.some(l => /PARTS|ACCES/i.test(l.desc))) return 'Parts bill के साथ'; const T = `${g.L.map(l => `${l.tag} ${l.desc}`).join(' ')}`.toUpperCase(), A = g.S.map(s => s.acct).join(' ').toUpperCase(); if (g.fin) return 'Finance से'; return (MODES.find(([re]) => re.test(T)) || MODES.find(([re]) => re.test(A)) || [0, 'दूसरे'])[1]; };
/** पुराना bill पहले चुका मानकर: कौन-कौन से अब भी बाक़ी, और पैसा देने में औसत कितने दिन लगे. अपने Ledger से, आज तक */
function fifo(R) {
  const D = [], C = [], op = R.bal.pre || 0; if (op > 0) D.push({ d: R.start, v: op, t: 'पुराना बाक़ी', k: 'tds', g: null }); else if (op < 0) C.push({ d: R.start, v: -op });
  for (const g of R.G) { if (g.cat === 'PAY' || g.cat === 'DISC') { if (g.lC > 0) C.push({ d: g.ld, v: g.lC }); continue; } const v = r2(g.lD - g.lC); if (v > 0) D.push({ d: g.ld, v, t: g.name, k: g.cat === 'OTC' ? (isAcc(g) ? 'acc' : 'parts') : DOF[g.cat], g }); else if (v < 0) C.push({ d: g.ld, v: -v }); }
  for (const e of R.later) { if (e.side === 'C') C.push({ d: e.date, v: e.amt }); else D.push({ d: e.date, v: e.amt, t: e.desc, k: e.cat === 'OTC' ? (/ACCES/i.test(e.desc) ? 'acc' : 'parts') : DOF[e.cat], g: null, later: true, no: e.ch }); }
  D.sort((a, b) => (a.d < b.d ? -1 : 1)); C.sort((a, b) => (a.d < b.d ? -1 : 1)); let i = 0, have = 0, at = ''; const paid = [];
  for (const x of D) { x.left = x.v; while (x.left > .5) { if (have <= .005) { if (i >= C.length) break; have = C[i].v; at = C[i].d; i++; } const k = Math.min(have, x.left); x.left = r2(x.left - k); have = r2(have - k); paid.push({ d: x.d, n: dn(at) - dn(x.d), v: k, k: x.k }); } }
  const rest = r2(have + sum(C.slice(i), c => c.v)), open = D.filter(x => x.left > .5), w = l => { const s = sum(l, p => p.v); return s ? Math.round(sum(l, p => Math.max(0, p.n) * p.v) / s) : 0; }, mon = {}; paid.forEach(p => (mon[p.d.slice(0, 7)] ||= []).push(p));
  return { open, total: r2(sum(open, x => x.left)), extra: rest, days: w(paid), months: Object.keys(mon).sort().map(k => ({ k, n: w(mon[k]) })) };
}

// ══════════════ सब जोड़कर ═══════════════════════════════════════════════════════
export function build(R, X) {
  const bills = R.G.filter(g => g.cat === 'OTC').flatMap(g => { const k = isAcc(g) ? 'a' : 'p'; return g.S.length ? g.S.map(s => ({ g, d: s.date, v: s.amt, vno: s.vno, k })) : [{ g, d: g.ld, v: g.lD, vno: '', k, only: true }]; }).concat(R.later.filter(e => e.cat === 'OTC' && e.side === 'D').map(e => ({ g: null, e, d: e.date, v: e.amt, vno: '', k: /ACCES/i.test(e.desc) ? 'a' : 'p', later: true })));
  const has = X?.buys?.length > 0, lots = has ? matchBills(bills, X.buys) : []; if (!has) bills.forEach(b => { b.st = ''; b.rows = []; });
  // bill का पैसा: उसी के नाम से दिया (Ledger में Cr "Parts Purchase"), सुराना ने चढ़ाया या नहीं
  const pays = R.G.filter(g => g.cat === 'PAY' && g.L.some(l => /PARTS|ACCES/i.test(l.desc))).map(g => ({ g, d: g.ld, v: g.lC })).concat(R.later.filter(e => e.side === 'C' && /PARTS|ACCES/i.test(e.desc)).map(e => ({ g: null, d: e.date, v: e.amt })));
  for (const w of [0, 3, 10]) for (const b of bills) { if (b.pay) continue; const p = pays.find(x => !x.b && gap(x.d, b.d) <= w && ab(x.v - b.v) <= 1.5); if (p) { p.b = b; b.pay = p; } }
  bills.forEach(b => { b.dep = (b.lot === 'a' || b.lot === 'p') && b.st !== 'none' ? (b.lot === 'a' ? 'acc' : 'parts') : b.k === 'a' ? 'acc' : 'parts'; b.paid = b.pay ? (b.pay.g && b.pay.g.kind !== 'ok' ? 'miss' : 'yes') : 'run'; if (b.pay?.g) b.pay.g.bno = b.vno; });      // bno: यह पैसा किस bill का है
  const dOf = new Map(); bills.forEach(b => b.g && dOf.set(b.g, b.dep)); const depOf = g => (g.cat === 'OTC' ? dOf.get(g) || (isAcc(g) ? 'acc' : 'parts') : DOF[g.cat]);

  const C = X?.cars?.length ? matchCars(R, X) : { cars: R.G.filter(g => g.cat === 'VEH').map(g => ({ g, back: g.sC >= g.sD - 1 && g.sC > 0, st: '', who: '' })), extra: [], cu: [] }, E = matchEW(R, C.cu, C.cars), owed = fifo(R); if (X?.ew) fromBook(E, C.cu, X.ew);
  const carOf = new Map(C.cars.map(o => [o.g, o]));

  // ── शक: क्या हुआ, क्यों, क्या करें ──
  const ask = [], seenK = new Set(), keyOf = s => { let k = hash(s); for (let i = 2, b = k; seenK.has(k); i++) k = `${b}x${i}`; seenK.add(k); return k; }, add = (dept, d, v, t, why, fix, o = {}) => ask.push({ key: keyOf(`${dept}${d}${t}`), lv: 'ask', dept, date: d, fy: d ? fyOf(d) : '', v, t, why, fix, ...o });
  if (E.rate) E.months.filter(x => x.short > 0 && x.n).forEach(x => add('ew', `${x.m}-28`, x.short * E.rate, `EW की छूट कम आई: ${x.short} policy`, `इस महीने सुराना ने ${x.n} EW policy लगाईं, पर छूट ${x.got ? `${x.got} की ही दी` : 'एक की भी नहीं दी'}${x.adj ? ` (${x.adj} की पास के महीने में मिली)` : ''}। बाक़ी महीनों में हर policy पर ${inr(E.rate)} मिले हैं।`, `सुराना से पूछें कि ${x.short} × ${inr(E.rate)} = ${inr(x.short * E.rate)} की छूट क्यों नहीं दी।`, { who: 'sur', m: x.m, n: x.n, got: x.got, say: `${x.m.slice(5)}/${x.m.slice(0, 4)} में ${x.n} EW policy लगीं, छूट ${x.got || 0} की मिली। बाक़ी ${x.short} × ${E.rate} = ${inr(x.short * E.rate)}` }));
  const first = X?.buys?.length ? X.buys.reduce((m, x) => (x[1] < m ? x[1] : m), '9999') : '', early = bills.filter(b => b.st === 'none' && !b.later && b.d < first);
  if (early.length) add('parts', early[0].d, r2(sum(early, b => b.v)), `शुरू के ${early.length} bill sheet में नहीं`, `${dmy(early[0].d)} से ${dmy(early.at(-1).d)} तक के bill Excel की Parts sheet शुरू होने (${dmy(first)}) से पहले के हैं।`, 'पुराने हैं। माल गिनकर stock ठीक कर लिया हो तो छोड़ दें।', { who: 'me', bills: early });
  bills.filter(b => b.st === 'year').forEach(b => add(b.dep, b.d, b.wrong.t || b.v, `sheet में साल ग़लत: ${dmy(b.wrong.d)}`, `${inr(b.v)} का bill ${dmy(b.d)} का है, पर sheet में इसका माल ${dmy(b.wrong.d)} की तारीख़ में चढ़ा है।`, `Excel की ${b.wrong.k === 'a' ? 'AcS_SUR' : 'Parts'} sheet में ${dmy(b.wrong.d)} को ${dmy(`${b.d.slice(0, 4)}${b.wrong.d.slice(4)}`)} कर दें। महीने की ख़रीद और मुनाफ़ा भी तभी सही होगा।`, { who: 'me', g: b.g, bill: b }));
  bills.filter(b => b.st === 'none' && !b.later && b.v > 0 && b.d >= first && b.g?.kind !== 'onlyS').forEach(b => add(b.dep, b.d, b.v, `${inr(b.v)} का bill sheet में नहीं`, `सुराना का bill ${b.vno || ''} आपके Ledger में है, पर Excel की ${b.k === 'a' ? 'AcS_SUR' : 'Parts'} sheet में इस रक़म का माल नहीं मिला।`, `bill निकालकर उसका माल ${b.k === 'a' ? 'AcS_SUR' : 'Parts'} sheet या "Parts की entry" में चढ़ाएँ, तभी stock सही होगा।`, { who: 'me', g: b.g, bill: b }));
  bills.filter(b => b.st === 'diff').forEach(b => add(b.dep, b.d, b.dv, `bill और sheet में ${inr(b.dv)} का फ़र्क़`, `सुराना का bill ${inr(b.v)} का है, sheet में ${inr(b.xs)} का माल चढ़ा है।`, 'bill सामने रखकर sheet की मात्रा और दाम मिलाएँ।', { who: 'me', g: b.g, bill: b }));
  lots.filter(l => l.t > 5 && l.d <= R.end && l.d >= R.start).forEach(l => add(l.k === 'a' ? 'acc' : 'parts', l.d, l.t, `sheet में ${inr(l.t)} का माल, bill नहीं मिला`, `Excel की ${l.k === 'a' ? 'AcS_SUR' : 'Parts'} sheet में ${dmy(l.d)} को ${l.n === 1 ? `${l.rows[0].name || l.rows[0].code} चढ़ा है` : `${l.n} चीज़ें चढ़ी हैं`}${l.part ? ' (उस दिन की बाक़ी मिल गईं)' : ''}, पर सुराना के Statement में इस रक़म का bill नहीं है।`, 'देखें कि माल किसी और से तो नहीं आया, तारीख़ या रक़म ग़लत तो नहीं, या bill दो बार तो नहीं चढ़ा।', { who: 'me', lot: l }));
  const lost = X?.stock?.length ? C.cars.filter(o => o.st === 'none') : [];                         // stock कभी डाला ही न हो तो यह शक नहीं बनता
  if (lost.length > 6) add('veh', lost.at(-1).g.date, r2(sum(lost, o => o.g.sD || o.g.lD)), `${lost.length} गाड़ियों का पता नहीं`, `सुराना ने ये गाड़ियाँ लगाई हैं, पर ये न बिक्री में मिलीं, न स्टॉक में: चालान ${lost.slice(-12).map(o => o.g.no || '?').join(', ')}${lost.length > 12 ? '…' : ''}`, 'गाड़ियाँ वाले पन्ने पर "❓ पता नहीं" दबाकर सूची देखें। Challan sheet इंपोर्ट केंद्र से एक बार ताज़ा कर दें।', { who: 'me' });
  else lost.forEach(o => add('veh', o.g.date, o.g.sD || o.g.lD, `${o.g.name} का पता नहीं${o.g.model ? ` · ${o.g.model}` : ''}`, `सुराना ने ${inr(o.g.sD || o.g.lD)} लगाए, पर यह गाड़ी न बिक्री में मिली, न स्टॉक में${o.g.frame ? ` (Frame ${o.g.frame})` : ', Statement में frame नंबर भी नहीं है'}।`, 'चालान देखकर frame नंबर मिलाएँ। बिक गई हो तो ग्राहक का chassis नंबर जाँचें।', { who: 'me', g: o.g }));
  C.cars.filter(o => (o.how === 'guess' || o.how === 'typo') && o.c).forEach(o => { const st = o.s && o.s.s !== 'sold', t0 = o.g.frame || [...String(o.g.S.map(x => x.narr).join(' ')).matchAll(/\d{6,7}/g)].map(x => x[0]).at(-1), num = [t0 && `सुराना ने ${t0}`, o.s && nz(o.g.frame) !== o.s.ch && `Challan sheet में ${o.s.ch}`, `बिक्री में ${o.c.ch}`].filter(Boolean).join(', '); add('veh', o.g.date, 0, st ? `${o.c.n} को बिकी गाड़ी अब भी स्टॉक में` : `${o.c.n}: frame नंबर अलग`, `${o.g.name} (${o.g.model || 'मॉडल नहीं लिखा'}): ${num}।${o.how === 'guess' ? ` नंबर नहीं मिलते, पर मॉडल वही है और ${dmy(o.c.d)} को बिकी, इसलिए शायद यही गाड़ी है।` : ' एक अंक का फ़र्क़ है।'}${st ? ' इसी वजह से स्टॉक में एक गाड़ी ज़्यादा दिख रही है।' : ''}`, `RC या गाड़ी से सही chassis नंबर देखें। ${o.s ? 'Challan sheet में ग़लत हो तो Excel में सुधारकर import करें, बिक्री में ग़लत हो तो' : 'बिक्री में ग़लत हो तो Excel में सुधारकर import करें,'} बीमा और RTO भी जाँच लें।`, { who: 'me', g: o.g, cust: o.c.id, ghost: st }); });
  E.twin.forEach(w => add('ew', w.l.at(-1).d, w.l.at(-1).v, `${w.n} के नाम ${w.l.length} EW policy`, `${w.l.map(p => `${dmy(p.d)} (${p.vno || 'नंबर नहीं'})`).join(' और ')}। इस नाम की ${w.have ? `बिक्री ${w.have} ही है` : 'बिक्री नहीं मिली'}।`, 'सुराना से पूछें कि दूसरी policy किस गाड़ी की है। दोहरी हो तो पैसा वापस लें।', { who: 'sur', g: w.l.at(-1).g, nos: w.l.map(p => p.vno).filter(Boolean), say: `${w.n} के नाम ${w.l.length} EW policy लगी हैं: ${w.l.map(p => `${dmy(p.d)} ${p.vno}`).join(', ')}` }));
  C.extra.forEach(c => add('veh', c.d, 0, `${c.n} की गाड़ी सुराना के bill में नहीं`, `${c.m || 'गाड़ी'}, chassis ${c.ch} बिकी है, पर Statement में इस frame की गाड़ी नहीं मिली।`, 'दूसरे dealer से आई हो तो ठीक है। नहीं तो chassis नंबर या सुराना के Statement का frame नंबर मिलाएँ।', { who: 'me', cust: c.id }));
  // 🆕 दाम का शक: Challan sheet में margin लिखा हो तो उसी से जाँचते हैं. 22-09-2025 से पहले बिकी गाड़ी पुराने (ज़्यादा GST वाले) दाम पर ही रहती है, वह गलती नहीं
  const mgOf = o => (o?.s?.ex > 0 && o.s.mg > 0 ? r2(o.g.sD - (o.s.ex - o.s.mg)) : null), gstOk = o => o.g.date < '2025-09-22' && (o.c?.d ? o.c.d < '2025-09-22' : false);
  C.cars.filter(o => !o.back && o.g.kind === 'ok').forEach(o => { const v = mgOf(o), ok = o.s?.ex - o.s?.mg; if (v !== null && v >= 50 && v <= 3500) add('veh', o.g.date, v, `चालान ${o.g.no}: margin ${inr(o.s.mg)} की जगह ${o.s.mg - v > 0 ? inr(o.s.mg - v) : 'शून्य'}`, `Challan sheet में ${o.g.model || 'गाड़ी'} का Ex-showroom ${inr(o.s.ex)} है। margin ${inr(o.s.mg)} घटाकर ${inr(ok)} होना था, सुराना ने ${inr(o.g.sD)} लगाए।`, `सुराना से ${inr(v)} वापस माँगें, या Challan sheet का दाम जाँचें।`, { who: 'sur', g: o.g, say: `चालान ${o.g.no} (${o.g.model || ''}): ${inr(o.g.sD)} लगे, margin ${inr(o.s.mg)} घटाकर ${inr(ok)} होने थे, ${inr(v)} ज़्यादा` }); if (o.s?.no && o.g.no && o.s.no !== String(o.g.no)) add('veh', o.g.date, 0, `Challan sheet में चालान नंबर ${o.s.no}, सुराना में ${o.g.no}`, `${o.g.model || 'गाड़ी'}, frame ${o.g.frame || o.s.ch}: वही गाड़ी है, पर चालान नंबर अलग लिखा है।`, `Challan sheet में ${o.s.no} की जगह ${o.g.no} करें।`, { who: 'me', g: o.g }); });
  R.prices.flatMap(p => p.odd.map(o => ({ ...o, m: p.m }))).filter(o => { const c = carOf.get(R.G[o.id]); return o.p - o.usual >= 300 && !o.as && R.G[o.id].kind === 'ok' && !(c && (mgOf(c) !== null || (gstOk(c) && o.p - o.usual > 3500))); }).forEach(o => add('veh', o.d, o.p - o.usual, `चालान ${o.no}: ${o.m} पर ${inr(o.p - o.usual)} ज़्यादा`, `उन्हीं दिनों ${o.m} की बाक़ी गाड़ियाँ ${inr(o.usual)} की लगीं, यह ${inr(o.p)} की।`, 'रंग या variant अलग हो तो ठीक है, नहीं तो सुराना से bill माँगकर पूछें।', { who: 'sur', g: R.G[o.id], say: `चालान ${o.no} (${o.m}): ${inr(o.p)} लगे, उन्हीं दिनों बाक़ी ${inr(o.usual)} की लगीं` }));
  R.frames.forEach(f => add('veh', R.G[f.ids[0]].date, R.G[f.ids[1]].sD, `Frame ${f.f} दो चालान पर`, `एक ही गाड़ी ${f.ids.map(i => R.G[i].name).join(' और ')} में लगी है।`, 'सुराना से पूछें कि एक गाड़ी दो बार क्यों लगी।', { who: 'sur', g: R.G[f.ids[1]], nos: f.ids.map(i => R.G[i].no).filter(Boolean), say: `Frame ${f.f} दो चालान पर लगा है: ${f.ids.map(i => R.G[i].no).join(', ')}` }));
  ask.sort((a, b) => (a.who === 'sur' ? 0 : 1) - (b.who === 'sur' ? 0 : 1) || ab(b.v) - ab(a.v));

  // ── विभाग-वार जोड़: दोनों तरफ़ का, महीने-वार भी ──
  const months = R.months.map(m => m.k), dept = Object.fromEntries(Object.keys(DEPT).map(k => [k, { k, g: [], mon: Object.fromEntries(months.map(m => [m, { k: m, l: 0, s: 0, n: 0, bad: 0 }])) }]));
  for (const g of R.G) { const d = dept[depOf(g)]; d.g.push(g); const cr = d.k === 'pay' || d.k === 'disc', seen = new Set(); for (const s of g.S) { const x = d.mon[s.date.slice(0, 7)]; if (!x) continue; if (cr) x.s += s.side === 'C' ? s.amt : -s.amt; else x.s += s.side === 'D' ? s.amt : -s.amt; if ((s.side === 'C') === cr) x.n++; if (g.kind !== 'ok' && !seen.has(x)) { x.bad++; seen.add(x); } } for (const l of g.L) { const x = d.mon[l.date.slice(0, 7)]; if (x) x.l += (l.side === 'C') === cr ? l.amt : -l.amt; } }
  Object.values(dept).forEach(d => { d.months = months.map(m => { const x = d.mon[m]; return { ...x, l: r2(x.l), s: r2(x.s) }; }); });
  return { dept, depOf, bills, lots, cars: C.cars, cu: C.cu, carOf, extra: C.extra, ew: E, owed, ask, has: { buys: has, cars: !!X?.cars?.length } };
}

// ══════════════ 📄 सुराना को भेजने लायक पंक्ति: bill / चालान / policy नंबर के साथ 🆕 ══════════════
const drcr = v => (v ? `${inr(v)} ${v >= 0 ? 'Dr' : 'Cr'}` : 'शून्य');
const WHAT = { VEH: 'चालान', OTC: 'Bill', EW: 'Policy' };
/** इस entry का नंबर, और वह सुराना के Statement में कहाँ है. भुगतान का अपना नंबर नहीं होता, इसलिए वह जिस bill का पैसा है उसका नंबर */
export function refOf(p, P) {
  const g = p.g; if (p.open) return { what: 'Opening', nos: [], at: `${p.open.name} sheet का Opening` };
  if (p.m) { const l = P.ew.pol.filter(x => !x.only && x.v > 10 && x.d.slice(0, 7) === p.m); return { what: 'Policy', nos: l.map(x => x.vno).filter(Boolean), at: '' }; }
  const b = p.bill || (g && (g.cat === 'PAY' ? P.bills.find(x => x.pay?.g === g) : g.cat === 'OTC' ? P.bills.find(x => x.g === g) : null)) || null, S = (g?.S?.length ? g.S : b?.g ? b.g.S.filter(s => !b.vno || s.vno === b.vno) : []) || [], ew = p.nos && g?.cat === 'EW' ? P.ew.pol.filter(x => p.nos.includes(x.vno)).flatMap(x => x.g.S.filter(s => s.vno === x.vno)) : S;
  return { what: b ? 'Bill' : WHAT[g?.cat] || (S.length ? 'Voucher' : ''), nos: p.nos || (b?.vno ? [b.vno] : g?.cat === 'VEH' && g.no ? [String(g.no)] : [...new Set(S.map(s => s.vno).filter(Boolean))]), vno: g?.cat === 'VEH' ? S.map(s => `${s.vt} ${s.vno}`.trim()).filter(Boolean).join(', ') : '', at: Object.entries(ew.reduce((o, s) => { (o[s.sheet] ||= new Set()).add(s.row); return o; }, {})).map(([n, x]) => `${n} sheet, पंक्ति ${[...x].join(' और ')}`).join('; '), b };
}
/** PDF, Excel और बाक़ी पेजों पर दिखने वाली सीधी पंक्ति. l = Ledger में, s = Statement में, todo = क्या करना है (सुराना को, या आपको) */
export function rowOf(p, P) {
  const g = p.g, r = refOf(p, P), b = r.b, side = (d, c) => [d > 0 && `लगा ${inr(d)}`, c > 0 && `जमा ${inr(c)}`].filter(Boolean).join(', ') || 'नहीं है', paid = g?.cat === 'PAY' && g.kind === 'onlyL' && g.lC > 0, no = r.nos.length && r.nos.length < 3 ? `${r.what} ${r.nos.join(' और ')}` : '', who = p.who || 'me';
  const t = paid && b ? `${b.dep === 'acc' ? 'Accessories' : 'Parts'} के bill का पैसा` : p.lv === 'ask' ? p.t : g?.cat === 'VEH' ? [g.model || 'गाड़ी', g.frame && `Frame ${g.frame}`].filter(Boolean).join(', ') : g?.cat === 'OTC' ? `${b?.dep === 'acc' ? 'Accessories' : 'Parts'} का bill` : p.open ? `${p.open.name} का Opening Balance` : g?.name || p.t;
  const todo = who !== 'sur' ? p.fix || fixOf(p) : p.open ? `Opening में ${drcr(p.open.want)} लिखें (पिछले साल का Closing)।` : paid ? (b ? `${no} (${dmy(b.d)}) के सामने ${inr(g.lC)} जमा (Cr) करें।` : `${dmy(g.ld)} को ${g.name} से आए ${inr(g.lC)} जमा (Cr) करें।`) : p.m ? `इन policy की बाक़ी छूट ${inr(p.v)} जमा करें, या वजह बताएँ।` : p.nos && g?.cat === 'EW' ? `दोनों policy जाँचें। दोहरी हो तो ${inr(p.v)} वापस करें।` : p.lv === 'ask' ? `${no} जाँचकर बताएँ।` : g?.kind === 'ret' ? `${no} की वापसी का credit note दें।` : g?.eff > 0 ? `${no}: ${inr(g.eff)} ज़्यादा लगे हैं। सही रक़म ${inr(g.lD)} करें, या bill की copy भेजें।` : fixOf(p);
  return { k: p.key, lv: p.lv || 'sure', dept: p.dept || (g ? P.depOf(g) : 'pay'), of: paid && b ? b.dep : '', who, d: (paid && b ? b.d : p.date) || '', what: r.what, nos: r.nos, vno: [r.vno, p.lv === 'ask' && g?.cat === 'VEH' && g.frame && `Frame ${g.frame}`].filter(Boolean).join(', '), at: r.at, t, l: p.nos && g?.cat === 'EW' ? 'एक EW' : p.m ? `${p.n} policy लगीं` : p.open ? drcr(p.open.want) : paid ? `${dmy(g.ld)} को दिया ${inr(g.lC)}` : g && (p.lv !== 'ask' || g.cat === 'VEH') ? side(g.lD, g.lC) : '', s: p.nos && g?.cat === 'EW' ? `${p.nos.length} EW लगीं` : p.m ? `छूट ${p.got || 0} की मिली` : p.open ? drcr(p.open.wrote) : paid && b ? `bill लगा ${inr(b.v)}, पैसा जमा नहीं` : g && (p.lv !== 'ask' || g.cat === 'VEH') ? side(g.sD, g.sC) : '', v: r2(p.v || 0), why: Array.isArray(p.why) ? p.why.join('। ') : p.why || '', todo, cust: p.cust || (g && P.carOf.get(g)?.c?.id) || '', at0: p.mark?.st === 'told' ? p.mark.at : '' };
}
/** पक्की गड़बड़ी और शक, दोनों एक ही रूप में */
export function doubts(probs, P, marks = {}) {
  const sure = probs.map(p => {
    const g = p.g, b = g?.cat === 'PAY' && P.bills.find(x => x.pay?.g === g), paid = g && g.kind === 'onlyL' && g.lC > 0;
    return { ...p, lv: 'sure', dept: g ? P.depOf(g) : 'pay', fy: (g || p.open).fy, t: g?.kind === 'onlyS' && g.sD > 0 ? `${inr(g.sD)} का ${g.cat === 'OTC' ? 'bill' : g.cat === 'VEH' ? 'चालान' : 'ख़र्च'} आपके Ledger में नहीं` : g?.kind === 'onlyS' ? `${inr(g.sC)} सुराना ने जमा दिखाए, Ledger में नहीं` : paid ? `${inr(g.lC)} आपने दिए, सुराना ने नहीं चढ़ाए` : p.t, why: paid ? `${dmy(g.ld)} को ${b ? `${b.dep === 'acc' ? 'Accessories' : 'Parts'} के bill ${b.vno} के साथ दिए थे। bill उन्होंने लगा दिया, पैसा जमा नहीं दिखाया।` : `${g.name} के नाम से दिए थे।`}` : p.why.join('। '), fix: fixOf(p) };
  });
  return [...sure, ...P.ask.map(a => ({ ...a, mark: marks[a.key] || null }))];
}

/** एक विभाग का जोड़ (चुने हुए साल का) */
export function total(P, k, fy) {
  const g = P.dept[k].g.filter(x => !fy || x.fy === fy), cr = k === 'pay' || k === 'disc', L = r2(sum(g, x => (cr ? x.lC - x.lD : x.lD - x.lC))), S = r2(sum(g, x => (cr ? x.sC - x.sD : x.sD - x.sC)));
  return { k, cr, g, L, S, d: r2(S - L), n: g.length, bad: g.filter(x => x.kind !== 'ok').length };
}
/** पक्की गड़बड़ी में क्या करना है: एक सीधी बात */
export function fixOf(p) {
  const g = p.g; if (p.open) return `सुराना से कहें: ${p.open.name} की sheet के Opening में ${inr(p.open.want)} लिखकर नया Statement भेजें।`;
  const no = g.S[0]?.vno ? ` (${g.S[0].vno})` : '', row = g.L[0]?.row ? `Ledger sheet की पंक्ति ${g.L[0].row}` : 'Ledger sheet';
  if (g.kind === 'onlyL' && g.lC > 0) return `सुराना से कहें: ${dmy(g.ld)} को ${inr(g.lC)} दिए थे, वह जमा करके receipt दें। रसीद या bank की entry साथ दिखाएँ।`;
  if (g.kind === 'onlyL') return `${row} देखें। माल आया है तो सुराना ने bill नहीं लगाया, बाद में लगा सकते हैं।`;
  if (g.kind === 'onlyS') return g.sC > 0 ? `यह ${inr(g.sC)} आपका दिया हुआ है तो Ledger में ${dmy(g.sd)} को चढ़ा दें।` : `bill${no} देखें। माल आया है तो Ledger में ${dmy(g.sd)} को ${inr(g.sD)} चढ़ाएँ, नहीं आया तो सुराना से हटवाएँ।`;
  if (g.kind === 'ret') return 'सुराना से इस गाड़ी का credit note माँगें।'; if (g.kind === 'dup') return `${row} दो बार लिखी है, एक हटा दें।`; if (g.kind === 'net') return `${row} में Dr और Cr की रक़म मिला लें, बाक़ी पर असर नहीं है।`;
  return g.eff > 0 ? `सुराना से ${g.cat === 'VEH' ? 'चालान' : 'bill'}${no} की copy माँगें। ${inr(g.eff)} ज़्यादा लगे हैं तो credit note लें, दाम सच में बढ़ा हो तो ${row} सुधारें।` : `${row} देखें, आपकी रक़म ${inr(g.eff)} ज़्यादा लिखी है।`;
}
