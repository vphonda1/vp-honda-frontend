// ════════════════════════════════════════════════════════════════════════════
// utils/gstReport.js — 🧾 CA को तिमाही की GST रिपोर्ट: सिर्फ़ parts / accessories / सर्विस के Tax Invoice 🆕
// ════════════════════════════════════════════════════════════════════════════
// गाड़ी के Tax Invoice इसमें कभी नहीं (server भेजता ही नहीं: routes/caReport.js).
//   build(d, q)          सारे जोड़ और "देख लें" की सूची. रक़म वही जो छपे Tax Invoice में है (utils/taxInvoice.js billRows / billSums)
//   reportPdf / hisaabXlsx / invoicesPdf   तीन file, नाम में तिमाही
// CA के काग़ज़ के heading अंग्रेज़ी में (GST portal वाले शब्द), समझाने वाली बात हिंदी में.
// ════════════════════════════════════════════════════════════════════════════
import { billRows, billSums, taxInvoicesPdf } from './taxInvoice';
import { htmlToPdf } from './domPdf';
import { makeXlsx, xlDate, colName } from './xlsxMake';
import { html as form3b, sheet as sheet3b, split, whyNot } from './gst3b';
import { SHOP, before, dmy, firstKey, flatNo, goodHsn, gstinOk, keyOf, quarterOf, ranges, serial, todayIst } from './gstBase';
export { SHOP, before, dmy, firstKey, flatNo, goodHsn, gstinOk, keyOf, quarterOf, ranges, serial, todayIst };

const r2 = n => Math.round((Number(n) || 0) * 100) / 100, ME = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fyOf = d => (+d.slice(5, 7) >= 4 ? +d.slice(0, 4) : +d.slice(0, 4) - 1), mon = k => `${ME[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}`;

// ── bill नंबर ─────────────────────────────────────────────────────────────────
const gstOf = b => String(b.customerGSTIN || b.customerGstin || b.gstin || b.party?.gstin || b.party?.gstNo || '').toUpperCase().replace(/\s/g, '');

// ── HSN ─────────────────────────────────────────────────────────────────────
const good = goodHsn;
/** Excel की Job_card में "14" की जगह "9" हो गया है (87141090 → 8791090). stock की सूची से, नहीं तो इसी नियम से सही */
const fixHsn = (h, code, book) => { if (!/^\d+$/.test(h) || good(h)) return h; const b = book?.[String(code).trim().toUpperCase()], g = (b && good(b) ? b : h.replace(/^879/, '8714').replace(/^479/, '4714')).replace(/^4714(?=\d{4}$)/, '8714'); return good(g) ? g : h; };      // 4714 कोई HSN नहीं: दो-पहिया parts 8714 हैं
const WORK = /^(CON?SU|COSU|SERVICE|LABOU?R|WS ?\(|CHN$)/i;
const isSvc = r => WORK.test(r.code) || /^99/.test(r.hsn);

/** d = GET /api/ca-report/bills का जवाब */
export function build(d, q, today = todayIst()) {
  const bills = d.bills.filter(b => !b.junk).map(b => {
    const rows = billRows(b).map(r => ({ ...r, hs: /^\d+$/.test(r.hsn) ? fixHsn(r.hsn, r.code, d.hsn) : '' })), T = billSums(b, rows), lab = r2(T.labour), saved = Number(b.totals?.totalAmount) || 0;
    if (lab) rows.push({ n: rows.length + 1, code: 'LABOUR', name: 'LABOUR CHARGE', hsn: '', hs: '', qty: 1, uom: 'Nos', unit: lab, disc: 0, taxable: lab, pct: 0, rate: 0, half: 0, total: lab });
    const taxable = r2(rows.reduce((s, r) => s + r.taxable, 0)), half = r2(rows.reduce((s, r) => s + r.half, 0)), zero = r2(rows.filter(r => !r.pct).reduce((s, r) => s + r.taxable, 0));
    const gst = gstOf(b); return { gst, b2b: gst !== SHOP.gstin && gstinOk(gst), no: String(b.invoiceNumber).trim(), day: b.day, svc: b.svcDate || '', name: b.customerName || b.party?.customerName || '', reg: b.regNo || b.vehicleDetails?.regNo || b.party?.registrationNo || '', model: b.vehicle || b.vehicleDetails?.name || '', mode: String(b.serviceDetails?.paymentMode || b.paymentMode || 'CASH').toUpperCase(),
      rows, taxable, cgst: half, sgst: half, zero, total: T.total, round: r2(T.total - taxable - 2 * half), saved, raw: b };
  }).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.no.localeCompare(b.no, 'en', { numeric: true })));
  const add = (l, f) => r2(l.reduce((s, x) => s + f(x), 0)), all = bills.flatMap(b => b.rows.map(r => ({ ...r, b })));
  const sum = l => ({ n: l.length, taxable: add(l, b => b.taxable), cgst: add(l, b => b.cgst), sgst: add(l, b => b.sgst), total: add(l, b => b.total), round: add(l, b => b.round) }), T = sum(bills);
  const group = (l, key) => { const m = new Map(); for (const r of l) { const k = key(r); (m.get(k) || m.set(k, []).get(k)).push(r); } return m; };
  const line = l => ({ taxable: add(l, r => r.taxable), cgst: add(l, r => r.half), sgst: add(l, r => r.half) });
  const rates = [...group(all.filter(r => r.taxable), r => r.pct)].sort((a, b) => b[0] - a[0]).map(([pct, l]) => ({ pct, bills: new Set(l.map(r => r.b)).size, ...line(l) }));
  const months = q.months.map(m => ({ m, ...sum(bills.filter(b => b.day.startsWith(m))) }));
  const hsn = [...group(all.filter(r => r.taxable), r => `${r.hs || (isSvc(r) ? 'svc' : 'none')}|${r.pct}|${r.b.b2b ? 'B2B' : 'B2C'}`)].map(([k, l]) => { const [h, pct, to] = k.split('|'), names = [...group(l, r => r.name)].sort((a, b) => add(b[1], r => r.taxable) - add(a[1], r => r.taxable)).map(x => x[0]); return { to, hsn: /^\d/.test(h) ? h : '', svc: h === 'svc', pct: +pct, name: names.slice(0, 2).join(', ') + (names.length > 2 ? ' …' : ''), qty: add(l, r => r.qty), ...line(l) }; }).sort((a, b) => (!a.hsn - !b.hsn) || b.taxable - a.taxable);
  const kinds = [['Parts & Accessories', r => !isSvc(r) && !/^2710|^3403/.test(r.hs)], ['Engine Oil / Lubricants', r => !isSvc(r) && /^2710|^3403/.test(r.hs)], ['Service, Labour, Washing, Consumables', isSvc]].map(([n, f]) => { const l = all.filter(r => r.taxable && f(r)); return { n, qty: add(l, r => r.qty), ...line(l) }; }).filter(k => k.taxable);
  // bill नंबर की कतार
  const nums = bills.map(b => b.no).filter(n => /^\d+$/.test(n)).map(Number).sort((a, b) => a - b), have = new Set(nums), lo = nums[0], hi = nums.at(-1), gap = [], dup = [...group(bills, b => b.no)].filter(([, l]) => l.length > 1).map(([n]) => n);
  const voids = d.voids || [], vk = new Map(voids.map(v => [flatNo(v.no), v])), cut = [];      // रद्द लिखे नंबर: Table 13 में "cancelled"
  if (nums.length) for (let n = d.lastNo && lo > d.lastNo && lo - d.lastNo < 40 ? d.lastNo + 1 : lo; n < hi && gap.length < 200; n++) if (!have.has(n)) { const v = vk.get(String(n)); if (v) cut.push(v); else gap.push(n); }
  // एक वित्तीय साल में एक नंबर दो bill पर (सिर्फ़ इसी तिमाही में नहीं)
  const fy = fyOf(q.from), year = (d.nums || []).filter(x => x.d && fyOf(x.d) === fy), twice = [...group(year, x => flatNo(x.no)).values()].filter(l => l.length > 1 && l.some(x => x.d >= q.from && x.d <= q.to)).map(l => ({ no: l[0].no, l }));
  // 📥 ख़रीद और 🧾 ख़र्च
  const buys = d.buys || [], sup = [...group(buys, b => `${String(b.sup || 'नाम नहीं').toUpperCase()}|${b.kind}`)].map(([k, l]) => ({ sup: k.split('|')[0], kind: k.split('|')[1], n: l.length, taxable: add(l, b => b.taxable), gst: add(l, b => b.gst), total: add(l, b => b.total) })).sort((a, b) => b.gst - a.gst || b.total - a.total);
  const B = { list: buys, sup, taxable: add(buys, b => b.taxable), gst: add(buys, b => b.gst), total: add(buys, b => b.total), noGst: add(buys.filter(b => !b.gst), b => b.total) };
  // 🆕 CA की file में सिर्फ़ वही ख़रीद और ख़र्च जिसका पक्का बिल "📸 पक्के बिल" में डाला है
  const pb = d.pb || [], P = { list: pb, taxable: add(pb, b => b.t), gst: add(pb, b => b.g), total: add(pb, b => b.v), itc: add(pb.filter(b => !whyNot(b)), b => b.g), left: Math.max(0, r2(B.total - add(pb.filter(b => !['cost', 'asset'].includes(b.kind)), b => b.v))) };
  const X = { P, nums: d.nums || [], voids, cut, twice, undated: d.undated || [], veh: d.veh || null, b2b: bills.filter(b => b.b2b), B, costs: (d.costs || []).map(c => ({ ...c, ...costKind(c) })), q, T, bills, all, rates, months, hsn, kinds, lo, hi, gap, dup, parties: new Set(bills.map(b => b.name.toUpperCase() + b.reg)).size, last: bills.at(-1)?.day || '', today };
  X.notes = checks(X, d); return X;
}

/** 🧾 किस ख़र्च का GST में क्या होता है. पक्का फ़ैसला CA का: यहाँ सिर्फ़ छाँटकर दिखाते हैं */
const COSTS = [[/किराय|\brent\b|भाड़ा/i, 'rent', '⚠️', 'मकान मालिक का GST है तो उसके bill से छूट मिलती है। नहीं है तो दुकान के किराये पर GST आपको भरना पड़ सकता है (RCM)।'], [/bijli|electric(ity)?\s*(bill)?$|light\s*bill|बिजली/i, 'electricity', '❌', 'बिजली के bill पर GST नहीं होता।'], [/petrol|diesel|पेट्रोल|डीज़ल/i, 'fuel', '❌', 'Petrol, diesel GST में नहीं आते।'], [/gift|गिफ्ट|उपहार/i, 'gift', '❌', 'मुफ़्त दिए gift पर GST की छूट नहीं मिलती।'], [/\b(tea|chai|food|khana|nashta|water)\b|चाय|नाश्ता|खाना|पानी/i, 'tea', '❌', 'खाने-पीने पर छूट नहीं मिलती।'], [/salary|वेतन|\blabou?r\b|मज़दूर/i, 'pay', '❌', 'वेतन पर GST नहीं होता।'], [/\b(tax|fine|challan)\b|टैक्स|चालान/i, 'tax', '❌', 'सरकारी टैक्स या जुर्माने पर छूट नहीं।']];
export function costKind(c) { const hit = COSTS.find(([, k]) => k === c.k) || COSTS.find(([re]) => re.test(c.n || '')); return hit ? { mark: hit[2], why: hit[3] } : { mark: '✅', why: 'GST वाला पक्का bill V P HONDA के GSTIN पर हो तो छूट मिल सकती है।' }; }
/** CA को भेजे bill नंबर: बाद में पता चले कि कौन सा रिपोर्ट में था */
export const nosText = X => { const n = X.bills.map(b => b.no), num = [...new Set(n.filter(x => /^\d+$/.test(x)).map(Number))].sort((a, b) => a - b), out = []; for (const v of num) { const l = out.at(-1); if (l && l[1] === v - 1) l[1] = v; else out.push([v, v]); } return [...out.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)), ...n.filter(x => !/^\d+$/.test(x))].join(', '); };

/** देख लेने वाली बातें. ca = CA की file में भी जाए; own = सिर्फ़ मालिक के पन्ने पर */
/** ca: true = CA की file में भी यही · 'लिखा हुआ' = CA के लिए अलग शब्द (मालिक वाली बात वहाँ न जाए) · false = सिर्फ़ मालिक के लिए */
export const caText = n => (typeof n.ca === 'string' ? n.ca : n.x);
function checks(X, d) {
  const N = [], put = (lv, t, x, ca = true, act = '') => N.push({ lv, t, x, ca, act }), rs = n => `₹${r2(n).toLocaleString('en-IN')}`, some = (l, n = 8) => l.slice(0, n).join(', ') + (l.length > n ? ` और ${l.length - n}` : '');
  const open = X.today <= X.q.to, idle = X.last ? Math.round((Date.parse(open ? X.today : X.q.to) - Date.parse(X.last)) / 864e5) : 0;
  if (open) put('red', 'तिमाही अभी पूरी नहीं हुई', `${dmy(X.q.to)} तक के bill आने बाक़ी हैं। CA को आख़िरी रिपोर्ट उसके बाद भेजें।`, false);
  if (idle >= 8) put('red', `आख़िरी bill ${dmy(X.last)} का है`, `उसके बाद के ${idle} दिन का कोई bill ऐप में नहीं। नई Veh_Details Excel इंपोर्ट केंद्र में डालें, फिर रिपोर्ट बनाएँ।`, false);
  if (d.bills.some(b => b.junk)) put('red', `${d.bills.filter(b => b.junk).length} bill का असली नंबर नहीं है, रिपोर्ट में नहीं गए`, '"सारे bill" में उनका नंबर ठीक करें।', false);
  if (X.undated.length) put('red', `${X.undated.length} bill पर तारीख़ नहीं है, किसी तिमाही में नहीं गिने`, `${some(X.undated.map(b => `${b.no || 'बिना नंबर'}${b.n ? ` (${b.n})` : ''}`), 6)}। "सारे bill" में तारीख़ भरें, तभी सही तिमाही में आएँगे।`, false);
  const two = X.twice.length ? X.twice : X.dup.map(no => ({ no, l: [] })); if (two.length) put('red', `एक ही नंबर दो bill पर: ${some(two.map(x => x.no))}`, `${two.slice(0, 4).filter(x => x.l.length).map(x => x.l.map(y => `${y.n || 'नाम नहीं'} (${dmy(y.d)})`).join(' और ')).join('; ')}${two.some(x => x.l.length) ? '। ' : ''}एक GST नंबर पर एक साल में हर bill का नंबर अलग होना चाहिए। इन्हें मिलाकर देखें।`);
  const badG = X.bills.filter(b => b.gst && !b.b2b); if (badG.length) put('red', `${badG.length} bill पर ग्राहक का GSTIN ग़लत लगता है`, `${some(badG.map(b => `${b.no}: ${b.gst}${b.gst === SHOP.gstin ? ' (यह आपका अपना है)' : ''}`), 5)}। portal इसे नहीं लेगा। अभी B2C में गिने हैं।`);
  const odd = X.all.filter(r => r.taxable > 0 && r.pct && r.pct !== 18 && !(r.pct === 28 && r.b.day < '2025-09-22')); if (odd.length) put('red', `${new Set(odd.map(r => r.b)).size} bill पर GST की दर अलग है`, `${some(odd.map(r => `${r.b.no}: ${r.name || r.code} ${r.pct}%`), 5)}। दोपहिया के parts, oil और सर्विस पर 22 सितंबर 2025 से 18% लगता है।`);
  const off = X.bills.filter(b => b.saved && Math.abs(b.saved - b.total) > 1);
  if (off.length) put('red', `${off.length} bill में parts का जोड़ bill के कुल से नहीं मिलता`, `Bill ${some(off.map(b => `${b.no} (लिखा ${rs(b.saved)}, जोड़ ${rs(b.total)})`), 5)}। रिपोर्ट में parts का जोड़ लिया है।`);
  const less = X.all.filter(r => r.taxable < 0); if (less.length) put('amber', `${new Set(less.map(r => r.b)).size} bill में कोई रक़म minus में है`, `${some(less.map(r => `Bill ${r.b.no}: ${r.name || r.code} ${rs(r.taxable)}`), 5)}। छूट देनी हो तो parts के दाम में दें; minus वाली पंक्ति 0% में घटी है।`);
  if (X.gap.length) put('amber', `${X.gap.length} bill नंबर नहीं मिले: ${some(X.gap, 12)}`, 'रद्द हुए हों तो नीचे "रद्द था" दबाएँ, CA की file में cancelled लिखा जाएगा। बने हों तो ऐप में लाएँ।', true, 'gap');
  const free = X.all.filter(r => !r.pct && r.taxable > 0); if (free.length) put('amber', `${rs(free.reduce((s, r) => s + r.taxable, 0))} पर GST नहीं लगा (0%)`, `${some([...new Set(free.map(r => r.name || r.code))], 6)}। इन पर HSN/SAC और GST लगना चाहिए या नहीं, CA तय करें।`);
  const bad = new Map(); for (const r of X.all) if (/^\d+$/.test(r.hsn) && !good(r.hsn)) bad.set(r.hsn, r.hs !== r.hsn ? r.hs : '');
  if (bad.size) { const l = `${[...bad].map(([a, b]) => (b ? `${a} की जगह ${b}` : `${a} का सही HSN पता नहीं`)).join(' · ')}। HSN Summary में सही वाला लिखा है।`; put('amber', `${bad.size} HSN bill पर ग़लत छपे हैं`, `${l} आगे के लिए Excel की Job_card sheet में भी सुधारें।`, l); }
  const cross = X.bills.filter(b => b.svc && keyOf(b.svc) !== X.q.k); if (cross.length) put('amber', `${cross.length} bill की सर्विस दूसरी तिमाही में हुई, पर bill इस तिमाही में बना`, `Bill ${some(cross.map(b => b.no), 10)}। GST bill की तारीख़ से गिना जाता है, इसलिए इसी तिमाही में हैं। CA को यह बात बता दें।`, false);
  const far = X.b2b.filter(b => b.gst.slice(0, 2) !== '23'); if (far.length) put('amber', 'दूसरे राज्य का GSTIN', `Bill ${some(far.map(b => b.no), 6)}। यहाँ CGST + SGST में गिना है। IGST लगेगा या नहीं, CA तय करें।`);
  put('info', X.b2b.length ? `${X.b2b.length} bill B2B, बाक़ी B2C` : 'सब bill B2C हैं', X.b2b.length ? 'जिनका GSTIN सही है वे B2B में अलग हैं (GSTR-1 की Table 4)।' : 'किसी ग्राहक का GSTIN दर्ज नहीं है। सारी बिक्री मध्य प्रदेश की (CGST + SGST), IGST नहीं।');
  put('info', 'MD Automobile के bill इसमें नहीं हैं', 'गाड़ी, parts और सर्विस के MD Automobile वाले bill की रिपोर्ट अलग से जाती है। GST नंबर एक है, इसलिए GSTR-1 और GSTR-3B में दोनों रिपोर्ट जोड़कर भरें।');
  // मालिक के पन्ने पर ही: इन bill पर अपना GSTIN और GST छपा है, इसलिए CA से पक्का करना ज़रूरी है
  if (X.veh?.n) put('red', `${X.veh.n} गाड़ी के Tax Invoice भी आपके GSTIN से कटे हैं`, `कुल ${rs(X.veh.total)}। इन पर ${SHOP.gstin} और GST छपा है, पर ये इस रिपोर्ट में नहीं हैं (आपके कहने पर)। जिस bill पर अपने GSTIN से GST लिखा हो, वह आम तौर पर GSTR-1 में दिखाना पड़ता है। CA से एक बार पक्का पूछ लें कि गाड़ी का GST कौन भर रहा है, आप या सुराना।`, false);
  // 🆕 ख़रीद: CA को सिर्फ़ बिल वाली
  const P = X.P, bare = P.list.filter(b => b.g > 0 && b.own === 0); if (bare.length) put('amber', `${bare.length} ख़रीद के बिल पर V P HONDA का GSTIN नहीं छपा`, `${some(bare.map(b => `${b.sup} ${b.no}`), 5)}। ऐसे बिल पर GST की छूट नहीं मिलती। सप्लायर से GSTIN लिखवाकर नया बिल लें।`);
  if (P.left > 100) put('amber', `${rs(Math.round(P.left))} की ख़रीद का पक्का बिल नहीं डाला`, `Excel में ${rs(Math.round(X.B.total))} की ख़रीद है, बिल ${rs(Math.round(P.total))} के डाले हैं। CA की file में सिर्फ़ बिल वाली ख़रीद जाती है। बाक़ी बिलों की फ़ोटो "📸 पक्के बिल" में डालें।`, false, 'bills');
  put('info', 'गाड़ी के Tax Invoice इसमें नहीं हैं', 'यह सिर्फ़ parts, accessories और सर्विस के bill की रिपोर्ट है।');
  const rank = { red: 0, amber: 1, info: 2 }; return N.map((x, i) => [x, i]).sort((a, b) => rank[a[0].lv] - rank[b[0].lv] || a[1] - b[1]).map(x => x[0]);
}

// ── 📄 रिपोर्ट की PDF ──────────────────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), n2 = v => r2(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const PDF_CSS = 'body{margin:0;background:#fff;color:#111;font:11.5px/1.4 Arial,"Noto Sans Devanagari",sans-serif}.pg{width:734px;margin:0 auto;padding:24px 0}h1{font-size:19px;margin:0;color:#9f1239}h2{font-size:13px;margin:12px 0 4px;color:#1e3a5f}.sub{font-size:11.5px;color:#475569;margin:2px 0}table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 8px}td,th{border:1px solid #cbd5e1;padding:3.5px 6px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#1e3a5f;color:#fff}.r{text-align:right}.c{text-align:center}.tot td{background:#fde9d0;font-weight:700}.big td{font-size:13px;padding:6px 8px}.big b{font-size:16px}.bad{color:#b91c1c;font-weight:700}.nt td{border:0;padding:3px 0}@media print{tr{break-inside:avoid}}';
const add2 = l => l.reduce((s, b) => r2(s + b.g), 0), KP = { parts: 'Parts', acc: 'Accessories', cost: 'Shop expense', asset: 'Machine, tools' }, tot = (l, f) => l.reduce((s, b) => r2(s + f(b)), 0), cols = l => `<colgroup>${l.map(w => `<col style="width:${w}%">`).join('')}</colgroup>`;
/** ख़रीद के बिल: Parts अलग, Accessories अलग, बाक़ी (मशीन, ख़र्च) अलग */
const byKind = l => [['Parts', b => b.kind === 'parts'], ['Accessories', b => b.kind === 'acc'], ['Other', b => !['parts', 'acc'].includes(b.kind)]].map(([n, f]) => [n, l.filter(f)]).filter(x => x[1].length);
/** Round Off: बिल पर छपी कुल रक़म − (बिना GST + GST). इससे हर पंक्ति का जोड़ पैसे-पैसे बैठता है */
const rnd = b => r2(b.v - b.t - b.g);
export const pdfTable = (w, head, rows, tot) => `<table>${cols(w)}<tr class="rep nb">${head.map(([h, c]) => `<th class="${c || ''}">${h}</th>`).join('')}</tr>${rows.map((r, i) => `<tr${i ? '' : ' class="nb"'}>${r.map((v, k) => `<td class="${head[k][1] || ''}">${v}</td>`).join('')}</tr>`).join('')}${tot ? `<tr class="tot nb">${tot.map((v, k) => `<td class="${head[k][1] || ''}">${v}</td>`).join('')}</tr>` : ''}</table>`;
export function reportHtml(X) {
  const tbl = pdfTable, { q, T } = X, money = (t, c, s, g) => [n2(t), n2(c), n2(s), ...(g === undefined ? [] : [n2(g)])], open = X.today <= q.to;
  return `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name(X, 'Report')}</title><style>${PDF_CSS}</style></head><body><div class="pg">
<h1>${SHOP.name}</h1><div class="sub">${SHOP.addr} &nbsp;|&nbsp; GSTIN: <b>${SHOP.gstin}</b></div>
<h2 style="font-size:15px;margin-top:10px">GST Report: Parts, Accessories &amp; Service Tax Invoices</h2><div class="sub">Period: <b>${q.en}</b> (${q.fq}) &nbsp;|&nbsp; ${dmy(q.from)} to ${dmy(open ? X.today : q.to)}${open ? ' &nbsp;|&nbsp; <b style="color:#b91c1c">PROVISIONAL (quarter not closed)</b>' : ''} &nbsp;|&nbsp; Vehicle invoices not included</div>
<table class="big" style="margin-top:8px"><tr><td>Tax Invoices<br><b>${T.n}</b></td><td>Taxable Value<br><b>Rs ${n2(T.taxable)}</b></td><td>CGST + SGST<br><b>Rs ${n2(T.cgst + T.sgst)}</b></td><td>Invoice Value<br><b>Rs ${n2(T.total)}</b></td></tr></table>
<div class="sub">MD Automobile invoices are in a separate report. Same GSTIN, so please file both reports together.</div>
${form3b(X, tbl, SHOP)}
<h2 class="cut">1. Rate-wise Outward Supplies (GSTR-1 Table 7 and 4, Madhya Pradesh 23)</h2>${tbl([16, 14, 18, 17, 17, 18], [['GST Rate', 'c'], ['Invoices', 'c'], ['Taxable Value', 'r'], ['CGST', 'r'], ['SGST', 'r'], ['Total GST', 'r']], X.rates.map(r => [r.pct ? `${r.pct}%` : '0% (GST not charged)', r.bills, ...money(r.taxable, r.cgst, r.sgst, r.cgst + r.sgst)]), ['Total', T.n, ...money(T.taxable, T.cgst, T.sgst, T.cgst + T.sgst)])}
<h2 class="cut">2. Month-wise</h2>${tbl([16, 12, 18, 14, 14, 10, 16], [['Month'], ['Invoices', 'c'], ['Taxable Value', 'r'], ['CGST', 'r'], ['SGST', 'r'], ['Round Off', 'r'], ['Invoice Value', 'r']], X.months.map(m => [mon(m.m), m.n, ...money(m.taxable, m.cgst, m.sgst), n2(m.round), n2(m.total)]), ['Total', T.n, ...money(T.taxable, T.cgst, T.sgst), n2(T.round), n2(T.total)])}
<h2 class="cut">3. What was sold</h2>${tbl([40, 12, 18, 15, 15], [['Category'], ['Qty', 'c'], ['Taxable Value', 'r'], ['CGST', 'r'], ['SGST', 'r']], X.kinds.map(k => [k.n.replace('&', '&amp;'), k.qty, ...money(k.taxable, k.cgst, k.sgst)]))}
<h2 class="cut">4. Documents Issued (GSTR-1 Table 13)</h2>${tbl([28, 11, 11, 11, 11, 28], [['Document'], ['From', 'c'], ['To', 'c'], ['Net Issued', 'c'], ['Cancelled', 'c'], ['Numbers not found', 'c']], [['Invoices for outward supply', X.lo ?? '—', X.hi ?? '—', T.n, X.cut.length ? esc(`${X.cut.length} (${X.cut.map(v => v.no).join(', ')})`) : 0, X.gap.length ? esc(X.gap.slice(0, 12).join(', ')) + (X.gap.length > 12 ? ` +${X.gap.length - 12}` : '') : 'None']])}
<h2 class="cut">5. HSN / SAC Summary (GSTR-1 Table 12)</h2>${tbl([8, 12, 28, 7, 7, 14, 12, 12], [['Type', 'c'], ['HSN/SAC'], ['Description'], ['Rate', 'c'], ['Qty', 'c'], ['Taxable Value', 'r'], ['CGST', 'r'], ['SGST', 'r']], X.hsn.map(h => [h.to, h.hsn || (h.svc ? 'Service' : 'Not given'), esc(h.name), `${h.pct}%`, h.qty, ...money(h.taxable, h.cgst, h.sgst)]), ['Total', '', '', '', '', ...money(T.taxable, T.cgst, T.sgst)])}
${X.b2b.length ? `<h2>B2B Invoices (customer with GSTIN, GSTR-1 Table 4)</h2>${tbl([22, 12, 13, 23, 10, 10, 10], [['GSTIN'], ['Invoice No', 'c'], ['Date', 'c'], ['Customer'], ['Taxable', 'r'], ['GST', 'r'], ['Total', 'r']], X.b2b.map(b => [b.gst, esc(b.no), dmy(b.day), esc(b.name), n2(b.taxable), n2(b.cgst + b.sgst), n2(b.total)]))}` : ''}
<h2>6. CA साहब कृपया देख लें</h2><table class="nt">${cols([4, 96])}${X.notes.filter(n => n.ca).map((n, i) => `<tr><td>${i + 1}.</td><td><b>${esc(n.t)}</b><br>${esc(caText(n))}</td></tr>`).join('')}</table>
${X.P.list.length ? `<h2>7. Purchase Bills (copies attached, please match with GSTR-2B for ITC)</h2>${byKind(X.P.list).map(([n, l], k) => `<div class="sub nb"><b>7${'ABC'[k]}. ${n}</b> (${l.length} ${l.length === 1 ? 'bill' : 'bills'})</div>${tbl([22, 17, 12, 11, 9, 10, 8, 11], [['Supplier'], ['Supplier GSTIN'], ['Bill No, Date'], ['Taxable', 'r'], ['IGST', 'r'], ['CGST + SGST', 'r'], ['Round Off', 'r'], ['Total', 'r']], l.map(p => [`${esc(p.sup)}${KP[p.kind] !== n || (p.g > 0 && whyNot(p)) ? `<br><span style="color:#64748b">${[KP[p.kind] !== n && KP[p.kind], p.g > 0 && whyNot(p) && 'ITC not taken'].filter(Boolean).join(', ')}</span>` : ''}`, esc(p.gstin || (p.g ? 'not read' : 'no GST')), `${esc(p.no || '-')}<br>${dmy(p.d)}`, n2(p.t), n2(p.igst ? p.g : 0), n2(p.igst ? 0 : p.g), n2(rnd(p)), n2(p.v)]), ['Total', '', `${l.length} bills`, n2(tot(l, b => b.t)), n2(add2(l.filter(b => b.igst))), n2(add2(l.filter(b => !b.igst))), n2(tot(l, rnd)), n2(tot(l, b => b.v))])}`).join('')}${byKind(X.P.list).length > 1 ? tbl([51, 11, 9, 10, 8, 11], [['All Purchase Bills'], ['Taxable', 'r'], ['IGST', 'r'], ['CGST + SGST', 'r'], ['Round Off', 'r'], ['Total', 'r']], [], [`${X.P.list.length} bills`, n2(X.P.taxable), n2(add2(X.P.list.filter(b => b.igst))), n2(add2(X.P.list.filter(b => !b.igst))), n2(tot(X.P.list, rnd)), n2(X.P.total)]) : ''}` : ''}
<h2>${X.P.list.length ? 8 : 7}. Invoice Register</h2>${tbl([9, 11, 23, 14, 13, 10, 10, 10], [['Inv No', 'c'], ['Date', 'c'], ['Customer'], ['Vehicle No'], ['Taxable', 'r'], ['CGST', 'r'], ['SGST', 'r'], ['Total', 'r']], X.bills.map(b => [esc(b.no), dmy(b.day), esc(b.name), esc(b.reg), n2(b.taxable), n2(b.cgst), n2(b.sgst), n2(b.total)]), ['Total', '', `${T.n} invoices`, '', n2(T.taxable), n2(T.cgst), n2(T.sgst), n2(T.total)])}
</div></body></html>`;
}

const name = (X, what) => `VP_Honda_Parts_GST_${what}_${X.q.file}${X.today <= X.q.to ? `_${dmy(X.today)}_tak` : ''}`;
export async function reportPdf(X) { const n = name(X, 'Report'); return new File([await htmlToPdf(reportHtml(X), n, { foot: `V P HONDA   |   GSTIN ${SHOP.gstin}   |   Parts & Service GST Report ${X.q.en}` })], `${n}.pdf`, { type: 'application/pdf' }); }
export const invoicesPdf = (X, onStep) => taxInvoicesPdf(X.bills.map(b => b.raw), name(X, 'Tax_Invoices'), onStep);

// ── 📗 Excel ─────────────────────────────────────────────────────────────────
export async function hisaabXlsx(X) {
  const { q, T, bills } = X, h = l => Object.assign(l.map(v => ({ v, s: 'head' })), { h: 30 }), c = v => ({ v, s: 'center' }), i = v => ({ v, s: 'int' }), b = v => ({ v, s: 'bold' }), t = v => ({ v, s: 'total' }), top = (x, n) => [[{ v: `${SHOP.name}  (GSTIN ${SHOP.gstin})`, s: 'title' }], [{ v: `${x}  |  ${q.en} (${q.fq})${X.today <= q.to ? `  |  PROVISIONAL, up to ${dmy(X.today)}` : ''}`, s: 'sub' }], ...(n ? [[]] : [])];
  const R = 4, z = R + bills.length, col = (k, f, v, s = 'total') => ({ f: `${f}(${colName(k)}${R + 1}:${colName(k)}${z})`, v, s });      // Invoices sheet: heading 4वीं पंक्ति, bill 5वीं से
  const inv = { name: 'Invoices', wide: true, freeze: R, filter: `A${R}:L${Math.max(R, z)}`, cols: [10, 12, 26, 15, 22, 13, 13, 11, 11, 11, 10, 13], rows: [...top('Invoice Register: Parts & Service', 1), h(['Invoice No', 'Invoice Date', 'Customer', 'Vehicle No', 'Model', 'Taxable Value (GST charged)', 'Value with 0% GST', 'CGST', 'SGST', 'Total GST', 'Round Off', 'Invoice Value']),
    ...bills.map((x, k) => { const n = R + 1 + k; return [/^\d+$/.test(x.no) ? i(+x.no) : c(x.no), { v: xlDate(x.day), s: 'date' }, x.name, x.reg, x.model, r2(x.taxable - x.zero), x.zero, x.cgst, x.sgst, { f: `H${n}+I${n}`, v: r2(x.cgst + x.sgst), s: 'money' }, { f: `L${n}-F${n}-G${n}-J${n}`, v: x.round, s: 'money' }, x.total]; }),
    [t('Total'), t(''), t(`${T.n} invoices`), t(''), t(''), col(5, 'SUM', r2(T.taxable - bills.reduce((s, x) => s + x.zero, 0))), col(6, 'SUM', r2(bills.reduce((s, x) => s + x.zero, 0))), col(7, 'SUM', T.cgst), col(8, 'SUM', T.sgst), col(9, 'SUM', r2(T.cgst + T.sgst)), col(10, 'SUM', T.round), col(11, 'SUM', T.total)]] };
  const I = k => `Invoices!${colName(k)}${z + 1}`, rr = X.rates, ms = X.months;
  const S = [...top('GST Summary: Parts, Accessories & Service Tax Invoices', 1), h(['Particulars', 'Invoices', 'Taxable Value', 'CGST', 'SGST', 'Total GST', 'Invoice Value'])];
  S.push([b('Total for the quarter'), i(T.n), { f: `${I(5)}+${I(6)}`, v: T.taxable, s: 'money' }, { f: I(7), v: T.cgst, s: 'money' }, { f: I(8), v: T.sgst, s: 'money' }, { f: I(9), v: r2(T.cgst + T.sgst), s: 'money' }, { f: I(11), v: T.total, s: 'money' }], []);
  S.push(h(['GST rate (Madhya Pradesh)', 'Invoices', 'Taxable Value', 'CGST', 'SGST', 'Total GST', ''])); const a = S.length + 1; for (const r of rr) S.push([r.pct ? `${r.pct}%` : '0% (GST not charged)', i(r.bills), r.taxable, r.cgst, r.sgst, { f: `D${S.length + 1}+E${S.length + 1}`, v: r2(r.cgst + r.sgst), s: 'money' }]);
  S.push([t('Total'), t(''), ...['C', 'D', 'E', 'F'].map((k, n) => ({ f: `SUM(${k}${a}:${k}${S.length})`, v: [T.taxable, T.cgst, T.sgst, r2(T.cgst + T.sgst)][n], s: 'total' }))], []);
  S.push(h(['Month', 'Invoices', 'Taxable Value', 'CGST', 'SGST', 'Total GST', 'Invoice Value'])); for (const m of ms) S.push([mon(m.m), i(m.n), m.taxable, m.cgst, m.sgst, { f: `D${S.length + 1}+E${S.length + 1}`, v: r2(m.cgst + m.sgst), s: 'money' }, m.total]); S.push([]);
  S.push(h(['What was sold', 'Qty', 'Taxable Value', 'CGST', 'SGST', 'Total GST', ''])); for (const k of X.kinds) S.push([k.n, i(k.qty), k.taxable, k.cgst, k.sgst, { f: `D${S.length + 1}+E${S.length + 1}`, v: r2(k.cgst + k.sgst), s: 'money' }]); S.push([]);
  S.push(h(['Documents issued', 'From No', 'To No', 'Net issued', 'Cancelled', 'Not found', '']), ['Invoices for outward supply', c(X.lo ?? ''), c(X.hi ?? ''), i(T.n), i(X.cut.length), i(X.gap.length)]);
  S.push([], [{ v: 'MD Automobile invoices are not in this file. Same GSTIN: please file both reports together.', s: 'sub' }]);
  const hs = X.hsn, HZ = 4 + hs.length, L = X.all, LZ = 4 + L.length;
  return new File([await makeXlsx([
    { name: 'Summary', cols: [40, 11, 16, 14, 14, 14, 16], rows: S }, sheet3b(X, { top, h, b, t }), inv,
    { name: 'HSN Summary', wide: true, freeze: 4, cols: [13, 46, 8, 9, 10, 15, 13, 13, 15, 8], rows: [...top('HSN / SAC wise Summary (GSTR-1 Table 12)', 1), h(['HSN / SAC', 'Description', 'UQC', 'Qty', 'GST Rate %', 'Taxable Value', 'CGST', 'SGST', 'Total Value', 'Type']), ...hs.map((x, k) => [c(x.hsn || (x.svc ? 'Service' : 'Not given')), x.name, c(x.svc ? 'OTH' : 'NOS'), i(x.qty), i(x.pct), x.taxable, x.cgst, x.sgst, { f: `F${5 + k}+G${5 + k}+H${5 + k}`, v: r2(x.taxable + x.cgst + x.sgst), s: 'money' }, c(x.to)]), [t('Total'), t(''), t(''), t(''), t(''), ...['F', 'G', 'H', 'I'].map((k, n) => ({ f: `SUM(${k}5:${k}${HZ})`, v: [T.taxable, T.cgst, T.sgst, r2(T.taxable + T.cgst + T.sgst)][n], s: 'total' }))]] },
    { name: 'Items', wide: true, freeze: 4, filter: `A4:N${LZ}`, cols: [9, 12, 22, 20, 34, 12, 12, 7, 11, 8, 12, 8, 10, 10], rows: [...top('Every line of every invoice', 1), h(['Invoice No', 'Date', 'Customer', 'Part No', 'Description', 'HSN on invoice', 'HSN used in summary', 'Qty', 'Unit Price', 'Disc %', 'Taxable Value', 'GST %', 'CGST', 'SGST']), ...L.map(r => [/^\d+$/.test(r.b.no) ? i(+r.b.no) : c(r.b.no), { v: xlDate(r.b.day), s: 'date' }, r.b.name, r.code, r.name, c(r.hsn), c(r.hs), i(r.qty), r2(r.unit), i(r.disc), r.taxable, i(r.pct), r.half, r.half]), [t('Total'), ...Array(9).fill(t('')), { f: `SUM(K5:K${LZ})`, v: T.taxable, s: 'total' }, t(''), { f: `SUM(M5:M${LZ})`, v: T.cgst, s: 'total' }, { f: `SUM(N5:N${LZ})`, v: T.sgst, s: 'total' }]] },
    ...byKind(X.P.list).map(([n, l]) => ({ name: ['Parts Bills', 'Accessories Bills', 'Other Bills'][['Parts', 'Accessories', 'Other'].indexOf(n)], wide: true, freeze: 4, cols: [12, 28, 20, 18, 14, 18, 15, 12, 12, 12, 11, 15, 26], rows: [...top(`Purchase bills: ${n}. Copies attached (match with GSTR-2B for ITC)`, 1), h(['Bill Date', 'Supplier', 'Supplier GSTIN', 'Bill No', 'Type', 'Our GSTIN on bill', 'Taxable Value', 'IGST', 'CGST', 'SGST', 'Round Off', 'Bill Total', 'ITC']), ...l.map((p, k) => [{ v: xlDate(p.d), s: 'date' }, p.sup, p.gstin, p.no, KP[p.kind] || '', c(p.own === 1 ? 'Yes' : p.own === 0 ? 'No' : 'Not checked'), r2(p.t), ...['i', 'c', 's'].map(k => split(p)[k]), rnd(p), { f: `SUM(G${5 + k}:K${5 + k})`, v: r2(p.v), s: 'money' }, p.g > 0 ? (whyNot(p) ? 'Not taken, please check' : 'Match with GSTR-2B') : 'No GST']), [t('Total'), t(''), t(''), t(''), t(''), t(''), ...['G', 'H', 'I', 'J', 'K', 'L'].map((k, n) => ({ f: `SUM(${k}5:${k}${4 + l.length})`, v: [tot(l, b => b.t), ...['i', 'c', 's'].map(z => tot(l, p => split(p)[z])), tot(l, rnd), tot(l, b => b.v)][n], s: 'total' })), t('')]] })),
    { name: 'Dekh Lein', cols: [6, 48, 90], rows: [...top('CA साहब कृपया देख लें', 1), h(['#', 'बात', 'ब्योरा']), ...X.notes.filter(n => n.ca).map((n, k) => [c(k + 1), b(n.t), caText(n)])] },
  ])], `${name(X, 'Hisaab')}.xlsx`, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/** 🔁 MD Automobile ऐप के लिए file: वहाँ CA की return डालने पर VP Honda के bill अपने-आप अलग छँट जाएँ. MD ऐप भी इसी रूप में file देता है */
export async function milanXlsx(X) {
  const head = ['App', 'GSTIN', 'Quarter', 'Invoice No', 'Invoice Date', 'Customer', 'Type', 'HSN', 'GST %', 'Taxable', 'CGST', 'SGST', 'Invoice Total'], rows = [];
  for (const b of X.bills) { const m = new Map(); for (const r of b.rows) if (r.taxable) { const k = `${r.hs}|${r.pct}`, g = m.get(k) || { h: r.hs, p: r.pct, t: 0, x: 0 }; g.t = r2(g.t + r.taxable); g.x = r2(g.x + r.half); m.set(k, g); } for (const g of m.values()) rows.push(['VP Honda', SHOP.gstin, X.q.k, b.no, { v: xlDate(b.day), s: 'date' }, b.name, 'service', g.h, { v: g.p, s: 'int' }, g.t, g.x, g.x, b.total]); }
  const n = `GST_Milan_VP_Honda_${X.q.file}`; return new File([await makeXlsx([{ name: 'Milan', wide: true, freeze: 1, cols: [11, 18, 9, 11, 12, 26, 9, 11, 7, 12, 11, 11, 13], rows: [head.map(v => ({ v, s: 'head' })), ...rows] }])], `${n}.xlsx`, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/** CA को जाने वाला संदेश */
export const letter = (X, ca, titles = []) => `नमस्ते${ca ? ` ${ca} जी` : ''},\n\nV P HONDA (GSTIN ${SHOP.gstin}) की ${X.q.hi} (${X.q.fq}) की parts, accessories और सर्विस के Tax Invoice की GST रिपोर्ट साथ में है। पहला पन्ना GSTR-3B की ही tables (3.1, 4, 5, 6.1) में है।\n\nTax Invoice: ${X.T.n}${X.lo ? ` (नंबर ${X.lo} से ${X.hi})` : ''}\nTaxable: ₹${n2(X.T.taxable)}\nCGST: ₹${n2(X.T.cgst)}  SGST: ₹${n2(X.T.sgst)}\nकुल: ₹${n2(X.T.total)}\n${X.P.list.length ? `\nख़रीद के पक्के बिल: ${X.P.list.length}, उन पर GST ₹${n2(X.P.gst)} (बिल साथ में हैं, GSTR-2B से मिला लें)\n` : ''}${X.today <= X.q.to ? `\nयह ${dmy(X.today)} तक का है, तिमाही पूरी होने पर आख़िरी रिपोर्ट भेजूँगा।\n` : ''}\nगाड़ी के Tax Invoice इसमें नहीं हैं। MD Automobile की रिपोर्ट अलग से है, GST नंबर एक है, इसलिए return में दोनों जोड़कर भरें। इस रिपोर्ट के हिस्सा 6 में देख लेने वाली बातें लिखी हैं।${titles.length ? `\n\nसाथ में:\n${titles.map((t, i) => `${i + 1}. ${t}`).join('\n')}` : ''}\n\nV P HONDA, भोपाल\n9713394738`;
