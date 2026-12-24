// utils/demandDoc.js — 📄 मँगाने की सूची और डिमांड का लेखा-जोखा, PDF में 🆕   (components/DemandBook.jsx)
// सूची parts लेने जाते समय साथ ले जाने के लिए है: हर पंक्ति में ☐, ताकि जो मिल गया उस पर निशान लगा सकें.
import { nice } from './msgText';

export const SUP = { SURANA: 'सुराना', RAJ: 'राज', AKASH: 'आकाश', SAHU: 'साहू' }, supName = s => SUP[s] || s || 'किससे लेना है, तय नहीं';
export const ST = { new: ['मँगाना है', '#b45309'], asked: ['मँगा लिया', '#2563eb'], came: ['आ गया', '#15803d'], given: ['दे दिया', '#475569'], off: ['बंद', '#94a3b8'] };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), dt = s => (/^\d{4}-\d\d-\d\d/.test(String(s || '')) ? `${s.slice(8, 10)}-${s.slice(5, 7)}-${s.slice(0, 4)}` : '');
export const partName = p => p.hi || p.name || p.code;
/** ग्राहक के संदेश में: अंदर की चेतावनी ("मिला लें") नहीं जाती */
export const plainName = p => partName(p).split(' ⚠️')[0];
export const cameText = d => `नमस्ते ${nice(d.n)} जी 🙏\n\nआपने जो part मँगाया था, वह आ गया है:\n🔩 *${plainName(d.part)}*${d.qty > 1 ? ` (${d.qty} नग)` : ''}${d.model ? `\n🏍️ ${d.model}${d.reg ? ` · ${d.reg}` : ''}` : ''}\n\nजब समय हो, showroom आ जाएँ। हम रखे हुए हैं।`;
/** यह चीज़ सूची में क्यों है */
export const whyOf = x => [x.names.length ? `ग्राहक: ${x.names.slice(0, 3).join(', ')}${x.names.length > 3 ? ` और ${x.names.length - 3}` : ''}` : '', x.kit ? `आने वाली सर्विस में ${x.kit} कम` : '', x.stock !== null && x.used90 > 0 ? `90 दिन में ${x.used90} लगे, बचे ${x.stock}` : x.shop?.length ? 'दुकान के लिए' : ''].filter(Boolean).join(' · ');
/** दुकानदार को भेजने की सूची: ग्राहकों के नाम इसमें नहीं जाते */
export const askText = l => `*V P HONDA* — ये parts चाहिए:\n\n${l.map((x, i) => `${i + 1}. ${[x.code, x.name].filter(Boolean).join(' ')}${!x.code && x.model ? ` (${x.model})` : ''} — ${x.q} नग`).join('\n')}\n\nकब तक मिल जाएँगे?`;

const CSS = `@page{size:A4;margin:0}html,body{margin:0;padding:0;background:#fff}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:Arial,Helvetica,'Noto Sans Devanagari',sans-serif;font-size:12px;color:#0f172a;line-height:1.35}.pg{width:794px;padding:26px 28px 34px}h1{font-size:20px;margin:0;color:#b91c1c}.sub{font-size:12px;color:#475569;margin:3px 0 12px}
table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 16px}td,th{border:1px solid #cbd5e1;padding:5px 6px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#e2e8f0}.cat td{background:#1e1b4b;color:#fff;font-size:14px;font-weight:700;padding:6px 8px;border-color:#1e1b4b}.r{text-align:right}.tiny{font-size:10.5px;color:#475569}@media print{tr{break-inside:avoid}}`;
const doc = (title, sub, body) => `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><title>${esc(title)}</title><style>${CSS}</style></head><body><div class="pg"><h1>V P HONDA — ${esc(title)}</h1><div class="sub">${esc(sub)}</div>${body}</div></body></html>`;
const table = (head, W, title, rows) => `<table><colgroup>${W.map(w => `<col style="width:${w}%">`).join('')}</colgroup><tr class="cat rep"><td colspan="${W.length}">${esc(title)}</td></tr><tr class="rep nb">${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map((r, i) => `<tr${i ? '' : ' class="nb"'}>${r.map(c => (Array.isArray(c) ? `<td class="${c[1]}">${c[0]}</td>` : `<td>${c}</td>`)).join('')}</tr>`).join('')}</table>`;
/** groups: [[supplier, rows]] */
export const buyHtml = (groups, today) => doc('Parts मँगाने की सूची', `${dt(today)} · कुल ${groups.reduce((n, g) => n + g[1].length, 0)} तरह के parts`, groups.map(([s, l]) => table(['#', 'Part No', 'नाम', 'नग', 'MRP', 'किसलिए', 'मिला ☐'], [4, 19, 25, 7, 9, 28, 8], `${supName(s)} — ${l.length}`, l.map((x, i) => [i + 1, `<b>${esc(x.code || '—')}</b>`, (x.hi ? `${esc(x.hi)}<br><span class="tiny">${esc(x.name)}</span>` : esc(x.name)) + (!x.code && x.model ? `<br><span class="tiny">${esc(x.model)}</span>` : ''), [`<b>${x.q}</b>`, 'r'], [x.mrp ? Math.round(x.mrp) : '—', 'r'], `<span class="tiny">${esc(whyOf(x))}</span>`, '']))).join(''));
export const bookHtml = (rows, today, sub) => doc('Parts की डिमांड का लेखा-जोखा', `${dt(today)} · ${sub} · ${rows.length}`, table(['#', 'तारीख़', 'ग्राहक', 'गाड़ी', 'Part', 'नग', 'हाल'], [4, 11, 21, 18, 27, 6, 13], 'डिमांड', rows.map((d, i) => [i + 1, dt(d.d), d.who === 'cust' ? `<b>${esc(d.n)}</b><br>${esc(d.p)}` : 'दुकान के लिए', `${esc(d.model)}${d.reg ? `<br>${esc(d.reg)}` : ''}`, `${esc(d.part.name)}<br><b>${esc(d.part.code)}</b>`, [d.qty, 'r'], `${ST[d.st][0]}${d.at?.[d.st] ? `<br><span class="tiny">${dt(d.at[d.st])}${d.bill ? `, bill ${esc(d.bill)}` : ''}</span>` : ''}${d.why ? `<br><span class="tiny">${esc(d.why)}</span>` : ''}`])));
export const demandPdf = async (html, name) => new File([await (await import('./domPdf')).htmlToPdf(html, name, { foot: `V P HONDA   |   ${name}` })], `${name}.pdf`, { type: 'application/pdf' });
