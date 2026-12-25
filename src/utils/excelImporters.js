// ════════════════════════════════════════════════════════════════════════════
// excelImporters.js — एक ही Veh_Details.xlsm से app का सारा डेटा 🆕
//
// पहले हर पेज का अपना "Import" बटन था और हर बटन file अलग ढंग से पढ़ता था —
// cost_detl तीन जगह से (Vehicle Sales, Customer Management, Data Mgmt) अलग नियमों
// से import होता था, OLD BIKE दो जगह से दो अलग ढाँचों में. इसी से डेटा आपस में
// मेल नहीं खाता था. अब "Excel इंपोर्ट केंद्र" में file एक बार चुनिए — यहाँ के
// नियम सब कुछ एक साथ, सही क्रम में अपडेट करते हैं. Vehicle Sales का import भी
// यही cost_detl वाला code चलाता है.
//
// हर importer: { key, title, page, detect(XLSX, wb) → info, save(info) → संदेश }
// ════════════════════════════════════════════════════════════════════════════
import { api, apiPost } from './apiConfig';
import { parsePriceWorkbook, mergeIntoSharedRatePrices, comparePriceLists } from './priceListParser';
import { findStockSheets, readSheet, importStockSheets } from './stockExcel';
import { readSummary, saveSummary, serverPnlKeys, fmtINR } from './summaryExcel';
import { readCosts } from './costExcel';      // 🆕 🧾 Gift, ख़र्च, वेतन, किराया
import { autoDetectCategory } from './partCategory';
import { readPurchases } from './purchaseExcel';
import { readBills } from './billExcel';
import { readServiceRecords } from './serviceExcel';
import { readBook, saveAndMatch } from './suranaStore';
import { readEW } from './ewExcel';

const postJSON = async (path, body) => {
  const r = await fetch(api(path), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const out = await r.json().catch(() => ({}));
  // 🆕 सर्वर असली कारण भी भेजे (सिर्फ़ मालिक को) तो वही दिखाओ
  if (!r.ok) { const e = new Error([out.error || `server ${r.status}`, out.why, out.tech && `[${out.tech}]`].filter(Boolean).join(' ')); e.status = r.status; throw e; }
  return out;
};
const ymd = d => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;

/** Excel की तारीख़ → "YYYY-MM-DD" (Date पर 12 घंटे जोड़कर — एक दिन पीछे खिसकने से बचाव) */
export function parseExcelDate(val) {
  if (!val) return '';
  let d;
  if (val instanceof Date) d = new Date(val.getTime() + 12 * 3600 * 1000);
  else if (typeof val === 'number') d = new Date(Math.round((val - 25569) * 86400 * 1000) + 43200000);
  else {
    const str = String(val).trim();
    const parts = str.split(/[\/\-\.]/);
    if (parts.length === 3) {
      const a = parseInt(parts[0], 10), b = parseInt(parts[1], 10), c = parseInt(parts[2], 10);
      if (c > 100) d = new Date(Date.UTC(c, b - 1, a));
      else if (a > 100) d = new Date(Date.UTC(a, b - 1, c));
      else d = new Date(str);
    } else d = new Date(str);
  }
  if (!d || isNaN(d.getTime())) return '';
  return ymd(d);
}

// 🆕 cost_detl के नए कॉलम (CT से DY; क्रम कोई भी चलेगा, नाम यही हों). [Excel का नाम, कहाँ, प्रकार]   i:… = customers.intim
// क्रम बदले तो backend routes/entry.js GET /sale/excel का c भी बदलें.
export const EXTRA = [['Email', 'email'], ['Alt Whose', 'i:p2who', 'who'], ['Alt Name', 'i:p2name'], ['Alt Relation', 'i:p2rel'], ['Nom Mob', 'nomineePhone', 'mob'], ['Insu Company', 'insCo'], ['Insu Policy No', 'insNo'], ['Insu Date', 'insDate', 'date'],
  ['Enq No', 'i:enq'], ['Source', 'i:src', 'src'], ['Zero Dep', 'i:zero'], ['Access Amt', 'i:accAmt'], ['EW Amt', 'i:ewAmt'], ['AMC', 'i:amc'], ['Other Amt', 'i:other'], ['EMI', 'i:emi'], ['EMI Months', 'i:emiN'], ['Loan Amt', 'i:loan'], ['Fin Price', 'i:finPrice'], ['Fin Executive', 'i:fe'], ['Fin Exe Mob', 'i:feMob', 'mob'],
  ['Exch Model', 'i:exModel'], ['Exch Reg No', 'i:exReg'], ['KMS', 'i:kms'], ['Service No', 'i:svcNo'], ['Service Book No', 'i:svcBook'], ['Fitted Items', 'i:fit', 'list'], ['RC Card', 'i:rc', 'yes'], ['NOC', 'i:noc', 'yes'], ['Tool Kit', 'i:tool', 'yes'], ['Add Proof', 'i:proof'], ['Remarks', 'i:note']];
const flatKey = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''), WHO = { self: 'self', nominee: 'nom', nom: 'nom', family: 'fam', fam: 'fam', other: 'other' };
const SRC = ['Walk-in', 'Reference', 'DM', 'Demo', 'SLEM', 'Paper Ad', 'TV', 'Magazine', 'Road Show', 'SMS', 'CSD'];
/** सिर्फ़ भरे हुए खाने लौटाता है (ख़ाली से ऐप में भरा हुआ नहीं मिटता) */
export function extraOf(row, cols) {
  const o = {}, i = {};
  for (const [h, to, kind] of EXTRA) {
    const col = cols.get(flatKey(h)), raw = col === undefined ? '' : row[col]; if (raw === '' || raw === null || raw === undefined) continue;
    const t = String(raw).trim(); if (!t || t === '0') continue;
    const v = kind === 'date' ? parseExcelDate(raw) : kind === 'mob' ? (t.match(/\d{10}/)?.[0] || '') : kind === 'who' ? WHO[flatKey(t)] || 'other' : kind === 'yes' ? (/^(y|yes|1|true|हाँ|ok|✓)$/i.test(t) ? 'yes' : '') : kind === 'list' ? t.split(/[,;\n]/).map(x => x.trim()).filter(Boolean) : kind === 'src' ? SRC.find(x => flatKey(x) === flatKey(t)) || t : to === 'email' ? (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(t) ? t.toLowerCase() : '') : t;
    if (!v || (Array.isArray(v) && !v.length)) continue;
    if (to.startsWith('i:')) i[to.slice(2)] = v; else o[to] = v;
  }
  return { ...o, ...(Object.keys(i).length ? { intim: i } : {}) };
}

// ══════════════ 1. cost_detl → ग्राहक / गाड़ी बिक्री ══════════════════════════
/** Rate_List sheet → { MODEL: { exShowroom, taxRate } } (Vehicle Sales का auto-price) */
export function readRateList(XLSX, wb) {
  const rateSheet = wb.Sheets['Rate_List'];
  const priceMap = {};
  if (!rateSheet) return priceMap;
  const rateData = XLSX.utils.sheet_to_json(rateSheet, { header: 1 });
  for (const row of rateData) {
    if (!row) continue;
    const model = row[1];
    const exShowroom = parseFloat(row[4]);
    const taxRate = parseFloat(row[15]);
    if (model && typeof model === 'string' && model.length > 3 && exShowroom > 0) {
      priceMap[model.trim().toUpperCase()] = { exShowroom, taxRate: taxRate || 0 };
    }
  }
  return priceMap;
}

/** cost_detl → Vehicle Sales वाली पंक्तियाँ */
export function readCostDetl(XLSX, wb) {
  const ws = wb.Sheets['cost_detl'] || wb.Sheets[wb.SheetNames.find(n => n.toLowerCase().replace(/[_\s]/g, '') === 'costdetl')];
  if (!ws) return { ok: false, error: 'cost_detl sheet नहीं मिली' };
  const jsonData = XLSX.utils.sheet_to_json(ws);

  // Nominee Name (Excel में "नाम (रिश्ता) DOB" एक ही कॉलम में) — header के आगे-पीछे space हो तो भी मिल जाए
  // (Customer Management वाला नियम भी): Nominee के नाम / रिश्ता / DOB अलग-अलग कॉलम में हों
  // तो जोड़कर "नाम (रिश्ता) DD-MM-YYYY"; एक ही कॉलम में पहले से पूरा लिखा हो तो वैसा ही.
  const allCols = new Map(); for (const r of jsonData) for (const k of Object.keys(r)) if (!allCols.has(flatKey(k))) allCols.set(flatKey(k), k);      // 🆕
  const cols = Object.keys(jsonData[0] || {});
  const isNomCol = c => /nomin|नॉमिनी|नामिनी/i.test(c);
  const nomCols   = cols.filter(isNomCol);
  const nomDobCol = nomCols.find(c => /dob|birth|date|जन्म/i.test(c));
  const nomRelCol = nomCols.find(c => /relat|रिश्ता|रिलेशन/i.test(c))
                 || cols.find(c => !isNomCol(c) && /^\s*relation/i.test(c) && nomCols.length);
  const nomNameCols = nomCols.filter(c => c !== nomDobCol && c !== nomRelCol);
  const fmtDMY = (v) => {
    if (!v && v !== 0) return '';
    const pad = n => String(n).padStart(2, '0');
    if (v instanceof Date && !isNaN(v)) {
      const d = new Date(v.getTime() + 12 * 3600 * 1000);
      return `${pad(d.getUTCDate())}-${pad(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`;
    }
    if (typeof v === 'number' && v > 1000) {
      const d = new Date((v - 25569) * 86400000);
      return `${pad(d.getUTCDate())}-${pad(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`;
    }
    return String(v).trim();
  };
  const nomineeOf = (row) => {
    const nm = nomNameCols.map(c => (row[c] instanceof Date ? fmtDMY(row[c]) : String(row[c] ?? '').trim())).filter(Boolean).join(' ');
    if (!nm) return '';
    const rel = nomRelCol ? String(row[nomRelCol] || '').trim() : '';
    const dob = nomDobCol ? fmtDMY(row[nomDobCol]) : '';
    return `${nm}${rel && !nm.includes(rel) ? ` (${rel})` : ''}${dob && !nm.includes(dob) ? ` ${dob}` : ''}`.trim();
  };
  const UP = v => (v === undefined || v === null ? '' : String(v).trim().toUpperCase());   // (Customer Management का नियम) चेसिस/इंजन/नंबर बड़े अक्षरों में

  // ⚠️ cost_detl के नीचे Cost Name कॉलम में finance कंपनियों की सूची भी है (HDB, MUTHOOT, CASH…)
  //    — उनमें न तारीख़, न गाड़ी, न चेसिस. ये ग्राहक नहीं हैं.
  const isCustomerRow = (row) => row['Cost Name'] && (row['Date'] || row['Veh '] || row['Chassis No'] || row['Mob No']);
  const skipped = jsonData.filter(r => r['Cost Name'] && !isCustomerRow(r)).map(r => String(r['Cost Name']).trim());

  const NUM = v => parseFloat(v) || 0;
  const rows = jsonData.filter(isCustomerRow).map((row, idx) => ({
    id: idx,
    customerName: row['Cost Name'] || '',
    fatherName: row['Father'] || '',
    sNo: row['S No'] || '',
    date: parseExcelDate(row['Date']),
    vehicleModel: row['Veh '] || '',
    color: row['Colour'] || '',
    variant: row['Varit '] || '',
    dob: parseExcelDate(row['DOB']),
    nomineeName: nomineeOf(row),
    aadharNo: row['Aadhar No'] || '',
    panNo: row['PAN No'] || '',
    mobileNo: row['Mob No'] || '',
    address: row['Add'] || '',
    dist: row['Dist'] || '',
    pinCode: row['Pin Code'] || '',
    engineNo: UP(row['Ingine No']),
    chassisNo: UP(row['Chassis No']),
    keyNo: row['Key No'] || '',
    financerName: row['Fin/ Cash'] || row['Fin/Cash'] || row['Financer'] || row['Finance'] || '',
    batteryNo: row['Bty No'] || row['Battery No'] || '',
    regNo: UP(row['Veh Reg No']),
    price: parseFloat(row['Price']) || 0,
    insurance: parseFloat(row['Insurance']) || 0,
    rto: parseFloat(row['RTO']) || 0,
    // 🆕 बिक्री फ़ॉर्म में यही खाने हैं — Excel से भी आएँ, ताकि दोनों तरफ़ एक ही record रहे
    mfgDate: parseExcelDate(row['Manufac Date']), downPay: NUM(row['Down Pay']), oldVehAmt: NUM(row['Old Veh']), disburse: NUM(row['Disburse']),
    swAccsr: NUM(row['S W/ Accsr']), helmet: NUM(row['Helmat'] ?? row['Helmet']), fincrPay: NUM(row['Fincr Pay']), loseBaki: NUM(row['Lose /Baki']), ew: NUM(row['1 EW']), gift: String(row['Gift Record'] ?? '').trim(),
    more: extraOf(row, allCols),      // 🆕 Email, बीमा कंपनी और Intimation के खाने
  }));

  // 📅 तारीख़ जाँच — ख़ाली / शोरूम खुलने (Sep 2024) से पहले / आगे की = Excel में टाइपिंग की ग़लती
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const badDates = rows.filter(d => !d.date || d.date < '2024-09-01' || d.date > tomorrow);
  return { ok: rows.length > 0, rows, badDates, skipped, priceMap: readRateList(XLSX, wb), sheet: 'cost_detl' };
}

/** Vehicle Sales पंक्ति → server का Customer */
export const costDetlToCustomer = v => ({
  sNo: v.sNo === undefined || v.sNo === null ? '' : String(v.sNo).trim(),      // 🆕 Excel का S No = गाड़ी के bill का नंबर (SMH/25-26 257)
  customerName: v.customerName, fatherName: v.fatherName, phone: v.mobileNo,
  aadhar: v.aadharNo || '', pan: v.panNo || '', address: v.address, district: v.dist,
  pinCode: v.pinCode || '', state: 'M.P.', dob: v.dob || '', nomineeName: v.nomineeName || '',
  vehicleModel: v.vehicleModel, variant: v.variant, vehicleColor: v.color,
  engineNo: v.engineNo, chassisNo: v.chassisNo, registrationNo: v.regNo,
  keyNo: v.keyNo, batteryNo: v.batteryNo, invoiceDate: v.date,
  financeCompany: v.financerName, price: v.price || 0, insurance: v.insurance || 0, rto: v.rto || 0,
  ...(/^[0-9a-f]{24}$/i.test(String(v.id || '')) ? { _id: v.id } : {}),                          // 🆕 server वाला record — वही बदले
  ...(v.downPay === undefined ? {} : { mfgDate: v.mfgDate || '', downPay: v.downPay, oldVehAmt: v.oldVehAmt, disburse: v.disburse,
    swAccsr: v.swAccsr, helmet: v.helmet, fincrPay: v.fincrPay, loseBaki: v.loseBaki, ew: v.ew, gift: v.gift || '' }),
  ...(v.more || {}),
});

/** इस phone में Vehicle Sales का डेटा + Rate_List दाम रखो (Vehicle Sales पेज यही पढ़ता है) */
export function storeCostDetlLocally(rows, priceMap) {
  try {
    const models = [...new Set(rows.map(d => d.vehicleModel))].filter(Boolean);
    const light = rows.map(({ mfgDate, downPay, oldVehAmt, disburse, swAccsr, helmet, fincrPay, loseBaki, ew, gift, more, ...r }) => r);      // अंदरूनी हिसाब फ़ोन में नहीं
    localStorage.setItem('vehDashboardData', JSON.stringify(light));
    localStorage.setItem('vehDashboardModels', JSON.stringify(models));
    if (priceMap && Object.keys(priceMap).length) {
      const old = JSON.parse(localStorage.getItem('sharedRatePrices') || '{}') || {};
      localStorage.setItem('sharedRatePrices', JSON.stringify({ ...old, ...priceMap }));
    }
  } catch { /* storage भरा हो तो भी server वाला काम चले */ }
  // (Data Mgmt का नियम) खुले हुए दूसरे पेज — Customer Management आदि — तुरंत ताज़ा हों
  try { window.dispatchEvent(new Event('dataSync')); } catch { /* ignore */ }
}

// ══════════════ 🆕 RTO sheet → 🚗 RTO बाक़ी की याद ═══════════════════════════
// कॉलम: S No | Name | Veh | Colour | Varie | RTO | Depo | Access | Remarks (फ़ाइनेंस) | RTO No | Date of RTO | Insu Date | FATHER
// मोबाइल / बिक्री की तारीख़ / चेसिस — cost_detl से (उसी S No से). नीचे के महीने-वार जोड़ और
// "Chattar (Surana)" जैसी बिना S No/मॉडल वाली पंक्तियाँ छोड़ी जाती हैं.
export function readRto(XLSX, wb) {
  const sn = wb.SheetNames.find(n => n.trim().toUpperCase() === 'RTO');
  if (!sn) return { ok: false, error: 'RTO sheet नहीं मिली' };
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '' });
  const H = (rows[0] || []).map(h => String(h || '').toLowerCase().replace(/[^a-z]/g, ''));
  const col = (names, fb) => { for (const n of names) { const i = H.indexOf(n); if (i >= 0) return i; } return fb; };
  const ix = { sNo: col(['sno'], 0), name: col(['name'], 1), model: col(['veh'], 2), color: col(['colour', 'color'], 3), rto: col(['rto'], 5),
    finance: col(['remarks'], 8), regNo: col(['rtono'], 9), rtoDate: col(['dateofrto'], 10), insDate: col(['insudate', 'insdate', 'insurancedate'], 11), father: col(['father'], 12) };
  // cost_detl से मोबाइल / बिक्री तारीख़
  const cd = readCostDetl(XLSX, wb);
  const bySno = {};
  if (cd.ok) cd.rows.forEach(r => { if (r.sNo !== '' && r.sNo !== undefined) bySno[String(r.sNo).trim().toUpperCase()] = r; });
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const okDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= '2024-06-01' && d <= today;
  const out = []; let badIns = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const sNo = String(r[ix.sNo] ?? '').trim(), name = String(r[ix.name] ?? '').trim(), model = String(r[ix.model] ?? '').trim();
    if (!sNo || !name || !model) continue;
    const c = bySno[sNo.toUpperCase()];
    const ins = r[ix.insDate] instanceof Date || typeof r[ix.insDate] === 'number' ? parseExcelDate(r[ix.insDate]) : '';
    const rtoD = r[ix.rtoDate] instanceof Date || typeof r[ix.rtoDate] === 'number' ? parseExcelDate(r[ix.rtoDate]) : '';
    if (!okDay(ins)) badIns++;
    out.push({
      sNo, name, model, father: String(r[ix.father] ?? '').trim(), color: String(r[ix.color] ?? '').trim(),
      finance: String(r[ix.finance] ?? '').trim(), rtoAmount: Number(r[ix.rto]) || 0,
      regNo: String(r[ix.regNo] ?? '').trim() === '0' ? '' : String(r[ix.regNo] ?? '').trim(),
      rtoDate: okDay(rtoD) ? rtoD : '', insDate: okDay(ins) ? ins : '',
      // मोबाइल में कई बार दो नंबर होते हैं ('97542…/ 97542…') — पहला लो
      saleDate: c?.date || '', phone: (String(c?.mobileNo || '').match(/\d{10}/) || [''])[0], chassisNo: c?.chassisNo || '',
    });
  }
  const realReg = s => /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{3,4}$/.test(String(s).toUpperCase().replace(/[\s-]/g, ''));
  const pending = out.filter(r => !r.rtoDate && !realReg(r.regNo));
  return { ok: out.length > 0, rows: out, pending, badIns, sheet: sn };
}

// ══════════════ 🆕 🛡️ Insurence sheet → बिक्री फ़ॉर्म का बीमा ═══════════════
// कॉलम: S No | Name | Veh | Colour | Varie | Insurance | Depo | Access | Pay Out | Profit | Ins date | Remark   (Insu Company, Policy No जोड़ें तो वे भी आएँगे)
export function readIns(XLSX, wb) {
  const sn = wb.SheetNames.find(n => /^insu?r[ae]n[cs]e?$|^insu$/.test(flatKey(n))); if (!sn) return { ok: false, error: 'Insurence sheet नहीं मिली' };
  const g = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: '' }), H = (g[0] || []).map(flatKey);
  const col = (names, fb) => { const i = H.findIndex(h => names.includes(h)); return i >= 0 ? i : fb; }, ix = { sNo: col(['sno'], 0), name: col(['name'], 1), veh: col(['veh'], 2), prem: col(['insurance'], 5), depo: col(['depo'], 6), pay: col(['payout'], 8), date: col(['insdate', 'insudate'], 10), note: col(['remark', 'remarks'], 11), co: col(['insucompany', 'inscompany', 'company'], -1), no: col(['insupolicyno', 'policyno', 'policy'], -1) };
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), rows = [], noDate = [], n = v => (typeof v === 'number' ? v : parseFloat(String(v).replace(/[₹,\s]/g, '')) || 0), t = v => String(v ?? '').trim();
  for (let i = 1; i < g.length; i++) {
    const r = g[i] || [], sNo = t(r[ix.sNo]), name = t(r[ix.name]); if (!sNo || !name || !t(r[ix.veh]) || r[ix.sNo] instanceof Date) continue;      // महीने के जोड़ और ख़ाली पंक्तियाँ
    const raw = r[ix.date], d = raw instanceof Date || typeof raw === 'number' ? parseExcelDate(raw) : '', date = d >= '2024-09-01' && d <= today ? d : '';
    if (!date) noDate.push(`${name} (${raw instanceof Date ? d.split('-').reverse().join('-') : t(raw) || 'ख़ाली'})`);
    rows.push({ sNo, name, prem: n(r[ix.prem]), depo: n(r[ix.depo]), pay: n(r[ix.pay]), date, note: t(r[ix.note]), co: ix.co < 0 ? '' : t(r[ix.co]), no: ix.no < 0 ? '' : t(r[ix.no]) });
  }
  return { ok: rows.length > 0, rows, noDate, noPay: rows.filter(r => !r.pay).map(r => r.name), hasCo: ix.co >= 0 && ix.no >= 0, sheet: sn, ...(rows.length ? {} : { error: 'Insurence sheet में कोई ग्राहक नहीं मिला' }) };
}

// ══════════════ 2. OLD BIKE ══════════════════════════════════════════════════
// Vehicle Sales और Customer Management — दोनों के खाने एक साथ, ताकि दोनों पेज पर दिखे
export function readOldBikes(XLSX, wb) {
  const sn = wb.SheetNames.find(n => /old.?bike/i.test(n));
  if (!sn) return { ok: false, error: 'OLD BIKE sheet नहीं मिली' };
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { defval: '', header: 1 });
  // (Customer Management का नियम) कॉलम नाम से पहचानो — कॉलम खिसक जाएँ तो भी सही; न मिलें तो
  // (Vehicle Sales का नियम) तय जगह: B नाम, C पिता … S बेचने की तारीख़
  const H = (rows[0] || []).map(h => String(h || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
  const nth = (name, n, fb) => { let k = -1; for (let i = 0; i < H.length; i++) if (H[i] === name && ++k === n) return i; return fb; };
  const ix = {
    name: nth('CUSTNAME', 0, 1), father: nth('FATHER', 0, 2), add: nth('ADD', 0, 3), mob: nth('MOBNO', 0, 4),
    owner: nth('OWNER', 0, 5), ownerF: nth('FATHER', 1, 6), veh: nth('VEH', 0, 7), mdl: nth('MDL', 0, 8), reg: nth('REGNO', 0, 9),
    ps: nth('PSPRICE', 0, 10), date: nth('DATE', 0, 11), buyer: nth('CUSTNAME', 1, 12), buyerF: nth('FATHER', 2, 13),
    buyerA: nth('ADD', 1, 14), buyerM: nth('MOBNO', 1, 15), aadhar: nth('AADHARNO', 0, 16), sl: nth('SLPRICE', 0, 17), slDate: nth('SLDATE', 0, 18),
  };
  const s = v => (v instanceof Date ? parseExcelDate(v) : String(v ?? '').trim());
  const n = v => { const x = parseFloat(String(v ?? '').replace(/[^0-9.-]/g, '')); return isNaN(x) ? 0 : x; };
  const bikes = [];
  const t0 = Date.now();
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const g = k => r[ix[k]];
    const custName = s(g('name'));
    if (!custName) continue;
    const buyer = s(g('buyer'));
    const sl = n(g('sl'));
    const date = parseExcelDate(g('date')), slDate = parseExcelDate(g('slDate'));
    bikes.push({
      id: t0 + i,
      // Customer Management वाले नाम
      exchangeCustName: custName, exchangeFathName: s(g('father')), exchangeCustAddress: s(g('add')), exchangeCustMob: s(g('mob')),
      exchangeCustAadhar: '', exchangeDate: date, regOwnerName: s(g('owner')), regFatherName: s(g('ownerF')), regOwnerMob: '',
      veh: s(g('veh')), mdl: s(g('mdl')), regNo: s(g('reg')), engineNo: '', chassisNo: '', color: '', year: '',
      psPrice: n(g('ps')), exchangeNotes: '',
      status: (buyer || sl) ? 'Sold' : 'Available',
      buyerName: buyer, buyerFather: s(g('buyerF')), buyerAddress: s(g('buyerA')), buyerMob: s(g('buyerM')), buyerAadhar: s(g('aadhar')),
      slPrice: sl, sellDate: slDate, sellNotes: '',
      // Vehicle Sales वाले नाम
      custName, custFather: s(g('father')), custAdd: s(g('add')), custMob: s(g('mob')), owner: s(g('owner')), ownerFather: s(g('ownerF')),
      purchaseDate: date, buyerAdd: s(g('buyerA')), slDate,
      createdAt: new Date().toISOString(), addedAt: new Date().toISOString(),
    });
  }
  return { ok: bikes.length > 0, bikes, sheet: sn, sold: bikes.filter(b => b.status === 'Sold').length };
}

// ══════════════ 3. Job_card → Parts (सिर्फ़ नए part जुड़ते हैं, stock नहीं छूता) ═══
// (PartsManagement.jsx वाला ही नियम)

export function readJobCardParts(XLSX, wb) {
  const sheetName = wb.SheetNames.find(n => n.toLowerCase().replace(/[_\s]/g, '') === 'jobcard' || n.toLowerCase().trim() === 'job_card');
  if (!sheetName) return { ok: false, error: 'Job_card sheet नहीं मिली' };
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
  const get = (row, keys) => {
    for (const k of keys) {
      const found = Object.keys(row).find(rk => rk.toLowerCase().trim() === k.toLowerCase());
      if (found && row[found] !== '') return row[found];
    }
    return '';
  };
  const seen = new Set(), parts = [];
  for (const row of rows) {
    const partNo = String(get(row, ['partno', 'part no', 'part_no'])).trim();
    const description = String(get(row, ['description', 'decription', 'desc'])).trim();
    if (!partNo || !description || partNo === 'PartNo' || seen.has(partNo.toLowerCase())) continue;
    seen.add(partNo.toLowerCase());
    const hsnCode = String(get(row, ['hsn code', 'hsncode', 'hsn'])).trim();
    const sgstRate = parseFloat(get(row, ['sgst/ utst', 'sgs t/ut', 'sgst'])) || 9;
    parts.push({
      partNo, description, hsnCode, category: autoDetectCategory(hsnCode, description),
      mrp: parseFloat(get(row, ['mrp'])) || 0,
      mrpDis: parseFloat(get(row, ['mrp discount', 'mrpdiscount'])) || 0,
      unitPrice: parseFloat(get(row, ['unit price', 'unitprice'])) || 0,
      discount: parseFloat(get(row, ['discount %', 'discount%'])) || 5,
      gstRate: sgstRate > 1 ? sgstRate * 2 : 18,
      stock: 0,
    });
  }
  return { ok: parts.length > 0, parts, sheet: sheetName };
}

async function saveNewParts(parts, onProgress) {
  const r = await fetch(api('/api/parts'));
  if (!r.ok) throw new Error('parts सूची नहीं मिली');
  const have = new Set((await r.json()).map(p => String(p.partNo || '').toLowerCase()));
  const todo = parts.filter(p => !have.has(p.partNo.toLowerCase()));
  let added = 0, errors = 0, i = 0;
  // 4-4 करके भेजो — बहुत सारे एक साथ नहीं (server धीमा न हो)
  const worker = async () => {
    while (i < todo.length) {
      const p = todo[i++];
      try { await postJSON('/api/parts', p); added++; } catch { errors++; }
      onProgress?.(`${added + errors}/${todo.length}`);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  // 🆕 जो पहले से हैं उनका MRP / दाम Excel जैसा (पहले पुराना दाम रह जाता था और ऐप का bill कम बनता था). stock नहीं छूता
  const now = parts.filter(p => have.has(p.partNo.toLowerCase()) && p.unitPrice > 0);
  const { changed = 0 } = now.length ? await postJSON('/api/parts/prices', { list: now.map(p => ({ partNo: p.partNo, mrp: p.mrp, unitPrice: p.unitPrice, hsnCode: p.hsnCode })) }) : {};
  return { added, errors, changed, existed: parts.length - todo.length };
}

// ══════════════ सारे importers — इसी क्रम में चलते हैं ══════════════════════════
// क्रम ज़रूरी है: दाम → ग्राहक (बिक्री) → स्टॉक (बिकी गाड़ियाँ हटें) → बाक़ी → P&L
const buyCard = (key, title, kind) => ({
  key, title, page: kind === 'acc' ? '/parts?tab=acc' : '/parts?tab=buy',
  detect: (XLSX, wb) => {
    const p = readPurchases(XLSX, wb, parseExcelDate), l = p[kind] || [];
    const by = l.reduce((m, x) => { const e = m[x.sheet] = m[x.sheet] || { n: 0, amt: 0 }; e.n++; e.amt += x.total; return m; }, {}), last = l.reduce((m, x) => (x.date > m ? x.date : m), '');
    // 🆕 कोई sheet छूटे (नाम बदला, ख़ाली) तो बताओ — पहले चुपचाप छूट जाती थी
    const no = (kind === 'acc' ? ['AcS_SUR', 'AcS SAHU'] : ['Parts', 'RAJ', 'Akash']).filter(x => !by[x]), warn = [];
    if (no.length) warn.push(`${no.join(', ')} sheet इस file में नहीं मिली या ख़ाली है, उसका माल नहीं जुड़ेगा`);
    if (kind === 'parts' && p.bad?.length) warn.push(`${p.bad.length} पंक्तियाँ छोड़ी जाएँगी (रक़म या तारीख़ नहीं): ${p.bad.slice(0, 4).map(b => `${b.sheet} की पंक्ति ${b.row}`).join(', ')}`);
    return l.length ? { ok: true, rows: l, warn, line: `${Object.entries(by).map(([k, v]) => `${k} ${v.n} पंक्तियाँ (${fmtINR(v.amt)})`).join(' + ')} · ${l.reduce((t, x) => t + x.qty, 0)} नग · ${fmtINR(l.reduce((t, x) => t + x.total, 0))} · ${last.split('-').reverse().join('-')} तक` } : { ok: false, error: `${kind === 'acc' ? 'AcS_SUR' : 'Parts'} sheet में ख़रीद नहीं मिली` };
  },
  save: async (p) => {
    const o = await postJSON('/api/entry/stock/excel', { [kind]: p.rows }), r = o[kind] || {}, st = o.stock || {};
    return [`${r.new || 0} नई पंक्तियाँ`, r.linked && `${r.linked} ऐप वाली से मिलीं (दोबारा नहीं जुड़ीं)`, r.changed && `${r.changed} सुधरीं`, r.removed && `${r.removed} हटीं`,
      st.created && `list में ${st.created} नए part`, st.merged && `${st.merged} दोहरे part जुड़े`, st.filled && `${st.filled} part का stock हिसाब से भरा`, st.prices && `${st.prices} part का दाम ताज़ा MRP पर`, r.added && `stock में +${r.added}`].filter(Boolean).join(' · ');
  },
});

export const IMPORTERS = [
  {
    key: 'price', title: '💰 Price List (Rate List)', page: '/price-list',
    detect: async (XLSX, wb) => {
      let p;
      try { p = parsePriceWorkbook(XLSX, wb); }
      catch (e) { return { ok: false, error: e.message.split('\n')[0] }; }
      // (Price List पेज का नियम) अभी की list से तुलना — किसका दाम बढ़ा / घटा / नया / हटा
      let cmp = null;
      try {
        const r = await fetch(api('/api/price-list'));
        const cur = r.ok ? await r.json() : null;
        cmp = comparePriceLists(cur?.rows || [], p.rows);
      } catch { /* पहली बार — तुलना नहीं */ }
      const warn = [];
      if (p.warnings?.length) warn.push(...p.warnings.slice(0, 3));
      if (cmp?.removed?.length) warn.push(`नई list में नहीं: ${cmp.removed.join(', ')}`);
      const changed = cmp ? Object.keys(cmp.changes).filter(k => !cmp.changes[k].isNew) : [];
      return { ok: p.rows?.length > 0, ...p, warn,
        line: `"${p.sheetName}" — ${p.modelCount || p.rows.filter(r => r.type === 'model').length} मॉडल` + (p.title ? ` · ${p.title}` : '')
          + (cmp ? ` · ⬆️ ${cmp.up} बढ़े · ⬇️ ${cmp.down} घटे · 🆕 ${cmp.added} नए` + (changed.length + cmp.added === 0 ? ' (कोई बदलाव नहीं)' : '') : '') };
    },
    save: async (p, { fileName, user }) => {
      await apiPost('/api/price-list', {
        title: p.title, groups: p.groups, headers: p.headers, rows: p.rows, notes: p.notes,
        sheetName: p.sheetName, sourceFile: fileName, importedBy: user?.name || '',
      });
      mergeIntoSharedRatePrices(p.rows);
      return `${p.modelCount || p.rows.length} मॉडल के दाम सेव`;
    },
  },
  {
    key: 'customers', title: '🏍️ गाड़ी बिक्री + ग्राहक (cost_detl)', page: '/veh-dashboard',
    detect: (XLSX, wb) => {
      const c = readCostDetl(XLSX, wb);
      if (!c.ok) return c;
      const warn = [];
      if (c.badDates.length) warn.push(`📅 ${c.badDates.length} की तारीख़ जाँचें: ` + c.badDates.slice(0, 4).map(d => `${d.customerName} (${d.date || 'ख़ाली'})`).join(', '));
      if (c.skipped.length) warn.push(`ग्राहक नहीं माने (finance कंपनी सूची): ${c.skipped.length}`);
      return { ...c, line: `${c.rows.length} ग्राहक/गाड़ियाँ · Rate_List ${Object.keys(c.priceMap).length} दाम`, warn };
    },
    save: async (c) => {
      storeCostDetlLocally(c.rows, c.priceMap);
      const list = c.rows.map(costDetlToCustomer);
      let out;
      try {
        out = await postJSON('/api/customers/sync', { customers: list, source: 'excel' });
      } catch (e) {
        // सुरक्षा: नई सूची बहुत छोटी हो तो server मना करता है. आप जान-बूझकर कर रहे हों तो
        // (Customer Management वाले import की तरह) force से — server पहले backup रखता है.
        if (e.status === 409 && window.confirm(`⚠️ ${e.message}\n\nफिर भी Excel वाली सूची से बदलें? (server पहले backup रखता है)`)) {
          out = await postJSON('/api/customers/sync', { customers: list, source: 'excel', force: true });
        } else throw e;
      }
      window.dispatchEvent(new Event('storage'));
      const kept = out.kept || [];
      return `${out.count ?? c.rows.length} ग्राहक — ${out.added || 0} नए, ${out.updated || 0} बदले` + (out.removed ? `, ${out.removed} हटे (Excel में नहीं थे)` : '')
        + (out.filled ? ` · Excel में ख़ाली ${out.filled} खाने ऐप वाले ही रखे` : '')
        + (kept.length ? ` · 📱 ऐप से भरी ${kept.length} बिक्री Excel में नहीं मिली, रखी गई: ${kept.slice(0, 5).map(k => k.name).join(', ')}${kept.length > 5 ? '…' : ''}` : '');
    },
  },
  {
    key: 'rto', title: '🚗 RTO (RTO sheet)', page: '/rto',
    detect: (XLSX, wb) => {
      const r = readRto(XLSX, wb);
      if (!r.ok) return r;
      const warn = [];
      if (r.badIns) warn.push(`${r.badIns} की insurance तारीख़ ख़ाली/ग़लत — उनकी बिक्री की तारीख़ से गिनेंगे`);
      const noBase = r.pending.filter(x => !x.insDate && !x.saleDate);
      if (noBase.length) warn.push(`${noBase.length} बाक़ी वालों की कोई तारीख़ नहीं: ${noBase.slice(0, 4).map(x => x.name).join(', ')}`);
      return { ...r, warn, line: `${r.rows.length} ग्राहक · ${r.pending.length} का RTO बाक़ी (तारीख़ भी नहीं, नंबर भी नहीं)` };
    },
    save: async (r) => {
      const o = await postJSON('/api/rto/import', { rows: r.rows });
      return `${o.added} नए + ${o.updated} अपडेट · अभी याद दिलाने वाले ${o.due}` + (o.penalty ? ` · 🚨 ${o.penalty} पर पेनल्टी` : '');
    },
  },
  // 🆕 🛡️ RTO के बाद चले, ताकि बीमे की आख़िरी तारीख़ Insurence sheet वाली रहे
  {
    key: 'ins', title: '🛡️ बीमा (Insurence sheet)', page: '/customers',
    detect: (XLSX, wb) => {
      const r = readIns(XLSX, wb); if (!r.ok) return r;
      const warn = [], few = l => `${l.slice(0, 5).join(', ')}${l.length > 5 ? ` और ${l.length - 5}` : ''}`;
      if (r.noDate.length) warn.push(`${r.noDate.length} की बीमा तारीख़ ख़ाली या ग़लत, इनकी तारीख़ नहीं बदलेगी: ${few(r.noDate)}`);
      if (r.noPay.length) warn.push(`${r.noPay.length} का Pay Out ख़ाली: ${few(r.noPay)}`);
      return { ...r, warn, line: `${r.rows.length} ग्राहकों का बीमा: तारीख़, जमा, Pay Out${r.hasCo ? ', कंपनी, policy नंबर' : ''}` };
    },
    save: async (r) => {
      const o = await postJSON('/api/entry/insurance', { rows: r.rows });
      try { window.dispatchEvent(new Event('dataSync')); } catch { /* */ }
      return `${o.found} ग्राहकों से मिला, ${o.updated} में नया भरा` + (o.rto ? ` · RTO की ${o.rto} तारीख़ें भी ठीक` : '') + (o.missN ? ` · ${o.missN} ग्राहक ऐप में नहीं मिले: ${o.miss.slice(0, 5).join(', ')}` : '');
    },
  },
  {
    key: 'stock', title: '🚚 गाड़ी स्टॉक (Challan)', page: '/vehicle-stock',
    detect: (XLSX, wb) => {
      const items = findStockSheets(XLSX, wb);
      const pre = items.map(it => readSheet(XLSX, wb, it.sheet, it.kind));
      const usable = pre.filter(p => p?.ok && p.rows.length);
      if (!usable.length) return { ok: false, error: 'Challan / STOCK sheet नहीं मिली' };
      const line = usable.map(p => `"${p.sheet}" — ${p.kind === 'stock' ? `${p.rows.length} गाड़ियाँ` : `${p.rows.reduce((t, r) => t + r.qty, 0)} गाड़ियाँ (मॉडल-वार)`}`).join(' · ');
      return { ok: true, items, pre, line };
    },
    save: async (s, { fileName }) => (await importStockSheets(s.pre, s.items, fileName)).join(' · '),
  },
  {
    key: 'oldbikes', title: '🚲 पुरानी गाड़ियाँ (OLD BIKE)', page: '/customers',
    detect: (XLSX, wb) => { const o = readOldBikes(XLSX, wb); return o.ok ? { ...o, line: `${o.bikes.length} गाड़ियाँ (${o.sold} बिकीं)` } : o; },
    save: async (o) => {
      try { localStorage.setItem('oldBikeData', JSON.stringify(o.bikes)); } catch { /* ignore */ }
      const out = await postJSON('/api/oldbikes/sync', { bikes: o.bikes });
      window.dispatchEvent(new Event('storage'));
      return `${out.count ?? o.bikes.length} पुरानी गाड़ियाँ सेव (पुरानी सूची की जगह)`;
    },
  },
  {
    key: 'parts', title: '🗂️ Parts की सूची और दाम (Job_card)', page: '/parts',
    detect: (XLSX, wb) => { const p = readJobCardParts(XLSX, wb); return p.ok ? { ...p, line: `${p.parts.length} parts — नए जुड़ेंगे, बदला MRP / दाम सुधरेगा, stock नहीं बदलेगा` } : p; },
    save: async (p, { onProgress }) => {
      const o = await saveNewParts(p.parts, onProgress);
      return `${o.added} नए parts जुड़े · ${o.existed} पहले से थे${o.changed ? ` · ${o.changed} का दाम Excel जैसा किया` : ''}` + (o.errors ? ` · ⚠️ ${o.errors} नहीं जुड़े` : '');
    },
  },
  // 🆕 🔩 Parts और 🎁 Accessories की ख़रीद — दो अलग हिस्से. फ़ॉर्म वाली entry से मिलाकर, वही ख़रीद दो बार नहीं जुड़ती
  buyCard('buyparts', '🔩 Parts ख़रीद (Parts, RAJ, Akash)', 'parts'),
  buyCard('buyacc', '🎁 Accessories ख़रीद (AcS_SUR, AcS SAHU)', 'acc'),
  {
    // 🆕 हर पार्ट्स / सर्विस bill, PDF के बिना — कौन-सा part किस गाड़ी में लगा. stock यहीं से घटता है
    key: 'bills', title: '🔧 पार्ट्स / सर्विस bill (Data_Backup)', page: '/invoice-management',
    detect: (XLSX, wb) => {
      const p = readBills(XLSX, wb); if (!p.ok) return p;
      const d = v => v.split('-').reverse().join('-'), warn = [];
      if (p.twice) warn.push(`${p.twice} bill Excel में दो बार सेव हैं — एक ही बार गिने जाएँगे`);
      if (p.bad.length) warn.push(`Data_Backup की पंक्ति ${p.bad.slice(0, 5).join(', ')} में नंबर, नाम या तारीख़ नहीं — छोड़ी जाएगी`);
      return { ...p, warn, line: `${p.bills.length} bill · ${d(p.from)} से ${d(p.to)} · parts की ${p.parts} पंक्तियाँ` };
    },
    save: async (p, { onProgress }) => {
      const nos = p.bills.map(b => b.invoiceNumber), t = { added: 0, updated: 0, same: 0, failed: 0, cut: 0, notes: [] }, size = 60;
      for (let i = 0; i < p.bills.length; i += size) {
        const o = await postJSON('/api/invoices/import-excel', { bills: p.bills.slice(i, i + size), nos, first: !i, last: i + size >= p.bills.length });
        t.added += o.added; t.updated += o.updated; t.same += o.same; t.failed += o.failed; t.cut += o.stock?.cut || 0; t.notes.push(...(o.notes || []));
        onProgress?.(`${Math.min(i + size, p.bills.length)}/${p.bills.length}`);
      }
      return [`${t.added} नए`, t.updated && `${t.updated} पुराने पूरे हुए`, t.same && `${t.same} पहले से सही`, t.failed && `⚠️ ${t.failed} नहीं हुए`].filter(Boolean).join(' · ') + (t.notes.length ? `. ${t.notes.slice(0, 3).join(' · ')}` : '');
    },
  },
  {
    // 🆕 गाड़ी नंबर, KM और कौन-सी सर्विस — अगली सर्विस की याद इसी से बनती है
    key: 'records', title: '📗 सर्विस का रिकॉर्ड: KM, 1st/2nd/3rd (Record)', page: '/reminders',
    detect: (XLSX, wb) => {
      const p = readServiceRecords(XLSX, wb); if (!p.ok) return p;
      const d = v => v.split('-').reverse().join('-'), warn = [];
      if (p.bad.length) warn.push(`तारीख़ ख़ाली/ग़लत, छोड़ी: ${p.bad.slice(0, 4).join(', ')}${p.bad.length > 4 ? ` और ${p.bad.length - 4}` : ''}`);
      if (p.noKm || p.noReg) warn.push(`KM नहीं लिखा: ${p.noKm} · गाड़ी नंबर नहीं / अधूरा: ${p.noReg} — ये मोबाइल और bill से जोड़ी जाएँगी`);
      return { ...p, warn, line: `${p.rows.length} सर्विस · ${d(p.from)} से ${d(p.to)} · KM वाली ${p.rows.length - p.noKm}` };
    },
    save: async (p) => {
      const go = force => postJSON('/api/service-data/records/import', { rows: p.rows, force }); let o;
      try { o = await go(false); } catch (e) { if (e.status === 409 && window.confirm(`⚠️ ${e.message}\n\nफिर भी यही सूची रखें?`)) o = await go(true); else throw e; }
      return `${o.total} सर्विस — ${o.added} नई, ${o.changed} बदलीं${o.removed ? `, ${o.removed} हटीं (Excel में नहीं)` : ''} · रिमाइंडर अपने-आप ताज़ा`;
    },
  },
  {
    // 🆕 🛡️ कौन सी EW policy किस ग्राहक की. ऐप में हाथ से भरे नाम दोबारा import से नहीं बदलते
    key: 'ew', title: '🛡️ EW (EW 25)', page: '/ew',
    detect: (XLSX, wb) => {
      const x = readEW(XLSX, wb, parseExcelDate); if (!x.ok) return x; const blank = x.rows.filter(r => !r.name.replace(/SALES|SPARE|PARTS|[^A-Z]/gi, '')).length, warn = [];
      if (x.bad.length) warn.push(`पंक्ति ${x.bad.slice(0, 5).join(', ')} में तारीख़ नहीं, छोड़ी जाएगी`);
      return { ...x, warn, line: `${x.rows.length} policy · ${blank} पर नाम ख़ाली, उनका सुझाव ऐप देगा` };
    },
    save: async x => { const o = await postJSON('/api/ew/excel', { rows: x.rows, sums: x.sums }); return [`${o.total} policy`, o.added && `${o.added} नई`, o.changed && `${o.changed} बदलीं`, o.gone && `${o.gone} sheet से हटीं`, `${o.named} पर ग्राहक मिल गया`, o.sug && `${o.sug} पर सुझाव, देखकर पक्का करें`, o.wait && `${o.wait} ग्राहकों की policy आनी है`, o.twin && `${o.twin} दोहरी`].filter(Boolean).join(' · '); },
  },
  {
    // 🆕 🤝 Ledger sheet (या सुराना का Statement ही चुन लिया हो) → सुराना पोर्टल पेज अपने-आप ताज़ा
    key: 'surana', title: '🤝 सुराना पोर्टल (Ledger / Statement)', page: '/surana',
    detect: (XLSX, wb) => {
      const x = readBook(XLSX, wb); if (!x) return { ok: false, error: 'Ledger sheet या सुराना का Statement नहीं मिला' };
      const d = v => v.split('-').reverse().join('-');
      return { ok: true, x, warn: x.info.notes ? [`Ledger में लिखने की ${x.info.notes} ग़लतियाँ हैं, मिलान पेज पर "क्रम, files" में देखें`] : [], line: `${x.kind === 'led' ? 'आपका Ledger' : `सुराना का Statement, ${x.info.sheets.length} साल`} · ${x.n} entries · ${d(x.a)} से ${d(x.z)}` };
    },
    save: async (p, { fileName }) => { const r = await saveAndMatch({ ...p.x, name: fileName || 'Veh_Details' }); return `${r.same ? 'पहले वाली ही है' : 'सेव हुआ'}${r.sum ? ` · Statement से मिलाया: ${r.sum.n ? `${r.sum.n} गड़बड़ी, फ़र्क़ ₹${Math.abs(r.sum.diff).toLocaleString('en-IN')}` : 'सब बराबर'}` : ' · मिलान के लिए सुराना का Statement भी डालें'}`; },
  },
  {
    key: 'pnl', title: '📊 Profit & Loss (Summary)', page: '/dashboard',
    detect: async (XLSX, wb) => {
      const s = readSummary(XLSX, wb);
      if (!s.ok) return s;
      const keys = s.rows.map(r => `${r.y}-${r.m}`);
      const stale = (await serverPnlKeys()).filter(k => !keys.includes(k));
      const warn = [];
      if (s.dupKeys.length) warn.push(`दो बार आए महीने: ${s.dupKeys.join(', ')}`);
      if (s.vehMismatch.length) warn.push(`गाड़ी संख्या ऊपर/नीचे अलग: ${s.vehMismatch.join(' · ')}`);
      if (stale.length) warn.push(`app में फ़ालतू महीने हटेंगे: ${stale.join(', ')}`);
      if (!s.meta.lowerFound) warn.push('नीचे वाली तालिका (EW / गाड़ी ख़रीद / सर्विस) नहीं मिली');
      const f = s.rows[0], l = s.rows[s.rows.length - 1];
      return { ...s, stale, warn,
        line: `${s.rows.length} महीने (${f.m}-${f.y} से ${l.m}-${l.y}) · ${s.sumVeh} गाड़ियाँ · कुल ${fmtINR(s.sumPft)} — Grand Total से मिलाएँ` };
    },
    save: async (s) => {
      if (s.dupKeys.length) throw new Error(`दो बार आए महीने: ${s.dupKeys.join(', ')} — Excel ठीक करें`);
      const o = await saveSummary(s.rows, s.meta, s.stale);
      return `${o.added} नए + ${o.updated} बदले महीने` + (o.removed?.length ? ` · हटाए: ${o.removed.join(', ')}` : '') + (o.metaSaved ? ' · मॉडल-वार तालिका भी' : '');
    },
  },
  // 🆕 🧾 मुनाफ़े का ख़र्च वाला हिस्सा, एक-एक पंक्ति
  {
    key: 'costs', title: '🧾 Gift, ख़र्च, वेतन और किराया', page: '/salary-management?tab=exp',
    detect: async (XLSX, wb) => {
      const s = readCosts(XLSX, wb, parseExcelDate); if (!s.ok) return { ...s, error: s.error || 'कोई ख़र्च नहीं मिला' };
      const N = { gift: 'Gift_other', pay: 'Sallery', other: 'Expense' };
      return { ...s,
        warn: [...s.diffs.map(x => `${N[x.k]} sheet, ${x.m.split('-').reverse().join('-')}: Excel का जोड़ ${fmtINR(x.xl)}, पंक्तियों का ${fmtINR(x.real)}। मुनाफ़े में पंक्तियों वाला लगेगा`), ...(s.odd.length ? [`तारीख़ देख लें: ${s.odd.slice(0, 6).join(', ')}। महीना सही गिना गया है`] : [])],
        line: `${s.rows.length} ख़र्च · Gift ${fmtINR(s.totals.gift)} · वेतन, किराया ${fmtINR(s.totals.pay)} · दुकान का ख़र्च ${fmtINR(s.totals.other)}` };
    },
    save: async (s, { fileName }) => {
      const body = { rows: s.rows, months: s.months, diffs: s.diffs, file: fileName }; let o;
      try { o = await postJSON('/api/pnl/costs', body); } catch (e) { if (!/इस file में सिर्फ़/.test(e.message) || !window.confirm(`${e.message}\n\nफिर भी यही रखें?`)) throw e; o = await postJSON('/api/pnl/costs', { ...body, force: true }); }
      return `${o.total} ख़र्च सेव, ${o.months} महीने। मुनाफ़ा इन्हीं से बनेगा`;
    },
  },
];

/** file → workbook (xlsx ज़रूरत पड़ने पर ही load होता है — app धीमा नहीं होता) */
export async function readWorkbook(file) {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
  return { XLSX, wb };
}
