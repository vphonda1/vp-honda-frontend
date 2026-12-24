// ════════════════════════════════════════════════════════════════════════════
// utils/suranaStore.js — 🤝 सुराना मिलान: Excel पढ़ना, सर्वर पर रखना, नतीजा बनाना 🆕
// ════════════════════════════════════════════════════════════════════════════
//   readFile(file)      Excel → { kind:'led'|'stmt', name, a, z, n, info, rows }   (बड़ी Veh_Details.xlsm में से सिर्फ़ Ledger sheet पढ़ता है)
//   readBook(XLSX, wb)  वही, इंपोर्ट केंद्र में पहले से खुली file के लिए
//   save(x)             सर्वर पर; वही file दोबारा हो तो नई copy नहीं बनती
//   open()              सबसे नई statement + नई Ledger → पूरा मिलान
//   problems(R, marks)  गड़बड़ी की सूची: क्या सुराना से ठीक कराना है, क्या अपने Ledger में
// ════════════════════════════════════════════════════════════════════════════
import { apiFetch, apiPost } from './apiConfig';
import { analyze, diffStatements, stmtSheets, ledgerCols, peekLedger, inr, dmy, CAT } from './suranaMatch';

const day = v => (v instanceof Date ? new Date(v.getTime() + 432e5).toISOString().slice(0, 10) : new Date(Math.floor(v - 25569) * 864e5).toISOString().slice(0, 10));
/** sheet → पंक्तियाँ; नंबर वाली पंक्ति = Excel की वही पंक्ति. तारीख़ '~2026-11-03' */
function pack(XLSX, ws, cols) {
  if (!ws?.['!ref']) return [];
  const g = XLSX.utils.decode_range(ws['!ref']), rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true, range: { s: { r: 0, c: 0 }, e: { r: Math.min(g.e.r, 20000), c: Math.min(g.e.c, cols - 1) } } });
  const dc = cols === 7 ? 0 : ledgerCols(rows).date, out = rows.map(r => { const x = r.slice(0, cols).map((v, i) => (v instanceof Date ? `~${day(v)}` : typeof v === 'number' ? (i === dc && v > 30000 && v < 80000 ? `~${day(v)}` : Math.round(v * 1e4) / 1e4) : v === null || v === undefined || typeof v === 'boolean' ? null : String(v).slice(0, 600))); while (x.length && (x.at(-1) === null || x.at(-1) === '')) x.pop(); return x; });
  while (out.length && !out.at(-1).length) out.pop(); return out;
}
export function readBook(XLSX, wb, name = '') {
  for (const n of [...wb.SheetNames.filter(x => /^ledger$/i.test(x.trim())), ...wb.SheetNames.filter(x => /ledger/i.test(x) && !/^ledger$/i.test(x.trim()))]) {
    const rows = pack(XLSX, wb.Sheets[n], 12), p = peekLedger(rows); if (p) return { kind: 'led', name, rows, a: p.a, z: p.z, n: p.n, info: { sheet: n, dr: p.dr, cr: p.cr, notes: p.notes } };
  }
  const s = stmtSheets(wb.SheetNames.filter(n => !/^\s*EW[\s_-]*\d*\s*$/i.test(n)).map(n => ({ name: n, rows: pack(XLSX, wb.Sheets[n], 7) })));
  if (!s.length) return null;
  return { kind: 'stmt', name, rows: s.map(x => ({ name: x.name, rows: x.rows })), a: s[0].a, z: s.reduce((m, x) => (x.z > m ? x.z : m), ''), n: s.reduce((t, x) => t + x.n, 0), info: { sheets: s.map(({ name: k, a, z, n }) => ({ name: k, a, z, n })) } };
}
export async function readFile(file) {
  const XLSX = await import('xlsx'), buf = await file.arrayBuffer(), opt = { type: 'array', cellDates: false, cellFormula: false, cellHTML: false, cellText: false };
  let names; try { names = XLSX.read(buf, { type: 'array', bookSheets: true }).SheetNames; } catch (e) { throw new Error(`${file.name}: यह Excel file नहीं खुली (${e.message})`); }
  const led = names.filter(n => /ledger/i.test(n)), wb = XLSX.read(buf, led.length ? { ...opt, sheets: led } : opt); if (led.length) wb.SheetNames = led.filter(n => wb.Sheets[n]);
  const x = readBook(XLSX, wb, file.name); if (!x) throw new Error(`${file.name}: इसमें न Ledger sheet मिली, न सुराना का Statement (To / By वाली पंक्तियाँ)।`);
  return x;
}

const hold = new Map();                                                             // एक बार आई file दोबारा नहीं मँगाते
export async function save(x) { const { rows, ...m } = x, r = await apiPost('/api/surana/file', { ...m, rows }); hold.set(r.id, rows); return r; }
export const rowsOf = async id => { if (!hold.has(id)) hold.set(id, await apiFetch(`/api/surana/file/${id}`)); return hold.get(id); };
const newer = (a, b) => (a.z === b.z ? (a.at < b.at ? 1 : -1) : a.z < b.z ? 1 : -1);      // जिसमें सबसे आगे तक की तारीख़; बराबर हो तो बाद में डाली हुई

/** नई statement में पुराने साल न हों तो वे sheet पुरानी file से: मिलान हमेशा शुरू से अब तक */
async function fullStmt(list) {
  const [top, ...rest] = list, out = [...await rowsOf(top.id)], from = []; let a = top.a;
  for (const f of rest) { const s = (f.info?.sheets || []).filter(x => x.z < a); if (!s.length) continue; const rows = await rowsOf(f.id), add = rows.filter(r => s.some(x => x.name === r.name)); out.push(...add); from.push({ name: f.name, sheets: s.map(x => x.name) }); a = s.reduce((m, x) => (x.a < m ? x.a : m), a); }
  return { sheets: out, from };
}
export async function open({ from = '', to = '' } = {}) {
  const { files, state } = await apiFetch('/api/surana'), st = files.filter(f => f.kind === 'stmt').sort(newer), led = files.filter(f => f.kind === 'led').sort((a, b) => (a.at < b.at ? 1 : -1))[0] || null, out = { files, state, stmts: st, led, stm: st[0] || null, R: null, old: [] };
  if (!led || !st.length) return out;
  const [L, S] = await Promise.all([rowsOf(led.id), fullStmt(st)]); out.R = analyze(L, S.sheets, { from, to }); out.R.rows = L; out.old = S.from;
  return out;
}
/** 🆕 पोर्टल के लिए: सुराना से ख़रीदा माल, बिकी गाड़ियाँ, स्टॉक. न आए तो पोर्टल बाक़ी सब दिखाता है */
export const extra = () => apiFetch('/api/surana/extra');
export const compare = async (oldId, newId) => { const [o, n] = await Promise.all([rowsOf(oldId), rowsOf(newId)]); return diffStatements(o, n); };

/** गड़बड़ी: who 'sur' = सुराना से ठीक कराना है, 'me' = अपने Ledger में देखना है. v = इससे बकाया कितना बदलता है */
export function problems(R, marks = {}) {
  const l = R.opens.map(o => ({ key: o.key, who: 'sur', cat: 'OPEN', open: o, date: '', v: o.diff, t: `${o.name} का Opening ग़लत लिखा है`, why: [`पिछले साल का Closing ${inr(o.want)} (${o.want >= 0 ? 'आपको देना' : 'सुराना को देना'}) था, पर Opening में ${o.wrote ? `${inr(o.wrote)} (${o.wrote >= 0 ? 'आपको देना' : 'सुराना को देना'})` : 'कुछ नहीं'} लिखा है`] }));
  R.G.forEach(g => { if (g.kind !== 'ok') l.push({ key: g.key, who: ['dup', 'net'].includes(g.kind) || g.kind === 'onlyS' ? 'me' : 'sur', cat: g.cat, g, date: g.date, v: g.eff, t: `${g.name}${g.model ? ` · ${g.model}` : ''}`, why: g.why }); });
  return l.map(p => ({ ...p, mark: marks[p.key] || null }));
}
export const titleOf = p => `${p.date ? `${dmy(p.date)} ` : ''}${CAT[p.cat][1]}: ${p.t}`;
/** Dashboard, सहायक और Reports के लिए छोटा नतीजा */
export function summary(R, marks) {
  const P = problems(R, marks), live = P.filter(p => p.mark?.st !== 'ok'), w = k => R.why.find(x => x.k === k)?.v || 0, cat = {};
  R.G.forEach(g => { const c = (cat[g.cat] ||= { n: 0, ok: 0 }); c.n++; if (g.kind === 'ok') c.ok++; });
  const no = p => { const g = p.g, l = g?.L[0], b = g?.cat === 'PAY' && g.kind === 'onlyL' && l ? R.G.find(x => x.cat === 'OTC' && x.L.some(z => z.row === l.row))?.S[0]?.vno : g && g.cat !== 'VEH' ? g.S[0]?.vno : ''; return b ? ` · ${b}` : ''; };      // 🆕 Dashboard, Reports और सहायक में भी bill नंबर
  return { v: 2, a: R.start, z: R.end, stmt: R.bal.stmt, ledger: R.bal.ledger, diff: R.bal.diff, written: R.bal.written, now: R.bal.now, n: live.length, told: live.filter(p => p.mark?.st === 'told').length, notpaid: w('notpaid'), over: w('over'), open: R.opens.length, openDiff: R.opens.reduce((t, o) => t + Math.abs(o.diff), 0), late: R.G.filter(g => g.late > 0).length, later: R.later.length, cat, top: live.sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 8).map(p => ({ t: titleOf(p) + no(p), v: Math.round(Math.abs(p.v)), why: p.why[0] || '' })) };
}
/** 🆕 Statement की EW policies और छूट EW की किताब में (नया Statement आने पर एक ही बार). पन्ना: pages/EwPage.jsx */
export async function pushEw(D) {
  if (!D?.R || D.R.custom || !D.stm || D.state.ewStm === D.stm.id) return false;
  const E = (await import('./suranaPortal')).matchEW(D.R, [], []), list = E.pol.filter(p => !p.only && p.vno).map(p => ({ no: p.vno, d: p.d, amt: p.v, name: p.narr })); if (!list.length) return false;
  await apiPost('/api/ew/stmt', { id: D.stm.id, to: D.R.end, rate: E.rate, disc: E.months.map(m => ({ m: m.m, n: m.got, short: Math.max(0, m.short), v: m.v })), list }); D.state.ewStm = D.stm.id; return true;
}
export async function keep(D) {
  if (!D.R || D.R.custom) return D.state; pushEw(D).catch(() => {}); const sum = summary(D.R, D.state.marks), key = `${D.led.id}|${D.stm.id}`, was = `${D.state.led}|${D.state.stm}`, s0 = D.state.sum;
  if (key === was && s0 && s0.v === sum.v && s0.n === sum.n && s0.diff === sum.diff && s0.told === sum.told) return D.state;
  const r = await apiPost('/api/surana/sum', { led: D.led.id, stm: D.stm.id, sum, probs: problems(D.R).map(p => ({ k: p.key, t: titleOf(p), v: Math.abs(p.v) })) });
  return { ...D.state, sum, prev: r.prev || D.state.prev, led: D.led.id, stm: D.stm.id };
}
/** 🆕 हर entry का नतीजा सर्वर पर, ताकि Parts, गाड़ी स्टॉक, ग्राहक… हर पेज अपनी वाली वहीं दिखाए (components/SuranaNote.jsx). बदला हो तभी जाता है */
export async function keepLinks(D, X, P0) {
  if (!D?.R || D.R.custom || !X) return false; const PT = await import('./suranaPortal'), MG = await import('./suranaMargin'), P = P0 || PT.build(D.R, X), B = D.R.bal, seen = new Set(), M = MG.margin(P, D.R, X, D.state.cfg || {}), T = MG.add(M), byG = new Map(M.cars.map(c => [c.g, c]));
  const body = { z: D.R.end, head: { a: D.R.start, z: D.R.end, stmt: B.stmt, ledger: B.ledger, diff: B.diff }, list: PT.doubts(problems(D.R), P).map(p => PT.rowOf(p, P)), cars: P.cars.filter(o => o.c?.id && !o.back).map(o => [o.c.id, String(o.g.no || ''), o.g.sd || o.g.date, o.g.sD || 0, o.g.S.map(s => `${s.vt} ${s.vno}`.trim()).filter(Boolean).join(', '), ...(c => (c ? [c.mg + c.diff, c.ew, c.acc, c.pft] : [0, 0, 0, 0]))(byG.get(o.g))]), pft: { ...T, cls: undefined, mon: M.months.map(m => [m.k, m.n, m.tot]) }, mod: Object.entries(M.cars.reduce((o, c) => { const k = `${c.k}|${c.m}`; o[k] = (o[k] || 0) + 1; return o; }, {})).map(([k, n]) => [...k.split('|'), n]), buys: P.bills.flatMap(b => b.rows.map(r => [r.id, (b.with || [b]).map(x => x.vno).filter(Boolean).join(', '), b.d, b.later ? 'later' : b.st])).concat(P.lots.flatMap(l => l.rows.filter(r => !r.on && l.d <= D.R.end && l.d >= D.R.start).map(r => [r.id, '', l.d, 'none']))).filter(r => r[0] && !seen.has(r[0]) && seen.add(r[0])) };
  const s = JSON.stringify(body); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; h = `${s.length}.${h >>> 0}`; if (D.state.links === h) return false;
  await apiPost('/api/surana/links', { ...body, h }); D.state.links = h; return true;
}
/** इंपोर्ट केंद्र से: file रखो और नतीजा ताज़ा करो */
export async function saveAndMatch(x) { const r = await save(x), D = await open().catch(() => null); if (D?.R) { await keep(D).catch(() => {}); await keepLinks(D, await extra().catch(() => null)).catch(() => {}); } return { ...r, sum: D?.R ? summary(D.R, D.state.marks) : null }; }
