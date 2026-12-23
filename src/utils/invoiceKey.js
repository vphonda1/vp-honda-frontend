// ════════════════════════════════════════════════════════════════════════════
// utils/invoiceKey.js — एक bill की एक ही पहचान 🆕
//
// पहचान = type + नंबर. गाड़ी का bill #5 और पार्ट्स का bill #5 दो अलग bill हैं.
//   'vehicle' = 🏍️ गाड़ी Tax Invoice   ·   'service' = 🔧 पार्ट्स / सर्विस Tax Invoice
//
// ⚠️ यही नियम backend की utils/billKey.js में भी हैं — दोनों साथ बदलें.
// ════════════════════════════════════════════════════════════════════════════

export const TYPE_LABEL = { vehicle: '🏍️ गाड़ी Tax Invoice', service: '🔧 पार्ट्स / सर्विस Tax Invoice' };

export const invAmount = (i) => Number(i?.totals?.totalAmount || i?.totalAmount || i?.grandTotal || i?.amount || i?.total || 0) || 0;

/** bill की पंक्तियाँ — PDF वाले bill 'items' में रखते हैं, जॉब कार्ड वाले 'parts' में */
export const invItems = (i) => (Array.isArray(i?.items) && i.items.length ? i.items : Array.isArray(i?.parts) ? i.parts : []);

/** 🆕 कितनी पंक्तियाँ. हल्की सूची (/api/invoices?lite=1) में पंक्तियाँ नहीं होतीं, सिर्फ़ गिनती n */
export const itemCount = (i) => invItems(i).length || Number(i?.n) || 0;
/** 🆕 यह bill हल्का है? (parts हैं पर साथ नहीं आए) → पूरा server से लाना है */
export const isLite = (i) => Number(i?.n) > 0 && !invItems(i).length;

export const invType = (i) => {
  const t = String(i?.invoiceType || '').toLowerCase();
  if (t === 'vehicle' || t === 'sales') return 'vehicle';
  if (i?._s === 'g' || i?._src === 'g' || i?.source === 'generated') return 'vehicle';
  if (!itemCount(i) && invAmount(i) >= 50000) return 'vehicle';
  return 'service';
};

/** "005" = "5" · "SMH/25-26 063" = "SMH/25-26 63" */
/** 📅 bill किस दिन गिनें: सर्विस की असली तारीख़ (Record sheet से), नहीं तो bill पर छपी तारीख़ — backend utils/billKey.js countDay() वाला ही नियम */
export const countDay = (i) => i?.svcDate || i?.invoiceDate || '';
export const noKey = (no) => {
  let s = String(no ?? '').toUpperCase().replace(/[\u2013\u2014]/g, '-').replace(/\s+/g, ' ').trim().replace(/^#\s*/, '');
  if (!s) return '';
  if (/^\d+$/.test(s)) return s.replace(/^0+(?=\d)/, '');
  s = s.replace(/\s*([/-])\s*/g, '$1');
  return s.replace(/[\s/-]0*(\d+)$/, ' $1');
};

export const invKey = (i) => {
  const n = noKey(i?.invoiceNumber || i?.invoiceNo);
  return n ? `${invType(i)}:${n}` : `id:${i?._id || i?.id || Math.random()}`;
};

export const isPdfInvoice = (i) => !!i?.importedFrom && !i.isManualEntry && i.importedFrom !== 'Manual Entry';
const isServerId = (v) => /^[0-9a-f]{24}$/i.test(String(v || ''));

/**
 * server की सूची + इस फ़ोन की सूची → एक साफ़ सूची.
 * server मिल गया हो तो वही सच है. इस फ़ोन से सिर्फ़ वही bill जुड़ते हैं जो server तक
 * पहुँचे ही नहीं (net बंद था) — PDF की पुरानी copy या server से हट चुके bill वापस नहीं आते.
 */
const nameKey = (i) => String(i?.customerName || '').toUpperCase().replace(/[^A-Z\u0900-\u097F]/g, '');
export const mergeInvoices = (db, local, dbOk = true) => {
  const seen = new Set(), out = [];
  const sold = new Set((Array.isArray(db) ? db : []).filter(i => invType(i) === 'vehicle').map(nameKey).filter(Boolean));
  const add = (i) => { const k = invKey(i); if (seen.has(k)) return; seen.add(k); out.push(i); };
  (Array.isArray(db) ? db : []).forEach(add);
  (Array.isArray(local) ? local : []).forEach(i => {
    if (!i) return;
    if (dbOk && (isServerId(i._id) || isPdfInvoice(i))) return;
    // पहले Veh Sales पेज से बनी PDF का record सिर्फ़ इस फ़ोन में रहता था (अपना गढ़ा नंबर). उस ग्राहक का
    // असली गाड़ी bill server पर आ चुका है तो इसे दोबारा मत गिनो.
    if (!i.invoiceNumber && i.invoiceNo && sold.has(nameKey(i))) return;
    add(i);
  });
  return out;
};

/** 🆕 ⚡ फ़ोन में server वाले bill की सिर्फ़ मुख्य बातें रहें (पहले हर bill के सारे parts, GST, पता भी रहते थे: 1–2 MB).
    जो bill अभी server तक नहीं पहुँचा, वह पूरा ही रहता है */
const slim = (i) => {
  if (!isServerId(i?._id)) return i;
  const { items, parts, address, engineNo, totals, vehicleDetails, serviceDetails, notes, hsn, __v, updatedAt, invKey, ...o } = i;
  return { ...o, totals: { totalAmount: invAmount(i) }, n: itemCount(i) };
};
/** साफ़ सूची इस फ़ोन में रखो — सिर्फ़ तब लिखो जब कुछ बदला हो (बेवजह लिखना app को धीमा करता है) */
export const cacheInvoices = (list) => {
  try {
    const s = JSON.stringify(list.map(slim));
    if (s !== localStorage.getItem('invoices')) localStorage.setItem('invoices', s);
  } catch { /* जगह भर गई हो तो server वाली सूची काफ़ी है */ }
};

/** "15412-K0N-DO1" = "15412-K0N-D01" — O और 0 एक ही मानो (backend utils/partStock.js जैसा) */
const partKey = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0');
export { partKey };
/** 🧽 धुलाई, मज़दूरी, consumable, free service — इनका stock नहीं होता (backend utils/partStock.js isWork की ही copy) */
export const isWork = (no, name = '') => /^(CON?SU?|COSU|CONSE)|^SERVICE ?CH|^LABOU?R|^WS ?\(|^CHN$/i.test(String(no || '').trim()) || /^(CONSU|CONSE|LABOU?R|WASHING|FREE SERVICE|SERVICE CHARGE|CHN ?CLEAN|CHAIN CLEANING)/i.test(String(name || '').trim());

/** पुराना PDF-parser कभी-कभी "Service KM" (जैसे 7648) को मात्रा समझ लेता था */
export const itemQty = (it) => {
  const q = Number(it?.quantity ?? it?.qty ?? 1) || 0;
  const unit = Number(it?.unitPrice) || 0, tot = Number(it?.total || it?.taxableAmount) || 0;
  if (q > 50 && unit > 0 && tot > 0 && unit * q > tot * 4) return Math.max(1, Math.round(tot / unit));
  return q;
};
