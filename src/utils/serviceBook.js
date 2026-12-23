// ════════════════════════════════════════════════════════════════════════════
// utils/serviceBook.js — 🆕 📒 हर गाड़ी का एक पन्ना: कब बिकी, कौन-सी सर्विस कब हुई, कितने KM पर, अगली कब
// ════════════════════════════════════════════════════════════════════════════
// पहले रिमाइंडर सिर्फ़ उन्हीं bill से बनते थे जिनमें गाड़ी नंबर लिखा था (797 में से 274), इसलिए ज़्यादातर गाड़ियों में सर्विस हो
// चुकने पर भी "1st Service बाक़ी" दिखता था, और Excel से आई बिक्री की याद बनती ही नहीं थी. अब सब जोड़कर देखते हैं:
//   👤 ग्राहक (बिक्री) · 🚗 RTO sheet (बीमा की तारीख़) · 🧾 सर्विस bill · 📗 Excel की Record sheet (गाड़ी नंबर, KM, कौन-सी सर्विस)
//   · ✍️ ऐप में भरी सर्विस / "पूरा हुआ"
// वही गाड़ी = चेसिस के आख़िरी 6 अंक → गाड़ी नंबर → मोबाइल + मॉडल.
//
// अगली सर्विस = पिछली के 120 दिन बाद, या 5,000 KM और चलने पर — जो पहले आए. KM का अंदाज़ा उसी गाड़ी की अब तक की चाल से.
//   (आपकी 354 असली सर्विस पर 2,500 से 6,000 KM तक जाँचकर यही चुना: Excel वाला +2,500 KM / 3 महीने औसतन 45 दिन पहले याद दिलाता, यह ~9 दिन पहले)
// यह file Reminders पेज का server, Vercel cron और सहायक — तीनों के काम आती है (backend: utils/reminderSender.js इसी की copy).
// ════════════════════════════════════════════════════════════════════════════
export const GAP_DAYS = 120, GAP_KM = 5000, FIRST_DAYS = 30, FIRST_KM = 1000, MIN_DAYS = 45;
const DAY = 86400000;
const up = s => String(s ?? '').toUpperCase().trim();
const digits = s => String(s ?? '').replace(/\D/g, '');
const isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s);
const num = d => Math.round(Date.parse(`${d}T00:00:00Z`) / DAY);
const plus = (d, n) => new Date((num(d) + n) * DAY).toISOString().slice(0, 10);
const day = v => {
  if (!v) return ''; const s = String(v); if (isDay(s)) return s;
  const d = v instanceof Date ? v : new Date(v); return Number.isNaN(+d) ? '' : new Date(+d + 330 * 60000).toISOString().slice(0, 10);
};
export const regKey = s => up(s).replace(/[\s-]/g, '');
export const realReg = s => /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{3,4}$/.test(regKey(s));
export const tail = s => { const d = digits(s); return d.length >= 6 ? d.slice(-6) : ''; };
const phones = s => String(s ?? '').match(/[6-9]\d{9}/g) || (digits(s).length >= 10 ? [digits(s).slice(-10)] : []);
const nameKey = s => up(s).replace(/^\d+\s*/, '').replace(/[^A-Z\u0900-\u097F]/g, '');
/** मॉडल के अलग-अलग लिखे नाम → एक ही: "Act 125", "ACTIVA 125 DLX" → ACTIVA125 */
export const family = v => {
  const s = up(v).replace(/[^A-Z0-9]/g, ''); if (!s) return '';
  if (/^ACT/.test(s)) return /125/.test(s) ? 'ACTIVA125' : 'ACTIVA'; if (/^DIO/.test(s)) return /125/.test(s) ? 'DIO125' : 'DIO';
  if (/^SP160/.test(s)) return 'SP160'; if (/^SP/.test(s)) return 'SP125'; if (/^(CB)?(SH|SHINE)/.test(s)) return /100/.test(s) ? 'SHINE100' : 'SHINE125';
  return (/^(UNICORN|HORNET|LIVO|DREAM|NAVI|CBR?\d+|XBLADE|CLIQ|AVIATOR|GRAZIA|TWISTER)/.exec(s) || [s.slice(0, 5)])[0];
};
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'];
/**
 * 📗 Record sheet की पंक्ति ↔ उसका bill (Map: bill → पंक्ति). Excel में bill अक्सर महीने भर के एक साथ चढ़ते हैं (24-11 को 49 bill), इसलिए सर्विस
 * की असली तारीख़ Record sheet वाली है, bill वाली नहीं. Record में लिखा नंबर ज़्यादातर असली bill से एक आगे होता है (876 = bill 875).
 * यही जोड़ server पर bill की "गिनती की तारीख़" भी तय करता है (backend utils/billDates.js)
 */
export function linkRecords(invoices, records) {
  const byNo = new Map(), recOf = new Map(); for (const b of invoices) if (b.invoiceType !== 'vehicle') { const k = up(b.invoiceNumber), l = byNo.get(k); if (l) l.push(b); else byNo.set(k, [b]); }
  for (const r of records) {
    const k = parseInt(r.inv, 10); if (!(k > 0) || !day(r.date)) continue; const nm = nameKey(r.name), ph = phones(r.phone); let best = null;
    [0, -1, 1, -2].forEach((o, i) => { for (const b of byNo.get(String(k + o)) || []) { const bn = nameKey(b.customerName), g = Math.abs(num(day(b.invoiceDate) || day(r.date)) - num(day(r.date))); if (recOf.has(b) || g > 120 || !((nm && bn && nm.slice(0, 4) === bn.slice(0, 4)) || phones(b.customerPhone).some(p => ph.includes(p)))) continue; const s = g + i * 3; if (!best || s < best.s) best = { b, s }; } });
    if (best) recOf.set(best.b, r);
  }
  return recOf;
}

/** सिर्फ़ KM पता हो तो कौन-सी सर्विस? (आपकी Record sheet: 1st ~900, 2nd ~4,700, 3rd ~10,000, 4th ~15,700, 5th ~26,000) */
const nByKm = km => (km <= 2200 ? 1 : km <= 7300 ? 2 : km <= 12800 ? 3 : km <= 20800 ? 4 : km <= 30500 ? 5 : km <= 43000 ? 6 : 7);
export const nthName = n => (n >= 1 && n <= 20 ? `${n}${['st', 'nd', 'rd'][n - 1] || 'th'}` : '');
const NOT_PART = /^(CONSUM|SERVICE|WS\b|WS ?\(|LABOU?R|P-?\d+|COAT)/i;
const isOil = i => /^0823[234]/.test(i.partNo || '') || /ENGINE ?OIL/i.test(i.description || '');
const itemsOf = b => (b.items?.length ? b.items : b.parts || []);

/** मालिक की सेटिंग (⚙️ सेटिंग्स → सर्विस). ख़ाली या बेतुका हो तो ऊपर वाले ही */
const gapsOf = g => { const n = (v, d, lo, hi) => (Number(v) >= lo && Number(v) <= hi ? Math.round(Number(v)) : d); return { GAP_DAYS: n(g?.gapDays, GAP_DAYS, 45, 365), GAP_KM: n(g?.gapKm, GAP_KM, 1000, 15000), FIRST_DAYS: n(g?.firstDays, FIRST_DAYS, 7, 120), FIRST_KM: n(g?.firstKm, FIRST_KM, 300, 5000) }; };
export function buildBook({ sd = [], customers = [], rto = [], invoices = [], records = [], parts = [], gaps = null }, today) {
  const { GAP_DAYS, GAP_KM, FIRST_DAYS, FIRST_KM } = gapsOf(gaps);
  const kitRows = [], cars = [], byReg = new Map(), byCh = new Map(), byPh = new Map(), byCust = new Map();
  const put = (v, o) => {
    if (o.reg && !v.reg) { v.reg = o.reg; if (!byReg.has(o.reg)) byReg.set(o.reg, v); } if (o.ch && !v.ch) { v.ch = o.ch; if (!byCh.has(o.ch)) byCh.set(o.ch, v); }
    for (const p of o.ph || []) if (!v.ph.includes(p)) { v.ph.push(p); const l = byPh.get(p); if (l) l.push(v); else byPh.set(p, [v]); }
    if (o.cust && !v.cust) { v.cust = o.cust; byCust.set(o.cust, v); }
    if (o.name && !v.name) v.name = String(o.name).trim(); if (o.model && !v.model) v.model = String(o.model).trim(); if (!v.fam) v.fam = family(o.model);
  };
  const make = o => { const v = { reg: '', ch: '', ph: [], name: '', model: '', fam: '', cust: '', sale: '', ins: '', visits: [], docs: [], rto: null }; cars.push(v); put(v, o); return v; };
  /** वही गाड़ी दो जगह बन गई (एक चेसिस से, एक गाड़ी नंबर से) → एक करो */
  const absorb = (a, b) => {
    for (const k of ['reg', 'ch', 'name', 'model', 'fam', 'cust', 'sale', 'ins']) if (!a[k]) a[k] = b[k]; a.ours = a.ours || b.ours; a.rto = a.rto || b.rto; a.visits.push(...b.visits); a.docs.push(...b.docs);
    if (a.reg) byReg.set(a.reg, a); if (a.ch) byCh.set(a.ch, a); if (a.cust) byCust.set(a.cust, a);
    for (const p of b.ph) { const l = byPh.get(p) || [], i = l.indexOf(b); if (i >= 0) l.splice(i, 1); if (!a.ph.includes(p)) a.ph.push(p); if (!l.includes(a)) l.push(a); byPh.set(p, l); }
    cars.splice(cars.indexOf(b), 1); for (const k of kitRows) if (k.v === b) k.v = a;
  };
  /** नंबर लिखने में एक-दो अंक की चूक? MP04YV5268 / MP04YV5286 */
  const typo = (a, b) => a.length === b.length && [...a].filter((c, i) => c !== b[i]).length <= 2;
  /** यह पंक्ति किस गाड़ी की है? at = किस दिन की (एक आदमी की दो गाड़ियाँ हों तो उस दिन तक बिकी हुई चुनें) */
  const find = (o, at = '') => {
    if (o.cust && byCust.has(o.cust)) return byCust.get(o.cust);
    const c = o.ch && byCh.get(o.ch), g = o.reg && byReg.get(o.reg);
    if (c && g && c !== g && !c.reg && !g.ch) absorb(c, g); if (c || g) return c || g;
    const fam = family(o.model), nm = nameKey(o.name);
    let l = [...new Set((o.ph || []).flatMap(p => byPh.get(p) || []))].filter(v => !(o.reg && v.reg && v.reg !== o.reg && !(at && fam && typo(o.reg, v.reg))) && !(o.ch && v.ch && v.ch !== o.ch) && !(fam && v.fam && v.fam !== fam));
    if (l.length > 1 && nm) { const s = l.filter(v => nameKey(v.name) === nm); if (s.length) l = s; }
    if (l.length > 1 && at) { const s = l.filter(v => !v.sale || v.sale <= at); if (s.length) l = s; l.sort((a, b) => (b.sale || '').localeCompare(a.sale || '')); }
    return l[0] || null;
  };
  const near = (o, at) => { const v = find(o, at); if (v) { put(v, o); return v; } return make(o); };

  for (const c of customers) {
    const o = { cust: String(c._id || ''), reg: realReg(c.registrationNo || c.regNo) ? regKey(c.registrationNo || c.regNo) : '', ch: tail(c.chassisNo), ph: phones(c.phone || c.mobileNo), name: c.customerName || c.name, model: c.vehicleModel };
    const old = o.ch && byCh.get(o.ch), v = old || make(o); if (old) put(v, o);
    v.ours = true; if (day(c.invoiceDate)) v.sale = day(c.invoiceDate); if (day(c.insDate)) v.ins = day(c.insDate); if (c.insurance) v.insAmt = Number(c.insurance) || 0;
  }
  for (const r of rto) {
    const o = { reg: realReg(r.regNo) ? regKey(r.regNo) : '', ch: tail(r.chassisNo), ph: phones(r.phone), name: r.name, model: r.model }, sale = day(r.saleDate);
    let v = (r.customerId && byCust.get(String(r.customerId))) || find(o, sale);
    if (!v && nameKey(r.name)) { const l = cars.filter(x => x.ours && nameKey(x.name) === nameKey(r.name) && (!x.fam || !o.model || x.fam === family(o.model)) && !x.rto); if (l.length === 1) v = l[0]; }
    if (v) put(v, o); else v = make(o);
    v.ours = true; v.rto = r; if (!v.sale && sale) v.sale = sale; const ins = day(r.insDate); if (ins >= '2024-06-01' && ins <= plus(today, 1)) v.ins = v.ins || ins;
  }
  // ✍️ ऐप वाला सर्विस data (पूरा हुआ / टाला / बाक़ी पैसा भी यहीं है)
  for (const d of sd) {
    const k = up(d.regNo), pk = /^P-(\d{10})-(.*)$/.exec(k), o = { cust: '', reg: realReg(k) ? regKey(k) : '', ch: /^TEMP-\d{6}$/.test(k) ? k.slice(5) : '', ph: phones(d.phone || pk?.[1]), name: d.customerName, model: d.vehicle || (pk?.[2] !== 'X' ? pk?.[2] : '') };
    const known = d.customerId && byCust.get(String(d.customerId)), hit = known || find(o, day(d.purchaseDate));
    const has = day(d.purchaseDate) || NTH.some(w => d[`${w}ServiceDate`]) || Number(d.pendingAmount) > 0 || d.services?.length || d.insuranceStartDate || d.insuranceDate;
    if (!hit && !has && !Object.keys(d.reminderState || {}).length) continue;
    const v = hit || make(o); if (hit) put(v, o);
    v.docs.push({ ...d, regNo: k }); if (!v.sale && day(d.purchaseDate)) v.sale = day(d.purchaseDate);
    NTH.forEach((w, i) => { const t = day(d[`${w}ServiceDate`]); if (t) v.visits.push({ date: t, km: Number(d[`${w}ServiceKm`]) || 0, n: i + 1, src: 'app' }); });
    (d.services || []).forEach(s => { if (!s.undone && day(s.date)) v.visits.push({ date: day(s.date), km: Number(s.km) || 0, n: Number(s.n) || 0, type: s.type || '', src: 'app', sure: true }); });
  }
  const recOf = linkRecords(invoices, records), used0 = new Set(recOf.values());
  for (const b of invoices) {
    if (b.invoiceType === 'vehicle') continue; const R = recOf.get(b), t = day(R?.date) || day(b.invoiceDate); if (!t || t > today) continue;
    const V = b.vehicleDetails || {}, S = b.serviceDetails || {}, items = itemsOf(b), reg = realReg(b.regNo || V.regNo) ? b.regNo || V.regNo : R?.regNo;
    const n = Number(R?.n) || Number(b.serviceNumber) || Number((/^(\d)\s*(?:st|nd|rd|th)/i.exec(S.service || '') || [])[1]) || 0, km = Number(b.serviceKm || S.serviceKm || R?.km) || 0;
    const o = { reg: realReg(reg) ? regKey(reg) : '', ch: tail(b.frameNo || V.chassisNo), ph: phones(`${b.customerPhone || ''} ${R?.phone || ''}`), name: b.customerName, model: b.vehicle || V.name };
    const work = R || n || km || items.some(isOil) || items.some(i => /^SERVICE/i.test(i.partNo || '') || /FREE SERVICE/i.test(i.description || ''));
    if (!work || (!o.reg && !o.ch && !o.ph.length)) continue;
    const v = near(o, t), x = { date: t, km, n, type: /free/i.test(b.serviceType || S.serviceType || '') ? 'FREE' : /paid/i.test(b.serviceType || S.serviceType || '') ? 'PAID' : '', bill: b.invoiceNumber || '', src: 'bill', sure: !!R?.n };
    v.visits.push(x); if (items.length) kitRows.push({ v, x, items });
  }
  for (const r of records) {
    if (used0.has(r)) continue; const t = day(r.date); if (!t || t > today) continue;
    const o = { reg: realReg(r.regNo) ? regKey(r.regNo) : '', ch: '', ph: phones(r.phone), name: r.name, model: r.vehicle }; if (!o.reg && !o.ph.length) continue;
    near(o, t).visits.push({ date: t, km: Number(r.km) || 0, n: Number(r.n) || 0, type: r.type || '', bill: '', src: 'excel', sure: !!r.n });
  }

  // एक ही सर्विस bill, Record sheet और ऐप — तीनों में हो सकती है (तारीख़ में 6 दिन तक का फ़र्क़) → एक
  for (const v of cars) {
    v.visits.sort((a, b) => a.date.localeCompare(b.date) || (b.sure ? 1 : 0) - (a.sure ? 1 : 0)); const out = [];
    for (const x of v.visits) {
      const p = out[out.length - 1];
      if (p && num(x.date) - num(p.date) <= 6 && !(p.n && x.n && p.n !== x.n && p.sure && x.sure)) { if (x.n && (!p.n || (x.sure && !p.sure))) { p.n = x.n; p.sure = x.sure; } p.km = Math.max(p.km, x.km); p.type = p.type || x.type; p.bill = p.bill || x.bill; x.into = p; continue; }
      out.push({ ...x, self: x }); x.into = out[out.length - 1];
    }
    // कौन-सी सर्विस? लिखा हो तो वही; नहीं तो क्रम से (या KM से)
    let cur = 0, prev = null, topKm = 0;
    for (const x of out) {
      const gap = prev ? num(x.date) - num(prev.date) : 999; if (x.km && x.km < topKm) x.km = 0; topKm = Math.max(topKm, x.km);                      // KM घट नहीं सकता — ग़लत लिखा गया
      if (x.n > cur) cur = x.n;
      else if (!x.n || prev) { if (!cur) cur = v.sale && num(x.date) - num(v.sale) <= 100 ? 1 : x.km ? nByKm(x.km) : v.sale ? 1 : 0; else if (gap >= 40) cur += 1; }
      x.n = cur; prev = x;
    }
    v.visits = out;
  }

  // 🔩 किस मॉडल की किस सर्विस में कौन-से parts लगते हैं — आपके ही पुराने bill से
  const kits = new Map(), kitOf = (f, n) => kits.get(`${f}|${Math.min(n, 5)}`) || kits.get(`${f}|*`) || null;
  const tally = (k, items) => { let g = kits.get(k); if (!g) kits.set(k, g = { bills: 0, p: new Map() }); g.bills++; const seen = new Set(); for (const i of items) { const c = up(i.partNo || i.description), qty = Number(i.quantity ?? i.qty) || 1; if (!c || seen.has(c) || NOT_PART.test(c) || NOT_PART.test(up(i.description))) continue; seen.add(c); const e = g.p.get(c) || { code: c, name: up(i.description || i.partName), n: 0, q: 0 }; e.n++; e.q += qty; g.p.set(c, e); } };
  for (const { v, x, items } of kitRows) { const n = x.into?.n || x.n; if (v.fam && items.some(isOil)) { tally(`${v.fam}|*`, items); if (n) tally(`${v.fam}|${Math.min(n, 5)}`, items); } }
  for (const [k, g] of kits) { if (g.bills < 4) { kits.delete(k); continue; } g.list = [...g.p.values()].filter(e => e.n / g.bills >= 0.5 && e.n >= 2).sort((a, b) => b.n - a.n).map(e => ({ code: e.code, name: e.name, qty: Math.max(1, Math.round(e.q / e.n)) })); }
  const stock = new Map(); for (const p of parts) for (const c of [p.partNumber, p.partNo, ...(p.aliases || [])]) if (up(c) && !stock.has(up(c))) stock.set(up(c), Number(p.stock ?? p.quantity) || 0);

  const used = new Set();
  for (const v of cars) {
    // चाबी: गाड़ी नंबर → चेसिस → जो पहले से चल रही → मोबाइल
    const olds = [...new Set(v.docs.map(d => d.regNo).filter(Boolean))]; v.key = v.reg || (v.ch ? `TEMP-${v.ch}` : '') || olds[0] || (v.ph[0] ? `P-${v.ph[0]}-${v.fam || 'X'}` : `N-${nameKey(v.name)}`); if (used.has(v.key)) v.key = v.ch && !used.has(`TEMP-${v.ch}`) ? `TEMP-${v.ch}` : `${v.key}-2`; used.add(v.key); v.olds = olds.filter(k => k !== v.key);
    const L = v.visits[v.visits.length - 1]; v.next = null;
    if (L) {
      const K = v.visits.filter(x => x.km > 0), b = K[K.length - 1], a = K.filter(x => num(b?.date || today) - num(x.date) >= 20).pop(); let rate = 0;
      if (b && a && b.km > a.km) rate = (b.km - a.km) / (num(b.date) - num(a.date)); else if (b && v.sale && num(b.date) - num(v.sale) >= 15) rate = b.km / (num(b.date) - num(v.sale));
      rate = rate ? Math.min(120, Math.max(4, rate)) : 0; const byKm = L.km && rate ? Math.round(GAP_KM / rate) : 0, days = byKm ? Math.max(MIN_DAYS, Math.min(GAP_DAYS, byKm)) : GAP_DAYS;
      const n = L.n ? L.n + 1 : 0;
      v.next = { n, date: plus(L.date, days), km: L.km ? Math.round((L.km + GAP_KM) / 100) * 100 : 0, by: byKm && byKm < GAP_DAYS ? 'km' : 'days', kmNow: L.km && rate ? Math.round((L.km + rate * (num(today) - num(L.date))) / 50) * 50 : 0, last: { date: L.date, km: L.km, n: L.n, bill: L.bill } };
    } else if (v.sale) v.next = { n: 1, date: plus(v.sale, FIRST_DAYS), km: FIRST_KM, by: 'days', kmNow: 0, last: null };
    if (v.next) { v.next.kind = v.next.n ? (v.next.n <= 3 ? 'FREE' : 'PAID') : ''; const g = v.fam ? kitOf(v.fam, v.next.n || 9) : null; v.next.kit = (g?.list || []).slice(0, 8).map(p => ({ ...p, stock: stock.has(p.code) ? stock.get(p.code) : null })); }
  }
  return { cars, kits, stock };
}

/** किताब → वही ढाँचा जो reminderEngine और बाक़ी पेज पहचानते हैं (servicedatas जैसा). ख़ाली खाने ही भरते हैं, हाथ से भरा कभी नहीं बदलता */
export function bookToMap(book) {
  const map = {};
  for (const v of book.cars) {
    const r = {}, state = {}, docs = [...v.docs].sort((a, b) => String(day(b.updatedAt) && new Date(b.updatedAt).toISOString()).localeCompare(String(day(a.updatedAt) && new Date(a.updatedAt).toISOString())));      // सबसे बाद में बदला हुआ record जीते
    const pay = docs.find(d => d.pendingAmount !== undefined && d.pendingAmount !== null && d.pendingAmount !== '');               // बाक़ी पैसा सिर्फ़ एक ही record से — पुराने में पड़ी रक़म दोबारा न जागे
    for (const d of docs) {
      for (const [k, x] of Object.entries(d)) {
        if (['_id', '__v', 'regNo', 'createdAt', 'updatedAt', 'reminderState', 'services'].includes(k) || x === '' || x === null || x === undefined) continue;
        if (['pendingAmount', 'paymentDueDate', 'paymentReceivedDate'].includes(k) && d !== pay) continue; if (r[k] === undefined) r[k] = x;
      }
      if (d.services?.length) r.services = [...(r.services || []), ...d.services];
      // गाड़ी नंबर आते ही चाबी बदलती है — पुरानी चाबी पर "पूरा हुआ" किया हुआ भी याद रहे
      for (const [rid, s] of Object.entries(d.reminderState || {})) { const i = up(rid).lastIndexOf(d.regNo), id = i > 0 ? rid.slice(0, i) + v.key : rid; if (!state[id] || String(s?.updatedAt || '') > String(state[id]?.updatedAt || '')) state[id] = s; }
    }
    const set = (k, x) => { if (x && !r[k]) r[k] = x; };
    r.regNo = v.key; r.reminderState = state; set('customerName', v.name); set('phone', v.ph[0]); set('vehicle', v.model); set('customerId', v.cust); set('purchaseDate', v.sale); if (v.ins && !r.insuranceStartDate) r.insuranceStartDate = v.ins;
    for (const x of v.visits) { const w = NTH[x.n - 1]; if (!w) continue; set(`${w}ServiceDate`, x.date); if (x.km && r[`${w}ServiceDate`] === x.date) set(`${w}ServiceKm`, String(x.km)); }
    r.ours = !!v.ours; r.next = v.next; r.lastVisit = v.next?.last || null; r.reg = v.reg; r.chassis = v.ch; r.visitCount = v.visits.length; r.vd = v.visits.map(x => [x.date, x.n || 0, x.type || '']);      // vd = हर बार की असली तारीख़ (Dashboard)
    r.olds = v.olds; if (v.rto) r.rto = v.rto;
    map[v.key] = r;
  }
  return map;
}

/** 🔩 अगले `days` दिन में (और हाल की छूटी हुई) जितनी सर्विस आनी हैं, उनमें कौन-सा part कितना लगेगा और stock में कितना है */
export function partsNeed(list, days = 15, past = 15) {
  const need = new Map(); let cars = 0;
  for (const r of list) {
    if (r.type !== 'service' || r.closed || !r.kit?.length || r.daysRemaining === null || r.daysRemaining > days || r.daysRemaining < -past) continue; cars++;
    for (const p of r.kit) { const e = need.get(p.code) || { code: p.code, name: p.name, need: 0, stock: p.stock, cars: 0 }; e.need += p.qty; e.cars++; need.set(p.code, e); }
  }
  const l = [...need.values()].map(e => ({ ...e, short: e.stock === null ? 0 : Math.max(0, e.need - Math.max(0, e.stock)) })).sort((a, b) => b.short - a.short || b.need - a.need);
  return { days, cars, parts: l, short: l.filter(e => e.short > 0).length };
}
