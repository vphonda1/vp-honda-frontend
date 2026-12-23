// ════════════════════════════════════════════════════════════════════════════
// utils/suranaDoc.js — 🤝 सुराना मिलान की PDF, Excel और WhatsApp का संदेश 🆕   (सिर्फ़ गड़बड़ी वाली entries, या पेज पर जो चुना है वही)
// ════════════════════════════════════════════════════════════════════════════
import { htmlToPdf } from './domPdf';
import { CAT, inr, dmy, acctShort } from './suranaMatch';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), n2 = v => (v ? Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : ''), today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const CSS = 'body{margin:0;background:#fff;color:#111;font:12px/1.45 Arial,"Noto Sans Devanagari",sans-serif}.pg{width:734px;margin:0 auto;padding:26px 0}h1{font-size:19px;margin:0;color:#1e1b4b}.sub{font-size:12px;color:#475569;margin:3px 0 12px}table{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 14px}td,th{border:1px solid #cbd5e1;padding:4px 6px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#e2e8f0}.cat td{background:#1e1b4b;color:#fff;font-weight:700;font-size:13px;border-color:#1e1b4b}.r{text-align:right}.bad{color:#b91c1c;font-weight:700}.tot td{background:#f1f5f9;font-weight:700}@media print{tr{break-inside:avoid}}';
const side = (d, c) => [d && `लगा ${n2(d)}`, c && `जमा ${n2(c)}`].filter(Boolean).join('<br>') || '—';

/** items = [{ g | open, t, why, v, date }] */
export function html(R, items, title) {
  const groups = [...new Set(items.map(p => p.cat))], B = R.bal, w = [5, 12, 25, 14, 14, 10, 20];
  const tot = items.reduce((t, p) => t + (p.open ? 0 : p.v), 0);
  return `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Surana_Match</title><style>${CSS}</style></head><body><div class="pg"><h1>V P HONDA — Surana Motors से मिलान</h1><div class="sub">${esc(title)} · ${items.length} entries · Statement ${dmy(R.start)} से ${dmy(R.end)} · छपा ${dmy(today())}</div>
<table><tr><th>Statement से बाक़ी (सही Opening जोड़कर)</th><th>आपके Ledger से बाक़ी</th><th>फ़र्क़</th></tr><tr><td>Rs ${n2(Math.abs(B.stmt)) || 0} ${B.stmt >= 0 ? 'V P Honda को देना' : 'Surana को देना'}</td><td>Rs ${n2(Math.abs(B.ledger)) || 0} ${B.ledger >= 0 ? 'V P Honda को देना' : 'Surana को देना'}</td><td class="bad">Rs ${n2(Math.abs(B.diff)) || 0}</td></tr></table>
${groups.map(c => { const l = items.filter(p => p.cat === c).sort((a, b) => (a.date < b.date ? -1 : 1)); return `<table><colgroup>${w.map(x => `<col style="width:${x}%">`).join('')}</colgroup><tr class="cat rep"><td colspan="7">${CAT[c][1]} — ${l.length}</td></tr><tr class="rep nb"><th>#</th><th>तारीख़</th><th>क्या</th><th class="r">V P Honda Ledger</th><th class="r">Surana Statement</th><th class="r">फ़र्क़</th><th>वजह</th></tr>${l.map((p, i) => `<tr${i ? '' : ' class="nb"'}><td>${i + 1}</td><td>${p.g ? dmy(p.date) : '—'}${p.g && p.g.ld && p.g.sd && p.g.ld !== p.g.sd ? `<br>(Ledger ${dmy(p.g.ld)})` : ''}</td><td><b>${esc(p.t)}</b>${p.g?.frame ? `<br>Frame ${esc(p.g.frame)}` : ''}${p.g?.S[0]?.vno ? `<br>${esc(p.g.S[0].vt)} ${esc(p.g.S[0].vno)}` : ''}</td><td class="r">${p.g ? side(p.g.lD, p.g.lC) : `Rs ${n2(Math.abs(p.open.want))}`}</td><td class="r">${p.g ? side(p.g.sD, p.g.sC) : `Rs ${n2(Math.abs(p.open.wrote))}`}</td><td class="r bad">${n2(Math.abs(p.v)) || '—'}</td><td>${esc(p.why.join('. '))}</td></tr>`).join('')}</table>`; }).join('')}
${tot ? `<table><tr class="tot"><td>इन entries से Surana का बकाया ${tot > 0 ? 'ज़्यादा' : 'कम'} दिख रहा है</td><td class="r">Rs ${n2(Math.abs(tot))}</td></tr></table>` : ''}</div></body></html>`;
}
export async function pdf(R, items, title) { const n = `VP_Honda_Surana_${dmy(today())}`; return new File([await htmlToPdf(html(R, items, title), n, { foot: `V P HONDA   |   Surana Match ${dmy(R.end)}` })], `${n}.pdf`, { type: 'application/pdf' }); }
const put = (f, n) => { const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = n; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
export async function sharePdf(R, items, title) {
  const f = await pdf(R, items, title); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: 'Surana मिलान' }); return ''; } catch (e) { if (e.name === 'AbortError') return ''; } }
  put(f, f.name); return '📄 PDF उतर गई';
}
/** हर sheet में: गड़बड़ी, हर entry, तारीख़-वार, दाम */
export async function excel(R, items) {
  const XLSX = await import('xlsx'), wb = XLSX.utils.book_new(), add = (n, h, rows) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([h, ...rows]), n), H = ['तारीख़ (Statement)', 'तारीख़ (Ledger)', 'श्रेणी', 'क्या', 'मॉडल', 'Frame', 'Ledger Dr', 'Statement Dr', 'Ledger Cr', 'Statement Cr', 'फ़र्क़', 'वजह', 'Ledger पंक्ति', 'Statement पंक्ति', 'Statement का विवरण'];
  const row = g => [g.sd ? dmy(g.sd) : '', g.ld ? dmy(g.ld) : '', CAT[g.cat][1], g.name, g.model, g.frame, g.lD || '', g.sD || '', g.lC || '', g.sC || '', g.eff || '', g.why.join('. '), [...new Set(g.L.map(l => l.row))].join(', '), g.S.map(s => s.ref).join(', '), g.S.map(s => `${acctShort(s.acct)} ${s.narr}`).join(' + ').slice(0, 400)];
  add('गड़बड़ी', H, items.map(p => (p.g ? row(p.g) : ['', '', 'Opening', p.t, '', '', p.open.want, p.open.wrote, '', '', p.v, p.why.join('. '), '', '', '']))); add('हर entry', H, R.G.map(row));
  add('तारीख़-वार', ['तारीख़', 'Ledger Dr', 'Statement Dr', 'Dr फ़र्क़', 'Ledger Cr', 'Statement Cr', 'Cr फ़र्क़', 'Statement से बाक़ी', 'Ledger से बाक़ी', 'हाल'], R.days.map(d => [dmy(d.k), d.lD, d.sD, d.dD, d.lC, d.sC, d.dC, d.bs, d.bl, { ok: 'मिला', late: 'तारीख़ अलग', bad: 'फ़र्क़' }[d.st]]));
  add('दाम', ['मॉडल', 'दाम', 'कब से', 'कब तक', 'गाड़ियाँ', 'पिछले से फ़र्क़'], R.prices.flatMap(p => p.steps.map((s, i) => [p.m, s.p, dmy(s.a), dmy(s.z), s.n, i ? s.p - p.steps[i - 1].p : ''])));
  XLSX.writeFile(wb, `VP_Honda_Surana_${today()}.xlsx`); return '📊 Excel उतर गई';
}
/** सुराना को भेजने का संदेश: सिर्फ़ वही जो उन्हें ठीक करना है */
export function message(R, items) {
  const sec = (h, l, f) => (l.length ? `\n*${h}*\n${l.map((p, i) => `${i + 1}. ${f(p)}`).join('\n')}\n` : ''), paid = items.filter(p => p.g && p.g.kind === 'onlyL' && p.g.lC > 0), over = items.filter(p => p.g && p.g.dDr < -2 && p.g.kind !== 'onlyS'), op = items.filter(p => p.open), rest = items.filter(p => !paid.includes(p) && !over.includes(p) && !op.includes(p));
  const bill = p => { const l = p.g.L[0], b = R.G.find(x => x.cat === 'OTC' && x.L.some(z => z.row === l.row))?.S[0]; return b?.vno ? ` (Bill ${b.vno})` : ''; };
  return `नमस्ते जी 🙏\nV P Honda, Parwaliya Sadak से।\nआपके ${dmy(R.end)} तक के Statement को हमने अपने Ledger से मिलाया। ये entries ठीक करनी हैं:\n${sec('हमारा पैसा जमा नहीं दिखा', paid, p => `${dmy(p.date)} ${inr(p.g.lC)} ${p.g.name}${bill(p)}`)}${sec('ज़्यादा रक़म लगी', over, p => `${dmy(p.date)} ${p.g.name}${p.g.model ? ` ${p.g.model}` : ''}: लगे ${inr(p.g.sD)}, होने चाहिए ${inr(p.g.lD)}, फ़र्क़ ${inr(p.g.dDr)}`)}${sec('Opening Balance', op, p => `${p.open.name}: लिखा ${inr(p.open.wrote)} (${p.open.wrote >= 0 ? 'Dr' : 'Cr'}), पिछले साल के Closing से होना चाहिए ${inr(p.open.want)} (${p.open.want >= 0 ? 'Dr' : 'Cr'})`)}${sec('और', rest, p => `${dmy(p.date)} ${p.t}: ${p.why[0] || ''}`)}\nकृपया सुधारकर नया Statement भेज दें।\n📞 9713394738`;
}
