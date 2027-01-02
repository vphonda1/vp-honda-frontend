// utils/dmsInvoice.js — 🧾 Honda के नए DMS वाली Tax Invoice (नंबर MP01AI0226000124 जैसा) 🆕
// 31 दिसंबर 2026 से सर्विस bill इसी रूप में आ रहे हैं: "Invoice Number :-", "Frame No.:", "Model Name:", "Reg. No.:", और तालिका में MRP के बाद
// सीधे Unit Price. पुराना तरीक़ा (utils/invoicePdfImport.js) इसमें bill नंबर और parts नहीं पढ़ पाता था, इसलिए bill चढ़ता ही नहीं था.
// dmsBill(lines) → null (यह रूप नहीं) या { head: {…bill के खाने}, rows: [parts], total, tax }.   lines = [{ p, y, items: [{ x, w, s }], text }]
const S = v => String(v ?? '').replace(/\s+/g, ' ').trim(), num = v => parseFloat(String(v ?? '').replace(/[,₹\s]/g, '')) || 0, r2 = v => Math.round(v * 100) / 100;
const iso = s => { const m = /(\d{1,2})[/-](\d{1,2})[/-](20\d\d)/.exec(s || ''); return m && +m[2] <= 12 && +m[1] <= 31 ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
const SHOP = /^V\s*P\s*(MOTORS|HONDA)$/i;
/** टूटे नाम जोड़ो: खाना छोटा है, इसलिए "WASHER12M" के नीचे "M DRAIN" आता है. खाना पूरा भरा हो तो बिना जगह छोड़े */
const glue = l => l.reduce((t, x) => (!t ? x : t + (t.endsWith('-') || t.split(' ').pop().length >= 9 ? '' : ' ') + x), '');

export function dmsBill(lines) {
  const all = lines.map(l => l.text).join('\n'); if (!/Invoice\s*Number\s*:/i.test(all) || !/Order\s*Number\s*:|Account\/Customer\s*Id/i.test(all)) return null;
  const no = /Invoice\s*Number\s*:\s*-?\s*([A-Z0-9][A-Z0-9/-]{3,24})/i.exec(all)?.[1] || ''; if (!no) return null;
  const get = re => S(re.exec(all)?.[1]), end = '(?=\\s+(?:Jobcard|Service Type|Service KM|AMC|Selling|Model|Sale|Color|Technician|Battery|Advisor|Engine|Reg|Frame|Pick)\\b|\\n|$)', one = k => get(new RegExp(`${k}\\s*:\\s*([^\\n]*?)${end}`, 'i'));
  // दायाँ आधा हिस्सा = ग्राहक. बाईं तरफ़ दुकान का अपना पता और नंबर है
  const a = lines.findIndex(l => /Ship\s*To/i.test(l.text)), z = lines.findIndex((l, i) => i > a && /Bill\s*To|Frame\s*No/i.test(l.text)), mid = (lines[a]?.items.find(c => /Ship\s*To/i.test(c.s))?.x ?? 396) - 92;
  const side = a < 0 ? [] : lines.slice(a + 1, z < 0 ? a + 16 : z).map(l => ({ y: l.y, it: l.items.filter(c => c.x >= mid) })).filter(l => l.it.length), R = side.map(l => l.it.map(c => c.s.trim()).join(' ')).join('\n'), who = re => S(re.exec(R)?.[1]);
  const name = who(/(?:^|\n)\s*(?:Legal\s*)?Name\s*:\s*([^\n]+)/i), i0 = side.findIndex(l => /^Address/i.test(l.it[0].s.trim()) || l.it.some(c => /^Address/i.test(c.s.trim()))), i1 = side.findIndex(l => l.it.some(c => /Account\/Customer/i.test(c.s)));
  const yA = side[i0]?.y ?? 0, addr = S(side.filter((l, i) => i0 >= 0 && i < (i1 < 0 ? i0 + 3 : i1) && l.y <= yA + 4).flatMap(l => l.it.filter(c => !/^(Address|Name|Legal Name)\s*:?$/i.test(c.s.trim())).map(c => c.s)).join(' ')).replace(/^:\s*/, '').replace(/\s*\bIndia\b\s*,?/i, '').replace(/[\s,]+$/, '');
  const city = who(/City\s*:\s*([A-Z][A-Z .]*?)(?=\s+PIN|\n|$)/i), pin = who(/PIN\s*Code\s*:\s*(\d{6})/i), model = one('Model\\s*Name'), code = one('Model\\s*Code'), dealer = one('Selling\\s*Dealer').replace(/\.+$/, '');

  // ── parts की तालिका: हर शब्द अपने सबसे पास वाले शीर्षक के नीचे ──
  const h = lines.findIndex(l => l.items.some(c => /^Part\s*No/i.test(c.s.trim())) && l.items.some(c => /^HSN/i.test(c.s.trim()))), rows = [];
  if (h >= 0) {
    const near = lines.slice(Math.max(0, h - 2), h + 4).flatMap(l => l.items), cx = (re, d) => { const c = near.find(x => re.test(x.s.trim())); return c ? c.x + c.w / 2 : d; };
    const C = [['sr', cx(/^Sr$/i, 26)], ['part', cx(/^Part\s*No/i, 66)], ['name', cx(/^Desc/i, 119)], ['hsn', cx(/^HSN/i, 171)], ['sub', cx(/^Sublet/i, 208)], ['bill', cx(/^Billing/i, 246)], ['mrp', cx(/^MRP/i, 279)], ['unit', cx(/^Unit\s*Price/i, 320)], ['qty', cx(/^Qty/i, 357)], ['uom', cx(/^UoM/i, 385)], ['gross', cx(/^Total$/i, 420)]];
    const d = near.filter(x => /^Discount$/i.test(x.s.trim())).sort((x, y) => x.x - y.x); C.push(['dp', d[0] ? d[0].x + d[0].w / 2 : 465], ['da', d[1] ? d[1].x + d[1].w / 2 : 509], ['tax', cx(/^Taxable$/i, 552)]);
    const col = c => C.reduce((b, k) => (Math.abs(k[1] - (c.x + c.w / 2)) < Math.abs(b[1] - (c.x + c.w / 2)) ? k : b))[0]; let cur = null;
    for (const l of lines.slice(h + 1)) {
      const t = {}; for (const c of l.items) { const k = col(c); t[k] = t[k] ? `${t[k]} ${c.s.trim()}` : c.s.trim(); }
      if (/^\s*Total\b|Remarks\s*for\s*Sublet|SGST|Invoice\s*Amount/i.test(l.text)) break;
      if (+t.sr === rows.length + 1 && (t.part || t.name) && t.tax) { cur = { ...t, part: [t.part || ''], name: [t.name || ''] }; rows.push(cur); continue; }
      if (!cur || /^(Sr|No)\b/i.test(t.sr || '')) continue;      // अगले पन्ने पर दोबारा छपा शीर्षक
      if (t.part && !/^(Part\s*No|Jobcode)/i.test(t.part)) cur.part.push(t.part); if (t.name && !/^Desc/i.test(t.name)) cur.name.push(t.name);
      if (/^\d{1,2}$/.test(t.mrp || '') && !t.unit) cur.mrp += t.mrp;      // "619.0" के नीचे "0"
    }
  }
  const items = rows.map(x => {
    const part = x.part.filter(Boolean).join('').replace(/\s+/g, '').toUpperCase(), name = glue(x.name.filter(Boolean)).toUpperCase(), work = /^99/.test(x.hsn || ''), q = num(x.qty) || 1, taxable = num(x.tax), gross = num(x.gross) || r2(num(x.unit) * q), da = num(x.da);
    const ok = Math.abs(num(x.unit) * q - gross) <= 0.02 * q + 0.05 && Math.abs(gross - da - taxable) <= 0.06;
    return { partNo: work ? 'LABOUR' : part, description: name || part, hsn: /^\d{4,8}$/.test(x.hsn || '') ? x.hsn : '', mrp: num(x.mrp), unitPrice: num(x.unit), quantity: q, uom: x.uom || '', gross, discPct: num(x.dp), discAmt: da, taxable, ok, work };
  }).filter(x => x.taxable > 0 || x.unitPrice > 0);

  const nth = /(\d)\s*(?:st|nd|rd|th)\b/i.exec(items.filter(x => x.work).map(x => x.description).join(' ')) || /(\d)\s*(?:st|nd|rd|th)\b/i.exec(one('Service\\s*Type')), type = /^\s*(FREE|PAID)/i.exec(one('Service\\s*Type'))?.[1]?.toUpperCase() || '';
  const due = /Next\s*Service\s*Date\s*:?\s*From\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*To\s*(\d{1,2}\/\d{1,2}\/\d{4})/i.exec(all), put = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== undefined));
  const amt = re => num(re.exec(all)?.[1]), exact = amt(/Total\s*Invoice\s*Amount\s*:?\s*([\d,]+\.\d{2})/i) || amt(/Invoice\s*Amount\s*:?\s*([\d,]+\.\d{2})/i), round = amt(/Total\s*Invoice\s*Value\s*\(in\s*figures\)\s*:\s*([\d,]+(?:\.\d+)?)/i);
  return {
    head: put({
      invoiceNumber: no.toUpperCase(), invoiceDate: iso(get(/Invoice\s*Date\s*:\s*-?\s*([^\n]{8,12})/i)), customerName: SHOP.test(name) ? '' : name.toUpperCase().slice(0, 60), customerPhone: who(/Phone\s*\(M\)\s*:\s*([6-9]\d{9})/i) || who(/(?:^|\D)([6-9]\d{9})(?!\d)/),
      vehicle: model.toUpperCase().slice(0, 30), variant: code && code !== model ? code.toUpperCase().slice(0, 40) : '', regNo: one('Reg\\.?\\s*No\\.?').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12), frameNo: one('Frame\\s*No\\.?').toUpperCase().replace(/[^A-Z0-9]/g, ''), engineNo: one('Engine\\s*No\\.?').toUpperCase().replace(/[^A-Z0-9]/g, ''),
      color: one('Color').toUpperCase().slice(0, 25), serviceKm: parseInt(one('Service\\s*KM'), 10) || null, serviceType: type, serviceNumber: nth && type === 'FREE' ? +nth[1] : null,
      address: addr.slice(0, 160), district: city.toUpperCase().slice(0, 40), pinCode: pin, saleDate: iso(one('Sale\\s*Date')), soldBy: dealer.toUpperCase().slice(0, 50), advisor: one('Advisor\\s*Name').slice(0, 40), technician: one('Technician').slice(0, 40), jobNo: get(/Order\s*Number\s*:\s*-?\s*([A-Z0-9-]{6,40})/i), dmsId: get(/Customer\s*Id\s*:\s*([A-Z0-9-]{4,20})/i),
      customerGSTIN: who(/GSTIN\s*No\s*:\s*([0-9]{2}[A-Z0-9]{13})\b/i), nextFrom: iso(due?.[1]), nextTo: iso(due?.[2]), nextType: get(/Next\s*Service\s*Type\s*:\s*(FREE|PAID)/i).toUpperCase(), form: 'dms',
    }),
    rows: items, bad: items.filter(x => !x.ok).length, total: round || Math.round(exact), exact, tax: amt(/Total\s*Tax\s*Amount\s*:?\s*([\d,]+\.\d{2})/i),
  };
}
