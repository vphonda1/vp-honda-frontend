// ════════════════════════════════════════════════════════════════════════════
// reminderEngine.js — reminder बनाने का एकमात्र नियम-सेट
// ════════════════════════════════════════════════════════════════════════════
// पहले app में reminder बनाने के **तीन अलग-अलग** engine चल रहे थे और तीनों के
// नियम अलग थे:
//
//   1. RemindersPage.jsx          — 1st/2nd…7th Service, 120 दिन के अंतर पर
//   2. notificationScheduler.js   — Honda "Free Service" (1,6,12,18,24 महीने)
//                                    *और साथ में* 120-दिन वाला schedule भी
//   3. api/send-reminders.js      — अपना तीसरा version
//
// इसीलिए phone पर एक ही ग्राहक की "2nd Service" और "2nd Free Service" दोनों
// की notification आ जाती थी, और page पर दिखने वाली गिनती notification से
// मेल नहीं खाती थी.
//
// अब तीनों यही एक file इस्तेमाल करते हैं. नियम बदलना हो तो सिर्फ़ यहाँ बदलें.
// ════════════════════════════════════════════════════════════════════════════

import { consolidateServiceData, dedupeReminders, normKey, isRealRegNo } from './vehicleIdentity.js';   // .js ज़रूरी — Vercel function भी यही file पढ़ता है

const DAY = 86400000;

// ── 🇮🇳 भारत की तारीख़ — फ़ोन हो या server (UTC), दिन एक ही निकले ──────────────
const pad2 = n => String(n).padStart(2, '0');
/** कोई भी तारीख़ → 'YYYY-MM-DD' (IST). ग़लत हो तो '' */
export function istDay(v) {
  if (!v) return '';
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = v instanceof Date ? v : new Date(v);
  return isNaN(d) ? '' : new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);
}
export const istToday = () => istDay(new Date());
const num = ds => Math.round(Date.parse(`${ds}T00:00:00Z`) / DAY);
const plus = (ds, n) => new Date((num(ds) + n) * DAY).toISOString().slice(0, 10);
const asDate = ds => new Date(`${ds}T00:00:00+05:30`);

// ════════════════════════════════════════════════════════════════════════════
// ⚙️ NOTIFICATION का सीढ़ी-नियम — बदलना हो तो सिर्फ़ यही array बदलें
// ════════════════════════════════════════════════════════════════════════════
// हर reminder पर इन पड़ावों पर एक-एक notification जाती है:
//   due से 7 दिन पहले → 3 दिन पहले → 1 दिन पहले → due के दिन → overdue
// हर पड़ाव की notification सिर्फ़ **एक बार** जाती है (दोबारा नहीं).
//
// जोड़ना/हटाना हो तो बस संख्या बदल दें, जैसे [15, 7, 3, 1, 0, -1, -7]
// (धनात्मक = कितने दिन पहले, 0 = due के दिन, ऋणात्मक = कितने दिन बाद)
export const NOTIFY_LADDER = [7, 3, 1, 0, -1];

/** due निकलने के बाद की याद — 1, 3, 7, 15, 30 दिन पर, फिर हर 30 दिन (रोज़ नहीं) */
export const OVERDUE_LADDER = [1, 3, 7, 15, 30];

/**
 * यह reminder अभी सीढ़ी के किस पड़ाव पर है? नहीं है तो null.
 * 🆕 "ठीक उसी दिन" ज़रूरी नहीं: 3 दिन वाली किसी वजह से छूट गई तो 2 दिन बाक़ी
 *    रहने पर भी वही पड़ाव (3) मिलता है — भेजने वाला देख लेता है कि भेजी जा चुकी या नहीं.
 */
export function ladderRung(daysRemaining) {
  if (daysRemaining === null || daysRemaining === undefined || Number.isNaN(daysRemaining)) return null;
  if (daysRemaining < 0) {
    const over = -daysRemaining;
    if (over >= 60) return -30 * Math.floor(over / 30);
    return -[...OVERDUE_LADDER].reverse().find(d => d <= over);
  }
  const up = NOTIFY_LADDER.filter(d => d >= daysRemaining);
  return up.length ? Math.min(...up) : null;
}

// ── Priority ────────────────────────────────────────────────────────────────
export const PRIORITY = {
  critical: { label:'🔴 अति ज़रूरी', rank:0, color:'#ef4444' },
  high:     { label:'🟠 ज़रूरी',     rank:1, color:'#f97316' },
  normal:   { label:'🟡 सामान्य',    rank:2, color:'#eab308' },
  low:      { label:'⚪ कम',         rank:3, color:'#64748b' },
};

/** due-date + तरह के हिसाब से अपने आप priority तय करो */
export function autoPriority(type, daysRemaining, amount = 0) {
  if (daysRemaining === null) return 'low';
  if (daysRemaining < -7) return 'critical';
  if (daysRemaining < 0)  return type === 'payment' && amount > 10000 ? 'critical' : 'high';
  if (daysRemaining === 0) return 'critical';
  if (daysRemaining <= 3) return 'high';
  if (daysRemaining <= 7) return 'normal';
  return 'low';
}

export const SERVICE_STEPS = [
  { done:'firstServiceDate',  next:'2nd', label:'2nd Service', days:120 },
  { done:'secondServiceDate', next:'3rd', label:'3rd Service', days:120 },
  { done:'thirdServiceDate',  next:'4th', label:'4th Service', days:120 },
  { done:'fourthServiceDate', next:'5th', label:'5th Service', days:120 },
  { done:'fifthServiceDate',  next:'6th', label:'6th Service', days:120 },
  { done:'sixthServiceDate',  next:'7th', label:'7th Service', days:120 },
];

export const SERVICE_KEY_MAP = {
  '1st':'firstService', '2nd':'secondService', '3rd':'thirdService',
  '4th':'fourthService', '5th':'fifthService', '6th':'sixthService', '7th':'seventhService',
};

const nthName = n => (n >= 1 && n <= 20 ? `${n}${['st', 'nd', 'rd'][n - 1] || 'th'}` : '');
// 🆕 ⚡ एक ही formatter बार-बार (हर तारीख़ पर नया बनाने में पूरी सूची का आधा समय जाता था)
const DAY_FMT = new Intl.DateTimeFormat('en-IN', { day:'2-digit', month:'short', year:'numeric', timeZone:'Asia/Kolkata' });
const fmtDate = d => { if (!d) return '—'; const x = new Date(d); return Number.isNaN(+x) ? 'Invalid Date' : DAY_FMT.format(x); };

// 🆕 EMI: अभी तक की जितनी किस्तें नहीं आईं उतनी रक़म; सब आ गई हों तो अगली किस्त. तारीख़ = सबसे पुरानी बाक़ी किस्त (Payments पेज जैसी)
function kist(t, today) {
  const e = Number(t.emiAmount) || 0, n = Number(t.totalEmis) || 0, ds = istDay(t.startDate), paid = (t.entries || []).reduce((s, x) => s + (Number(x.amount) || 0), 0), rem = Math.max(0, e * n - paid);
  if (!(e > 0) || !(rem > 0) || !ds) return null;
  const [y, m, d] = ds.split('-').map(Number), on = k => new Date(Date.UTC(y, m - 1 + k, d)).toISOString().slice(0, 10), k0 = Math.floor(paid / e); let due = 0; while (due < n && on(due) <= today) due++;
  return { ...t, left: Math.min(rem, due * e > paid ? due * e - paid : e - (paid % e)), dueDate: on(k0), emiNo: `${k0 + 1}${due > k0 + 1 ? `–${due}` : ''}/${n}`, notes: `किस्त ${k0 + 1}${due > k0 + 1 ? ` से ${due}` : ''}, कुल ${n}${t.financer ? ` · ${t.financer}` : ''}` };
}

/**
 * एक ग्राहक record से उसके सारे pending reminders बनाओ.
 *
 * @param sdMap    customerServiceData जैसा object { REGNO: {...} }
 * @param custs    /api/customers की list (नाम/phone भरने के लिए)
 * @param followUps  reminder की id → उसकी call की सूची
 * @param manual     /api/reminders (हाथ से जोड़े)
 * @param leads      /api/visitors (showroom में आए लोग — "अगली call")
 * लौटाता है: reminders, mergeInfo
 * 🆕 opts: book = true → sdMap utils/serviceBook.js की किताब है (गाड़ियाँ पहले से जुड़ी हुई); trackers = Payments पेज के खाते; bookings = Calendar
 */
export function buildReminders(sdMap, custs = [], followUps = {}, manual = [], leads = [], today = istToday(), opts = {}) {
  // 1️⃣ पहले डुप्लिकेट records जोड़ो — imported-…, ObjectId, case वाले
  const { clean, merges } = opts.book ? { clean: sdMap || {}, merges: [] } : consolidateServiceData(sdMap || {});
  const trackers = (opts.trackers || []).filter(t => (t.status || 'active') === 'active').map(t => (t.type === 'emi' ? kist(t, today) : { ...t, left: Math.max(0, (Number(t.pendingAmount) || 0) - (t.entries || []).reduce((s, e) => s + (Number(e.amount) || 0), 0)) })).filter(t => t && t.left > 0), usedT = new Set();
  const ten = p => String(p || '').replace(/\D/g, '').slice(-10);

  const out = [];
  const left = ds => num(ds) - num(today);           // कितने दिन बाक़ी (− = निकल चुके)

  const findCust = reg => custs.find(c => normKey(c.registrationNo || c.regNo) === normKey(reg));

  for (const [regNo, data] of Object.entries(clean)) {
    if (!regNo || regNo === 'NO_REG_') continue;

    const cust   = opts.book ? null : findCust(regNo);
    const nm     = data.customerName || cust?.customerName || cust?.name || 'Unknown';
    const ph     = data.phone || cust?.phone || '';
    const vh     = data.vehicle || cust?.vehicleModel || '';
    const custId = data.customerId || cust?._id || (opts.book ? '' : regNo);
    const state  = data.reminderState || {};

    // "पूरा हुआ" / "बाद में" / "गलत है" — तीनों यहीं से respect होते हैं
    // 🆕 `key` = इस बार की पहचान (due तारीख़ + रक़म). payment / insurance / follow-up बार-बार
    //    आते हैं — पिछली बार का "पूरा हुआ" नई रक़म या अगले साल के insurance को न दबाए.
    const stateOf = (rid, key, due, alt) => {
      const st = state[rid];
      if (!st) return { closed:false, snoozed:false, st:null };
      if (st.closedAt) {
        const old = key && (st.forKey ? st.forKey !== key && st.forKey !== alt
          : rid.startsWith('insr-') && due && num(istDay(st.closedAt)) < num(due) - 90);
        if (!old) return { closed:true, snoozed:false, st };
        return { closed:false, snoozed:false, st:null };
      }
      // जिस तारीख़ तक टाला, उसी तारीख़ को वापस आ जाए (पहले एक दिन देर से आता था)
      if (st.snoozeUntil && istDay(st.snoozeUntil) > today) return { closed:false, snoozed:true, st };
      return { closed:false, snoozed:false, st };
    };

    const add = (r) => {
      const ds = r.dueDate ? istDay(r.dueDate) : '';
      const key = ['payment', 'insurance-renewal', 'followup'].includes(r.type) ? `${ds}|${Math.round(r.amount || 0)}` : '';
      const s = stateOf(r.id, key, ds, r.altKey);
      out.push({
        ...r, altKey: undefined,
        source:'auto', stateKey:key,
        priority: r.priority || autoPriority(r.type, r.daysRemaining, r.amount || 0),
        customerId:custId, customerName:nm, customerPhone:ph, vehicle:vh, regNo,
        closed:s.closed, snoozed:s.snoozed, stateInfo:s.st,
        lastCallStatus: followUps[r.id]?.slice(-1)[0]?.status || null,
        callCount: followUps[r.id]?.length || 0,
      });
    };

    // ── 1. PAYMENT ──────────────────────────────────────────────────────
    const pend = parseFloat(data.pendingAmount || 0);
    // 🆕 Payments पेज पर इसी का खाता हो तो जोड़ दो — "पैसा मिला" दबाने पर वहाँ भी चढ़े, और दो बार याद न आए
    const mineT = trackers.filter(t => t.type !== 'emi' && !usedT.has(t) && ((t.sdKey && [regNo, ...(data.olds || [])].includes(normKey(t.sdKey))) || (pend > 0 && ten(ph) && ten(t.customerPhone) === ten(ph) && Math.abs(t.left - pend) < 1)));
    if (pend > 0 && !data.paymentReceivedDate) {
      mineT.forEach(t => usedT.add(t));
      const dueDs = istDay(data.paymentDueDate);
      const hasDue = !!dueDs;
      let dr = null, dd = null;
      if (hasDue) { dd = asDate(dueDs); dr = left(dueDs); }
      add({
        id:`pay-${regNo}`, type:'payment', serviceType:null,
        title:'💳 Payment बाक़ी',
        description:`बकाया: ₹${pend.toLocaleString('en-IN')}${hasDue ? ` | Due: ${fmtDate(dd)}` : ' | तारीख़ तय नहीं'}`,
        daysRemaining: hasDue ? dr : null,
        status: hasDue ? (dr <= 3 ? 'critical' : 'warning') : 'info',
        dueDate: dd, amount: pend, trackerId: mineT.length === 1 ? String(mineT[0]._id) : '',
        notifiable: hasDue, needsDate: !hasDue,
      });
    }

    // ── 2. RTO ──────────────────────────────────────────────────────────
    // 🆕 गाड़ी नंबर आ गया = RTO हो गया (पहले नंबर आने के बाद भी याद आती रहती थी). RTO sheet में हो तो उसी से — नियम routes/rto.js वाला:
    //    बीमे की तारीख़ + 7 दिन = आख़िरी दिन, + 3 दिन से याद, उसके बाद पेनल्टी जब तक न हो.
    //    🆕 बीमे की तारीख़ ही नहीं = बीमा नहीं हुआ → पेनल्टी नहीं; याद "बीमा कराना है" की आती है (need:'ins')
    const R = data.rto, rtoOk = d => d && d >= '2024-06-01' && num(d) <= num(today) + 1;
    const newSale = opts.book && data.ours && istDay(data.purchaseDate) && left(istDay(data.purchaseDate)) >= -45 ? istDay(data.purchaseDate) : '';     // RTO sheet में अभी चढ़ी नहीं, पर बिकी है
    const rtoBase = R && rtoOk(istDay(R.insDate)) ? istDay(R.insDate) : R ? '' : istDay(data.insuranceDate) || (newSale ? istDay(data.insuranceStartDate) : '');
    const rtoLeft = !data.rtoDoneDate && !isRealRegNo(regNo) && !(R && (R.rtoDate || R.doneInApp || isRealRegNo(R.regNo)));
    const soldOn = R ? (rtoOk(istDay(R.saleDate)) ? istDay(R.saleDate) : '') : newSale;
    if (!rtoBase && rtoLeft && soldOn && left(soldOn) >= -120) {
      const ds = plus(soldOn, 1), dr = left(ds);
      add({
        id: R ? `insdo-${R._id}` : `insdo-${regNo}`, type:'insurance', need:'ins', serviceType:null, rtoId: R ? String(R._id) : '', ...(R ? { url:'/rto' } : {}), soldOn,
        title:'🛡️ बीमा कराना है',
        description:`बिक्री: ${fmtDate(soldOn)} | बीमे की तारीख़ नहीं भरी | RTO बीमे के बाद ही होगा`,
        daysRemaining:dr, status: dr <= 0 ? 'critical' : 'warning', dueDate:asDate(ds), notifiable:true,
      });
    }
    if (rtoBase && rtoLeft) {
      const rtoDs = plus(rtoBase, 7), rto = asDate(rtoDs), dr = left(rtoDs);
      if (dr <= (R ? 4 : 7) && (R || dr >= -30)) add({
        id: R ? `rto-${R._id}` : `ins-${regNo}`, type:'insurance', serviceType:null, rtoId: R ? String(R._id) : '', ...(R ? { url:'/rto' } : {}),
        title:'🚗 RTO बाक़ी',
        description:`बीमा: ${fmtDate(rtoBase)} | आख़िरी दिन: ${fmtDate(rto)}${dr < 0 ? ' — पेनल्टी लग रही' : ''}`,
        daysRemaining:dr, status: dr <= 1 ? 'critical' : 'warning', dueDate:rto, notifiable:true,
      });
    }

    // ── 3. बीमा RENEWAL ─────────────────────────────────────────────────
    // 🆕 due = जिस दिन बीमा ख़त्म होता है (पहले 30 दिन पहले की तारीख़ थी, और ख़त्म होते ही रिमाइंडर ग़ायब हो जाता था).
    //    45 दिन पहले से 45 दिन बाद तक. हर साल फिर आता है.
    let lsInsDate = null, lsRenewed = null;
    try {
      lsInsDate = localStorage.getItem(`vp_ins_${regNo}`);
      lsRenewed = localStorage.getItem(`vp_ins_renewed_${regNo}`);
    } catch {}
    const realStart  = lsInsDate || data.insuranceStartDate || data.insuranceDate;
    const insStartRaw = istDay(realStart) || (data.ours === false ? '' : istDay(data.purchaseDate));      // बीमा की तारीख़ न हो → बिक्री की (आपकी RTO sheet में दोनों में ~3 दिन का ही फ़र्क़ है)
    if (insStartRaw && !data.insuranceRenewed && !lsRenewed) {
      const yearOn = k => `${Number(insStartRaw.slice(0, 4)) + k}${insStartRaw.slice(4) === '-02-29' ? '-02-28' : insStartRaw.slice(4)}`;
      let k = 1; while (k < 15 && left(plus(yearOn(k), -1)) < -45) k++;
      const expiryDs = plus(yearOn(k), -1), dr = left(expiryDs);
      if (dr <= 45) {
        const isEstimated = !realStart;
        add({
          id:`insr-${regNo}`, type:'insurance-renewal', serviceType:null, altKey:`${plus(insStartRaw, 335)}|0`,
          title: dr < 0 ? '🛡️ बीमा ख़त्म हो गया' : '🛡️ बीमा ख़त्म होने वाला है',
          description:`ख़त्म: ${fmtDate(asDate(expiryDs))}${k > 1 ? ` (${k}वाँ साल)` : ''} | शुरू: ${fmtDate(asDate(insStartRaw))}${isEstimated ? ' — बिक्री की तारीख़ से माना' : ''}`,
          daysRemaining:dr, status: dr <= 7 ? 'critical' : 'warning', dueDate:asDate(expiryDs),
          insuranceStartDate:insStartRaw, insuranceExpiryDate:expiryDs, insYear:k,
          isEstimated, notifiable:true, needsDate:false,
        });
      }
    }

    // ── 3b. CUSTOMER FOLLOW-UP — call log में "अगली call" की तारीख़ डाली हो
    //    तो उसका भी reminder बने. (spec में माँगा गया था, पहले नहीं था —
    //    तारीख़ डाल तो देते थे पर कभी याद नहीं आती थी.)
    for (const [rid, entries] of Object.entries(followUps || {})) {
      if (!rid.endsWith(regNo)) continue;
      const last = entries?.[entries.length - 1];
      if (!last?.nextCallDate || last.status === 'done') continue;
      const fid = `fu-${regNo}`;
      const fuDs = istDay(last.nextCallDate);
      if (!fuDs) continue;
      const due = asDate(fuDs);
      const dr  = left(fuDs);
      if (dr > 30 || dr < -30) continue;
      add({
        id:fid, type:'followup', serviceType:null,
        title:'📞 Follow-up call',
        description:`${last.note && last.note !== '—' ? `"${last.note}" — ` : ''}call करनी है ${fmtDate(due)}`,
        daysRemaining:dr, status: dr <= 0 ? 'critical' : 'warning', dueDate:due, notifiable:true,
      });
      break;
    }

    // ── 3b. 🆕 ⭐ सर्विस के बाद हाल-चाल: सर्विस के 2 दिन बाद एक call, 10 दिन तक सूची में ──
    if (opts.book && data.lastVisit?.date) {
      const dr = left(plus(istDay(data.lastVisit.date), 2)), fid = `aft-${istDay(data.lastVisit.date).replace(/-/g, '')}-${regNo}`, last = (followUps[fid] || []).at(-1);
      if (dr <= 1 && dr >= -8 && !(last && !['no_answer', 'busy', 'later'].includes(last.status))) add({
        id:fid, type:'followup', serviceType:null, after:istDay(data.lastVisit.date), title:'⭐ सर्विस के बाद हाल-चाल', description:`${fmtDate(asDate(istDay(data.lastVisit.date)))} को सर्विस हुई थी। गाड़ी ठीक चल रही है, पूछ लें`,
        daysRemaining:dr, status:'warning', dueDate:asDate(plus(istDay(data.lastVisit.date), 2)), notifiable:dr === 0,
      });
    }

    // ── 4. SERVICE — एक गाड़ी का सिर्फ़ एक (सबसे अगला) service reminder ──
    //    ⚠️ पहले notificationScheduler अलग से "Free Service" वाले reminder भी
    //    बनाता था, इसलिए एक ही ग्राहक को "2nd Service" और "2nd Free Service"
    //    दोनों की notification चली जाती थी. अब सिर्फ़ यही एक नियम है.
    // 🆕 किताब (utils/serviceBook.js) हो तो अगली सर्विस वहीं से: कौन-सी, किस तारीख़ तक, कितने KM पर, कौन-से parts
    if (opts.book) {
      const x = data.next;
      if (x) {
        const n = x.n, nth = nthName(n), dr = left(x.date), lapsed = dr < -60, km = v => Number(v).toLocaleString('en-IN');
        add({
          id:`svc-${nth || 'next'}-${regNo}`, type:'service', serviceType:nth || null, serviceNo:n, kind:x.kind,
          title: nth ? `🔧 ${nth} Service` : '🔧 अगली सर्विस',
          description: x.last ? `पिछली${x.last.n ? ` (${nthName(x.last.n)})` : ''}: ${fmtDate(asDate(x.last.date))}${x.last.km ? ` · ${km(x.last.km)} KM` : ''} | अगली: ${fmtDate(asDate(x.date))}${x.km ? ` या ${km(x.km)} KM` : ''}`
            : `बिक्री: ${fmtDate(asDate(istDay(data.purchaseDate)))} | पहली सर्विस: ${fmtDate(asDate(x.date))} या ${km(x.km)} KM`,
          daysRemaining:dr, status: dr <= 0 ? 'critical' : 'warning', dueDate:asDate(x.date), notifiable:!lapsed, lapsed, ...(lapsed ? { priority:'low' } : {}),
          lastDate:x.last?.date || '', lastKm:x.last?.km || 0, lastNo:x.last?.n || 0, dueKm:x.km, kmNow:x.kmNow, by:x.by, kit:x.kit || [], saleDate:istDay(data.purchaseDate),
        });
      }
    } else if (istDay(data.purchaseDate) && !data.firstServiceDate) {
      const dueDs = plus(istDay(data.purchaseDate), 30);
      const due = asDate(dueDs);
      const dr  = left(dueDs);
      if (dr >= -60) add({
        id:`svc-1st-${regNo}`, type:'service', serviceType:'1st',
        title:'🔧 1st Service',
        description:`खरीद: ${fmtDate(data.purchaseDate)} | Due: ${fmtDate(due)}`,
        daysRemaining:dr, status: dr <= 0 ? 'critical' : 'warning', dueDate:due, notifiable:true,
      });
    } else {
      for (const svc of SERVICE_STEPS) {
        const doneDate = istDay(data[svc.done]);
        const nextKey  = (SERVICE_KEY_MAP[svc.next] || '') + 'Date';
        if (doneDate && !data[nextKey]) {
          const dueDs = plus(doneDate, svc.days);
          const due  = asDate(dueDs);
          const dr   = left(dueDs);
          if (dr >= -60) add({
            id:`svc-${svc.next}-${regNo}`, type:'service', serviceType:svc.next,
            title:`🔧 ${svc.label}`,
            description:`पिछली: ${fmtDate(doneDate)} | Due: ${fmtDate(due)}`,
            daysRemaining:dr, status: dr <= 0 ? 'critical' : 'warning', dueDate:due, notifiable:true,
          });
          break;
        }
      }
    }
  }

  // ── 5. हाथ से जोड़े गए reminders (MongoDB के `reminders` collection से) ──
  (Array.isArray(manual) ? manual : []).forEach(m => {
    if (!m || m.status === 'cancelled') return;
    // टाला हुआ हो तो नई तारीख़ से गिनो — उसी दिन फिर याद आए
    const own = istDay(m.dueDate), sn = istDay(m.snoozeUntil);
    const dueDs = sn && (!own || sn > own) ? sn : own;
    const due = dueDs ? asDate(dueDs) : null;
    const dr = dueDs ? left(dueDs) : null;
    const snoozed = sn && sn > today;
    out.push({
      id: `man-${m._id}`,
      mongoId: m._id,
      source: 'manual',
      type: m.type && m.type !== 'manual' ? m.type : 'manual',
      serviceType: null,
      title: m.title || '📌 Reminder',
      description: m.notes || (m.customerName ? `${m.customerName}${m.vehicle ? ` · ${m.vehicle}` : ''}` : 'हाथ से जोड़ा गया'),
      daysRemaining: dr,
      status: dr === null ? 'info' : dr <= 0 ? 'critical' : dr <= 3 ? 'critical' : 'warning',
      dueDate: due,
      priority: m.priority || autoPriority('manual', dr),
      notifiable: dr !== null,
      needsDate: dr === null,
      customerId: m.customerId || '',
      customerName: m.customerName || m.title || '—',
      customerPhone: m.phone || '',
      vehicle: m.vehicle || '',
      regNo: m.regNo || '',
      assignedTo: m.assignedTo || '',
      assignedToName: m.assignedToName || '',
      notifiedRungs: m.notifiedRungs || [],
      closed: m.status === 'completed',
      snoozed: !!snoozed,
      stateInfo: m.status === 'completed'
        ? { closedAt: m.completedAt, reason: 'पूरा हुआ' }
        : snoozed ? { snoozeUntil: m.snoozeUntil, reason: 'टाला हुआ' } : null,
      completedAt: m.completedAt || null,
      lastCallStatus: null,
      callCount: 0,
    });
  });

  // ── 6. 🆕 Showroom leads की "अगली call" — page इन्हें भेजता था पर यहाँ बनते ही नहीं थे ──
  (Array.isArray(leads) ? leads : []).forEach(L => {
    const ds = istDay(L?.nextFollowUp);
    if (!ds || L.converted || ['won', 'lost'].includes(L.stage)) return;
    const dr = left(ds);
    if (dr > 30 || dr < -60) return;
    const lid = String(L.localId || L._id || L.id || '');
    const lastNote = (L.followUps || []).slice(-1)[0]?.note || L.notes || '';
    out.push({
      id:`lead-${lid}`, leadId:lid, source:'lead', type:'followup', serviceType:null, stateKey:'',
      title:'👤 Lead — call करनी है',
      description:`${L.interestedModel ? `${L.interestedModel} · ` : ''}${lastNote ? `"${String(lastNote).slice(0, 60)}"` : 'पूछताछ की थी'}`,
      daysRemaining:dr, status: dr <= 0 ? 'critical' : 'warning', dueDate:asDate(ds),
      priority:autoPriority('followup', dr), notifiable:true, needsDate:false,
      customerId:'', customerName:L.name || 'Lead', customerPhone:L.phone || '', vehicle:L.interestedModel || '', regNo:'',
      leadFollowUps:L.followUps || [], closed:false, snoozed:false, stateInfo:null, lastCallStatus:null, callCount:(L.followUps || []).length,
    });
  });

  // ── 6b. 🆕 📋 Quotation वाले: तय की हुई तारीख़ पर, न हो तो quotation के 2 दिन बाद. गाड़ी ले ली तो नहीं ──
  const bought = opts.bought || {};
  (opts.quotes || []).forEach(q => {
    const made = istDay(q.date || q.createdAt), ph = ten(q.mobile || q.phone); if (!made || (ph && bought[ph] >= made)) return;
    const calls = (q.followUpDates || []).map(istDay).filter(Boolean).sort(), lastCall = calls.at(-1) || '', fix = istDay(q.followupDate), ds = fix && fix > lastCall ? fix : calls.length || fix ? '' : plus(made, 2); if (!ds) return;
    const dr = left(ds); if (dr > 30 || dr < -30) return;
    out.push({
      id:`quo-${q._id}`, quoteId:String(q._id), source:'quote', type:'followup', serviceType:null, stateKey:'', title:'📋 Quotation वाले को call', heat:q.status || '',
      description:`${q.quotationNo || 'Quotation'} · ${fmtDate(asDate(made))}${q.finalAmount || q.total ? ` · ₹${Number(q.finalAmount || q.total).toLocaleString('en-IN')}` : ''}${calls.length ? ` · ${calls.length} बार बात हुई` : ''}`,
      daysRemaining:dr, status: dr <= 0 ? 'critical' : 'warning', dueDate:asDate(ds), priority: q.status === 'Hot' && dr <= 0 ? 'high' : autoPriority('followup', dr), notifiable:true, needsDate:false,
      customerId:'', customerName:q.customerName || 'Quotation', customerPhone:q.mobile || q.phone || '', vehicle:q.model || q.vehicleModel || '', regNo:'', closed:false, snoozed:false, stateInfo:null, lastCallStatus:null, callCount:calls.length,
    });
  });

  // ── 7. 🆕 Payments पेज का बाक़ी, जो ऊपर किसी गाड़ी में नहीं गिना गया ─────────────
  trackers.filter(t => !usedT.has(t)).forEach(t => {
    const ds = istDay(t.dueDate), dr = ds ? left(ds) : null;
    out.push({
      id:`payt-${t._id}`, trackerId:String(t._id), source:'tracker', type:'payment', serviceType:null, stateKey:'', title: t.type === 'emi' ? '💳 EMI की किस्त' : '💳 Payment बाक़ी', ...(t.type === 'emi' ? { emi: t.emiNo } : {}),
      description:`${t.type === 'emi' ? 'किस्त' : 'बकाया'}: ₹${t.left.toLocaleString('en-IN')}${ds ? ` | Due: ${fmtDate(asDate(ds))}` : ' | तारीख़ तय नहीं'}${t.notes ? ` | ${String(t.notes).slice(0, 60)}` : ''}`,
      daysRemaining:dr, status: dr !== null && dr <= 3 ? 'critical' : 'warning', dueDate: ds ? asDate(ds) : null, amount:t.left, priority:autoPriority('payment', dr, t.left), notifiable:!!ds, needsDate:!ds,
      customerId: /^[0-9a-f]{24}$/i.test(t.customerId || '') && t.source !== 'service-form' ? t.customerId : '', customerName:t.customerName || '—', customerPhone:t.customerPhone || '', vehicle:t.vehicleModel || '', regNo:t.regNo || '',
      closed:false, snoozed:false, stateInfo:null, lastCallStatus:null, callCount:0,
    });
  });
  // ── 8. 🆕 Calendar की बुकिंग — कल/आज कौन आ रहा है ───────────────────────────────
  (opts.bookings || []).forEach(b => {
    const ds = istDay(b.date); if (!ds || (b.status || 'scheduled') !== 'scheduled') return; const dr = left(ds); if (dr > 7 || dr < -3) return;
    out.push({
      id:`apt-${b._id}`, bookingId:String(b.localId || b._id), source:'booking', type:'booking', serviceType:null, stateKey:'', title:`📅 ${({ Service:'सर्विस की', Delivery:'डिलीवरी की', Meeting:'मुलाक़ात की' })[b.type] || ''} बुकिंग${b.time ? ` — ${b.time}` : ''}`,
      description:[b.title, b.notes].filter(Boolean).join(' · ').slice(0, 120) || `${fmtDate(asDate(ds))} को आना है`, daysRemaining:dr, status: dr <= 0 ? 'critical' : 'warning', dueDate:asDate(ds), priority:autoPriority('followup', dr), notifiable:true, needsDate:false,
      customerId:'', customerName:b.customerName || b.title || 'बुकिंग', customerPhone:b.customerPhone || '', vehicle:'', regNo:'', closed:false, snoozed:false, stateInfo:null, lastCallStatus:null, callCount:0,
    });
  });

  // 2️⃣ आख़िरी सुरक्षा — एक ही ग्राहक की एक ही चीज़ दो बार न रहे
  //    (हाथ से जोड़े और Lead वाले नहीं मिलाते — एक ग्राहक के दो अलग काम एक न हो जाएँ)
  const auto = out.filter(r => r.source === 'auto'), reminders = [...(opts.book ? auto : dedupeReminders(auto)), ...out.filter(r => r.source !== 'auto')];

  // क्रम: पहले priority (अति ज़रूरी सबसे ऊपर), फिर सबसे कम दिन बचे हुए,
  // तारीख़-रहित सबसे नीचे
  reminders.sort((a, b) => {
    const aN = a.daysRemaining === null, bN = b.daysRemaining === null;
    if (aN !== bN) return aN ? 1 : -1;
    if (aN && bN) return 0;
    const pa = PRIORITY[a.priority]?.rank ?? 2, pb = PRIORITY[b.priority]?.rank ?? 2;
    if (pa !== pb) return pa - pb;
    return a.daysRemaining - b.daysRemaining;
  });

  return { reminders, mergeInfo: merges };
}

/**
 * notification भेजने लायक reminders — ये सारे filter एक ही जगह हों इसलिए यहाँ.
 * नियम: बंद/टाला हुआ नहीं, अनुमानित नहीं, तारीख़-रहित नहीं, और
 * एक ग्राहक का सिर्फ़ सबसे ज़रूरी एक reminder.
 */
export function notifiableReminders(reminders, limit = 5) {
  // ⚙️ अब "कितने दिन के अंदर" नहीं — **सीढ़ी** के हिसाब से. एक reminder पर
  // 7 / 3 / 1 / 0 / overdue — पाँच पड़ाव, हर पड़ाव पर एक ही notification.
  const urgent = reminders.filter(r =>
    !r.closed && !r.snoozed && r.notifiable && ladderRung(r.daysRemaining) !== null
  );

  // एक ग्राहक = एक notification (उसका सबसे ज़रूरी reminder)
  const byCustomer = new Map();
  for (const r of urgent) {
    const key = String(r.customerPhone || '').replace(/\D/g, '').slice(-10)
             || `${r.customerName}|${r.regNo}`;
    const prev = byCustomer.get(key);
    if (!prev) { byCustomer.set(key, { head:r, extra:0 }); continue; }
    prev.extra++;
    const pr = PRIORITY[r.priority]?.rank ?? 2, pp = PRIORITY[prev.head.priority]?.rank ?? 2;
    if (pr < pp || (pr === pp && r.daysRemaining < prev.head.daysRemaining)) prev.head = r;
  }

  return [...byCustomer.values()]
    .sort((a, b) => {
      const pa = PRIORITY[a.head.priority]?.rank ?? 2, pb = PRIORITY[b.head.priority]?.rank ?? 2;
      if (pa !== pb) return pa - pb;
      return a.head.daysRemaining - b.head.daysRemaining;
    })
    .slice(0, limit);
}

/** ऊपर के dashboard के आँकड़े — Total | Today | Upcoming | Overdue | Completed */
export function reminderStats(reminders) {
  const live = reminders.filter(r => !r.closed && !r.snoozed && !r.lapsed);       // 🆕 टाले हुए और बहुत पुराने "कुल" में नहीं — पहले ऊपर की गिनती नीचे की सूची से ज़्यादा आती थी
  return {
    total:     live.length,
    today:     live.filter(r => r.daysRemaining === 0).length,
    upcoming:  live.filter(r => r.daysRemaining !== null && r.daysRemaining > 0).length,
    overdue:   live.filter(r => r.daysRemaining !== null && r.daysRemaining < 0).length,
    completed: reminders.filter(r => r.closed).length,
    snoozed:   reminders.filter(r => r.snoozed && !r.closed).length,
    needsDate: live.filter(r => r.needsDate).length,
    critical:  live.filter(r => r.priority === 'critical').length,
  };
}

