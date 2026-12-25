// ════════════════════════════════════════════════════════════════════════════
// utils/paperForms.js — 🖨️ A4 (खड़ा पन्ना) वाले फ़ॉर्म: ख़ाली = छपाई / किताब के लिए, भरा = PDF भेजने के लिए 🆕
// ════════════════════════════════════════════════════════════════════════════
//   sopPaper(key, fs, {report, name, date, targets})  — एक कर्मचारी की दैनिक रिपोर्ट (report न दें तो ख़ाली)
//   teamPaper(day, fs)                                — पूरी टीम का दिन, एक ही पन्ने पर (GET /api/sop/day)
//   salePaper(c, fs)                                  — ग्राहक फ़ॉर्म (c न दें तो ख़ाली)
// fs = अक्षर का नाप. onePage() इसे तब तक छोटा करता है जब तक सब एक ही पन्ने में न आ जाए. PDF हर बार data से बनती है, database में नहीं रखी जाती.
// खाने SOP के utils/sopData.js से आते हैं: वहाँ बदले तो पन्ना भी बदलेगा.
// ════════════════════════════════════════════════════════════════════════════
import { FORMS, CHECKS, ROLES, KEY_ITEMS, money, pct } from './sopData';

const H = 1118;                       // A4 = 794 × 1123
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dmy = d => (/^\d{4}-\d\d-\d\d/.test(String(d || '')) ? String(d).slice(0, 10).split('-').reverse().join('-') : String(d || ''));
const DAYS = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
const dayName = d => (d ? DAYS[new Date(`${d}T12:00:00`).getDay()] : '');
const at = t => (t ? new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '');
const val = (it, v) => (v === undefined || v === null || String(v).trim() === '' ? '' : it.t === 'money' ? money(v) : it.t === 'yn' ? (v === 'yes' ? 'हाँ' : 'नहीं') : v);

// बाईं तरफ़ ज़्यादा जगह: किताब बनते समय सिलाई वहीं होती है
const page = (title, fs, body) => `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=794"><title>${esc(title)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#fff;color:#111827;font:${fs}px/1.3 Arial,"Noto Sans Devanagari",sans-serif}
.pg{width:794px;min-height:${H}px;padding:22px 24px 18px 46px;display:flex;flex-direction:column}
.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #b91c1c;padding-bottom:6px;margin-bottom:.6em}
.hd b{font-size:22px;line-height:1.15;display:block}.hd .t{font-size:15px;font-weight:700;text-align:right}
table{width:100%;border-collapse:collapse;table-layout:fixed}td,th{border:1px solid #6b7280;padding:.28em .5em;text-align:left;vertical-align:middle;overflow-wrap:anywhere}
th{background:#e5e7eb;font-weight:700}.h{background:#1e1b4b;color:#fff;font-weight:700;padding:.28em .6em;margin-top:.6em}
.l{color:#374151}.v{font-weight:700}.c{display:inline-block;width:1.05em;height:1.05em;border:1px solid #374151;text-align:center;line-height:1;font-weight:700;margin-right:.4em}
.sg{display:flex;justify-content:space-between;gap:26px;padding-top:34px}.sg div{flex:1;border-top:1px solid #374151;text-align:center;padding-top:3px}
.s{color:#4b5563;font-size:.86em}@media print{@page{size:A4 portrait;margin:0}}</style></head><body><div class="pg">${body}</div></body></html>`;
const head = (t, right = '') => `<div class="hd"><div><b>V P HONDA</b><div class="s">नरसिंहगढ़ रोड, परवलिया सड़क, भोपाल &nbsp; 9713394738</div></div><div class="t">${t}${right ? `<div style="font-weight:400;font-size:12px">${right}</div>` : ''}</div></div>`;
const sign = (...l) => `<div class="sg">${l.map(x => `<div>${x}</div>`).join('')}</div>`;
const tick = on => `<span class="c">${on ? '✓' : '&nbsp;'}</span>`;

/** 📋 एक कर्मचारी की दैनिक रिपोर्ट */
export function sopPaper(key, fs = 13, { report = null, name = '', date = '', targets = {} } = {}) {
  const f = FORMS[key], ck = CHECKS[key] || { open: [], close: [] }, d = report?.data || {}, day = date || report?.date || '', full = !!report;
  const list = (t, l) => `<td style="vertical-align:top;padding:.4em .6em"><b>${t}</b>${l.map(c => `<div style="display:flex;margin-top:.35em"><span>${tick(d.checks?.[c.k])}</span><span>${esc(c.l)}</span></div>`).join('')}</td>`;
  const rows = f.items.map((it, i) => {
    const x = d.items?.[it.k] || {}, v = val(it, x.v), tg = targets[it.k], p = full && tg ? pct(x.v, tg) : null, h = full ? '' : `height:${it.t === 'text' ? 40 : 29}px`;
    const l = `<td style="${h};text-align:center">${i + 1}</td><td class="l">${esc(it.l)}</td>`;
    return it.t === 'text' ? `<tr>${l}<td colspan="2" class="v">${esc(v)}</td></tr>` : `<tr>${l}<td class="v">${esc(v)}${p !== null ? ` <span class="s">(${p}%)</span>` : !full && it.t === 'yn' ? `<span style="font-weight:400">${tick(0)}हाँ &nbsp; ${tick(0)}नहीं</span>` : ''}</td><td>${esc(x.note)}</td></tr>`;
  }).join('');
  return page(`VP_Honda_${key}`, fs, `${head(esc(f.title), 'SOP दैनिक कार्य फ़ॉर्म')}
<table><tr><td style="width:46%">नाम: <b>${esc(name)}</b></td><td style="width:32%">तारीख़: <b>${dmy(day)}</b>${day ? ` ${dayName(day)}` : ''}</td><td>${full ? `जमा: <b>${report.status === 'submitted' ? at(report.submittedAt) : 'अधूरी'}</b>` : 'समय:'}</td></tr></table>
<table style="margin-top:.6em"><tr>${list('दिन की शुरुआत', ck.open)}${list('दिन का अंत', ck.close)}</tr></table>
<table style="margin-top:.6em"><colgroup><col style="width:5%"><col style="width:37%"><col style="width:19%"><col></colgroup><tr><th>क्र.</th><th>काम</th><th>आज का आँकड़ा</th><th>टिप्पणी या कारण</th></tr>${rows}</table>
<div style="border:1px solid #6b7280;margin-top:.6em;padding:.4em .6em;flex:1;min-height:${full ? 40 : 90}px"><b>आज का पूरा काम, ख़ास बात या समस्या</b><div>${esc(d.extra?.work)}</div></div>
${full && (report.smCheck || report.review) ? `<table style="margin-top:.6em">${report.smCheck ? `<tr><td style="width:30%">सर्विस मैनेजर की जाँच</td><td><b>${esc(report.smCheck.by)}</b> ${esc(report.smCheck.note)}</td></tr>` : ''}${report.review ? `<tr><td style="width:30%">मालिक की समीक्षा</td><td><b>${report.review.rating ? `${report.review.rating}/5` : 'जाँची'}</b> ${esc(report.review.note)}</td></tr>` : ''}</table>` : ''}
${sign('कर्मचारी के हस्ताक्षर', ...(key === 'mechanic' ? ['सर्विस मैनेजर'] : []), 'मालिक के हस्ताक्षर')}`);
}

/** 👥 पूरी टीम का दिन एक पन्ने पर */
export function teamPaper(day, fs = 12) {
  const T = day.team || [], sent = T.filter(s => s.reports.some(r => r.status === 'submitted')), here = T.filter(s => s.attendance?.in);
  const one = s => {
    const r = s.reports.find(x => x.formKey === s.role) || s.reports[0], k = r?.formKey || s.role, f = FORMS[k], d = r?.data || {}, ck = CHECKS[k] || { open: [], close: [] }, all = [...ck.open, ...ck.close], not = all.filter(c => !d.checks?.[c.k]), tg = day.targets?.[k] || {}, a = s.attendance;
    const nums = (f?.items || []).filter(i => i.t !== 'text' && val(i, d.items?.[i.k]?.v) !== ''), text = (f?.items || []).filter(i => i.t === 'text' && val(i, d.items?.[i.k]?.v) !== ''), main = new Set(KEY_ITEMS[k] || []);
    const cell = i => { const x = d.items[i.k], p = tg[i.k] ? pct(x.v, tg[i.k]) : null; return `<td style="width:25%;padding:.2em .4em"><span class="s">${esc(i.l)}</span> <b${main.has(i.k) ? ' style="color:#1d4ed8"' : ''}>${esc(val(i, x.v))}</b>${p !== null ? ` <span class="s">${p}%</span>` : ''}${x.note ? `<div class="s">${esc(x.note)}</div>` : ''}</td>`; };
    const grid = []; for (let i = 0; i < nums.length; i += 4) { const g = nums.slice(i, i + 4); grid.push(`<tr>${g.map(cell).join('')}${'<td></td>'.repeat(4 - g.length)}</tr>`); }
    const done = s.tasks.filter(t => t.status === 'completed'), left = s.tasks.filter(t => t.status !== 'completed'), ok = r?.status === 'submitted';
    return `<div style="border:1px solid #6b7280;margin-top:.6em"><div style="background:#eef2f7;padding:.3em .6em;display:flex;justify-content:space-between;gap:8px"><span><b>${esc(s.name)}</b> &nbsp;${esc(ROLES[k]?.label || s.position)}</span><span>${a?.in ? `आए ${esc(String(a.in).slice(0, 5))}${a.out ? `, गए ${esc(String(a.out).slice(0, 5))}` : ''}${a.late ? ' (देर)' : ''}` : 'हाज़िरी नहीं'} &nbsp; <b style="color:${ok ? '#166534' : '#b91c1c'}">${ok ? `रिपोर्ट जमा ${at(r.submittedAt)}` : r ? 'रिपोर्ट अधूरी' : 'रिपोर्ट नहीं भरी'}</b></span></div>
${grid.length ? `<table>${grid.join('')}</table>` : ''}<div style="padding:.3em .6em">${text.map(i => `<div><span class="s">${esc(i.l)}:</span> ${esc(d.items[i.k].v)}</div>`).join('')}${d.extra?.work ? `<div><b>काम:</b> ${esc(d.extra.work)}</div>` : ''}${r ? `<div>चेकलिस्ट <b>${all.length - not.length}/${all.length}</b>${not.length ? ` <span style="color:#b91c1c">नहीं हुआ: ${not.map(c => esc(c.l.split(/[;,]/)[0])).join(', ')}</span>` : ''}</div>` : ''}${s.tasks.length ? `<div>दिए हुए काम: <b>${done.length} पूरे</b>${left.length ? `, <span style="color:#b91c1c">बाक़ी: ${left.map(t => esc(t.title)).join(', ')}</span>` : ''}</div>` : ''}${s.feedback.map(x => `<div>बात: ${esc(x.text)}</div>`).join('')}</div></div>`;
  };
  return page('VP_Honda_Team', fs, `${head('पूरी टीम का दिन', `${dmy(day.date)} ${dayName(day.date)}`)}
<table><tr><td>कर्मचारी: <b>${T.length}</b></td><td>हाज़िर: <b>${here.length}</b></td><td>रिपोर्ट जमा: <b>${sent.length}</b></td><td>रिपोर्ट बाक़ी: <b>${T.length - sent.length}</b></td></tr></table>
${T.map(one).join('')}<div style="flex:1"></div>${sign('मालिक के हस्ताक्षर')}`);
}

/** 🏍️ ग्राहक फ़ॉर्म. c = GET /api/entry/sale/:id */
export function salePaper(c = null, fs = 13) {
  const x = c || {}, ph = String(x.phone || '').match(/\d{10}/g) || [], h = c ? 27 : 35, n = v => (Number(v) ? Number(v).toLocaleString('en-IN') : ''), cash = /^cash$/i.test(String(x.financeCompany || '').trim());
  const WHO = { self: 'ख़ुद का', nom: 'नॉमिनी का', fam: 'परिवार का', other: 'कोई और' };
  const row = (...p) => `<tr>${p.map(([l, v, span]) => `<td class="l" style="height:${h}px">${l}</td><td class="v"${span ? ` colspan="${span}"` : ''}>${esc(v)}</td>`).join('')}</tr>`;
  const T = r => `<table><colgroup><col style="width:19%"><col style="width:31%"><col style="width:19%"><col style="width:31%"></colgroup>${r.join('')}</table>`, S = t => `<div class="h">${t}</div>`;
  const road = (Number(x.price) || 0) + (Number(x.insurance) || 0) + (Number(x.rto) || 0);
  return page('VP_Honda_Customer_Form', fs, `${head('ग्राहक फ़ॉर्म', 'नई गाड़ी की बिक्री')}
${T([row(['S No', x.sNo], ['बिक्री की तारीख़', dmy(x.invoiceDate)])])}
${S('1. गाड़ी')}${T([row(['मॉडल', [x.vehicleModel, x.variant].filter(Boolean).join(' ')], ['रंग', x.vehicleColor]), row(['चेसिस नंबर', x.chassisNo], ['इंजन नंबर', x.engineNo]), row(['Key नंबर', x.keyNo], ['Battery नंबर', x.batteryNo]), row(['निर्माण की तारीख़', dmy(x.mfgDate)], ['गाड़ी नंबर', x.registrationNo])])}
${S('2. ग्राहक')}${T([row(['ग्राहक का नाम *', x.customerName, 3]), row(['पिता या पति का नाम', x.fatherName, 3]), row(['मोबाइल *', ph[0]], ['ईमेल *', x.email]), row(['दूसरा मोबाइल', ph[1]], ['किसका है', ph[1] ? [WHO[x.phone2Who], x.phone2Rel].filter(Boolean).join(', ') : '']), row(['उनका नाम', ph[1] ? x.phone2Name || (x.phone2Who === 'self' ? x.customerName : '') : '', 3]), row(['पता', x.address, 3]), row(['ज़िला', x.district], ['पिन कोड', x.pinCode]), row(['जन्म तारीख़', dmy(x.dob)], ['आधार नंबर', x.aadhar]), row(['PAN', x.pan], ['नॉमिनी का मोबाइल', x.nomineePhone]), row(['नॉमिनी, रिश्ता, जन्म तारीख़', x.nomineeName, 3])])}
${S('3. पैसा (रुपये)')}${T([row(['Ex-Showroom', n(x.price)], ['Insurance', n(x.insurance)]), row(['RTO', n(x.rto)], ['On-road कुल', n(road)]), row([cash ? 'नकद मिला' : 'डाउन पेमेंट', n(x.downPay)], ['पुरानी गाड़ी के', n(x.oldVehAmt)]), row(['फ़ाइनेंस कंपनी', x.financeCompany], ['फ़ाइनेंस से', n(x.disburse)]), row(['ग्राहक पर बाक़ी', n(x.dueAmount)], ['कब देगा', dmy(x.dueDate)])])}
${S('4. बीमा और सामान')}${T([row(['बीमा कंपनी', x.insCo], ['बीमे की तारीख़', dmy(x.insDate)]), row(['Policy नंबर', x.insNo], ['गिफ़्ट', x.gift]), row(['एक्सेसरीज', (x.acc || []).map(a => `${a.name}${a.qty > 1 ? ` x${a.qty}` : ''}`).join(', '), 3])])}
<div style="flex:1"></div>${sign('ग्राहक के हस्ताक्षर', 'सेल्स स्टाफ़', 'V P HONDA')}`);
}

/** अक्षर उतने छोटे कि सब एक ही A4 पन्ने में आए. make = fs => html */
export function onePage(make, from = 13) {
  const box = document.createElement('iframe'); box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:fixed;left:-3000px;top:0;width:794px;height:1123px;border:0;visibility:hidden'; document.body.appendChild(box);
  try {
    let doc = '';
    for (let fs = from; fs >= 6; fs -= .5) { doc = make(fs); const D = box.contentDocument; D.open(); D.write(doc); D.close(); if (D.querySelector('.pg').getBoundingClientRect().height <= 1123) break; }
    return doc;
  } finally { box.remove(); }
}
