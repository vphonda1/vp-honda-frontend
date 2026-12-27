// ════════════════════════════════════════════════════════════════════════════
// xlsmBack.js — 🆕 📤 ऐप की नई entries आपकी ही Veh_Details.xlsm में भरकर लौटाना
// ════════════════════════════════════════════════════════════════════════════
// file दोबारा नहीं बनती. .xlsm असल में एक zip है: जिन sheet में लिखना है सिर्फ़ उनका XML बदलता है,
// बाक़ी सब (macro, chart, pivot, रंग, दूसरी sheet) byte-दर-byte वही रहता है.
//   • नई पंक्ति उसी महीने के जोड़ से ऊपर की ख़ाली पंक्ति में जाती है, formula ऊपर वाली पंक्ति से उसी तरह
//   • भरे हुए खाने पर कुछ नहीं लिखते. अपवाद: वह खाना जो पिछले import के बाद ऐप में बदला गया (appFields)
//   • file में जो पहले से है वह दोबारा नहीं जाता, चाहे कितनी बार करें (मिलान file से होता है, किसी निशान से नहीं)
//   • जगह न मिले (महीने का ब्लॉक नहीं / ख़ाली पंक्ति नहीं) तो छोड़कर वजह बताते हैं. पंक्तियाँ खिसकाते नहीं, वरना दूसरी sheet के formula टूटें
//   • calcChain हटती है और fullCalcOnLoad लगता है: Excel खुलते ही सब formula ख़ुद गिन लेता है
// data: GET /api/entry/xl (सिर्फ़ मालिक)
// ════════════════════════════════════════════════════════════════════════════
import { EXTRA } from './excelImporters';

// ── zip ─────────────────────────────────────────────────────────────────────
const TD = new TextDecoder(), TE = new TextEncoder();
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const pipe = async (b, S) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(S)).arrayBuffer());
export function openZip(buf) {
  const b = new Uint8Array(buf), d = new DataView(b.buffer, b.byteOffset, b.byteLength); let e = b.length - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('यह Excel file (.xlsm / .xlsx) नहीं है।');
  const n = d.getUint16(e + 10, true), list = []; let p = d.getUint32(e + 16, true);
  for (let i = 0; i < n; i++) {
    const nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true), at = d.getUint32(p + 42, true), size = d.getUint32(p + 20, true), s = at + 30 + d.getUint16(at + 26, true) + d.getUint16(at + 28, true);
    list.push({ name: TD.decode(b.subarray(p + 46, p + 46 + nl)), flag: d.getUint16(p + 8, true) & ~8, m: d.getUint16(p + 10, true), time: d.getUint32(p + 12, true), crc: d.getUint32(p + 16, true), size, raw: d.getUint32(p + 24, true), ext: d.getUint32(p + 38, true), data: b.subarray(s, s + size) }); p += 46 + nl + xl + cl;
  }
  const by = new Map(list.map(x => [x.name, x]));
  return {
    has: k => by.has(k), names: () => [...by.keys()],
    text: async k => { const x = by.get(k); if (!x) return ''; return TD.decode(x.m === 8 ? await pipe(x.data, new DecompressionStream('deflate-raw')) : x.data); },
    put: async (k, s) => { const u = TE.encode(s), z = await pipe(u, new CompressionStream('deflate-raw')), x = by.get(k); Object.assign(x, { m: 8, crc: crc32(u), raw: u.length, size: z.length, data: z }); },
    drop: k => by.delete(k),
    save: type => {
      const out = [], cd = []; let at = 0;
      for (const x of list) {
        if (!by.has(x.name)) continue; const nm = TE.encode(x.name), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46));
        h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, x.flag, true); h.setUint16(8, x.m, true); h.setUint32(10, x.time, true); h.setUint32(14, x.crc, true); h.setUint32(18, x.size, true); h.setUint32(22, x.raw, true); h.setUint16(26, nm.length, true);
        c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, x.flag, true); c.setUint16(10, x.m, true); c.setUint32(12, x.time, true); c.setUint32(16, x.crc, true); c.setUint32(20, x.size, true); c.setUint32(24, x.raw, true); c.setUint16(28, nm.length, true); c.setUint32(38, x.ext, true); c.setUint32(42, at, true);
        out.push(h, nm, x.data); cd.push(c, nm); at += 30 + nm.length + x.size;
      }
      const len = cd.reduce((t, x) => t + x.byteLength, 0), e2 = new DataView(new ArrayBuffer(22)); e2.setUint32(0, 0x06054b50, true); e2.setUint16(8, cd.length / 2, true); e2.setUint16(10, cd.length / 2, true); e2.setUint32(12, len, true); e2.setUint32(16, at, true);
      return new Blob([...out, ...cd, e2], { type });
    },
  };
}

// ── sheet का XML ────────────────────────────────────────────────────────────
const un = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&amp;/g, '&');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const cn = s => [...s].reduce((t, c) => t * 26 + c.charCodeAt(0) - 64, 0), cl = n => { let s = ''; while (n > 0) { s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; };
const serial = d => Math.round((Date.parse(`${d}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 864e5), ymOf = n => new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 864e5).toISOString().slice(0, 7);
const flat = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''), attr = (a, k) => new RegExp(`(?:^|\\s)${k}="([^"]*)"`).exec(a)?.[1];
/** formula को नीचे/दाएँ खिसकाओ ($ वाला नहीं हिलता, "…" और '…' के अंदर का नहीं छूते) */
export function shift(f, dr, dc) {
  return f.split(/("[^"]*"|'[^']*')/).map((p, i) => (i % 2 ? p : p
    .replace(/(^|[^A-Za-z0-9_.$])(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?![\w(.])/g, (_, b, a, c, r, n) => `${b}${a}${a ? c : cl(cn(c) + dc)}${r}${r ? n : +n + dr}`)
    .replace(/(^|[^A-Za-z0-9_.$])(\$?)([A-Z]{1,3}):(\$?)([A-Z]{1,3})(?![\w(.])/g, (_, b, a, c, a2, c2) => `${b}${a}${a ? c : cl(cn(c) + dc)}:${a2}${a2 ? c2 : cl(cn(c2) + dc)}`))).join('');
}
function openSheet(xml, SST) {
  const i0 = xml.indexOf('<sheetData>') + 11, i1 = xml.indexOf('</sheetData>'), rows = new Map(), si = new Map(), touched = new Set();
  for (const m of xml.slice(i0, i1).matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) rows.set(+attr(m[1], 'r'), { a: m[1], raw: m[0], body: m[2] || '', cells: null });
  const cells = r => {
    const w = rows.get(r); if (!w) return null; if (w.cells) return w.cells; w.cells = new Map();
    for (const m of w.body.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) { const col = /^[A-Z]+/.exec(attr(m[1], 'r'))[0], b = m[2] || '', f = /<f\b([^>]*?)(?:\/>|>([\s\S]*?)<\/f>)/.exec(b); w.cells.set(col, { s: attr(m[1], 's'), t: attr(m[1], 't') || '', raw: m[0], f: f && { a: f[1], x: f[2] ? un(f[2]) : '', si: attr(f[1], 't') === 'shared' ? attr(f[1], 'si') : null }, v: /<v>([\s\S]*?)<\/v>/.exec(b)?.[1], is: /<is>([\s\S]*?)<\/is>/.exec(b)?.[1] }); }
    return w.cells;
  };
  for (const r of rows.keys()) if (rows.get(r).body.includes('t="shared"')) for (const [c, x] of cells(r)) if (x.f?.si && x.f.x) si.set(x.f.si, { r, c, x: x.f.x });
  const val = (r, c) => { const x = cells(r)?.get(c); if (!x) return ''; if (x.put !== undefined) return x.put ?? ''; if (x.t === 's') return SST[+x.v] ?? ''; if (x.is !== undefined) return un(x.is.replace(/<rPh[\s\S]*?<\/rPh>|<[^>]+>/g, '')); if (x.v === undefined || x.t === 'e') return ''; return x.t === 'str' ? un(x.v) : Number(x.v); };
  const formula = (r, c) => { const f = cells(r)?.get(c)?.f; if (!f) return ''; if (f.x) return f.x; const m = si.get(f.si); return m ? shift(m.x, r - m.r, cn(c) - cn(m.c)) : ''; };
  const set = (r, c, o) => {
    if (!rows.has(r)) rows.set(r, { a: ` r="${r}"`, body: '', cells: new Map() });
    const w = cells(r), was = w.get(c), key = was?.f?.si; touched.add(r);
    if (key && was.f.x) {      // साझे formula का मालिक खाना बदल रहे हैं → बाक़ियों को उनका अपना पूरा formula दो
      for (const q of rows.keys()) if (rows.get(q).body.includes(`si="${key}"`)) for (const [k, x] of cells(q)) if (x.f?.si === key && !(q === r && k === c)) { x.f = { a: '', x: formula(q, k), si: null }; x.raw = ''; touched.add(q); }
      si.delete(key);
    }
    w.set(c, { s: o.s ?? was?.s, t: '', raw: '', f: o.f ? { a: '', x: o.f, si: null } : o.keep ? was?.f : null, put: o.v });
  };
  const cellXml = (r, c, x) => {
    if (x.raw) return x.raw; const f = x.f ? (x.f.x || !x.f.si ? `<f>${esc(x.f.x)}</f>` : `<f${x.f.a}/>`) : '', p = x.put !== undefined ? x.put : x.t === 's' ? (SST[+x.v] ?? '') : x.v === undefined ? '' : x.t === 'str' ? un(x.v) : x.t === 'e' ? '' : Number(x.v), h = `<c r="${c}${r}"${x.s === undefined ? '' : ` s="${x.s}"`}`;
    if (p === '' || p === null || p === undefined) return f ? `${h} t="str">${f}<v></v></c>` : `${h}/>`; if (typeof p === 'number') return `${h}>${f}<v>${p}</v></c>`;
    return f ? `${h} t="str">${f}<v>${esc(p)}</v></c>` : `${h} t="inlineStr"><is><t xml:space="preserve">${esc(p)}</t></is></c>`;
  };
  return {
    max: () => Math.max(...rows.keys()), val, formula, set, isF: (r, c) => !!cells(r)?.get(c)?.f, style: (r, c) => cells(r)?.get(c)?.s, cols: r => [...(cells(r)?.keys() || [])], changed: () => touched.size > 0,
    head: () => { const m = new Map(); for (const c of [...(cells(1)?.keys() || [])].sort((a, b) => cn(a) - cn(b))) { const k = flat(val(1, c)); if (k && !m.has(k)) m.set(k, c); } return m; },
    xml: () => xml.slice(0, i0) + [...rows].sort((a, b) => a[0] - b[0]).map(([r, w]) => (!touched.has(r) ? w.raw : `<row${w.a.replace(/\s+spans="[^"]*"/, '')}>${[...cells(r)].sort((a, b) => cn(a[0]) - cn(b[0])).map(([c, x]) => cellXml(r, c, x)).join('')}</row>`)).join('') + xml.slice(i1),
  };
}

// ── कहाँ क्या लिखना है ──────────────────────────────────────────────────────
const NM = s => String(s ?? '').toUpperCase().replace(/[^A-Z\u0900-\u097F]/g, ''), six = s => { const d = String(s ?? '').replace(/\D/g, ''); return d.length >= 6 ? d.slice(-6) : ''; }, day = s => /^\d{4}-\d\d-\d\d$/.test(s || ''), MO = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'], moN = k => `${MO[+k.slice(5) - 1]} ${k.slice(0, 4)}`;
/** cost_detl: [Excel का नाम, ऐप का खाना, d=तारीख़ n=संख्या i=लंबी संख्या] */
const COST = [['Father', 'fatherName'], ['Date', 'invoiceDate', 'd'], ['Veh', 'vehicleModel'], ['Colour', 'vehicleColor'], ['DOB', 'dob', 'd'], ['Aadhar No', 'aadhar', 'i'], ['PAN No', 'pan'], ['Mob No', 'phone'], ['Add', 'address'], ['Dist', 'district'], ['Pin Code', 'pinCode', 'i'], ['Manufac Date', 'mfgDate', 'd'], ['Nominee Name', 'nomineeName'],
  ['Ingine No', 'engineNo'], ['Chassis No', 'chassisNo'], ['Key No', 'keyNo'], ['Down Pay', 'downPay', 'n'], ['Old Veh', 'oldVehAmt', 'n'], ['Disburse', 'disburse', 'n'], ['Price', 'price', 'n'], ['Insurance', 'insurance', 'n'], ['RTO', 'rto', 'n'], ['S W/ Accsr', 'swAccsr', 'n'], ['Helmat', 'helmet', 'n'], ['Veh Reg No', 'registrationNo'], ['Fin/ Cash', 'financeCompany'], ['Fincr Pay', 'fincrPay', 'n'], ['Lose /Baki', 'loseBaki', 'n'], ['Bty No', 'batteryNo'], ['1 EW', 'ew', 'n'], ['Gift Record', 'gift']];
const ZERO = ['downPay', 'oldVehAmt', 'disburse', 'fincrPay'], BUY = { Parts: { f: 1, m: 'A', k: 'B', d: 16, code: 1, q: 6, tot: 'R', sum: 'P' }, RAJ: { f: 1, m: 'B', k: 'C', d: 16, code: 1, q: 6, tot: 'R', sum: 'P' }, AcS_SUR: { m: 'A', k: 'C', d: 1, code: 12, q: 6, tot: 'L', sum: 'K' }, Akash: { m: 'A', k: 'B', d: 5, code: 1, q: 2 }, 'AcS SAHU': { f: 1, m: 'B', k: 'C', d: 1, code: 2, q: 5 } };
const as = (v, t) => { if (v === null || v === undefined || v === '') return ''; if (t === 'd') return day(v) ? serial(v) : ''; if (t === 'n') return Number(v) || 0; if (t === 'i') { const d = String(v).replace(/\s/g, ''); return /^\d{4,15}$/.test(d) ? Number(d) : String(v); } if (t === 'list') return Array.isArray(v) ? v.join(', ') : String(v); if (t === 'yes') return v ? 'Yes' : ''; return String(v).trim(); };

/** file + ऐप का data → { blob, name, out:[{ sheet, n, items, skip }] } */
export async function fillBack(file, D) {
  if (typeof CompressionStream === 'undefined') throw new Error('यह browser पुराना है। Chrome अपडेट करके दोबारा करें।');
  const Z = openZip(await file.arrayBuffer()), wbx = await Z.text('xl/workbook.xml'), rel = await Z.text('xl/_rels/workbook.xml.rels'), target = new Map([...rel.matchAll(/<Relationship\b[^>]*>/g)].map(m => [attr(m[0], 'Id'), attr(m[0], 'Target')])), path = new Map([...wbx.matchAll(/<sheet\b[^>]*>/g)].map(m => [un(attr(m[0], 'name')).trim(), `xl/${target.get(attr(m[0], 'r:id'))?.replace(/^\/xl\//, '')}`]));
  if (!path.has('cost_detl')) throw new Error('इस file में cost_detl sheet नहीं है। अपनी Veh_Details वाली .xlsm चुनें।');
  const SST = [...(await Z.text('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map(m => un((m[1] || '').replace(/<rPh[\s\S]*?<\/rPh>/g, '').replace(/<[^>]+>/g, ''))), open = new Map(), S = async n => { if (!path.has(n)) return null; if (!open.has(n)) open.set(n, openSheet(await Z.text(path.get(n)), SST)); return open.get(n); };
  const out = new Map(), rep = (s, what, item) => { const o = out.get(s) || { sheet: s, add: [], fix: [], skip: [] }; o[what].push(item); out.set(s, o); };
  /** महीने के जोड़ से ठीक ऊपर की ख़ाली पंक्तियाँ */
  const gaps = (sh, mc, kc, ym) => {
    const isM = v => typeof v === 'number' && v > 40000 && v < 60000; let e = 0, rg = null;
    for (let r = 2, M = sh.max(); r <= M && !e; r++) { const v = sh.val(r, mc); if (!isM(v) || ymOf(v) !== ym) continue; rg = sh.cols(r).map(c => /^SUM\(([A-Z]+)(\d+):\1(\d+)\)$/.exec(sh.formula(r, c))).find(m => m && +m[3] < r && +m[3] >= r - 40); if (rg) e = r; }      // जोड़ वाली पंक्ति वही जिसमें ऊपर की पंक्तियों का SUM हो (नीचे की महीने-वार तालिका नहीं)
    if (!e) return { why: `Excel में ${moN(ym)} का ब्लॉक नहीं है` };
    const free = []; let r = e - 1; for (; r > 1 && !String(sh.val(r, kc)).trim() && !isM(sh.val(r, mc)); r--) free.unshift(r);
    let tpl = r; while (tpl > 1 && (!String(sh.val(tpl, kc)).trim() || isM(sh.val(tpl, mc)))) tpl--;
    const ok = free.filter(x => x >= +rg[2] && x <= +rg[3]); return { free: ok, tpl, end: e, why: ok.length ? '' : `${moN(ym)} के ब्लॉक में ख़ाली पंक्ति नहीं बची` };
  };
  const like = (sh, r, tpl, not = []) => { for (const c of sh.cols(tpl)) if (sh.isF(tpl, c) && !sh.isF(r, c) && !not.includes(c) && sh.val(r, c) === '') sh.set(r, c, { f: shift(sh.formula(tpl, c), r - tpl, 0), v: '', s: sh.style(r, c) ?? sh.style(tpl, c) }); };
  const put = (sh, r, c, v, tpl, o = {}) => { if (v !== '' && v !== undefined) sh.set(r, c, { v, s: sh.style(r, c) ?? (tpl ? sh.style(tpl, c) : undefined), ...o }); };

  // ── 1) cost_detl: नई बिक्री, और पुरानी में ख़ाली खाने
  const cd = await S('cost_detl'), H = cd.head(), A = H.get('costname') || 'A', SN = H.get('sno') || 'C', cols = [...COST.map(([h, f, t]) => [H.get(flat(h)), f, t]), ...EXTRA.map(([h, f, t]) => [H.get(flat(h)), f, t === 'date' ? 'd' : t === 'list' || t === 'yes' ? t : ''])].filter(x => x[0]), CH = H.get('chassisno'), get = (c, f) => (f.startsWith('i:') ? c.intim?.[f.slice(2)] : f === 'loseBaki' && !c.loseBaki && c.dueAmount > 0 ? -c.dueAmount : f === 'financeCompany' ? c[f] || 'CASH' : c[f]);
  let last = 1; const byCh = new Map(), bySn = new Map(), full17 = new Map(), onlySn = new Map(), names = new Set(), ch = s => { const x = flat(s); return x.length >= 6 ? x : ''; }; for (let r = 2, M = cd.max(); r <= M; r++) { const n = String(cd.val(r, A)); if (!n.trim()) continue; if (six(cd.val(r, CH)) || typeof cd.val(r, H.get('date') || 'D') === 'number') last = r; names.add(n.toUpperCase()); if (ch(cd.val(r, CH))) full17.set(ch(cd.val(r, CH)), r); if (flat(cd.val(r, SN))) onlySn.set(flat(cd.val(r, SN)), r); if (six(cd.val(r, CH))) byCh.set(`${six(cd.val(r, CH))}|${NM(n)}`, r); bySn.set(`${String(cd.val(r, SN)).trim().toUpperCase()}|${NM(n)}`, r); }
  const fresh = [], nmOf = c => c.customerName || c.name || '';
  const twice = new Set(), late = [];      // late: cost_detl में आ चुके, पर बीमा / RTO / Finance में पिछली बार जगह नहीं मिली थी
  for (const c of D.cust) {
    let r = byCh.get(`${six(c.chassisNo)}|${NM(nmOf(c))}`) || bySn.get(`${String(c.sNo || '').trim().toUpperCase()}|${NM(nmOf(c))}`); 
    if (!r) {      // नाम ऐप में सुधारा हो तो चेसिस से, या (जो Excel में आ चुका) S No से वही पंक्ति: दूसरी पंक्ति न बने
      r = full17.get(ch(c.chassisNo)) || (c.inExcel === true && onlySn.get(flat(c.sNo))) || 0;
      if (r && (c.appFields || []).includes('customerName')) rep('cost_detl', 'skip', { n: nmOf(c).trim(), why: `Excel में नाम "${String(cd.val(r, A)).trim()}" है। नाम Excel में ख़ुद बदलें, क्योंकि बीमा, RTO और Finance sheet इसी नाम से जुड़ी हैं` });
    }
    if (!r) {
      if (c.source !== 'app' || c.inExcel === true) continue;
      if (!day(c.invoiceDate)) { if (ch(c.chassisNo)) rep('cost_detl', 'skip', { n: nmOf(c).trim(), why: 'ऐप में बिक्री की तारीख़ नहीं भरी' }); continue; }
      const k = ch(c.chassisNo); if (k && twice.has(k)) { rep('cost_detl', 'skip', { n: nmOf(c).trim(), why: 'यही गाड़ी ऐप में दो बार है, एक ही बार लिखी' }); continue; }
      twice.add(k); fresh.push(c); continue;
    }
    if (c.source === 'app' && day(c.invoiceDate) && !late.some(x => x.r === r)) late.push({ c, n: String(cd.val(r, A)), no: String(cd.val(r, SN)), r, late: 1 });
    const mine = new Set(c.appFields || []), did = [];
    for (const [col, f, t] of cols) { const v = as(get(c, f), t), was = cd.val(r, col); if (v === '' || (t === 'n' && !v) || (cd.isF(r, col) && !mine.has(f)) || f === 'loseBaki' && !c.loseBaki) continue; const empty = !String(was).trim(); if ((empty && !cd.isF(r, col)) || (mine.has(f) && String(was).trim().toUpperCase() !== String(v).toUpperCase())) { put(cd, r, col, v, last); did.push(COST.find(x => x[1] === f)?.[0] || EXTRA.find(x => x[1] === f)?.[0] || f); } }
    if (did.length) rep('cost_detl', 'fix', `${nmOf(c).trim()}: ${did.join(', ')}`);
  }
  const seq = c => +(/(\d+)\s*$/.exec(c.sNo || '')?.[1] || 1e9); fresh.sort((a, b) => seq(a) - seq(b) || a.invoiceDate.localeCompare(b.invoiceDate));      // ऐप के S No के क्रम में, ताकि Excel का अपना नंबर वही बने
  const made = []; let grow = 0;
  const full = r => cd.cols(r).some(k => cn(k) <= 43 && !cd.isF(r, k) && String(cd.val(r, k)).trim());      // नीचे फ़ाइनेंस कंपनियों की सूची है, उस पर नहीं लिखना
  for (const c of fresh) {
    if (full(last + 1)) { rep('cost_detl', 'skip', { n: nmOf(c).trim(), why: 'नीचे की सूची से पहले ख़ाली पंक्ति नहीं बची' }); continue; }
    const r = ++last, prev = String(cd.val(r - 1, SN)), m = /^(.*?)(\d+)$/.exec(prev); let n = nmOf(c).trim(); while (names.has(n.toUpperCase())) n += ' ';      // एक नाम के दो ग्राहक: आपकी Excel में नाम के आगे space लगाकर अलग करते हैं (VLOOKUP नाम से चलता है)
    names.add(n.toUpperCase()); like(cd, r, r - 1); const no = m ? m[1] + String(+m[2] + 1).padStart(m[2].length, '0') : c.sNo;
    put(cd, r, A, n, r - 1); if (cd.isF(r, SN)) cd.set(r, SN, { v: no, keep: 1, f: cd.formula(r, SN) }); else put(cd, r, SN, no, r - 1);
    for (const [col, f, t] of cols) { const v = as(get(c, f), t); if (v === '' || (t === 'n' && !v && (cd.isF(r, col) || !ZERO.includes(f)))) continue; put(cd, r, col, v, r - 1, t === 'd' ? { s: cd.style(r - 1, col) ?? cd.style(r, col) } : {}); }
    grow = r; made.push({ c, n, no, r }); rep('cost_detl', 'add', `${n.trim()} · ${c.vehicleModel || ''} · ${no}${c.sNo && c.sNo !== no ? ` (ऐप में ${c.sNo})` : ''}`);
  }
  if (grow) for (const m of (await Z.text(path.get('cost_detl').replace(/([^/]+)$/, '_rels/$1.rels'))).matchAll(/Target="\.\.\/tables\/([^"]+)"/g)) { const p = `xl/tables/${m[1]}`, x = await Z.text(p), ref = /<table\b[^>]*?\sref="(A1:[A-Z]+)(\d+)"/.exec(x); if (ref && +ref[2] < grow) await Z.put(p, x.split(`ref="${ref[1]}${ref[2]}"`).join(`ref="${ref[1]}${grow}"`)); }

  // ── 2) Insurence, RTO, Fin / Cash में नाम, और बीमे / RTO की तारीख़
  const ins = await S('Insurence'), rto = await S('RTO'), findSn = (sh, c, k) => { const m = new Map(); if (sh) for (let r = 2, M = sh.max(); r <= M; r++) { const n = NM(sh.val(r, k)); if (n) m.set(`${String(sh.val(r, c)).trim().toUpperCase()}|${n}`, r); } return m; };
  /** यह बिक्री उस sheet में पहले से है? पूरा नाम (आगे के space सहित) या S No + नाम से */
  const memo = new Map(), there = (name, sh, sc, kc, x) => {
    if (!sh) return 0; if (!memo.has(name)) { const m = new Map(); for (let r = 2, M = sh.max(); r <= M; r++) { const n = String(sh.val(r, kc)); if (!n.trim()) continue; const a = `n:${n.toUpperCase()}`, b = `s:${String(sh.val(r, sc)).trim().toUpperCase()}|${NM(n)}`; if (!m.has(a)) m.set(a, r); if (!m.has(b)) m.set(b, r); } memo.set(name, m); }
    const m = memo.get(name); return m.get(`n:${x.n.toUpperCase()}`) || (x.no && m.get(`s:${x.no.trim().toUpperCase()}|${NM(x.n)}`)) || 0;
  };
  const place = async (name, sh, mc, kc, x, after) => { if (!sh) return 0; const was = x.late && there(name, sh, name === 'Fin' || name === 'Cash' ? 'B' : 'A', kc, x); if (was) return was; const g = gaps(sh, mc, kc, x.c.invoiceDate.slice(0, 7)); if (!g.free?.length) { rep(name, 'skip', { n: x.n.trim(), why: g.why }); return 0; } const r = g.free[0]; like(sh, r, g.tpl); put(sh, r, kc, x.n, g.tpl); after?.(r, g.tpl); rep(name, 'add', x.n.trim()); return r; };
  const cache = (sh, r, c, v) => { if (v !== '' && v !== undefined && sh.isF(r, c)) sh.set(r, c, { v, f: sh.formula(r, c) }); };
  for (const x of [...late, ...made]) {
    const c = x.c; let ir = 0;
    ir = await place('Insurence', ins, 'A', 'B', x, (r, t) => { cache(ins, r, 'A', x.no); cache(ins, r, 'C', c.vehicleModel); cache(ins, r, 'D', c.vehicleColor); cache(ins, r, 'F', Number(c.insurance) || ''); if (c.insDepo) put(ins, r, 'G', c.insDepo, t); if (c.insPay) put(ins, r, 'I', c.insPay, t); if (day(c.insDate)) put(ins, r, 'K', serial(c.insDate), t, { s: ins.style(t, 'K') ?? ins.style(r, 'K') }); if (c.insNote) put(ins, r, 'L', c.insNote, t); });
    await place('RTO', rto, 'A', 'B', x, (r, t) => { cache(rto, r, 'A', x.no); cache(rto, r, 'C', c.vehicleModel); cache(rto, r, 'D', c.vehicleColor); cache(rto, r, 'J', c.registrationNo); cache(rto, r, 'M', c.fatherName); if (ir) rto.set(r, 'L', { f: `IFERROR((Insurence!K${ir}),"")`, v: day(c.insDate) ? serial(c.insDate) : '', s: rto.style(r, 'L') ?? rto.style(t, 'L') }); const q = D.rto.find(q2 => q2.customerId === c._id)?.rtoDate; if (day(q)) put(rto, r, 'K', serial(q), t, { s: rto.style(t, 'K') ?? rto.style(r, 'K') }); });
    const cash = !c.financeCompany || /^cash$/i.test(c.financeCompany.trim()), nm = cash ? 'Cash' : 'Fin', other = cash ? 'Fin' : 'Cash'; if (!(x.late && there(other, await S(other), 'B', 'C', x))) await place(nm, await S(nm), cash ? 'A' : 'B', 'C', x);
  }
  const is = findSn(ins, 'A', 'B'), rs = findSn(rto, 'A', 'B'), blank = (sh, r, c) => !String(sh.val(r, c)).trim() && !sh.isF(r, c), newN = new Set(made.map(x => x.c._id));
  for (const c of D.cust) { if (newN.has(c._id)) continue; const r = is.get(`${String(c.sNo || '').trim().toUpperCase()}|${NM(nmOf(c))}`); if (!r) continue; const did = []; for (const [col, v, l] of [['G', c.insDepo, 'Depo'], ['I', c.insPay, 'Pay Out'], ['K', day(c.insDate) ? serial(c.insDate) : 0, 'तारीख़'], ['L', c.insNote, 'नोट']]) if (v && blank(ins, r, col)) { put(ins, r, col, v, r - 1); did.push(l); } if (did.length) rep('Insurence', 'fix', `${nmOf(c).trim()}: ${did.join(', ')}`); }
  for (const q of D.rto) { const r = day(q.rtoDate) && rs.get(`${String(q.sNo || '').trim().toUpperCase()}|${NM(q.name)}`); if (r && blank(rto, r, 'K')) { put(rto, r, 'K', serial(q.rtoDate), r - 1); rep('RTO', 'fix', `${q.name.trim()}: RTO की तारीख़`); } }

  // ── 3) Parts, RAJ, Akash, accessories की ख़रीद
  for (const [name, B] of Object.entries(BUY)) {
    const l = D.buys.filter(x => x.sheet === name); if (!l.length) continue; const sh = await S(name); if (!sh) { l.forEach(x => rep(name, 'skip', { n: x.name, why: 'यह sheet file में नहीं है' })); continue; }
    const L = i => cl(i + 1), seen = new Map(); for (let r = 2, M = sh.max(); r <= M; r++) { const k = `${sh.val(r, L(B.d))}|${flat(sh.val(r, L(B.code)))}|${Number(sh.val(r, L(B.q))) || 0}`; seen.set(k, (seen.get(k) || 0) + 1); }
    const run = new Map();
    for (const x of l) {
      const k = `${serial(x.date)}|${flat(x.v[B.code])}|${Number(x.v[B.q]) || 0}`; if (seen.get(k)) { seen.set(k, seen.get(k) - 1); continue; }
      const g = gaps(sh, B.m, B.k, x.date.slice(0, 7)); if (!g.free?.length) { rep(name, 'skip', { n: `${x.name} (${x.v[B.q]})`, why: g.why }); continue; }
      const r = g.free[0], t = run.get(x.date), no = t ? t.no + 1 : 1; x.v.forEach((v, i) => { const c = L(i); if (i === 0) return put(sh, r, c, no, g.tpl); if (B.f && sh.isF(g.tpl, c)) return undefined; return put(sh, r, c, i === B.d ? serial(x.date) : typeof v === 'number' ? v : /^\d+(\.\d+)?$/.test(String(v)) && !['code'].includes(i) && i !== B.code ? Number(v) : v ?? '', g.tpl, i === B.d ? { s: sh.style(g.tpl, c) ?? sh.style(r, c) } : {}); }); if (B.f) like(sh, r, g.tpl, B.tot ? [B.tot] : []);
      if (B.tot && t && t.r === r - 1) sh.set(t.r, B.tot, { v: '', s: sh.style(t.r, B.tot) }); const from = t && t.r === r - 1 ? t.from : r; if (B.tot) sh.set(r, B.tot, { f: `SUM(${B.sum}${from}:${B.sum}${r})`, v: '', s: sh.style(r, B.tot) ?? sh.style(g.tpl, B.tot) }); run.set(x.date, { r, no, from }); rep(name, 'add', `${x.name} (${x.v[B.q]})`);
    }
  }
  // ── 4) दुकान का ख़र्च
  const ex = D.exp.length ? await S('Expense') : null; if (ex) {
    // file में पहले से क्या है: महीना वही जिसके जोड़ के ऊपर लिखा है (नवंबर का ख़र्च दिसंबर में दिया हो तो भी नवंबर). Gift sheet में लिखा भी गिनते हैं
    const have = new Map(); let no = 0; const isM = v => typeof v === 'number' && v > 40000 && v < 60000;
    const look = (sh, ac, dc, own) => {
      let wait = []; const put1 = (m, v) => { const k = `${m}|${Math.round(v * 100) / 100}`; have.set(k, (have.get(k) || 0) + 1); };
      for (let r = 2, M = sh.max(); r <= M; r++) {
        const a = sh.val(r, 'A'); if (isM(a)) { wait.forEach(w => put1(ymOf(a), w.v)); wait = []; continue; }
        if (typeof a !== 'number' || !String(sh.val(r, 'B')).trim()) continue; if (own) no = Math.max(no, a);
        const v = sh.val(r, ac), d = sh.val(r, dc); if (typeof v === 'number' && v) wait.push({ v, d });
      }
      wait.forEach(w => isM(w.d) && put1(ymOf(w.d), w.v));
    };
    look(ex, 'C', 'D', 1); const gf = await S('Gift_other'); if (gf) look(gf, 'E', 'F');
    for (const x of [...D.exp].sort((a, b) => a.date.localeCompare(b.date))) { const k = `${x.month}|${Math.round(x.amount * 100) / 100}`; if (have.get(k)) { have.set(k, have.get(k) - 1); continue; } const g = gaps(ex, 'A', 'B', x.month); if (!g.free?.length) { rep('Expense', 'skip', { n: `${x.n} ₹${x.amount}`, why: g.why }); continue; } const r = g.free[0]; put(ex, r, 'A', ++no, g.tpl); put(ex, r, 'B', x.n, g.tpl); put(ex, r, 'C', x.amount, g.tpl); put(ex, r, 'D', serial(x.date), g.tpl, { s: ex.style(g.tpl, 'D') ?? ex.style(r, 'D') }); rep('Expense', 'add', `${x.n} ₹${x.amount}`); }
  }

  // ── लिखो
  let any = false; for (const [n, sh] of open) if (sh.changed()) { any = true; await Z.put(path.get(n), sh.xml()); }
  if (any) {
    if (Z.has('xl/calcChain.xml')) { Z.drop('xl/calcChain.xml'); await Z.put('[Content_Types].xml', (await Z.text('[Content_Types].xml')).replace(/<Override\b[^>]*calcChain[^>]*>/, '')); await Z.put('xl/_rels/workbook.xml.rels', rel.replace(/<Relationship\b[^>]*calcChain[^>]*>/, '')); }
    await Z.put('xl/workbook.xml', /<calcPr\b/.test(wbx) ? wbx.replace(/<calcPr\b([^>]*?)\/>/, (_, a) => `<calcPr${a.replace(/\s+fullCalcOnLoad="[^"]*"/, '')} fullCalcOnLoad="1"/>`) : wbx.replace('</workbook>', '<calcPr fullCalcOnLoad="1"/></workbook>'));
  }
  const ext = /\.xlsx$/i.test(file.name) ? 'xlsx' : 'xlsm', t = new Date(Date.now() + 330 * 60000).toISOString();
  return { any, out: [...out.values()], blob: any ? Z.save(ext === 'xlsm' ? 'application/vnd.ms-excel.sheet.macroEnabled.12' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') : null, name: `Veh_Details_${t.slice(8, 10)}-${t.slice(5, 7)}-${t.slice(0, 4)}_${t.slice(11, 16).replace(':', '')}.${ext}` };
}
