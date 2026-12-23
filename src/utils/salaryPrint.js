// ════════════════════════════════════════════════════════════════════════════
// utils/salaryPrint.js — 🧾 सैलरी पर्ची और 📄 Form 16 / Form 130 (प्रिंट / PDF) 🆕
//   मालिक का सैलरी पेज और स्टाफ़ का अपना login — दोनों यही पर्ची बनाते हैं.
//   (पहले Staff पेज की पर्ची का हिसाब अलग था और उस पर महीने का नाम भी ग़लत छपता था)
//   हिसाब: utils/salaryLedger.js
// ════════════════════════════════════════════════════════════════════════════
import { yearSummary, fmtD, fmtFull, fmtMonth, fmtRange, STD_DEDUCTION } from './salaryLedger';

const SHOP = { name: 'VP HONDA', sub: 'Authorised Honda Two-Wheeler Dealer', addr: 'Narsinghgarh Road, Parwaliya Sadak, Bhopal (M.P.)' };
const TYPE_LABEL = { salary: 'वेतन', advance: 'एडवांस', incentive: 'इंसेंटिव', bonus: 'बोनस', insurance: 'Insurance', deduction: 'जुर्माना', tds: 'TDS',
  deposit: 'सिक्योरिटी जमा दी', deposit_back: 'जमा वापस मिली', deposit_adjust: 'जमा से किराया काटा' };
const RENT_LABEL = { ...TYPE_LABEL, salary: 'किराया दिया', bonus: 'बिल/बक़ाया जोड़ा', deduction: 'छूट', advance: 'एडवांस किराया' };
export const labelOf = (t, e) => (e?.type === 'rent' ? RENT_LABEL : TYPE_LABEL)[t] || t;

// रक़म शब्दों में — बैंक और दफ़्तर पर्ची में यही माँगते हैं
const ONES = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten',
  'Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
const TENS = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];

function twoDigit(n) {
  if (n < 20) return ONES[n];
  return (TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '')).trim();
}

/** भारतीय गिनती में — लाख, हज़ार, सौ */
export function amountInWords(num) {
  let n = Math.round(Math.abs(Number(num) || 0));
  if (n === 0) return 'Zero rupees only';
  const parts = [];
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh  = Math.floor(n / 100000);   n %= 100000;
  const thou  = Math.floor(n / 1000);     n %= 1000;
  const hund  = Math.floor(n / 100);      n %= 100;
  if (crore) parts.push(twoDigit(crore) + ' Crore');
  if (lakh)  parts.push(twoDigit(lakh) + ' Lakh');
  if (thou)  parts.push(twoDigit(thou) + ' Thousand');
  if (hund)  parts.push(ONES[hund] + ' Hundred');
  if (n)     parts.push(twoDigit(n));
  return parts.join(' ') + ' rupees only';
}

export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const inr = n => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
export function openPrint(title, body) {
  const w = window.open('', '_blank');
  if (!w) { alert('Pop-up रुका हुआ है — इस साइट के लिए pop-up चालू करें।'); return; }
  w.document.write(`<!DOCTYPE html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>body{font-family:'Noto Sans Devanagari','Segoe UI',Arial,sans-serif;color:#0f172a;margin:0;padding:18px;font-size:13px}
.h{border-bottom:3px solid #DC0000;padding-bottom:8px;margin-bottom:10px}.h b{font-size:20px;color:#DC0000}
table{width:100%;border-collapse:collapse;margin:6px 0}td,th{border:1px solid #cbd5e1;padding:5px 7px;text-align:left}th{background:#f1f5f9}
.r{text-align:right}.tot td{font-weight:800;background:#f8fafc}.note{font-size:11px;color:#475569;margin-top:10px;line-height:1.5}
.sig{display:flex;justify-content:space-between;margin-top:40px}.sig div{border-top:1px solid #0f172a;padding-top:4px;width:40%;text-align:center}
.btn{position:fixed;top:10px;right:10px;padding:8px 14px;background:#16a34a;color:#fff;border:0;border-radius:8px;font-weight:800}
.sm{font-size:10.5px}.sm td,.sm th{padding:4px 3px}@media print{.btn{display:none}body{padding:0}.sm{font-size:11.5px}}</style></head><body>
<button class="btn" onclick="window.print()">🖨️ प्रिंट / PDF</button>${body}</body></html>`);
  w.document.close();
}
export const header = (title) => `<div class="h"><b>${SHOP.name}</b><div>${SHOP.sub}</div><div style="font-size:12px;color:#475569">${SHOP.addr}</div>
<div style="margin-top:6px;font-size:16px;font-weight:800">${esc(title)}</div></div>`;
const empTable = (L, st, extra = '') => `<table><tr><td>नाम</td><td><b>${esc(L.e.name)}</b></td><td>पद</td><td>${esc(st?.position || '—')}</td></tr>
<tr><td>काम शुरू</td><td>${fmtFull(L.e.startDate)}</td><td>मोबाइल</td><td>${esc(st?.phone || L.e.phone || '—')}</td></tr>
${extra}</table>`;

export function printSlip(L, m, st) {
  const isStaff = L.e.type !== 'rent';
  const S = L.e.structure || {};
  const t = L.totals;
  const cutOn = m.rulesOn || m.overridden || m.absent > 0 || m.penCount > 0;     // हाज़िरी / छुट्टी से कटौती इस महीने लागू है?
  const bal = v => (v >= 0 ? inr(v) : `${inr(-v)} ज़्यादा दिया`);
  const c = m.comp || { basic: m.base, da: 0, hra: 0, other: 0 };
  const earn = [[`${isStaff ? 'Basic' : 'किराया'}${m.partial ? ` (${m.active}/${m.dim} दिन)` : ''}`, c.basic]];
  if (c.da) earn.push(['DA (महँगाई भत्ता)', c.da]);
  if (c.hra) earn.push(['HRA (मकान भत्ता)', c.hra]);
  if (c.other) earn.push(['अन्य भत्ता', c.other]);
  if (m.incentive) earn.push(['इंसेंटिव', m.incentive]);
  if (m.bonus) earn.push([isStaff ? 'बोनस' : 'बिल / बक़ाया', m.bonus]);
  const ded = [];
  if (m.absentCut) ded.push([`छुट्टी (LOP) ${m.absent} दिन`, m.absentCut]);
  if (m.lateCut) ded.push([`देरी ${m.lateCount} बार`, m.lateCut]);
  if (m.penCut) ded.push([`बिना मंज़ूरी छुट्टी ${m.penCount} दिन — जुर्माना`, m.penCut]);
  if (m.pf) ded.push(['PF (कर्मचारी 12%)', m.pf]);
  if (m.esi) ded.push(['ESI (0.75%)', m.esi]);
  if (m.pt) ded.push(['व्यवसाय कर (PT)', m.pt]);
  if (m.insurance) ded.push(['Insurance', m.insurance]);
  if (m.fine) ded.push([isStaff ? 'जुर्माना / नुकसान' : 'छूट', m.fine]);
  const n = Math.max(earn.length, ded.length, 1);
  let rows = '';
  for (let i = 0; i < n; i++) rows += `<tr><td>${esc(earn[i]?.[0] || '')}</td><td class="r">${earn[i] ? inr(earn[i][1]) : ''}</td><td>${esc(ded[i]?.[0] || '')}</td><td class="r">${ded[i] ? inr(ded[i][1]) : ''}</td></tr>`;
  const gross = earn.reduce((t, x) => t + x[1], 0), dsum = ded.reduce((t, x) => t + x[1], 0);
  const payRows = m.items.map(p => `<tr><td>${fmtFull(p.day)}</td><td>${esc(labelOf(p.type, L.e))}</td><td>${esc(p.paymentMode || 'CASH')}</td><td class="r">${inr(p.amount)}</td></tr>`).join('') || `<tr><td colspan="4">${fmtRange(m)} में कोई भुगतान नहीं</td></tr>`;
  const ids = `<tr><td>PAN</td><td>${esc(S.pan || st?.panNo || '—')}</td><td>UAN</td><td>${esc(S.uan || '—')}</td></tr><tr><td>बैंक खाता</td><td>${esc(st?.bankAccount || '—')}</td><td>IFSC</td><td>${esc(st?.ifscCode || '—')}</td></tr>`;
  const body = `${header(`${isStaff ? 'सैलरी पर्ची (Pay Slip)' : 'किराया पर्ची'} — ${fmtRange(m)}`)}
${m.running ? `<div class="note" style="font-size:12px;margin:0 0 6px">⏳ महीना अभी चल रहा है — नीचे ${fmtFull(m.end)} तक पूरे महीने का हिसाब है।</div>` : ''}
${empTable(L, st, isStaff ? ids : '')}
${isStaff ? `<table><tr><th>तारीख़</th><th>कुल दिन</th><th>काम के दिन (रविवार छोड़कर)</th><th>हाज़िरी लगी</th><th>छुट्टी कटी</th><th>देरी कटी</th></tr>
<tr><td>${fmtRange(m)}</td><td>${m.active}</td><td>${m.workMonth}${m.running ? ` (${fmtD(t.todayTo)} तक ${m.elapsed})` : ''}</td><td>${m.present}${m.half ? ` (${m.half} आधे)` : ''}</td><td>${cutOn ? `${m.absent} दिन` : 'लागू नहीं'}</td><td>${cutOn ? `${m.lateCount} बार` : 'लागू नहीं'}</td></tr></table>` : ''}
<table><tr><th>कमाई (Earnings)</th><th class="r">₹</th><th>कटौती (Deductions)</th><th class="r">₹</th></tr>${rows}
<tr class="tot"><td>कुल कमाई</td><td class="r">${inr(gross)}</td><td>कुल कटौती</td><td class="r">${inr(dsum)}</td></tr>
<tr class="tot"><td colspan="3">👉 ${fmtRange(m)} का ${isStaff ? 'शुद्ध वेतन (Net Pay)' : 'किराया'}</td><td class="r">${inr(m.earned)}</td></tr>
<tr><td colspan="4">शब्दों में: <b>${esc(amountInWords(Math.max(0, m.earned)))}</b></td></tr></table>
${m.pfEr || m.esiEr ? `<div class="note">आपके नाम जमा — नियोक्ता (employer) का हिस्सा: ${m.pfEr ? `PF ${inr(m.pfEr)}` : ''}${m.pfEr && m.esiEr ? ' · ' : ''}${m.esiEr ? `ESI ${inr(m.esiEr)}` : ''} (वेतन से नहीं कटा)</div>` : ''}
<table><tr><th>भुगतान की तारीख़</th><th>प्रकार</th><th>तरीका</th><th class="r">रक़म</th></tr>${payRows}</table>
<table><tr><th colspan="2">लेन-देन का हिसाब (तारीख़ के साथ)</th></tr>
<tr><td>${fmtFull(m.start)} से पहले का ${m.opening >= 0 ? 'बाक़ी' : '— पहले ही ज़्यादा दिया (घटेगा)'}</td><td class="r">${m.opening >= 0 ? inr(m.opening) : `− ${inr(-m.opening)}`}</td></tr>
<tr><td>+ ${fmtRange(m)} का ${isStaff ? 'वेतन' : 'किराया'}</td><td class="r">${inr(m.earned)}</td></tr>
<tr><td>− ${fmtRange(m)} में दिया</td><td class="r">${inr(m.paid)}</td></tr>
<tr class="tot"><td>👉 ${fmtFull(m.end)} तक ${m.closing >= 0 ? 'देना है' : 'ज़्यादा दिया (आगे कटेगा)'}</td><td class="r">${inr(Math.abs(m.closing))}</td></tr>
${m.running ? `<tr><td>आज ${fmtFull(t.todayTo)} तक (${m.daysTill} दिन का ${inr(m.earnedTill)} बना)</td><td class="r">${bal(t.dueToday)}${t.dueToday >= 0 ? ' देना' : ''}</td></tr>` : ''}</table>
<div class="note">${isStaff ? (cutOn ? `रविवार पैसे वाली छुट्टी है। छुट्टी की कटौती = मासिक वेतन ÷ काम के दिन (${m.workMonth}) × छुट्टी के दिन। ${m.leavePaid ? `मंज़ूर छुट्टी ${m.leavePaid} दिन — वेतन नहीं कटा। ` : ''}${m.penCut ? `बिना मंज़ूरी छुट्टी पर हर दिन ₹${L.leavePenalty} जुर्माना। ` : ''}` : 'इस महीने हाज़िरी से कोई कटौती नहीं की गई। ') : ''}कंप्यूटर से बनी पर्ची।</div>
<div class="sig"><div>${isStaff ? 'कर्मचारी' : 'मकान-मालिक'} के हस्ताक्षर</div><div>${SHOP.name} (अधिकृत हस्ताक्षर)</div></div>`;
  openPrint(`Salary Slip ${L.e.name} ${m.mk}`, body);
}

export function printForm16(L, st, fyStart) {
  const Y = yearSummary(L, fyStart);
  const S = L.e.structure || {};
  const rows = Y.keys.map((mk, i) => {
    const m = Y.rows[i];
    if (!m) return `<tr><td>${fmtMonth(mk)}</td><td colspan="7" style="color:#94a3b8">${Y.to && `${mk}-01` > Y.to && Y.partialYear ? 'अभी बाक़ी' : '—'}</td></tr>`;
    const c = m.comp || {};
    return `<tr><td>${fmtMonth(mk)}</td><td class="r">${inr(c.basic)}</td><td class="r">${inr((c.da || 0) + (c.hra || 0) + (c.other || 0))}</td><td class="r">${inr(m.incentive + m.bonus)}</td><td class="r">${inr(m.base - m.fixed)}</td><td class="r">${inr(m.gross)}</td><td class="r">${inr(m.pf + m.esi + m.pt)}</td><td class="r">${inr(m.tds)}</td></tr>`;
  }).join('');
  const tx = Y.tax;
  const body = `${header(`वार्षिक वेतन विवरण — ${Y.formName}${fyStart >= 2026 ? ' (पुराना नाम Form 16)' : ''} के ${Y.part} जैसा · ${Y.yearWord} ${Y.label}`)}
<div style="margin:0 0 6px"><b>अवधि:</b> ${fmtFull(Y.from)} से ${fmtFull(Y.to)}${Y.partialYear ? ` — <b style="color:#b45309">साल अधूरा (31 मार्च ${fyStart + 1} को पूरा होगा), यह अब तक का विवरण है</b>` : ''}</div>
${empTable(L, st, `<tr><td>PAN</td><td>${esc(S.pan || st?.panNo || '—')}</td><td>UAN</td><td>${esc(S.uan || '—')}</td></tr><tr><td>Employer</td><td>${SHOP.name}</td><td>TAN</td><td>__________</td></tr>`)}
<table class="sm"><tr><th>महीना</th><th class="r">Basic</th><th class="r">DA + HRA + भत्ते</th><th class="r">इंसेंटिव / बोनस</th><th class="r">छुट्टी कटौती</th><th class="r">कुल वेतन</th><th class="r">PF / ESI / PT</th><th class="r">TDS</th></tr>${rows}
<tr class="tot"><td>कुल</td><td class="r">${inr(Y.basic)}</td><td class="r">${inr(Y.da + Y.hra + Y.other)}</td><td class="r">${inr(Y.incentive)}</td><td class="r">${inr(Y.lop)}</td><td class="r">${inr(Y.gross)}</td><td class="r">${inr(Y.pf + Y.esi + Y.pt)}</td><td class="r">${inr(Y.tds)}</td></tr></table>
<table><tr><th colspan="2">टैक्स का हिसाब — नई कर-व्यवस्था (default)</th></tr>
<tr><td>1. वेतन${fyStart >= 2026 ? '' : ' — Section 17(1)'}: Basic ${inr(Y.basic)}${Y.da ? `, DA ${inr(Y.da)}` : ''}${Y.hra ? `, HRA ${inr(Y.hra)}` : ''}${Y.other ? `, भत्ते ${inr(Y.other)}` : ''}${Y.incentive ? `, इंसेंटिव/बोनस ${inr(Y.incentive)}` : ''}${Y.lop ? `, घटा छुट्टी ${inr(Y.lop)}` : ''}</td><td class="r">${inr(Y.gross)}</td></tr>
<tr><td>2. मानक कटौती (Standard Deduction${fyStart >= 2026 ? ' — Section 19(1)' : ' — Section 16(ia)'})</td><td class="r">− ${inr(Math.min(STD_DEDUCTION, Y.gross))}</td></tr>
<tr><td>3. कर-योग्य वेतन आय</td><td class="r">${inr(Y.taxable)}</td></tr>
<tr><td>4. स्लैब से टैक्स</td><td class="r">${inr(tx.tax)}</td></tr>
<tr><td>5. छूट / Rebate${fyStart >= 2026 ? '' : ' (87A)'}, marginal relief सहित</td><td class="r">− ${inr(tx.rebate)}</td></tr>
<tr><td>6. स्वास्थ्य व शिक्षा सेस 4%</td><td class="r">${inr(tx.cess)}</td></tr>
<tr class="tot"><td>7. कुल देय टैक्स</td><td class="r">${inr(tx.total)}</td></tr>
<tr><td>8. वेतन से काटा TDS</td><td class="r">${inr(Y.tds)}</td></tr>
<tr class="tot"><td>9. ${tx.total - Y.tds >= 0 ? 'बाक़ी टैक्स' : 'ज़्यादा कटा (रिफ़ंड)'}</td><td class="r">${inr(Math.abs(tx.total - Y.tds))}</td></tr></table>
${Y.pf || Y.esi || Y.pt ? `<table><tr><th colspan="2">जानकारी: वेतन से कटी सरकारी रक़म (नई व्यवस्था में इन पर टैक्स छूट नहीं)</th></tr>
${Y.pf ? `<tr><td>PF — कर्मचारी का हिस्सा (नियोक्ता ने भी ${inr(Y.pfEr)} जमा किया)</td><td class="r">${inr(Y.pf)}</td></tr>` : ''}${Y.esi ? `<tr><td>ESI</td><td class="r">${inr(Y.esi)}</td></tr>` : ''}${Y.pt ? `<tr><td>व्यवसाय कर (PT)</td><td class="r">${inr(Y.pt)}</td></tr>` : ''}</table>` : ''}
<div class="note">• यह app में दर्ज वेतन-ढाँचे, हाज़िरी और भुगतान से बना विवरण है, सरकारी प्रमाणपत्र नहीं। ${fyStart >= 2026 ? 'Tax Year 2026-27 से Form 16 की जगह Form 130 है (Income-tax Act, 2025 — Section 395)।' : 'वित्त-वर्ष 2025-26 तक यह Form 16 कहलाता है।'}<br>
• असली ${Y.formName} तभी ज़रूरी है जब वेतन से TDS काटा गया हो; उसका Part A (TDS जमा का ब्योरा) TRACES पोर्टल से ही निकलता है — CA से मिलाएँ।<br>
• टैक्स नई कर-व्यवस्था, मानक कटौती ₹75,000 और ₹12 लाख तक की छूट मानकर; पुरानी व्यवस्था (HRA छूट आदि) और दूसरी आय नहीं गिनी।</div>
<div class="sig"><div>कर्मचारी के हस्ताक्षर</div><div>${SHOP.name} (अधिकृत हस्ताक्षर)</div></div>`;
  openPrint(`${Y.formName} ${L.e.name} ${Y.label}`, body);
}
