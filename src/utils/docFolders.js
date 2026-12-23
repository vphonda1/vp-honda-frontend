// ════════════════════════════════════════════════════════════════════════════
// utils/docFolders.js — 📁 कौन-सा काग़ज़ किस ग्राहक के folder में 🆕
// ════════════════════════════════════════════════════════════════════════════
// ⚠️ यही नियम backend की utils/docFolders.js में भी हैं (Dashboard और सहायक की गिनती) — दोनों साथ बदलें.
//   • एक ग्राहक = नाम + मोबाइल. नाम में खाली जगह और छोटे-बड़े अक्षर का फ़र्क़ नहीं.
//   • नाम वही और कोई एक मोबाइल मिल जाए ("98… / 97…" और "98…") → एक ही folder. पहले दो बनते थे.
//   • बिना मोबाइल वाला काग़ज़, और उस नाम का एक ही ग्राहक हो → उसी के folder में.
//   • एक नाम के दो अलग मोबाइल = दो अलग ग्राहक.
// ════════════════════════════════════════════════════════════════════════════
export const NEED = {
  ins: ['vp_tax_invoice', 'aadhar', 'pan', 'chassis_trace'],
  rto: ['su_tax_invoice', 'insurance', 'aadhar', 'pan', 'chassis_trace', 'chassis_photo'],
  su:  ['challan', 'aadhar', 'pan', 'chassis_trace'],
};
const nameKey = n => (n || 'unknown').toString().trim().toLowerCase().replace(/\s+/g, '');
export const folderKey = (name, phone) => { const p = (phone || '').toString().replace(/\D/g, ''); return p ? `${nameKey(name)}_${p}` : nameKey(name); };
export const numsOf = phone => {
  const t = String(phone || ''), runs = (t.match(/\d+/g) || []).filter(x => x.length >= 10).map(x => x.slice(-10));
  if (runs.length) return [...new Set(runs)];
  const all = t.replace(/\D/g, ''); return all.length >= 10 ? [all.slice(-10)] : [];
};
const at = d => +new Date(d?.savedAt || d?.createdAt || 0) || 0;

/** docs → { folderKey: { name, phone, docs, keys, date, … } }. keys = पहले जो अलग-अलग folder बनते, उनकी चाबियाँ (भेजने का रिकॉर्ड उन्हीं पर है) */
export function buildFolders(docs) {
  const raw = new Map(), byName = new Map();
  for (const d of docs) {
    const k = folderKey(d.customerName, d.customerPhone); let f = raw.get(k);
    if (!f) { raw.set(k, f = { k, phone: d.customerPhone || '', nums: numsOf(d.customerPhone), docs: [] }); const n = nameKey(d.customerName); byName.set(n, [...(byName.get(n) || []), f]); }
    f.docs.push(d);
  }
  const out = {};
  for (const l of byName.values()) {
    const sets = [];
    for (const f of l.filter(x => x.nums.length)) {
      const hit = sets.filter(s => f.nums.some(n => s.nums.has(n))), s = { nums: new Set(f.nums), l: [f] };
      hit.forEach(h => { h.nums.forEach(n => s.nums.add(n)); s.l.push(...h.l); sets.splice(sets.indexOf(h), 1); }); sets.push(s);
    }
    const bare = l.filter(x => !x.nums.length);
    if (sets.length === 1) sets[0].l.push(...bare); else bare.forEach(f => sets.push({ l: [f] }));
    for (const s of sets) {
      const main = [...s.l].sort((a, b) => b.nums.length - a.nums.length || b.docs.length - a.docs.length)[0], all = s.l.flatMap(f => f.docs).sort((a, b) => at(b) - at(a));
      const pick = k => { const d = all.find(x => String(x[k] || '').trim()); return d ? d[k] : ''; }, has = new Set(all.map(d => d.docType));
      const ready = Object.fromEntries(Object.entries(NEED).map(([k, need]) => [k, need.filter(x => has.has(x)).length]));
      out[main.k] = { key: main.k, keys: s.l.map(f => f.k), name: all[0].customerName || 'नाम नहीं', phone: main.phone, docs: all, date: all[0].savedAt || all[0].createdAt, has, ready,
        nomineeName: pick('nomineeName'), hypothecation: pick('hypothecation'), aadharNo: pick('aadharNo'), vehicleModel: pick('vehicleModel'), chassisNo: pick('chassisNo') };
    }
  }
  return out;
}

/** खोज: नाम, मोबाइल, चेसिस, गाड़ी, आधार, बैंक */
export const matches = (f, q) => {
  const t = q.trim().toLowerCase(), k = t.replace(/[^a-z0-9\u0900-\u097f]/g, ''); if (!t) return true;
  const digits = t.replace(/[\s/+-]/g, '');
  return String(f.name || '').toLowerCase().includes(t) || (k.length > 1 && nameKey(f.name).includes(k)) || (/^\d{3,}$/.test(digits) && [f.phone, f.aadharNo, f.chassisNo].some(v => String(v || '').replace(/[\s/-]/g, '').includes(digits)))
    || (k.length > 2 && [f.chassisNo, f.vehicleModel, f.hypothecation].some(v => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '').includes(k)));
};

/** काग़ज़ की आख़िरी तारीख़ का हाल → null | { st:'ok'|'soon'|'over'|'typo', left, fix }
 *  typo = साल ग़लत: policy गाड़ी बिकने के 300 दिन के अंदर (या अपलोड के दिन तक) ख़त्म हो ही नहीं सकती. fix = सही साल वाली तारीख़.
 *  sold = गाड़ी बिकने का दिन (मालूम हो तो). expiryOff = याद बंद की, expiryOk = "यही तारीख़ सही है" */
const DAY = 864e5, isDay = s => /^\d{4}-\d\d-\d\d$/.test(s);
export function expiryOf(d, T, sold = '') {
  const e = String(d?.expiryDate || '').slice(0, 10); if (!isDay(e) || Number.isNaN(Date.parse(e)) || d.expiryOff) return null;
  const left = Math.round((Date.parse(e) - Date.parse(T)) / DAY), up = String(d.savedAt || '').slice(0, 10), from = isDay(sold) ? Date.parse(sold) + 300 * DAY : isDay(up) ? Date.parse(up) + 7 * DAY : 0;
  if (d.docType === 'insurance' && !d.expiryOk && left <= 30 && from && Date.parse(e) < from) {
    let y = +e.slice(0, 4), md = e.slice(4) === '-02-29' ? '-02-28' : e.slice(4); do y++; while (Date.parse(`${y}${md}`) < from || (Date.parse(`${y}${md}`) - Date.parse(isDay(up) ? up : T)) / DAY < 200); return { st: 'typo', left, fix: `${y}${md}` };
  }
  return { st: left < 0 ? 'over' : left <= 30 ? 'soon' : 'ok', left };
}

// ── सिर्फ़ पन्ने के लिए (backend में नहीं) ─────────────────────────────────────────
/** [चाबी, नाम, चिह्न, छोटा नाम]. नाम वही जो पहले से record में हैं (भेजी file का नाम भी इन्हीं से बनता है) */
export const DOC_TYPES = [
  ['aadhar', 'Aadhar Card', '🪪', 'आधार'], ['pan', 'PAN Card', '💳', 'PAN'], ['vp_tax_invoice', 'VP Tax Invoice', '🧾', 'VP बिल'], ['su_tax_invoice', 'SU Tax Invoice', '🧾', 'SU बिल'], ['challan', 'Challan / MRC', '📜', 'Challan / MRC'],
  ['chassis_trace', 'Chassis Trace (Engine+Chassis No)', '📋', 'Chassis Trace'], ['chassis_photo', 'Chassis Photo', '🔢', 'Chassis फ़ोटो'], ['chassis_video', 'Chassis Video', '🎥', 'Chassis वीडियो'], ['insurance', 'Insurance Policy', '🛡️', 'बीमा policy'], ['rc', 'RC Book', '📄', 'RC'], ['rto_form', 'RTO Form', '🚗', 'RTO फ़ॉर्म'],
  ['delivery_photo', 'Delivery Photo', '📸', 'Delivery फ़ोटो'], ['customer_photo', 'Customer Photo', '👤', 'ग्राहक की फ़ोटो'], ['signature', 'Customer Signature', '✍️', 'हस्ताक्षर'], ['bank_passbook', 'Bank Passbook', '🏦', 'Passbook'], ['voter_id', 'Voter ID', '🗳️', 'Voter ID'],
  ['battery_photo', 'Battery Photo', '🔋', 'Battery फ़ोटो'], ['old_rc', 'Old RC Card', '🪪', 'पुरानी RC'], ['old_noc', 'Old Bike NOC', '📑', 'पुरानी NOC'], ['intimation', 'Intimation', '📝', 'Intimation'], ['other', 'Other Document', '📁', 'दूसरा काग़ज़'],
].map(([key, label, icon, hi]) => ({ key, label, icon, hi }));
export const typeInfo = k => DOC_TYPES.find(t => t.key === k) || { key: k, label: k || 'Document', icon: '📄', hi: k || 'काग़ज़' };
/** एक गाड़ी के सारे ज़रूरी काग़ज़, जिस क्रम में माँगे जाते हैं */
export const MUST = ['aadhar', 'pan', 'vp_tax_invoice', 'chassis_trace', 'challan', 'su_tax_invoice', 'chassis_photo', 'insurance'];

const tail6 = v => { const d = String(v || '').replace(/\D/g, ''); return d.length >= 6 ? d.slice(-6) : ''; };
/** हर folder किस बिक्री का है → { byKey: { folderKey: ग्राहक }, none: [ग्राहक जिनका folder ही नहीं] } */
export function linkCustomers(folders, customers) {
  const ch = new Map(), ph = new Map(), byKey = {}, used = new Set(), add = (m, k, c) => k && m.set(k, [...(m.get(k) || []), c]);
  for (const c of customers) { add(ch, tail6(c.chassisNo || c.linkedVehicle?.chassisNo || c.linkedVehicle?.frameNo), c); numsOf(c.phone || c.mobileNo).forEach(n => add(ph, n, c)); }
  for (const [k, f] of Object.entries(folders)) {
    const nm = nameKey(f.name), same = c => nameKey(c.customerName || c.name) === nm, l = numsOf(f.phone).flatMap(n => ph.get(n) || []), byCh = [...new Set(f.docs.map(d => tail6(d.chassisNo)))].filter(Boolean).flatMap(t => ch.get(t) || []);
    const hit = byCh.find(same) || l.find(same) || byCh[0] || l[0]; if (hit) byKey[k] = hit;
    l.filter(same).concat(byCh, hit ? [hit] : []).forEach(c => used.add(c));
  }
  return { byKey, none: customers.filter(c => !used.has(c) && String(c.customerName || c.name || '').trim() && (c.invoiceDate || c.chassisNo)) };
}
