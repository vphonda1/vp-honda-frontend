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
