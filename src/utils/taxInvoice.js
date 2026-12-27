// ════════════════════════════════════════════════════════════════════════════
// utils/taxInvoice.js — 🆕 🧾 पार्ट्स / सर्विस का TAX INVOICE, एक ही जगह
// ════════════════════════════════════════════════════════════════════════════
// रूप = आपकी Excel की "Tax Invoice" sheet (जैसे 875_SUNIL MEHRA.pdf), एक A4 पन्ने में. पहले तीन अलग-अलग रूप थे: जॉब कार्ड का नया
// bill, जॉब कार्ड का पुराना bill, और Invoice पेज का सादा "VP HONDA - Invoice". अब चारों जगह यही छपता है:
//   🔧 सर्विस फ़ॉर्म · 🎫 जॉब कार्ड (नया + पुराना) · 🧾 Invoice पेज (Print + PDF + WhatsApp)
// गाड़ी वाला bill (invoiceType 'vehicle') अपने ही रूप में छपता है — utils/vehicleInvoice.js
//
//   printTaxInvoice(bill)        छापने की खिड़की      (bill = पूरा record या सिर्फ़ उसका id)
//   taxInvoicePdf(bill)          → File (PDF)
// ग्राहक का पता, पिता का नाम, आधार, रंग, इंजन नंबर: server bill के साथ `party` में भेजता है (utils/billParty.js).
// ════════════════════════════════════════════════════════════════════════════
import { api } from './apiConfig';
import { invItems, invType, isLite, itemQty } from './invoiceKey';
import { amountToWords, vehicleBillHtml } from './vehicleInvoice';
import { qrImage } from './qr';
import { htmlToPdf, htmlsToPdf } from './domPdf';

const UPI = '43679689022@sbi';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ok = v => { const s = String(v ?? '').trim(); return /^(n\/?a|not provided|undefined|null|none|-+|0)$/i.test(s) ? '' : s; };
const pick = (...a) => a.map(ok).find(Boolean) || '';
const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
const rs = n => `₹ ${r2(n).toFixed(2)}`;
const p2 = n => String(n).padStart(2, '0');
const day = v => {
  const s = ok(v); if (!s) return '';
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(s); return Number.isNaN(+d) ? s : `${p2(d.getDate())}-${p2(d.getMonth() + 1)}-${d.getFullYear()}`;
};

// 🆕 GST की दर: Excel हर part की दर अपनी Job_card sheet से लेती है, पर Data_Backup में दर लिखी नहीं आती. import उसे HSN से मान लेता है (HSN है → 18%).
//    जहाँ असली दर अलग थी (नंबर प्लेट कवर 0%, सितंबर 2025 से पहले के parts 28%) वहाँ ऐप का कुल ग्राहक के bill से अलग छपता था.
//    अब जोड़ bill पर लिखे कुल से न मिले तो वही दर लगाते हैं जिससे मिल जाए. कुछ न मिले तो जैसा था वैसा ही.
const SAME = /^(2710|3403|8421|3819|3402|3208|3814|40169200)/, PLATE = r => /^P05/i.test(r.code) || /^8310/.test(r.hsn), WORK = r => /^(SERVICE|LABOU?R)/i.test(r.code) || /^9987/.test(r.hsn);
const TRY = [[0, 1, 0], [1, 0, 0], [1, 1, 0], [0, 0, 1], [0, 1, 1], [1, 0, 1], [1, 1, 1]];
function trueRates(inv, rows) {
  const saved = Number(inv.totals?.totalAmount) || 0; if (!saved || inv.editedAt || !(inv.xl || inv.source === 'excel')) return rows;
  const want = saved - r2(inv.totals?.labourCharges ?? inv.serviceDetails?.labourCharges), sum = f => rows.reduce((s, r) => s + r.taxable * (1 + f(r) / 100), 0); if (Math.abs(sum(r => r.pct) - want) <= 1) return rows;
  for (const [old, plate, work] of TRY) { const f = r => (PLATE(r) ? (plate ? 0 : r.pct) : WORK(r) ? (work ? 18 : r.pct) : old && r.pct === 18 && !SAME.test(r.hsn) ? 28 : r.pct); if (Math.abs(sum(f) - want) <= 1) return rows.map(r => ({ ...r, pct: f(r) })); }
  return rows;
}

/** bill की पंक्तियाँ → छपने लायक. तीनों तरह के bill (PDF/Excel, जॉब कार्ड, सर्विस फ़ॉर्म) यहाँ एक जैसे हो जाते हैं */
export function billRows(inv) {
  return trueRates(inv, invItems(inv).map((it, i) => {
    const qty = itemQty(it) || 1, hsn = String(it.hsnCode || it.hsn || '').trim(), unit = Number(it.unitPrice) || 0, gross = r2(unit * qty);
    const disc = Number(it.discount ?? it.discPct ?? 0) || 0, taxable = r2(it.taxableAmount ?? (gross ? gross * (1 - disc / 100) : it.total));
    const pct = Number(it.gstRate ?? (/^na$/i.test(hsn) ? 0 : 18)) || 0;
    // पुराने bill में MRP सेव नहीं होता था → आपके Excel के नियम (दाम = MRP − 10.7%) से उल्टा
    const mrp = Number(it.mrp) || (unit ? Math.round(unit / 0.893) : 0);
    return { n: i + 1, code: it.partNo || '', name: it.description || it.partName || '', hsn, mrp, mrpDis: mrp > unit ? Math.round(mrp - unit) : 0, unit: unit || r2(taxable / qty), qty, uom: String(it.uom || '').replace(/^No,?'?s$/i, 'Nos') || 'Nos',
      gross: gross || taxable, disc, discAmt: gross > taxable ? r2(gross - taxable) : 0, taxable, pct };
  })).map(r => ({ ...r, rate: r.pct / 2, half: r2(r.taxable * r.pct / 200), total: r2(r.taxable * (1 + r.pct / 100)) }));
}

/** कुल — पंक्तियों से ही, ताकि bill सुधारने के बाद भी जोड़ मिले */
export function billSums(inv, rows = billRows(inv)) {
  const taxable = r2(rows.reduce((s, r) => s + r.taxable, 0)), parts = r2(rows.reduce((s, r) => s + r.total, 0)), tax = r2(parts - taxable);
  const labour = r2(inv.totals?.labourCharges ?? inv.serviceDetails?.labourCharges);
  const saved = Number(inv.totals?.totalAmount) || 0, sum = parts + labour;                     // पैसे-दो पैसे का फ़र्क़ हो तो सेव वाला कुल ही छपे
  return { taxable, tax, parts, labour, total: Math.round(saved && Math.abs(saved - sum) < 1 ? saved : sum) };
}

const CSS = `
.vpti{width:210mm;box-sizing:border-box;padding:6mm 10mm 5mm;background:#fff;color:#000;font-family:Arial,Helvetica,sans-serif;font-size:8pt;line-height:1.2;text-align:left;font-weight:400}
.vpti *{box-sizing:border-box;color:#000}
.vpti table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0;border:0;font-size:inherit;line-height:inherit}
.vpti td{border:1px solid #000;padding:.4mm .9mm;vertical-align:middle;overflow-wrap:break-word;font-size:inherit;background:transparent}
.vpti b{font-weight:700}
.vpti .c{text-align:center}.vpti .r{text-align:right}.vpti .t{vertical-align:top}
.vpti .up{margin-top:-1px}
.vpti .o{background:#fbd4b4;font-weight:700;text-align:center;font-size:9.2pt;padding:.7mm 1mm}
.vpti .in td{border:0;padding:.16mm 0;vertical-align:top}.vpti .in b{white-space:nowrap}
.vpti .box{padding:.4mm 1mm}
.vpti .it td{height:5.1mm}
.vpti .tx td{height:3.9mm}
.vpti .hd td{font-weight:700;vertical-align:top;padding:.4mm .5mm;font-size:7.5pt}
.vpti .w{white-space:nowrap}
`;

const cols = l => `<colgroup>${l.map(w => `<col style="width:${w}%">`).join('')}</colgroup>`;
const row = (l, v, l2, v2) => (l2 === undefined ? `<tr><td><b>${l}</b></td><td colspan="3">${v}</td></tr>` : `<tr><td><b>${l}</b></td><td>${v}</td><td><b>${l2}</b></td><td>${v2}</td></tr>`);
const inner = rows => `<table class="in">${cols([23.5, 37, 18, 21.5])}${rows.join('')}</table>`;
const dealer = city => inner([
  row('Dealer Name', 'V P HONDA'), row('Address :', 'Narsinghgarh Road, Parwaliya Sadak'), ...(city ? [row('City', 'Parwaliya Sadak')] : []), row('Dist:', 'Bhopal', 'PIN Code:', '462030'), row('State:', 'M. P.', 'State Code', '23'),
  row('Phone (M) :', '9713394738'), row('GSTIN No:', '23BCYPD9538B1ZG'), '<tr><td><b>PAN No:</b></td><td>BCYPD9538B</td><td colspan="2">VPHONDA1@Gmail.com</td></tr>', `<tr><td colspan="4"><b>Customer Care No: - 9340985435 , 8103476883</b></td></tr>`]);

/** पन्ने का अंदर वाला हिस्सा (Print और PDF दोनों यही) */
export function taxInvoiceBody(inv) {
  if (invType(inv) === 'vehicle') return vehicleBillHtml(inv);
  const p = inv.party || {}, v = inv.vehicleDetails || {}, s = inv.serviceDetails || {}, rows = billRows(inv), T = billSums(inv, rows);
  const no = esc(inv.invoiceNumber || inv.invoiceNo), name = esc(pick(inv.customerName, p.customerName, p.name)), phone = esc(pick(p.phone, p.mobileNo, inv.customerPhone, p.phone1));
  const addr = esc(pick(p.address, inv.address, inv.customerAddress)), reg = esc(pick(inv.regNo, v.regNo, p.registrationNo)), nth = Number(inv.serviceNumber) || 0;
  const service = pick(s.service, nth ? `${nth}${['st', 'nd', 'rd'][nth - 1] || 'th'} Service` : ''), type = pick(inv.serviceType, s.serviceType).replace(/\s*service\s*$/i, '').toUpperCase(), km = Number(inv.serviceKm || s.serviceKm) || '';
  const who = father => inner([
    row('Leagal Name :', name), ...(father ? [row('Father Name', esc(ok(p.fatherName)))] : []), row('Address :', addr), row('Dist :', esc(ok(p.district)), 'PIN Code', esc(ok(p.pinCode))), row('State:', esc(ok(p.state)) || 'M.P.', 'State Code', '23'),
    row('Phone (M) :', phone), row('Aadhar No', esc(ok(p.aadhar))), row('PAN No:', esc(ok(p.pan)), 'Email', ''),
    `<tr><td colspan="4"><b>Customer / Account ID:</b> &nbsp;&nbsp; ${father ? `${esc(pick(p.sNo))} &nbsp; OWN &nbsp;&nbsp;&nbsp; <b>${esc(service)}</b>` : 'OWN'}</td></tr>`]);
  const fill = (n, html) => Array.from({ length: Math.max(0, n) }, () => html).join(''), pad = Math.max(0, 6 - rows.length), qr = (() => { try { return qrImage(`upi://pay?pa=${UPI}&pn=V%20P%20HONDA&am=${T.total}.00&cu=INR&tn=${encodeURIComponent(`Bill ${inv.invoiceNumber || ''}`.slice(0, 40))}`); } catch { return ''; } })();
  const now = new Date(), G = cols([3, 14.6, 17.8, 8.2, 5, 5, 7.6, 4, 4.5, 7.8, 4.6, 7.4, 10.5]);
  return `<style>${CSS}</style><div class="vpti">
<table style="margin-bottom:.8mm">${cols([36, 28, 36])}<tr><td class="r" style="border:0;padding-right:4mm"><b style="text-decoration:underline;font-size:9pt">SCAN AND PAY ANY UPI APP</b></td><td class="c" style="border:0;padding:0">${qr ? `<img src="${qr}" alt="UPI QR" style="width:18.5mm;height:18.5mm;display:block;margin:0 auto">` : ''}</td><td style="border:0"></td></tr></table>
<div style="border:2px solid #000">
<table>${cols([14, 10, 12, 15, 13, 36])}
<tr><td colspan="6" class="c" style="border-width:0 0 1px;font-size:13.5pt;font-weight:700;padding:.3mm">TAX INVOICE</td></tr>
<tr><td><b>Order number :</b></td><td class="c">89</td><td><b>Invoice No :-</b></td><td>${no}</td><td><b>Invoice Date :</b></td><td class="c">${day(inv.invoiceDate)}</td></tr>
<tr><td><b>Document Type:-</b></td><td class="c">Invoice</td><td colspan="2"></td><td colspan="2" class="r" style="padding-right:12mm"><b>${reg}</b></td></tr></table>
<table class="up">${cols([52, 48])}
<tr><td class="o">Supplier Details (Ship Form) :</td><td class="o">Ship To (Place of Delivery) :</td></tr>
<tr><td class="box t">${dealer(false)}</td><td class="box t">${who(false)}</td></tr>
<tr><td class="o">Place Of Supply :</td><td class="o">Bill To (Details of Recipient) :</td></tr>
<tr><td class="box t">${dealer(true)}</td><td class="box t">${who(true)}</td></tr></table>
<table class="up">${cols([16, 24, 11.5, 17.5, 14, 6.5, 5, 5.5])}
<tr><td><b>Frame No :</b></td><td>${esc(pick(inv.frameNo, v.chassisNo, p.chassisNo))}</td><td><b>Model No :</b></td><td>${esc(pick(inv.vehicle, v.name, p.vehicleModel))}</td><td><b>Jobcard Closed</b></td><td colspan="3" class="c">YES</td></tr>
<tr><td><b>Engine No :</b></td><td>${esc(pick(inv.engineNo, v.engineNo, p.engineNo))}</td><td><b>Model Code</b></td><td>${esc(pick(p.variant, v.cc))}</td><td><b>Service Type :</b></td><td colspan="3" class="c">${esc(type)}</td></tr>
<tr><td><b>Menu Fact :</b></td><td>${esc(day(pick(p.mfgDate, v.menuFactureDate)))}</td><td><b>Colour :</b></td><td>${esc(pick(p.vehicleColor, p.color, v.color, inv.color))}</td><td><b>Service KM :</b></td><td>${km}</td><td><b>AMC</b></td><td>${esc(pick(s.amc) || 'NO')}</td></tr>
<tr><td class="w" style="font-size:7.4pt"><b>Pick &amp; Drop Availed :</b></td><td class="c">NO</td><td><b>Sale Date :</b></td><td>${esc(day(pick(p.invoiceDate, v.sellingDate, inv.saleDate)))}</td><td><b>Selling Dealer :</b></td><td colspan="3">${p.ours || p.sNo ? 'V P HONDA' : ''}</td></tr></table>
<table class="up it">${G}
<tr class="hd"><td>Sr No</td><td>Part No/ Jobc</td><td>Description</td><td class="c">HSN/ SAC Code</td><td class="c">MRP</td><td class="c">MRP Dis</td><td class="c">Unit Price (Rs)</td><td class="c">Qty</td><td class="c">UoM</td><td class="c">Total Amount</td><td class="c">Disc %</td><td class="c">Discount (Rs)</td><td class="c">Taxable Amount (Rs)</td></tr>
${rows.map(r => `<tr style="page-break-inside:avoid"><td class="c">${r.n}</td><td>${esc(r.code)}</td><td>${esc(r.name)}</td><td class="c">${esc(r.hsn)}</td><td class="c">${r.mrp || ''}</td><td class="c">${r.mrpDis || ''}</td><td class="r">${r.unit.toFixed(2)}</td><td class="c">${r.qty}</td><td class="c">${esc(r.uom)}</td><td class="r">${r.gross.toFixed(2)}</td><td class="c">${r.disc}</td><td class="r">${r.discAmt.toFixed(2)}</td><td class="r">${rs(r.taxable)}</td></tr>`).join('')}
${fill(pad, `<tr>${fill(13, '<td></td>')}</tr>`)}
<tr class="tx"><td colspan="12"><b>Total</b></td><td class="r"><b>${rs(T.taxable)}</b></td></tr></table>
<table class="up tx">${cols([3, 15.5, 16, 5, 8, 5, 8, 5, 8, 5, 8, 13.5])}
<tr><td colspan="12" class="c"><b>TAX SUMMARY</b></td></tr>
<tr class="hd"><td rowspan="2">S No</td><td rowspan="2">HSN/SAC Code</td><td rowspan="2">Taxable Amount</td><td colspan="2" class="c">SGST/UTGST</td><td colspan="2" class="c">CGST</td><td colspan="2" class="c">IGST</td><td colspan="2" class="c">Cess</td><td rowspan="2" class="c">Total Amount</td></tr>
<tr class="hd">${fill(4, '<td class="c">Rate</td><td class="c">Amount</td>')}</tr>
${rows.map(r => `<tr style="page-break-inside:avoid"><td class="c">${r.n}</td><td class="c">${esc(r.hsn)}</td><td class="c">${r.taxable.toFixed(2)}</td><td class="c">${r.rate}</td><td class="r">${r.half.toFixed(2)}</td><td class="c">${r.rate}</td><td class="r">${r.half.toFixed(2)}</td><td></td><td></td><td></td><td></td><td class="r">${rs(r.total)}</td></tr>`).join('')}
${fill(pad, `<tr>${fill(12, '<td></td>')}</tr>`)}
<tr><td colspan="11"><b>Total Tax</b></td><td class="r"><b>${rs(T.parts)}</b></td></tr></table>
<table class="up">${cols([25, 36, 25.5, 13.5])}
<tr><td><b>Total Invoice Value (In Figure)</b></td><td class="c"><b style="font-size:10pt">${rs(T.total)}</b></td><td><b>Total Labour/Service Amount :</b></td><td class="r"><b>${rs(T.labour)}</b></td></tr>
<tr><td><b>Invoice Value (In Words)</b></td><td>${esc(amountToWords(T.total))}</td><td><b>Total Parts Amount :</b></td><td class="r"><b>${rs(T.parts)}</b></td></tr>
<tr><td><b>Payment Mode</b></td><td class="c">${esc(pick(s.paymentMode, inv.paymentMode) || 'CASH')}</td><td><b>Total Tax Amount :</b></td><td class="r"><b>${rs(T.tax)}</b></td></tr></table>
<table class="up" style="page-break-inside:avoid">${cols([76, 24])}
<tr><td class="t" style="border-right:0"><b>Terms and Conditions: -</b><br>1. All disputes are subject to BHOPAL Jurisdiction.<br>2. Our responsibility ceases after materials are delivered &amp; we are not responsible for any loss or any damage.<br>3. Goods once sold will not be taken back.<br>4. Interest @ 18% will be charged on amount remaining unpaid after 45 days of invoice date.<br>5. All replacements will be subject to our inspection &amp; approval. E. &amp; O. E.</td>
<td class="c t" style="border-left:0">For &nbsp;<b style="font-size:9.5pt">V P HONDA</b><div style="height:7mm"></div>Name of Signatory<br>Designation</td></tr>
<tr><td colspan="2" style="font-size:7.3pt;border-bottom:0">I hereby give consent that all personal or other information (information's) provided herein or otherwise can be used for the business purposes or for performance of agreement between us, if any and shall not be disclosed to any third party except to the extent its disclosure is essential as per the applicable laws or for any business requirement. The above said information may be shared or transferred with HMSI or its Dealers or group companies within or outside India for improvement of product, service quality, marketing promotion, development of our products, services, etc. However, the same shall be transmitted, handled &amp; destroyed as per the applicable law or in a manner that will reserve its confidentiality. Further, all or any of the information's provided herein or otherwise can be withdrawn/corrected by giving notice.<div style="height:6mm"></div><b style="font-size:8pt;padding-left:44mm">Customer Signature</b></td></tr></table>
</div>
<div style="font-size:7.6pt;margin-top:.7mm">Print Date &amp; Time &nbsp;&nbsp;&nbsp; ${day(now.toISOString())} ${p2(now.getHours())}:${p2(now.getMinutes())}:${p2(now.getSeconds())}</div>
</div>`;
}

export const billFileName = inv => `${invType(inv) === 'vehicle' ? 'Vehicle' : 'Tax'}_Invoice_${[inv.invoiceNumber || inv.invoiceNo, inv.customerName].map(x => String(x || '').replace(/[^\w\u0900-\u097F-]+/g, '-').replace(/^-+|-+$/g, '')).filter(Boolean).join('_')}`;

/** पूरा पन्ना — title ही "Save as PDF" का नाम बनता है (पहले about_blank.pdf आता था) */
// ज़रा-सा बड़ा हो (6–8 parts) तो छोटा करके एक ही पन्ने में; उससे लंबा हो तो दूसरा पन्ना, ऊपर हाशिये के साथ
const FIT = "<script>if(window===top){var e=document.body.firstElementChild;while(e&&e.tagName!=='DIV')e=e.nextElementSibling;var h=e?e.offsetHeight:0;if(h>1108&&h<1275)e.style.zoom=1096/h;else if(h>=1275){var s=document.createElement('style');s.textContent='@page{margin:7mm 0}.vpti{padding-top:0!important}';document.head.appendChild(s)}}</script>";
export const taxInvoiceDoc = inv => `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(billFileName(inv))}</title><style>@page{size:A4;margin:0}html,body{margin:0;padding:0;background:#fff}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>${taxInvoiceBody(inv)}${FIT}</body></html>`;

/** id मिला हो, या ग्राहक का ब्योरा साथ न हो → server से पूरा bill. net न हो तो जो है वही */
export async function fullBill(bill) {
  if (bill && typeof bill === 'object' && 'party' in bill) return bill;
  const id = typeof bill === 'object' ? bill._id : bill;
  if (/^[0-9a-f]{24}$/i.test(String(id || ''))) {
    try { const r = await fetch(api(`/api/invoices/${id}`)); if (r.ok) return await r.json(); } catch { /* net नहीं */ }
  }
  if (bill && typeof bill === 'object' && !isLite(bill)) return bill;      // 🆕 हल्का bill बिना parts के न छप जाए
  throw new Error('bill नहीं मिला — internet जाँचें और फिर दबाएँ।');
}

/** छापो. खिड़की दबाते ही खुलती है (बाद में खोलें तो phone popup रोक देता है), bill आते ही उसमें लिखा जाता है */
export async function printTaxInvoice(bill, win = window.open('', '_blank')) {
  if (!win) throw new Error('Popup बंद है — browser में इस app के popup चालू करें।');
  try {
    if (!(typeof bill === 'object' && bill && 'party' in bill)) win.document.write('<p style="font:16px sans-serif;padding:20px">⏳ bill बन रहा है…</p>');
    const html = taxInvoiceDoc(await fullBill(bill));
    win.document.open(); win.document.write(html); win.document.close();
    setTimeout(() => { try { win.focus(); win.print(); } catch { /* खिड़की बंद कर दी */ } }, 450);
  } catch (e) { win.close(); throw e; }
}

/** PDF file — download या WhatsApp पर भेजने के लिए */
export async function taxInvoicePdf(bill) {
  const inv = await fullBill(bill), blob = await htmlToPdf(taxInvoiceDoc(inv), billFileName(inv));
  return new File([blob], `${billFileName(inv)}.pdf`, { type: 'application/pdf' });
}
/** 🆕 कई bill एक ही PDF में, हर bill अपने पन्ने पर (CA को भेजने के लिए). पूरे bill ग्राहक के ब्योरे समेत दें. onStep(कितने हो गए) */
export async function taxInvoicesPdf(bills, name, onStep) {
  return new File([await htmlsToPdf(bills.map(b => () => taxInvoiceDoc(b)), name, { onStep })], `${name}.pdf`, { type: 'application/pdf' });
}
export function saveFile(file) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
