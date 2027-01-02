// ════════════════════════════════════════════════════════════════════════════
// utils/paperForms.js — 🖨️ A4 (खड़ा पन्ना) वाले फ़ॉर्म: ख़ाली = छपाई / किताब के लिए, भरा = PDF भेजने के लिए 🆕
// ════════════════════════════════════════════════════════════════════════════
//   sopPaper(key, fs, {report, name, date, targets})  — एक कर्मचारी की दैनिक रिपोर्ट (report न दें तो ख़ाली)
//   teamPaper(day, fs)                                — पूरी टीम का दिन, एक ही पन्ने पर (GET /api/sop/day)
//   intimPaper(c, fs)                                 — 📝 Intimation (Excel की Intimation sheet, खड़े A4 पन्ने पर)
//   sopAllPaper(fs) = पाँचों SOP एक पन्ने पर (ख़ाली) · gatePaper(g, fs) = गेट पास, दो कॉपी
//   salePaper(c, fs)                                  — ग्राहक फ़ॉर्म (c न दें तो ख़ाली)
// fs = अक्षर का नाप. onePage() इसे तब तक छोटा करता है जब तक सब एक ही पन्ने में न आ जाए. PDF हर बार data से बनती है, database में नहीं रखी जाती.
// खाने SOP के utils/sopData.js से आते हैं: वहाँ बदले तो पन्ना भी बदलेगा.
// ════════════════════════════════════════════════════════════════════════════
import { FORMS, CHECKS, ROLES, ROLE_KEYS, KEY_ITEMS, FEEL, YN, monthLabel, money, pct } from './sopData';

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
/** 🆕 ख़ुद के जोड़े काम + हाँ/ठीक/नहीं */
const more = d => (d.free || []).map(x => `<div><b>${esc(x.l)}</b>${x.v ? `: ${esc(x.v)}` : ''}${x.st ? ` (${YN[x.st][1]})` : ''}</div>`).join('') + (FEEL.some(([k]) => d.feel?.[k]) ? `<div class="s">${FEEL.filter(([k]) => d.feel?.[k]).map(([k, l]) => `${l}: <b>${YN[d.feel[k]][1]}</b>`).join(' &nbsp; ')}</div>` : '');
const head = (t, right = '') => `<div class="hd"><div><b>V P HONDA</b><div class="s">नरसिंहगढ़ रोड, परवलिया सड़क, भोपाल &nbsp; 9713394738</div></div><div class="t">${t}${right ? `<div style="font-weight:400;font-size:12px">${right}</div>` : ''}</div></div>`;
const sign = (...l) => `<div class="sg">${l.map(x => `<div>${x}</div>`).join('')}</div>`;
// टिक वाला डिब्बा तस्वीर से: PDF में ✓ अक्षर अपने पीछे डिब्बे की लाइन मिटा देता है
const YES = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24"><rect width="24" height="24" fill="#fff"/><path d="M1 1h22v22H1z" fill="none" stroke="#374151" stroke-width="2"/><path d="M5 12.5l5 5L19 7" fill="none" stroke="#111827" stroke-width="3.6"/></svg>')}`;
const tick = on => (on ? `<img src="${YES}" alt="✓" style="width:1.05em;height:1.05em;margin-right:.4em;vertical-align:-.15em">` : '<span class="c">&nbsp;</span>');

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
<div style="border:1px solid #6b7280;margin-top:.6em;padding:.4em .6em;flex:1;min-height:${full ? 40 : 90}px"><b>आज का पूरा काम, ख़ास बात या समस्या</b><div>${esc(d.extra?.work)}</div>${more(d)}</div>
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
${grid.length ? `<table>${grid.join('')}</table>` : ''}<div style="padding:.3em .6em">${text.map(i => `<div><span class="s">${esc(i.l)}:</span> ${esc(d.items[i.k].v)}</div>`).join('')}${d.extra?.work ? `<div><b>काम:</b> ${esc(d.extra.work)}</div>` : ''}${more(d)}${r ? `<div>चेकलिस्ट <b>${all.length - not.length}/${all.length}</b>${not.length ? ` <span style="color:#b91c1c">नहीं हुआ: ${not.map(c => esc(c.l.split(/[;,]/)[0])).join(', ')}</span>` : ''}</div>` : ''}${s.tasks.length ? `<div>दिए हुए काम: <b>${done.length} पूरे</b>${left.length ? `, <span style="color:#b91c1c">बाक़ी: ${left.map(t => esc(t.title)).join(', ')}</span>` : ''}</div>` : ''}${s.feedback.map(x => `<div>बात: ${esc(x.text)}</div>`).join('')}</div></div>`;
  };
  return page('VP_Honda_Team', fs, `${head('पूरी टीम का दिन', `${dmy(day.date)} ${dayName(day.date)}`)}
<table><tr><td>कर्मचारी: <b>${T.length}</b></td><td>हाज़िर: <b>${here.length}</b></td><td>रिपोर्ट जमा: <b>${sent.length}</b></td><td>रिपोर्ट बाक़ी: <b>${T.length - sent.length}</b></td></tr></table>
${T.map(one).join('')}<div style="flex:1"></div>${sign('मालिक के हस्ताक्षर')}`);
}

/** 🏆 एक कर्मचारी का महीना, एक पन्ने पर. x = GET /api/sop/score/one */
export function monthPaper(x, fs = 13) {
  const f = FORMS[x.role], it = k => f?.items.find(i => i.k === k) || { l: k }, v = (k, n) => (it(k).t === 'money' ? money(n) : Number(n || 0).toLocaleString('en-IN')), M = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'], mon = `${M[+x.m.slice(5) - 1]} ${x.m.slice(0, 4)}`;
  const A = { in: ['आए', '#dcfce7'], late: ['देर', '#ffedd5'], no: ['नहीं', '#fee2e2'], leave: ['छुट्टी', '#fce7f3'], sun: ['रवि', '#f1f5f9'] }, R = { ok: 'फ़ॉर्म ✔', late: 'देर से भरा', miss: 'नहीं भरा', half: 'अधूरा' }, PN = { target: 'टारगेट', report: 'रोज़ का फ़ॉर्म', att: 'हाज़िरी और समय', beh: 'व्यवहार', task: 'दिए हुए काम' };
  const pad = (new Date(`${x.m}-01T12:00:00`).getDay() + 6) % 7, cells = [...Array(pad).fill(null), ...x.days], weeks = []; for (let i = 0; i < cells.length; i += 7) weeks.push([...cells.slice(i, i + 7), ...Array(7).fill(null)].slice(0, 7));
  const sums = Object.entries(x.sums || {}).filter(([k, n]) => n && ['num', 'money'].includes(it(k).t)), grid = []; for (let i = 0; i < sums.length; i += 3) grid.push(sums.slice(i, i + 3));
  return page('VP_Honda_Mahina', fs, `${head('महीने की रिपोर्ट', mon)}
<table><tr><td style="width:40%">नाम: <b>${esc(x.name)}</b></td><td>पद: <b>${esc(ROLES[x.role]?.label || x.position)}</b></td><td style="background:#eef2f7">रिज़ल्ट: <b style="font-size:1.2em">${x.score === null ? 'अभी नहीं बना' : `${x.score}/100, ${esc(x.grade.t)}`}</b></td></tr></table>
<div class="h">अंक कहाँ से मिले</div><table><tr>${Object.keys(x.max).map(k => `<td><div class="s">${PN[k]}</div><b>${x.parts[k] === null ? 'गिना नहीं' : `${x.parts[k]} / ${x.max[k]}`}</b></td>`).join('')}<td><div class="s">चेतावनी ${x.warn.n}</div><b>${x.minus ? `-${x.minus}` : '0'}</b></td></tr></table>
<div class="h">महीने का टारगेट${x.target.p !== null ? `: ${x.target.p}% हुआ` : ''}</div>${x.target.rows.length || x.target.free.length ? `<table><tr><th style="width:46%">काम</th><th>टारगेट</th><th>हुआ</th><th>कितना</th></tr>${x.target.rows.map(r => `<tr><td>${esc(monthLabel(it(r.k).l))}</td><td>${v(r.k, r.n)}</td><td><b>${v(r.k, r.done)}</b></td><td><b>${r.p}%</b></td></tr>`).join('')}${x.target.free.map(r => `<tr><td colspan="2">${esc(r.l)}</td><td colspan="2"><b>${r.st ? YN[r.st][1] : 'बाक़ी'}</b></td></tr>`).join('')}</table>` : '<div style="padding:.4em .6em;border:1px solid #6b7280">टारगेट नहीं लिखा।</div>'}
<div class="h">हर दिन: ${x.n.here} दिन आए, ${x.n.late} दिन देर से, ${x.n.good} दिन फ़ॉर्म समय पर</div><table><tr>${['सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि', 'रवि'].map(d => `<th style="text-align:center">${d}</th>`).join('')}</tr>${weeks.map(w => `<tr>${w.map(d => (d ? `<td style="background:${A[d.a]?.[1] || '#fff'};padding:.2em .35em"><b>${+d.d.slice(8)}</b> ${A[d.a]?.[0] || ''}<div class="s">${R[d.r] || '&nbsp;'}</div></td>` : '<td></td>')).join('')}</tr>`).join('')}</table>
${grid.length ? `<div class="h">महीने भर में किया काम</div><table>${grid.map(g => `<tr>${g.map(([k, n]) => `<td><span class="s">${esc(monthLabel(it(k).l))}</span> <b>${v(k, n)}</b></td>`).join('')}${'<td></td>'.repeat(3 - g.length)}</tr>`).join('')}</table>` : ''}
${x.warn.list.length ? `<div style="margin-top:.6em"><b>चेतावनी:</b> ${x.warn.list.map(w => `${dmy(w.d)} ${w.k === 'miss' ? 'फ़ॉर्म नहीं भरा' : 'देर से भरा'}${w.off ? ' (माफ़)' : ''}`).join(', ')}</div>` : ''}
${x.beh.v || x.beh.note ? `<div style="margin-top:.6em"><b>मालिक की राय:</b> ${x.beh.v ? `व्यवहार ${x.beh.v}/5. ` : ''}${esc(x.beh.note)}</div>` : ''}
${x.pay.given.length ? `<div style="margin-top:.6em"><b>इनाम मिला:</b> ${x.pay.given.map(g => `${g.type === 'bonus' ? 'बोनस' : 'इंसेंटिव'} ${money(g.v)}`).join(', ')}</div>` : ''}<div style="flex:1"></div>${sign('कर्मचारी के हस्ताक्षर', 'मालिक के हस्ताक्षर')}`);
}

/** 🏍️ ग्राहक फ़ॉर्म. c = GET /api/entry/sale/:id */
export function salePaper(c = null, fs = 12.5) {
  const x = c || {}, i = x.intim || {}, ph = String(x.phone || '').match(/\d{10}/g) || [], h = c ? 28 : 30, N = v => Number(String(v ?? '').replace(/[₹,\s]/g, '')) || 0, n = v => (N(v) ? N(v).toLocaleString('en-IN') : ''), cash = /^cash$/i.test(String(x.financeCompany || '').trim());
  const WHO = { self: 'ख़ुद का', nom: 'नॉमिनी का', fam: 'परिवार का', other: 'कोई और' }, given = [...(i.fit || []), ...(x.acc || []).map(a => a.name)].map(flat), got = f => given.some(g => g && g.includes(flat(f)));
  const cell = (l, v, s = 2) => `<td colspan="${s}" style="height:${h}px;padding:.12em .45em"><span class="l">${l}</span> <b>${esc(v)}</b></td>`, row = (...p) => `<tr>${p.join('')}</tr>`;
  const T = r => `<table><colgroup><col span="6" style="width:16.66%"></colgroup>${r.join('')}</table>`, S = t => `<div class="h" style="margin-top:.4em;padding:.15em .6em">${t}</div>`, on = v => tick(!!v);
  const road = [x.price, x.insurance, x.rto, i.zero, i.accAmt, i.ewAmt, i.amc, i.other].reduce((s, v) => s + N(v), 0);
  return page('VP_Honda_Customer_Form', fs, `${head('ग्राहक फ़ॉर्म', 'नई गाड़ी की बिक्री')}
${T([row(cell('S No', x.sNo), cell('बिक्री की तारीख़', dmy(x.invoiceDate)), cell('Enq No', i.enq))])}
${S('1. गाड़ी')}${T([row(cell('मॉडल', [x.vehicleModel, x.variant].filter(Boolean).join(' '), 4), cell('रंग', x.vehicleColor)), row(cell('चेसिस नंबर', x.chassisNo, 3), cell('इंजन नंबर', x.engineNo, 3)), row(cell('Key नंबर', x.keyNo), cell('Battery नंबर', x.batteryNo), cell('निर्माण तारीख़', dmy(x.mfgDate))), row(cell('KM', i.kms), cell('सर्विस नंबर', i.svcNo), cell('सर्विस Book', i.svcBook)), row(cell('गाड़ी नंबर', x.registrationNo, 6))])}
${S('2. ग्राहक')}${T([row(cell('नाम *', x.customerName, 3), cell('पिता या पति', x.fatherName, 3)), row(cell('मोबाइल *', ph[0], 3), cell('ईमेल *', x.email, 3)), row(cell('दूसरा मोबाइल', ph[1]), cell('किसका', ph[1] ? [WHO[x.phone2Who], x.phone2Rel].filter(Boolean).join(', ') : ''), cell('उनका नाम', ph[1] ? x.phone2Name || '' : '')), row(cell('पता', x.address, 6)), row(cell('ज़िला', x.district), cell('पिन कोड', x.pinCode), cell('जन्म तारीख़', dmy(x.dob))), row(cell('आधार नंबर', x.aadhar), cell('PAN', x.pan), cell('पते का प्रमाण', i.proof)), row(cell('नॉमिनी, रिश्ता, जन्म तारीख़', x.nomineeName, 4), cell('मोबाइल', x.nomineePhone))])}
${S('3. दाम (रुपये)')}${T([row(cell('Ex-Showroom', n(x.price)), cell('Insurance', n(x.insurance)), cell('RTO', n(x.rto))), row(cell('Zero Dep', n(i.zero)), cell('एक्सेसरीज', n(i.accAmt)), cell('EW', n(i.ewAmt))), row(cell('AMC', n(i.amc)), cell('अन्य', n(i.other)), cell('<b>On-road कुल</b>', n(road)))])}
${S('4. भुगतान और फ़ाइनेंस')}${T([row(cell(cash ? 'नकद मिला' : 'डाउन पेमेंट', n(x.downPay)), cell('ग्राहक पर बाक़ी', n(x.dueAmount)), cell('कब देगा', dmy(x.dueDate))), row(cell('फ़ाइनेंस कंपनी', x.financeCompany), cell('फ़ाइनेंस से', n(x.disburse)), cell('Loan रक़म', n(i.loan))), row(cell('EMI', n(i.emi)), cell('कितने महीने', i.emiN), cell('फ़ाइनेंस क़ीमत', n(i.finPrice))), row(cell('फ़ाइनेंस Executive', i.fe, 3), cell('उनका मोबाइल', i.feMob, 3)), row(cell('पुरानी गाड़ी', i.exModel), cell('नंबर', i.exReg), cell('उसकी रक़म', n(x.oldVehAmt)))])}
${S('5. बीमा और सामान')}${T([row(cell('बीमा कंपनी', x.insCo), cell('Policy नंबर', x.insNo), cell('तारीख़', dmy(x.insDate))), `<tr><td colspan="6" style="padding:.3em .45em">${FIT.map(f => `<span style="display:inline-block;width:16.3%;white-space:nowrap">${tick(got(f))}${f}</span>`).join('')}</td></tr>`, `<tr><td colspan="6" style="padding:.3em .45em">${on(i.rc)}RC Card &nbsp;&nbsp; ${on(i.noc)}NOC &nbsp;&nbsp; ${on(i.tool)}Tool Kit</td></tr>`, row(cell('गिफ़्ट', x.gift, 3), cell('Remarks', i.note, 3)), `<tr><td colspan="6" style="padding:.3em .45em"><span class="l">कहाँ से आए</span> ${SOURCES.map(s => `<span style="white-space:nowrap;margin-right:.35em">${tick(i.src === s)}${s}</span>`).join(' ')}</td></tr>`])}
<div style="flex:1"></div>${sign('ग्राहक के हस्ताक्षर', 'सेल्स स्टाफ़', 'V P HONDA')}`);
}

/** 📘 पाँचों पदों का SOP एक ही A4 पन्ने पर (ख़ाली) */
export function sopAllPaper(fs = 11.5) {
  const same = CHECKS[ROLE_KEYS[0]].open.filter(c => ROLE_KEYS.every(k => CHECKS[k].open.some(o => o.l === c.l))), low = ROLE_KEYS;
  const box = l => `<span style="margin-right:.7em">${tick(0)}${esc(l.trim())}</span>`;
  const one = k => {
    const f = FORMS[k], ck = CHECKS[k], its = [...f.items.filter(i => i.t !== 'text'), ...f.items.filter(i => i.t === 'text')], rows = []; let r = [], used = 0;
    const cell = (i, s) => `<td colspan="${s}" style="height:2.35em;padding:.05em .35em;line-height:1.12">${esc(i.l.replace(/ \(हाँ\/नहीं \+ डिटेल\)/, ''))}${i.t === 'yn' ? ` &nbsp;${tick(0)}हाँ ${tick(0)}नहीं` : ':'}</td>`;
    const flush = () => { if (r.length) { const l = r[r.length - 1]; l[1] += 4 - used; rows.push(`<tr>${r.map(x => cell(...x)).join('')}</tr>`); r = []; used = 0; } };
    for (const i of its) { const s = i.t === 'text' ? 2 : 1; if (used + s > 4) flush(); r.push([i, s]); used += s; } flush();
    return `<div style="border:1.5px solid #1e1b4b;margin-top:.45em"><div style="background:#1e1b4b;color:#fff;padding:.12em .6em;display:flex;justify-content:space-between"><b style="font-size:1.15em">${esc(ROLES[k].label)}</b><span>नाम: ______________________ &nbsp; हस्ताक्षर: ________________</span></div>
<div style="padding:.2em .5em;line-height:1.3"><b>सुबह:</b> ${ck.open.filter(c => !same.some(s => s.l === c.l)).map(c => box(c.l)).join('')}<br><b>शाम:</b> ${ck.close.map(c => box(c.l)).join('')}</div>
<table style="margin:0 -1px -1px;width:calc(100% + 2px)"><colgroup><col span="4" style="width:25%"></colgroup>${rows.join('')}</table></div>`;
  };
  return page('VP_Honda_SOP_5_in_1', fs, `<div class="hd" style="margin-bottom:.3em;padding-bottom:3px"><div><b style="font-size:19px">V P HONDA: आज का काम (SOP)</b></div><div class="t" style="font-size:13px">तारीख़: ____ /____ /______ &nbsp; वार: __________</div></div>
<div style="line-height:1.3"><b>सबके लिए:</b> ${same.map(c => box(c.l)).join('')}</div>${low.map(one).join('')}<div style="flex:1"></div><div style="display:flex;justify-content:space-between;padding-top:20px"><span>मालिक की टिप्पणी: ______________________________________________</span><span>मालिक के हस्ताक्षर: __________________</span></div>`);
}

/** 🚪 गेट पास: एक पन्ने पर दो कॉपी (गेट और दुकान). g ख़ाली = छपाई के लिए */
export function gatePaper(g = null, fs = 14) {
  const x = g || {}, ts = t => (t ? new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : ''), row = (...p) => `<tr>${p.map(([l, v, s = 1]) => `<td colspan="${s}" style="height:31px"><span class="l">${l}</span> <b>${esc(v)}</b></td>`).join('')}</tr>`;
  const copy = t => `<div style="height:520px;display:flex;flex-direction:column">${head(`गेट पास ${x.no ? `GP-${x.no}` : ''}`, t)}<table><colgroup><col style="width:50%"><col></colgroup>${[
    row(['ग्राहक', x.name], ['पिता / पति', x.father]), row(['मोबाइल', x.phone], ['Tax Invoice', x.invoiceNo]), row(['मॉडल', x.model], ['रंग', x.color]), row(['चेसिस नंबर', x.chassisNo], ['इंजन नंबर', x.engineNo]), row(['Key नंबर', x.keyNo], ['KM', x.km]),
    row(['पास किसने बनाया', x.issuedBy], ['कब', ts(x.issuedAt)]), row(['गाड़ी किसने दी', x.givenBy], ['तारीख़ और समय', ts(x.givenAt)]), row(['गाड़ी किसने ली', [x.toName, x.toRel].filter(Boolean).join(', ')], ['टिप्पणी', x.note]), ...(x.byOwner ? [row(['मालिक की मंज़ूरी से', x.why, 2])] : [])].join('')}</table>
<div style="margin-top:.6em">${['कागज़ जाँचे', 'चाबी दी', 'हेलमेट दिया', 'Tool Kit दी'].map(l => `<span style="margin-right:1.2em">${tick(0)}${l}</span>`).join('')}</div><div style="flex:1"></div>${sign('गाड़ी देने वाला', 'गाड़ी लेने वाला', 'गेट')}</div>`;
  return page('VP_Honda_Gate_Pass', fs, `${copy('गेट की कॉपी')}<div style="border-top:2px dashed #6b7280;margin:14px 0"></div>${copy('दुकान की कॉपी')}`);
}

// ── 📝 Intimation: Excel की sheet वाला ही ढाँचा. बाईं तरफ़ दाम और सामान, दाईं तरफ़ गाड़ी, ग्राहक, फ़ाइनेंस ──────────
export const FIT = ['Seat Cover', 'No Plates', 'Buzzer', 'Foot Step', 'Side Stand', 'All Round', 'Fr. Beeding', 'Bumper', 'Inner Box', 'Stepny', 'Basket', 'Leg Guard', 'Sari Guard', 'Helmet', 'Rain Cover', 'Grip Cover', 'Wheel Lock'];
export const SOURCES = ['Walk-in', 'Reference', 'DM', 'Demo', 'SLEM', 'Paper Ad', 'TV', 'Magazine', 'Road Show', 'SMS', 'CSD'];
const flat = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
/** "Ram Lal (Father) 01-02-1980" → नाम, रिश्ता, जन्म */
const nomOf = v => { const t = String(v || ''), d = t.match(/\d{1,2}[-/.]\d{1,2}[-/.]\d{4}/)?.[0] || '', r = t.match(/\(([^)]*)\)/)?.[1] || ''; return [t.replace(/\([^)]*\)/, '').replace(d, '').trim(), r, d]; };
const TERMS = ['मैं, क्रेता, पूर्ण रूप से और बिना किसी शर्त के स्वीकार करता हूँ कि:', '1. मैंने गाड़ी की कीमत, डाउन पेमेंट, बकाया, ब्याज, सर्विस चार्ज आदि सब कुछ पूरी तरह समझ लिया है।', '2. अब मैं किसी भी भविष्य के समय में यह दावा कभी नहीं करूँगा कि: (A) मुझसे ज्यादा डाउन पेमेंट लिया गया. (B) ज्यादा ब्याज लगाया गया. (C) मुझे पूरी जानकारी नहीं दी गई. (D) कोई मौखिक वादा किया गया था.', '3. यदि मैं ऐसा कोई भी बहाना बनाता हूँ, तो वह कानूनी रूप से अमान्य (Null & Void) माना जाएगा और मुझे तुरंत पूरी बकाया + 5% पेनल्टी + सभी खर्च अदा करने होंगे।', '4. इस समझौते पर हस्ताक्षर करने से पहले मुझे सब कुछ पढ़कर समझ लिया गया है। अब कोई भी “बाद में बहाना” मुझ पर लागू नहीं होगा'];
export function intimPaper(c = null, fs = 12) {
  const x = c || {}, i = x.intim || {}, ph = String(x.phone || '').match(/\d{10}/g) || [], N = v => Number(String(v ?? '').replace(/[₹,\s]/g, '')) || 0, n = v => (N(v) ? N(v).toLocaleString('en-IN') : ''), [nn, nr, nd] = nomOf(x.nomineeName), h = 25;
  const cash = /^cash$/i.test(String(x.financeCompany || '').trim()), fin = !!x.financeCompany && !cash, given = [...(i.fit || []), ...(x.acc || []).map(a => a.name)].map(flat), got = f => given.some(g => g && g.includes(flat(f))), WHO = { self: 'ख़ुद का', nom: 'नॉमिनी', fam: 'परिवार', other: 'अन्य' };
  const price = [['Ex Showroom', x.price], ['RTO', x.rto], ['Insurance', x.insurance], ['Zero Dep', i.zero], ['एक्सेसरीज', i.accAmt], ['EW', i.ewAmt], ['AMC', i.amc], ['अन्य', i.other]], total = price.reduce((t, p) => t + N(p[1]), 0);
  const cell = (l, v, s = 1) => `<td colspan="${s}" style="height:28px;padding:.15em .45em"><span class="l">${l}</span> <b>${esc(v)}</b></td>`, row = (...p) => `<tr>${p.join('')}</tr>`;
  const T = rows => `<table style="margin-bottom:6px"><colgroup><col span="6" style="width:16.66%"></colgroup>${rows.join('')}</table>`, on = v => tick(v === true || /^(1|yes|हाँ)$/i.test(String(v || '')));
  const left = `<table style="margin-bottom:6px"><colgroup><col style="width:52%"><col></colgroup><tr><th colspan="2">दाम (रुपये)</th></tr>${price.map(([l, v]) => `<tr><td class="l" style="height:${h}px;padding:.15em .4em">${l}</td><td class="v" style="text-align:right;padding:.15em .4em">${n(v)}</td></tr>`).join('')}<tr><th style="height:${h}px">कुल</th><th style="text-align:right">${n(total)}</th></tr></table>
<div style="border:1px solid #6b7280"><div style="background:#e5e7eb;font-weight:700;padding:.28em .5em">एक्सेसरीज</div><div style="padding:.35em .5em">${[...FIT, 'EW', 'AMC'].map(f => `<div style="height:22px">${tick(f === 'EW' ? N(i.ewAmt) : f === 'AMC' ? N(i.amc) : got(f))}${f}</div>`).join('')}${c ? '' : '<div style="height:22px">अन्य ______________</div>'}</div></div>`;
  const right = T([row(cell('चेसिस नंबर', x.chassisNo, 6)), row(cell('इंजन नंबर', x.engineNo, 6)), row(cell('मॉडल', x.vehicleModel, 3), cell('Variant', x.variant, 3)), row(cell('रंग', x.vehicleColor, 3), cell('KM', i.kms, 3)), row(cell('Key नंबर', x.keyNo, 3), cell('Battery नंबर', x.batteryNo, 3)), row(cell('सर्विस नंबर', i.svcNo, 3), cell('सर्विस Book नंबर', i.svcBook, 3)), row(cell('निर्माण तारीख़', dmy(x.mfgDate), 3), cell('गाड़ी नंबर', x.registrationNo, 3))])
    + T([row(cell('ग्राहक का नाम', x.customerName, 6)), row(cell('पिता / पति', x.fatherName, 4), cell('जन्म', dmy(x.dob), 2)), `<tr><td colspan="6" style="height:42px;vertical-align:top;padding:.3em .45em"><span class="l">पता</span> <b>${esc([x.address, x.district, x.pinCode].filter(Boolean).join(', '))}</b></td></tr>`, row(cell('मोबाइल', ph[0], 3), cell('ईमेल', x.email, 3)), row(cell('दूसरा मोबाइल', ph[1], 3), cell('किसका', ph[1] ? [WHO[x.phone2Who], x.phone2Rel, x.phone2Name].filter(Boolean).join(', ') : '', 3)), row(cell('नॉमिनी', nn, 3), cell('रिश्ता', nr, 1), cell('जन्म', nd, 2))])
    + T([row(cell('HP / फ़ाइनेंस', fin ? x.financeCompany : cash ? 'CASH' : '', 6)), row(cell('डाउन पेमेंट (DP)', n(x.downPay), 3), cell('DISB. / DO', n(x.disburse), 3)), row(cell('EMI', i.emi || i.emiN ? `${n(i.emi)} x ${i.emiN || ''}` : c ? '' : '_________ x ______', 3), cell('Loan रक़म', n(i.loan), 3)), row(cell('फ़ाइनेंस Executive', i.fe, 3), cell('मोबाइल', i.feMob, 3)), row(cell('गाड़ी की फ़ाइनेंस क़ीमत', n(i.finPrice), 3), cell('ग्राहक पर बाक़ी', [n(x.dueAmount), x.dueDate && N(x.dueAmount) ? dmy(x.dueDate) : ''].filter(Boolean).join(', '), 3))])
    + T([row(cell('Insurance C.N. No.', x.insNo, 6)), row(cell('बीमा कंपनी', x.insCo, 3), cell('बीमा तारीख़', dmy(x.insDate), 3)), row(cell('Invoice No.', x.billNo, 3), cell('तारीख़', dmy(x.billDate), 3)), row(cell('Exchange रक़म', n(x.oldVehAmt), 2), cell('गाड़ी', i.exModel, 2), cell('नंबर', i.exReg, 2)), row(cell(`${on(i.rc)}RC Card`, '', 2), cell(`${on(i.noc)}NOC`, '', 2), cell(`${on(i.tool)}Tool Kit`, '', 2)), row(cell('पते का प्रमाण', i.proof, 3), cell('गिफ़्ट', x.gift, 3))]);
  return page('VP_Honda_Intimation', fs, `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #b91c1c;padding-bottom:5px;margin-bottom:6px"><div style="display:flex;align-items:center;gap:10px"><img src="/logo.png" width="46" height="46" style="display:block"><div><div style="font-size:22px;font-weight:700;line-height:1.15">V P HONDA</div><div style="font-size:11px">PARWALIYA SADAK, BHOPAL &nbsp; 9713394738</div></div></div><div style="text-align:right"><div style="font-size:16px;font-weight:700">INTIMATION</div><div>${tick(fin)}FIN &nbsp; ${tick(cash)}CASH</div></div></div>
${T([row(cell('S No', x.sNo, 2), cell('तारीख़', dmy(x.invoiceDate), 2), cell('समय', i.time || x.soldAt, 1), cell('Enq No', i.enq, 1))])}
<div style="margin-bottom:6px"><b>कहाँ से आए:</b> ${SOURCES.map(s => `<span style="white-space:nowrap;margin-right:.55em">${tick(i.src === s)}${s}</span>`).join(' ')}</div>
<div style="display:flex;gap:8px"><div style="width:182px;flex:none">${left}</div><div style="flex:1;min-width:0">${right}</div></div>
<table style="margin-top:6px"><tr><td style="width:50%;height:${h}px">पहली सर्विस <b>${dmy(x.firstService) || '______________'}</b> या 1000 KM, जो पहले हो</td><td>बीमा <b>${dmy(x.insTill) || '______________'}</b> से पहले Renew</td></tr><tr><td colspan="2" style="height:${h}px">Remarks <b>${esc(i.note)}</b></td></tr></table>
<div style="border:1px solid #6b7280;margin-top:6px;padding:.35em .6em;font-size:.9em">${TERMS.map((t, k) => `<div>${k ? t : `<b>${t}</b>`}</div>`).join('')}</div>
<div style="flex:1"></div>${sign('Sales Executive', 'ग्राहक के हस्ताक्षर, तारीख़', 'V P HONDA')}<div class="s" style="margin-top:4px">E. & O. E. &nbsp; All Disputes are Subject to Bhopal Jurisdiction.</div>`);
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
