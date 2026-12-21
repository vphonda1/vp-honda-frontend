// ════════════════════════════════════════════════════════════════════════════
// salaryLedger.js — सैलरी खाते का पूरा हिसाब (एक ही जगह) 🆕
//
// वेतन-महीना = काम शुरू करने की तारीख़ से अगले महीने उसी तारीख़ से एक दिन पहले तक
//   (जैसे 20 सितंबर से शुरू → 20 सित – 19 अक्टू, 20 अक्टू – 19 नव …)
//
// हर वेतन-महीने का:
//   वेतन      = उस महीने की शुरुआत में लागू वेतन (salaryHistory) — बाद में वेतन
//               बढ़ाने से पुराने महीने नहीं बदलते
//   कटौती     = बिना-वेतन छुट्टी × (वेतन ÷ 26)
//   बना       = वेतन − कटौती (काम छोड़ने वाले महीने में सिर्फ़ उतने दिन का)
// भुगतान: वेतन / एडवांस = दिया;  जुर्माना/कटौती = बनने से घटता;  बोनस = बना भी, दिया भी
//
//   अभी देना है = पूरे हुए महीनों का बना − जुर्माना − (वेतन + एडवांस में दिया)
//   (चालू महीना पूरा होने पर उसका वेतन भी जुड़ेगा — अलग दिखता है)
//   ऋण (−) = ज़्यादा दे दिया (एडवांस बाहर)
// ════════════════════════════════════════════════════════════════════════════
export const PER_DAY_DIV = 26;

const DAY = 86400000;
const toN = s => Math.round(Date.parse(`${s}T00:00:00Z`) / DAY);
const fromN = n => new Date(n * DAY).toISOString().slice(0, 10);
export const addDays = (s, n) => fromN(toN(s) + n);
export const daysBetween = (a, b) => toN(b) - toN(a);          // b − a
export const istToday = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const dim = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();   // m 0-11
/** उसी तारीख़ पर k महीने आगे (31 जनवरी + 1 = 28/29 फ़रवरी) */
export function addMonths(s, k) {
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + k, 1));
  const day = Math.min(d, dim(t.getUTCFullYear(), t.getUTCMonth()));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
const isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const dayOf = v => {
  if (!v) return '';
  const s = String(v);
  if (isDay(s.slice(0, 10))) return s.slice(0, 10);
  const d = new Date(v);
  return isNaN(d) ? '' : new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);
};

export const MON = ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'];
export const fmtD = s => (s ? `${Number(s.slice(8, 10))} ${MON[Number(s.slice(5, 7)) - 1]}${s.slice(0, 4) !== istToday().slice(0, 4) ? ` ${s.slice(2, 4)}` : ''}` : '—');
export const fmtFull = s => (s ? `${Number(s.slice(8, 10))} ${MON[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}` : '—');
export const rs = n => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

/** वेतन का इतिहास (पुराने खातों में ख़ाली — तब हर महीना monthlyAmount) */
export function historyOf(e) {
  const h = (e.salaryHistory || []).filter(x => isDay(x.from)).map(x => ({ amount: Number(x.amount) || 0, from: x.from, note: x.note || '' }));
  if (!h.length) return [{ amount: Number(e.monthlyAmount) || 0, from: e.startDate, note: 'शुरुआती वेतन' }];
  return h.sort((a, b) => a.from.localeCompare(b.from));
}
export function rateOn(hist, day) {
  let r = hist[0]?.amount || 0;
  for (const h of hist) if (h.from <= day) r = h.amount;
  return r;
}

const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
export const paymentsOf = (e, payments) => payments.filter(p => !p.cancelled && sameName(p.staffName, e.name));

const isSunday = s => new Date(`${s}T12:00:00Z`).getUTCDay() === 0;
function workDays(a, b) { let n = 0; for (let d = a; d <= b; d = addDays(d, 1)) if (!isSunday(d)) n++; return n; }

/** हाज़िरी (Attendance) — नाम या staffRef से */
export const attendanceOf = (e, att) => (att || []).filter(a => a.checkInTime && (sameName(a.staffName, e.name) || (e.staffRef && String(a.staffId) === String(e.staffRef))));

// ════════════════════════════════════════════════════════════════════════════
export function ledger(e, allPayments, attendance, today = istToday()) {
  const hist = historyOf(e);
  const pays = paymentsOf(e, allPayments).map(p => ({ ...p, day: dayOf(p.paymentDate) || dayOf(p.createdAt) }))
    .sort((a, b) => a.day.localeCompare(b.day));
  const att = e.type === 'staff' ? attendanceOf(e, attendance) : [];
  const leaves = e.leaves || {};
  const start = isDay(e.startDate) ? e.startDate : today;
  const stopAt = e.endDate && isDay(e.endDate) && e.endDate < today ? e.endDate : today;

  const cycles = [];
  for (let k = 0; k < 600; k++) {
    const cs = addMonths(start, k);
    if (cs > stopAt) break;
    const ce = addDays(addMonths(start, k + 1), -1);
    const effEnd = e.endDate && e.endDate < ce ? e.endDate : ce;
    const running = !e.endDate || e.endDate >= today ? (cs <= today && today <= ce) : false;
    const rate = rateOn(hist, cs);
    const full = daysBetween(cs, ce) + 1;
    const worked = daysBetween(cs, effEnd) + 1;
    const gross = Math.round(rate * Math.min(1, worked / full));
    const leave = e.type === 'staff' ? Number(leaves[cs]) || 0 : 0;
    const cut = Math.round(rate / PER_DAY_DIV * leave);
    // app की हाज़िरी — सिर्फ़ जानकारी (छुट्टी आप भरते हैं)
    const attTo = effEnd < today ? effEnd : today;
    const present = att.filter(a => a.date >= cs && a.date <= attTo).length;
    const wd = cs <= attTo ? workDays(cs, attTo) : 0;
    cycles.push({ k, start: cs, end: ce, effEnd, running, rate, gross, leave, cut, earned: Math.max(0, gross - cut),
      partial: effEnd < ce, present, workDays: wd, paySalary: 0, payAdvance: 0, bonus: 0, fine: 0, items: [] });
  }
  if (!cycles.length) {
    cycles.push({ k: 0, start, end: addDays(addMonths(start, 1), -1), effEnd: addDays(addMonths(start, 1), -1), running: true,
      rate: rateOn(hist, start), gross: 0, leave: 0, cut: 0, earned: 0, partial: false, present: 0, workDays: 0,
      paySalary: 0, payAdvance: 0, bonus: 0, fine: 0, items: [], notStarted: true });
  }
  // भुगतान → उसकी तारीख़ वाले वेतन-महीने में
  for (const p of pays) {
    let c = cycles.find(x => p.day >= x.start && p.day <= x.end);
    if (!c) c = p.day < cycles[0].start ? cycles[0] : cycles[cycles.length - 1];
    const amt = Number(p.amount) || 0;
    if (p.type === 'advance') c.payAdvance += amt;
    else if (p.type === 'deduction') c.fine += amt;
    else if (p.type === 'bonus' || p.type === 'incentive') c.bonus += amt;
    else c.paySalary += amt;
    c.items.push(p);
  }
  // चलता बाक़ी
  let cum = 0;
  for (const c of cycles) {
    cum += (c.notStarted ? 0 : c.earned) - c.fine - c.paySalary - c.payAdvance;
    c.closing = cum;                  // इस महीने के अंत तक (इसी महीने का वेतन जोड़कर)
  }
  const run = cycles.find(c => c.running) || null;
  const done = cycles.filter(c => !c.running && !c.notStarted);
  const sum = (arr, f) => arr.reduce((t, c) => t + c[f], 0);
  const earnedDone = sum(done, 'earned');
  const paid = sum(cycles, 'paySalary') + sum(cycles, 'payAdvance');
  const fines = sum(cycles, 'fine');
  const due = earnedDone - fines - paid;                       // अभी देना है (पूरे हुए महीने)
  return {
    e, hist, cycles, run, pays, rateNow: rateOn(hist, today),
    totals: {
      earnedDone, paid, fines, bonus: sum(cycles, 'bonus'), advance: sum(cycles, 'payAdvance'), salaryPaid: sum(cycles, 'paySalary'),
      due, dueWithRun: due + (run ? run.earned : 0), runEarned: run ? run.earned : 0,
      runAdvance: run ? run.payAdvance : 0, runPaid: run ? run.paySalary + run.payAdvance : 0,
      months: done.length, lastPay: pays.length ? pays[pays.length - 1].day : '',
    },
  };
}

/** WhatsApp पर भेजने लायक़ हिसाब */
export function khataText(L) {
  const { e, totals: t, run } = L;
  const lines = [
    `*VP Honda — ${e.type === 'rent' ? 'किराया' : 'वेतन'} हिसाब*`,
    `👤 ${e.name}`,
    `💰 अभी का ${e.type === 'rent' ? 'किराया' : 'वेतन'}: ${rs(L.rateNow)}/महीना`,
    `📅 ${fmtFull(e.startDate)} से${e.endDate ? ` ${fmtFull(e.endDate)} तक` : ''} · ${t.months} पूरे महीने`,
    `✅ पूरे महीनों का बना: ${rs(t.earnedDone)}${t.fines ? ` (जुर्माना/कटौती ${rs(t.fines)})` : ''}`,
    `💵 दिया: ${rs(t.paid)} (वेतन ${rs(t.salaryPaid)} + एडवांस ${rs(t.advance)})`,
    t.due >= 0 ? `👉 *अभी देना है: ${rs(t.due)}*` : `👉 *${rs(-t.due)} ज़्यादा दे दिया (एडवांस)*`,
  ];
  if (run) lines.push(`⏳ चालू महीना (${fmtD(run.start)} – ${fmtD(run.end)}): ${rs(run.earned)} बनेगा${run.payAdvance ? `, एडवांस ${rs(run.payAdvance)} लिया` : ''}`);
  return lines.join('\n');
}
