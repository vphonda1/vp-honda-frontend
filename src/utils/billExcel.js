// ════════════════════════════════════════════════════════════════════════════
// billExcel.js — 🆕 Excel की "Data_Backup" sheet → 🔧 पार्ट्स / सर्विस bill
//
// Excel में bill बनते ही उसकी copy Data_Backup में जाती है: नंबर, ग्राहक, गाड़ी, हर part और मात्रा.
// इसलिए सैकड़ों PDF पढ़े बिना पूरा हिसाब यहीं से आ जाता है. PDF से ऊपर से सिर्फ़ सर्विस नंबर (1st/2nd/3rd) और KM आता है.
// server: routes/invoices.js POST /import-excel → utils/billImport.js
// ════════════════════════════════════════════════════════════════════════════
const n = v => { const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[₹,\s]/g, '')); return Number.isFinite(x) ? x : 0; };
const r2 = v => Math.round(n(v) * 100) / 100;
const s = v => { const t = String(v ?? '').replace(/\s+/g, ' ').trim(); return t === '0' ? '' : t; };
const key = v => String(v ?? '').toLowerCase().replace(/[^a-z%]/g, '');

/** यहाँ तारीख़ के साथ घड़ी का समय भी है (24-11-2026 14:52) — इसलिए दिन सीधे स्थानीय समय से लो */
const dayOf = v => {
  let d = null;
  if (v instanceof Date) d = new Date(v.getTime() + 60000);
  else if (typeof v === 'number' && v > 40000 && v < 60000) { const u = new Date(Math.round((v - 25569) * 864e5) + 60000); return u.toISOString().slice(0, 10); }
  else { const m = String(v ?? '').match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  return d && !Number.isNaN(+d) ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';
};

export function readBills(XLSX, wb) {
  const name = wb.SheetNames.find(x => key(x) === 'databackup');
  if (!name) return { ok: false, error: 'Data_Backup sheet नहीं मिली' };
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' }), head = (rows[0] || []).map(key);
  const at = (names, pos) => { const i = head.findIndex(h => names.includes(h)); return i >= 0 ? i : pos; };
  const C = { code: at(['partnojobc', 'partno'], 1), desc: at(['description'], 2), hsn: at(['hsnsaccode'], 4), mrp: at(['subject', 'mrp'], 5), unit: at(['unitpricers', 'unitprice'], 7), qty: at(['qty'], 8), uom: at(['uom'], 9),
    disc: at(['discount%'], 11), taxable: at(['taxableamountrs', 'taxableamount'], 13), name: at(['leagalname', 'legalname'], 14), addr: at(['address'], 15), mob: at(['mobno'], 16), model: at(['modelno'], 17), svc: at(['servicetype'], 18),
    frame: at(['frameno'], 19), engine: at(['engineno'], 20), amt: at(['invoiceamount'], 21), date: at(['invoicetimedate', 'invoicedate'], 22), order: at(['ordernumber'], 23), no: at(['invoiceno'], 24) };
  if (!head.includes('invoiceno')) return { ok: false, error: 'Data_Backup में "Invoice No" वाला कॉलम नहीं मिला' };

  const list = [], bad = []; let cur = null;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (s(r[C.name]) || s(r[C.no])) {                                   // bill की पहली पंक्ति — ग्राहक और नंबर यहीं लिखे होते हैं
      const no = s(r[C.no]), date = dayOf(r[C.date]), tag = s(r[C.order]).toUpperCase(), reg = tag.replace(/[\s-]/g, '');
      const isReg = /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{3,4}$/.test(reg);
      cur = { invoiceNumber: no, invoiceDate: date, customerName: s(r[C.name]).toUpperCase(), customerPhone: (String(r[C.mob] ?? '').match(/[6-9]\d{9}/) || [''])[0], address: s(r[C.addr]),
        vehicle: s(r[C.model]), regNo: isReg ? reg : '', saleNo: !isReg && (/^SMH/.test(tag) || /^\d{1,3}$/.test(tag)) ? tag : '', frameNo: s(r[C.frame]).toUpperCase(), engineNo: s(r[C.engine]).toUpperCase(),
        serviceType: s(r[C.svc]).toUpperCase(), items: [], totals: { totalAmount: r2(r[C.amt]) }, row: i + 1 };
      list.push(cur);
    }
    const code = s(r[C.code]).toUpperCase(), desc = s(r[C.desc]), taxable = r2(r[C.taxable]); let qty = n(r[C.qty]);
    if (!cur || (!code && !desc)) continue;
    if (!qty && taxable > 0) qty = 1;                                   // मात्रा 0 लिखी रह गई, पर पैसे लगे
    if (!(qty > 0)) continue;
    const hsn = s(r[C.hsn]).toUpperCase(), gstRate = !hsn || hsn === 'NA' ? 0 : 18;
    cur.items.push({ srNo: cur.items.length + 1, partNo: code || desc.toUpperCase(), description: desc.toUpperCase(), hsn, mrp: r2(r[C.mrp]), unitPrice: r2(r[C.unit]), quantity: qty, qty, uom: s(r[C.uom]), discPct: n(r[C.disc]),
      total: taxable, taxableAmount: taxable, gstRate, gstAmount: r2(taxable * gstRate / 100), sgst: r2(taxable * gstRate / 200), cgst: r2(taxable * gstRate / 200) });
  }
  const seen = new Map(), bills = []; let twice = 0;
  for (const b of list) {
    if (!/\d/.test(b.invoiceNumber) || !b.customerName || !b.invoiceDate) { if (b.items.length) bad.push(b.row); continue; }
    const sub = r2(b.items.reduce((t, x) => t + x.total, 0)), gst = r2(b.items.reduce((t, x) => t + x.gstAmount, 0)), total = b.totals.totalAmount || r2(sub + gst);
    b.totals = { subtotal: sub, gstAmount: r2(total - sub), gstRate: sub ? Math.round((total - sub) / sub * 100) : 0, totalAmount: Math.round(total) };
    delete b.row;
    const old = seen.get(b.invoiceNumber);                              // वही bill दो बार सेव हुआ (जैसे 54, 196) → एक ही गिनो
    if (old && old.customerName === b.customerName && Math.abs(old.totals.totalAmount - b.totals.totalAmount) < 1) { twice++; continue; }
    if (!old) seen.set(b.invoiceNumber, b);
    bills.push(b);
  }
  const days = bills.map(b => b.invoiceDate).sort();
  return { ok: bills.length > 0, bills, twice, bad, from: days[0], to: days[days.length - 1], parts: bills.reduce((t, b) => t + b.items.length, 0), error: 'Data_Backup में कोई bill नहीं मिला' };
}
