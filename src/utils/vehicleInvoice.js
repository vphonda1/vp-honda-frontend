// ════════════════════════════════════════════════════════════════════════════
// utils/vehicleInvoice.js — 🏍️ गाड़ी का Tax Invoice, एक ही जगह 🆕
//
// पहले Veh Sales और ग्राहक पेज दोनों अपना-अपना नंबर ख़ुद बनाते थे (गिनती या random) और
// bill सिर्फ़ उसी फ़ोन में रहता था. अब दोनों यहीं से:
//   • नंबर server से — इस गाड़ी का bill हो तो वही; नहीं तो Excel वाला S No; नहीं तो अगला
//   • bill server पर सेव — Invoice पेज, Dashboard, Reports, सहायक सब में दिखेगा
//   • 🆕 रूप = आपकी Excel वाली गाड़ी Tax Invoice (MAHESH.pdf); छापना / PDF / WhatsApp: components/BillActions.jsx
// ════════════════════════════════════════════════════════════════════════════
import { api } from './apiConfig';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** { next, from:'bill'|'excel'|'next'|'none' } — net न हो तो null */
export async function suggestVehicleNo({ frameNo = '', customerId = '' }) {
  try {
    const r = await fetch(api(`/api/invoices/next-number?type=vehicle&frameNo=${encodeURIComponent(frameNo || '')}&customerId=${encodeURIComponent(customerId || '')}`));
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
export const NO_FROM = { bill: '✅ इस गाड़ी का bill पहले से इसी नंबर पर है', excel: '📄 आपकी Excel (S No) वाला नंबर', next: '🔢 आपके आख़िरी bill से अगला नंबर — Excel से मिला लें', none: '✍️ नंबर ख़ुद लिखें, जैसे SMH/25-26 301' };

/** server पर गाड़ी के सारे bill — हल्की सूची (Veh Sales पेज के लिए) */
export async function vehicleBills() {
  const r = await fetch(api('/api/invoices?type=vehicle&lite=1'));
  if (!r.ok) throw new Error('bill सूची नहीं आई');
  return (await r.json()).map(i => ({ id: i._id, invoiceNo: i.invoiceNumber, customerName: i.customerName, frameNo: i.frameNo || '', vehicleModel: i.vehicle || '', amount: Number(i.totals?.totalAmount || 0), date: i.invoiceDate || '' }));
}
export const sameFrame = (a, b) => { const t = (x) => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(-6); return t(a).length === 6 && t(a) === t(b); };

export const amountToWords = (num) => {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  if (num === 0) return 'Zero';
  const n = Math.floor(num);
  const b100 = (x) => x < 20 ? ones[x] : tens[Math.floor(x/10)] + (x%10 ? ' '+ones[x%10] : '');
  const b1000 = (x) => x < 100 ? b100(x) : ones[Math.floor(x/100)] + ' Hundred' + (x%100 ? ' '+b100(x%100) : '');
  let w = '';
  const lk = Math.floor(n/100000);
  if (lk > 0) w += b100(lk) + ' Lakh ';
  const th = Math.floor((n%100000)/1000);
  if (th > 0) w += b100(th) + ' Thousand ';
  const r = n%1000;
  if (r > 0) w += b1000(r);
  return w.trim() + ' Only';
};


export function invoiceSums(price) {
  const enteredAmount = parseFloat(price) || 0;
  const taxablePrice = Math.round((enteredAmount / 1.18) * 100) / 100;
  const sgst = Math.round((taxablePrice * 0.09) * 100) / 100;
  const cgst = Math.round((taxablePrice * 0.09) * 100) / 100;
  const invoiceSubTotal = taxablePrice + sgst + cgst;
  const invoiceTotal = Math.round(invoiceSubTotal);
  const roundOff = Math.round((invoiceTotal - invoiceSubTotal) * 100) / 100;
  return { taxablePrice, sgst, cgst, invoiceSubTotal, invoiceTotal, roundOff };
}

/** Excel जैसा ही: सेव किया हुआ Taxable पूरे दाम से मिलता हो तो वही (74,894.08), नहीं तो दाम से निकला */
function sumsFor(total, saved) {
  const s = invoiceSums(total), t = Number(saved) || 0;
  if (!(t > 0) || t === s.taxablePrice || Math.abs(t * 1.18 - (Number(total) || 0)) > 1) return s;
  const half = Math.round(t * 9) / 100, sub = Math.round((t + half * 2) * 100) / 100;
  return { taxablePrice: t, sgst: half, cgst: half, invoiceSubTotal: sub, invoiceTotal: Math.round(sub), roundOff: Math.round((Math.round(sub) - sub) * 100) / 100 };
}

// 🆕 रूप = आपकी Excel की गाड़ी वाली Tax Invoice (18-12-2026_MAHESH.pdf) — एक A4 पन्ना
const CSS = `
.vpvi{width:210mm;box-sizing:border-box;padding:16mm 13mm 8mm;background:#fff;color:#000;font-family:Arial,Helvetica,sans-serif;font-size:8.7pt;line-height:1.28;text-align:left;font-weight:400}
.vpvi *{box-sizing:border-box;color:#000}
.vpvi table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0;border:0;font-size:inherit;line-height:inherit}
.vpvi td{border:0;padding:.35mm .6mm;vertical-align:middle;overflow-wrap:break-word;font-size:inherit;background:transparent}
.vpvi b{font-weight:700}
.vpvi .c{text-align:center}.vpvi .r{text-align:right;padding-right:5mm}
.vpvi .who td{vertical-align:top}
.vpvi .it{margin-top:2mm;border-top:1px solid #000;border-bottom:1px solid #000}
.vpvi .it td{border-left:1px solid #000;text-align:center;padding:.6mm 1mm}.vpvi .it td.f{border-left:0}
.vpvi .it .h td{font-weight:700;height:9mm}.vpvi .it .v td{height:10.5mm}
.vpvi .ln{border-top:1px solid #000}.vpvi .ln2{border-top:2px solid #000}
.vpvi .tc{font-size:8.35pt;line-height:1.34}
`;
const cols = l => `<colgroup>${l.map(w => `<col style="width:${w}%">`).join('')}</colgroup>`;
const nil = v => { const t = String(v ?? '').trim(); return /^(n\/?a|undefined|null|none|not provided|-+|0)$/i.test(t) ? '' : t; };
const TERMS = ['E & O.E.', 'Goods once sold will not be returned or exchanged under any circumstances.', 'The vehicle/documents has been thoroughly inspected,tested and is free of any kind of defect and is upto my satisfaction.',
  "I have also read the warranty terms and conditions as explained in the owner's manual & understand that my warranty claims if any, will beconsidered by the manufacturer only in accordance with the scope and limit of warranty as laid down in the warranty certificate.",
  'All disputes are subjected to the jurisdiction of courts of law at CITY .', 'I have checked my particulars and are correct to best of my knowledge.', 'I have received the vehicle in good condition along with tool and first aid kit and other compulsary accesories',
  "Registration and insurance will be done at the owner's risk and liability.", 'I have understood all the conditions about Colour, Model and Manufacturing Date.'];

function invoiceHtml(raw, no) {
  const d = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === 'number' ? v : esc(nil(v))]));
  const S = sumsFor(raw.price, raw.subtotal), n2 = v => Math.abs(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), rs = v => `${v < 0 ? '-&nbsp;' : ''}₹ ${n2(v)}`;
  const isCC = v => /^[\d.]+\s*cc\.?$/i.test(String(v || '').trim()), cc = d.cc || (isCC(d.variant) ? d.variant : ''), variant = isCC(d.variant) ? '' : d.variant;      // "109.51 CC" CC वाले खाने की चीज़ है, Variant की नहीं
  const words = amountToWords(S.invoiceTotal).replace(/ Hundred (?=\S+( \S+)? Only$)/, ' Hundred and ');
  const who = (l, v, x = '') => `<tr><td><b>${l}</b></td><td><b>:</b></td><td colspan="3">${v}</td>${x || '<td></td><td></td><td></td>'}</tr>`;
  const side = (l, v) => `<td><b>${l}</b></td><td><b>:</b></td><td>${v}</td>`;
  const line = (cls, l, v, bold = true) => `<tr><td class="${cls}">${bold ? `<b>${l}</b>` : l}</td><td class="r ${cls}">${v}</td></tr>`;
  return `<style>${CSS}</style><div class="vpvi">
<div><b>V P HONDA</b></div><div>NARSINGHGARH ROAD, NEAR BRIDGE, PARWALIYA SADAK</div><div>BHOPAL MADHYA PRADESH , 462030</div><div>9713394738</div><div>Email :- vphonda1@gmail.com</div><div>GSTIN No : 23BCYPD9538B1ZG</div>
<div style="margin-top:7mm">PAN No: - BCYPD9538B</div>
<div class="c" style="margin-top:3mm;font-size:12.5pt;line-height:1.15;border-bottom:1px solid #000"><b>TAX INVOICE</b></div>
<table class="who">${cols([12, 6, 21, 9, 23, 11.5, 3.5, 14])}
<tr><td colspan="5"><b>CUSTOMER NAME &amp; ADDRESS</b></td>${side('Invoice No', esc(no))}</tr>
<tr><td><b>Sold To</b></td><td><b>:</b></td><td>${d.customerName}</td><td>${d.fatherName ? d.relation || 'S/O' : ''}</td><td>${d.fatherName}</td>${side('Invoice Date', d.invoiceDate)}</tr>
${who('Mobile', d.mobileNo, side('IRN', ''))}
${who('Address', d.address)}
<tr><td><b>Dist</b></td><td><b>:</b></td><td>${d.dist}</td><td colspan="2">${d.pinCode}</td><td></td><td></td><td></td></tr>
${who('State', 'MADHYA PRADESH (State Code: 23)', '<td colspan="3"><b>Bill book No</b></td>')}
<tr><td style="padding-top:2mm"><b>DOB</b></td><td style="padding-top:2mm"><b>:</b></td><td colspan="6" style="padding-top:2mm">${d.dob}</td></tr>
<tr><td colspan="2" style="padding-top:2mm"><b>Financer Name:</b></td><td colspan="6" style="padding-top:2mm"><b>${d.financerName}</b></td></tr></table>
<table class="it">${cols([4.2, 13.7, 8, 13.1, 9.2, 22.4, 15.7, 13.7])}
<tr class="h"><td class="f">S No</td><td>Model</td><td>Variant</td><td>Color</td><td>HSN Number</td><td>Chassis No</td><td>Engine No</td><td>Amount</td></tr>
<tr class="v"><td class="f">1</td><td>${d.vehicleModel}</td><td>${variant}</td><td>${d.color}</td><td>${d.hsnNumber || '87112029'}</td><td>${d.chassisNo}</td><td>${d.engineNo}</td><td>${S.taxablePrice.toFixed(2)}</td></tr></table>
<table style="margin-top:1.8mm">${cols([72, 28])}
${line('ln', 'Taxable Price', rs(S.taxablePrice))}${line('ln', 'SGST @ 9%', rs(S.sgst), false)}${line('', 'CGST @ 9%', rs(S.cgst), false)}${line('ln2', 'Ex-Showroom Price', rs(S.invoiceSubTotal))}
<tr><td colspan="2" style="height:3.4mm;padding:0"></td></tr>
${line('ln2', 'Invoice Sub Total', rs(S.invoiceSubTotal))}${line('', '(Round Off)', rs(S.roundOff))}${line('', 'Invoice Total', `<b>${rs(S.invoiceTotal)}</b>`)}</table>
<table style="border-bottom:2px solid #000">${cols([18, 8, 74])}<tr><td><b>Amount in Words</b></td><td><b>:</b></td><td>${words}</td></tr><tr><td><b>Remarks</b></td><td><b>:</b></td><td>${d.remarks || ''}</td></tr></table>
<table style="margin-top:6mm;border-bottom:2px solid #000">${cols([21, 15, 15, 24, 25])}
<tr><td><b>Battery No. #</b></td><td class="c"><b>Book No.#</b></td><td class="c"><b>Key No.#</b></td><td class="c"><b>CC #</b></td><td class="c"><b>Year #</b></td></tr>
<tr><td class="ln">${d.batteryNo}</td><td class="ln c">NA</td><td class="ln c">${d.keyNo}</td><td class="ln c">${cc}</td><td class="ln c">${d.year}</td></tr></table>
<div class="tc" style="padding:.7mm .6mm 0"><div><b>Terms &amp; conditions-</b></div>${TERMS.map((t, i) => `<div>${i + 1}. ${esc(t)}</div>`).join('')}</div>
<div style="position:relative;height:32mm;margin-top:3mm">
${raw.stamp ? `<img src="${esc(raw.stamp)}" alt="" style="position:absolute;left:119.5mm;top:3.6mm;width:27mm;height:24mm;object-fit:contain">` : ''}
<div style="position:absolute;left:119mm;top:0">For &nbsp;<b>V P HONDA</b></div>
<div style="position:absolute;left:.6mm;top:23.5mm"><b>Customer Signature</b></div>
<div style="position:absolute;left:116mm;top:23.5mm"><b>Authorized Signature</b></div></div>
<div class="c" style="border-bottom:1px solid #000;padding-bottom:7mm;padding-right:14mm">THANKS. VISIT AGAIN</div>
</div>`;
}

/** 🆕 गाड़ी bill का पन्ना (छापना, PDF, WhatsApp — तीनों यही). bill में जो लिखा है वही; जो ख़ाली हो वह ग्राहक के record (`party`) से */
export function vehicleBillHtml(inv) {
  const p = inv.party || {}, day = v => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(v || '')); return m ? `${m[3]}-${m[2]}-${m[1]}` : String(v || ''); };
  const w = (...a) => a.map(nil).find(Boolean) || '', ten = String(inv.customerPhone || '').replace(/\D/g, '').slice(-10), both = w(p.phone, p.mobileNo);
  return invoiceHtml({
    customerName: w(inv.customerName, p.customerName), fatherName: w(inv.fatherName, p.fatherName), relation: w(inv.relation), mobileNo: both && (!ten || both.replace(/\D/g, '').includes(ten)) ? both : w(inv.customerPhone, both),
    address: w(inv.address, p.address), dist: w(inv.dist, p.district), pinCode: w(inv.pinCode, p.pinCode), dob: day(w(inv.dob, p.dob)),
    financerName: w(inv.financerName, p.financeCompany, p.financerName) || 'CASH', vehicleModel: w(inv.vehicle, p.vehicleModel), variant: w(inv.variant, p.variant), color: w(inv.color, p.vehicleColor, p.color), hsnNumber: w(inv.hsnNumber),
    chassisNo: w(inv.frameNo, p.chassisNo), engineNo: w(inv.engineNo, p.engineNo), keyNo: w(inv.keyNo, p.keyNo), batteryNo: w(inv.batteryNo, p.batteryNo), cc: w(inv.cc), remarks: w(inv.remarks),
    year: w(inv.year, String(p.mfgDate || '').match(/\d{4}/)?.[0], String(inv.invoiceDate || '').slice(0, 4)), invoiceDate: day(inv.invoiceDate), price: Number(inv.totals?.totalAmount) || Number(p.price) || 0, subtotal: Number(inv.totals?.subtotal) || 0, stamp: inv.stamp || '',
  }, inv.invoiceNumber);
}

/** server पर सेव. नंबर किसी और का हो तो error (code 409) */
async function save(body) {
  const r = await fetch(api('/api/invoices'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(out.error || `server ने मना किया (${r.status})`); e.code = r.status; throw e; }
  return out;
}
function billOf(d, no, customerId) {
  const s = invoiceSums(d.price), c = (x) => String(x || '').trim();
  return {
    invoiceNumber: no, invoiceType: 'vehicle', invoiceDate: d.invoiceDate, source: 'app',
    customerName: c(d.customerName), customerPhone: c(d.mobileNo), customerId: customerId || '', fatherName: c(d.fatherName),
    vehicle: c(d.vehicleModel), color: c(d.color), variant: c(d.variant), regNo: c(d.regNo), frameNo: c(d.chassisNo).toUpperCase(), engineNo: c(d.engineNo).toUpperCase(),
    address: c(d.address), dist: c(d.dist), pinCode: c(d.pinCode), dob: c(d.dob).slice(0, 10), relation: c(d.relation), cc: c(d.cc), hsnNumber: c(d.hsnNumber), year: c(d.year),
    keyNo: c(d.keyNo), batteryNo: c(d.batteryNo), financerName: c(d.financerName), paymentMode: /^(|cash|0|na|n\/a)$/i.test(c(d.financerName)) ? 'CASH' : 'FINANCE', items: [],
    totals: { subtotal: s.taxablePrice, gstRate: 18, gstAmount: Math.round((s.sgst + s.cgst) * 100) / 100, totalAmount: s.invoiceTotal },
  };
}

/**
 * bill सेव करो. लौटाता है { saved, total, doc, msg, bill }
 * bill = छापने / PDF / WhatsApp के लिए (components/BillActions). नंबर का टकराव (409) हो तो error ऊपर जाता है.
 * net न हो तो भी bill मिलता है (छप जाएगा) और saved:false.
 */
export async function makeVehicleInvoice(d, no, customerId) {
  const body = billOf(d, no, customerId); let doc = null, msg = '';
  try { doc = await save(body); }
  catch (e) { if (e.code) throw e; msg = 'net नहीं था — bill server पर सेव नहीं हुआ. net आने पर एक बार फिर से बनाएँ, तब सेव हो जाएगा.'; }
  return { saved: !!doc, doc, msg, total: body.totals.totalAmount, bill: doc?._id ? doc : { ...body, party: null } };
}

/** 🆕 बिक्री record (/api/entry/sale/:id) → bill के खाने */
export const saleToBill = c => ({
  customerName: c.customerName || c.name, fatherName: c.fatherName, mobileNo: c.phone, address: c.address, dist: c.district, pinCode: c.pinCode, dob: c.dob, vehicleModel: c.vehicleModel, variant: c.variant, color: c.vehicleColor,
  engineNo: c.engineNo, chassisNo: c.chassisNo, keyNo: c.keyNo, batteryNo: c.batteryNo, financerName: c.financeCompany, price: Number(c.price) || 0, regNo: c.registrationNo, year: String(c.mfgDate || c.invoiceDate || '').slice(0, 4),
  invoiceDate: /^\d{4}-\d\d-\d\d/.test(c.invoiceDate || '') ? c.invoiceDate.slice(0, 10) : new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10),
});

/** 🔏 मुहर + हस्ताक्षर की फ़ोटो — server पर रहती है, code में नहीं. बिना मुहर के '' */
export async function getStamp() { const r = await fetch(api('/api/invoices/stamp')); return r.ok ? (await r.json()).stamp || '' : ''; }
export async function setStamp(stamp) {
  const r = await fetch(api('/api/invoices/stamp'), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stamp }) }), o = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(o.error || `सेव नहीं हुई (${r.status})`);
}
