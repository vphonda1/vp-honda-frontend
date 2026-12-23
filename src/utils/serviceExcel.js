// ════════════════════════════════════════════════════════════════════════════
// serviceExcel.js — 🆕 📗 Excel की "Record" sheet → हर गाड़ी की हर सर्विस (कौन-सी, कब, कितने KM पर)
// ════════════════════════════════════════════════════════════════════════════
// गाड़ी नंबर, KM और "1st / 2nd / 3rd Service" यहीं लिखे होते हैं — bill (Data_Backup) में नहीं. अगली सर्विस की याद इसी से बनती है.
// server: routes/servicedata.js POST /records/import → utils/serviceBook.js जोड़कर हर गाड़ी का पन्ना बनाता है
// ════════════════════════════════════════════════════════════════════════════
const key = v => String(v ?? '').toLowerCase().replace(/[^a-z]/g, '');
const s = v => { const t = String(v ?? '').replace(/\s+/g, ' ').trim(); return t === '0' ? '' : t; };
const pad = n => String(n).padStart(2, '0');
const dayOf = v => {
  if (typeof v === 'number' && v > 40000 && v < 60000) return new Date(Math.round((v - 25569) * 864e5) + 60000).toISOString().slice(0, 10);
  if (v instanceof Date) { const d = new Date(+v + 60000); return Number.isNaN(+d) ? '' : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  const m = String(v ?? '').match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/); return m ? `${m[3]}-${pad(m[2])}-${pad(m[1])}` : '';
};
/** "1 st Service", "2nd", "3 rd" → 1, 2, 3 */
const nth = v => { const m = /(\d+)\s*(?:st|nd|rd|th)\b/i.exec(String(v ?? '')); return m ? Number(m[1]) : 0; };

export function readServiceRecords(XLSX, wb) {
  const name = wb.SheetNames.find(x => key(x) === 'record');
  if (!name) return { ok: false, error: 'Record sheet नहीं मिली' };
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
  const top = rows.findIndex((r, i) => i < 10 && r.some(c => key(c) === 'servicedate') && r.some(c => key(c).startsWith('customername')));
  if (top < 0) return { ok: false, error: 'Record sheet में "Customer name" और "Service Date" कॉलम नहीं मिले' };
  const H = rows[top].map(key), at = (...n) => { for (const x of n) { const i = H.indexOf(x); if (i >= 0) return i; } return -1; };
  const C = { name: at('customername'), date: at('servicedate'), ph: at('mobile', 'mobno', 'mobileno'), reg: at('vehnumber', 'vehicleno', 'regno'), km: at('kmatser', 'km', 'kmatservice'), n: at('servicetype'), mode: at('servicemode'), dealer: at('dealer'), veh: at('vehtype', 'vehicle', 'model'), inv: at('invoiceno') };
  const out = [], bad = [], today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); let noKm = 0, noReg = 0, noN = 0;
  for (let i = top + 1; i < rows.length; i++) {
    const r = rows[i], g = k => (C[k] >= 0 ? r[C[k]] : ''), nm = s(g('name')); if (!nm) continue;
    const date = dayOf(g('date')); if (!date || date > today || date < '2020-01-01') { bad.push(`${nm} (पंक्ति ${i + 1})`); continue; }
    const reg = s(g('reg')).toUpperCase().replace(/[\s-]/g, ''), okReg = /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{3,4}$/.test(reg), km = Math.round(parseFloat(String(g('km')).replace(/[,\s]/g, '')) || 0), n = nth(g('n'));
    if (!km) noKm++; if (!okReg) noReg++; if (!n) noN++;
    out.push({ inv: s(g('inv')).replace(/\.0$/, ''), date, name: nm.toUpperCase(), phone: (String(g('ph')).match(/[6-9]\d{9}/) || [''])[0], regNo: okReg ? reg : '', vehicle: s(g('veh')), km: km > 0 && km < 500000 ? km : 0, n, type: s(g('mode')).toUpperCase(), dealer: s(g('dealer')) });
  }
  const days = out.map(x => x.date).sort();
  return { ok: out.length > 0, rows: out, bad, noKm, noReg, noN, from: days[0], to: days[days.length - 1], error: 'Record sheet में कोई सर्विस नहीं मिली' };
}
