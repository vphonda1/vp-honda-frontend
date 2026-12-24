// ════════════════════════════════════════════════════════════════════════════
// src/utils/stockExcel.js — 🆕 गाड़ी स्टॉक: Excel पढ़ना (एक ही जगह)
// ════════════════════════════════════════════════════════════════════════════
// 🚚 गाड़ी स्टॉक पन्ना और 🏍️ Vehicle Sales का "Excel Import" — दोनों यही इस्तेमाल करते हैं,
// ताकि दोनों जगह एक ही नियम चलें.
//   kindOf()            → sheet गाड़ी-वार (चेसिस) है या मॉडल-वार (DESCRIPTION + QTY)
//   readSheet()         → header पंक्ति ढूँढना, कॉलम पहचानना, पंक्तियाँ साफ़ करना
//   findStockSheets()   → workbook में "Challan_(2)" / "Challan" / "STOCK" जैसी sheets
//   importStockSheets() → सर्वर पर भेजना, नतीजे का हिंदी सार
// ════════════════════════════════════════════════════════════════════════════
import { apiFetch } from './apiConfig';

export const MAP_KEY = 'vpStockColMap';
const rs = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');

// ── Excel कॉलम पहचान — synonym क्रम = प्राथमिकता (GD TOTAL पहले, फिर TOTAL) ─────
export const SHEET_KINDS = {
  challan: {
    title: '📜 मॉडल-वार चालान (DESCRIPTION + QTY)',
    sheetRe: /challan|चालान|chln/i,
    fields: [
      { key: 'description', label: 'DESCRIPTION (मॉडल) *', need: true, syn: ['description', 'desc', 'particulars', 'modeldescription', 'itemname', 'item', 'model', 'product', 'vehicle', 'veh'] },
      { key: 'qty',         label: 'QTY (कितनी) *', need: true, syn: ['qty', 'quantity', 'nos', 'units', 'pcs', 'qnty'] },
      { key: 'date',        label: 'तारीख़',       syn: ['date', 'challandate', 'pidate', 'invoicedate', 'billdate', 'dcdate'] },
      { key: 'piNo',        label: 'PI / चालान नंबर', syn: ['pino', 'pinumber', 'challanno', 'invoiceno', 'billno', 'dcno', 'proformano'] },
      { key: 'sNo',         label: 'S NO',         syn: ['sno', 'srno', 'slno', 'serialno', 'sl'] },
      { key: 'unitPrice',   label: 'UNIT PRICE',   syn: ['unitprice', 'rate', 'price', 'unitrate'] },
      { key: 'total',       label: 'कुल रक़म',      syn: ['gdtotal', 'grandtotal', 'totalamount', 'netamount', 'total', 'amount'] },
      { key: 'margin',      label: 'MARGIN',       syn: ['margine', 'margin'] },
    ],
  },
  stock: {
    title: '🔢 गाड़ी-वार (हर गाड़ी का चेसिस / इंजन)',
    sheetRe: /^\s*stock\s*$|स्टॉक|chassis/i,
    fields: [
      { key: 'chassisNo', label: 'चेसिस नंबर *', need: true, syn: ['chasisno', 'chassisno', 'chassis', 'chasis', 'chassisnumber', 'frameno', 'vin', 'vinno'] },
      { key: 'model',     label: 'मॉडल *', need: true, syn: ['vehicle', 'model', 'modelname', 'veh', 'description'] },
      { key: 'engineNo',  label: 'इंजन / मोटर नंबर', syn: ['engineno', 'ingineno', 'motorno', 'engine', 'motor', 'engno'] },
      { key: 'variant',   label: 'Variant',       syn: ['variant', 'varient', 'varit', 'betteryvoltage', 'batteryvoltage'] },
      { key: 'color',     label: 'रंग',           syn: ['colour', 'color', 'clr'] },
      { key: 'keyNo',     label: 'Key नंबर',      syn: ['keyno', 'key'] },
      { key: 'batteryNo', label: 'Battery नंबर',  syn: ['batyno', 'btyno', 'batteryno', 'betterno', 'betteryno', 'battery'] },
      { key: 'challanDate', label: 'चालान / आने की तारीख़', syn: ['date', 'challandate', 'receiveddate'] },
      { key: 'price',     label: 'Ex-Showroom दाम', syn: ['exsh', 'exshowroom', 'price', 'cost'] },
      { key: 'margin',    label: 'Margin',         syn: ['margine', 'margin'] },                       // 🆕 सुराना पोर्टल → 💰 कमाई
      { key: 'challanNo', label: 'चालान नंबर',     syn: ['challanno', 'chalanno', 'chno', 'dcno'] },
      { key: 'remark',    label: 'टिप्पणी (Return/Refund)', syn: ['costname', 'remark', 'remarks', 'status', 'note', 'notes'] },
    ],
  },
};
const normH = (h) => String(h ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
export function autoMap(headers, fields) {
  const n = headers.map(normH);
  const used = new Set();
  const map = {};
  for (const f of fields) {
    let idx = -1;
    for (const s of f.syn) { idx = n.findIndex((h, i) => !used.has(i) && h === s); if (idx >= 0) break; }
    if (idx < 0) for (const s of f.syn) { if (s.length < 5) continue; idx = n.findIndex((h, i) => !used.has(i) && h.includes(s)); if (idx >= 0) break; }
    if (idx >= 0) { map[f.key] = idx; used.add(idx); }
  }
  return map;
}
export const cleanCh = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const xlDate = (v) => {
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  // cellDates:true वाली Date — IST/UTC दोनों में सही दिन मिले, इसलिए 12 घंटे जोड़कर UTC तारीख़
  if (v instanceof Date && !isNaN(v)) return new Date(v.getTime() + 43200000).toISOString().slice(0, 10);
  return v ?? '';
};

/** एक sheet पढ़ो → header row, कॉलम, पंक्तियाँ */
export function readSheet(XLSX, wb, sheet, kind, overrideMap) {
  const ws = wb.Sheets[sheet];
  if (!ws) return null;
  const fields = SHEET_KINDS[kind].fields;
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
  let hr = 0, best = -1;
  for (let i = 0; i < Math.min(aoa.length, 25); i++) {
    const m = autoMap((aoa[i] || []).map(x => String(x ?? '')), fields);
    const score = Object.keys(m).length + fields.filter(f => f.need && m[f.key] !== undefined).length * 2;
    if (score > best) { best = score; hr = i; }
  }
  const headers = (aoa[hr] || []).map((h, i) => String(h ?? '').trim() || `कॉलम ${i + 1}`);
  const sig = `${kind}:` + headers.map(normH).join('|');
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(MAP_KEY) || '{}')[sig] || null; } catch {}
  const body = aoa.slice(hr + 1).filter(r => r.some(c => String(c ?? '').trim() !== ''));
  const auto = autoMap(headers, fields);
  // 🆕 चालान नंबर का कॉलम भी "S No" ही लिखा है: जिस S No में ज़्यादातर 5 अंक हों वही चालान नंबर
  if (kind === 'stock' && auto.challanNo === undefined) { const i = headers.findIndex((h, k) => /^(sno|srno|no)$/.test(normH(h)) && body.length > 5 && body.filter(r => /^\d{5}$/.test(String(r[k] ?? '').trim())).length > body.length * 0.5); if (i >= 0) auto.challanNo = i; }
  const map = overrideMap || (saved ? { ...(kind === 'stock' ? Object.fromEntries(['margin', 'challanNo'].filter(k => auto[k] !== undefined && saved[k] === undefined).map(k => [k, auto[k]])) : {}), ...saved } : auto);
  const has = (k) => map[k] !== undefined && map[k] !== '';
  const get = (r, k) => (has(k) ? r[map[k]] : '');

  let rows = [], bad = 0;
  if (kind === 'challan') {
    rows = body.map(r => ({
      date: xlDate(get(r, 'date')), piNo: String(get(r, 'piNo') ?? '').trim(), sNo: String(get(r, 'sNo') ?? '').trim(),
      description: get(r, 'description') instanceof Date ? '' : String(get(r, 'description') ?? '').trim(),
      qty: Number(get(r, 'qty')) || 0, unitPrice: get(r, 'unitPrice'), total: get(r, 'total'), margin: get(r, 'margin'),
    })).filter(r => /[A-Za-z\u0900-\u097F]{2,}/.test(r.description) && !/^(total|grand|month|कुल)\b/i.test(r.description)
      && r.qty > 0 && (r.date || r.piNo));
  } else {
    rows = body.map(r => {
      const raw = get(r, 'chassisNo');
      // Excel ने लंबा अंक-वाला चेसिस "2.0251E+16" बना दिया तो असली नंबर खो चुका
      const broken = typeof raw === 'number' && raw > 1e15;
      if (broken) bad++;
      return {
        chassisNo: broken ? '' : String(raw ?? '').trim(), engineNo: String(get(r, 'engineNo') ?? '').trim(),
        model: String(get(r, 'model') ?? '').trim(), variant: String(get(r, 'variant') ?? '').trim(),
        color: String(get(r, 'color') ?? '').trim(), keyNo: String(get(r, 'keyNo') ?? '').trim(),
        batteryNo: String(get(r, 'batteryNo') ?? '').trim(), challanDate: xlDate(get(r, 'challanDate')),
        price: get(r, 'price'), margin: get(r, 'margin'), challanNo: String(get(r, 'challanNo') ?? '').trim(), remark: String(get(r, 'remark') ?? '').trim(),
      };
    }).filter(r => cleanCh(r.chassisNo).length >= 5 && /[A-Za-z]/.test(r.model));   // मॉडल न हो = महीने का जोड़
  }
  return { sheet, kind, headers, hr, map, sig, rows, bad, ok: fields.filter(f => f.need).every(f => has(f.key)) };
}

/** sheet किस तरह की है? चेसिस + मॉडल वाले कॉलम → गाड़ी-वार; DESCRIPTION + QTY → मॉडल-वार */
export function kindOf(XLSX, wb, sheet) {
  const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, raw: true, defval: '' }).slice(0, 25);
  for (const row of aoa) {
    const h = (row || []).map(x => String(x ?? ''));
    const st = autoMap(h, SHEET_KINDS.stock.fields);
    if (st.chassisNo !== undefined && st.model !== undefined) return 'stock';
  }
  for (const row of aoa) {
    const ch = autoMap((row || []).map(x => String(x ?? '')), SHEET_KINDS.challan.fields);
    if (ch.description !== undefined && ch.qty !== undefined) return 'challan';
  }
  return '';
}


/** workbook में स्टॉक वाली sheets — नाम (Challan/STOCK) + कॉलम देखकर */
export function findStockSheets(XLSX, wb) {
  return wb.SheetNames.filter(n => /challan|chln|चालान|stock|स्टॉक/i.test(n))
    .map(n => ({ sheet: n, kind: kindOf(XLSX, wb, n) })).filter(x => x.kind)
    .map(x => ({ ...x, use: true }));
}

/** कॉलम-चुनाव इसी phone में याद रहे */
export function rememberMap(p) {
  try { const a = JSON.parse(localStorage.getItem(MAP_KEY) || '{}'); a[p.sig] = p.map; localStorage.setItem(MAP_KEY, JSON.stringify(a)); } catch {}
}

/**
 * पढ़ी हुई sheets सर्वर पर भेजो. pre = readSheet() के नतीजे, items = [{use}]
 * लौटाता है: हिंदी सार की पंक्तियाँ
 */
export async function importStockSheets(pre, items, fileName) {
  const parts = [];
  for (let k = 0; k < pre.length; k++) {
    const p = pre[k];
    if (!items[k]?.use || !p?.ok || !p.rows.length) continue;
    rememberMap(p);
    if (p.kind === 'challan') {
      const r = await apiFetch('/api/vehicle-stock/challan/import', { method: 'POST', body: JSON.stringify({ rows: p.rows, fileName }) });
      parts.push(`📜 ${p.sheet}: ${r.added} नई पंक्तियाँ, ${r.updated} अपडेट`);
    } else {
      let added = 0, updated = 0, soldNow = 0, returned = 0, last = null;
      for (let i = 0; i < p.rows.length; i += 400) {
        last = await apiFetch('/api/vehicle-stock/import', { method: 'POST', body: JSON.stringify({ rows: p.rows.slice(i, i + 400), fileName }) });
        added += last.added || 0; updated += last.updated || 0; soldNow += last.soldNow || 0; returned += last.returned || 0;
      }
      parts.push(`🔢 ${p.sheet}: ${added} नई, ${updated} अपडेट · ${soldNow} बिक चुकी (Vehicle Sales से मिलीं)${returned ? ` · ${returned} वापस गईं` : ''} → स्टॉक में ${last?.total ?? '—'}`);
    }
  }
  return parts;
}

export { rs };
