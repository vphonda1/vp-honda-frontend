// ════════════════════════════════════════════════════════════════════════════
// utils/suranaMargin.js — 💰 सुराना से margin में असल में क्या बचा, और 📕 उनकी गलतियों का Statement 🆕
// ════════════════════════════════════════════════════════════════════════════
// margin: हर गाड़ी पर  margin (Challan sheet का "Margine", न हो तो नियम से)  ± सुराना ने कम/ज़्यादा लगाया  − EW  − Accessories (हर गाड़ी पर तय रक़म)
//   EW की छूट policy वाले महीने में मिलती है, गाड़ी वाले में नहीं, इसलिए वह महीने के जोड़ में आती है, गाड़ी में नहीं.
//   Challan sheet का दाम और सुराना का दाम GST घटने (22-09-2025) की वजह से हज़ारों में अलग हो तो वह margin नहीं, दाम का बदलाव है.
// faults: सुराना से जुड़ी हर गलती एक जगह, हर एक bill / चालान / policy नंबर के साथ. जो पक्की नहीं वह "जाँचें" में.
// पन्ना: components/SuranaMargin.jsx · PDF: utils/suranaMarginDoc.js
// ════════════════════════════════════════════════════════════════════════════
import { inr, dmy } from './suranaMatch';
import { DEPT, rowOf } from './suranaPortal';

const sum = (l, f) => l.reduce((t, x) => t + (f(x) || 0), 0), r2 = v => Math.round(v * 100) / 100, ab = Math.abs, vk = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(-10), dn = s => Date.parse(`${s}T00:00:00Z`) / 864e5;
/** आपका बताया: 125cc 1300 · Activa 1200 · Shine 100 700 · Accessories 700 (सुराना पोर्टल → कमाई → ⚙️ से बदलें) */
export const CFG = { bike: 1300, activa: 1200, small: 700, acc: 700 };
export const CLS = { bike: '125cc bike', activa: 'Activa', small: 'Shine 100, Livo, CD' };
export const classOf = m => (/SHINE\s*-?\s*100|\bSH\s*-?\s*100|\bCD\b|LIVO/i.test(m) ? 'small' : /ACT|DIO|H.?SMART/i.test(m) ? 'activa' : 'bike');
const JUMP = 3500;      // इससे बड़ा फ़र्क़ = दाम ही बदला है (GST, नया मॉडल), margin नहीं

export function margin(P, R, X, conf = {}) {
  const cfg = { ...CFG, ...conf }, stock = X?.stock || [], EW = new Map(), rowsE = X?.ew || []; let ewLoose = 0, ewAll = 0;
  const amtOf = new Map(P.ew.pol.map(p => [vk(p.vno), p.v]));
  for (const [v, cid, st, , amt, no, d] of rowsE) { const a = amt || amtOf.get(v) || 0; ewAll += a; if (!cid || st === 'twin' || st === 'none') { ewLoose += a; continue; } const e = EW.get(cid) || []; e.push({ a, no: no || v, d: d || '', sug: st === 'sug' }); EW.set(cid, e); }
  if (!rowsE.length) P.ew.pol.filter(p => p.v > 10).forEach(p => { ewAll += p.v; if (p.c) EW.set(p.c.id, [...(EW.get(p.c.id) || []), { a: p.v, no: p.vno, d: p.d, sug: false }]); else ewLoose += p.v; });
  const last = P.ew.pol.filter(p => p.v > 10).at(-1)?.v || 0, car = (o) => {
    const cls = classOf(o.m), own = o.mg > 0, mg = own ? o.mg : cfg[cls], cost = o.ex > 0 ? o.ex - mg : 0, raw = cost && o.net ? r2(cost - o.net) : 0, gst = ab(raw) > JUMP, diff = gst || ab(raw) < 1 ? 0 : raw, E = o.c ? EW.get(o.c.id) || [] : [], pend = !E.length && o.c?.ew > 0, ew = E.length ? r2(sum(E, e => e.a)) : pend ? Math.min(o.c.ew, last || o.c.ew) : 0, sold = !!(o.c || o.sold), acc = sold ? cfg.acc : 0, free = r2(mg + diff - ew - acc);
    return { no: o.no, d: o.d, k: o.d.slice(0, 7), m: o.m, cls, frame: o.frame, who: o.c?.n || o.who || '', cust: o.c?.id || '', soldOn: o.c?.d || '', sold, later: !!o.later, ex: o.ex || 0, net: o.net || 0, mg, own, diff, gst, cost, ew, ewNo: E.map(e => e.no).join(', '), ewSug: E.some(e => e.sug), pend, acc, pft: free, g: o.g || null };
  };
  const cars = P.cars.filter(o => !o.back && (o.g.sD > 0 || o.g.lD > 0)).map(o => car({ no: String(o.g.no || ''), d: o.g.sd || o.g.date, m: o.g.model || o.c?.m || o.s?.m || '', frame: o.g.frame || o.c?.k || o.s?.k || '', c: o.c, sold: o.st === 'sold', who: o.who, ex: o.s?.ex, mg: o.s?.mg, net: r2((o.g.sD || o.g.lD) - (o.g.sC || 0)), g: o.g }));
  const seen = new Set(P.cars.flatMap(o => [o.s?.k, String(o.g.no || '')]).filter(Boolean)), cu = new Map(P.extra.concat(P.cu || []).map(c => [c.k, c]));      // Statement के बाद आई गाड़ियाँ Challan sheet से
  for (const s of stock) { const k = String(s[0]).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(-6); if (!(s[5] > R.end) || s[3] === 'back' || !(s[6] > 0) || seen.has(k) || (s[2] && seen.has(String(s[2])))) continue; seen.add(k); cars.push(car({ no: String(s[2] || ''), d: s[5], m: s[1], frame: k, c: cu.get(k) || null, sold: s[3] === 'sold', who: s[4], ex: s[6], mg: s[7], net: 0, later: true })); }
  cars.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.no < b.no ? -1 : 1));
  const mm = {}, at = k => (mm[k] ||= { k, n: 0, stock: 0, mg: 0, diff: 0, ew: 0, ewN: 0, acc: 0, pft: 0, disc: 0, ewBill: 0, ewBillN: 0 });
  for (const c of cars) { const x = at(c.k); x.n++; if (!c.sold) x.stock++; x.mg += c.mg; x.diff += c.diff; x.ew += c.ew; if (c.ew) x.ewN++; x.acc += c.acc; x.pft += c.pft; }
  for (const m of P.ew.months) { if (m.v) at(m.m).disc += m.v; }
  if (rowsE.length) rowsE.forEach(r => { if (r[6]) { const x = at(r[6].slice(0, 7)); x.ewBill += r[4] || 0; x.ewBillN++; } }); else P.ew.months.forEach(m => { if (m.n) { at(m.m).ewBill += m.cost; at(m.m).ewBillN += m.n; } });
  const months = Object.values(mm).sort((a, b) => (a.k < b.k ? -1 : 1)).map(x => { const o = { ...x }; for (const k of ['mg', 'diff', 'ew', 'acc', 'pft', 'disc', 'ewBill']) o[k] = r2(o[k]); o.tot = r2(o.pft + o.disc); return o; });
  return { cfg, cars, months, ewNow: last, rate: P.ew.rate, end: R.end, ewAll: r2(ewAll), ewLoose: r2(ewLoose), noSheet: cars.filter(c => !c.own).length, short: cars.filter(c => c.diff <= -10) };
}
/** चुने हुए महीनों का जोड़. ok = महीना → true */
export function add(M, ok = () => true) {
  const c = M.cars.filter(x => ok(x.k)), m = M.months.filter(x => ok(x.k)), t = { n: c.length, sold: c.filter(x => x.sold).length, mg: sum(c, x => x.mg), diff: sum(c, x => x.diff), ew: sum(c, x => x.ew), ewN: c.filter(x => x.ew).length, acc: sum(c, x => x.acc), pft: sum(c, x => x.pft), disc: sum(m, x => x.disc), ewBill: sum(m, x => x.ewBill), loss: c.filter(x => x.pft < 0).length, pend: c.filter(x => x.pend).length };
  t.tot = r2(t.pft + t.disc); t.wait = (t.n - t.sold) * M.cfg.acc; for (const k of ['mg', 'diff', 'ew', 'acc', 'pft', 'disc', 'ewBill']) t[k] = r2(t[k]);
  t.cls = Object.keys(CLS).map(k => { const l = c.filter(x => x.cls === k); return { k, l: CLS[k], n: l.length, mg: r2(sum(l, x => x.mg)), ew: r2(sum(l, x => x.ew)), acc: sum(l, x => x.acc), pft: r2(sum(l, x => x.pft)) }; }).filter(x => x.n); return t;
}

/** 📕 सुराना की गलतियाँ. all = doubts() की सूची, M = margin(). हर हिस्सा: { k, t, sub, v, sure, rows:[{ no, d, t, s, v }] } */
export function faults(R, P, X, all, M) {
  const S = [], put = (k, t, sub, sure, rows, v) => { if (rows.length) S.push({ k, t, sub, sure, rows, v: r2(v === undefined ? sum(rows, x => x.v) : v) }); }, live = all.filter(p => p.mark?.st !== 'ok' && p.who === 'sur'), used = new Set(), row = p => { used.add(p.key); const r = rowOf(p, P); return { no: r.nos.join(', '), what: r.what, d: r.d, t: r.t, s: r.todo, at: r.at, v: ab(r.v) }; }, take = f => live.filter(p => !used.has(p.key) && f(p)).sort((a, b) => ((a.date || '') < (b.date || '') ? -1 : 1)).map(row);
  put('pay', 'हमारा पैसा जमा नहीं दिखाया', 'bill लगा दिया, पर उसका दिया हुआ पैसा Statement में नहीं है', true, take(p => p.g?.cat === 'PAY' && p.g.kind === 'onlyL'));
  const sh = M.short.filter(c => !c.later); live.filter(p => p.dept === 'veh' && sh.some(c => c.g === p.g)).forEach(p => used.add(p.key));
  put('mg', 'गाड़ी पर margin कम दिया', 'Ex-showroom में से तय margin घटाकर जो दाम बनता है, उससे ज़्यादा लगाया', true, sh.map(c => ({ no: c.no, what: 'चालान', d: c.d, t: [c.m, c.frame && `Frame ${c.frame}`].filter(Boolean).join(', '), s: `${inr(c.ex)} − margin ${inr(c.mg)} = ${inr(c.cost)} होना था, ${inr(c.net)} लगाया। margin ${c.mg + c.diff > 0 ? `${inr(c.mg + c.diff)} ही मिला` : 'मिला ही नहीं'}।`, v: ab(c.diff) })));
  put('veh', 'गाड़ी के चालान में दूसरी गलती', 'दाम, वापसी या एक गाड़ी दो बार', true, take(p => p.dept === 'veh'));
  put('open', 'Opening Balance ग़लत', 'पिछले साल का Closing अगले साल के Opening में नहीं लाए', true, take(p => !!p.open));
  const pol = new Map(P.ew.pol.map(p => [vk(p.vno), p]));
  put('twin', 'एक ही ग्राहक पर EW दो बार', 'एक गाड़ी की एक ही EW होती है, पैसे दो के लिए', false, take(p => p.dept === 'ew' && p.nos && p.g?.cat === 'EW'));
  put('nocust', 'EW, जिसका कोई ग्राहक हमारे यहाँ नहीं', 'न इस नाम की बिक्री मिली, न इस policy के लिए कोई ग्राहक बचता है', false, (X?.ew || []).filter(r => r[2] === 'none').map(r => { const p = pol.get(r[0]), nm = String(p?.narr || '').replace(/SALES\s+SPARE\s+PARTS/i, '').replace(/^[\s&,-]+/, '').trim(); return { no: r[5] || p?.vno || r[0], what: 'Policy', d: r[6] || p?.d || '', t: nm ? `${nm} के नाम` : 'नाम नहीं लिखा', s: nm ? 'यह हमारा ग्राहक नहीं है। हटाकर पैसा वापस करें, या बताएँ किस गाड़ी की है।' : 'किस गाड़ी की है बताएँ, नहीं तो पैसा वापस करें।', v: r[4] || p?.v || 0 }; }));
  const ms = P.ew.months.filter(m => m.short > 0 && m.n); live.filter(p => p.m).forEach(p => used.add(p.key));
  put('disc', 'EW की छूट नहीं दी', `हर policy पर ${inr(P.ew.rate)} की छूट मिलती है`, true, ms.map(m => ({ no: `${m.n} policy`, what: '', d: '', m: m.m, t: `छूट ${m.got} की मिली${m.adj ? `, ${m.adj} पास के महीने में` : ''}`, s: `${m.short} policy × ${inr(P.ew.rate)} बाक़ी`, v: m.short * P.ew.rate })));
  put('other', 'दूसरी गलतियाँ', '', false, take(() => true));
  const blank = P.ew.pol.filter(p => p.v > 10 && !p.only && !String(p.narr || '').replace(/SALES|SPARE|PARTS|MP\d+\w*/gi, '').replace(/[^A-Z]/gi, '')), bm = {}; blank.forEach(p => (bm[p.d.slice(0, 7)] ||= []).push(p.vno));
  put('blank', 'EW पर ग्राहक का नाम नहीं लिखा', 'नाम न होने से पता नहीं चलता कि policy किस गाड़ी की है। इन नंबरों के नाम भेजें', true, Object.entries(bm).sort().map(([m, l]) => ({ no: `${l.length} policy`, what: '', d: '', m, t: 'नाम ख़ाली', s: l.filter(Boolean).join(', '), v: 0 })), 0);
  put('frame', 'चालान में frame नंबर ग़लत लिखा', 'गाड़ी के काग़ज़ (बिक्री) में जो chassis है उससे नहीं मिलता', false, P.cars.filter(o => ['typo', 'guess'].includes(o.how) && o.c && !o.back).map(o => ({ no: String(o.g.no || ''), what: 'चालान', d: o.g.sd || o.g.date, t: o.g.model, s: `लिखा ${o.g.frame || [...String(o.g.S.map(s => s.narr).join(' ')).matchAll(/\d{5,7}/g)].map(x => x[0]).at(-1) || 'नहीं'}, गाड़ी पर ${o.c.ch}`, v: 0 })), 0);
  const late = R.G.filter(g => g.cat === 'PAY' && g.sd && g.ld && dn(g.sd) - dn(g.ld) > 5 && g.lC > 0).sort((a, b) => (a.ld < b.ld ? -1 : 1));
  put('late', 'हमारा पैसा देर से चढ़ाया', 'जिस दिन मिला उसके 5 दिन से भी बाद', false, late.map(g => ({ no: g.S.map(s => s.vno).filter(Boolean).join(', '), what: 'Receipt', d: g.ld, t: g.name, s: `${dmy(g.ld)} को दिया, ${dmy(g.sd)} को चढ़ाया: ${Math.round(dn(g.sd) - dn(g.ld))} दिन बाद`, v: g.lC })), 0);
  // महीने-वार: कितनी गाड़ी लगाई, कितनी EW, छूट कितनी की
  const mon = {}; const at = k => (mon[k] ||= { k, veh: 0, ew: 0, got: 0, short: 0, v: 0, adj: 0 }); P.cars.filter(o => !o.back && o.g.S.length).forEach(o => { at((o.g.sd || o.g.date).slice(0, 7)).veh++; }); P.ew.months.forEach(m => Object.assign(at(m.m), { ew: m.n, got: m.got, short: Math.max(0, m.short), v: Math.max(0, m.short) * P.ew.rate, adj: m.adj || 0 }));
  const sure = S.filter(s => s.sure && !['open'].includes(s.k)), ask = S.filter(s => !s.sure); return { list: S, months: Object.values(mon).sort((a, b) => (a.k < b.k ? -1 : 1)), rate: P.ew.rate, sure: r2(sum(sure, s => s.v)), ask: r2(sum(ask, s => s.v)), n: sum(S, s => s.rows.length), DEPT };
}
