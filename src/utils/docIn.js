// ════════════════════════════════════════════════════════════════════════════
// utils/docIn.js — 📥 कोई भी काग़ज़ डालो: ऐप ख़ुद पहचाने, पढ़े, सही जगह रखे, और असली file भी सँभाले 🆕
// ════════════════════════════════════════════════════════════════════════════
//   takeFiles(files, { fy, to, slot, kind, q, ask, onStep })  → { msgs:[[निशान, लिखा]], d }
//       to   = जिस खाते या लोन के कार्ड से डाली { id, n, k, l4 } या अभी न भरा लोन { sid, n, k, use, ac }
//       SEED = मालिक के बताए लोन और OD, नाम और खाते पहले से भरे हुए
//       slot = 'ca' (GST return) · 'other' (MD Automobile की bill सूची)      kind = सीधे यही काग़ज़ (Form 16, AIS…)
//       कुछ न दें तो ख़ुद पहचानता है: बैंक / OD / लोन का स्टेटमेंट, GSTR-1, 3B, 2B, भरी हुई ITR, MD Automobile की file, बाक़ी काग़ज़
//   फ़ोटो भी पहचानता है (utils/picRead.js): लोन की credit report, पेंशन का SMS, रजिस्ट्री; बिल हो तो "पक्के बिल" पेज पर भेजता है 🆕
//   bankIn, gstIn, yearIn, retIn, keep   यही काम एक-एक करके ("साल की ITR" और "CA ने क्या भरा" भी इन्हीं से, ताकि असली file हर जगह से बचे)
//   getFile(id)   रखी हुई असली file वापस
// पढ़ा हुआ हिसाब: POST /api/ca-report/filed · असली file: POST /api/my-book/file (सिर्फ़ मालिक)
// ════════════════════════════════════════════════════════════════════════════
import { apiFetch, apiPost, apiPut } from './apiConfig';
import { SHOP, dmy, quarterOf, todayIst } from './gstBase';
import { accName, idOf } from './bankMatch';
import { b64 } from './fileSend';

const say = m => Object.assign(new Error(m), { say: true }), S = v => String(v ?? '').replace(/\s+/g, ' ').trim(), rs = n => `₹${Math.abs(Math.round(Number(n) || 0)).toLocaleString('en-IN')}`;
export const fyOf = d => (+d.slice(5, 7) >= 4 ? +d.slice(0, 4) : +d.slice(0, 4) - 1), fyNow = () => fyOf(todayIst()), fyL = y => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
export const qsOf = fy => [`${fy}-2`, `${fy}-3`, `${fy}-4`, `${fy + 1}-1`], fyOfQ = q => (/^FY20\d\d$/.test(q) ? +q.slice(2) : +q.slice(5) === 1 ? +q.slice(0, 4) - 1 : +q.slice(0, 4));
/** काग़ज़ों के नाम. need = CA को चाहिए ही */
export const DOCS = {
  bank: ['🏦', 'स्टेटमेंट'], r1: ['📄', 'GSTR-1'], r3b: ['📄', 'GSTR-3B'], r2b: ['📥', 'GSTR-2B'], reg: ['📗', 'CA की bill सूची'], other: ['🔁', 'MD Automobile की bill सूची'], oyear: ['🔁', 'MD Automobile का साल का हिसाब'], mdrep: ['🛵', 'MD Automobile की GST रिपोर्ट'],
  loancert: ['🏦', 'लोन का ब्याज certificate'], loandoc: ['📑', 'लोन का sanction letter, काग़ज़'], pens: ['🎖️', 'पेंशन का Form 16'], ais: ['🏛️', 'AIS, TIS, Form 26AS'], tds: ['🧾', 'TDS की पर्ची (Form 16A)'], save: ['💚', 'छूट के काग़ज़: LIC, PPF, health insurance'], ret: ['📘', 'भरी हुई ITR'], chal: ['💳', 'टैक्स की challan'], pbill: ['📸', 'पक्का बिल'], asset: ['🛠️', 'पक्के सामान के bill'], last: ['📘', 'पिछले साल की ITR'], prop: ['🏠', 'ज़मीन, मकान, गाड़ी के काग़ज़'], misc: ['📎', 'दूसरा काग़ज़'],
};
export const PLAIN = ['pens', 'loancert', 'ais', 'tds', 'last', 'save', 'asset', 'prop', 'loandoc', 'misc'];
/** आपके बताए लोन, OD: नाम और खाते पहले से भरे हुए */
export const SEED = [
  { sid: 'term', k: 'emi', n: 'Indifi टर्म लोन', use: 'biz', ac: 'SBI चालू खाता', aid: 'sbcur' }, { sid: 'homel', k: 'emi', n: 'Bandhan होम लोन', use: 'home', ac: 'SBI सेविंग खाता 1', aid: 'sbsav' }, { sid: 'pers', k: 'emi', n: 'SBI पर्सनल लोन', use: 'me', ac: 'SBI सेविंग खाता 1', aid: 'sbsav' },
  { sid: 'odsbi', k: 'od', n: 'SBI OD', use: 'biz', ac: 'SBI चालू खाता', aid: 'sbcur' }, { sid: 'odbaj', k: 'od', n: 'Bajaj Finserv OD', use: 'biz', ac: 'SBI चालू खाता', aid: 'sbcur' }];
/** कितने खाते, OD, लोन का स्टेटमेंट आ गया: { n, all }. जो लोन अभी भरे नहीं वे भी गिनती में */
export const stmOf = d => { const l = [...d.acs.map(a => a.docs.length), ...d.loans.filter(x => !x.now.off).map(x => x.st.docs.length)]; return { n: l.filter(Boolean).length, all: l.length + seedsOf(d).length }; };
export const seedsOf = d => { let skip = []; try { skip = JSON.parse(localStorage.getItem('vp_loan_skip') || '[]'); } catch { /* */ } return SEED.filter(s => !skip.includes(s.sid) && !d.loans.some(l => l.sid === s.sid)); };
/** Excel की पंक्तियाँ पढ़ने लायक: तारीख़ के कॉलम में 46305 नहीं, तारीख़ दिखे; खाता नंबर में comma न लगे; पूरे ख़ाली कॉलम हटें */
export function tidy(rows) {
  const cols = new Set(), used = new Set(), two = n => String(n).padStart(2, '0'), when = v => { const d = new Date(Math.round((v - 25569) * 864e5)); return `${two(d.getUTCDate())}-${two(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`; };
  const out = rows.map(r => Array.from(r, (v, i) => { if (v !== '' && v !== null && v !== undefined) used.add(i); if (typeof v === 'string') { if (v.length < 40 && /\bdate\b|तारीख/i.test(v)) cols.add(i); return v.trim(); } if (typeof v !== 'number') return v ?? ''; return cols.has(i) && v > 36000 && v < 60000 ? when(v) : Number.isInteger(v) && Math.abs(v) >= 1e9 ? String(v) : v; }));
  return out.map(r => r.filter((_, i) => used.has(i)));
}
/** PDF पर password हो तो */
export const askPw = (name, wrong) => window.prompt(`${wrong ? 'यह password नहीं चला। ' : ''}"${name}" पर password है। यहाँ लिखें (सेव नहीं होगा):`) || '';
const nice = e => (e.say || e.status || e.code === 'nolib' || /password|टूटी|ख़ाली/.test(e.message || '') ? `${e.message}${/password/.test(e.message) ? '। password सही लिखें, या बैंक की Excel डालें।' : ''}` : 'यह file पढ़ी नहीं गई।');

// ── 📂 असली file ──
const IMG = /\.(jpe?g|png|webp|heic)$/i;
/** फ़ोटो को छोटा करो (1 पन्ना ~200 KB), बाक़ी file जैसी है वैसी */
async function fit(f) {
  if (!/^image\//.test(f.type) && !IMG.test(f.name)) return f; const r = await (await import('./docFiles')).compressImageRobust(f, 1500, 0.72).catch(() => null);
  if (r?.blob && !r.failed) return new File([r.blob], f.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }); if (/heic$/i.test(f.name)) throw say('यह फ़ोटो (HEIC) नहीं खुली। कैमरे से दोबारा खींचकर डालें।'); return f;
}
/** → रखी हुई file का नाम-पता. जगह न हो या net टूटे तो null (पढ़ा हुआ हिसाब तब भी सेव रहता है) */
export async function keep(file, meta) {
  let f = await fit(file); if (f.size > 5.8 * 1048576 && /pdf/.test(f.type)) f = await (await import('./picRead')).slim(f, { ask: askPw }).catch(() => null) || f; if (f.size > 6 * 1048576) throw say(`${f.name} ${(f.size / 1048576).toFixed(1)} MB की है, 6 MB से छोटी चाहिए।`); return apiPost('/api/my-book/file', { ...meta, name: f.name, type: f.type, b64: await b64(f) });
}
const safe = async (file, meta) => { try { return [await keep(file, meta), '']; } catch (e) { console.warn('[docIn]', e.message); return [null, ` असली file नहीं रखी गई: ${e.say || e.status ? e.message : 'internet देखकर दोबारा डालें।'}`]; } };
export async function getFile(id) { const r = await apiFetch(`/api/my-book/file/${id}`), a = atob(r.b64), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i); return new File([u], r.name, { type: r.type }); }
const filed = b => apiPost('/api/ca-report/filed', b);

// ── 🏦 स्टेटमेंट ──
const KN = { sav: 'सेविंग खाते', cur: 'चालू खाते', od: 'OD', loan: 'लोन खाते' }, kindOf = to => (to.k === 'emi' ? 'loan' : to.k);
/** → { recs:[{ fy, r }], text, id } */
export async function bankIn(file, { to = null, ask = askPw, ok = m => window.confirm(m), pdf, only } = {}) {
  const R = await import('./bankRead'), o = await R.openBank(file, { ask, pdf }), kind = to && kindOf(to);
  let odd = false; if (to) {
    if (to.l4 && o.acc && to.l4 !== o.acc) { odd = true; if (!ok(`इस file में खाता …${o.acc} है, पर "${to.n}" का नंबर …${to.l4} है।\n\nफिर भी इसी में डालें?`)) throw say(`नहीं डाली। यह …${o.acc} वाले खाते की file है, उसी के कार्ड से डालें।`); }
    else if (o.type && o.type !== kind && !to.l4 && !ok(`यह file ${KN[o.type]} की लगती है, "${to.n}" की नहीं।\n\nफिर भी इसी में डालें?`)) throw say(`नहीं डाली। यह ${KN[o.type]} की file है, उसी के कार्ड से डालें।`);
    o.type = kind;
  }
  let ys = R.bankYears(o); if (only) { const y = ys.filter(x => x.fy === only); if (!y.length) throw say(`यह ${dmy(ys.at(-1).data.from)} से ${dmy(ys[0].data.to)} का स्टेटमेंट है, ${fyL(only)} का नहीं। ऊपर से सही साल चुनें।`); ys = [...y, ...ys.filter(x => x.fy !== only)]; }
  const z = ys.reduce((a, x) => (x.data.to > a.to ? x.data : a), ys[0].data), debt = ['od', 'loan'].includes(o.type), left = !debt || z.close === null ? undefined : o.type === 'loan' ? Math.abs(z.close) : Math.max(0, -z.close), em = o.type === 'loan' ? R.emiOf(o.list) : null;
  const { no, ifsc, br, rate, lim } = o.det, D = o.det, learned = { ...(odd ? {} : { no, ifsc, br, rate, lim, l4: o.acc, ...Object.fromEntries(['jt', 'amt', 'tot', 'from', 'end', 'sch', 'pay', 'emi', 'day'].filter(k => D[k]).map(k => [k, D[k]])) }), ...(left === undefined ? {} : { left, at: z.to }), ...(em || {}) }; let id = to?.id || '';
  if (to) id = (await apiPut('/api/my-book/learn', { ...learned, ...(to.id ? { id: to.id } : { sid: to.sid, n: to.n, k: to.k, use: to.use, ac: to.ac, aid: to.aid }) })).id;
  const recs = []; for (const y of ys) { const data = { ...y.data, ...(o.short && y.data === z ? { short: o.short } : {}), ...(id ? { aid: id } : { det: learned }) }; recs.push({ fy: y.fy, r: await filed({ q: `FY${y.fy}`, kind: 'bank', fp: `${idOf(data.acc, file.name)}${data.from.slice(5, 7)}${data.from.slice(8, 10)}`, name: file.name, data }) }); }
  const [kept, warn] = await safe(file, { fys: ys.map(y => y.fy), fids: recs.map(x => x.r.id), kind: 'bank', ref: id, q: `FY${ys[0].fy}` }), T = f => ys.reduce((s, y) => s + (y.data[f] || 0), 0), bad = T('bad');
  const reg = ['sav', 'cur'].includes(o.type) ? R.regular(o.list, o.bank).map(g => { const got = g.l4 && o.list.find(x => x.cr > 50000 && new RegExp(`transfer\\s*from\\s*\\d{7}${g.l4}\\b`, 'i').test(x.t)); return { ...g, ...(got ? { amt: got.cr, got: got.d } : {}) }; }) : [];      // इसी खाते से कौन से लोन की किस्त कटती है
  return { recs, id, learned, reg, short: o.short || '', jt: !!D.jt, kept, bad: !kept, text: `${to?.n || (o.acc ? accName(o.acc, '', o.bank, o.type) : 'स्टेटमेंट')}: ${T('n')} लेन-देन, ${dmy(ys.at(-1).data.from)} से ${dmy(z.to)}, जमा ${rs(T('cr'))}, निकासी ${rs(T('dr'))}${z.close === null ? '' : `, आख़िर में ${z.close < 0 ? 'उधार' : 'बाक़ी'} ${rs(z.close)}`}।${bad ? ` ${bad} जगह जोड़ नहीं मिला, बैंक की Excel डालकर देखें।` : ''}${warn}` };
}

// ── 🧾 GST return, MD की bill सूची ──
/** GSTR-1 की JSON और PDF दोनों आएँ तो एक ही गिनो: ब्योरा JSON का, "भरी गई" का सबूत (ARN, तारीख़) PDF का */
async function join(o, q, name) {
  if (o.kind !== 'r1') return [o, name]; const x = (await apiFetch(`/api/ca-report/filed?q=${q}`)).find(f => f.kind === 'r1' && (f.fp === o.fp || !f.fp || !o.fp)); if (!x || (x.data.from === 'pdf') === (o.data.from === 'pdf')) return [x && x.data.pdfT ? { ...o, fp: x.fp, data: { ...o.data, pdfT: x.data.pdfT, arn: x.data.arn, filedOn: x.data.filedOn, draft: x.data.draft } } : o, name];
  const pdf = o.data.from === 'pdf' ? o.data : x.data, full = o.data.from === 'pdf' ? x.data : o.data; return [{ ...o, fp: x.fp || '', data: { ...full, pdfT: pdf.taxed, arn: pdf.arn, filedOn: pdf.filedOn, draft: pdf.draft } }, `${x.name.split(' + ')[0]} + ${name}`];
}
/** → { q, kind, r } */
export async function gstIn(file, slot, k) {
  const o = await (await import('./gstFiled')).readFiled(file, slot); if (o.gstin && o.gstin !== SHOP.gstin) throw say(`यह दूसरे GST नंबर (${o.gstin}) की file है। आपका नंबर ${SHOP.gstin} है।`);
  if (o.kind === 'chal') o.fp = String(o.data.cpin || '').slice(-6); o.data = { ...o.data, draft: o.draft === true, arn: o.arn || '', filedOn: o.filedOn || '' }; const q = o.q || k; if (!q) throw say('इस file में तिमाही नहीं लिखी। नीचे सही तिमाही के बटन से डालें।');
  const [x, name] = await join(o, q, file.name), r = await filed({ q, kind: x.kind, fp: x.kind === 'other' || x.kind === 'reg' ? '' : x.fp, name, data: x.data }), [kept, warn] = await safe(file, { fys: [fyOfQ(q)], fids: [r.id], kind: x.kind, q }); return { q, kind: x.kind, r, kept, bad: !kept, warn };
}
/** MD Automobile की साल वाली file → { fy, r } */
export async function yearIn(file) {
  const o = await (await import('./itrYear')).readSaal(file); if (o.gstin && o.gstin !== SHOP.gstin) throw say('यह दूसरे GST नंबर की file है।'); const r = await filed({ q: `FY${o.fy}`, kind: 'oyear', fp: '', name: file.name, data: o.data }), [kept, warn] = await safe(file, { fys: [o.fy], fids: [r.id], kind: 'oyear', q: `FY${o.fy}` }); return { fy: o.fy, r, kept, bad: !kept, warn };
}

/** 📘 CA की भरी हुई ITR → उसी साल में { fy, r } */
export async function retIn(file, { ask = askPw, pdf } = {}) {
  const I = await import('./itrFiled'), o = await I.readItr(file, { ask, pdf }), was = (await apiFetch(`/api/ca-report/filed?q=FY${o.fy}`).catch(() => [])).find(f => f.kind === 'ret'), data = I.blend(was?.data, o.data), F = data.F, thin = data.src === 'slip', old = was?.data;      // रसीद, Computation, form: सबकी बातें जुड़ती हैं, कोई दूसरी को नहीं मिटाती
  const r = await filed({ q: `FY${o.fy}`, kind: 'ret', fp: '', name: was && was.name !== file.name && !was.name.includes(file.name) && was.data.src !== 'hand' ? `${was.name} + ${file.name}`.slice(0, 118) : was?.name?.includes(file.name) ? was.name : file.name, data }), [kept, warn] = await safe(file, { fys: [o.fy], fids: [r.id], kind: 'ret', tag: o.data.src, q: `FY${o.fy}` }); return { fy: o.fy, r, kept, bad: !kept, warn, text: `${o.data.src === 'comp' ? 'CA की Computation' : data.form || 'ITR'}${data.rev ? ' (Revised)' : ''}, ${fyL(o.fy)}${F.ti !== undefined ? `, टैक्स लगने वाली आमदनी ${rs(F.ti)}` : ''}${thin ? '। यह रसीद है, इसमें business नहीं लिखा। पूरे मिलान के लिए CA से "Computation" की PDF भी लेकर डालें' : ''}।` };
}

// ── 🔍 यह क्या है? ──
const QN = { 'apr-jun': 2, 'jul-sep': 3, 'oct-dec': 4, 'jan-mar': 1 };
/** नाम में Oct-Dec 2026 लिखा हो तो तिमाही */
export const qOfName = n => { const m = /(apr-jun|jul-sep|oct-dec|jan-mar)\D{0,3}(20\d\d)/i.exec(String(n).replace(/[_\s]+/g, ' ').replace(/ ?(-|to) ?/g, '-')); return m ? `${m[2]}-${QN[m[1].toLowerCase()]}` : ''; };
const byText = t => (/form\s*(no\.?\s*)?(16a|130a|131)\b/i.test(t) ? 'tds' : /form\s*(no\.?\s*)?(16|130)\b/i.test(t) ? 'pens' : /26\s*as\b|annual\s*information\s*statement|taxpayer\s*information/i.test(t) ? 'ais' : /interest\s*certificate|provisional\s*(interest|certificate)/i.test(t) ? 'loancert' : /sanction\s*letter|loan\s*agreement/i.test(t) ? 'loandoc' : /itr-?\s?[1-7v]\b|indian\s*income\s*tax\s*return|computation\s*of\s*(total\s*)?income|computation\s+\d/i.test(t) ? 'ret' : /md\s*automobile/i.test(t) && /gst|invoice/i.test(t) ? 'mdrep' : 'misc');
/** → { as:'bank'|'ca'|'other'|'oyear'|'plain', kind, pdf } */
export async function sniff(file, ask) {
  const pic = async b => { const o = await (await import('./picRead')).readPic(b).catch(() => null); return o ? { as: 'pic', o } : null; };
  if (/^image\//.test(file.type) || IMG.test(file.name)) return (await pic(file)) || { as: 'plain', kind: byText(file.name.replace(/[_-]+/g, ' ')) }; const name = file.name.replace(/[_-]+/g, ' '), head = new Uint8Array(await file.slice(0, 5).arrayBuffer()), sig = String.fromCharCode(...head);
  if (sig.startsWith('%PDF')) {
    const pdf = await (await import('./pdfRead')).readPdf(file, { ask }), t = pdf?.text || '', top = t.slice(0, 2500); if (!pdf) { const one = (await (await import('./pdfRead')).pdfPages(file, { ask, max: 1, width: 1500 }).catch(() => null))?.pages?.[0]; return (one && await pic(one)) || { as: 'plain', kind: byText(name), pdf }; }
    if (/PMT\s*[-–]?\s*06/i.test(top) && /challan/i.test(top)) return { as: 'ca', pdf }; if (/computation\s*of\s*(total\s*)?income/i.test(t.slice(0, 5000)) && /gross\s*total\s*income/i.test(t.slice(0, 6000))) return { as: 'ret', pdf }; if (/remaining\s+instal?lments/i.test(t) && /loan\s*id/i.test(t.replace(/\s+/g, ' '))) return { as: 'bank', pdf };
    if (/GSTR\s*-?\s*(3B|2B|1)\b/i.test(top) && /see\s*rule|registered\s*person|legal\s*name|\bARN\b/i.test(top) && !/md\s*automobile/i.test(top)) return { as: 'ca', pdf }; const k = byText(`${name}\n${top}`); if (k === 'ret') return { as: 'ret', pdf }; if (k !== 'misc' && k !== 'mdrep') return { as: 'plain', kind: k, pdf };
    try { if ((await import('./bankRead')).parsePdfBank(pdf)?.list.length > 1) return { as: 'bank', pdf }; } catch { /* */ } return { as: 'plain', kind: k, pdf };
  }
  if (/^\s*[{[]/.test(sig.replace(/^\u00ef\u00bb\u00bf/, '')) || /\.zip$/i.test(file.name)) return { as: !/\.zip$/i.test(file.name) && /"ITR-?[1-7]"\s*:/.test(await file.slice(0, 4000).text()) ? 'ret' : 'ca' };
  const X = await import('xlsx'); let wb; try { wb = X.read(await file.arrayBuffer(), { type: 'array', cellDates: false }); } catch { throw say('यह file पढ़ी नहीं गई। PDF, Excel, CSV, JSON या फ़ोटो डालें।'); }
  const N = wb.SheetNames.map(n => n.trim().toLowerCase()), rows = n => X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', blankrows: false }).slice(0, 60), top = wb.SheetNames.slice(0, 6).flatMap(n => rows(n).slice(0, 8)).map(r => r.map(S).join(' ')).join('\n');
  if (N.includes('saal')) return { as: 'oyear' }; if (N.includes('milan')) return { as: 'other' }; if (N.includes('b2cs') || (N.some(n => /^hsn/.test(n)) && N.some(n => /^docs?$/.test(n))) || /GSTIN\s+of\s+supplier/i.test(top)) return { as: 'ca' };
  const { parseSheet } = await import('./bankRead'); if (!/md\s*automobile \(/i.test(top) && wb.SheetNames.slice(0, 5).some(n => parseSheet(X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', blankrows: false }).slice(0, 200))?.list.length)) return { as: 'bank' };
  return { as: 'plain', kind: byText(`${name}\n${top}`) };
}

const nextM = d => { const k = +d.slice(0, 4) * 12 + +d.slice(5, 7); return `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`; };
/** कई file एक साथ. हर file का नतीजा अलग पंक्ति में */
export async function takeFiles(list, { fy = 0, to = null, slot = '', kind = '', q = '', ask = askPw, onStep } = {}) {
  const msgs = [], loose = [], pics = [], pageFy = fy, elsewhere = (y, x = 'वहाँ दिखेगा') => { if (pageFy && y !== pageFy) msgs.push(['👉', `यह ${fyL(y)} का है। ऊपर से वही साल चुनें, ${x}।`]); }; let last = null, bills = 0; fy = fy || fyNow();      // दूसरे साल या तिमाही का काग़ज़ हो तो बता दो कि कहाँ मिलेगा
  for (const f of list) {
    onStep?.([...msgs, ['⏳', `${f.name} पढ़ी जा रही है…`]]);
    try {
      const img = /^image\//.test(f.type) || IMG.test(f.name); if (img && slot && !kind) throw say('फ़ोटो से GST का form या Excel नहीं पढ़ी जाती। PDF, JSON या Excel डालें।'); let w = kind === 'ret' && !img ? { as: 'ret' } : kind ? { as: 'plain', kind } : slot && !img ? { as: slot } : to ? { as: img ? 'plain' : 'bank', kind: 'bank' } : await sniff(f, ask);
      if (w.as === 'plain' && ((to && img) || ['prop', 'pens', 'chal', 'last'].includes(kind))) { const x = await sniff(f, ask).catch(() => null); if (x?.as === 'pic' && ({ prop: ['land'], pens: ['pens'] }[kind] || (to ? ['loan', 'pens'] : [])).includes(x.o.as)) w = x; else if ((kind === 'chal' && x?.as === 'ca') || (kind === 'last' && x?.as === 'ret')) w = x; }      // बटन कोई भी हो, रक़म पढ़ी जा सके तो पढ़ो
      if (w.as === 'bank') { const r = await bankIn(f, { to, ask, pdf: w.pdf }); if (!to) loose.push(r); msgs.push([r.bad ? '⚠️' : '✅', `${f.name} → ${r.text}`]); last = { fy: r.recs[0].fy }; if (r.short) msgs.push(['✂️', `बैंक ने यह file 299 लेन-देन पर काट दी है। ${dmy(r.short)} से आगे का स्टेटमेंट अलग से उतारकर इसी में डालें (3-3 महीने का उतारें)।`]); if (!r.recs.some(x => x.fy === pageFy)) elsewhere(r.recs[0].fy); }
      else if (w.as === 'pic') { if (w.o.as === 'bill') { (await import('./picRead')).inbox.push({ file: f, got: w.o.got }); bills++; msgs.push([w.o.pro ? '🟡' : '📸', `${f.name}: ${w.o.pro === 'perf' ? 'यह Performa Invoice है, पक्का बिल नहीं' : w.o.pro === 'quote' ? 'यह Quotation है, पक्का बिल नहीं' : 'यह ख़रीद का बिल है'}। नीचे के बटन से खोलें।`]); } else pics.push([f, w.o]); }
      else if (w.as === 'ca' || w.as === 'other') { const r = await gstIn(f, w.as, q); msgs.push([r.bad ? '⚠️' : '✅', `${f.name}: ${DOCS[r.kind][1]}, ${quarterOf(r.q).hi}।${r.kind === 'chal' ? ` ${rs(r.r.data.tot)}${r.r.data.paid ? ' जमा हो चुके' : '। ⚠️ यह सिर्फ़ बनी हुई challan है, इस पर जमा होने का नंबर (BRN, CIN) नहीं है'}।` : ''}${r.warn}`]); last = { fy: fyOfQ(r.q) }; if (q && r.q !== q) msgs.push(['👉', `यह ${quarterOf(r.q).hi} की है। ऊपर से वही तिमाही चुनें, वहाँ दिखेगी।`]); }
      else if (w.as === 'ret') { const r = await retIn(f, { ask, pdf: w.pdf }); msgs.push([r.bad ? '⚠️' : '✅', `${f.name}: ${r.text}${r.warn}`]); last = { fy: r.fy }; elsewhere(r.fy, 'ITR वाले पेज पर पूरा मिलान दिखेगा'); }
      else if (w.as === 'oyear') { const r = await yearIn(f); msgs.push([r.bad ? '⚠️' : '✅', `${f.name}: ${DOCS.oyear[1]}, ${fyL(r.fy)}।${r.warn}`]); last = { fy: r.fy }; elsewhere(r.fy); }
      else { const k = w.kind || 'misc', qq = ['mdrep', 'chal'].includes(k) ? q || qOfName(f.name) : '', y = qq ? fyOfQ(qq) : fy; await keep(f, { fys: [y], fids: [], kind: k, q: qq, ref: to?.id || '' }); last = { fy: y }; msgs.push(['✅', `${f.name}: "${DOCS[k][1]}" में रखी।${k === 'bank' ? ' यह फ़ोटो है, इसमें से रक़म अपने-आप नहीं पढ़ी जाती। बैंक की Excel या PDF डालेंगे तो पूरा हिसाब बनेगा।' : k === 'misc' ? ' यह क्या है, ITR वाले पेज के "दूसरा काग़ज़" में चुन लें।' : ''}`]); }
    } catch (e) { if (!e.say) console.error(e); msgs.push(['⚠️', `${f.name}: ${nice(e)}`]); }
  }
  // जिस खाते में पहुँची, उसका नंबर, IFSC, बाक़ी रक़म भी भर दो
  let d = null; const book = () => apiFetch(`/api/my-book?fy=${last?.fy || fy}`); if (loose.length || pics.length) {
    d = await book().catch(() => null); let n = 0; for (const r of loose) {
      const id = r.recs[0].r.id, has = x => x.docs.some(y => y.id === id), a = d && (d.acs.find(has) || d.loans.find(l => has(l.st))), o = r.recs[0].r.data, free = a || !d ? [] : seedsOf(d).filter(x => (o.type === 'od' ? x.k === 'od' : o.type === 'loan' && x.k === 'emi' && (!o.lk || o.lk === x.use)) && o.bank && x.n.toLowerCase().includes(o.bank.toLowerCase())), sav = a || !d || o.type !== 'sav' ? [] : d.acs.filter(x => x.k === 'sav' && !x.l4 && !x.docs.length && (!o.bank || x.bank === o.bank)), one = sav.find(x => (x.jt === undefined ? -1 : +!!x.jt) === +r.jt) || sav.find(x => x.jt === undefined) || sav[0], to = a ? { to: a.id } : free.length === 1 ? { seed: free[0] } : one ? { to: one.id } : null;
      if (to) await apiPut(`/api/my-book/assign?fy=${last?.fy || fy}`, { id, ...to }).then(x => { d = x; n++; }).catch(e => console.warn('[docIn] assign', e.message)); if (!a && free.length === 1) msgs.push(['✅', `"${free[0].n}" का कार्ड इसी से भर गया।`]); else if (!a && one) msgs.push(['✅', `"${one.n}" में रखा${r.jt ? '। इस पर दो नाम हैं, इसलिए जॉइंट लिख दिया' : ''}।`]);
    }
    // इस खाते से जिन लोन की किस्त कटती है, उनके कार्ड भी भर दो
    const low = s => String(s || '').toLowerCase(), cardOf = (bank, l4) => (d?.loans || []).find(x => l4 && x.l4 === l4) || (d?.loans || []).find(x => x.k !== 'od' && !x.l4 && bank && low(x.n).includes(low(bank))), seedFor = bank => (d ? seedsOf(d) : []).find(x => x.k !== 'od' && bank && low(x.n).includes(low(bank)));
    const teach = async (bank, l4, got) => { const l = cardOf(bank, l4), s = l ? { id: l.id } : seedFor(bank) || (l4 ? { sid: `x${l4}`, n: `${bank || 'लोन'} …${l4}`, k: 'emi', use: 'me' } : null); if (!s) return null; const id = (await apiPut('/api/my-book/learn', { ...s, l4, ...got })).id; d = await book().catch(() => d); return d?.loans.find(x => x.id === id) || { id, n: s.n || '' }; };
    for (const r of loose) for (const g of r.reg || []) { const l = cardOf(g.bank, g.l4); if (l?.emi && l.l4 && l.amt) continue; const x = await teach(g.bank, g.l4, { emi: g.emi, day: g.day, pay: r.recs[0].r.data.acc, ...(g.amt ? { amt: g.amt, from: nextM(g.got) } : {}) }).catch(() => null); if (x) msgs.push(['✅', `${x.n}: हर महीने ${g.day} तारीख़ को ${rs(g.emi)} की किस्त इसी खाते में मिली${g.amt ? `, और ${dmy(g.got)} को ${rs(g.amt)} का लोन आया` : ''}। कार्ड में भर दी।`]); }
    for (const [f, o] of pics) try {
      if (o.as === 'loan') { const x = await teach(o.bank, o.l4, { amt: o.amt, cr: o.cr, from: o.from, tot: o.tot }); if (!x) { msgs.push(['⚠️', `${f.name}: यह लोन की फ़ोटो है, पर बैंक का नाम या नंबर नहीं पढ़ा गया। लोन के कार्ड में हाथ से भरें।`]); continue; } await keep(f, { fys: [fy], fids: [], kind: 'loandoc', ref: x.id, q: '' }); msgs.push(['✅', `${f.name} → ${x.n}${o.l4 ? ` …${o.l4}` : ''}${o.amt ? `: लोन ${rs(o.amt)}, report में बाक़ी ${rs(o.cr)}` : ''}।${o.tot ? '' : ' फ़ोटो में "Loan Duration" वाली लाइन कट गई है। थोड़ा नीचे सरकाकर दोबारा screenshot लें और यहीं डालें, या कार्ड में "✏️ डिटेल बदलें" से कुल किस्तें भरें। तब ब्याज दर भी अपने-आप निकलेगी।'}`]); }
      else if (o.as === 'pens') { const was = d?.pens?.a; if (was !== o.a) await apiPut(`/api/my-book/pens?fy=${fy}`, { ...(d?.pens || {}), a: o.a, day: o.day || d?.pens?.day || 1 }); await keep(f, { fys: [fy], fids: [], kind: 'misc', ref: 'pens', q: '' }); msgs.push(['✅', `${f.name}: पेंशन हर महीने ${rs(o.a)}${o.l4 ? `, खाता …${o.l4}` : ''}। भर दी।`]); d = await book().catch(() => d); }
      else if (o.as === 'land') { const y = o.d ? fyOf(o.d) : fy; await apiPut('/api/ca-report/year', { fy: y, set: { [`land_${(o.no || f.name).replace(/\W/g, '').slice(-8) || 'x'}`]: Object.fromEntries(['d', 'price', 'val', 'duty', 'fee', 'cash'].filter(k => o[k]).map(k => [k, String(o[k])])) } }); await keep(f, { fys: [y], fids: [], kind: 'prop', ref: '', q: '' }); last = { fy: y }; msgs.push(['✅', `${f.name}: रजिस्ट्री ${dmy(o.d)}, क़ीमत ${rs(o.price)}, सरकारी क़ीमत ${rs(o.val)}, stamp ${rs(o.duty)}, fee ${rs(o.fee)}।`]); elsewhere(y, 'ITR वाले पेज पर इसकी बात दिखेगी'); }
    } catch (e) { if (!e.say) console.error(e); msgs.push(['⚠️', `${f.name}: ${nice(e)}`]); }
    if (d?.loose.length) msgs.push(['👇', `${d.loose.length === 1 ? 'एक स्टेटमेंट' : `${d.loose.length} स्टेटमेंट`} किस खाते का है, यह पक्का नहीं हुआ। नीचे लाल डिब्बे में खाता चुनें।`]);
  }
  return { msgs, d, fy: last?.fy || fy, bills };
}
