// ════════════════════════════════════════════════════════════════════════════
// utils/dayPlanPdf.js — 📄 "आज के काम" की PDF 🆕      (रिमाइंडर → 📄 आज के काम, और सुबह की सूचना)
// ════════════════════════════════════════════════════════════════════════════
// ऊपर सबके साझे बड़े काम, नीचे उस आदमी के अपने काम; हर पंक्ति के आगे ☐ और नोट की जगह, ताकि छापकर भी काम चले.
// data: GET /api/home/day (backend utils/dayPlan.js)
// ════════════════════════════════════════════════════════════════════════════
import { htmlToPdf } from './domPdf';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MON = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'], DAYN = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
export const dayText = s => `${+s.slice(8, 10)} ${MON[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}, ${DAYN[new Date(`${s}T00:00:00Z`).getUTCDay()]}`;
const CSS = `@page{size:A4;margin:0}html,body{margin:0;padding:0;background:#fff}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:Arial,Helvetica,'Noto Sans Devanagari',sans-serif;font-size:12px;color:#0f172a;line-height:1.35}.pg{width:794px;padding:26px 28px 34px}
h1{font-size:21px;margin:0;color:#b91c1c}.sub{font-size:13px;color:#334155;margin:3px 0 12px}table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 15px}
td,th{border:1px solid #cbd5e1;padding:5px 7px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#e2e8f0;font-weight:700}
.cat td{background:#1e1b4b;color:#fff;font-size:14px;font-weight:700;padding:6px 8px;border-color:#1e1b4b}.big td{background:#b91c1c;border-color:#b91c1c}.bad{color:#b91c1c;font-weight:700}.tiny{font-size:10.5px;color:#475569}.box{display:inline-block;width:13px;height:13px;border:1.5px solid #334155}
.nt{background:#fffbeb;border:1px solid #fde68a;padding:8px 10px;margin:0 0 13px;font-weight:700}@media print{thead{display:table-header-group}tr{break-inside:avoid}}`;

export function dayHtml(D) {
  const W = [4, 25, 25, 24, 13, 9], cols = `<colgroup>${W.map(w => `<col style="width:${w}%">`).join('')}</colgroup>`;
  const big = D.big.length || D.meet.length ? `<table><colgroup><col style="width:70%"><col style="width:30%"></colgroup><tr class="cat big"><td colspan="2">आज के बड़े काम, सबके साथ</td></tr><tr class="nb"><th>काम</th><th>किसके ज़िम्मे</th></tr>${D.meet.map(m => `<tr class="nb"><td><b>मीटिंग ${esc(m.at)}: ${esc(m.t)}</b></td><td>सब</td></tr>`).join('')}${D.big.map(b => `<tr class="nb"><td class="${b.red ? 'bad' : ''}">${esc(b.t)}</td><td>${esc(b.who || '—')}</td></tr>`).join('')}</table>` : '';
  const one = s => `<table>${cols}<tr class="cat rep"><td colspan="6">${esc(s.t)}: ${s.n}</td></tr><tr class="rep nb"><th>&nbsp;</th><th>नाम, फ़ोन</th><th>गाड़ी / किस बारे में</th><th>ब्योरा</th><th>कब / हाल</th><th>हुआ?</th></tr>${s.rows.map((r, i) => `<tr${i ? '' : ' class="nb"'}><td>${i + 1}</td><td><b>${esc(r.n)}</b>${r.p ? `<br>${esc(r.p)}` : ''}</td><td>${esc(r.s || '—')}</td><td>${esc(r.d || '')}</td><td class="${r.bad ? 'bad' : ''}">${esc(r.w || '')}</td><td style="text-align:center"><span class="box"></span></td></tr>`).join('')}${s.n > s.rows.length ? `<tr class="nb"><td colspan="6" class="tiny">और ${s.n - s.rows.length} बाक़ी, ऐप में रिमाइंडर पेज पर देखें।</td></tr>` : ''}</table>`;
  const team = D.team && D.owner ? `<table><colgroup><col style="width:26%"><col style="width:74%"></colgroup><tr class="cat"><td colspan="2">किसके पास कितना काम</td></tr>${D.team.map(p => `<tr class="nb"><td><b>${esc(p.name)}</b><br><span class="tiny">${esc(p.role)}</span></td><td>${p.does.length ? p.does.map(x => `${esc(x.t)}: <b>${x.n}</b>`).join(' · ') : '<span class="tiny">आज कोई काम तय नहीं</span>'}</td></tr>`).join('')}</table>` : '';
  return `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${fileName(D)}</title><style>${CSS}</style></head><body><div class="pg"><h1>V P HONDA: आज के काम</h1><div class="sub"><b>${dayText(D.today)}</b> · ${esc(D.name)}${D.role ? ` (${esc(D.role)})` : ''} · कुल ${D.total} काम${D.off.length ? ` · आज छुट्टी पर: ${esc(D.off.join(', '))}` : ''}</div>${D.notice ? `<div class="nt">${esc(D.notice)}</div>` : ''}${big}${team}${D.parts.length ? D.parts.map(one).join('') : '<div class="nt">आज आपके नाम पर कोई काम बाक़ी नहीं।</div>'}</div></body></html>`;
}
const fileName = D => `Aaj_ke_Kaam_${D.today.split('-').reverse().join('-')}_${D.owner ? 'Malik' : String(D.name).trim().split(/\s+/)[0].replace(/[^\w\u0900-\u097F]/g, '') || 'Staff'}`;
export async function dayPdf(D) { return new File([await htmlToPdf(dayHtml(D), fileName(D), { foot: `V P HONDA   |   ${D.today.split('-').reverse().join('-')}` })], `${fileName(D)}.pdf`, { type: 'application/pdf' }); }
