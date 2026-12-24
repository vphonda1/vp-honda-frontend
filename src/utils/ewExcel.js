// ════════════════════════════════════════════════════════════════════════════
// utils/ewExcel.js — 🛡️ Excel की "EW 25" sheet पढ़ना 🆕   (इंपोर्ट केंद्र; आगे का हिसाब backend utils/ewBook.js)
// ════════════════════════════════════════════════════════════════════════════
//   बाईं तरफ़ हर policy: DATE · PARTICULARS (ग्राहक का नाम, या ख़ाली) · VCH NO · DEBIT
//   दाईं तरफ़ नीचे महीने का जोड़: S NO · MONTH · QTY · T PRICE  → sums, ताकि दोनों की गिनती मिलाई जा सके
// readEW(XLSX, wb, toDay) → { ok, rows:[{ no, d, amt, name, row }], sums:[{ m, q, amt }], sheet, bad }
// ════════════════════════════════════════════════════════════════════════════
const T = v => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''), N = v => (typeof v === 'number' ? v : Number(String(v ?? '').replace(/[₹,\s]/g, '')) || 0);

export function readEW(XLSX, wb, toDay) {
  const names = wb.SheetNames.filter(n => /^\s*EW[\s_-]*\d*\s*$/i.test(n)); if (!names.length) return { ok: false, error: '"EW 25" नाम की sheet नहीं मिली' };
  const got = names.map(n => one(XLSX, wb.Sheets[n], n, toDay)).filter(x => x.rows.length).sort((a, b) => b.rows.length - a.rows.length); if (!got.length) return { ok: false, error: `${names.join(', ')} sheet में VCH NO वाली कोई पंक्ति नहीं मिली` };
  const [top, ...rest] = got; return { ok: true, sheet: got.map(x => x.sheet).join(', '), rows: [...top.rows, ...rest.flatMap(x => x.rows.map(r => ({ ...r, row: 0 })))], sums: got.flatMap(x => x.sums), bad: got.flatMap(x => x.bad) };
}
function one(XLSX, ws, sheet, toDay) {
  const g = ws?.['!ref'] ? XLSX.utils.decode_range(ws['!ref']) : null; if (!g) return { sheet, rows: [], sums: [], bad: [] };
  const A = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true, range: { s: { r: 0, c: 0 }, e: { r: Math.min(g.e.r, 6000), c: Math.min(g.e.c, 24) } } });
  const h = A.slice(0, 12).findIndex(r => r.some(c => T(c) === 'PARTICULARS') && r.some(c => T(c) === 'DATE')), H = h >= 0 ? A[h] : [], at = (re, d) => { const i = H.findIndex(c => re.test(T(c))); return i >= 0 ? i : d; };
  const c = { d: at(/^DATE$/, 0), p: at(/^PARTICULARS$/, 2), no: at(/^(VCH|VOUCHER)NO$/, 4), amt: at(/^(DEBIT|AMOUNT|AMT)$/, 5) }, rows = [], bad = [];
  A.forEach((r, i) => { if (i <= h) return; const no = String(r[c.no] ?? '').trim(); if (!/\d{3,}/.test(no) || !/[A-Z]/i.test(no)) return; const d = toDay(r[c.d]); if (!d) { bad.push(i + 1); return; } rows.push({ no, d, amt: Math.round(N(r[c.amt]) * 100) / 100, name: String(r[c.p] ?? '').replace(/\s+/g, ' ').trim(), row: i + 1 }); });
  const sums = [], s = A.findIndex((r, i) => i > h && r.some(x => T(x) === 'MONTH') && r.some(x => T(x) === 'QTY'));
  if (s >= 0) { const at2 = re => A[s].findIndex(x => re.test(T(x))), m = at2(/^MONTH$/), q = at2(/^QTY$/), t = at2(/^(TPRICE|TOTAL|AMOUNT)$/); for (const r of A.slice(s + 1)) { const d = toDay(r[m]); if (d && N(r[q])) sums.push({ m: d.slice(0, 7), q: N(r[q]), amt: t >= 0 ? Math.round(N(r[t]) * 100) / 100 : 0 }); } }
  return { sheet, rows, sums, bad };
}
