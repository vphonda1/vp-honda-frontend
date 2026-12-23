// ════════════════════════════════════════════════════════════════════════════
// utils/vehicleInvoice.js — 🏍️ गाड़ी का Tax Invoice, एक ही जगह 🆕
//
// पहले Veh Sales और ग्राहक पेज दोनों अपना-अपना नंबर ख़ुद बनाते थे (गिनती या random) और
// bill सिर्फ़ उसी फ़ोन में रहता था. अब दोनों यहीं से:
//   • नंबर server से — इस गाड़ी का bill हो तो वही; नहीं तो Excel वाला S No; नहीं तो अगला
//   • bill server पर सेव — Invoice पेज, Dashboard, Reports, सहायक सब में दिखेगा
//   • PDF का रूप पहले जैसा ही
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

function invoiceHtml(raw, no) {
  const d = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v == null ? '' : typeof v === 'string' ? esc(v) : v]));
  const invoiceNo = esc(no), invoiceDate = d.invoiceDate;
  const { taxablePrice, sgst, cgst, invoiceSubTotal, invoiceTotal, roundOff } = invoiceSums(raw.price);
  const fmt = (v) => (v||0).toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2});
  return `
      <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 950px; margin: 0 auto; background: white; color: #000; font-size: 12px; line-height: 1.5;">
        <div style="margin-bottom: 10px; border-bottom: 2px solid #000; padding-bottom: 8px;">
          <div style="font-weight: bold; font-size: 14px;">V P HONDA</div>
          <div>NARSINGHGARH ROAD, NEAR BRIDGE, PARWALIYA SADAK</div>
          <div>BHOPAL , MADHYA PRADESH , 462030</div>
          <div>9713394738</div>
          <div>Email :- vphonda1@gmail.com</div>
          <div>GSTIN No : 23BCYPD9538B1ZG</div>
          <div style="margin-top: 4px;">PAN No: - BCYPD9538B</div>
        </div>
        <div style="text-align: center; margin-bottom: 10px;">
          <span style="font-weight: bold; font-size: 15px; text-decoration: underline;">TAX INVOICE</span>
        </div>
        <hr style="border: 1px solid #000; margin-bottom: 8px;">
        <table style="width: 100%; margin-bottom: 10px; font-size: 12px; border: none;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 58%; vertical-align: top; padding: 0; border: none;">
              <div style="font-weight: bold; text-decoration: underline; margin-bottom: 4px;">CUSTOMER NAME &amp; ADDRESS</div>
              <table style="width: 100%; border: none; font-size: 12px;" cellpadding="2" cellspacing="0">
                <tr><td style="border:none; width:120px; font-weight:bold;">Sold To</td><td style="border:none; width:10px;">:</td><td style="border:none;">${d.customerName} &nbsp;&nbsp; <strong>${d.relation || 'S/O'}</strong> ${d.fatherName}</td></tr>
                <tr><td style="border:none; font-weight:bold;">Mobile</td><td style="border:none;">:</td><td style="border:none;">${d.mobileNo}</td></tr>
                <tr><td style="border:none; font-weight:bold;">Address</td><td style="border:none;">:</td><td style="border:none;">${d.address}</td></tr>
                <tr><td style="border:none; font-weight:bold;">Dist</td><td style="border:none;">:</td><td style="border:none;">${d.dist} &nbsp;&nbsp;&nbsp; ${d.pinCode || ''}</td></tr>
                <tr><td style="border:none; font-weight:bold;">State</td><td style="border:none;">:</td><td style="border:none;">MADHYA PRADESH (State Code: 23)</td></tr>
                <tr><td style="border:none; font-weight:bold;">DOB</td><td style="border:none;">:</td><td style="border:none;">${d.dob ? d.dob.split('-').reverse().join('-') : ''}</td></tr>
                <tr><td style="border:none; font-weight:bold;">Financer Name</td><td style="border:none;">:</td><td style="border:none;">${d.financerName || ''}</td></tr>
              </table>
            </td>
            <td style="width: 42%; vertical-align: top; padding: 0 0 0 15px; border: none;">
              <div><strong>Invoice No</strong> &nbsp;: &nbsp;${invoiceNo}</div>
              <div><strong>Invoice Date</strong> &nbsp;: &nbsp;${invoiceDate}</div>
              <div><strong>IRN</strong> &nbsp;:</div>
              <div style="margin-top: 15px;"><strong>Bill book No</strong></div>
            </td>
          </tr>
        </table>
        <table style="width: 100%; margin-bottom: 5px; font-size: 11px; border-collapse: collapse;">
          <tr style="font-weight: bold;"><td style="padding: 5px; border: 1px solid #000; width: 5%; text-align: center;">S No</td><td style="padding: 5px; border: 1px solid #000; width: 16%;">Model</td><td style="padding: 5px; border: 1px solid #000; width: 10%;">Variant</td><td style="padding: 5px; border: 1px solid #000; width: 10%;">Color</td><td style="padding: 5px; border: 1px solid #000; width: 12%;">HSN Number</td><td style="padding: 5px; border: 1px solid #000; width: 17%;">Chassis No</td><td style="padding: 5px; border: 1px solid #000; width: 14%;">Engine No</td><td style="padding: 5px; border: 1px solid #000; width: 16%; text-align: right;">Amount</td></tr>
          <tr><td style="padding: 5px; border: 1px solid #000; text-align: center;">1</td><td style="padding: 5px; border: 1px solid #000;">${d.vehicleModel}</td><td style="padding: 5px; border: 1px solid #000;">${d.variant}</td><td style="padding: 5px; border: 1px solid #000;">${d.color}</td><td style="padding: 5px; border: 1px solid #000;">${d.hsnNumber || '87112029'}</td><td style="padding: 5px; border: 1px solid #000;">${d.chassisNo}</td><td style="padding: 5px; border: 1px solid #000;">${d.engineNo}</td><td style="padding: 5px; border: 1px solid #000; text-align: right;">₹ ${fmt(taxablePrice)}</td></tr>
        </table>
        <table style="width: 100%; margin-bottom: 5px; font-size: 12px; border-collapse: collapse;">
          <tr><td style="padding: 4px; border: 1px solid #000; font-weight: bold; width: 70%;">Taxable Price</td><td style="padding: 4px; border: 1px solid #000; text-align: right; width: 30%;">₹ ${fmt(taxablePrice)}</td></tr>
          <tr><td style="padding: 4px; border: 1px solid #000;">SGST @ 9%</td><td style="padding: 4px; border: 1px solid #000; text-align: right;">₹ ${fmt(sgst)}</td></tr>
          <tr><td style="padding: 4px; border: 1px solid #000;">CGST @ 9%</td><td style="padding: 4px; border: 1px solid #000; text-align: right;">₹ ${fmt(cgst)}</td></tr>
          <tr><td style="padding: 4px; border: 1px solid #000; font-weight: bold;">Ex-Showroom Price</td><td style="padding: 4px; border: 1px solid #000; text-align: right;">₹ ${fmt(invoiceSubTotal)}</td></tr>
          <tr><td style="padding: 4px; border: 1px solid #000;">Invoice Sub Total</td><td style="padding: 4px; border: 1px solid #000; text-align: right;">₹ ${fmt(invoiceSubTotal)}</td></tr>
          <tr><td style="padding: 4px; border: 1px solid #000;">(Round Off)</td><td style="padding: 4px; border: 1px solid #000; text-align: right;">₹ ${fmt(roundOff)}</td></tr>
          <tr><td style="padding: 4px; border: 1px solid #000; font-weight: bold;">Invoice Total</td><td style="padding: 4px; border: 1px solid #000; text-align: right; font-weight: bold;">₹ ${fmt(invoiceTotal)}</td></tr>
        </table>
        <table style="width: 100%; margin-bottom: 5px; font-size: 12px; border-collapse: collapse;">
          <tr><td style="padding: 4px; border: 1px solid #000; font-weight: bold; width: 22%;">Amount in Words</td><td style="padding: 4px; border: 1px solid #000;">: ${amountToWords(invoiceTotal)}</td></tr>
          <tr><td style="padding: 4px; border: 1px solid #000; font-weight: bold;">Remarks</td><td style="padding: 4px; border: 1px solid #000;">:</td></tr>
        </table>
        <table style="width: 100%; margin-bottom: 8px; font-size: 12px; border-collapse: collapse;">
          <tr style="font-weight: bold;"><td style="padding: 4px; border: 1px solid #000; width: 20%;">Battery No. #</td><td style="padding: 4px; border: 1px solid #000; width: 20%;">Book No.#</td><td style="padding: 4px; border: 1px solid #000; width: 20%;">Key No.#</td><td style="padding: 4px; border: 1px solid #000; width: 20%;">CC #</td><td style="padding: 4px; border: 1px solid #000; width: 20%;">Year #</td></tr>
          <tr><td style="padding: 4px; border: 1px solid #000;">${d.batteryNo || 'NA'}</td><td style="padding: 4px; border: 1px solid #000;">NA</td><td style="padding: 4px; border: 1px solid #000;">${d.keyNo || ''}</td><td style="padding: 4px; border: 1px solid #000;">${d.cc || d.variant || ''}</td><td style="padding: 4px; border: 1px solid #000;">${d.year || new Date(invoiceDate).getFullYear()}</td></tr>
        </table>
        <div style="font-size: 8px; margin-bottom: 4px; line-height: 1.2;">
          <div style="font-weight: bold;">Terms &amp; conditions-</div>
          <div>1. E &amp; O.E. 2. Goods once sold will not be returned or exchanged under any circumstances.</div>
          <div>3. The vehicle/documents has been thoroughly inspected,tested and is free of any kind of defect and is upto my satisfaction.</div>
          <div>4. I have also read the warranty terms and conditions as explained in the owner's manual &amp; understand that my warranty claims if any, will beconsidered by the manufacturer only in accordance with the scope and limit of warranty as laid down in the warranty certificate.</div>
          <div>5. All disputes are subjected to the jurisdiction of courts of law at CITY.</div>
          <div>6. I have checked my particulars and are correct to best of my knowledge.</div>
          <div>7. I have received the vehicle in good condition along with tool and first aid kit and other compulsary accesories</div>
          <div>8. Registration and insurance will be done at the owner's risk and liability.</div>
          <div>9. I have understood all the conditions about Colour, Model and Manufacturing Date.</div>
        </div>
        <table style="width: 100%; margin-top: 15px; font-size: 12px; border: none;" cellpadding="0" cellspacing="0">
          <tr><td style="width: 50%; vertical-align: bottom; padding-top: 20px; border: none;"><strong>Customer Signature</strong></td><td style="width: 50%; text-align: right; vertical-align: bottom; border: none;"><div>For V P HONDA</div><div style="margin-top: 15px;"><strong>Authorized Signature</strong></div></td></tr>
        </table>
        <div style="text-align: center; margin-top: 15px; font-weight: bold; font-size: 13px;">THANKS. VISIT AGAIN</div>
      </div>
    `;
}

/** 🆕 सेव हो चुके गाड़ी bill का वही रूप (Invoice पेज से छापने के लिए) — ग्राहक का ब्योरा server `party` में भेजता है */
export function vehicleBillHtml(inv) {
  const p = inv.party || {}, day = v => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(v || '')); return m ? `${m[3]}-${m[2]}-${m[1]}` : String(v || ''); };
  return invoiceHtml({
    customerName: inv.customerName || p.customerName, fatherName: inv.fatherName || p.fatherName, mobileNo: p.phone || p.mobileNo || inv.customerPhone, address: p.address || inv.address, dist: p.district, pinCode: p.pinCode, dob: /^\d{4}-/.test(p.dob || '') ? p.dob.slice(0, 10) : p.dob,
    financerName: inv.financerName || p.financeCompany || p.financerName, vehicleModel: inv.vehicle || p.vehicleModel, variant: inv.variant || p.variant, color: inv.color || p.vehicleColor || p.color, chassisNo: inv.frameNo || p.chassisNo, engineNo: inv.engineNo || p.engineNo,
    keyNo: inv.keyNo || p.keyNo, batteryNo: inv.batteryNo || p.batteryNo, cc: inv.cc || p.variant, year: inv.year || String(p.mfgDate || inv.invoiceDate || '').slice(0, 4), invoiceDate: day(inv.invoiceDate), price: Number(inv.totals?.totalAmount) || Number(p.price) || 0,
  }, inv.invoiceNumber);
}

/** server पर सेव. नंबर किसी और का हो तो error (code 409) */
async function save(d, no, customerId) {
  const s = invoiceSums(d.price), c = (x) => String(x || '').trim();
  const r = await fetch(api('/api/invoices'), {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      invoiceNumber: no, invoiceType: 'vehicle', invoiceDate: d.invoiceDate, source: 'app',
      customerName: c(d.customerName), customerPhone: c(d.mobileNo), customerId: customerId || '', fatherName: c(d.fatherName),
      vehicle: c(d.vehicleModel), color: c(d.color), variant: c(d.variant), regNo: c(d.regNo), frameNo: c(d.chassisNo).toUpperCase(), engineNo: c(d.engineNo).toUpperCase(),
      keyNo: c(d.keyNo), batteryNo: c(d.batteryNo), financerName: c(d.financerName), paymentMode: /^(|cash|0|na|n\/a)$/i.test(c(d.financerName)) ? 'CASH' : 'FINANCE', items: [],
      totals: { subtotal: s.taxablePrice, gstRate: 18, gstAmount: Math.round((s.sgst + s.cgst) * 100) / 100, totalAmount: s.invoiceTotal },
    }),
  });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(out.error || `server ने मना किया (${r.status})`); e.code = r.status; throw e; }
  return out;
}

/**
 * bill सेव करो, फिर PDF. लौटाता है { saved, total, doc, msg }
 * नंबर का टकराव (409) हो तो PDF नहीं बनती — error ऊपर जाता है.
 * net न हो तो PDF बन जाती है और saved:false.
 */
export async function makeVehicleInvoice(d, no, customerId) {
  let doc = null, msg = '';
  try { doc = await save(d, no, customerId); }
  catch (e) { if (e.code) throw e; msg = 'net नहीं था — bill server पर सेव नहीं हुआ. net आने पर एक बार फिर से PDF बनाएँ, तब सेव हो जाएगा.'; }
  const html2pdf = (await import('html2pdf.js')).default;
  await html2pdf().set({
    margin: [8, 8, 8, 8],
    filename: `Invoice_${String(d.customerName || '').replace(/[\\/:*?"<>|]/g, ' ')}_${d.invoiceDate}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true, logging: false },
    jsPDF: { orientation: 'portrait', unit: 'mm', format: 'a4' },
  }).from(invoiceHtml(d, no)).save();
  return { saved: !!doc, doc, msg, total: invoiceSums(d.price).invoiceTotal };
}
