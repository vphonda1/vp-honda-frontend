// utils/jobSlip.js — 🆕 🖨️ जॉब कार्ड की पर्ची (आधे A4 में: ऊपर ग्राहक की, नीचे वर्कशॉप की)
import { nthName } from './serviceWork';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const day = s => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : ''), at = s => { if (!s) return '—'; const h = +s.slice(11, 13); return `${day(s)}, ${h % 12 || 12}:${s.slice(14, 16)} ${h < 12 ? 'AM' : 'PM'}`; };
const half = (j, who) => `<section><header><div><b class="b">V P HONDA</b><br>नरसिंहगढ़ रोड, परवलिया सड़क, भोपाल · 9713394738</div><div class="r"><b class="b">JC-${esc(j.no)}</b><br>${day(j.date)} · ${who}</div></header>
<table><tr><th>ग्राहक</th><td>${esc(j.name)}</td><th>मोबाइल</th><td>${esc(j.phone)}</td></tr><tr><th>गाड़ी</th><td>${esc([j.model, j.color].filter(Boolean).join(' · '))}</td><th>नंबर</th><td>${esc(j.regNo || '—')}</td></tr><tr><th>KM</th><td>${j.km ? Number(j.km).toLocaleString('en-IN') : '—'}</td><th>सर्विस</th><td>${j.n ? `${nthName(j.n)} (${j.type === 'FREE' ? 'मुफ़्त' : 'पेड'})` : 'दूसरा काम'}</td></tr><tr><th>काम</th><td colspan="3">${esc(j.work.join(', ') || '—')}</td></tr><tr><th>ग्राहक ने कहा</th><td colspan="3" class="n">${esc(j.note || '—')}</td></tr><tr><th>मैकेनिक</th><td>${esc(j.mechanic || '—')}</td><th>कब देनी है</th><td>${at(j.promise)}</td></tr><tr><th>अंदाज़न ख़र्च</th><td colspan="3">${j.est ? `₹${Number(j.est).toLocaleString('en-IN')} (parts बढ़ने पर बदल सकता है, पहले पूछा जाएगा)` : '—'}</td></tr></table>
<footer><span>ग्राहक के हस्ताक्षर</span><span>सर्विस एडवाइज़र</span></footer></section>`;

export function jobSlip(j) {
  const w = window.open('', '_blank'); if (!w) throw new Error('Popup बंद है। browser में इस app के popup चालू करें।');
  w.document.write(`<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JC-${esc(j.no)}</title><style>@page{size:A4;margin:10mm}*{box-sizing:border-box}body{font:13px/1.45 'Noto Sans Devanagari',sans-serif;margin:0;color:#000}section{padding:6px 0 14px}section+section{border-top:1px dashed #555;padding-top:14px}header{display:flex;justify-content:space-between;gap:10px;margin-bottom:8px}.b{font-size:18px}.r{text-align:right}table{width:100%;border-collapse:collapse}th,td{border:1px solid #777;padding:6px 7px;text-align:left;vertical-align:top}th{width:15%;background:#f1f1f1;font-weight:600}.n{height:44px}footer{display:flex;justify-content:space-between;margin-top:34px}</style></head><body>${half(j, 'ग्राहक की पर्ची')}${half(j, 'वर्कशॉप की पर्ची')}</body></html>`);
  w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch { /* खिड़की बंद कर दी */ } }, 350);
}
