// ════════════════════════════════════════════════════════════════════════════
// costExcel.js — 🧾 Gift_other, Expense और Sallery sheet पढ़ना 🆕   (इंपोर्ट केंद्र → excelImporters.js key 'costs')
// ════════════════════════════════════════════════════════════════════════════
// sheet का ढाँचा: महीने की पंक्तियाँ, फिर उस महीने का जोड़, और सबसे नीचे महीने-वार तालिका (Summary यही उठाती है).
// • हर पंक्ति उसी महीने में गिनी जाती है जिसके जोड़ के ऊपर लिखी है. तारीख़ में typing की ग़लती हो तो भी महीना वही रहे.
// • पंक्तियों का जोड़ तालिका से मिलाते हैं. न मिले तो फ़र्क़ बताते हैं और मुनाफ़े में असली (पंक्तियों का) जोड़ जाता है.
// • Sep से Dec 2024 का ब्योरा sheet में है ही नहीं, सिर्फ़ जोड़ है. वे महीने तालिका से आते हैं.
// ════════════════════════════════════════════════════════════════════════════
const low = v => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, ''), txt = v => String(v ?? '').replace(/\s+/g, ' ').trim(), num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0), r2 = n => Math.round(n * 100) / 100;
const isDate = v => v instanceof Date && !Number.isNaN(+v);
/** Sallery के कॉलम: किसका पैसा */
const whose = h => (/home/i.test(h) ? 'home' : /gaj|basad|vishram|rent/i.test(h) ? 'rent' : 'staff');
const nice = h => txt(h).replace(/\s*\(\d+\)\s*/g, ' ').replace(/\s*\/\s*/g, ' / ').replace(/^vishram.*$/i, 'Vishram, कमरा').replace(/^gaj.*$/i, 'Gajendra / Insaaf (शोरूम)').replace(/^home.*$/i, 'घर (Home)').trim();

export const COST_LABEL = { gift: 'Gift', pay: 'वेतन और किराया', other: 'ख़र्च' };

export function readCosts(XLSX, wb, parseDate) {
  const find = re => wb.SheetNames.find(n => re.test(low(n))), names = { gift: find(/^giftother|^gift$|^freegift/), other: find(/^expen[sc]e/), pay: find(/^sall?[ae]ry$/) };
  const miss = Object.entries(names).filter(([, v]) => !v).map(([k]) => COST_LABEL[k]);
  if (miss.length) return { ok: false, error: miss.length === 3 ? 'Gift_other, Expense और Sallery sheet नहीं मिलीं' : `यह sheet नहीं मिली: ${miss.join(', ')}` };
  const rows = [], diffs = [], months = new Set(), odd = [];
  const day = v => (isDate(v) ? parseDate(v) : ''), mon = v => day(v).slice(0, 7);
  for (const [k, sheet] of Object.entries(names)) {
    const g = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, raw: true, defval: null }), head = (g[0] || []).map(txt);
    // ── नीचे की महीने-वार तालिका
    const T = g.findIndex((r, i) => i > 0 && (r || []).some(c => low(c) === 'month')), table = new Map(), parts = new Map();
    if (T > 0) {
      const mc = g[T].findIndex(c => low(c) === 'month'), gt = g[T].findIndex(c => low(c) === 'grandtotal'), vc = gt > mc ? gt : mc + 1;
      for (let i = T + 1; i < g.length; i++) { const r = g[i] || [], m = mon(r[mc]); if (!m) { if (low(r[mc]) || table.size > 2) break; continue; } if (typeof r[vc] !== 'number') continue; table.set(m, r[vc]); if (k === 'pay') parts.set(m, g[T].map((h, c) => [txt(h), c]).filter(([h, c]) => h && c > mc && c !== gt && num(r[c])).map(([h, c]) => [h, r[c]])); }
    }
    // ── ऊपर की पंक्तियाँ, महीने के जोड़ तक
    const line = r => (k === 'gift' ? (num(r[4]) ? [{ n: txt(r[1]), a: r[4], d: day(r[5]), t: r[2] ? `${txt(r[2])}${num(r[3]) ? ` x ₹${r[3]}` : ' नग'}` : '' }] : [])
      : k === 'other' ? (num(r[2]) ? [{ n: txt(r[1]), a: r[2], d: day(r[3]), t: num(r[5]) && num(r[4]) ? `${r[5]} x ₹${r[4]}` : '' }] : [])
        : head.slice(1, 9).map((h, c) => ({ n: nice(h), a: num(r[c + 1]), d: day(r[9]), t: txt(r[10]), c: whose(h) })).filter(x => x.a));
    const noted = r => (k === 'other' && low(r[1]) === 'grandtotal' && !isDate(r[0])) || (k === 'gift' && low(r[0]) === 'grandtotal') || (k === 'pay' && T > 0 && low(r[0]) === 'total' && r.slice(1, 9).every(v => num(v) > 5000) && num(r[10]) > 400000);
    const seen = new Set(); let wait = [];
    for (let i = 1; i < (T > 0 ? T : g.length); i++) {
      const r = g[i] || []; if (!r.some(v => v !== null && v !== '')) continue; if (noted(r)) break;
      if (typeof r[0] === 'number') { for (const x of line(r)) wait.push({ ...x, x: i + 1 }); continue; }
      const own = mon(r[0]), sum = k === 'gift' ? num(r[5]) : k === 'other' ? num(r[4]) || num(r[3]) : num(r[9]) || num(r[10]); if (!wait.length || !sum) continue;
      // जोड़ की पंक्ति पर महीना लिखा है तो वही, वरना जो महीना सबसे ज़्यादा पंक्तियों में है
      const c = {}; wait.forEach(x => { const m = x.d.slice(0, 7); if (m) c[m] = (c[m] || 0) + 1; }); const m = own || Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0]; if (!m) continue;
      for (const x of wait) { if (x.d && x.d.slice(0, 7) !== m) { const gap = Math.abs(Number(x.d.slice(0, 4)) * 12 + Number(x.d.slice(5, 7)) - Number(m.slice(0, 4)) * 12 - Number(m.slice(5, 7))); if (gap > 2) odd.push(`${sheet} पंक्ति ${x.x} (${x.d.split('-').reverse().join('-')})`); } rows.push({ k, m, ...x, a: r2(x.a) }); }
      seen.add(m); wait = [];
    }
    if (wait.length) { const m = wait.map(x => x.d.slice(0, 7)).filter(Boolean).at(-1); if (m) { wait.forEach(x => rows.push({ k, m, ...x, a: r2(x.a) })); seen.add(m); } }      // आख़िरी महीने का जोड़ अभी नहीं लगाया
    // ── मिलान; जिस महीने का ब्योरा नहीं, उसका जोड़ ही
    for (const [m, xl] of table) {
      months.add(m); const real = r2(rows.filter(x => x.k === k && x.m === m).reduce((t, x) => t + x.a, 0));
      if (seen.has(m)) { if (Math.abs(real - xl) > 1) diffs.push({ m, k, xl: r2(xl), real }); } else if (xl) {
        if (k === 'pay') for (const [h, a] of parts.get(m) || []) rows.push({ k, m, d: '', n: /^rent$/i.test(h) ? 'Vishram, कमरा' : /^gaj/i.test(h) ? 'Gajendra / Insaaf (शोरूम)' : /^home$/i.test(h) ? 'घर (Home)' : h, a: r2(a), c: whose(h), x: 0, s: 1 });
        else rows.push({ k, m, d: '', n: 'पूरे महीने का जोड़ (ब्योरा sheet में नहीं)', a: r2(xl), x: 0, s: 1 });
        const got = r2(rows.filter(x => x.k === k && x.m === m).reduce((t, x) => t + x.a, 0)); if (Math.abs(got - xl) > 1) rows.push({ k, m, d: '', n: 'बाक़ी', a: r2(xl - got), x: 0, s: 1, ...(k === 'pay' ? { c: 'staff' } : {}) });
      }
    }
    seen.forEach(m => months.add(m));
  }
  const sum = k => rows.filter(x => x.k === k).reduce((t, x) => t + x.a, 0);
  return { ok: rows.length > 0, rows, diffs, odd, months: [...months].sort(), totals: { gift: sum('gift'), pay: sum('pay'), other: sum('other') }, home: rows.filter(x => x.c === 'home').reduce((t, x) => t + x.a, 0), count: { gift: rows.filter(x => x.k === 'gift').length, pay: rows.filter(x => x.k === 'pay').length, other: rows.filter(x => x.k === 'other').length } };
}
