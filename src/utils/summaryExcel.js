// ════════════════════════════════════════════════════════════════════════════
// summaryExcel.js — Veh_Details की "Summary" sheet पढ़ने का एक ही जगह का code 🆕
//
// पहले यह सब PnlExcelImport.jsx के अंदर था और सिर्फ़ ऊपर वाली तालिका (पंक्ति 1–30)
// पढ़ी जाती थी. Summary sheet में नीचे (पंक्ति ~38 से) दूसरी तालिका भी है:
//   EW संख्या · Veh Sale (F+C) · VEH PRCS (गाड़ी ख़रीद) · Veh Servic (सर्विस संख्या)
//   · Parts Purcs · Service Price · Acessories · EW लागत · Margine · Month Wise PFT
// और मॉडल-वार तालिका (Act 110, SP-125 … STD / DLX / Qty) + नीचे के नोट
// (Total Profit, GST, Stock EW, Surana To PFT). अब ये सब भी पढ़े जाते हैं.
//
// P&L import (PnlExcelImport) और Excel इंपोर्ट केंद्र (DataImportCenter) — दोनों यही
// code चलाते हैं, ताकि दोनों जगह से एक जैसा डेटा जाए.
// ════════════════════════════════════════════════════════════════════════════
import { api } from './apiConfig';

// ── हमें किन-किन खानों की ज़रूरत है, और Excel में वे किन नामों से हो सकते हैं ──
// नाम मिलाते समय छोटे-बड़े अक्षर, space और spelling की मामूली गलतियाँ नज़रअंदाज़
// होती हैं (आपकी file में "Margine", "Accesory", "Sallery" जैसी spellings हैं).
export const FIELDS = [
  { key:'month',    label:'महीना',            need:true,  match:['month','महीना','mnth'] },
  { key:'vehSale',  label:'गाड़ियाँ बिकीं',    need:false, match:['vehsale','vehiclesale','vehsold','vehsales'] },
  { key:'fin',      label:'Finance वाली',     need:false, match:['fin','finance','financed'] },
  { key:'cash',     label:'Cash वाली',        need:false, match:['cash','cashsale'] },
  // ⚠️ Access ("Accs") = गाड़ी बिक्री पर मिलने वाला Accessories का मुनाफ़ा (आमदनी). यह "Accessory" (ख़रीद / ख़र्च) से बिल्कुल अलग है —
  //    इसलिए Accessory / Accessories नाम वाला कोई भी column यहाँ नहीं आएगा (exclude), वह नीचे "Accessory खरीद" में जाएगा.
  { key:'access',   label:'Access / Accs (मुनाफ़ा)', need:false, match:['accs','access','accsmargin','accessmargin','accsprofit','accessprofit','vehaccs'], exclude:['accessor','accesor','acessor'] },
  { key:'rto',      label:'RTO margin',       need:false, match:['rto','rtomargine','rtomargin'] },
  { key:'ins',      label:'Insurance margin', need:false, match:['insurance','insurancemrgine','insurancemargin','insmargin'] },
  { key:'service',  label:'Service आमदनी',    need:false, match:['service','serviceprice','servicemargin','vehservic'] },
  { key:'ew',       label:'EW (warranty)',    need:false, match:['ew','extendedwarranty','ewmargin'] },
  { key:'gift',     label:'Gift ख़र्च',        need:false, match:['gift','gifts'] },
  { key:'accesory', label:'Accessory खरीद (ख़र्च)', need:false, match:['accesory','accessory','accesorybuy','accessorybuy','accessorybuying','acessories','accessories','accessorypurchase','accesorypurchase','accbuy','accessoryexp'] },
  { key:'rent',     label:'किराया + वेतन',     need:false, match:['rentsallery','rentsalary','rent','sallery','salary','rentsal'] },
  { key:'other',    label:'अन्य ख़र्च',        need:false, match:['otherexpense','other','otherexp','misc'] },
  { key:'parts',    label:'Parts खरीद',       need:false, match:['partspurcs','partspurchase','parts','partsbuy'] },
  { key:'pft',      label:'महीने का लाभ',      need:false, match:['monthwisepft','monthlypft','pft','netprofit','profit'] },
];

export const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const MONTHS = { jan:'Jan', feb:'Feb', mar:'Mar', apr:'Apr', may:'May', jun:'Jun',
                 jul:'Jul', aug:'Aug', sep:'Sep', oct:'Oct', nov:'Nov', dec:'Dec' };

/** "Sep-24" / "Oct-2024" / Excel की तारीख़ — तीनों से महीना+साल निकालो */
export function parseMonth(v) {
  if (v === null || v === undefined || v === '') return null;

  // Excel कभी-कभी तारीख़ को संख्या में रखता है
  if (typeof v === 'number' && v > 20000 && v < 60000) {
    const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000);
    return { m: Object.values(MONTHS)[d.getUTCMonth()], y: d.getUTCFullYear() };
  }
  if (v instanceof Date && !isNaN(v)) {
    // ⚠️ बड़ी गड़बड़ी यहीं थी: Excel की "01-Sep-2024" तारीख़ browser में कभी-कभी
    // "31-Aug-2024 23:5x" बनकर आती है (पुराने भारतीय समय-अंतर की वजह से). तब हर महीना
    // एक पीछे खिसक जाता था — Sep का डेटा Aug में, Oct का Sep में… इसी से app में
    // "Aug 2024" का फ़ालतू महीना बना और जोड़ दोगुना हुआ. 12 घंटे जोड़कर UTC दिन लेने से
    // दोनों हालत में सही महीना मिलता है.
    const d = new Date(v.getTime() + 12 * 3600 * 1000);
    return { m: Object.values(MONTHS)[d.getUTCMonth()], y: d.getUTCFullYear() };
  }

  const s = String(v).trim();
  const mm = s.match(/([A-Za-z]{3,9})[\s\-/,]*(\d{2,4})/);
  if (!mm) return null;
  const m = MONTHS[mm[1].slice(0, 3).toLowerCase()];
  if (!m) return null;
  let y = parseInt(mm[2], 10);
  if (y < 100) y += 2000;                       // "24" → 2024
  if (y < 2000 || y > 2100) return null;
  return { m, y };
}

/** "02 (F)+00(C)= 02" / "30+11=41" / "14" — तीनों से गाड़ियों की गिनती */
export function parseVehCount(v) {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return Math.round(v);
  const s = String(v);
  // "= 41" जैसा जोड़ लिखा हो तो वही लो
  const eq = s.match(/=\s*(\d+)\s*$/);
  if (eq) return parseInt(eq[1], 10);
  // वरना सारे अंक जोड़ दो
  const nums = s.match(/\d+/g);
  if (!nums) return 0;
  return nums.reduce((a, n) => a + parseInt(n, 10), 0);
}

/** "-₹ 24,243.24" / "(1,234)" / 1234.5 — तीनों से संख्या */
export function parseMoney(v) {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  let s = String(v).replace(/[₹,\s]/g, '');
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }   // (123) = -123
  if (s.startsWith('-')) { negative = true; s = s.slice(1); }
  const n = parseFloat(s);
  if (!isFinite(n)) return 0;
  return negative ? -n : n;
}


export const fmtINR = n => {
  const a = Math.abs(n || 0), sg = (n || 0) < 0 ? '-' : '';
  if (a >= 1e5) return `${sg}₹${(a / 1e5).toFixed(2)}L`;
  if (a >= 1e3) return `${sg}₹${(a / 1e3).toFixed(1)}K`;
  return `${sg}₹${Math.round(a)}`;
};

/**
 * header के नामों से अपने आप column पहचानो.
 *
 * ⚠️ पहला तरीक़ा बहुत ढीला था — "Accesory Buy" वाला खाना "Access" column पकड़
 * लेता था और "Month Wise PFT" वाला "Month". इसलिए अब अंक (score) दिए जाते हैं
 * और सबसे ऊँचे अंक वाली जोड़ी पहले तय होती है:
 *    100 = बिल्कुल वही नाम        ("accesorybuy" = "Accesory Buy")
 *     80 = header के अंदर पूरा नाम ("partspurcs" ⊂ "Parts Purcs")
 *     40 = नाम के अंदर header, पर तभी जब header काफ़ी लंबा हो
 */
export const autoMap = (header) => {
  const score = (field, h) => {
    const n = norm(h);
    if (!n) return 0;
    if (field.exclude && field.exclude.some(x => n.includes(x))) return 0;   // इस खाने में नहीं जाना चाहिए
    let best = 0;
    for (const mt of field.match) {
      if (n === mt) best = Math.max(best, 100);
      else if (n.includes(mt)) best = Math.max(best, 80 - (n.length - mt.length));
      else if (mt.includes(n) && n.length >= 6) best = Math.max(best, 40);
    }
    return best;
  };

  // हर (खाना, column) जोड़ी के अंक निकालो
  const pairs = [];
  FIELDS.forEach(f => {
    header.forEach((h, i) => {
      const sc = score(f, h);
      if (sc > 0) pairs.push({ field: f.key, col: i, sc });
    });
  });

  // सबसे पक्की जोड़ी पहले — एक column एक ही खाने को मिलेगा
  pairs.sort((a, b) => b.sc - a.sc);
  const map = {}, usedCols = new Set();
  for (const p of pairs) {
    if (map[p.field] !== undefined || usedCols.has(p.col)) continue;
    map[p.field] = p.col;
    usedCols.add(p.col);
  }
  return map;
};


/** header की पंक्ति: जिसमें "Month" लिखा हो (पहली ही — नीचे वाली तालिका की नहीं) */
export function findHeaderRow(grid) {
  let hr = grid.findIndex(r => (r || []).some(c => norm(c) === 'month'));
  if (hr < 0) hr = grid.findIndex(r => (r || []).filter(c => String(c).trim()).length >= 5);
  return hr < 0 ? 0 : hr;
}

const numOrNull = v => {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = parseMoney(v);
  return isFinite(n) ? n : null;
};
const txt = v => String(v ?? '').replace(/\r/g, '').trim();

/**
 * नीचे वाली तालिका (Summary sheet, पंक्ति ~38):
 *  … | EW | Month | Veh Sale | VEH PRCS | Veh Servic | Parts Purcs | Service Price | Acessories | EW | Margine | Month Wise PFT | Access
 * लौटाता है: { '2024-Sep': { ewQty, vehSaleText, vehPurchase, serviceQty, partsBuy, servicePrice, accBuy, ewCost, ewMargin, accEwPft }, … }
 */
export function parseLowerTable(grid, fromRow = 0) {
  const L = grid.findIndex((r, i) => i > fromRow && (r || []).some(c => norm(c) === 'vehsale') && (r || []).some(c => norm(c) === 'month'));
  if (L < 0) return { byKey: {}, row: -1, lastRow: -1 };
  const h = grid[L];
  const mc = h.findIndex(c => norm(c) === 'month');
  const col = {};
  const after = { vehsale:'vehSaleText', vehprcs:'vehPurchase', vehpurchase:'vehPurchase', vehservic:'serviceQty', vehservice:'serviceQty',
                  partspurcs:'partsBuy', partspurchase:'partsBuy', serviceprice:'servicePrice', acessories:'accBuy', accessories:'accBuy', accesories:'accBuy',
                  ew:'ewCost', margine:'ewMargin', margin:'ewMargin', monthwisepft:'accEwPft' };
  h.forEach((c, i) => {
    const n = norm(c);
    if (i > mc && after[n] && col[after[n]] === undefined) col[after[n]] = i;
  });
  // EW संख्या — Month से बाईं ओर का "EW"
  for (let i = mc - 1; i >= 0; i--) if (norm(h[i]) === 'ew') { col.ewQty = i; break; }

  const byKey = {};
  let lastRow = L;
  for (let j = L + 1; j < grid.length; j++) {
    const r = grid[j] || [];
    const mo = parseMonth(r[mc]);
    if (!mo) continue;
    lastRow = j;
    const g = k => (col[k] !== undefined ? r[col[k]] : '');
    byKey[`${mo.y}-${mo.m}`] = {
      ewQty:       numOrNull(g('ewQty')),
      vehSaleText: txt(g('vehSaleText')),
      vehSaleQty:  g('vehSaleText') === '' ? null : parseVehCount(g('vehSaleText')),
      vehPurchase: numOrNull(g('vehPurchase')),
      serviceQty:  numOrNull(g('serviceQty')),
      partsBuy:    numOrNull(g('partsBuy')),
      servicePrice:numOrNull(g('servicePrice')),
      accBuy:      numOrNull(g('accBuy')),
      ewCost:      numOrNull(g('ewCost')),
      ewMargin:    numOrNull(g('ewMargin')),
      accEwPft:    numOrNull(g('accEwPft')),
    };
  }
  return { byKey, row: L, lastRow, found: Object.keys(col) };
}

/** मॉडल-वार तालिका: S No | Veh | Varient(STD) | (DLX) | Qty  →  [{ model, std, dlx, qty }] + कुल */
export function parseModelTable(grid) {
  const H = grid.findIndex(r => (r || []).some(c => ['varient', 'variant'].includes(norm(c))) && (r || []).some(c => norm(c) === 'qty'));
  if (H < 0) return { models: [], total: null };
  const h = grid[H];
  const vc = h.findIndex(c => norm(c) === 'veh');
  const qc = h.findIndex(c => norm(c) === 'qty');
  const sub = grid[H + 1] || [];
  const sc = sub.findIndex(c => norm(c) === 'std');
  const dc = sub.findIndex(c => norm(c) === 'dlx');
  const models = []; let total = null;
  for (let j = H + 2; j < grid.length; j++) {
    const r = grid[j] || [];
    const name = txt(r[vc]);
    if (!name) continue;
    const rec = { model: name, std: numOrNull(r[sc]) || 0, dlx: numOrNull(r[dc]) || 0, qty: numOrNull(r[qc]) || 0 };
    if (norm(name) === 'total') { total = rec; break; }
    models.push(rec);
  }
  return { models, total };
}

/** नीचे के नोट: "Total Profit  -10755", "GST (Apr+July)  18800" … (लेबल के ठीक दाएँ संख्या) */
export function parseNotes(grid, fromRow) {
  const notes = [];
  for (let j = Math.max(0, fromRow + 1); j < grid.length; j++) {
    const r = grid[j] || [];
    for (let i = 0; i < r.length - 1; i++) {
      const lab = txt(r[i]);
      if (!lab || /^-?[\d.,₹\s]+$/.test(lab) || norm(lab) === 'total') continue;
      const v = r[i + 1];
      if (typeof v === 'number' && isFinite(v)) { notes.push({ label: lab, value: v }); break; }
    }
  }
  return notes;
}

/** ऊपर वाली तालिका → महीने (वही नियम जो पहले PnlExcelImport में था) + DLX/STD का लिखा ब्योरा */
export function buildTopRows(grid, headerRow, mapping) {
  if (mapping.month === undefined) return [];
  const sub = grid[headerRow + 1] || [];
  const dlxC = sub.findIndex(c => norm(c) === 'dlx');
  const stdC = sub.findIndex(c => norm(c) === 'std');
  const out = [];
  for (let i = headerRow + 1; i < grid.length; i++) {
    const row = grid[i] || [];
    // नीचे वाली तालिका शुरू होते ही रुको (वहाँ भी "Month" कॉलम है)
    if (row.some(c => norm(c) === 'vehsale') && row.some(c => norm(c) === 'month')) break;
    const mo = parseMonth(row[mapping.month]);
    if (!mo) continue;                                  // Grand Total जैसी पंक्तियाँ अपने आप छूट जाती हैं
    const g = k => mapping[k] !== undefined ? row[mapping[k]] : '';
    const r = {
      m: mo.m, y: mo.y,
      // गाड़ियों की गिनती: "Veh Sale" हो तो वही, वरना Fin + Cash
      veh: mapping.vehSale !== undefined
        ? parseVehCount(g('vehSale'))
        : parseVehCount(g('fin')) + parseVehCount(g('cash')),
      fin: parseVehCount(g('fin')), cash: parseVehCount(g('cash')),
      access: parseMoney(g('access')), rto: parseMoney(g('rto')), ins: parseMoney(g('ins')),
      service: parseMoney(g('service')), ew: parseMoney(g('ew')),
      gift: parseMoney(g('gift')), accesory: parseMoney(g('accesory')),
      rent: parseMoney(g('rent')), other: parseMoney(g('other')), parts: parseMoney(g('parts')),
      pft: mapping.pft !== undefined ? parseMoney(g('pft')) : '',
      dlxText: dlxC >= 0 ? txt(row[dlxC]) : '',
      stdText: stdC >= 0 ? txt(row[stdC]) : '',
    };
    // pft न मिले तो खुद जोड़ लो (ख़र्च ऋणात्मक मानकर)
    if (r.pft === '' || r.pft === 0) {
      const neg = v => -Math.abs(v);
      r.pft = r.access + r.rto + r.ins + r.service + r.ew +
              neg(r.gift) + neg(r.accesory) + neg(r.rent) + neg(r.other) + neg(r.parts);
    }
    out.push(r);
  }
  return out;
}

/** ऊपर + नीचे की तालिका को महीने से जोड़ो */
export function mergeLower(rows, lower) {
  return rows.map(r => ({ ...r, ...(lower.byKey[`${r.y}-${r.m}`] || {}) }));
}

/** पूरी Summary sheet एक बार में (इंपोर्ट केंद्र के लिए — कोई mapping UI नहीं) */
export function readSummary(XLSX, wb, sheetName) {
  const name = sheetName || wb.SheetNames.find(n => norm(n) === 'summary') || wb.SheetNames.find(n => norm(n).includes('summary'));
  if (!name) return { ok: false, error: 'Summary sheet नहीं मिली' };
  const grid = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '', raw: true });
  return readSummaryGrid(grid, name);
}

export function readSummaryGrid(grid, name = 'Summary', headerRow, mapping) {
  const hr = headerRow ?? findHeaderRow(grid);
  const map = mapping || autoMap(grid[hr] || []);
  const top = buildTopRows(grid, hr, map);
  const lower = parseLowerTable(grid, hr);
  const rows = mergeLower(top, lower);
  const { models, total } = parseModelTable(grid);
  const notes = lower.lastRow >= 0 ? parseNotes(grid, lower.lastRow + 1) : [];
  const keys = rows.map(r => `${r.y}-${r.m}`);
  const dupKeys = keys.filter((k, i) => keys.indexOf(k) !== i);
  // जाँच: Fin+Cash बनाम नीचे की "Veh Sale" — अलग हो तो बताओ
  const vehMismatch = rows.filter(r => r.vehSaleQty != null && r.vehSaleQty !== r.veh).map(r => `${r.m}-${r.y}: ऊपर ${r.veh}, नीचे ${r.vehSaleQty}`);
  return {
    ok: rows.length > 0, sheet: name, rows, headerRow: hr, mapping: map,
    meta: { models, modelTotal: total, notes, lowerFound: lower.row >= 0 },
    dupKeys, vehMismatch,
    sumPft: rows.reduce((t, r) => t + (Number(r.pft) || 0), 0),
    sumVeh: rows.reduce((t, r) => t + (Number(r.veh) || 0), 0),
  };
}

/** server पर सेव: महीने + मॉडल/नोट (meta). removeKeys = Excel में न होने वाले पुराने महीने */
export async function saveSummary(rows, meta, removeKeys = []) {
  const res = await fetch(api('/api/pnl/import'), {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rows }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error || 'P&L import नहीं हुआ');
  let metaSaved = false;
  if (meta) {
    const m = await fetch(api('/api/pnl/meta'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(meta),
    }).catch(() => null);
    metaSaved = !!(m && m.ok);
  }
  const removed = [];
  for (const k of removeKeys) {
    const r = await fetch(api(`/api/pnl/${encodeURIComponent(k)}`), { method: 'DELETE' }).catch(() => null);
    if (r && r.ok) removed.push(k);
  }
  // इस phone पर हाथ से बदले ख़र्च हटाओ — Excel ही असली
  try { localStorage.setItem('vph_expense_overrides', '{}'); } catch { /* ignore */ }
  return { ...out, removed, metaSaved };
}

/** server पर अभी के महीने (Excel में न होने वाले ढूँढने के लिए) */
export async function serverPnlKeys() {
  try {
    const r = await fetch(api('/api/pnl'));
    const d = r.ok ? await r.json() : [];
    return (Array.isArray(d) ? d : []).map(x => x.key || `${x.y}-${x.m}`);
  } catch { return []; }
}
