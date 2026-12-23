// ════════════════════════════════════════════════════════════════════════════
// utils/reminderPdf.js — 🆕 📄 रिमाइंडर की PDF: हर category की अपनी table, सारी details के साथ (Reminders पेज का "📄 PDF" बटन)
// ════════════════════════════════════════════════════════════════════════════
//   reminderSets(D, { when, sort })   → [{ k, icon, t, rows }]   कौन-सी category में कौन-से नाम
//   reminderHtml(sets, D, opt)        → पूरा पन्ना (छापने के लिए भी यही)
//   reminderPdf(sets, D, opt)         → File (PDF) — download या WhatsApp
// नाम, तारीख़ और दिन वही जो पेज पर हैं. तारीख़ 25-12-2026 जैसी. table अगले पन्ने पर जाए तो शीर्षक दोबारा छपता है (utils/domPdf.js).
// ════════════════════════════════════════════════════════════════════════════
import { htmlToPdf } from './domPdf';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dt = s => (/^\d{4}-\d\d-\d\d/.test(String(s || '')) ? `${s.slice(8, 10)}-${s.slice(5, 7)}-${s.slice(0, 4)}` : '—');
const num = n => Number(n || 0).toLocaleString('en-IN'), phone = p => { const d = String(p || '').match(/\d{10}/); return d ? d[0] : ''; };
const plate = r => (/^[A-Z]{2}\d/.test(String(r || '').replace(/[^A-Z0-9]/gi, '').toUpperCase()) ? String(r).toUpperCase() : '');
const CALL = { called: 'बात हुई', promised: 'आने का वादा', no_answer: 'नहीं उठाया', busy: 'व्यस्त थे', later: 'बाद में कहा', not_int: 'रुचि नहीं', whatsapp: 'WhatsApp भेजा', done: 'पूरा हुआ' };
const TH = ['', 'st', 'nd', 'rd'], nth = n => (n ? `${n}${TH[n] || 'th'}` : '');
const left = d => (d === null || d === undefined ? '—' : d === 0 ? 'आज' : d < 0 ? `${-d} दिन निकले` : `${d} दिन बाक़ी`);
const isCall = r => ['followup', 'booking', 'manual'].includes(r.type) || r.source === 'manual' || r.source === 'lead';

/** क्रम = PDF में ऊपर से नीचे */
export const CATS = [
  ['payment', '💳', 'पैसे बाक़ी', r => r.type === 'payment' && r.source !== 'manual'], ['service', '🔧', 'सर्विस', r => r.type === 'service' && r.source !== 'manual'], ['insurance-renewal', '🛡️', 'बीमा', r => r.type === 'insurance-renewal' && r.source !== 'manual'],
  ['insurance', '🚗', 'RTO बाक़ी', r => r.type === 'insurance' && r.source !== 'manual'], ['call', '📞', 'Call, बुकिंग और काम', r => isCall(r) && r.type !== 'feedback'], ['parts', '🔩', 'मँगाने वाले parts', null], ['old', '😴', 'पुराने ग्राहक (60 दिन से ज़्यादा निकले)', null],
];
export const WHEN = [['soon', 'निकल चुके + 7 दिन'], ['month', 'निकल चुके + 30 दिन'], ['all', 'सब']];
const okWhen = (d, w) => w === 'all' || d === null || d === undefined || d <= (w === 'soon' ? 7 : 30);

export function reminderSets(D, { when = 'soon', sort = 'date' } = {}) {
  const live = (D?.reminders || []).filter(r => !r.closed && !r.snoozed), by = sort === 'name' ? (a, b) => String(a.customerName || '').localeCompare(String(b.customerName || '')) : (a, b) => (a.daysRemaining ?? 9999) - (b.daysRemaining ?? 9999);
  return CATS.map(([k, icon, t, f]) => ({ k, icon, t, rows: k === 'parts' ? (D?.need?.parts || []).filter(p => p.short > 0) : live.filter(r => (k === 'old' ? r.lapsed : !r.lapsed && f(r) && okWhen(r.daysRemaining, when))).sort(k === 'old' && sort !== 'name' ? (a, b) => b.daysRemaining - a.daysRemaining : by) }));
}

const who = r => `<b>${esc(r.customerName || '—')}</b><br>${esc(phone(r.customerPhone))}`, veh = r => `${esc(String(r.vehicle || '—').replace(/[-\s]*OBD\s*2B?/i, ''))}${plate(r.regNo) ? `<br><b>${esc(plate(r.regNo))}</b>` : ''}`;
const days = r => [`<b>${left(r.daysRemaining)}</b>`, r.daysRemaining < 0 ? 'bad' : r.daysRemaining === 0 ? 'now' : ''];
const note = (r, log) => { const l = (log[r.id] || []).at(-1); return l ? `${CALL[l.status] || esc(l.status)} ${dt(String(l.date).slice(0, 10)).slice(0, 5)}${l.note && l.note !== '—' ? `<br>${esc(String(l.note).slice(0, 50))}` : ''}` : ''; };
/** "ENGINEOILILIN 900ML5W30MA" → "Engine Oil 900ml" — Excel के लंबे नाम छोटे, ताकि एक पन्ने पर ज़्यादा नाम आएँ */
const SHORT = [[/ENGINE\s*OIL.*?(\d{3,4})\s*ML/i, m => `Engine Oil ${m[1]}ml`], [/GEAR|GAIR/i, 'Gear Oil'], [/CHAIN.*(CLEAN|LUBE)/i, 'Chain Cleaner'], [/^(FILTER|OIL\s*FILTER)/i, 'Oil Filter'], [/^ELEMENT|AIR\s*FILTER/i, 'Air Filter'], [/SPARK|^PLUG/i, 'Spark Plug'], [/SHO[EW]/i, 'Brake Shoe'], [/^(DISK\s*)?PAD|DISK PAD/i, 'Brake Pad'], [/SPROCKET/i, 'Chain Sprocket'], [/BRAKE FLUID/i, 'Brake Fluid']];
const partShort = n => { for (const [re, to] of SHORT) { const m = re.exec(n); if (m) return typeof to === 'function' ? to(m) : to; } return String(n).split(/\s+/).slice(0, 3).join(' '); };
const kit = (r, names) => (r.kit || []).map(([c, q]) => ({ n: names[c]?.name || c, q, no: names[c] && names[c].stock !== null && names[c].stock < q })).filter(x => !/WASHER|O-?RING/i.test(x.n)).slice(0, 4).map(x => `${esc(partShort(x.n))}${x.q > 1 ? ` x${x.q}` : ''}${x.no ? ' <span class="red">(नहीं है)</span>' : ''}`).join(', ');

/** हर category के खाने: [शीर्षक, चौड़ाई %, r => html या [html, class]] */
const COLS = (names, log) => ({
  service: [['ग्राहक', 19, who], ['गाड़ी', 17, veh], ['कौन-सी', 8, r => `${nth(r.serviceNo) || '—'}${r.kind === 'FREE' ? '<br>Free' : r.kind ? '<br>Paid' : ''}`], ['पिछली सर्विस', 12, r => (r.lastDate ? `${dt(r.lastDate)}${r.lastKm ? `<br>${num(r.lastKm)} KM` : ''}` : `बिकी ${dt(r.saleDate)}`)], ['कब करानी है', 12, r => `${dt(r.dueDate)}${r.dueKm ? `<br>${num(r.dueKm)} KM` : ''}`], ['हाल', 10, days], ['parts लगेंगे', 19, r => `<span class="tiny">${kit(r, names) || '—'}</span>`]],
  'insurance-renewal': [['ग्राहक', 24, who], ['गाड़ी', 23, veh], ['बीमा शुरू', 13, r => dt(r.insuranceStartDate) + (r.isEstimated ? '<br><span class="tiny">बिक्री से माना</span>' : '')], ['ख़त्म', 12, r => dt(r.dueDate)], ['साल', 7, r => (r.insYear ? `${r.insYear}` : '—')], ['हाल', 14, days]],
  insurance: [['ग्राहक', 26, who], ['गाड़ी', 26, r => esc(r.vehicle || '—')], ['आख़िरी दिन', 14, r => dt(r.dueDate)], ['हाल', 26, r => (r.daysRemaining < 0 ? [`<b>पेनल्टी, ${-r.daysRemaining} दिन से</b>`, 'bad'] : days(r))]],
  payment: [['ग्राहक', 26, who], ['किसका', 26, r => `${esc(r.vehicle || '')}${r.description?.split(' | ')[2] ? `<br>${esc(r.description.split(' | ')[2])}` : ''}` || '—'], ['बाक़ी', 14, r => [`<b>Rs ${num(r.amount)}</b>`, 'r']], ['देना था', 13, r => dt(r.dueDate)], ['हाल', 14, days]],
  call: [['किससे', 24, who], ['क्या करना है', 34, r => `${esc(String(r.title || '').replace(/^[^\p{L}\p{N}]+/u, ''))}${r.description && r.description !== r.customerName ? `<br><span class="tiny">${esc(String(r.description).slice(0, 90))}</span>` : ''}`], ['तारीख़', 12, r => dt(r.dueDate)], ['किसे सौंपा', 14, r => esc(r.assignedToName || '—')], ['हाल', 11, days]],
  old: [['ग्राहक', 25, who], ['गाड़ी', 24, veh], ['पिछली सर्विस', 15, r => (r.lastDate ? `${dt(r.lastDate)}${r.lastKm ? `<br>${num(r.lastKm)} KM` : ''}` : `बिकी ${dt(r.saleDate)}`)], ['कौन-सी आनी थी', 14, r => `${nth(r.serviceNo) || '—'}<br>${dt(r.dueDate)}`], ['कितने दिन निकले', 12, r => [`<b>${-r.daysRemaining}</b>`, 'r']]],
  parts: [['Part', 40, p => `<b>${esc(p.name)}</b>`], ['Part No', 24, p => esc(p.code)], ['चाहिए', 10, p => [num(p.need), 'r']], ['stock में', 10, p => [p.stock === null ? '—' : num(p.stock), 'r']], ['कम', 10, p => [`<b>${num(p.short)}</b>`, 'r bad']]],
  _note: ['आख़िरी बात / नोट', r => `<span class="tiny">${note(r, log)}</span>`],
});

const CSS = `@page{size:A4;margin:0}html,body{margin:0;padding:0;background:#fff}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:Arial,Helvetica,'Noto Sans Devanagari',sans-serif;font-size:11.5px;color:#0f172a;line-height:1.35}.pg{width:794px;padding:26px 28px 34px}
h1{font-size:20px;margin:0;color:#b91c1c}.sub{font-size:12px;color:#475569;margin:3px 0 12px}table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 16px}
td,th{border:1px solid #cbd5e1;padding:4px 6px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#e2e8f0;font-weight:700}
.cat td{background:#1e1b4b;color:#fff;font-size:14px;font-weight:700;padding:6px 8px;border-color:#1e1b4b}.r{text-align:right}.bad{color:#b91c1c}.now{background:#ffedd5}.red{color:#b91c1c}.tiny{font-size:10px}.tot td{background:#f1f5f9;font-weight:700}
@media print{thead{display:table-header-group}tr{break-inside:avoid}}`;

export function reminderHtml(sets, D, { when = 'soon' } = {}) {
  const C = COLS(D.names || {}, D.log || {}), full = sets.filter(s => s.rows.length), n = (l, f) => l.filter(f).length || '—', timed = full.filter(s => s.k !== 'parts' && s.k !== 'old');
  const sum = timed.length ? `<table><tr class="cat"><td colspan="6">एक नज़र में</td></tr><tr class="nb"><th style="width:40%">काम</th><th class="r">निकल चुके</th><th class="r">आज</th><th class="r">7 दिन में</th><th class="r">उसके बाद</th><th class="r">कुल</th></tr>${timed.map(s => `<tr class="nb"><td>${s.t}</td><td class="r bad">${n(s.rows, r => r.daysRemaining < 0)}</td><td class="r">${n(s.rows, r => r.daysRemaining === 0)}</td><td class="r">${n(s.rows, r => r.daysRemaining > 0 && r.daysRemaining <= 7)}</td><td class="r">${n(s.rows, r => r.daysRemaining === null || r.daysRemaining === undefined || r.daysRemaining > 7)}</td><td class="r"><b>${s.rows.length}</b></td></tr>`).join('')}</table>` : '';
  const one = s => {
    const cols = s.k === 'parts' ? C.parts : [...C[s.k], [C._note[0], 0, C._note[1]]], fixed = cols.reduce((t, c) => t + c[1], 0), W = [4, ...cols.map(c => c[1] || Math.max(10, 96 - fixed))], T = W.reduce((a, b) => a + b, 0);
    const td = x => (Array.isArray(x) ? `<td class="${x[1]}">${x[0]}</td>` : `<td>${x}</td>`);
    return `<table><colgroup>${W.map(w => `<col style="width:${(w / T * 100).toFixed(2)}%">`).join('')}</colgroup><tr class="cat rep"><td colspan="${W.length}">${s.t} — ${s.rows.length}</td></tr><tr class="rep nb"><th>#</th>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr>
${s.rows.map((r, i) => `<tr${i ? '' : ' class="nb"'}><td>${i + 1}</td>${cols.map(c => td(c[2](r))).join('')}</tr>`).join('')}${s.k === 'payment' ? `<tr class="tot nb"><td colspan="3" class="r">कुल बाक़ी</td><td class="r">Rs ${num(s.rows.reduce((t, r) => t + (Number(r.amount) || 0), 0))}</td><td colspan="${W.length - 4}"></td></tr>` : ''}</table>`;
  };
  return `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${fileName(D)}</title><style>${CSS}</style></head><body><div class="pg"><h1>V P HONDA — रिमाइंडर की सूची</h1><div class="sub">${dt(D.today)} · ${WHEN.find(w => w[0] === when)?.[1] || ''} · कुल ${full.reduce((t, s) => t + s.rows.length, 0)}</div>${sum}${full.map(one).join('')}</div></body></html>`;
}
const fileName = D => `Reminders_${dt(D.today)}`;
export async function reminderPdf(sets, D, opt) {
  const blob = await htmlToPdf(reminderHtml(sets, D, opt), fileName(D), { foot: `V P HONDA   |   Reminders ${dt(D.today)}` });
  return new File([blob], `${fileName(D)}.pdf`, { type: 'application/pdf' });
}
