// ════════════════════════════════════════════════════════════════════════════
// purchaseExcel.js — 🆕 Excel की ख़रीद वाली पाँचों sheet → ख़रीद की पंक्तियाँ
//   🔩 Parts       : "Parts" (कंपनी), "RAJ", "Akash" (बाहर का माल — इसमें Part Code नहीं होता)
//   🎁 Accessories : "AcS_SUR" (Surana), "AcS SAHU"
// (महीने के जोड़ वाली, ख़ाली और नीचे के हिसाब वाली पंक्तियाँ छोड़ी जाती हैं)
// server: routes/stockEntry.js POST /excel
// ════════════════════════════════════════════════════════════════════════════
const n = v => { const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[₹,\s]/g, '')); return Number.isFinite(x) ? x : 0; };
const r2 = v => Math.round(n(v) * 100) / 100;
const s = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const key = v => s(v).toLowerCase().replace(/[^a-z%]/g, '');
const isDate = v => v instanceof Date;

function table(XLSX, wb, name, cols) {
  const first = new RegExp(`^${name.replace(/_/g, '[_ ]')}(?![a-z])`, 'i');            // "RAJ", "Raj (2)", "RAJ PARTS" — सब चलेगा, पर "Raju" नहीं
  const sheet = wb.SheetNames.find(x => s(x).toLowerCase() === name.toLowerCase()) || (name !== 'Parts' && wb.SheetNames.find(x => first.test(s(x))));
  if (!sheet) return null;
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, defval: '' });
  const head = (rows[0] || []).map(key), ix = {};
  for (const [k, [names, pos]] of Object.entries(cols)) { const i = head.findIndex(h => names.includes(h)); ix[k] = i >= 0 ? i : pos; }
  if (!head.some(h => cols.name[0].includes(h))) return null;                 // पहली पंक्ति में शीर्षक ही नहीं — यह sheet कुछ और है
  return rows.slice(1).map(r => Object.fromEntries(Object.keys(ix).map(k => [k, r[ix[k]]])));
}

export function readPurchases(XLSX, wb, toDay) {
  const P = table(XLSX, wb, 'Parts', { sno: [['sno'], 0], code: [['partcode'], 1], name: [['description'], 2], hsn: [['hsncode'], 3], mrp: [['mrp'], 4], unit: [['unitprice'], 5], qty: [['qty'], 6], uom: [['uom'], 7], disc: [['disc%'], 8], discAmt: [['discamt'], 9], taxable: [['taxableamt'], 10], sg: [['sgstutst'], 11], sga: [[], 12], cg: [['cgst'], 13], cga: [[], 14], total: [['totalamt'], 15], date: [['date'], 16] });
  const A = table(XLSX, wb, 'AcS_SUR', { sno: [['no'], 0], date: [['date'], 1], name: [['partsname'], 2], mrp: [['mrp'], 3], disc: [['disc%'], 4], discAmt: [['discamt'], 5], qty: [['qty'], 6], taxable: [['taxamt'], 7], sga: [[], 8], cga: [[], 9], total: [['gtotal'], 10], remark: [['remark'], 11], code: [['partcode'], 12], hsn: [['hsncode'], 13] });
  const PC = { sno: [['sno'], 0], code: [['partcode'], 1], name: [['description'], 2], hsn: [['hsncode'], 3], mrp: [['mrp'], 4], unit: [['unitprice'], 5], qty: [['qty'], 6], uom: [['uom'], 7], disc: [['disc%'], 8], discAmt: [['discamt'], 9], taxable: [['taxableamt'], 10], sg: [['-'], 11], sga: [['-'], 12], cg: [['-'], 13], cga: [['-'], 14], total: [['totalamt'], 15], date: [['date'], 16] };
  const R = table(XLSX, wb, 'RAJ', PC);
  const K = table(XLSX, wb, 'Akash', { sno: [['sno'], 0], name: [['description'], 1], qty: [['qty'], 2], rate: [['rate'], 3], total: [['amount'], 4], date: [['date'], 5] });
  const H = table(XLSX, wb, 'AcS SAHU', { sno: [['sno'], 0], date: [['date'], 1], name: [['nomen'], 2], rate: [['price'], 3], qty: [['qty'], 5], total: [['total'], 6] });
  if (!P && !A && !R && !K && !H) return { ok: false, error: 'Parts / AcS_SUR sheet नहीं मिली' };
  /** सादी sheet: नाम, मात्रा, दाम. (bill में GST अलग नहीं — जो लिखा वही कुल) */
  const plain = (rows, sheet, supplier) => (rows || []).filter(r => !isDate(r.sno) && isDate(r.date) && s(r.name) && !/total/i.test(s(r.name)) && n(r.qty) > 0 && n(r.rate) > 0).map(r => {
    const qty = n(r.qty), unit = r2(r.rate), total = r2(unit * qty);        // SAHU में helmet का जोड़ दूसरे कॉलम में लिखा है, इसलिए दाम × मात्रा
    return { date: toDay(r.date), code: '', name: s(r.name).toUpperCase(), hsn: '', mrp: 0, unitPrice: unit, qty, uom: 'Nos', discPct: 0, discAmt: 0, taxable: total, gstRate: 0, gst: 0, total, remark: '', sheet, supplier };
  });
  const bad = [];                                                           // मात्रा लिखी है पर रक़म या तारीख़ नहीं — बताना है, चुपचाप नहीं छोड़ना
  const read = (rows, acc, sheet, supplier) => {
    const out = []; let day = '';
    for (const [i, r] of (rows || []).entries()) {
      if (isDate(r.sno)) { day = ''; continue; }                              // महीने का जोड़
      const d = isDate(r.date) || r.date ? toDay(r.date) : ''; if (d) day = d;
      const qty = n(r.qty), total = r2(r.total), taxable = r2(r.taxable), name = s(r.name), code = /^[^#]*[A-Za-z0-9].{3,}/.test(s(r.code)) ? s(r.code) : '';                  // "0", "\\" जैसे कचरे को code मत मानो
      if (!(qty > 0) || !(total > 0) || !(name || code) || !day || (acc && !name)) { if (!acc && qty > 0 && code && name) bad.push({ sheet, row: i + 2, name }); continue; }
      const gst = r2(n(r.sga) + n(r.cga)), gstRate = acc ? Math.round(taxable ? gst / taxable * 100 : 0) : n(r.sg) + n(r.cg);
      out.push({ date: d || day, code, name, hsn: /^\d{4,8}$/.test(s(r.hsn)) ? s(r.hsn) : '', mrp: r2(r.mrp), unitPrice: acc ? r2((taxable + n(r.discAmt)) / qty) : r2(r.unit), qty, uom: acc ? 'Nos' : s(r.uom), discPct: r2(r.disc), discAmt: r2(r.discAmt), taxable, gstRate, gst, total, remark: acc && Number.isNaN(Number(s(r.remark))) ? s(r.remark) : '', sheet, supplier });
    }
    return out;
  };
  const parts = [...read(P, false, 'Parts', 'SURANA'), ...read(R, false, 'RAJ', 'RAJ'), ...plain(K, 'Akash', 'AKASH')], acc = [...read(A, true, 'AcS_SUR', 'SURANA'), ...plain(H, 'AcS SAHU', 'SAHU')];
  return { ok: parts.length + acc.length > 0, parts, acc, bad, error: 'Parts / AcS_SUR में कोई ख़रीद नहीं मिली' };
}
