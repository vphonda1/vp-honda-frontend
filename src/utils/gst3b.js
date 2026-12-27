// ════════════════════════════════════════════════════════════════════════════
// utils/gst3b.js — 📋 अपना हिसाब GSTR-3B की उन्हीं tables में जिनमें CA भरता है (3.1, 4, 5, 6.1), और CA की 3B, challan से मिलान 🆕
// ════════════════════════════════════════════════════════════════════════════
//   own(X)              utils/gstReport.js build() से → { a, c, itc, bad, ex, pay }
//   ofCa(files)         भरी हुई GSTR-3B (utils/gstFiled.js) उसी रूप में   ·   chals(files, F3)  challan: बनी, जमा, कितनी चाहिए थी
//   rows(l)             पेज, PDF और Excel तीनों की पंक्तियाँ एक ही जगह से   ·   html(X)  CA की PDF का पन्ना   ·   sheet(X, kit)  Excel
// ITC सिर्फ़ उस बिल पर जिसमें सप्लायर का GSTIN और अपना GSTIN हो. दूसरे राज्य का सप्लायर = IGST. पक्का फ़ैसला CA और GSTR-2B का.
// ════════════════════════════════════════════════════════════════════════════
const r2 = v => Math.round((Number(v) || 0) * 100) / 100, Z = () => ({ i: 0, c: 0, s: 0 }), all = x => r2((x?.i || 0) + (x?.c || 0) + (x?.s || 0)), add = (a, b) => ({ i: r2(a.i + (b?.i || 0)), c: r2(a.c + (b?.c || 0)), s: r2(a.s + (b?.s || 0)) });
/** एक बिल का GST किस खाने में: दूसरे राज्य का सप्लायर हो तो IGST, नहीं तो आधा-आधा */
export const split = b => (b.igst ? { i: r2(b.g), c: 0, s: 0 } : { i: 0, c: r2(b.g / 2), s: r2(b.g - r2(b.g / 2)) });
/** इस बिल पर छूट क्यों नहीं: '' = मिल सकती है */
export const whyNot = b => (!(b.g > 0) ? 'GST नहीं लगा' : b.nc ? 'छूट नहीं लेनी (tiles, खाना, निजी)' : b.own === 0 ? 'बिल पर हमारा GSTIN नहीं' : !b.gstin ? 'सप्लायर का GSTIN नहीं भरा' : ''), WHY_EN = b => (b.nc ? 'Blocked credit, section 17(5): please confirm' : b.own === 0 ? 'Our GSTIN not on bill' : !b.gstin ? 'Supplier GSTIN not given' : '');
/** ITC किस क्रम में कटता है: पहले IGST का, फिर CGST से CGST, SGST से SGST. CGST और SGST एक-दूसरे में नहीं जाते */
export function settle(out, itc) {
  const o = add(Z(), out), k = add(Z(), itc), use = (a, b) => { const v = r2(Math.min(o[a], k[b])); o[a] = r2(o[a] - v); k[b] = r2(k[b] - v); }; use('i', 'i'); if (k.i > 0) { const half = r2(Math.min(k.i / 2, o.c)); o.c = r2(o.c - half); k.i = r2(k.i - half); use('s', 'i'); use('c', 'i'); } use('c', 'c'); use('s', 's'); use('i', 'c'); use('i', 's'); return { cash: o, left: k };
}
export function own(X) {
  const zero = r2(X.bills.reduce((t, b) => t + b.zero, 0)), a = { t: r2(X.T.taxable - zero), i: 0, c: X.T.cgst, s: X.T.sgst }, L = X.P.list, itc = L.filter(b => !whyNot(b)).map(split).reduce(add, Z()), no = L.filter(b => b.g > 0 && whyNot(b)), bad = no.map(split).reduce(add, Z()), free = L.filter(b => !(b.g > 0));
  return { a, c: zero, itc, bad, no, ex: { inter: r2(free.filter(b => b.igst).reduce((t, b) => t + b.v, 0)), intra: r2(free.filter(b => !b.igst).reduce((t, b) => t + b.v, 0)) }, pay: settle(a, itc) };
}
/** CA की भरी GSTR-3B. एक तिमाही में एक से ज़्यादा हों तो जोड़ */
export function ofCa(files) {
  const l = (files || []).filter(f => f.kind === 'r3b').map(f => f.data); if (!l.length) return null; const S = k => l.map(d => d[k]).reduce(add, Z()), itc = S('itc'), net = S('net'), a = { t: r2(l.reduce((t, d) => t + (d.taxed?.t || 0), 0)), ...S('taxed') }, has = l.some(d => d.cash);
  return { a, c: r2(l.reduce((t, d) => t + (d.nil || 0), 0)), itc, net, bad: null, ex: null, pay: { cash: has ? S('cash') : settle(a, net).cash }, late: r2(l.reduce((t, d) => t + (d.late || 0), 0)), sure: has };
}
/** challan (PMT-06): BRN या CIN छपा हो तभी जमा मानी जाती है */
export function chals(files, F3) { const l = (files || []).filter(f => f.kind === 'chal').map(f => ({ id: f.id, name: f.name, ...f.data })), paid = r2(l.filter(x => x.paid).reduce((t, x) => t + x.tot, 0)), made = r2(l.reduce((t, x) => t + x.tot, 0)), need = F3 ? r2(all(F3.pay.cash) + F3.late) : null; return { l, paid, made, need }; }

/** एक ही सूची से पेज, PDF, Excel. [अंग्रेज़ी नाम, हिंदी, taxable, {i,c,s} | null] */
export const rows = o => ({
  r31: [['(a) Outward taxable supplies (other than zero rated, nil rated and exempted)', 'GST वाली बिक्री', o.a.t, o.a], ['(b) Outward taxable supplies (zero rated)', 'विदेश या SEZ', 0, Z()], ['(c) Other outward supplies (nil rated, exempted)', '0% वाली बिक्री', o.c, null], ['(d) Inward supplies (liable to reverse charge)', 'RCM: किराया वग़ैरह, CA तय करें', 0, Z()], ['(e) Non-GST outward supplies', 'GST से बाहर', 0, null]],
  r4: [['A(5) All other ITC', 'ख़रीद के पक्के बिलों का GST', o.itc], ...(o.bad ? [['Not claimed: section 17(5) or our GSTIN missing', 'जिन बिलों पर छूट नहीं गिनी', o.bad]] : []), ['C. Net ITC available', 'इतनी छूट घटेगी', o.net || o.itc]],
});
const n2 = v => r2(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** CA की PDF का पन्ना: form जैसी tables */
export function html(X, tbl, SHOP) {
  const o = own(X), R = rows(o), H = [['Nature of Supplies'], ['Taxable value', 'r'], ['Integrated tax', 'r'], ['Central tax', 'r'], ['State/UT tax', 'r'], ['Cess', 'r']], tx = t => (t ? [n2(t.i), n2(t.c), n2(t.s), '0.00'] : ['-', '-', '-', '-']), D = [['Details'], ['Integrated tax', 'r'], ['Central tax', 'r'], ['State/UT tax', 'r'], ['Cess', 'r']], p = o.pay, b2 = X.b2b.length;
  return `<h2 style="font-size:14px;margin-top:14px">Form GSTR-3B: figures from our bills, table by table</h2><div class="sub">2(a) Legal name: <b>${SHOP.legal}</b> &nbsp;|&nbsp; 2(b) Trade name: <b>${SHOP.name}</b> &nbsp;|&nbsp; Period: <b>${esc(X.q.en)}</b> &nbsp;|&nbsp; This is a working paper, not a filed return. MD Automobile figures are to be added.</div>
<h2 class="cut">3.1 Details of Outward supplies and inward supplies liable to reverse charge</h2>${tbl([37, 16, 13, 13, 13, 8], H, R.r31.map(([e, , t, v]) => [e, n2(t), ...tx(v)]))}
<h2 class="cut">3.2 Inter-state supplies to unregistered persons, composition persons, UIN holders</h2>${tbl([60, 20, 20], [['Nature of Supplies'], ['Total taxable value', 'r'], ['Integrated tax', 'r']], [['Supplies made (all our bills are of Madhya Pradesh)', '0.00', '0.00']])}
<h2 class="cut">4. Eligible ITC (only purchase bills whose copy is attached)</h2>${tbl([48, 14, 14, 14, 10], D, [['A. ITC Available: (1) to (4) Import, reverse charge, ISD', '0.00', '0.00', '0.00', '0.00'], ...R.r4.slice(0, 1).map(([e, , v]) => [e, ...tx(v)]), ['B. ITC Reversed', '0.00', '0.00', '0.00', '0.00'], ...R.r4.slice(-1).map(([e, , v]) => [`<b>${e}</b>`, ...tx(v)]), ...R.r4.slice(1, -1).map(([e, , v]) => [e, ...tx(v)])])}
${o.no.length ? `<div class="sub">ITC not taken on: ${o.no.slice(0, 8).map(b => `${esc(b.sup)} ${esc(b.no)} (GST ${n2(b.g)}: ${WHY_EN(b)})`).join('; ')}${o.no.length > 8 ? ` +${o.no.length - 8}` : ''}</div>` : ''}
<h2 class="cut">5. Values of exempt, nil-rated and non-GST inward supplies</h2>${tbl([60, 20, 20], [['Nature of Supplies'], ['Inter-State', 'r'], ['Intra-State', 'r']], [['From a supplier under composition scheme, Exempt, Nil rated supply', n2(o.ex.inter), n2(o.ex.intra)], ['Non GST supply', '0.00', '0.00']])}
<h2 class="cut">6.1 Payment of tax (for this part only, before opening credit balance)</h2>${tbl([28, 18, 18, 18, 18], [['Description'], ['Tax payable', 'r'], ['Paid through ITC', 'r'], ['Tax paid in cash', 'r'], ['ITC left over', 'r']], [['i', 'Integrated tax'], ['c', 'Central tax'], ['s', 'State/UT tax']].map(([k, l]) => [l, n2(o.a[k]), n2(o.a[k] - p.cash[k]), n2(p.cash[k]), n2(p.left[k])]), ['Total', n2(all(o.a)), n2(all(o.a) - all(p.cash)), n2(all(p.cash)), n2(all(p.left))])}
<div class="sub">GSTR-1 for the same period: Table 4 (B2B) ${b2 ? `${b2} invoices` : 'nil'}; Table 7 (B2C, Madhya Pradesh) ${n2(o.a.t - X.b2b.reduce((t, b) => t + b.taxable - b.zero, 0))}; Table 8 (nil rated) ${n2(o.c)}; Table 12 (HSN) and Table 13 (documents) are given below.</div>`;
}
/** Excel की sheet: कुल formula से */
export function sheet(X, { top, h, b, t }) {
  const o = own(X), R = rows(o), out = [...top('GSTR-3B: figures from our bills, table by table', 1)], m = v => ({ v: r2(v), s: 'money' }), tx = v => (v ? [m(v.i), m(v.c), m(v.s)] : ['', '', '']), F = (f, v, s = 'money') => ({ f, v: r2(v), s });
  out.push(h(['3.1 Nature of Supplies', 'Taxable value', 'Integrated tax', 'Central tax', 'State/UT tax'])); const a = out.length + 1; for (const [e, , v, x] of R.r31) out.push([e, m(v), ...tx(x)]); out.push([]);
  out.push(h(['4. Eligible ITC (bills attached)', '', 'Integrated tax', 'Central tax', 'State/UT tax'])); const c = out.length + 1; for (const [e, , x] of R.r4.slice(0, 1)) out.push([e, '', ...tx(x)]); out.push(['B. ITC Reversed', '', m(0), m(0), m(0)]); out.push([b('C. Net ITC available (A-B)'), '', ...['C', 'D', 'E'].map((k, i) => F(`${k}${c}-${k}${c + 1}`, [o.itc.i, o.itc.c, o.itc.s][i]))]); out.push(['Not claimed: section 17(5) or our GSTIN missing', '', ...tx(o.bad)], []);
  out.push(h(['5. Exempt, nil-rated and non-GST inward supplies', '', 'Inter-State', 'Intra-State', '']), ['Composition, Exempt, Nil rated', '', m(o.ex.inter), m(o.ex.intra), ''], []);
  out.push(h(['6.1 Payment of tax (this part only)', 'Tax payable', 'Paid through ITC', 'Paid in cash', 'ITC left over'])); const z = out.length + 1; for (const [i, [k, l]] of [['i', 'Integrated tax'], ['c', 'Central tax'], ['s', 'State/UT tax']].entries()) out.push([l, F(`${'CDE'[i]}${a}+${'CDE'[i]}${a + 3}`, o.a[k]), m(o.a[k] - o.pay.cash[k]), F(`B${out.length + 1}-C${out.length + 1}`, o.pay.cash[k]), m(o.pay.left[k])]); out.push([t('Total'), ...['B', 'C', 'D', 'E'].map((k, i) => F(`SUM(${k}${z}:${k}${z + 2})`, [all(o.a), all(o.a) - all(o.pay.cash), all(o.pay.cash), all(o.pay.left)][i], 'total'))], []);
  out.push([{ v: 'Working paper from our bills, not a filed return. Add MD Automobile figures (same GSTIN) and match ITC with GSTR-2B. Opening credit balance is not included.', s: 'sub' }]); return { name: 'GSTR-3B', cols: [66, 16, 16, 16, 16], rows: out };
}
export { all };
