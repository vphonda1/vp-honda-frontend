// ════════════════════════════════════════════════════════════════════════════
// utils/suranaMatch.js — 🤝 अपना Ledger ↔ सुराना का Statement: मिलान का पूरा हिसाब 🆕   (पन्ना: pages/SuranaPage.jsx)
// ════════════════════════════════════════════════════════════════════════════
// नियम वही जो मालिक की VP_Honda_Ledger_Match.html में थे (चालान नंबर, HDB के नाम, EW की "10 x EW" लाइन, group, bulk).
//   analyze(led, stmt, { from, to })  → { G, days, months, fys, bal, why, prices, fin, … }
//   diffStatements(old, neu)          → पुरानी और नई statement file में क्या बदला
// G = हर entry ठीक एक बार: एक पंक्ति में Ledger वाली तरफ़ (L) और Statement वाली तरफ़ (S). इसलिए सब फ़र्क़ जोड़कर कुल फ़र्क़ के
// बराबर आता है, Tally की तरह; कुछ छिपता नहीं. कोई नाम, नंबर या रक़म code में लिखी नहीं है — अगली file पर भी यही चलेगा.
// तारीख़ें हर जगह 'YYYY-MM-DD'. Dr = सुराना ने लगाया (आपको देना), Cr = जमा. eff > 0 = इस वजह से सुराना का बकाया आपके हिसाब से ज़्यादा है.
// ════════════════════════════════════════════════════════════════════════════
const ab = Math.abs, TOL = 1, SMALL = 2, S0 = v => String(v ?? '');
export const CAT = { VEH: ['🚗', 'गाड़ी'], OTC: ['🔧', 'पार्ट्स'], EW: ['🛡️', 'EW'], PAY: ['💳', 'भुगतान'], DISC: ['🏷️', 'EW छूट'], TDS: ['🧾', 'TDS'], OTHER: ['📄', 'दूसरी entry'], OPEN: ['📊', 'Opening'] };
export const inr = v => `₹${ab(Number(v) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const dmy = s => (/^\d{4}-\d\d-\d\d/.test(s || '') ? `${s.slice(8, 10)}-${s.slice(5, 7)}-${s.slice(0, 4)}` : '—');
const num = x => (typeof x === 'number' && !Number.isNaN(x) ? x : null), r2 = v => Math.round(v * 100) / 100;
const dayNo = s => Date.parse(`${s}T00:00:00Z`) / 864e5, isoN = n => new Date(n * 864e5).toISOString().slice(0, 10);
export const fyOf = s => { const y = +s.slice(0, 4) - (+s.slice(5, 7) < 4 ? 1 : 0); return `${y}-${String(y + 1).slice(2)}`; };
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** तारीख़ का ख़ाना → { d:'2026-11-30', bad } ("31-11-2026" जैसी ग़लत तारीख़ महीने के आख़िरी दिन पर) */
export function dateOf(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return v > 30000 && v < 80000 ? { d: isoN(Math.floor(v) - 25569) } : null;
  const s = String(v).trim(); let m = /^~?(\d{4})-(\d\d)-(\d\d)/.exec(s), y, mo, d;
  if (m) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else { m = /^(\d{1,2})[-/. ]+(\d{1,2}|[A-Za-z]{3,9})[-/. ]+(\d{2,4})$/.exec(s); if (!m) return null; d = +m[1]; mo = /\d/.test(m[2]) ? +m[2] : MON.indexOf(m[2].slice(0, 3).toLowerCase()) + 1; y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; }
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate(), p = x => String(x).padStart(2, '0');
  return { d: `${y}-${p(mo)}-${p(Math.min(d, last))}`, bad: d > last };
}

// ══════════════ Statement पढ़ना ══════════════════════════════════════════════
/* चालान नंबर कितने अंक का और किस range में है, यह Ledger से ख़ुद सीखते हैं */
let CH = { lo: 10000, hi: 99999, len: 5 }, KNOWN = new Set();
function learnChallans(rows, C) {
  const vals = []; KNOWN = new Set(); CH = { lo: 10000, hi: 99999, len: 5 };
  rows.slice(C.hdr + 1).forEach(r => { for (const v of [r[C.ch], r[C.vt]]) if (Number.isInteger(v) && v >= 1000 && v <= 999999) vals.push(v); });
  if (!vals.length) return;
  const n = {}; vals.forEach(v => { const l = String(v).length; n[l] = (n[l] || 0) + 1; });
  const len = +Object.entries(n).sort((a, b) => b[1] - a[1])[0][0], same = vals.filter(v => String(v).length === len);
  CH = { lo: Math.min(...same) - 1000, hi: Math.max(...same) + 5000, len }; KNOWN = new Set(same);
}
const isCh = v => Number.isInteger(v) && String(v).length === CH.len && v >= CH.lo && v <= CH.hi;
/* MR / UTR / Engine / Key के अंक हटाओ, ताकि उनके टुकड़े चालान या Frame न बन जाएँ */
const clean = t => S0(t).toUpperCase().replace(/\s+/g, ' ').replace(/\bMR[E]?\s*(?:NO)?\.?\s*[-=:.]*\s*[A-Z]{0,3}\d+/g, ' ').replace(/\bUTR\s*(?:NO)?\.?\s*[-=:.]*\s*[A-Z0-9]+/g, ' ').replace(/ENGINE\s*(?:NO)?\.?\s*[-=:.]*\s*[A-Z]?\d{5,10}/g, ' ').replace(/KEY\s*NO\.?\s*[-=:.]*\s*[A-Z]?\d+/g, ' ');
function getCh(text) {
  const raw = S0(text).toUpperCase().replace(/\s+/g, ' '), ok = x => x.length === CH.len && +x >= CH.lo && +x <= CH.hi;
  let m = /(?:^|[^A-Z])C\s*H\.?\s*N[A-Z0]{1,2}\.?\s*[-=:.]*\s*(\d+)(?!\d)/.exec(raw); if (m && ok(m[1])) return +m[1];
  const toks = [...clean(raw).matchAll(/(?<![0-9A-Z])(\d+)(?![0-9])/g)].map(x => x[1]).filter(ok), known = toks.find(x => KNOWN.has(+x)); if (known) return +known;
  m = /\bMR[E]?\s*(?:NO)?\.?\s*[-=:.]*\s*(\d+)(?!\d)/.exec(raw); if (m && ok(m[1])) return +m[1];        // "MR NO 15731" — उनका label ग़लत, नंबर चालान का
  return toks.length ? +toks[0] : null;
}
function getFrame(text) {
  const t = clean(text).replace(/(?:^|[^A-Z])C\s*H\.?\s*N[A-Z0]{1,2}\.?\s*[-=:.]*\s*\d+/g, ' ');
  for (const p of [/(?:FRAMME|FRAME|FRMAE|FREM|CHASSIS|CHASIS)\s*(?:NO)?\.?\s*[-=:.]*\s*([-A-Z0-9]{4,15})/, /\bFR\s*(?:NO)?\.?\s*[-=:.]*\s*([-A-Z0-9]{4,12})/]) { const m = p.exec(t); if (m) { const v = m[1].replace(/-/g, ''); if (/\d{3}/.test(v) && !(/^\d+$/.test(v) && isCh(+v))) return v; } }
  for (const k of t.matchAll(/(?<![0-9A-Z])[A-Z]{1,5}\d[A-Z0-9]{3,12}(?![0-9A-Z])/g)) if (k[0].length >= 6) return k[0];
  return '';
}
/** जिन sheet में To / By वाली तारीख़ की पंक्तियाँ हैं (हर वित्तीय साल की अपनी sheet), पहली तारीख़ के क्रम में */
export function stmtSheets(sheets) {
  const out = [];
  for (const { name, rows } of sheets || []) { let a = '', z = '', n = 0; for (const r of rows) { if (r?.[1] !== 'To' && r?.[1] !== 'By') continue; const d = dateOf(r[0])?.d; if (!d) continue; if (!/^(OPENING|CLOSING) BALANCE$/i.test(S0(r[2]).trim())) n++; if (!a || d < a) a = d; if (!z || d > z) z = d; } if (n) out.push({ name, rows, a, z, n }); }
  return out.sort((x, y) => (x.a < y.a ? -1 : 1));
}
const isBal = t => /^(OPENING|CLOSING) BALANCE$/i.test(t);
function rawStmt(sheets) {
  const out = [];
  for (const { name, rows } of stmtSheets(sheets)) {
    let cur = null;
    rows.forEach((r, i) => {
      if (!r) return; const [a, b, c, vt, vno, f, g] = r, d = dateOf(a)?.d;
      if (d && (b === 'To' || b === 'By')) { cur = { sheet: name, row: i + 1, ref: `${name}/${i + 1}`, date: d, n: dayNo(d), side: b === 'To' ? 'D' : 'C', acct: S0(c).trim(), vt: S0(vt).trim(), vno: S0(vno).trim(), amt: num(b === 'To' ? f : g) ?? num(f) ?? num(g) ?? 0, narr: '' }; out.push(cur); }
      else if (cur && (a === null || a === undefined || a === '') && (b === null || b === undefined || b === '') && c) cur.narr = `${cur.narr} ${S0(c).trim()}`.trim().replace(/\s+/g, ' ');
      else if (a !== null && a !== undefined && a !== '') cur = null;
    });
  }
  return out;
}
function catOf(t) {
  const A = t.acct.toUpperCase(), cust = A.includes('ASC') || /COUST|CUSTM/.test(A);
  if (t.vt === 'OTC Invoice') return 'OTC';
  if (/Warrenty|Warranty|EW/i.test(t.vt)) return 'EW';
  if (A.startsWith('TDS')) return 'TDS';
  if (cust && (t.side === 'C' || t.vt === 'Journal')) return 'VEH';
  if (/DISCO(U?N)T/.test(A)) return 'DISC';
  return t.side === 'C' ? 'PAY' : 'OTHER';
}
const parseStmt = sheets => rawStmt(sheets).filter(t => !isBal(t.acct)).map(t => { const cat = catOf(t), v = cat === 'VEH' || cat === 'EW'; return { ...t, cat, fy: fyOf(t.date), ch: v ? getCh(t.narr) : null, frame: v ? getFrame(t.narr) : '', m: null }; });
/** हर sheet का Opening / Closing जो लिखा है, और असल में जो होना चाहिए (+ = आपको देना) */
function chain(sheets) {
  let run = 0;
  return stmtSheets(sheets).map(({ name, rows, a, z }, i) => {
    let dr = 0, cr = 0, open = null, closeW = null;
    for (const r of rows) {
      if (!r) continue; const f = num(r[5]) || 0, g = num(r[6]) || 0, ac = S0(r[2]).trim().toUpperCase(), ac2 = [r[1], r[2], r[3]].map(x => S0(x).trim().toUpperCase());
      if (ac === 'OPENING BALANCE') { const v = f || g || num(r[3]) || 0; if (v) open = r[1] === 'To' ? v : -v; continue; }
      if (ac2.includes('CLOSING BALANCE')) { const v = f || g || num(r[3]) || 0; if (v) closeW = r[1] === 'By' ? v : -v; continue; }
      if ((r[1] !== 'To' && r[1] !== 'By') || !dateOf(r[0])) continue; dr += f; cr += g;
    }
    const want = i ? run : open || 0, close = want + dr - cr; run = close;
    return { name, fy: fyOf(a), a, z, open, want, dr, cr, close, closeW, asIs: (open || 0) + dr - cr, bad: i > 0 && ab((open || 0) - want) > 1 };
  });
}

// ══════════════ Ledger पढ़ना ═════════════════════════════════════════════════
/** Excel के कॉलम नाम से पहचानते हैं (Date / Particulars / CH No / Vch Type / Vch No / Dabit / Cradit / Accesories) */
export function ledgerCols(rows) {
  const nm = v => S0(v).toLowerCase().replace(/[^a-z]/g, ''); let hdr = -1;
  for (let i = 0; i < Math.min(rows.length, 25); i++) { const r = rows[i] || []; if (r.some(v => nm(v) === 'date') && r.some(v => nm(v).startsWith('particular')) && r.some(v => /^d[ae]bit/.test(nm(v)))) { hdr = i; break; } }
  if (hdr < 0) return { found: false, hdr: 0, date: 0, part: 1, ch: 2, vt: 3, vn: 4, dr: 5, cr: 6, acc: 9 };
  const r = rows[hdr], pick = (re, d) => { const i = r.findIndex(v => re.test(nm(v))); return i >= 0 ? i : d; };
  return { found: true, hdr, date: pick(/^date$/, 0), part: pick(/^particular/, 1), ch: pick(/^ch(no)?$|^challan/, 2), vt: pick(/^vchtype/, 3), vn: pick(/^vchno/, 4), dr: pick(/^d[ae]bit/, 5), cr: pick(/^cr[ae]dit/, 6), acc: pick(/^acce/, 9) };
}
function parseLedger(rows, C) {
  const L = [], notes = []; let prev = '';
  rows.slice(C.hdr + 1).forEach((r, i) => {
    if (!r || !r.length) return; const row = i + C.hdr + 2, ch = r[C.ch], vt = r[C.vt], vn = r[C.vn], p = S0(r[C.part]).trim(), e0 = v => v === null || v === undefined || v === '';
    const dT = typeof r[C.dr] === 'string' ? r[C.dr] : '', cT = typeof r[C.cr] === 'string' ? r[C.cr] : ''; let dab = num(r[C.dr]); const cra = num(r[C.cr]);
    if (p === '' && dab === null && cra === null && !dT && !cT) return;
    if (p === '' && e0(ch) && e0(vt) && e0(vn)) return;                                                 // महीने की जोड़ वाली पंक्ति
    if (/^(GRAND\s+)?TOTAL$/i.test(p) || vn === 'Total') return;
    const dd = dateOf(r[C.date]); let d = dd?.d || '';
    if (dd?.bad) notes.push({ row, t: `तारीख़ "${S0(r[C.date]).replace('~', '')}" होती ही नहीं, ${dmy(d)} मानी`, p });
    if (!d) { if (!e0(r[C.date])) notes.push({ row, t: `तारीख़ "${S0(r[C.date])}" पढ़ी नहीं गई, ऊपर वाली ${dmy(prev)} ली`, p }); d = prev; } if (!d) return; prev = d;
    const chv = isCh(ch) ? ch : isCh(vt) ? vt : null, P = p.toUpperCase(), V = typeof vt === 'string' ? vt.toUpperCase() : '';
    const ret = V.includes('RTRN') || V.includes('RETURN TO') || /RETURN|RTRN|वापस/i.test(`${dT} ${cT}`);
    const cat = chv ? 'VEH' : P.includes('TDS') ? 'TDS' : P.startsWith('EW') || /EW|WARRENTY|WARRANTY/.test(V) || P.includes('WARRANT') || (P.startsWith('TO (') && P.includes('EW')) ? 'EW' : P.includes('PARTS') || P.includes('ACCESS') || V.includes('OTC') ? 'OTC' : 'OTHER';
    if (dab === null && cra === null && typeof vt === 'number' && !chv && num(r[C.acc])) dab = num(r[C.acc]);
    if (chv && !(dab > 0) && !(cra > 0)) dab = 0;
    if (cat === 'TDS' && dab === null && cra === null) { dab = 0; notes.push({ row, t: 'TDS की रक़म ख़ाली है', p }); }
    const base = { row, date: d, n: dayNo(d), fy: fyOf(d), desc: p, ch: chv, ret, tag: typeof ch === 'string' ? ch.trim() : '', m: null };
    if (dab !== null && (dab > 0 || cat === 'TDS' || chv)) L.push({ ...base, cat, side: 'D', amt: dab || 0 });
    if (cra > 0) L.push({ ...base, cat: chv ? 'VEH' : P.includes('DISCOUNT') ? 'DISC' : 'PAY', side: 'C', amt: cra });
  });
  const seen = new Map();
  return { notes, L: L.filter(e => { if (!e.ch) return true; const k = `${e.ch}|${e.side}|${e.amt}|${e.desc.slice(0, 15)}`; if (seen.has(k)) { notes.push({ row: e.row, t: `चालान ${e.ch} यही रक़म पंक्ति ${seen.get(k)} में भी है, एक ही बार गिना`, p: e.desc }); return false; } seen.set(k, e.row); return true; }) };
}

/** import के समय की छोटी जानकारी: कितनी entries, कब से कब तक, कुल Dr / Cr */
export function peekLedger(rows) {
  const C = ledgerCols(rows); if (!C.found) return null; learnChallans(rows, C);
  const { L, notes } = parseLedger(rows, C); if (!L.length) return null; const t = sd => r2(L.reduce((x, e) => x + (e.side === sd ? e.amt : 0), 0));
  return { n: L.length, a: L.reduce((m, e) => (e.date < m ? e.date : m), L[0].date), z: L.reduce((m, e) => (e.date > m ? e.date : m), L[0].date), dr: t('D'), cr: t('C'), notes: notes.length };
}

// ══════════════ मिलाने के तरीक़े ═══════════════════════════════════════════════
/* एक अंक अलग या दो पड़ोसी अंक उलटे (15751↔15701, 15726↔15762) */
function chTypo(a, b) {
  const x = String(a), y = String(b); if (x === y || x.length !== y.length) return false;
  const d = []; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) d.push(i);
  return d.length === 1 || (d.length === 2 && d[1] - d[0] === 1 && x[d[0]] === y[d[1]] && x[d[1]] === y[d[0]]);
}
function greedy(A, B, wins, tol) {
  for (const w of wins) {
    const c = []; for (const l of A) { if (l.m) continue; for (const s of B) { if (s.m) continue; const dd = ab(l.n - s.n); if (dd <= w && ab(l.amt - s.amt) <= tol) c.push([dd, ab(l.amt - s.amt), l, s]); } }
    c.sort((a, b) => a[0] - b[0] || a[1] - b[1]); for (const [, , l, s] of c) if (!l.m && !s.m) { l.m = s; s.m = l; }
  }
}
/* एक तरफ़ की एक entry = दूसरी तरफ़ की कई का जोड़ */
function groups(A, B, days, maxk) {
  for (const [big, sm] of [[B, A], [A, B]]) for (const b of big.filter(x => !x.m).sort((x, y) => y.amt - x.amt)) {
    if (b.m) continue; const cand = sm.filter(x => !x.m && ab(x.n - b.n) <= days && x.amt < b.amt + TOL).sort((x, y) => ab(x.n - b.n) - ab(y.n - b.n)).slice(0, 18); let f = null;
    const dfs = (i, sum, pick) => { if (f) return; if (pick.length >= 2 && ab(sum - b.amt) <= TOL + .5 * pick.length) { f = pick.slice(); return; } if (pick.length >= maxk) return; for (let j = i; j < cand.length; j++) { pick.push(cand[j]); dfs(j + 1, sum + cand[j].amt, pick); pick.pop(); if (f) return; } };
    dfs(0, 0, []); if (f) { b.m = f; f.forEach(c => { c.m = b; }); }
  }
}
function bulk(A, B, days) {
  const T = .015;
  for (const [big, sm] of [[A, B], [B, A]]) for (const b of big.filter(x => !x.m && x.amt >= 50000).sort((a, c) => c.amt - a.amt)) {
    const cands = sm.filter(s => !s.m && ab(s.n - b.n) <= days && s.amt < b.amt * 1.5).sort((a, c) => c.amt - a.amt); if (cands.length < 2) continue;
    const pick = []; let sum = 0; for (const c of cands) { if (sum >= b.amt * (1 - T) && sum <= b.amt * (1 + T)) break; if (sum + c.amt <= b.amt * (1 + T)) { pick.push(c); sum += c.amt; } }
    if (pick.length >= 2 && ab(sum - b.amt) <= b.amt * T) { b.m = pick; pick.forEach(s => { s.m = b; }); }
  }
}
/* बराबर रक़म वाली कई policies (13 × 694.47) में से target जोड़ने वाला समूह */
function multiSum(cands, target, tol) {
  const by = new Map(); cands.forEach(c => { const k = c.amt.toFixed(2); by.set(k, [...(by.get(k) || []), c]); });
  const gs = [...by].map(([k, l]) => ({ a: +k, l })).filter(g => g.a > 0).sort((x, y) => y.a - x.a); let best = null, steps = 0;
  const dfs = (gi, sum, pick) => { if (best || ++steps > 200000) return; if (pick.length >= 2 && ab(sum - target) <= tol) { best = pick.slice(); return; } if (gi >= gs.length || sum > target + tol) return; const g = gs[gi], K = Math.min(g.l.length, Math.floor((target + tol - sum) / g.a + 1e-9)); for (let k = K; k >= 0; k--) { for (let i = 0; i < k; i++) pick.push(g.l[i]); dfs(gi + 1, sum + k * g.a, pick); for (let i = 0; i < k; i++) pick.pop(); if (best) return; } };
  dfs(0, 0, []); return best;
}
/* Ledger की "To (10 x EW)" एक लाइन = Statement की 10 policies. तीन क्रम आज़माकर जिसमें सबसे कम बचे वही */
function matchEW(A, B) {
  const reset = () => { A.forEach(l => { l.m = null; }); B.forEach(s => { s.m = null; }); }, single = l => B.some(s => ab(s.amt - l.amt) <= 2), W = [0, 3, 10, 31, 92];
  const lumps = () => { for (const l of A.slice().sort((a, b) => b.amt - a.amt)) { if (l.m) continue; const c = B.filter(s => !s.m && ab(s.n - l.n) <= 60 && s.amt <= l.amt + 3).sort((a, b) => ab(a.n - l.n) - ab(b.n - l.n)); if (c.length < 2) continue; const pick = multiSum(c, l.amt, 2); if (pick) { l.m = pick; pick.forEach(s => { s.m = l; }); } } };
  let best = null;
  for (const fn of [() => { lumps(); greedy(A, B, W, 2); }, () => { greedy(A.filter(single), B, [0], 2); lumps(); greedy(A, B, W, 2); }, () => { greedy(A.filter(single), B, [0, 3, 10], 2); lumps(); greedy(A, B, W, 2); }]) {
    reset(); fn(); const all = [...A, ...B], left = all.filter(x => !x.m).length, late = A.reduce((t, l) => t + (l.m ? Math.min(...[].concat(l.m).map(s => ab(s.n - l.n))) : 0), 0);
    if (!best || left < best.left || (left === best.left && late < best.late)) best = { left, late, snap: all.map(x => [x, x.m]) };
  }
  best.snap.forEach(([x, m]) => { x.m = m; });
}

// ── HDB: एक entry में कई ग्राहक. सिर्फ़ VP Honda के नाम मिलाते हैं, HADA / HOWRAH वाले नहीं ──
function hdbSegs(narr) {
  const T = S0(narr).toUpperCase().replace(/\bTA\s*ADJUSTMENT\b/g, ' ').replace(/\bHDB\b/g, ' ').replace(/\s+/g, ' '), out = []; let dealer = 'VP', m;
  const re = /((?:HADA|HANDA|HOWRAH)\s*(?:HONDA|MOTORS))|(V\s*\.?\s*P\s*\.?\s*HONDA|\bVP\b)|([A-Z][A-Z .\/&']*?)\s*[-=]\s*(\d{3,6})(?!\d)/g;
  while ((m = re.exec(T))) {
    if (m[1]) dealer = m[1].replace(/\s+/g, ' '); else if (m[2]) dealer = 'VP';
    else out.push({ name: m[3].replace(/\b(S|D|W)\s*\/\s*O\b.*$/, '').replace(/\b(AND|TA|ADJUSTMENT|HDB)\b/g, ' ').replace(/\s+/g, ' ').trim(), full: m[3].trim(), amt: +m[4], dealer });
  }
  return out;
}
const nk = s => S0(s).toUpperCase().replace(/\b(S|D|W)\s*\/\s*O\b.*$/, '').replace(/[^A-Z]/g, '');
const nmMatch = (a, b) => { a = nk(a); b = nk(b); return a.length > 2 && b.length > 2 && (a.startsWith(b.slice(0, 4)) || b.startsWith(a.slice(0, 4))); };
const lev1 = (a, b) => { if (a === b) return true; if (ab(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return a.length === b.length ? a.slice(i + 1) === b.slice(i + 1) : a.length > b.length ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i); };
const nmFuzzy = (t, name) => { const w = nk(S0(name).split(/\s+/)[0]); return w.length > 3 && S0(t).toUpperCase().split(/[^A-Z]+/).some(x => x.length > 3 && lev1(x, w)); };
const nmIn = (t, name) => { const k = nk(name).slice(0, 5); return k.length > 2 && S0(t).toUpperCase().replace(/[^A-Z]/g, '').includes(k); };
function matchHDB(A, B) {
  const hd = [];
  for (const se of B.filter(s => !s.m && /HDB/i.test(s.acct))) {
    const segs = hdbSegs(se.narr); let sum = 0, cut = -1;
    for (let i = 0; i < segs.length; i++) { sum += segs[i].amt; if (ab(sum - se.amt) <= 2) { cut = i; break; } if (sum > se.amt + 2) break; }
    if (cut < 0) continue; se.hdb = segs.slice(0, cut + 1); se.m = []; se.hdb.forEach(g => { g.se = se; }); hd.push(se);
  }
  const V = hd.flatMap(se => se.hdb.filter(g => g.dealer === 'VP')), near = se => A.filter(l => !l.m && ab(l.n - se.n) <= 60), take = (g, l, weak) => { l.m = g.se; l.seg = g; g.le = l; g.weak = weak; g.se.m.push(l); };
  for (const g of V) { const l = near(g.se).find(x => ab(x.amt - g.amt) <= 1 && nmMatch(x.desc, g.name)); if (l) take(g, l); }
  for (const g of V) { if (g.le) continue; const l = near(g.se).filter(x => x.amt > g.amt + 1 && nmMatch(x.desc, g.name)).sort((a, b) => ab(a.n - g.se.n) - ab(b.n - g.se.n))[0]; if (l) take(g, l); }
  for (const g of V) { if (g.le) continue; const l = near(g.se).find(x => ab(x.amt - g.amt) <= 1 && !/HDB|VP HONDA|\bFIN/i.test(x.desc)); if (l) take(g, l, true); }
  const left = V.filter(g => !g.le);
  for (const tol of [2, 150]) for (const l of A.filter(x => !x.m && x.amt >= 30000).sort((a, b) => b.amt - a.amt)) {
    const cand = left.filter(g => !g.le && ab(g.se.n - l.n) <= 60 && g.amt <= l.amt + tol).sort((a, b) => ab(a.se.n - l.n) - ab(b.se.n - l.n)).slice(0, 16); let f = null;
    const dfs = (i, sum, pick) => { if (f) return; if (pick.length >= 2 && ab(sum - l.amt) <= tol) { f = pick.slice(); return; } if (pick.length >= 9) return; for (let j = i; j < cand.length; j++) { if (sum + cand[j].amt > l.amt + tol) continue; pick.push(cand[j]); dfs(j + 1, sum + cand[j].amt, pick); pick.pop(); if (f) return; } };
    dfs(0, 0, []); if (f) { l.m = [...new Set(f.map(g => g.se))]; l.lump = f; f.forEach(g => { g.le = l; g.se.m.push(l); }); }
  }
  for (const se of hd) for (const g of se.hdb) {                                                        // बाक़ी रक़म दूसरी Receipt से आई (HDB 24,662 + ICICI 44,679)
    const l = g.le; if (!l || l.lump || l.extra) continue; const rem = l.amt - g.amt; if (rem <= 1) continue;
    const o = B.find(x => !x.m && !x.hdb && ab(x.amt - rem) <= 1 && ab(x.n - l.n) <= 60 && nmIn(x.narr, g.name)); if (o) { o.m = l; l.extra = o; }
  }
}

// ══════════════ मॉडल और finance के नाम ═════════════════════════════════════════
export function modelOf(t) {
  const s = ` ${S0(t).toUpperCase().replace(/[-./()_]/g, ' ').replace(/\s+/g, ' ')} `, z = s.replace(/ /g, '');
  const f = /ANV/.test(z) ? 'SP 125 Anniversary' : /SP16\d/.test(z) ? 'SP 160' : /SHSP|SP1?\d*|SP(DLX|DIS|DR)/.test(z) && /SP/.test(s) ? 'SP 125' : /UNICORN/.test(z) ? 'Unicorn' : /HORNET/.test(z) ? 'Hornet' : /DIO/.test(z) ? 'Dio' : /LIVO/.test(z) ? 'Livo' : /CD1?1?0?/.test(z) ? 'CD 110' : /ACT[A-Z]*\s?125/.test(s) || /ACT[A-Z]*125/.test(z) ? 'Activa 125' : /ACT/.test(z) ? 'Activa 110' : /(SH[A-Z]*|SINE)100/.test(z) ? 'Shine 100' : /(SH[A-Z]*|SINE)125|SHS/.test(z) ? 'Shine 125' : '';
  if (!f) return ''; const v = /HSMART/.test(z) ? 'H-Smart ' : '';
  return `${f} ${v}${/DLX|DISC|DIS|DX/.test(z) ? 'DLX' : /STD|DRUM|DR/.test(z) ? 'STD' : ''}`.trim();
}
const FIN = [[/HDB/, 'HDB Financial'], [/IDFC/, 'IDFC First'], [/TATA/, 'Tata Capital'], [/SHI?RI?RAM/, 'Shriram Finance'], [/BAJAJ/, 'Bajaj Finance'], [/HERO/, 'Hero FinCorp'], [/MAHINDRA|MMFSL/, 'Mahindra Finance'], [/CHOLA/, 'Cholamandalam'], [/KOTAK/, 'Kotak'], [/TVS/, 'TVS Credit'], [/L\s*&\s*T|LNT/, 'L&T Finance'], [/MUTHOOT/, 'Muthoot'], [/INDUSIND/, 'IndusInd']];
const finName = t => { const T = S0(t).toUpperCase(); return FIN.find(([re]) => re.test(T))?.[1] || ''; }, MODE = /^(CASH|DD|CHEQUE|CHQ|YONO|YONU|ONLINE|UPI|NEFT|RTGS|IMPS|BANK|PAY|ADVANCE|CARD|TDS)$/i;
const finL = e => (e.cat !== 'PAY' ? '' : finName(e.tag) || finName(e.desc) || (/^[A-Za-z][A-Za-z .&-]{1,24}$/.test(e.tag) && !MODE.test(e.tag) && !/\bx\b/i.test(e.tag) ? e.tag.replace(/\b\w/g, c => c.toUpperCase()) : ''));
const finS = e => (e.cat !== 'PAY' ? '' : finName(e.acct) || (/FINANC|CAPITAL|FINCORP|LEASING|CREDIT/i.test(e.acct) ? e.acct.replace(/[^A-Za-z ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 28) : ''));
export const acctShort = a => S0(a).split(/\s+-|-\d/)[0].replace(/\s+/g, ' ').trim();
const first = s => S0(s).split('\n')[0].trim();
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

// ══════════════ पूरा मिलान ═══════════════════════════════════════════════════
/** led = Ledger sheet की पंक्तियाँ, stmt = [{ name, rows }] (हर वित्तीय साल की sheet) */
export function analyze(led, stmt, { from = '', to = '' } = {}) {
  const C = ledgerCols(led); learnChallans(led, C);
  let SE = parseStmt(stmt); const { L: LE, notes } = parseLedger(led, C), CHN = chain(stmt);
  if (!SE.length) throw new Error('Statement में कोई entry नहीं मिली। उसमें To / By वाली तारीख़ की पंक्तियाँ चाहिए।');
  if (!LE.length) throw new Error('Ledger sheet में कोई entry नहीं मिली।');
  // मिलान की अवधि: Statement जितने समय की है उतनी ही. बाक़ी Ledger अलग रखते हैं, ग़लती नहीं गिनते
  const auto = [CHN[0].a, CHN.reduce((m, c) => (c.z > m ? c.z : m), '')], start = from || auto[0], end = to || auto[1], n0 = dayNo(start), n1 = dayNo(end), custom = !!(from || to), GR = 5;
  if (custom) SE = SE.filter(e => e.n >= n0 && e.n <= n1); if (!SE.length) throw new Error('इन तारीख़ों के बीच Statement में कोई entry नहीं है।');
  const inP = e => e.n >= n0 && e.n <= n1, pool = e => e.n >= n0 - GR && e.n <= n1 + GR, of = (l, c) => l.filter(e => e.cat === c);

  // 🚗 गाड़ी: चालान नंबर से; न मिले तो एक-अंक की ग़लती; चालान लिखा ही न हो तो रक़म और तारीख़ से
  const Lv = LE.filter(e => e.cat === 'VEH' && e.side === 'D'), Sv = SE.filter(e => e.cat === 'VEH' && e.side === 'D'), pair = (l, s) => { l.m = s; s.m = l; l.eff = s.ch; };
  for (const s of Sv) { if (!s.ch) continue; const l = Lv.filter(x => x.ch === s.ch && !x.m).sort((a, b) => (ab(a.amt - s.amt) > TOL) - (ab(b.amt - s.amt) > TOL) || ab(a.n - s.n) - ab(b.n - s.n))[0]; if (l) pair(l, s); }
  for (const w of [15, 400]) { const c = []; for (const l of Lv) { if (l.m || !pool(l)) continue; for (const s of Sv) if (!s.m && s.ch && chTypo(l.ch, s.ch) && ab(l.amt - s.amt) <= TOL && ab(l.n - s.n) <= w) c.push([ab(l.ch - s.ch), ab(l.n - s.n), l, s]); } c.sort((a, b) => a[0] - b[0] || a[1] - b[1]); for (const [, , l, s] of c) if (!l.m && !s.m) { pair(l, s); l.typo = s.ch; } }
  for (const s of Sv) if (!s.m && !s.ch) { const l = Lv.filter(x => !x.m && pool(x) && ab(x.amt - s.amt) <= TOL && ab(x.n - s.n) <= 15).sort((a, b) => ab(a.n - s.n) - ab(b.n - s.n))[0]; if (l) { s.ch = l.ch; s.noCh = true; pair(l, s); } }
  for (const cat of ['OTC', 'TDS', 'DISC', 'OTHER']) {
    const A = of(LE, cat).filter(pool), B = of(SE, cat); greedy(A, B, [0, 3, 10, 31, 92], TOL); if (cat !== 'OTHER') groups(A, B, 60, 5);
    if (cat === 'TDS') for (const l of A) if (!l.m) { const s = B.find(x => !x.m && ab(l.n - x.n) <= 10); if (s) { l.m = s; s.m = l; } }
    if (cat === 'OTC') for (const l of A) if (!l.m) { const s = B.filter(x => !x.m && ab(l.n - x.n) <= 3 && ab(x.amt - l.amt) <= Math.max(10, l.amt * .1)).sort((a, b) => ab(a.amt - l.amt) - ab(b.amt - l.amt))[0]; if (s) { l.m = s; s.m = l; } }      // वही दिन, रक़म थोड़ी अलग → "रक़म अलग"
  }
  { const A = of(LE, 'PAY').filter(pool), B = of(SE, 'PAY'); greedy(A, B, [0, 3, 10, 31, 92], TOL); greedy(A, B, [0, 3, 10], 2.5); matchHDB(A, B); groups(A, B, 60, 8); bulk(A, B, 120);
    for (const l of A) { if (l.m || l.amt < 1000) continue; const w = nk(l.desc).slice(0, 5); if (w.length < 4) continue; const s = B.find(x => !x.m && !x.hdb && ab(x.amt - l.amt) <= 10 && ab(x.n - l.n) <= 45 && nk(x.narr).includes(w)); if (s) { l.m = s; s.m = l; } } }
  matchEW(of(LE, 'EW').filter(e => e.side === 'D' && pool(e)), of(SE, 'EW'));

  // ── हर entry एक ही समूह में ──
  const box = new Map(), put = (k, sd, e) => { if (!box.has(k)) box.set(k, { L: [], S: [] }); box.get(k)[sd].push(e); }, keyRow = {};
  for (const l of of(LE, 'VEH').sort((a, b) => (a.side !== 'D') - (b.side !== 'D') || a.row - b.row)) { let k; if (l.side === 'D') { k = l.m ? l.eff ?? l.ch : l.ch; if (!l.m && Lv.some(x => x !== l && x.ch === l.ch && x.m)) k = `${l.ch}d${l.row}`; keyRow[l.row] = k; } else k = keyRow[l.row] ?? l.ch; put(k, 'L', l); }
  for (const s of of(SE, 'VEH')) put(s.ch ?? `x${s.ref}`, 'S', s);
  const par = new Map(), find = x => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; }, rest = [...LE, ...SE].filter(e => e.cat !== 'VEH'), isL = new Set(LE);
  rest.forEach(e => par.set(e, e)); rest.forEach(e => [].concat(e.m || [], e.extra || []).forEach(x => par.has(x) && par.set(find(e), find(x))));
  const comp = new Map(); rest.forEach(e => { const r = find(e); if (!comp.has(r)) comp.set(r, { L: [], S: [] }); comp.get(r)[isL.has(e) ? 'L' : 'S'].push(e); });
  const ewFrame = {}; of(SE, 'EW').forEach(e => { if (e.ch && e.frame) ewFrame[e.ch] ||= e.frame; }); const ewCh = {}; of(SE, 'EW').forEach(e => e.ch && (ewCh[e.ch] ||= []).push(e));
  const sum = (l, sd) => r2(l.reduce((t, x) => t + (x.side === sd ? x.amt : 0), 0)), G = [], keys = new Set(), later = [], before = [];
  const add = (cat, g, no, dup) => {
    if (!g.S.length && !g.L.some(inP)) { (g.L[0].n > n1 ? later : before).push(...g.L); return; }
    const L = g.L.slice().sort((a, b) => a.n - b.n), S = g.S.slice().sort((a, b) => a.n - b.n), l0 = L.find(x => x.side === 'D') || L[0], s0 = S.find(x => x.side === 'D') || S[0];
    const lD = sum(L, 'D'), lC = sum(L, 'C'), sD = sum(S, 'D'), sC = sum(S, 'C'), dDr = r2(lD - sD), dCr = r2(lC - sC), eff = r2(dCr - dDr), why = [], ret = L.some(x => x.ret), ld = l0?.date || '', sd = s0?.date || '', late = ld && sd ? Math.min(...L.flatMap(a => S.map(b => ab(a.n - b.n)))) : 0;
    let kind = !S.length ? 'onlyL' : !L.length ? 'onlyS' : ab(dDr) <= SMALL && ab(dCr) <= SMALL ? 'ok' : ab(eff) <= SMALL ? 'net' : 'amt', name, model = '', frame = '';
    if (dup) kind = 'dup';
    if (cat === 'VEH') {
      model = modelOf(l0?.desc) || modelOf(s0?.narr); name = `चालान ${no || 'नंबर नहीं'}`; frame = S.find(x => x.frame)?.frame || ewFrame[no] || '';
      if (ret && !lD === !lC && lD === lC && sD - sC > SMALL) { kind = 'ret'; why.push(`गाड़ी वापस की थी, पर सुराना ने ${inr(sD - sC)} अब भी लगा रखे हैं। Credit note लें।`); }
      const ty = L.find(x => x.typo); if (ty) why.push(`चालान नंबर अलग लिखा है: Ledger में ${ty.ch}, Statement में ${no}`); if (S.some(x => x.noCh)) why.push('Statement में चालान नंबर नहीं लिखा, रक़म और तारीख़ से मिलाया');
      if (sC > 0) why.push(sC >= sD - 1 && sC <= sD + 1 ? `सुराना ने पूरी entry वापस ली (${inr(sC)})` : sC > sD ? `सुराना ने ${inr(sD)} लगाकर ${inr(sC)} वापस किए, ${inr(sC - sD)} ज़्यादा` : `सुराना ने बाद में ${inr(sC)} कम किए`);
      if (ewCh[no]) why.push(`इसी चालान की EW policy अलग लगी है: ${ewCh[no].map(e => inr(e.amt)).join(' + ')}`);
    } else if (cat === 'EW') name = L.length ? (S.length > 1 ? `EW × ${S.length}` : first(l0.desc)) : `EW ${s0.narr.replace(/C\s*H\.?\s*N.*$/i, '').slice(0, 40)}`.trim();
    else if (cat === 'OTC') name = l0 ? first(l0.desc).replace(/Purches|Purces/i, 'Purchase') : 'पार्ट्स का बिल';
    else if (cat === 'PAY') name = l0 ? (L.length > 1 ? L.map(x => first(x.desc)).join(' + ') : first(l0.desc).replace(/^Parts Purc?ch?es/i, 'पार्ट्स के बिल का पैसा')) : `${acctShort(s0.acct)} ${s0.narr}`.trim();
    else name = first(l0?.desc) || s0.narr || s0.acct;
    name = S0(name).replace(/\s+/g, ' ').slice(0, 90) || CAT[cat][1];
    const act = L.some(x => x.cat === 'PAY' && /PARTS|ACCESS/i.test(x.desc));
    if (kind === 'onlyL') why.push(cat === 'PAY' ? (act ? 'पार्ट्स का बिल सुराना ने चढ़ाया, पर इसका पैसा जमा नहीं दिखाया' : 'यह पैसा आपके Ledger में दिया हुआ है, सुराना ने जमा नहीं दिखाया') : cat === 'DISC' ? 'यह छूट सुराना ने नहीं दी' : 'आपके Ledger में है, सुराना ने नहीं लगाया');
    if (kind === 'onlyS') why.push(s0.side === 'C' ? 'सुराना ने जमा दिखाया, आपके Ledger में नहीं है' : 'सुराना ने लगाया, आपके Ledger में नहीं है');
    if (kind === 'amt') { if (ab(dDr) > SMALL) why.push(dDr < 0 ? `सुराना ने ${inr(dDr)} ज़्यादा लगाए (आपके हिसाब से ${inr(lD)}, उन्होंने ${inr(sD)})` : `सुराना ने ${inr(dDr)} कम लगाए (आपके हिसाब से ${inr(lD)}, उन्होंने ${inr(sD)})`); if (ab(dCr) > SMALL) why.push(dCr > 0 ? `सुराना ने ${inr(dCr)} कम जमा किए (आपने ${inr(lC)} दिए, उन्होंने ${inr(sC)} चढ़ाए)` : `सुराना ने ${inr(dCr)} ज़्यादा जमा किए`); }
    if (kind === 'net') why.push('कुल मिलाकर बराबर है, पर Dr और Cr की रक़म अलग-अलग लिखी है'); if (kind === 'dup') why.push('यह चालान आपके Ledger में दो बार है');
    S.forEach(s => s.hdb?.forEach(h => { if (h.dealer !== 'VP') why.push(`${h.dealer} का नाम ${h.full} ${inr(h.amt)} आपके खाते में चढ़ा है`); else if (!h.le) why.push(`HDB की entry में ${h.full} ${inr(h.amt)} है, आपके Ledger में यह नाम नहीं`); else if (h.weak) why.push(`रक़म मिली पर नाम अलग: ${h.full} और ${first(h.le.desc)}`); }));
    if (late > 0) why.push(`तारीख़ ${late} दिन अलग: Ledger ${dmy(ld)}, Statement ${dmy(sd)}`);
    const sig = S.length ? S.map(s => `${s.date}${s.side}${s.vno}${s.amt}`).join() : L.map(l => `${l.date}${l.side}${l.desc.slice(0, 12)}${l.amt}`).join();
    let key = hash(`${cat}${kind === 'dup' ? 'd' : ''}${sig}`); for (let i = 2, k = key; keys.has(key); i++) key = `${k}x${i}`; keys.add(key);      // एक जैसी दो entries (17 मई को ₹282 दो बार) की भी अलग पहचान
    G.push({ id: G.length, key, cat, no: no || null, name, model, frame, L, S, ld, sd, date: sd || ld, fy: fyOf(sd || ld), late, lD, lC, sD, sC, dDr, dCr, eff, kind, why, ret, rev: cat === 'VEH' && sC > 0, fin: S.map(finS).find(Boolean) || L.map(finL).find(Boolean) || '' });
  };
  for (const [k, g] of box) add('VEH', g, parseInt(k, 10) || null, /^\d+d\d+$/.test(k)); comp.forEach(g => add((g.S[0] || g.L[0]).cat, g));
  G.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id)); G.forEach((g, i) => { g.id = i; });

  // ── दाम: मॉडल-वार कब कितना, और उसी समय बाक़ी से अलग दाम ──
  const cars = G.filter(g => g.cat === 'VEH' && g.sD > 0 && g.model && !g.rev).map(g => ({ g, m: g.model, d: g.sd, n: dayNo(g.sd), p: g.S.filter(s => s.side === 'D')[0].amt })), pm = {}; cars.forEach(c => (pm[c.m] ||= []).push(c));
  const PT = 50, same = (a, b) => ab(a - b) <= PT, prices = Object.entries(pm).map(([m, l]) => {
    l.sort((a, b) => a.n - b.n);
    for (const c of l) { const near = l.filter(x => x !== c && ab(x.n - c.n) <= 7), cnt = {}; near.forEach(x => { cnt[x.p] = (cnt[x.p] || 0) + 1; }); const [tp, tn] = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0] || []; c.odd = tn >= 2 && !same(+tp, c.p) && !near.some(x => same(x.p, c.p)) ? +tp : 0; }
    for (let i = l.length - 1; i >= 0; i--) if (l[i].odd) { const nx = l.slice(i + 1).find(x => !x.odd); if (nx && same(nx.p, l[i].p)) l[i].odd = 0; }                                   // नया दाम यहीं से शुरू हुआ, यह ग़लती नहीं
    let steps = []; const push = c => { const z = steps.at(-1); if (z && same(z.p, c.p)) { z.n++; z.z = c.d; z.c.push(c); z.p = c.p; } else steps.push({ p: c.p, a: c.d, z: c.d, n: 1, c: [c] }); };
    l.forEach(c => !c.odd && push(c));
    for (let go = true; go;) { go = false; for (let i = 1; i < steps.length - 1; i++) if (steps[i].n <= 2 && same(steps[i - 1].p, steps[i + 1].p) && steps[i - 1].n + steps[i + 1].n > steps[i].n) { const o = steps[i].c; o.forEach(c => { c.odd = steps[i + 1].p; }); steps = []; l.forEach(c => !c.odd && push(c)); go = true; break; } }     // बीच में एक-दो गाड़ी अलग दाम पर
    return { m, n: l.length, l, steps };
  }).sort((a, b) => b.n - a.n).map(p => ({ m: p.m, n: p.n, now: p.steps.at(-1).p, first: p.steps[0].p, last: p.l.at(-1).d, steps: p.steps.map(({ c, ...z }) => ({ ...z, g: c.map(x => x.g.id) })), odd: p.l.filter(c => c.odd).map(c => ({ id: c.g.id, no: c.g.no, d: c.d, p: c.p, usual: c.odd, n: c.n })) }));
  prices.forEach(p => p.odd.forEach(o => { o.as = prices.find(q => q !== p && q.steps.some(z => same(z.p, o.p) && dayNo(z.a) <= o.n + 45 && dayNo(z.z) >= o.n - 45))?.m || ''; const g = G[o.id]; g.odd = o; if (g.kind === 'amt') g.why.push(`उसी समय ${p.m} की बाक़ी गाड़ियाँ ${inr(o.usual)} की लगीं, यह ${inr(o.p)} की`); }));

  // ── दिन, महीना, साल ──
  const tally = keyOf => { const m = {}; G.forEach(g => { for (const s of g.S) { const x = (m[keyOf(s.date)] ||= { lD: 0, lC: 0, sD: 0, sC: 0, veh: 0, g: new Set() }); x[s.side === 'D' ? 'sD' : 'sC'] += s.amt; x.g.add(g.id); if (g.cat === 'VEH' && s.side === 'D') x.veh++; } for (const l of g.L) { const x = (m[keyOf(l.date)] ||= { lD: 0, lC: 0, sD: 0, sC: 0, veh: 0, g: new Set() }); x[l.side === 'D' ? 'lD' : 'lC'] += l.amt; x.g.add(g.id); } }); let bs = custom ? 0 : CHN[0].open || 0, bl = bs; return Object.keys(m).sort().map(k => { const x = m[k]; bs += x.sD - x.sC; bl += x.lD - x.lC; const ids = [...x.g].sort((a, b) => a - b), bad = ids.filter(i => G[i].kind !== 'ok').length, dD = r2(x.lD - x.sD), dC = r2(x.lC - x.sC); return { k, lD: r2(x.lD), lC: r2(x.lC), sD: r2(x.sD), sC: r2(x.sC), dD, dC, veh: x.veh, g: ids, bad, bs: r2(bs), bl: r2(bl), st: bad ? 'bad' : ab(dD) > SMALL * ids.length || ab(dC) > SMALL * ids.length ? 'late' : 'ok' }; }); };
  const days = tally(d => d), months = tally(d => d.slice(0, 7)), fys = tally(fyOf).map(f => ({ ...f, c: CHN.find(c => c.fy === f.k) || null }));
  if (months.length) { const have = new Set(months.map(m => m.k)); let [y, mo] = months[0].k.split('-').map(Number); const lastK = months.at(-1).k, out = []; let p = null; for (;;) { const k = `${y}-${String(mo).padStart(2, '0')}`; const m = have.has(k) ? months.find(x => x.k === k) : { k, lD: 0, lC: 0, sD: 0, sC: 0, dD: 0, dC: 0, veh: 0, g: [], bad: 0, bs: p?.bs || 0, bl: p?.bl || 0, st: 'none' }; out.push(m); p = m; if (k >= lastK || out.length > 240) break; mo++; if (mo > 12) { mo = 1; y++; } } months.splice(0, months.length, ...out); }

  // ── बकाया और फ़र्क़ की वजह ──
  const net = (l, a, b) => r2(l.reduce((t, g) => t + g[a] - g[b], 0)), op = custom ? 0 : CHN[0].open || 0, preL = before.reduce((t, e) => t + (e.side === 'D' ? e.amt : -e.amt), 0), useL = ab(op) > 1 ? preL : 0;
  const bal = { stmt: r2(op + net(G, 'sD', 'sC')), ledger: r2(useL + net(G, 'lD', 'lC')), written: custom ? null : r2(CHN.at(-1).asIs), open: op, pre: r2(useL) }; bal.diff = r2(bal.stmt - bal.ledger); bal.now = r2(bal.ledger + later.reduce((t, e) => t + (e.side === 'D' ? e.amt : -e.amt), 0));
  const W = {}, w = (k, t, v, g, tone) => { const x = (W[k] ||= { k, t, v: 0, ids: [], tone }); x.v += v; if (!x.ids.includes(g.id)) x.ids.push(g.id); };
  G.forEach(g => { if (g.kind === 'ok') { if (g.eff) w('paise', 'पैसों के छोटे फ़र्क़', g.eff, g, ''); return; } if (ab(g.dCr) > .004) w(g.dCr > 0 ? 'notpaid' : 'extrapaid', g.dCr > 0 ? 'आपका पैसा / छूट, जो सुराना ने जमा नहीं दिखाया' : 'सुराना ने जमा दिखाया, आपके Ledger में नहीं', g.dCr, g, g.dCr > 0 ? 'bad' : 'good'); if (ab(g.dDr) > .004) w(g.dDr < 0 ? 'over' : 'under', g.dDr < 0 ? 'सुराना ने ज़्यादा लगाया या आपके Ledger में नहीं चढ़ा' : 'आपके Ledger में है, सुराना ने नहीं लगाया', -g.dDr, g, g.dDr < 0 ? 'bad' : 'good'); });
  const why = Object.values(W).map(x => ({ ...x, v: r2(x.v) })).sort((a, b) => ab(b.v) - ab(a.v)); if (ab(op - useL) > 1) why.push({ k: 'open', t: 'शुरुआती Opening और आपके पुराने Ledger का फ़र्क़', v: r2(op - useL), ids: [], tone: '' });
  const opens = custom ? [] : CHN.filter(c => c.bad).map(c => ({ key: hash(`open${c.fy}`), name: c.name, fy: c.fy, wrote: c.open || 0, want: r2(c.want), diff: r2(c.want - (c.open || 0)) }));

  // ── 🏦 Finance ──
  const F = {}; G.filter(g => g.cat === 'PAY').forEach(g => { g.L.forEach(l => { const f = finL(l) || g.S.map(finS).find(Boolean); if (!f) return; const x = (F[f] ||= { f, n: 0, l: 0, s: 0, bad: 0, ids: [] }); x.n++; x.l += l.amt; if (g.S.length) x.s += l.amt; if (g.kind !== 'ok') x.bad++; if (!x.ids.includes(g.id)) x.ids.push(g.id); }); if (!g.L.length) { const f = g.S.map(finS).find(Boolean); if (f) { const x = (F[f] ||= { f, n: 0, l: 0, s: 0, bad: 0, ids: [] }); x.s += g.sC; x.bad++; x.ids.push(g.id); } } });
  const open1 = G.filter(g => g.cat === 'PAY' && g.kind === 'onlyL'), open2 = G.filter(g => g.kind === 'onlyS' && g.sC > 0), join = [];
  for (const a of open1) for (const b of open2) { const same = ab(a.lC - b.sC) <= 1, nm = nmIn(b.S[0].narr, a.name) || nmFuzzy(b.S[0].narr, a.name); if ((same || (nm && ab(a.lC - b.sC) <= Math.max(500, a.lC * .25))) && ab(dayNo(a.ld) - dayNo(b.sd)) <= 400) join.push({ a: a.id, b: b.id, t: same && nm ? 'नाम और रक़म दोनों वही' : same ? 'रक़म वही, नाम अलग' : `नाम वही, रक़म में ${inr(a.lC - b.sC)} का फ़र्क़` }); }

  // ── 🔢 चालान क्रम, दोहरे frame ──
  const nos = [...new Set(G.filter(g => g.cat === 'VEH' && g.no && g.S.length).map(g => g.no))].sort((a, b) => a - b), series = []; nos.forEach(n => { const z = series.at(-1); if (z && n - z.b <= 150) { for (let i = z.b + 1; i < n; i++) z.miss.push(i); z.b = n; z.n++; } else series.push({ a: n, b: n, n: 1, miss: [] }); });
  const fr = {}; G.filter(g => g.cat === 'VEH' && g.frame && g.S.length && !g.rev).forEach(g => (fr[g.frame] ||= []).push(g.id));
  const lk = new Map(LE.map(e => [e.ch, e])); series.forEach(s => { s.led = s.miss.filter(n => lk.has(n)); });
  return { G, days, months, fys, chain: CHN, bal, why, opens, prices, fin: Object.values(F).sort((a, b) => b.l - a.l), join, series, frames: Object.entries(fr).filter(([, l]) => l.length > 1).map(([f, ids]) => ({ f, ids })), later: later.sort((a, b) => a.n - b.n), before, notes, start, end, custom, auto, cols: C, nL: LE.length, nS: SE.length };
}

// ══════════════ पुरानी statement file ↔ नई: सुराना ने क्या बदला ════════════════════
const words = s => S0(s).trim().split(/\s+/).filter(Boolean);
/** दो वाक्यों में कौन से शब्द बदले → [{ t, on }] (रंगने के लिए) */
export function wordDiff(a, b) {
  const x = words(a), y = words(b), n = x.length, m = y.length, T = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)); if (n * m > 40000) return [[{ t: a, on: true }], [{ t: b, on: true }]];
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = x[i] === y[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const A = [], B = []; let i = 0, j = 0; while (i < n || j < m) { if (i < n && j < m && x[i] === y[j]) { A.push({ t: x[i++] }); B.push({ t: y[j++] }); } else if (j >= m || (i < n && T[i + 1][j] >= T[i][j + 1])) A.push({ t: x[i++], on: true }); else B.push({ t: y[j++], on: true }); } return [A, B];
}
function narrKind(o, n) {
  const A = S0(o).toUpperCase(), B = S0(n).toUpperCase(), d = s => s.replace(/[^A-Z0-9]/g, ''), nums = s => (s.match(/\d+/g) || []).sort().join();
  if (/HADA|HANDA|HOWRAH/.test(A) !== /HADA|HANDA|HOWRAH/.test(B) || (/HADA|HANDA|HOWRAH/.test(A) && d(A) !== d(B) && (A.match(/HADA|HANDA|HOWRAH/g) || []).length !== (B.match(/HADA|HANDA|HOWRAH/g) || []).length)) return 'dealer';
  if (nums(A) !== nums(B)) return nums(B).length > nums(A).length ? 'number+' : 'number';
  const lab = s => d(s.replace(/\b(MRE?|CH|FR|FRAME|FRMAE|FREM|FRAMME|NOP?|N|O|CHASSIS)\b|[^A-Z0-9 ]/g, ' ')); return lab(A) === lab(B) ? 'label' : 'name';
}
export const NARR = { dealer: '🏢 दूसरे dealer का नाम बदला', number: '🔢 नंबर बदला', 'number+': '➕ नंबर / frame जोड़ा', label: '🏷️ सिर्फ़ CH / MR / FR लिखना ठीक किया', name: '✏️ नाम या विवरण बदला' };
/** kind: add (पुराने समय में नई entry) · del · amt · date · acct · narr · new (पुरानी file के बाद की) */
export function diffStatements(oldS, newS) {
  const nz = s => S0(s).toUpperCase().replace(/[^A-Z0-9]/g, ''), prep = sh => rawStmt(sh).filter(t => !isBal(t.acct)).map(t => ({ ...t, cat: catOf(t), key: nz(t.acct), m: null })), O = prep(oldS), N = prep(newS); if (!O.length || !N.length) throw new Error('दोनों Statement में entries चाहिए।');
  const span = l => [l.reduce((m, e) => (e.date < m ? e.date : m), l[0].date), l.reduce((m, e) => (e.date > m ? e.date : m), l[0].date)], [oa, oz] = span(O), [na, nz1] = span(N), pairs = [], take = (o, n) => { o.m = n; n.m = o; pairs.push([o, n]); }, by = (l, f) => { const m = new Map(); l.forEach(e => { const k = f(e); if (k) m.set(k, [...(m.get(k) || []), e]); }); return m; };
  const vk = e => (e.vno && e.vt ? `${e.vt}|${e.vno}|${e.side}` : ''), oV = by(O, vk);
  for (const n of N) { const c = (oV.get(vk(n)) || []).filter(o => !o.m && ab(o.n - n.n) <= 60).sort((a, b) => (ab(a.amt - n.amt) > .5) - (ab(b.amt - n.amt) > .5) || (a.key !== n.key) - (b.key !== n.key) || ab(a.n - n.n) - ab(b.n - n.n)); if (c.length) take(c[0], n); }
  const sg = e => [e.side, e.date, Math.round(e.amt * 100), e.key].join('|'), oS = by(O.filter(o => !o.m), sg); for (const n of N) if (!n.m) { const o = (oS.get(sg(n)) || []).find(x => !x.m); if (o) take(o, n); }
  for (const n of N) if (!n.m) { const o = O.filter(x => !x.m && x.side === n.side && x.key === n.key && ab(x.amt - n.amt) <= .5 && ab(x.n - n.n) <= 45).sort((a, b) => ab(a.n - n.n) - ab(b.n - n.n))[0]; if (o) take(o, n); }
  const gk = e => [e.side, e.date, e.key].join('|'), oG = by(O.filter(o => !o.m), gk), nG = by(N.filter(n => !n.m), gk); for (const [k, l] of nG) { const o = oG.get(k); if (o?.length === 1 && l.length === 1) take(o[0], l[0]); }
  const ef = e => (e ? (e.side === 'D' ? e.amt : -e.amt) : 0), rows = [], row = (kind, o, n, sub = '') => rows.push({ kind, sub, cat: (n || o).cat, date: (n || o).date, o, n, eff: r2(ef(n) - ef(o)) });
  for (const [o, n] of pairs) { if (ab(o.amt - n.amt) > .5) row('amt', o, n); else if (o.date !== n.date) row('date', o, n); else if (o.key !== n.key) row('acct', o, n); else if (nz(o.narr) !== nz(n.narr)) row('narr', o, n, narrKind(o.narr, n.narr)); }
  N.forEach(n => !n.m && row(n.date <= oz && n.date >= oa ? 'add' : 'new', null, n)); O.forEach(o => !o.m && row(o.date <= nz1 && o.date >= na ? 'del' : 'gone', o, null));
  const rank = { amt: 0, del: 1, add: 2, date: 3, acct: 4, narr: 5, new: 6, gone: 7 }; rows.sort((a, b) => rank[a.kind] - rank[b.kind] || (a.date < b.date ? -1 : 1));
  const cnt = {}; rows.forEach(r => { cnt[r.kind] = (cnt[r.kind] || 0) + 1; }); const CO = chain(oldS), CN = chain(newS);
  return { rows, cnt, same: pairs.length - rows.filter(r => ['amt', 'date', 'acct', 'narr'].includes(r.kind)).length, nO: O.length, nN: N.length, old: [oa, oz], neu: [na, nz1], eff: r2(rows.filter(r => ['amt', 'del', 'add'].includes(r.kind)).reduce((t, r) => t + r.eff, 0)), balO: r2(CO.at(-1).close), balN: r2(CN.at(-1).close), fy: [...new Set([...CO, ...CN].map(c => c.fy))].sort().map(fy => ({ fy, o: CO.find(c => c.fy === fy) || null, n: CN.find(c => c.fy === fy) || null })) };
}
