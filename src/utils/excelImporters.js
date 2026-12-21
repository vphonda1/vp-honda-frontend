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
import { parsePriceWorkbook, mergeIntoSharedRatePrices } from './priceListParser';
import { findStockSheets, readSheet, importStockSheets } from './stockExcel';
import { readSummary, saveSummary, serverPnlKeys, fmtINR } from './summaryExcel';

const postJSON = async (path, body) => {
  const r = await fetch(api(path), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(out.error || `server ${r.status}`); e.status = r.status; throw e; }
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
  const nomineeOf = (row) => {
    const k = Object.keys(row).find(h => /nomin|नॉमिनी|नामिनी/i.test(h));
    const v = k ? row[k] : '';
    if (v instanceof Date && !isNaN(v)) {
      const d = new Date(v.getTime() + 12 * 3600 * 1000);
      return `${String(d.getUTCDate()).padStart(2, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${d.getUTCFullYear()}`;
    }
    return String(v || '').trim();
  };

  // ⚠️ cost_detl के नीचे Cost Name कॉलम में finance कंपनियों की सूची भी है (HDB, MUTHOOT, CASH…)
  //    — उनमें न तारीख़, न गाड़ी, न चेसिस. ये ग्राहक नहीं हैं.
  const isCustomerRow = (row) => row['Cost Name'] && (row['Date'] || row['Veh '] || row['Chassis No'] || row['Mob No']);
  const skipped = jsonData.filter(r => r['Cost Name'] && !isCustomerRow(r)).map(r => String(r['Cost Name']).trim());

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
    engineNo: row['Ingine No'] || '',
    chassisNo: row['Chassis No'] || '',
    keyNo: row['Key No'] || '',
    financerName: row['Fin/ Cash'] || row['Fin/Cash'] || row['Financer'] || row['Finance'] || '',
    batteryNo: row['Bty No'] || row['Battery No'] || '',
    regNo: row['Veh Reg No'] || '',
    price: parseFloat(row['Price']) || 0,
    insurance: parseFloat(row['Insurance']) || 0,
    rto: parseFloat(row['RTO']) || 0,
  }));

  // 📅 तारीख़ जाँच — ख़ाली / शोरूम खुलने (Sep 2024) से पहले / आगे की = Excel में टाइपिंग की ग़लती
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const badDates = rows.filter(d => !d.date || d.date < '2024-09-01' || d.date > tomorrow);
  return { ok: rows.length > 0, rows, badDates, skipped, priceMap: readRateList(XLSX, wb), sheet: 'cost_detl' };
}

/** Vehicle Sales पंक्ति → server का Customer */
export const costDetlToCustomer = v => ({
  customerName: v.customerName, fatherName: v.fatherName, phone: v.mobileNo,
  aadhar: v.aadharNo || '', pan: v.panNo || '', address: v.address, district: v.dist,
  pinCode: v.pinCode || '', dob: v.dob || '', nomineeName: v.nomineeName || '',
  vehicleModel: v.vehicleModel, variant: v.variant, vehicleColor: v.color,
  engineNo: v.engineNo, chassisNo: v.chassisNo, registrationNo: v.regNo,
  keyNo: v.keyNo, batteryNo: v.batteryNo, invoiceDate: v.date,
  financeCompany: v.financerName, price: v.price || 0, insurance: v.insurance || 0, rto: v.rto || 0,
});

/** इस phone में Vehicle Sales का डेटा + Rate_List दाम रखो (Vehicle Sales पेज यही पढ़ता है) */
export function storeCostDetlLocally(rows, priceMap) {
  try {
    const models = [...new Set(rows.map(d => d.vehicleModel))].filter(Boolean);
    localStorage.setItem('vehDashboardData', JSON.stringify(rows));
    localStorage.setItem('vehDashboardModels', JSON.stringify(models));
    if (priceMap && Object.keys(priceMap).length) {
      const old = JSON.parse(localStorage.getItem('sharedRatePrices') || '{}') || {};
      localStorage.setItem('sharedRatePrices', JSON.stringify({ ...old, ...priceMap }));
    }
  } catch { /* storage भरा हो तो भी server वाला काम चले */ }
}

// ══════════════ 2. OLD BIKE ══════════════════════════════════════════════════
// Vehicle Sales और Customer Management — दोनों के खाने एक साथ, ताकि दोनों पेज पर दिखे
export function readOldBikes(XLSX, wb) {
  const sn = wb.SheetNames.find(n => /old.?bike/i.test(n));
  if (!sn) return { ok: false, error: 'OLD BIKE sheet नहीं मिली' };
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { defval: '', header: 1 });
  const s = v => (v instanceof Date ? parseExcelDate(v) : String(v ?? '').trim());
  const n = v => { const x = parseFloat(String(v ?? '').replace(/[^0-9.-]/g, '')); return isNaN(x) ? 0 : x; };
  const bikes = [];
  const t0 = Date.now();
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const custName = s(r[1]);
    if (!custName) continue;
    const buyer = s(r[12]);
    const sl = n(r[17]);
    const date = parseExcelDate(r[11]), slDate = parseExcelDate(r[18]);
    bikes.push({
      id: t0 + i,
      // Customer Management वाले नाम
      exchangeCustName: custName, exchangeFathName: s(r[2]), exchangeCustAddress: s(r[3]), exchangeCustMob: s(r[4]),
      exchangeCustAadhar: '', exchangeDate: date, regOwnerName: s(r[5]), regFatherName: s(r[6]), regOwnerMob: '',
      veh: s(r[7]), mdl: s(r[8]), regNo: s(r[9]), engineNo: '', chassisNo: '', color: '', year: '',
      psPrice: n(r[10]), exchangeNotes: '',
      status: (buyer || sl) ? 'Sold' : 'Available',
      buyerName: buyer, buyerFather: s(r[13]), buyerAddress: s(r[14]), buyerMob: s(r[15]), buyerAadhar: s(r[16]),
      slPrice: sl, sellDate: slDate, sellNotes: '',
      // Vehicle Sales वाले नाम
      custName, custFather: s(r[2]), custAdd: s(r[3]), custMob: s(r[4]), owner: s(r[5]), ownerFather: s(r[6]),
      purchaseDate: date, buyerAdd: s(r[14]), slDate,
      createdAt: new Date().toISOString(), addedAt: new Date().toISOString(),
    });
  }
  return { ok: bikes.length > 0, bikes, sheet: sn, sold: bikes.filter(b => b.status === 'Sold').length };
}

// ══════════════ 3. Job_card → Parts (सिर्फ़ नए part जुड़ते हैं, stock नहीं छूता) ═══
// (PartsManagement.jsx वाला ही नियम)
const autoDetectCategory = (hsnCode, description) => {
  const hsn = String(hsnCode || '').trim();
  const desc = String(description || '').toLowerCase();
  if (['27101973', '27101980', '27101990'].includes(hsn)) return 'Consumables';
  if (hsn.startsWith('8421')) return 'Filters';
  if (hsn.startsWith('4016')) return 'Engine';
  if (hsn.startsWith('8799') || hsn.startsWith('8714')) return 'Brakes';
  if (hsn.startsWith('8482')) return 'Bearings';
  if (hsn.startsWith('8536') || hsn.startsWith('8544')) return 'Electrical';
  if (hsn.startsWith('4011') || hsn.startsWith('4013')) return 'Tyres';
  if (hsn.startsWith('8301') || hsn.startsWith('8302')) return 'Body Parts';
  if (hsn.startsWith('8483') || hsn.startsWith('8484')) return 'Engine';
  if (hsn.startsWith('7318') || hsn.startsWith('8791')) return 'Hardware';
  if (hsn.startsWith('8512')) return 'Electrical';
  if (hsn.startsWith('4009') || hsn.startsWith('4005')) return 'Suspension';
  if (desc.includes('oil') || desc.includes('grease') || desc.includes('lubric')) return 'Consumables';
  if (desc.includes('filter')) return 'Filters';
  if (desc.includes('brake') || desc.includes('pad') || desc.includes('shoe')) return 'Brakes';
  if (desc.includes('bearing')) return 'Bearings';
  if (desc.includes('wire') || desc.includes('bulb') || desc.includes('switch') || desc.includes('electric')) return 'Electrical';
  if (desc.includes('tyre') || desc.includes('tube')) return 'Tyres';
  if (desc.includes('gasket') || desc.includes('o-ring') || desc.includes('seal') || desc.includes('washer')) return 'Engine';
  if (desc.includes('spring') || desc.includes('shock') || desc.includes('fork')) return 'Suspension';
  if (desc.includes('cover') || desc.includes('panel') || desc.includes('guard') || desc.includes('plate')) return 'Body Parts';
  if (desc.includes('bolt') || desc.includes('nut') || desc.includes('screw') || desc.includes('clip')) return 'Hardware';
  if (desc.includes('chain') || desc.includes('sprocket')) return 'Transmission';
  if (desc.includes('carbur') || desc.includes('piston') || desc.includes('valve') || desc.includes('cylinder')) return 'Engine';
  return 'Other';
};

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
  return { added, errors, existed: parts.length - todo.length };
}

// ══════════════ सारे importers — इसी क्रम में चलते हैं ══════════════════════════
// क्रम ज़रूरी है: दाम → ग्राहक (बिक्री) → स्टॉक (बिकी गाड़ियाँ हटें) → बाक़ी → P&L
export const IMPORTERS = [
  {
    key: 'price', title: '💰 Price List (Rate List)', page: '/price-list',
    detect: (XLSX, wb) => {
      try { const p = parsePriceWorkbook(XLSX, wb); return { ok: p.rows?.length > 0, ...p, line: `"${p.sheetName}" — ${p.modelCount || p.rows.length} मॉडल` }; }
      catch (e) { return { ok: false, error: e.message.split('\n')[0] }; }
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
      try {
        const out = await postJSON('/api/customers/sync', { customers: c.rows.map(costDetlToCustomer) });
        window.dispatchEvent(new Event('storage'));
        return `${out.count ?? c.rows.length} ग्राहक server पर सेव` + (out.warning ? ` (⚠️ ${out.warning})` : '');
      } catch (e) {
        if (e.status === 409) throw new Error(e.message + ' — Vehicle Sales पेज से import करके देखें');
        throw e;
      }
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
    key: 'parts', title: '🔩 Parts (Job_card)', page: '/parts',
    detect: (XLSX, wb) => { const p = readJobCardParts(XLSX, wb); return p.ok ? { ...p, line: `${p.parts.length} parts — सिर्फ़ नए जुड़ेंगे, stock नहीं बदलेगा` } : p; },
    save: async (p, { onProgress }) => {
      const o = await saveNewParts(p.parts, onProgress);
      return `${o.added} नए parts जुड़े · ${o.existed} पहले से थे` + (o.errors ? ` · ⚠️ ${o.errors} नहीं जुड़े` : '');
    },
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
];

/** file → workbook (xlsx ज़रूरत पड़ने पर ही load होता है — app धीमा नहीं होता) */
export async function readWorkbook(file) {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
  return { XLSX, wb };
}
