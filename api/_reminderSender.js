// ════════════════════════════════════════════════════════════════════════════
// api/_reminderSender.js — 🔔 रिमाइंडर भेजने वाला एक ही इंजन 🆕
//
// नियम (किसका, कब due)  → src/utils/reminderEngine.js  (Reminders पेज वाले ही)
// भेजना                 → यह file. दो जगह से चलती है, database एक ही है:
//     1. Vercel Cron  (api/send-reminders.js)            — मुख्य रास्ता
//     2. Render       (utils/reminderSender.js, इसी की copy) — Vercel चूके तो यही भेजता है
//   दोनों पहले database में "यह slot मैंने लिया" लिखते हैं — इसलिए दोहरी notification नहीं.
//
// पक्कापन:
//   • हर रिमाइंडर × हर पड़ाव की चिट्ठी `reminderpushes` में — एक बार गई तो दोबारा नहीं
//   • किसी को भी न पहुँची → चिट्ठी मिटती है, अगली बार फिर कोशिश
//   • कोई slot छूटा → अगला slot उसका काम भी करता है
//   • आज / कल due वाले हमेशा पहले; पुराने overdue उनकी जगह नहीं घेरते
//   • काम छोड़ चुके स्टाफ़ के फ़ोन पर कुछ नहीं जाता
//   🆕 किसे क्या: सुबह एक सूचना सबको → दबाने पर उस आदमी के आज के पूरे काम और PDF (/reminders?v=day, backend utils/dayPlan.js)
//      एक-एक ग्राहक वाले रिमाइंडर सिर्फ़ चुने हुए फ़ोन पर (singleIds: सेटिंग, नहीं तो प्रिया, नहीं तो रिसेप्शन). किसी को सौंपा काम उसी के फ़ोन पर
// (नाम "_" से शुरू है — Vercel इसे अलग API नहीं बनाता)
// ════════════════════════════════════════════════════════════════════════════
import { buildReminders, ladderRung, istDay } from '../src/utils/reminderEngine.js';
import { buildBook, bookToMap, partsNeed } from '../src/utils/serviceBook.js';
export { linkRecords } from '../src/utils/serviceBook.js';                     // backend utils/billDates.js के लिए

const DAY = 86400000;
// ⏰ vercel.json के crons से मेल खाते हैं (IST)
export const SLOTS = [
  { n: 8, at: '08:30', types: [],                    label: '📄 आज के काम की PDF, सबको' },      // 🆕
  { n: 1, at: '10:00', types: ['service'],           label: '🔧 सर्विस' },
  { n: 2, at: '11:00', types: ['payment'],           label: '💳 पैसे' },
  { n: 3, at: '12:00', types: ['insurance-renewal'], label: '🛡️ Insurance' },
  { n: 4, at: '14:00', types: ['payment'],           label: '💳 पैसे' },
  { n: 5, at: '15:00', types: ['service'],           label: '🔧 सर्विस' },
  { n: 6, at: '16:00', types: ['insurance-renewal'], label: '🛡️ Insurance' },
  { n: 7, at: '17:00', types: ['insurance'],         label: '🚗 RTO' },
];
const LAST_TIME = '20:30';           // इसके बाद किसी को परेशान नहीं करते
const MAX_EACH = 6, MAX_OLD = 2;     // एक slot में ज़्यादा से ज़्यादा, और उनमें पुराने overdue
const ANY_SLOT = ['manual', 'followup', 'booking'];

const istHM = ms => new Date(ms + 330 * 60000).toISOString().slice(11, 16);
const digits = p => String(p || '').replace(/\D/g, '').slice(-10);
const money = n => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
const num = ds => Math.round(Date.parse(`${ds}T00:00:00Z`) / DAY);
const isDup = e => e?.code === 11000 || /E11000/.test(e?.message || '');

// RTO: insurance + 3 दिन से रोज़ (4,3,2,1,0 दिन बाक़ी); बाक़ी सब सीढ़ी से
const rungOf = r => {
  const d = r.daysRemaining;
  if (r.type === 'insurance' && d !== null && d >= 0) return d <= 4 ? d : null;
  if (r.type === 'insurance-renewal' && d !== null && d > 7) return d <= 15 ? 15 : d <= 30 ? 30 : null;      // 🆕 बीमा: 30 और 15 दिन पहले भी
  return ladderRung(d);
};
const keyOf = r => `${r.id}@${rungOf(r)}@${istDay(r.dueDate) || 'x'}`;

const F = l => Object.fromEntries(l.split(' ').map(k => [k, 1]));
/** 📒 database → हर गाड़ी का पन्ना (utils/serviceBook.js). Reminders पेज, notification और सहायक — तीनों यहीं से */
export async function readBook(db, today) {
  const all = async (name, q = {}, projection) => { try { return await db.collection(name).find(q, projection ? { projection } : undefined).toArray(); } catch { return []; } };
  const [sd, customers, rto, invoices, records, parts, shop] = await Promise.all([
    db.collection('servicedatas').find({}).toArray(),              // यह न मिले तो error ऊपर जाए (slot दोबारा चलेगा)
    all('customers', {}, F('customerName name phone mobileNo registrationNo regNo vehicleModel chassisNo invoiceDate insDate')),
    all('rtorecords', {}, F('name phone model regNo rtoDate insDate saleDate doneInApp chassisNo customerId')),
    all('invoices', { invoiceType: { $ne: 'vehicle' } }, F('invoiceType invoiceNumber invoiceDate customerName customerPhone vehicle regNo frameNo serviceKm serviceNumber serviceType serviceDetails.service serviceDetails.serviceKm serviceDetails.serviceType vehicleDetails.name vehicleDetails.regNo vehicleDetails.chassisNo items.partNo items.description items.quantity items.qty parts.partNo parts.description parts.quantity')),
    all('servicerecords', {}),
    all('parts', {}, F('partNumber partNo aliases stock')),
    all('shopsettings', { key: 'main' }, { service: 1 }),          // ⚙️ सर्विस कितने दिन / KM पर
  ]);
  return buildBook({ sd, customers, rto, invoices, records, parts, gaps: shop[0]?.service }, today);
}

/** सारे रिमाइंडर (पूरे हुए और टाले हुए भी) + 🔩 आने वाली सर्विस के parts */
export async function listAll(db, today) {
  const all = async (name, q = {}, projection) => { try { return await db.collection(name).find(q, projection ? { projection } : undefined).toArray(); } catch { return []; } };
  const [book, manual, leads, fus, trackers, bookings, quotes, sold] = await Promise.all([
    readBook(db, today),
    all('reminders', { status: { $ne: 'cancelled' } }),
    all('visitors', { nextFollowUp: { $nin: ['', null] } }),
    all('followups', {}, F('reminderId date status note nextCallDate by')),
    all('paymenttrackers', { status: 'active' }, F('customerId customerName customerPhone vehicleModel regNo type status pendingAmount dueDate source sdKey entries.amount notes emiAmount totalEmis startDate financer')),
    all('appointments', { date: { $gte: new Date((num(today) - 3) * DAY).toISOString().slice(0, 10) } }),
    all('quotations', {}, F('quotationNo customerName mobile phone model vehicleModel date createdAt status followupDate followUpDates finalAmount total')),      // 🆕 📋
    all('customers', { invoiceDate: { $gte: new Date((num(today) - 120) * DAY).toISOString().slice(0, 10) } }, F('phone invoiceDate')),
  ]);
  const bought = {}; for (const c of sold) for (const p of String(c.phone || '').match(/\d{10}/g) || []) if (!(bought[p] > c.invoiceDate)) bought[p] = String(c.invoiceDate).slice(0, 10);
  const map = bookToMap(book), log = {};
  // गाड़ी नंबर आने पर चाबी बदलती है — पुरानी चाबी वाली call की याद नई पर दिखे
  const now = new Map(Object.values(map).flatMap(r => (r.olds || []).map(k => [k, r.regNo])));
  [...fus].sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach(f => {
    let id = String(f.reminderId || ''); const m = /^([a-z]+(?:-(?:\d+(?:st|nd|rd|th)|next))?-)(.+)$/.exec(id); if (m && now.has(m[2])) id = m[1] + now.get(m[2]);
    (log[id] ||= []).push({ date: f.date, status: f.status, note: f.note, nextCallDate: f.nextCallDate, by: f.by });
  });
  const since = Date.now() - 45 * DAY, mine = manual.filter(m => m.status !== 'completed' || !m.completedAt || +new Date(m.completedAt) > since);       // पूरे हुए सिर्फ़ डेढ़ महीने के
  const { reminders } = buildReminders(map, [], log, mine, leads, today, { book: true, trackers, bookings, quotes, bought });
  return { reminders, log, map, need: partsNeed(reminders) };
}

/** अभी चालू, भेजने लायक रिमाइंडर */
export async function collect(db, today) {
  const { reminders } = await listAll(db, today);
  return reminders.filter(r => !r.closed && !r.snoozed && r.notifiable && r.daysRemaining !== null);
}

export function countsOf(live) {
  const c = { today: 0, tomorrow: 0, overdue: 0, week: 0 };
  live.forEach(r => { const d = r.daysRemaining; if (d < 0) c.overdue++; else if (d === 0) c.today++; else if (d === 1) c.tomorrow++; else if (d <= 7) c.week++; });
  return c;
}

/** चालू फ़ोन — काम छोड़ चुके स्टाफ़ के फ़ोन हटाकर */
export async function activeSubs(db) {
  const col = db.collection('pushsubscriptions');
  let subs = (await col.find({}).toArray()).filter(s => s.endpoint && s.keys?.p256dh && s.keys?.auth);
  try {
    const staff = await db.collection('staffs').find({}, { projection: { staffId: 1, active: 1 } }).toArray();
    const on = new Set(staff.filter(s => s.active !== false).map(s => String(s.staffId)));
    const off = new Set(staff.filter(s => s.active === false).map(s => String(s.staffId)).filter(x => !on.has(x)));
    const gone = subs.filter(s => s.userId && off.has(String(s.userId)));
    if (gone.length) {
      await col.deleteMany({ endpoint: { $in: gone.map(s => s.endpoint) } });
      subs = subs.filter(s => !gone.includes(s));
    }
  } catch { /* staff सूची न मिले तो भी रिमाइंडर न रुके */ }
  return subs;
}

/** 🆕 एक-एक रिमाइंडर किसके फ़ोन पर: मालिक की सेटिंग (shopsettings.remind.single), नहीं तो प्रिया, नहीं तो रिसेप्शन वाले. कोई न मिले तो [] = सबको */
export function singleIds(staff = [], shop = null) {
  const on = staff.filter(s => s.active !== false).map(s => ({ id: String(s.staffId ?? s._id), name: String(s.name || ''), pos: String(s.position || '') })), set = (Array.isArray(shop?.remind?.single) ? shop.remind.single : []).map(String).filter(id => id === 'admin-1' || on.some(s => s.id === id));
  if (set.length) return set;
  const byName = on.filter(s => /\bpr(i|ee)?ya\b|प्रिया|प्रीया/i.test(s.name)); return (byName.length ? byName : on.filter(s => /recep|front|रिसेप/i.test(s.pos))).map(s => s.id);
}
async function singles(db) {
  try { const [staff, shop] = await Promise.all([db.collection('staffs').find({}, { projection: { staffId: 1, name: 1, position: 1, active: 1 } }).toArray(), db.collection('shopsettings').find({ key: 'main' }, { projection: { remind: 1 } }).toArray()]); const ids = singleIds(staff, shop[0]); return { ids, names: ids.map(id => (id === 'admin-1' ? 'मालिक' : staff.find(s => String(s.staffId ?? s._id) === id)?.name || id)) }; } catch { return { ids: [], names: [] }; }
}
/** 📄 सुबह वाली सूचना: सबको एक ही, दबाने पर हर एक को अपने काम */
const dayPush = (live, need, today) => {
  const c = countsOf(live), by = t => live.filter(r => r.daysRemaining <= 1 && t.includes(r.type)).length;
  const parts = [['🔧 सर्विस', ['service']], ['💳 पैसे', ['payment']], ['🛡️ बीमा', ['insurance-renewal']], ['🚗 RTO', ['insurance']], ['📞 call/काम', ANY_SLOT]].map(([l, t]) => [l, by(t)]).filter(x => x[1]).map(([l, n]) => `${l} ${n}`).concat(need?.short ? [`🔩 ${need.short} parts कम`] : []).join(' · ');
  return { n: c.today + c.tomorrow + c.overdue, data: { title: '📄 आज के आपके काम, PDF तैयार है', body: `📅 आज ${c.today} · ⏰ कल ${c.tomorrow} · 🚨 निकल चुके ${c.overdue}\n${parts}\nदबाएँ, आपकी पूरी सूची खुलेगी।`, url: '/reminders?v=day', tag: `vph-day-${today}` } };
};
/** मालिक का बटन: अभी सबको भेजो */
export async function sendDay(db, webpush, today) { const [subs, L] = await Promise.all([activeSubs(db), listAll(db, today)]), live = L.reminders.filter(r => !r.closed && !r.snoozed && r.notifiable && r.daysRemaining !== null); if (!subs.length) return { sent: 0, devices: 0 }; return { ...(await pushTo(db, webpush, subs, { ...dayPush(live, L.need, today).data, tag: `vph-day-${today}-${Date.now()}` })), devices: subs.length }; }

/** एक notification → कई फ़ोन, साथ-साथ. urgency high: फ़ोन सोया हो तब भी तुरंत */
export async function pushTo(db, webpush, subs, data) {
  const payload = JSON.stringify({ icon: '/icons/icon-192x192.png', badge: '/icons/icon-96x96.png', ...data });
  const res = await Promise.allSettled(subs.map(s =>
    webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, { TTL: 12 * 3600, urgency: 'high', timeout: 10000 })));
  const out = { sent: 0, fail: {} }, dead = [];
  res.forEach((r, i) => {
    if (r.status === 'fulfilled') { out.sent++; return; }
    const code = String(r.reason?.statusCode || 'network');
    out.fail[code] = (out.fail[code] || 0) + 1;
    if (code === '404' || code === '410') dead.push(subs[i].endpoint);
  });
  if (dead.length) await db.collection('pushsubscriptions').deleteMany({ endpoint: { $in: dead } }).catch(() => {});
  return out;
}

const score = r => {
  const d = r.daysRemaining, mine = ANY_SLOT.includes(r.type) || r.source === 'manual';
  if (d === 0) return 0;
  if (mine && d < 0) return 1;
  if (d === 1) return 2;
  if (r.type === 'insurance') return 3;
  if (d > 1 && d <= 3) return 4;
  if (d < 0 && d >= -7) return 5;
  if (d > 3) return 6;
  return 7;                                             // पुराना overdue
};
function textOf(r, extra) {
  const d = r.daysRemaining, ph = digits(r.customerPhone);
  const when = d === 0 ? (r.type.startsWith('insurance') ? '🔴 आज आख़िरी दिन!' : '📅 आज है') : d === 1 ? '⏰ कल है' : d > 1 ? `⏰ ${d} दिन बाक़ी`
    : r.need === 'ins' ? `🚨 बिके ${1 - d} दिन, बीमा नहीं हुआ`
    : r.type === 'insurance' ? `🚨 ${-d} दिन से पेनल्टी लग रही` : `🚨 ${-d} दिन ऊपर हो गए`;
  const same = r.source === 'manual' && r.customerName === r.title;
  return {
    title: same ? r.title : `${r.customerName} — ${r.title}`,
    body: [when + (r.amount ? ` · ${money(r.amount)}` : '') + (r.type === 'service' && r.dueKm ? ` · ${Number(r.dueKm).toLocaleString('en-IN')} KM` : ''), [r.vehicle && `🏍 ${r.vehicle}`, ph && `📞 ${ph}`].filter(Boolean).join(' · '), extra ? `➕ इनके ${extra} और काम बाक़ी` : ''].filter(Boolean).join('\n'),
    url: r.url || `/reminders?rid=${encodeURIComponent(r.id)}&focus=${encodeURIComponent(r.customerName)}&phone=${ph}&type=${r.type}`,
    tag: `vph-${r.id}`, type: r.type,
  };
}

let indexed = false;
async function ensureIndexes(db) {
  if (indexed) return;
  indexed = true;                                        // पुरानी चिट्ठियाँ अपने-आप मिटें — storage न भरे
  await db.collection('reminderpushes').createIndex({ at: 1 }, { expireAfterSeconds: 120 * 86400 }).catch(() => {});
  await db.collection('reminderruns').createIndex({ at: 1 }, { expireAfterSeconds: 15 * 86400 }).catch(() => {});
}

/**
 * जो slot हो चुके पर चले नहीं, वे चलाओ.
 * @param slot   Vercel Cron का slot (1–8); न दें तो सिर्फ़ छूटे हुए
 * @param source 'vercel' | 'render'
 */
export async function runReminders(db, webpush, { slot = null, source = 'vercel', note = '', now = Date.now() } = {}) {
  const today = istDay(new Date(now)), hm = istHM(now);
  if (hm > LAST_TIME) return { ok: true, mode: 'too-late' };
  const due = SLOTS.filter(s => (s.n === Number(slot) ? s.at <= hm : istHM(now - 5 * 60000) >= s.at && s.at <= hm));
  if (!due.length) return { ok: true, mode: 'nothing-now' };

  await ensureIndexes(db);
  const runs = db.collection('reminderruns'), sentCol = db.collection('reminderpushes');
  const claim = async (col, _id, extra = {}) => { try { await col.insertOne({ _id, at: new Date(now), ...extra }); return true; } catch (e) { if (isDup(e)) return false; throw e; } };

  const mine = [];
  for (const s of due) if (await claim(runs, `${today}#${s.n}`, { day: today, slot: s.n, source, v: 2, ...(note ? { note } : {}) })) mine.push(s);
  if (!mine.length) return { ok: true, mode: 'already-done' };
  const ids = mine.map(s => `${today}#${s.n}`);

  try {
    const [subs, L, one] = await Promise.all([activeSubs(db), listAll(db, today), singles(db)]), live = L.reminders.filter(r => !r.closed && !r.snoozed && r.notifiable && r.daysRemaining !== null);
    const single = one.ids.length ? subs.filter(s => one.ids.includes(String(s.userId || ''))) : subs;
    const save = async (x) => { await runs.updateMany({ _id: { $in: ids } }, { $set: x }).catch(() => {}); return { ok: true, slots: mine.map(s => s.n), ...x }; };
    if (!subs.length) return save({ mode: 'no-devices', devices: 0, sent: 0, count: 0 });

    const total = { sent: 0, fail: {}, count: 0 };
    const add = r => { total.sent += r.sent; Object.entries(r.fail).forEach(([k, v]) => { total.fail[k] = (total.fail[k] || 0) + v; }); };

    // 1️⃣ दिन में एक बार, सबको — पूरे दिन के काम की PDF
    const D = dayPush(live, L.need, today);
    if (D.n > 0 && await claim(runs, `${today}#सार`, { day: today })) {
      const r = await pushTo(db, webpush, subs, D.data);
      add(r); total.count++;
      if (!r.sent) await runs.deleteOne({ _id: `${today}#सार` }).catch(() => {});
    }

    // 2️⃣ एक-एक रिमाइंडर — जो इस पड़ाव पर अभी तक नहीं गया. सुबह की PDF वाले समय पर नहीं
    if (mine.every(s => !s.types.length)) return await save({ mode: 'sent', devices: subs.length, sent: total.sent, count: total.count, ...(Object.keys(total.fail).length ? { fail: total.fail } : {}) });
    const types = new Set(mine.flatMap(s => s.types));
    const cand = live.filter(r => rungOf(r) !== null && (types.has(r.type) || ANY_SLOT.includes(r.type) || r.source === 'manual' || r.daysRemaining === 0 || r.daysRemaining === 1));
    const gone = new Set((await sentCol.find({ _id: { $in: cand.map(keyOf) } }).toArray()).map(x => x._id));
    const fresh = cand.filter(r => !gone.has(keyOf(r)))
      .sort((a, b) => score(a) - score(b) || (b.amount || 0) - (a.amount || 0) || b.daysRemaining - a.daysRemaining);
    const people = new Map();                            // एक ग्राहक = एक notification (हाथ से जोड़े काम अलग)
    for (const r of fresh) {
      const k = r.source === 'manual' ? r.id : (digits(r.customerPhone) || `${r.customerName}|${r.regNo}`);
      if (people.has(k)) people.get(k).extra++; else people.set(k, { r, extra: 0 });
    }
    let old = 0;
    const picks = [...people.values()].filter(({ r }) => score(r) < 7 || old++ < MAX_OLD).slice(0, MAX_EACH);
    await Promise.all(picks.map(async ({ r, extra }) => {
      const k = keyOf(r), own = r.assignedTo ? subs.filter(s => String(s.userId || '') === String(r.assignedTo)) : [];
      if (!own.length && !single.length) return;                                 // जिसे जाना है उसका फ़ोन जुड़ा नहीं → चिट्ठी न काटो, जुड़ते ही जाएगी
      if (!(await claim(sentCol, k))) return;
      const out = await pushTo(db, webpush, own.length ? own : single, textOf(r, extra)).catch(() => ({ sent: 0, fail: { error: 1 } }));
      add(out); total.count++;
      if (!out.sent) await sentCol.deleteOne({ _id: k }).catch(() => {});      // किसी को नहीं पहुँची → फिर कोशिश होगी
    }));
    return await save({ mode: 'sent', devices: subs.length, sent: total.sent, count: total.count, waiting: Math.max(0, people.size - picks.length), ...(one.ids.length && !single.length ? { noPhone: one.names.join(', ') } : {}), ...(Object.keys(total.fail).length ? { fail: total.fail } : {}) });
  } catch (e) {
    await runs.deleteMany({ _id: { $in: ids } }).catch(() => {});                // अधूरा रहा → slot फिर खुला
    throw e;
  }
}

/** पेज के लिए हालत — किसी ग्राहक का नाम/नंबर नहीं */
export async function statusOf(db, deviceId = '', now = Date.now()) {
  const today = istDay(new Date(now)), hm = istHM(now);
  const [subs, runs, live, one] = await Promise.all([
    db.collection('pushsubscriptions').find({}, { projection: { deviceId: 1, userName: 1, userId: 1 } }).toArray(),
    db.collection('reminderruns').find({}).sort({ at: -1 }).limit(30).toArray(),
    collect(db, today), singles(db),
  ]);
  const byUser = {};
  subs.forEach(s => { const k = s.userName || 'बिना नाम'; byUser[k] = (byUser[k] || 0) + 1; });
  const list = runs.filter(r => r.slot);
  const last = list.find(r => r.sent > 0);
  return {
    ok: true, today, devices: subs.length, byUser, thisDevice: !!deviceId && subs.some(s => s.deviceId === deviceId), counts: countsOf(live), single: one.ids.map((id, i) => ({ id, name: one.names[i], on: subs.some(s => String(s.userId || '') === id) })),
    slots: SLOTS.map(s => { const r = list.find(x => x.day === today && x.slot === s.n);
      return { n: s.n, at: s.at, label: s.label, state: r ? 'done' : hm > LAST_TIME ? (s.at <= hm ? 'missed' : 'later') : s.at <= hm ? 'pending' : 'later', sent: r?.sent || 0, count: r?.count || 0, source: r?.source || '', v: r?.v || 0, fail: r?.fail || null }; }),
    lastSentAt: last?.at || null,
    vercelDbError: list.slice(0, 7).some(r => r.note === 'vercel-db') && !list.slice(0, 7).some(r => r.source === 'vercel'),
  };
}
