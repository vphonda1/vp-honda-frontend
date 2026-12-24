// utils/receiptDoc.js — 🆕 🧾 पैसे की रसीद का पन्ना (देखना, छापना, PDF, WhatsApp — सब इसी से)
import { htmlToPdf } from './domPdf';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const inr = n => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const rday = d => { const t = new Date(d); if (Number.isNaN(+t)) return '—'; const s = new Date(+t + 330 * 60000).toISOString(); return `${s.slice(8, 10)} ${MON[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}`; };
const HOW = { cash: 'Cash', upi: 'UPI', cheque: 'Cheque', neft: 'Bank (NEFT)', 'bank-transfer': 'Bank Transfer', bank: 'Bank Transfer' };
export const howText = m => HOW[String(m || 'cash').toLowerCase()] || m;
export const forText = r => (r.paymentType === 'emi' ? `EMI${r.installmentLabel ? ` (${r.installmentLabel})` : ''}` : r.paymentType === 'downpayment' ? 'Down Payment' : r.notes || 'Balance Payment');
function words(n) {
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'], b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = x => (x < 20 ? a[x] : `${b[Math.floor(x / 10)]} ${a[x % 10]}`.trim()), out = []; let r = Math.round(Number(n) || 0); if (!r) return 'Zero Rupees Only';
  for (const [d, w] of [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']]) { const q = Math.floor(r / d); if (q) { out.push(`${q > 99 ? words(q).replace(' Rupees Only', '') : two(q)} ${w}`); r %= d; } }
  if (r) out.push(two(r)); return `${out.join(' ')} Rupees Only`;
}
/** सिर्फ़ रसीद का डिब्बा (पेज पर दिखाने के लिए भी यही) */
export const receiptBody = r => {
  const row = (l, v) => (v ? `<tr><td style="padding:5px 0;color:#444">${l}</td><td style="padding:5px 0;text-align:right;font-weight:700">${esc(v)}</td></tr>` : '');
  return `<div style="background:#fff;color:#000;border:2px solid #DC0000;padding:22px;font-family:Arial,sans-serif;font-size:14px;line-height:1.4;max-width:520px;margin:0 auto;box-sizing:border-box">
<div style="text-align:center;border-bottom:2px solid #DC0000;padding-bottom:10px;margin-bottom:12px"><div style="display:inline-block;background:#DC0000;color:#fff;padding:3px 18px;font-size:12px;font-weight:700">PAYMENT RECEIPT</div><div style="font-size:25px;font-weight:700;color:#DC0000;margin-top:6px">V P HONDA</div><div style="font-size:12px;color:#444">Parwaliya Sadak, Bhopal (M.P.) 462030</div><div style="font-size:12px;color:#444">Mob: 9713394738 | GSTIN: 23BCYPD9538B1ZG</div></div>
<table style="width:100%;border-collapse:collapse"><tr><td>No: <b style="color:#DC0000">${esc(r.receiptNumber)}</b></td><td style="text-align:right">Date: <b>${rday(r.receiptDate)}</b></td></tr></table>
<table style="width:100%;border-collapse:collapse;margin:10px 0;border-top:1px solid #999;border-bottom:1px solid #999">${row('Received From', r.customerName)}${row('Mobile', String(r.customerPhone || '').match(/\d{10}/)?.[0] || '')}${row('Vehicle', [r.vehicleModel, r.regNo].filter(Boolean).join(' - '))}${row('Payment For', forText(r))}${row('Financer', r.financer)}${row('Loan A/c', r.loanAccountNo)}${row('Payment Mode', howText(r.paymentMethod))}${row('Note', r.paymentType !== 'other' ? r.notes : '')}${typeof r.balance === 'number' ? row('Balance Due', r.balance > 0 ? inr(r.balance) : 'Nil (Full Paid)') : ''}</table>
<div style="background:#DC0000;color:#fff;text-align:center;padding:12px"><div style="font-size:12px">AMOUNT RECEIVED</div><div style="font-size:29px;font-weight:700">${inr(r.amount)}</div></div>
<div style="font-size:12.5px;margin:10px 0 34px">In Words: <b>${words(r.amount)}</b></div>
<table style="width:100%;border-collapse:collapse;font-size:12px"><tr><td>Customer Signature</td><td style="text-align:right"><b>For V P HONDA</b></td></tr></table></div>`;
};
const nameOf = r => `Receipt_${String(r.receiptNumber || '').replace(/[^\w]+/g, '-')}`;
const page = r => `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(nameOf(r))}</title><style>@page{size:A4;margin:12mm}body{margin:0;padding:24px;background:#fff}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>${receiptBody(r)}</body></html>`;
export function printReceipt(r) {
  const w = window.open('', '_blank'); if (!w) throw new Error('Popup बंद है। browser में इस app के popup चालू करें।');
  w.document.write(page(r)); w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch { /* बंद कर दी */ } }, 350);
}
export async function receiptPdf(r) { return new File([await htmlToPdf(page(r), nameOf(r))], `${nameOf(r)}.pdf`, { type: 'application/pdf' }); }
