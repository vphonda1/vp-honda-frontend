// ════════════════════════════════════════════════════════════════════════════
// invoicePdfImport.js — 🏍️ गाड़ी और 🔧 पार्ट्स/सर्विस Tax Invoice PDF import
//
// import सिर्फ़ "📥 इंपोर्ट केंद्र" से होता है. नियम:
//   • पहचान = type + नंबर. वही bill दोबारा चुनें तो नया नहीं बनता — server (सब फ़ोन का
//     एक ही रिकॉर्ड) जाँचता है. गाड़ी #5 और पार्ट्स #5 अलग-अलग bill हैं.
//   • type PDF के अंदर से पहचाना जाता है; ग़लत बटन दब जाए तो भी सही जगह जाता है.
//   • 🏍️ गाड़ी = chassis से पहचान, एक ही bill. 🔧 पार्ट्स = नंबर से, एक गाड़ी के कितने भी (1st, 2nd, 3rd सर्विस).
//     नंबर टकराए तो भी bill नहीं छूटता — server ठीक कर देता है और बताता है (backend utils/billImport.js)
//   • नंबर न पढ़ा जाए या PDF न खुले → कुछ सेव नहीं होता, सूची में दिखता है.
//     (पहले यहाँ random नंबर का bill बन जाता था — हर import पर नया. यही "डबल" की जड़ थी:
//      गाड़ी के bill का नंबर "SMH/25-26 257" है और पुराना code सिर्फ़ अंक ढूँढता था.)
//   • पुराने import में ग़लत/अधूरा पढ़ा bill वही PDF दोबारा चुनने पर अपने आप ठीक होता है.
//   • parts का stock और गिनती server पर, एक bill की एक ही बार (backend utils/partStock.js)
// ════════════════════════════════════════════════════════════════════════════
import { api } from './apiConfig';
import { mergeInvoices, cacheInvoices } from './invoiceKey';
import { dmsBill } from './dmsInvoice';      // 🆕 Honda के नए रूप वाला bill (MP01AI02…)

/** PDF पढ़ने के तरीके का नंबर — बढ़ाने पर पुराने तरीके से पढ़े bill दोबारा import पर सुधरते हैं */
const PARSER_V = 4;      // 4 = Engine Oil / Washing की छूटी पंक्तियाँ, गाड़ी का पूरा नंबर और model सही (असली bill से मिलाकर)

const getLS = (k, fb=[]) => { try{const v=localStorage.getItem(k);return v?JSON.parse(v):fb;}catch{return fb;} };

// PDF पहले यहीं (इस laptop/फ़ोन में) पढ़ी जाती है — utils/pdfRead.js. server के पास file तभी जाती है
// जब यहाँ text न मिले, यानी PDF scan/फ़ोटो हो. (पहले हर file server → OCR जाती थी: धीमा, और रोज़ की सीमा ख़त्म)
const askServer = async (file) => {
  const formData = new FormData();
  formData.append('pdf', file);
  const res = await fetch(api('/api/invoices/parse-pdf'), { method: 'POST', body: formData });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.text) throw Object.assign(new Error(data.error || 'server ने PDF नहीं पढ़ी'), { code: data.code || '' });
  return { text: data.text, cells: Array.isArray(data.cells) ? data.cells : [], ocr: !!data.ocr };
};

// ═══════════════════════════════════════════════════════════════════════════
// 🆕 PDF का नक़्शा — server हर शब्द की जगह (x, y) भी भेजता है. उससे पंक्तियाँ वैसी ही
// बनती हैं जैसी काग़ज़ पर दिखती हैं; दो लाइन में टूटा part no या नाम भी सही जुड़ता है.
// ═══════════════════════════════════════════════════════════════════════════
const joinCells = (list) => {
  let out = '', end = null;
  for (const c of [...list].sort((a, b) => a.x - b.x)) {
    out += (end !== null && c.x - end > 0.8 ? ' ' : '') + c.s.trim();
    end = c.x + c.w;
  }
  return out.replace(/\s+/g, ' ').trim();
};
const toLines = (cells) => {
  const lines = [];
  for (const c of [...cells].sort((a, b) => a.p - b.p || b.y - a.y || a.x - b.x)) {
    const l = lines[lines.length - 1];
    if (l && l.p === c.p && Math.abs(l.y - c.y) <= 2.5) l.items.push(c); else lines.push({ p: c.p, y: c.y, items: [c] });
  }
  lines.forEach(l => { l.items.sort((a, b) => a.x - b.x); l.text = joinCells(l.items); });
  return lines;
};

const NUM = '([\\d,]+(?:\\.\\d+)?)';
// … HSN  MRP  छूट%  दाम  मात्रा  इकाई  जोड़  छूट%  छूट₹  taxable
const TAIL = new RegExp(`^(.*?)(?:(?:^|\\s)(\\d{4,10}|NA|N/A|0))?\\s+${NUM}\\s+${NUM}\\s+${NUM}\\s+(\\d+(?:\\.\\d+)?)\\s+(?:([A-Za-z][A-Za-z,.'’\u0060]{0,6})\\s+)?${NUM}\\s+${NUM}\\s+${NUM}\\s+${NUM}$`, 'i');
const n = (v) => parseFloat(String(v ?? '').replace(/,/g, '')) || 0;
const near = (a, b, tol) => Math.abs(a - b) <= tol;
/**
 * पंक्ति का गणित जाँचो: दाम × मात्रा = जोड़, जोड़ − छूट = taxable. न मिले तो यह part की पंक्ति नहीं.
 * ⚠️ Excel की Job_card में छूट ₹ वाला खाना कई पंक्तियों में अलग हिसाब से है (Engine Oil: छूट ₹3.04 छपा, पर 5% से
 *    taxable ₹525.13). पहले ऐसी हर पंक्ति छूट जाती थी — oil का stock ही नहीं घटता था. अब छूट % से भी मिलाते हैं.
 */
const rowFrom = (m, loose = false) => {
  const r = { hsn: (m[2] || '').toUpperCase(), mrp: n(m[3]), unitPrice: n(m[5]), quantity: n(m[6]), uom: m[7] || '', gross: n(m[8]), discPct: n(m[9]), discAmt: n(m[10]), taxable: n(m[11]) };
  if (r.quantity === 0 && r.unitPrice > 0 && near(r.unitPrice, r.taxable, 0.06)) { r.quantity = 1; r.gross = r.unitPrice; }      // मात्रा ख़ाली छूटी, पैसे लगे
  if (!(r.quantity > 0) || !near(r.unitPrice * r.quantity, r.gross, 0.02 * r.quantity + r.gross * 0.005 + 0.05)) return null;
  if (!near(r.gross - r.discAmt, r.taxable, 0.06)) {
    if (!near(r.gross * (1 - r.discPct / 100), r.taxable, 0.06 + r.gross * 0.0006) && !(loose && r.taxable <= r.gross + 0.06)) return null;
    r.discAmt = Math.round((r.gross - r.taxable) * 100) / 100;
  }
  return r;
};
const plain = (t) => t.replace(/[₹%]/g, ' ').replace(/\bRs\.?\s*(?=\d)/gi, ' ').replace(/\s+/g, ' ').trim();

/** parts की तालिका — पंक्ति की जगह देखकर */
const rowsFromLayout = (lines) => {
  const rows = [];
  // कॉलम कहाँ से कहाँ तक: "Part No" शीर्षक के दाएँ किनारे से पहले = part no, बाद = नाम
  // (शीर्षक दो लाइन में टूटा हो सकता है, इसलिए दोनों शब्द आस-पास की लाइनों में खोजो)
  let head = null;
  const cellsIn = (re) => lines.flatMap(l => l.items.filter(c => re.test(c.s.trim())).map(c => ({ ...c, y: l.y })));
  const descs = cellsIn(/^Desc?ri?ption/i);
  for (const pn of cellsIn(/^Part\s*No/i)) {
    const ds = descs.find(d => d.p === pn.p && Math.abs(d.y - pn.y) < 14 && d.x > pn.x);
    if (ds) { head = { p: pn.p, y: Math.min(pn.y, ds.y), cut: Math.min(pn.x + pn.w, ds.x - 1), left: pn.x }; break; }
  }
  if (!head) return rows;
  const anchors = [];
  lines.forEach((l, idx) => {
    if (l.p === head.p && l.y >= head.y) return;
    const m = plain(l.text).match(TAIL);
    const r = m && rowFrom(m, true);
    if (!r) return;
    // पंक्ति में HSN (या उसकी जगह पहली रक़म) कहाँ है — उसके बाएँ वाला सब part no + नाम
    const words = l.items.filter(c => c.x > head.cut);
    const hs = words.find(c => r.hsn && c.s.trim().toUpperCase() === r.hsn) || words.find(c => n(c.s.replace(/[₹\s]/g, '')) === r.mrp && /^[₹\d.,\s]+$/.test(c.s));
    anchors.push({ l, idx, r, right: hs ? hs.x : Infinity, bits: [] });
  });
  if (!anchors.length) return rows;
  const used = new Set(anchors.map(a => a.idx));
  const isSr = (c) => !!c && /^\d{1,3}$/.test(c.s.trim()) && c.x + c.w <= head.left + 1;
  const endY = Math.min(...anchors.filter(a => a.l.p === head.p).map(a => a.l.y)) - 14;
  lines.forEach((l, idx) => {
    if (!used.has(idx) && /\b(Total|TAX\s*SUMMARY|Sr\s*No|HSN|Terms|Payment|Amount|SGST|CGST)\b/i.test(l.text)) return;
    if (!used.has(idx) && isSr(l.items[0])) { if (l.items.length > 3 && l.p === head.p && l.y > endY) rows.missed = (rows.missed || 0) + 1; return; }      // अपनी अलग पंक्ति है — पड़ोसी part में मत मिलाओ
    if (l.p === head.p && l.y >= head.y) return;
    // टूटी हुई लाइन सबसे पास वाली पंक्ति की है (ज़्यादा से ज़्यादा 14pt दूर)
    let best = null;
    for (const a of anchors) { const d = a.idx === idx ? -1 : a.l.p === l.p ? Math.abs(a.l.y - l.y) : 99; if (d < 14 && (!best || d < best.d)) best = { a, d }; }
    if (!best || (used.has(idx) && best.a.idx !== idx)) return;
    for (const c of l.items) if (c.x < best.a.right - 0.5) best.a.bits.push({ ...c, y: l.y });
  });
  for (const a of anchors) {
    let bits = a.bits.filter(c => !isSr(c));
    const sr = bits.filter(c => c.y === a.l.y).sort((x, y) => x.x - y.x)[0];
    if (sr && /^\d{1,3}$/.test(sr.s.trim()) && sr.x < head.cut) bits = bits.filter(c => c !== sr);
    const glue = (list) => {
      const ys = [...new Set(list.map(c => c.y))].sort((x, y) => y - x);
      return ys.map(y => joinCells(list.filter(c => c.y === y))).reduce((t, x) => (t ? t + (t.endsWith('-') ? '' : ' ') + x : x), '');
    };
    const partNo = glue(bits.filter(c => c.x < head.cut)), description = glue(bits.filter(c => c.x >= head.cut));
    if (partNo || description) rows.push({ ...a.r, partNo: partNo || description, description });
  }
  return rows;
};

/** जगह की जानकारी न हो (पुराना backend / OCR) → एक ही लंबी लाइन में से पंक्तियाँ */
const rowsFromText = (flat) => {
  const rows = [], t = plain(flat);
  const re = new RegExp(`(?:^|\\s)(\\d{1,2})\\s+((?=[\\w-]*\\d)(?:[A-Z0-9][\\w-]{0,17}-\\s[A-Z0-9]{2,10}|[A-Z0-9][\\w-]{1,18}(?:\\s?\\([A-Z]\\))?)|[A-Z]{2,8}(?:\\s?\\([A-Z]\\))?)\\s+(?:([A-Z][A-Z0-9 .,&'/*()-]{2,48}?)\\s+)?(\\d{4,10}|NA|0)\\s+${NUM}\\s+${NUM}\\s+${NUM}\\s+(\\d+(?:\\.\\d+)?)\\s+(?:([A-Za-z][A-Za-z,.'’]{0,6})\\s+)?${NUM}\\s+${NUM}\\s+${NUM}\\s+${NUM}(?=\\s|$)`, 'gi');
  let m;
  while ((m = re.exec(t)) !== null) {
    const r = rowFrom([null, null, m[4], m[5], m[6], m[7], m[8], m[9], m[10], m[11], m[12], m[13]]);
    if (!r) { re.lastIndex = m.index + 2; continue; }
    rows.push({ ...r, partNo: m[2].replace(/-\s+/, '-').trim(), description: (m[3] || '').trim() });
  }
  return rows;
};

const SHOP_PHONES = ['9713394738', '9340985435', '8103476883'];      // दुकान के अपने नंबर — ग्राहक के नहीं
const MON = { jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, oct:10, nov:11, dec:12 };
/** 24-11-2026 · 24/11/26 · 24-Nov-2026 → 2026-11-24 (भारतीय क्रम; महीना 12 से बड़ा निकले या तारीख़ आगे की हो तो उलटकर) */
const readDate = (raw) => {
  const m = String(raw || '').match(/(\d{1,2})[-/. ]([A-Za-z]{3,9}|\d{1,2})[-/. ](\d{2,4})/);
  if (!m) return '';
  const y = +(m[3].length === 2 ? '20' + m[3] : m[3]);
  let d = +m[1], mo = /\d/.test(m[2]) ? +m[2] : MON[m[2].slice(0, 3).toLowerCase()] || 0;
  const iso = (dd, mm) => (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31 ? `${y}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}` : '');
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const a = iso(d, mo), b = /\d/.test(m[2]) ? iso(mo, d) : '';
  if (a && a <= tomorrow) return a;
  return b && b <= tomorrow ? b : a || b;
};

const INV_NO = '((?:[A-Z]{2,6}\\s*/\\s*)?\\d{2,4}\\s*-\\s*\\d{2}\\s*[/ -]\\s*\\d{1,5}|[A-Z]{2,6}\\s*[/-]\\s*\\d{1,6}|\\d{1,6})(?![\\d/-])';

/** PDF के अंदर देखकर: गाड़ी का bill है या पार्ट्स का? (पता न चले तो '') */
const detectType = (t) => {
  const veh  = /Ex-?\s*Showroom\s*Price|Sold\s*To|Bill\s*book\s*No|Financer\s*Name/i.test(t) && /Chassis\s*No/i.test(t);
  const part = /Total\s*Parts\s*Amount|Part\s*No|HSN\s*\/\s*SAC|Job\s*card|Supplier\s*Details|Service\s*Type/i.test(t);
  return veh && !part ? 'vehicle' : part && !veh ? 'service' : '';
};

// ═══════════════════════════════════════════════════════════════════════════
// VP HONDA INVOICE PARSER
// ═══════════════════════════════════════════════════════════════════════════
export const parseVPHondaInvoice = (rawText, filename, cells = [], button = 'service') => {
  const layout = toLines(cells);
  const text = layout.length ? layout.map(l => l.text).join('\n') : rawText;
  const flat = text.replace(/\n/g,' ').replace(/\s+/g,' ');
  const seenType = detectType(flat);
  const type = seenType || button;
  const warnings = [], dms = type === 'service' ? dmsBill(layout) : null;      // 🆕

  const find = (patterns, fb='') => {
    for (const p of patterns) {
      const m = flat.match(p) || text.match(p);
      if (m) return (m[1]||m[0]).trim();
    }
    return fb;
  };

  // Invoice No — "876" या "SMH/25-26 257". ⚠️ न मिले तो random नंबर नहीं — खाली छोड़ो (import रुकेगा)
  const fileNo = filename.match(/^[_\s]*(\d{1,5})(?=[_\s-])/);
  const invoiceNumber = (find([
    new RegExp(`Invoice\\s*No\\.?[\\s:-]*${INV_NO}`, 'i'),
    new RegExp(`Invoice\\s*#\\s*${INV_NO}`, 'i'),
    new RegExp(`Bill\\s*No\\.?[\\s:-]*${INV_NO}`, 'i'),
  ]) || (type === 'service' && fileNo ? fileNo[1] : '')).toUpperCase().replace(/\s*([/-])\s*/g, '$1').replace(/\s+/g, ' ');

  // Date
  const found = readDate(find([
    /Invoice\s*Date\s*[:-]*\s*(\d{1,2}[-/. ](?:\d{1,2}|[A-Za-z]{3,9})[-/. ]\d{2,4})/i,
    /Date\s*[:-]\s*(\d{1,2}[-/]\d{1,2}[-/]\d{4})/i,
    /(\d{2}-\d{2}-\d{4})/,
  ]));
  const invoiceDate = found || new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  if (!found) warnings.push('तारीख़ नहीं पढ़ी गई — आज की डाली');

  // Customer name — पहले PDF के अंदर का नाम, न मिले तो file का नाम (जैसे _522_SANJAY_JATAV.pdf)
  let customerName = '', fatherName = '';
  const sold = flat.match(/Sold\s*To\s*:?\s*(.+?)\s+([SDWFC]\/O)\s*(.*?)\s*(?=Invoice\s*Date|Mobile|IRN|Address)/i);
  if (type === 'vehicle') {
    if (sold) { customerName = sold[1]; fatherName = sold[3]; }
    else customerName = find([/Sold\s*To\s*:?\s*([A-Z][A-Z .]{2,50}?)(?=\s+(?:Invoice|Mobile|IRN|Address))/i]);
  }
  if (!customerName) {
    const allLN = [];
    const lnRe = /Le(?:a)?gal\s*Name\s*[:-]*\s*([A-Z][A-Z .]{2,50}?)(?=\s+(?:Address|Father|Phone|Dist|City|State|PIN|Email|Aadhar|PAN|GSTIN|Customer|Narsing))/gi;
    let lnM;
    while ((lnM = lnRe.exec(flat)) !== null) allLN.push(lnM[1].trim());
    customerName = allLN.find(x => !/V\s*P\s*HONDA|DEALER|VPHONDA|^\s*(?:FATHER|LEA?GAL|CUSTOMER)?\s*NAME\b|^\s*(?:ADDRESS|DIST|STATE|PHONE|PLACE|BILL)\b/i.test(x)) || '';
  }
  if (!customerName) {
    const fnClean = filename.replace(/\.pdf$/i,'').replace(/\s*\(\d+\)$/,'').replace(/^[_\d]+/,'').replace(/[_]+/g,' ').trim();
    if (fnClean.length > 2 && !/^(unknown|tax invoice|invoice|bill|document|scan)/i.test(fnClean)) customerName = fnClean;
  }
  customerName = customerName.replace(/^[\s:.-]+/, '').toUpperCase() || 'Unknown';

  // Phone
  // ⚠️ bill में पहला नंबर दुकान का अपना होता है — उसे छोड़कर ग्राहक वाला लो
  const customerPhone = [...flat.matchAll(/(?:Phone\s*\(M\)|Mobile|Mob\s*No)\s*[:-]*\s*([6-9]\d{9})/gi), ...flat.matchAll(/(?:^|\D)([6-9]\d{9})(?!\d)/g)]
    .map(x => x[1]).find(x => !SHOP_PHONES.includes(x)) || '';

  // Vehicle model — "Model No : SP125 DLX DISK"
  const vehicle = find([
    /Model\s*No\s*[:-]*\s*([A-Z][A-Z0-9 .+/-]{2,30}?)(?=\s+(?:Colour|Color|Engine|Frame|Job\s*card|Service|Sale|Model\s*Code|YES|NO)\b)/i,
    /Vehicle\s*Name\s*[:-]*\s*([A-Z][A-Z0-9 .+/-]{2,30}?)(?=\s+(?:Service|Colour|Menu)\b)/i,
    /(?:Activa|Shine|Hornet|SP\s*125|CB\d|NXR|Dio|Grazia|Unicorn|Livo|Dream)\s*[A-Z0-9 ]{0,20}/i,
  ]);

  // Reg No — "Veh Number :- MP04WA9535"
  const regNo = find([
    /Veh(?:icle)?\s*Number\s*[:-]+\s*([A-Z]{2}\s*\d{2}\s*[A-Z]{1,3}\s*\d{4})/i,
    /\b([A-Z]{2}\d{2}[A-Z]{1,3}\d{4})\b/,
  ]);

  const frameNo  = find([/(?:Frame|Chassis)\s*No\s*[:-]*\s*(?=[A-Z0-9]*\d)([A-Z0-9]{14,20})\b/i, /\b(ME4[A-Z0-9]{14})\b/]).toUpperCase();
  const engineNo = find([/Engine\s*No\s*[:-]*\s*(?=[A-Z0-9]*\d)([A-Z0-9]{10,16})\b/i, /\b([A-Z]{2}\d{2}[A-Z]{1,2}\d{6,8})\b/]).toUpperCase();
  const paymentMode = find([/Payment\s*Mode\s*[:-]*\s*(CASH|FINANCE|CHEQUE|UPI|NEFT|DD)/i], 'CASH');
  
  // Service details
  const serviceKm = find([/Service\s*KM\s*[:-]*\s*(\d{1,6})/i]);
  const serviceType = find([/Service\s*Type\s*[:-]*\s*(FREE|PAID)/i]);
  let serviceNumber = '';
  const svcM = flat.match(/(\d+)\s*(?:st|nd|rd|th)\s*Service/i);
  if (svcM) serviceNumber = svcM[1];
  // (पहले यहाँ ग्राहक ID "SMH/2" से 2nd service मान ली जाती थी — ग़लत सर्विस-तारीख़ बनती थी. हटाया)

  // Total — "Total Invoice Value(In Figure) ₹ 861.00"
  const veh = type !== 'vehicle' ? '' : find([/Invoice\s*Total\s*[₹Rs.\s]*([\d,]+(?:\.\d+)?)/i, /Ex-?\s*Showroom\s*Price\s*[₹Rs.\s]*([\d,]+(?:\.\d+)?)/i]);
  const rawTotal = veh || find([
    /Total\s*Invoice\s*Value\s*\([Ii]n\s*[Ff]igure\)\s*[₹Rs.\s]*([\d,]+\.\d{2})/i,
    /Total\s*Invoice\s*Value[^₹]*[₹]\s*([\d,]+\.\d{2})/i,
    /Invoice\s*Value\(?[Ii]n\s*[Ff]igure\)?[₹Rs.\s]*([\d,]+\.\d{2})/i,
    /Grand\s*Total[^₹]*[₹]\s*([\d,]+\.\d{2})/i,
    /Total\s*Parts\s*Amount[^₹]*[₹]\s*([\d,]+\.\d{2})/i,
    /₹\s*([\d,]+\.\d{2})\s*Total\s*Labour/i,
  ]);
  const pdfTotal = dms?.total || parseFloat((rawTotal||'0').replace(/,/g,'')) || 0;

  // fallbackTotal removed — unreliable

  const rawTax = find([
    /Total\s*Tax\s*Amount\s*[:-]?\s*[₹Rs.\s]*([\d,]+\.\d{2})/i,
    
  ]);
  const gst2 = (k) => n(find([new RegExp(`${k}\\s*@?\\s*[\\d.]*\\s*%\\s*[₹Rs.\\s]*([\\d,]+\\.\\d{1,2})`, 'i')]));
  const taxAmount = type === 'vehicle' ? Math.round((gst2('SGST') + gst2('CGST')) * 100) / 100 : parseFloat((rawTax||'0').replace(/,/g,'')) || 0;

  // ── Parts extraction — VP Honda Invoice format ───────────────────────────────
  // PDF table: SrNo PartNo HSN MRP MRPdisc% ₹UnitPrice Qty UoM ₹TotalAmt Disc% ₹DiscAmt ₹TaxableAmt
  // Descriptions appear separately in PDF — use lookup
  const items = [];
  let partRows = null;
  
  const NOISE = /^(GSTIN|BCYPD|VPHONDA|STATE|PHONE|EMAIL|ADDRES|NARSIN|PARWAL|BHOPAL|JHIRNI|CICPJ|PRINT|SCAN|Total|HSN|SAC|SGST|CGST|IGST|Cess|Rate|Amou)/i;

  // Honda part description lookup (common service parts)
  const DESC_MAP = {
    // ── Service parts (original) ──────────────────────────────────────────
    '08233-2MA-F1LG1': 'ENGINE OIL ILIN 900ML 5W30MA',
    '08233-2MAF1LG1':  'ENGINE OIL ILIN 900ML 5W30MA',
    '08233-2MB-F0LG1': 'ENGINE OIL 600ML 5W30MA',
    '15412-K0N-D01':   'FILTER COMP ENGINE OIL', '15412-K0N-D00': 'FILTER COMP ENGINE OIL',
    '15412-K0N-DO1':   'FILTER COMP ENGINE OIL',
    '17220-K0N-D00':   'ELEMENT COMP AIR CLEANER',
    '17220-K0N-D0C':   'ELEMENT COMP AIR CLEANER',
    '17220-K0N-DOO':   'ELEMENT COMP AIR CLEANER',
    '17210-K0N-D00':   'ELEMENT AIR CLEANER',
    '17210-K0L-D00':   'ELEMENT AIR CLEANER',
    '17210-K3C-D10':   'ELEMENT AIR CLEANER',
    '17210-KVT-D00':   'ELEMENT AIR CLEANER',
    '17211-K14-901':   'ELEMENT COMP AIR CLEANER',
    '17211-KTE-651':   'ELEMENT COMP AIR CLEANER',
    '94109-12000':     'WASHER 12MM DRAIN',
    '94109-14000':     'WASHER 14MM DRAIN',
    '91307-KRM-840':   'O-RING 18X31',
    '91307-KRM-841':   'O-RING 18X31',
    '91306-KYJ-840':   'O-RING',
    '06455-KYJ-930':   'PAD SET FR', '06455-KYJ-940': 'PAD SET FR',
    '06455-K0N-D01':   'PAD SET FR', '06455-K44-D01': 'PAD SET FR',
    '06455-K0V-AG1':   'PAD SET FR BRAKE', '06455-K67-951': 'PAD SET FR',
    '06455-KPP-N02':   'PAD SET FR BRAKE',
    '06435-KYJ-930':   'SHOE SET RR BRAKE', '06435-K0N-D01': 'SHOE SET RR BRAKE',
    '06430-KWP-900':   'SHOE SET BRAKE', '06430-K3C-D10': 'SHOE SET BRAKE',
    '06410-K67-900':   'DAMPER SET WHEEL', '06410-KWS-901': 'DAMPER SET WHEEL',
    '42711-K0N-D01':   'TIRE RR', '42711-KYJ-901': 'TIRE RR',
    '22401-K0N-D01':   'CLUTCH CABLE',
    '22870-K0N-D00':   'CABLE COMP CLUTCH', '22870-K0N-601': 'CABLE COMP CLUTCH',
    '23100-K0N-D01':   'CHAIN DRIVE',
    '32213850-784007020': 'HONDA CHAIN CLEANER & LUBE 400ML',
    '32213850-764007020': 'HONDA CHAIN CLEANER & LUBE 400ML',
    '18291-K0N-D00':   'GASKET EX PIPE',
    '30410-K0N-D01':   'SPARK PLUG',
    '88210-K38-041ZA': 'MIRROR COMP R*NH1*', '88210-K38-941ZA': 'MIRROR COMP R*NH1*',
    '88210-K0P-D00ZA': 'MIRROR COMP L', '88220-K0P-D00ZA': 'MIRROR COMP R',
    '88220-K38-941ZA': 'MIRROR COMP L*NH1*',
    '50661-K0N-D00':   'RUBBER MAIN STEP', '50661-KYJ-900': 'RUBBER MAIN STEP',
    // ── Parts from Excel (parts.xlsx) ────────────────────────────────────
    '01721-K0L-D00':   'AIR FILTER AND SEAL KIT',
    '02212-K0N-A00':   'CLUTCH ASSY KIT', '02220-K0N-A00': 'CLUTCH PLATE KIT',
    '02380-K0N-D01':   'CHAIN SPROCKET KIT', '02380-K14-910': 'CHAIN SPROCKET KIT',
    '02380-KTE-P11':   'CHAIN SPROCKET KIT SHINE', '02380-KWB-601': 'CHAIN SPROCKET KIT',
    '06303-K0L-D00':   'BRACKET FR NUMBER PLATE',
    '070ST-KOL-008':   'DLC COUPLER',
    '08270-99903':     'BRAKE FLUID DOT-3',
    '08307-COM-A00':   'CUSHION OIL TYPE 2F',
    '09105-KTE-A00':   'WHEEL BEARING KIT REAR', '09105-KTE-A01': 'WHEEL BEARING KIT REAR',
    '09106-KTE-A01':   'WHEEL BEARING KIT FRONT',
    '11394-K0N-D00':   'GASKET R CRANKCASE COVER', '11394-K3C-D11': 'GASKET R COVER',
    '12391-K0N-D01':   'GASKET COMP HEAD COVER', '12391-K0P-D01': 'GASKET COMP CYLINDER HEAD',
    '12391-K0V-A01':   'GASKET COMP HEAD COVER', '12391-KRM-840': 'GASKET HEAD COVER',
    '12391-KWP-900':   'GASKET HEAD COVER',
    '16707-K0L-D01':   'FILTER SET', '16707-K0Y-D01': 'FILTER SET',
    '17611-KFN-850':   'CUSHION FR FUEL TANK',
    '17910-K0L-601':   'CABLE COMP A THROTTLE', '17910-K0N-601': 'CABLE COMP A THROTTLE',
    '17910-K0N-D81':   'CABLE COMP A THROTTLE', '17910-K0P-661': 'CABLE COMP A THROTTLE',
    '17910-K0P-671':   'CABLE COMP A THROTTLE', '17910-K0P-DA1': 'CABLE COMP A THROTTLE',
    '17910-K0V-B01':   'CABLE COMP A THROTTLE', '17910-K3C-D11': 'CABLE COMP A THROTTLE',
    '17910-KTE-911':   'CABLE COMP THROTTLE',
    '17920-K0L-601':   'CABLE COMP B THROTTLE', '17920-K0N-D01': 'CABLE COMP B THROTTLE',
    '17920-K0N-D81':   'CABLE COMP B THROTTLE', '17920-K0P-661': 'CABLE COMP B THROTTLE',
    '17920-K0P-671':   'CABLE COMP B THROTTLE', '17920-K0P-DA1': 'CABLE COMP B THROTTLE',
    '17920-K0V-A01':   'CABLE COMP B THROTTLE', '17920-K0V-B01': 'CABLE COMP B THROTTLE',
    '17920-K3C-D11':   'CABLE COMP B THROTTLE', '17920-KWP-305': 'CABLE SET THROTTLE',
    '18355-KON-DJO':   'COVER MUFFLER',
    '21395-K0L-D00':   'GASKET TRANSMISSION CASE',
    '22100-KWP-D01':   'OUTER COMP CLUTCH',
    '22120-K0N-D01':   'CENTER CLUTCH', '22120-K0V-A02': 'CENTER CLUTCH',
    '22123-K0P-D00':   'ROLLER SET WEIGHT',
    '22201-K0V-A02':   'DISK CLUTCH FRICTION', '22201-K55-602': 'DISK CLUTCH FRICTION',
    '22202-K0V-B01':   'DISK B CLUTCH FRICTION',
    '22321-K0V-A02':   'PLATE CLUTCH', '22321-KWB-601': 'PLATE CLUTCH',
    '22355-K0N-D01':   'PLATE CLUTCH PRESSURE', '22355-K55-602': 'PLATE CLUTCH PRESSURE',
    '22535-K0P-D00':   'WEIGHT SET CLUTCH',
    '23100-K0L-D01':   'BELT DRIVE', '23100-K0P-D01': 'BELT DRIVE',
    '23100-K24-901':   'BELT DRIVE', '23100-K24-903': 'BELT DRIVE',
    '23411-K0P-600':   'SHAFT DRIVE', '23421-K0P-D00': 'SHAFT COUNTER',
    '23422-K0P-600':   'GEAR COUNTER', '23430-K0P-DA1': 'GEAR COMP FINAL',
    '30400-K0V-A21':   'ENGINE CONTROL UNIT',
    '30700-K0L-D01':   'CAP ASSY NOISE SUPPRESSOR', '30700-K0V-A01': 'CAP ASSY NOISE SUPPRESSOR',
    '31906-KTE-911':   'PLUG SPARK (UR6DC)', '31917-KWP-D01': 'SPARK PLUG MR7C-9N',
    '32100-K0V-BK0':   'HARNESS WIRE',
    '33400-K0N-D01':   'LIGHT ASSY WINKER R FR', '33400-KWS-901': 'WINKER ASSY R FR',
    '33450-K0N-D01':   'LIGHT ASSY WINKER L FR', '33450-KWS-901': 'WINKER ASSY L FR',
    '33600-K0N-D01':   'LIGHT ASSY WINKER R RR', '33600-K0V-A01': 'WINKER ASSY R RR',
    '33650-K0N-D01':   'LIGHT ASSY WINKER L RR', '33650-K21-901': 'WINKER ASSY L RR',
    '33703-K0V-A01':   'COMP TAIL LIGHT', '33705-K0V-AC1': 'SOCKET COMP',
    '34901-KVN-971':   'BULB HEAD LIGHT (HS1)', '34904-KTE-910': 'BULB WINKER LIGHT (AMBER)',
    '34906-GBG-750':   'BULB TAIL LIGHT', '34909-KVE-900': 'BULB WEDGE BASE',
    '34930-KWA-930':   'BULB AMBER RR (12V 10W)',
    '35010-K0L-D00':   'KEY SET', '35010-K0V-AC1': 'KEY SET',
    '35130-K0L-D01':   'SW UNIT ENG STOP START', '35180-KWP-901': 'SW UNIT HORN',
    '35330-KYJ-901':   'SW COMP FR LEVER', '35340-KSP-B51': 'SW ASSY FR STOP',
    '35750-KWS-901':   'CONTACT NEUTRAL SWITCH',
    '38110-K0L-D01':   'HORN COMP', '38110-K0N-D81': 'HORN COMP',
    '38220-SNA-A51':   'BLADE FUSE 15A', '38221-SNA-A61': 'BLADE FUSE 20A',
    '43450-K0P-D01':   'CABLE COMP RR BRAKE', '43450-KWP-G12': 'CABLE COMP RR BRAKE',
    '43455-KSP-900':   'JOINT BRAKE ARM',
    '44820-KTE-911':   'GEAR SET SPEEDOMETER', '44820-KWP-900': 'GEAR SET SPEEDOMETER',
    '44830-K14-900':   'CABLE COMP SPEEDOMETER', '44830-KVT-940': 'CABLE COMP SPEEDOMETER',
    '45251-K0N-D01':   'DISK FR BRAKE',
    '45440-K86-D32':   'CABLE COMP LH FR BRAKE', '45440-KWP-G12': 'CABLE COMP LH FR BRAKE',
    '45450-K86-D32':   'CABLE COMP RH FR BRAKE', '45450-KWP-910': 'CABLE COMP FR BRAKE',
    '45450-KWP-G12':   'CABLE COMP RH FR BRAKE',
    '50281-KON-D00':   'GROMMET SHROUD',
    '50530-K0N-D00':   'BAR COMP SIDE STAND', '50530-K0N-D20': 'BAR COMP SIDE STAND',
    '50610-K0N-D00':   'BAR COMP STEP',
    '51490-K0L-D02':   'SEAL SET FR FORK', '51490-K14-C01': 'SEAL SET FR FORK',
    '51490-K23-902':   'SEAL SET FR FORK', '51490-KRM-852': 'SEAL SET FR FORK',
    '51490-KST-305':   'SEAL SET FR FORK', '51490-KTE-602': 'SEAL SET FR FORK',
    '51490-KWL-003':   'SEAL SET FR FORK',
    '53105-KRC-900':   'END STEERING HANDLE',
    '53140-K0N-D00':   'GRIP COMP THROTTLE', '53140-K38-940': 'GRIP COMP THROTTLE',
    '53146-KRB-901':   'GRIP COMP THROTTLE',
    '53172-K0P-DA0':   'BRACKET L BRAKE LEVER', '53172-KWP-910': 'BRACKET L BRAKE LEVER',
    '53175-K0N0-D01':  'LEVER COMP R HANDLE', '53175-KVG-A21': 'LEVER R STEERING HANDLE',
    '53175-KWP-D00':   'LEVER R STEERING HANDLE',
    '53178-K0N-D00':   'LEVER COMP L HANDLE', '53178-KWP-D00': 'LEVER L STEERING HANDLE',
    '53209-GAH-000':   'CLIP HEAD LIGHT', '53250-K0P-D00ZA': 'COVER COMP HANDLE RR',
    '61200-K0V-AJ0ZG': 'SET ILLUS FR COWL', '61220-K0V-A00ZA': 'SET ILLUS WINDSCREEN',
    '61300-K3C-D10ZD': 'SET ILLUS FR VISOR', '61306-K1K-D50ZC': 'GARNISH L FR',
    '61310-K0N-D00ZE': 'SET ILLUS R FR GARNISH', '61310-K0N-DU0ZD': 'SET ILLUS R FR GARNISH',
    '61311-K0N-DZ0':   'COVER H L RR', '61311-KTE-D80': 'COVER HEAD LIGHT RR',
    '67111-K0V-A00':   'GARNISH SCREEN', '77156-K0N-D01': 'CABLE COMP SEAT LOCK',
    '80101-K0V-AJ0':   'FENDER REAR',
    '83551-300-000':   'GROMMET AIR CLEANER', '83551-376-00': 'GROMMET SIDE COVER',
    '90103-K38-940':   'BOLT ADAPTER 10MM', '90104-KT2-000': 'SCREW SPL 6X14',
    '90108-KZL-860':   'BOLT SIDE STAND PIVOT',
    '90116-SO0-003':   'CLIP BPR SEAL', '90116-SP0-003': 'CLIP BPR SEAL',
    '90201-MW3-620':   'NUT HEX 10MM',
    '91003-K0P-D01':   'BEARING BALL RADIAL 6301', '91006-KWP-G31': 'BEARING BALL RADIAL 6201',
    '91007-KWP-G32':   'BEARING BALL RADIAL 6202', '91009-K0J-N01': 'BEARING BALL RADIAL 60/22',
    '91104-KCW-880':   'BEARING BALL RADIAL 6204',
    '91202-K0V-A01':   'OIL SEAL 12X22X5', '91203-K0V-A01': 'OIL SEAL 20X32X6',
    '91210-K0N-D01':   'OIL SEAL 22.3X32X6',
    '95015-42000':     'NUT ADJUST', '98200-40750': 'FUSE 7.5A (MINI)',
    'CEAT-90/100-10':  'SCOTTY TYRE',
    'P05':             'NO. PLATE COVER', 'P05 (B)': 'NO. PLATE COVER',
    'CONSUM':          'CONSUMABLE CHARGES', 'LABOUR': 'LABOUR CHARGES',
  };

  // Try to find descriptions from text for unknown parts
  const findDescription = (partNo) => {
    // Check known parts first
    const upper = partNo.toUpperCase().trim();
    for (const [key, desc] of Object.entries(DESC_MAP)) {
      if (upper.includes(key.toUpperCase()) || key.toUpperCase().includes(upper)) return desc;
    }
    // Try to find description near part number in text
    const idx = flat.indexOf(partNo);
    if (idx >= 0) {
      const before = flat.slice(Math.max(0, idx - 100), idx);
      const descMatch = before.match(/([A-Z][A-Z \/\-\.]{3,40})\s*$/);
      if (descMatch && !NOISE.test(descMatch[1])) return descMatch[1].trim();
    }
    return partNo; // fallback to part number
  };

  // PRIMARY: पहले काग़ज़ की जगह देखकर, फिर text से. हर पंक्ति का गणित जाँचा जाता है.
  // ⚠️ एक ही part दो पंक्तियों में हो तो दोनों रखो — पहले दूसरी छूट जाती थी, इसलिए गिनती कम आती थी
  if (type !== 'vehicle') {
    const fromLayout = partRows = dms ? dms.rows : rowsFromLayout(layout), fromText = fromLayout.length || dms ? [] : rowsFromText(rawText);
    for (const r of [...fromLayout, ...fromText]) {
      if (NOISE.test(r.partNo)) continue;
      const known = (dms && !r.work && DESC_MAP[r.partNo]) || r.description || findDescription(r.partNo);      // नए रूप में नाम बीच से टूटा छपता है: जाना-पहचाना part हो तो पूरा नाम
      items.push({ srNo: items.length + 1, partNo: r.partNo, description: known, hsn: r.hsn, hsnCode: r.hsn, mrp: r.mrp, unitPrice: r.unitPrice,
        quantity: r.quantity, qty: r.quantity, total: r.taxable, taxableAmount: r.taxable, discPct: r.discPct, discount: r.discPct, discAmt: r.discAmt });
    }
  }

  // STRATEGY B: fallback — only if rowPat found nothing
  if (items.length === 0 && type !== 'vehicle') {
    const KNOWN_PARTS = Object.keys(DESC_MAP).filter(k => k !== 'P05' && k !== 'P05 (B)' && k !== 'CONSUM' && k !== 'LABOUR' && k !== 'CEAT-90/100-10');
    
    const allLines = text.split('\n').map(l => l.trim()).filter(Boolean);
    
    for (const line of allLines) {
      // Skip non-parts lines
      if (/^(Total|HSN|SAC|GSTIN|SGST|CGST|IGST|Rate|Amount|Cess|Narsin|Phone|Email|Address|Dealer|State|PIN|Dist|City|PAN|Frame|Engine|Model|Colour|Jobcard|Service|Menu|Pick|Sale|Selling|Invoice|Order|Document|Customer|Leagal|Father|Aadhar|Bill|Place)/i.test(line)) continue;
      
      // Count ₹ amounts in line
      const amounts = [];
      const amRe = /₹\s*([\d,]+\.\d{2})/g;
      let am;
      while ((am = amRe.exec(line)) !== null) {
        amounts.push(parseFloat(am[1].replace(/,/g, '')));
      }
      if (amounts.length < 2) continue; // Need at least 2 ₹ values for a parts row
      
      // Extract part number: strip leading SrNo (1-2 digits), then match Honda pattern
      // Line starts with: SrNo(1-2d) + PartNo + HSN(7-8d) + MRP(1-3d) + Disc(1-3d) + ₹
      const beforeFirstRupee = line.split('₹')[0].trim();
      let partNo = '';
      
      // Method 1: Match against known parts
      for (const known of KNOWN_PARTS) {
        if (beforeFirstRupee.includes(known)) {
          partNo = known;
          break;
        }
      }
      
      // Method 2: Smart extraction — Honda parts: various lengths
      if (!partNo) {
        let cleaned = beforeFirstRupee;
        const dashIdx = cleaned.indexOf('-');
        if (dashIdx >= 4) {
          const digitsBeforeDash = cleaned.slice(0, dashIdx);
          if (/^\d+$/.test(digitsBeforeDash)) {
            // Strip SrNo: 1-digit if 6 chars (1+5), 2-digit if 7 chars (2+5), etc.
            const partStartLen = 5; // Honda parts start with 5 digits typically
            const srNoLen = digitsBeforeDash.length - partStartLen;
            if (srNoLen >= 1 && srNoLen <= 2) {
              cleaned = cleaned.slice(srNoLen);
            } else if (digitsBeforeDash.length >= 9) {
              // 8-digit part (like 32213850): SrNo = total - 8
              const srNo8 = digitsBeforeDash.length - 8;
              if (srNo8 >= 1 && srNo8 <= 2) cleaned = cleaned.slice(srNo8);
              else cleaned = cleaned.slice(1); // default: strip 1 digit SrNo
            }
          }
          // Match Honda part patterns:
          // A: 5dig-3alphanum-4to6alphanum (08233-2MA-F1LG1)
          // B: 5dig-5to6dig (94109-12000)
          // C: 8dig-9dig (32213850-784007020)
          const partMatch = cleaned.match(/^(\d{4,8}-[A-Z0-9]{1,4}-[A-Z0-9]{1,6}|\d{4,8}-\d{4,9})/);
          if (partMatch) {
            partNo = partMatch[1];
          }
        }
      }
      
      // Method 3: CONSUM / Labour / P05
      if (!partNo) {
        if (/CONSUM/i.test(line)) partNo = 'CONSUM';
        else if (/P05/i.test(beforeFirstRupee)) partNo = 'P05';
        else if (/Labour|Labor/i.test(line)) partNo = 'LABOUR';
      }
      
      // Method 4: Any alphanumeric with dash pattern not yet matched
      if (!partNo && beforeFirstRupee.match(/[A-Z]/i)) {
        const genMatch = beforeFirstRupee.match(/\d*([A-Z0-9]{2,5}-[A-Z0-9]{2,10}(?:-[A-Z0-9]{2,8})?)/i);
        if (genMatch && genMatch[1].length >= 5) partNo = genMatch[1];
      }
      
      if (!partNo) continue;
      if (items.find(i => i.partNo === partNo)) continue; // Skip duplicates
      
      // amounts: [unitPrice, totalAmt, discAmt, taxableAmt] — last one is taxable
      const taxableAmt = amounts[amounts.length - 1]; // Last ₹ = Taxable Amount
      const unitPrice = amounts[0]; // First ₹ = Unit Price
      
      // Extract MRP from text between part number and first ₹
      let mrp = unitPrice; // default fallback
      if (partNo && beforeFirstRupee.length > partNo.length + 5) {
        // After partNo, text has: HSN(7-8 digits) + MRP(2-6 digits) + Disc%(1-3 digits)
        const afterPart = beforeFirstRupee.slice(beforeFirstRupee.indexOf(partNo) + partNo.length);
        const nums = afterPart.match(/\d+/g);
        if (nums && nums.length >= 2) {
          // First number = HSN (7-8 digits), second = MRP, third = disc%
          const possibleMRP = nums.find((n, i) => i > 0 && n.length >= 2 && n.length <= 6 && parseInt(n) > 5);
          if (possibleMRP) mrp = parseFloat(possibleMRP);
        }
      }
      
      // Detect quantity from line
      // ⚠️ पहले यहाँ "Service KM : 7648 … NO" वाला 7648 मात्रा बन जाता था. अब मात्रा = जोड़ ÷ दाम
      const qty = unitPrice > 0 && amounts.length >= 3 ? Math.max(1, Math.round(amounts[1] / unitPrice)) : 1;
      
      // Determine GST: CONSUM has 20% disc = 0% GST, others have 5% disc = 18% GST (9+9)
      // From TAX SUMMARY: items with HSN "NA" have 0% GST rate
      const isZeroGST = partNo === 'CONSUM';
      const gstRate = isZeroGST ? 0 : 18;
      
      const desc = findDescription(partNo);
      items.push({
        srNo: items.length + 1, partNo, hsn: '', description: desc,
        mrp, unitPrice, quantity: qty, qty,
        total: taxableAmt, taxableAmount: taxableAmt, gstRate, gstAmount: isZeroGST ? 0 : +(taxableAmt * 0.18).toFixed(2),
      });
    }
    
    if (items.length > 0) console.log('📦 Strategy B:', items.length, items.map(i => i.partNo + ':₹' + i.total));
  }

  // ── हर पंक्ति का GST — bill की TAX SUMMARY में छपी दर ही लो; न मिले तो HSN "NA" = 0%, बाक़ी 18% ──
  const rates = new Map();
  for (const l of layout) {
    const m = l.text.replace(/\bnt\b/gi, ' ').replace(/[₹%,]/g, '').replace(/\s+/g, ' ').trim().match(/^(\d{1,2}) (\d{4,10}|NA|0) ([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)(?: [\d.]+)*$/i);
    if (m && n(m[4]) <= 20 && n(m[4]) === n(m[6]) && near(n(m[3]) * n(m[4]) / 100, n(m[5]), 0.06)) rates.set(+m[1], { taxable: n(m[3]), rate: n(m[4]) * 2 });
  }
  items.forEach((item, i) => {
    const seen = rates.get(i + 1), hsnVal = String(item.hsn || '').trim().toUpperCase(), pn = String(item.partNo || '').toUpperCase();
    item.gstRate = seen && near(seen.taxable, item.total, 0.06) ? seen.rate : hsnVal === 'NA' || pn === 'CONSUM' || pn.startsWith('P05') ? 0 : 18;
    item.gstAmount = Math.round(item.total * item.gstRate) / 100;
    item.sgst = item.cgst = Math.round(item.gstAmount / 2 * 100) / 100;
  });

  const itemsTotal = items.reduce((s,i) => s + (i.total||0), 0);
  const itemsGst   = items.reduce((s,i) => s + (i.gstAmount||0), 0);
  
  // ── Use PDF's Total Invoice Value & Total Tax Amount (most accurate) ───────
  let subtotal, gstRate, gstAmount, finalTotal;
  
  const effectiveTotal = pdfTotal;
  if (effectiveTotal > 0 && taxAmount > 0) {
    // PDF has both — use directly
    finalTotal = pdfTotal;
    gstAmount  = taxAmount;
    subtotal   = dms && itemsTotal > 0 ? Math.round(itemsTotal * 100) / 100 : finalTotal - gstAmount;      // 🆕 नए bill में पैसे पूरे किए हुए हैं (1132.82 → 1133)
  } else if (effectiveTotal > 0) {
    // PDF has total but no tax line — back-calculate from per-item GST
    finalTotal = pdfTotal;
    gstAmount  = itemsGst;
    subtotal   = itemsTotal;
  } else if (taxAmount > 0) {
    subtotal   = itemsTotal;
    gstAmount  = taxAmount;
    finalTotal = subtotal + gstAmount;
  } else {
    // No PDF totals — calculate from items
    subtotal   = itemsTotal;
    gstAmount  = itemsGst;
    finalTotal = Math.round((subtotal + gstAmount) * 100) / 100;
  }
  
  gstRate = subtotal > 0 ? Math.round(gstAmount / subtotal * 100) : 0;

  // If finalTotal still 0 but items exist, calculate correctly
  if (finalTotal === 0 && itemsTotal > 0) {
    subtotal = itemsTotal;
    // Calculate GST from individual items (some 18%, some 0%)
    gstAmount = items.reduce((sum, item) => sum + (item.gstAmount || 0), 0);
    gstAmount = +gstAmount.toFixed(2);
    finalTotal = +(subtotal + gstAmount).toFixed(2);
    gstRate = subtotal > 0 ? Math.round(gstAmount / subtotal * 100) : 0;
  }

  console.log('📊 Totals:', { itemsTotal, pdfTotal, taxAmount, itemsGst, subtotal, gstRate: gstRate+'%', gstAmount, finalTotal });

  // ── जाँच: parts का जोड़ bill में छपे जोड़ से मिलता है? (bill में "Total Parts Amount" GST समेत छपता है) ──
  const labour = type === 'service' ? n(find([/Total\s*Labour\s*\/?\s*Service\s*Amount\s*[:-]?\s*[₹Rs.\s]*([\d,]+\.\d{2})/i])) : 0;
  if (type === 'service') {
    const printed = n(find([/Total\s*Parts\s*Amount\s*[:-]?\s*[₹Rs.\s]*([\d,]+\.\d{2})/i])), withGst = itemsTotal + itemsGst;
    if (!items.length) warnings.push('parts की पंक्तियाँ नहीं पढ़ी गईं');
    else if (printed > 0 && Math.min(Math.abs(printed - withGst), Math.abs(printed - itemsTotal), Math.abs(printed + labour - withGst)) > 1.5) warnings.push(`parts का जोड़ ₹${withGst.toFixed(2)}, bill में ₹${printed.toFixed(2)} — bill खोलकर मिलाएँ`);
    else if (partRows?.missed) warnings.push(`${partRows.missed} पंक्ति नहीं पढ़ी गई — bill खोलकर मिलाएँ`);
  }
  if (dms?.bad) warnings.push(`${dms.bad} पंक्ति का हिसाब नहीं मिला, bill खोलकर मिलाएँ`);      // 🆕
  if (!(finalTotal > 0)) warnings.push('रक़म नहीं पढ़ी गई');

  // गाड़ी वाले bill की तालिका:  Model | Variant | Color | HSN | Chassis No | Engine No.  मॉडल दो लाइन में टूटता है ("ACTIVA DLX-" / "OBD2B"),
  // इसलिए हर शब्द को उसके ऊपर लिखे शीर्षक के नीचे वाले खाने में डालो
  let model = vehicle ? vehicle.trim() : '', color = '';
  const extra = {};
  const under = (heads, stopRe) => {                                    // शीर्षक वाली लाइन ढूँढो → उसके नीचे के खाने
    const hi = layout.findIndex(l => heads.every(([, re]) => l.items.some(c => re.test(c.s.trim()))));
    if (hi < 0) return null;
    const mid = c => c.x + c.w / 2, cols = heads.map(([k, re]) => ({ k, x: mid(layout[hi].items.find(c => re.test(c.s.trim()))) })), got = {};
    for (const l of layout.slice(hi + 1)) {
      if (l.p !== layout[hi].p || stopRe.test(l.text)) break;
      for (const c of l.items) {
        const s = c.s.trim(); if (!s || /^(No|Number|HSN|S)$/i.test(s) || /^8711\d*$/.test(s) || (/^\d{1,3}$/.test(s) && mid(c) < cols[0].x - 25)) continue;      // S No और HSN नहीं चाहिए
        const k = cols.reduce((b, x) => (Math.abs(x.x - mid(c)) < Math.abs(b.x - mid(c)) ? x : b)).k;
        got[k] = got[k] ? got[k] + (got[k].endsWith('-') ? '' : ' ') + s : s;
      }
    }
    return got;
  };
  if (type === 'vehicle') {
    const t = under([['model', /^Model$/i], ['variant', /^Variant$/i], ['color', /^Colou?r$/i], ['frame', /^Chassis/i], ['engine', /^Engine/i], ['amt', /^Amount$/i]], /Taxable\s*Price|SGST|Ex-?\s*Showroom/i)
      || under([['model', /^Model$/i], ['color', /^Colou?r$/i], ['frame', /^Chassis/i], ['engine', /^Engine/i]], /Taxable\s*Price|SGST|Ex-?\s*Showroom/i);
    const tidy = v => String(v || '').replace(/^\d{1,2}\s+(?=[A-Z])/i, '').replace(/\s+/g, ' ').trim();
    if (t && tidy(t.model)) { model = tidy(t.model); color = tidy(t.color); if (tidy(t.variant)) extra.variant = tidy(t.variant); }
    else { const m1 = flat.match(/\b1\s+([A-Z][A-Z0-9 .+-]{2,30}?)\s+(?:[\d.]+\s*CC\s+)?([A-Z][A-Z /]{2,25}?)\s+8711\d+/i); if (m1) { model = m1[1].trim(); color = m1[2].trim(); } }
    const b = under([['batteryNo', /^Battery/i], ['bookNo', /^Book\s*No/i], ['keyNo', /^Key/i], ['cc', /^CC/i], ['year', /^Year/i]], /Terms/i) || {};
    for (const [k, v] of Object.entries(b)) if (v && !/^(NA|0|-)$/i.test(v)) extra[k] = v;
    const fin = find([/Financer\s*Name\s*:?\s*([A-Z][A-Z0-9 .&-]{2,50}?)(?=\s+(?:S\s+HSN|S\s|HSN|Model)\b)/i]), ad = find([/\bAddress\s*:\s*(.+?)\s+Dist\b/i]);
    if (fin) extra.financer = fin;
    if (ad) extra.address = ad.slice(0, 160);
  } else {
    color = find([/Colou?r\s*:\s*(.+?)\s+Service\s*KM/i]).slice(0, 25);
    // ऊपर दाएँ कोने में गाड़ी नंबर छपता है; नंबर न आया हो तो वहाँ बिक्री का S No (SMH/25-26 014 या 87)
    const i0 = layout.findIndex(l => /Invoice\s*No/i.test(l.text)), i1 = layout.findIndex(l => /Supplier\s*Details|Ship\s*To/i.test(l.text));
    if (i0 >= 0 && i1 > i0) {
      const c = layout.slice(i0, i1).flatMap(l => l.items).filter(x => x.x > 480).map(x => x.s.trim().toUpperCase());
      const sn = c.find(x => /^SMH\s*\/\s*\d{2}-\d{2}\s*\d{1,4}$/.test(x)) || c.find(x => /^\d{1,3}$/.test(x) && +x > 0);
      if (sn) extra.saleNo = sn;
    }
    if (labour > 0) extra.labourAmount = labour;
  }

  return {
    invoiceNumber,
    invoiceDate,
    customerName:  customerName.replace(/\s+/g,' ').slice(0,60),
    customerPhone,
    vehicle:       model,
    regNo:         regNo.toUpperCase().replace(/\s+/g, ''),
    frameNo,
    engineNo,
    paymentMode,
    serviceKm: serviceKm ? parseInt(serviceKm) : null,
    serviceType: serviceType || '',
    serviceNumber: serviceNumber ? parseInt(serviceNumber) : null,
    items,                                   // (पहले यही सूची 'parts' नाम से दोबारा भी सेव होती थी — जगह दुगनी)
    ...(type === 'service' ? { partsOk: !warnings.some(w => /^parts|पंक्ति/.test(w)) } : {}),
    ...extra, ...(color ? { color } : {}), ...(fatherName ? { fatherName: fatherName.trim() } : {}), ...(dms ? dms.head : {}),      // 🆕 नया रूप: पता, रंग, कब-कहाँ से ली, अगली सर्विस भी
    totals: {
      subtotal,
      gstRate,
      gstAmount,
      totalAmount: finalTotal,
    },
    invoiceType:   type,
    importedFrom:  filename,
    importedAt:    new Date().toISOString(),
    parserV:       PARSER_V,
    dateGuessed:   !found,
    status:        'Active',
    _seenType: seenType, _warnings: warnings,          // सिर्फ़ screen के लिए — सेव नहीं होते
  };
};

// ═══════════════════════════════════════════════════════════════════════════
// PDFs → invoices.  onProgress(अभी, कुल)
// लौटाता है: added / updated / skipped / conflicts / errors / warnings / retyped / stock
// ═══════════════════════════════════════════════════════════════════════════
const BATCH = 40;                       // एक request में इतने bill (server की सीमा 50)
const wait = (ms) => new Promise(r => setTimeout(r, ms));

/** bills को एक साथ server पर भेजो. net टूटे तो थोड़ा रुककर फिर — दोबारा भेजना सुरक्षित है (दोहरा bill नहीं बनता) */
const sendBills = async (bills, flags = {}) => {
  for (let t = 0; ; t++) {
    let r;
    try {
      r = await fetch(api('/api/invoices/import-batch'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invoices: bills, ...flags }) });
    } catch (e) { if (t >= 4) throw new Error('internet या server नहीं मिला — दोबारा चुनें'); await wait(3000 * (t + 1)); continue; }
    if (r.status === 404) {                                              // server पर अभी पुराना backend है → एक-एक करके
      const out = [];
      for (const invoice of bills) {
        const x = await fetch(api('/api/invoices/import'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invoice }) });
        const d = await x.json().catch(() => ({}));
        out.push(x.ok ? d : { code: x.status, error: d.error || `server ने नहीं लिया (${x.status})` });
      }
      return out;
    }
    if (r.status === 401) throw new Error('login ख़त्म हो गया — दोबारा login करके चुनें');
    if (r.status >= 500 && t < 4) { await wait(3000 * (t + 1)); continue; }
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !Array.isArray(d.results)) throw new Error(d.error || `server ने नहीं लिया (${r.status})`);
    return d.results;
  }
};

/**
 * onProgress({ read, saved, total, scan }) — read = पढ़ी गईं, saved = server पर पहुँचीं
 * stop() → true लौटाए तो बची हुई file छोड़ दो
 */
export async function importInvoicePDFs(files, importType = 'service', onProgress, stop = () => false) {
  const out = { added: [], updated: [], skipped: [], conflicts: [], errors: [], failedFiles: [], warnings: [], notes: [], healed: null, retyped: 0,
    stock: { cut: 0, oldBill: 0, zero: [], short: [], notFound: [] }, dbSaved: 0, message: 'कोई PDF नहीं चुनी' };
  // कुछ फ़ोन PDF का type ख़ाली भेजते हैं — पहले ऐसी file चुपचाप छूट जाती थी
  const list = Array.from(files || []).filter(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
  if (!list.length) return out;
  const prog = { read: 0, saved: 0, total: list.length, scan: 0 }, tell = () => onProgress?.({ ...prog });
  tell();

  // ⚠️ पहले यहाँ फ़र्ज़ी bill सेव हो जाता था. अब कुछ सेव नहीं — सिर्फ़ बताओ, दोबारा का मौक़ा दो
  const fail = (file, why) => { out.errors.push({ file: file.name, why }); out.failedFiles.push(file); };
  const saved = [], again = [];

  const note = (job, d, last) => {
    const { file, inv, seen, warns } = job;
    if (!d || d.error) return fail(file, d?.error || 'server से जवाब नहीं आया');
    const line = { file: file.name, number: d.number || inv.invoiceNumber, type: d.type || inv.invoiceType, customer: inv.customerName, total: inv.totals?.totalAmount || 0, items: inv.items.length, was: d.was || '' };
    // नंबर टकराया: हो सकता है वहाँ वाला पुराना bill ही ग़लत नंबर से पढ़ा गया हो और अभी इसी सूची में ठीक हो जाए → आख़िर में एक बार फिर
    if (d.status === 'conflict') return last ? out.conflicts.push({ ...line, existing: d.existing, why: d.why || '' }) : again.push(job);
    if (d.status === 'exists') out.skipped.push(line);
    else { out[d.status === 'updated' ? 'updated' : 'added'].push(line); saved.push(inv); out.dbSaved++; }
    if (d.notes?.length) d.notes.forEach(x => out.notes.push(`${inv.customerName}: ${x}`));
    if (seen && seen !== importType) out.retyped++;
    if (d.status !== 'exists') warns.forEach(w => out.warnings.push(`#${line.number} ${line.customer}: ${w}`));
    if (d.stock) {
      out.stock.cut += (d.stock.deducted || []).reduce((s, x) => s + (x.stockBefore - x.stockAfter), 0);
      out.stock.oldBill += d.stock.oldBill || 0;
      // धुलाई / मज़दूरी का stock होता ही नहीं — उस पर चेतावनी मत दो
      const work = new Set(inv.items.filter(x => /WASH|LABOU?R|CONSUM|CHARGE/i.test(`${x.partNo} ${x.description}`)).map(x => x.partNo));
      if (d.status !== 'exists') for (const k of ['zeroStock', 'short', 'notFound']) out.stock[k === 'zeroStock' ? 'zero' : k].push(...(d.stock[k] || []).filter(x => !work.has(x)));
    }
  };

  // ── भेजने की कतार: पढ़ना चलता रहे, पीछे-पीछे 40-40 bill server पर जाते रहें ──
  let heal = true;                                                      // पहली बार: पहले से पड़े गाड़ी के ग़लत नंबर Excel से ठीक हों
  let box = [], line = Promise.resolve();
  const flush = (last = false) => {
    if (!box.length) return;
    const jobs = box; box = [];
    line = line.then(async () => {
      try { const res = await sendBills(jobs.map(j => j.inv), heal ? { heal: true } : {}); heal = false; jobs.forEach((j, i) => note(j, res[i], last)); }
      catch (e) { jobs.forEach(j => fail(j.file, e.message)); }
      if (!last) { prog.saved += jobs.length; tell(); }
    });
  };
  const take = (file, { text, cells, ocr }) => {
    const { _seenType, _warnings, ...inv } = parseVPHondaInvoice(text, file.name, cells, importType);
    if (!inv.invoiceNumber) throw new Error(_seenType ? 'invoice नंबर नहीं पढ़ा गया' : 'यह VP Honda की Tax Invoice नहीं लगती');
    if (ocr) inv.parserV = 1;                                            // अंदाज़े से पढ़ा bill, ठीक से पढ़े bill को कभी न बदले
    box.push({ file, inv, seen: _seenType, warns: _warnings });
    if (box.length >= BATCH) flush();
  };

  // ── 1) यहीं पढ़ो (एक साथ 4) ──
  const { readPdf } = await import('./pdfRead');
  const scans = [];
  let next = 0, noLib = false;                                           // pdf.js न मिले → server से पढ़वाओ (धीमा, पर रुके नहीं)
  await Promise.all(Array.from({ length: Math.min(4, list.length) }, async () => {
    while (next < list.length && !stop()) {
      const file = list[next++];
      try {
        const got = noLib ? null : await readPdf(file);
        if (got) take(file, got); else { scans.push(file); prog.scan++; }
      } catch (e) { if (e.code === 'nolib') { noLib = true; scans.push(file); prog.scan++; } else fail(file, e.message); }
      prog.read++; tell();
    }
  }));
  flush();

  // ── 2) जिनमें text ही नहीं (scan/फ़ोटो) — सिर्फ़ वे server के OCR पर, एक-एक करके ──
  let limit = '';
  for (const file of scans) {
    if (stop()) break;
    if (limit) { fail(file, limit); prog.scan--; tell(); continue; }     // सीमा ख़त्म → बाक़ी पर समय मत लगाओ
    try { take(file, await askServer(file)); }
    catch (e) {
      const why = noLib && e.code ? 'PDF पढ़ने वाला हिस्सा load नहीं हुआ — internet देखकर दोबारा चुनें' : e.message;
      fail(file, why); if (e.code === 'ocr-limit') limit = why;
    }
    prog.scan--; tell();
  }
  flush();
  await line;
  if (again.length) { box = again.splice(0); const all = box; for (let i = 0; i < all.length; i += BATCH) { box = all.slice(i, i + BATCH); flush(true); } await line; }
  // सबके बाद: stock का एक मिलान (list में न हों वे part बनें, एक जैसे जुड़ें, हिसाब ताज़ा)
  if (saved.length) { try { await sendBills([], { last: true }); } catch { /* अगली बार हो जाएगा */ } window.dispatchEvent(new Event('vp-stock')); }
  if (stop()) out.stopped = list.length - next;

  for (const k of ['zero', 'short', 'notFound']) out.stock[k] = [...new Set(out.stock[k])];

  // इस फ़ोन की सूची = server वाली (पुरानी दोहरी copy यहीं साफ़ हो जाती हैं)
  try {
    const r = await fetch(api('/api/invoices?lite=1'));
    if (r.ok) cacheInvoices(mergeInvoices(await r.json(), getLS('invoices', [])));
  } catch { /* net गया — अगली बार पेज खुलते ही हो जाएगा */ }

  // ── Reminders की सर्विस-तारीख़ें — सिर्फ़ पार्ट्स/सर्विस bill से, गाड़ी नंबर पर (एक गाड़ी = एक record) ──
  const svcData = getLS('customerServiceData', {});
  let svcChanged = false;
  for (const inv of saved) {
    if (inv.invoiceType !== 'service') continue;
    const cid = inv.regNo || (inv.frameNo && `IMPORTED-${inv.frameNo}`) || (inv.customerPhone && `IMPORTED-${inv.customerPhone}`);
    if (!cid) continue;
    svcChanged = true;
    const s = svcData[cid] = svcData[cid] || {};
    s.customerName = inv.customerName;
    if (inv.customerPhone) s.phone = inv.customerPhone;
    if (inv.vehicle) s.vehicle = inv.vehicle;
    s.regNo = inv.regNo || s.regNo || '';
    const sn = inv.serviceNumber;
    const f = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth' }[sn];
    if (f && (!s[`${f}ServiceDate`] || inv.invoiceDate >= s[`${f}ServiceDate`])) { s[`${f}ServiceDate`] = inv.invoiceDate; s[`${f}ServiceKm`] = inv.serviceKm; }
    if (sn && (!s.lastServiceDate || inv.invoiceDate >= s.lastServiceDate)) { s.lastServiceDate = inv.invoiceDate; s.lastServiceKm = inv.serviceKm; s.lastServiceNumber = sn; }
    s.serviceHistory = (s.serviceHistory || []).filter(h => String(h.invoiceNo) !== String(inv.invoiceNumber));   // वही bill दोबारा नहीं
    s.serviceHistory.push({ number: sn, date: inv.invoiceDate, km: inv.serviceKm, type: inv.serviceType, invoiceNo: inv.invoiceNumber, parts: inv.items.length, total: inv.totals?.totalAmount || 0 });
  }
  if (svcChanged) { try { localStorage.setItem('customerServiceData', JSON.stringify(svcData)); } catch { /* जगह नहीं */ } }

  window.dispatchEvent(new Event('storage'));
  out.message = [
    `✅ ${out.added.length} नए`, out.updated.length && `🔧 ${out.updated.length} पुराने ठीक हुए`, out.skipped.length && `⏭️ ${out.skipped.length} पहले से थे`,
    out.conflicts.length && `⚠️ ${out.conflicts.length} में नंबर टकराया`, out.errors.length && `❌ ${out.errors.length} नहीं पढ़ी गईं`,
  ].filter(Boolean).join(' · ');
  return out;
}
