// ════════════════════════════════════════════════════════════════════════════
// utils/docIn.js — 📥 कोई भी काग़ज़ डालो: ऐप ख़ुद पहचाने, पढ़े, सही जगह रखे, और असली file भी सँभाले 🆕
// ════════════════════════════════════════════════════════════════════════════
//   takeFiles(files, { fy, to, slot, kind, q, ask, onStep })  → { msgs:[[निशान, लिखा]], d }
//       to   = जिस खाते या लोन के कार्ड से डाली { id, n, k, l4 } या अभी न भरा लोन { sid, n, k, use, ac }
//       SEED = मालिक के बताए लोन और OD, नाम और खाते पहले से भरे हुए
//       slot = 'ca' (GST return) · 'other' (MD Automobile की bill सूची)      kind = सीधे यही काग़ज़ (Form 16, AIS…)
//       कुछ न दें तो ख़ुद पहचानता है: बैंक / OD / लोन का स्टेटमेंट, GSTR-1, 3B, 2B, भरी हुई ITR, MD Automobile की file, बाक़ी काग़ज़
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
  { sid: 'term', k: 'emi', n: 'SBI टर्म लोन', use: 'biz', ac: 'SBI चालू खाता', aid: 'sbcur' }, { sid: 'homel', k: 'emi', n: 'SBI होम लोन', use: 'home', ac: 'SBI सेविंग खाता 2', aid: 'sbper' }, { sid: 'pers', k: 'emi', n: 'SBI पर्सनल लोन', use: 'me', ac: 'SBI सेविंग खाता 1', aid: 'sbsav' },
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
  const f = await fit(file); if (f.size > 6 * 1048576) throw say(`${f.name} ${(f.size / 1048576).toFixed(1)} MB की है, 6 MB से छोटी चाहिए।`); return apiPost('/api/my-book/file', { ...meta, name: f.name, type: f.type, b64: await b64(f) });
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
  const { no, ifsc, br, rate, lim } = o.det, learned = { ...(odd ? {} : { no, ifsc, br, rate, lim, l4: o.acc }), ...(left === undefined ? {} : { left, at: z.to }), ...(em || {}) }; let id = to?.id || '';
  if (to) id = (await apiPut('/api/my-book/learn', { ...learned, ...(to.id ? { id: to.id } : { sid: to.sid, n: to.n, k: to.k, use: to.use, ac: to.ac, aid: to.aid }) })).id;
  const recs = []; for (const y of ys) { const data = { ...y.data, ...(id ? { aid: id } : { det: learned }) }; recs.push({ fy: y.fy, r: await filed({ q: `FY${y.fy}`, kind: 'bank', fp: `${idOf(data.acc, file.name)}${data.from.slice(5, 7)}`, name: file.name, data }) }); }
  const [kept, warn] = await safe(file, { fys: ys.map(y => y.fy), fids: recs.map(x => x.r.id), kind: 'bank', ref: id, q: `FY${ys[0].fy}` }), T = f => ys.reduce((s, y) => s + (y.data[f] || 0), 0), bad = T('bad');
  return { recs, id, learned, kept, bad: !kept, text: `${to?.n || (o.acc ? accName(o.acc, '', o.bank, o.type) : 'स्टेटमेंट')}: ${T('n')} लेन-देन, ${dmy(ys.at(-1).data.from)} से ${dmy(z.to)}, जमा ${rs(T('cr'))}, निकासी ${rs(T('dr'))}${z.close === null ? '' : `, आख़िर में ${z.close < 0 ? 'उधार' : 'बाक़ी'} ${rs(z.close)}`}।${bad ? ` ${bad} जगह जोड़ नहीं मिला, बैंक की Excel डालकर देखें।` : ''}${warn}` };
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
  o.data = { ...o.data, draft: o.draft === true, arn: o.arn || '', filedOn: o.filedOn || '' }; const q = o.q || k; if (!q) throw say('इस file में तिमाही नहीं लिखी। नीचे सही तिमाही के बटन से डालें।');
  const [x, name] = await join(o, q, file.name), r = await filed({ q, kind: x.kind, fp: x.kind === 'other' || x.kind === 'reg' ? '' : x.fp, name, data: x.data }), [kept, warn] = await safe(file, { fys: [fyOfQ(q)], fids: [r.id], kind: x.kind, q }); return { q, kind: x.kind, r, kept, bad: !kept, warn };
}
/** MD Automobile की साल वाली file → { fy, r } */
export async function yearIn(file) {
  const o = await (await import('./itrYear')).readSaal(file); if (o.gstin && o.gstin !== SHOP.gstin) throw say('यह दूसरे GST नंबर की file है।'); const r = await filed({ q: `FY${o.fy}`, kind: 'oyear', fp: '', name: file.name, data: o.data }), [kept, warn] = await safe(file, { fys: [o.fy], fids: [r.id], kind: 'oyear', q: `FY${o.fy}` }); return { fy: o.fy, r, kept, bad: !kept, warn };
}

/** 📘 CA की भरी हुई ITR → उसी साल में { fy, r } */
export async function retIn(file, { ask = askPw, pdf } = {}) {
  const o = await (await import('./itrFiled')).readItr(file, { ask, pdf }), old = (await apiFetch(`/api/ca-report/filed?q=FY${o.fy}`).catch(() => [])).find(f => f.kind === 'ret')?.data, thin = o.data.src === 'slip', F = thin ? { ...o.data.F, ...(old?.F || {}) } : { ...(old?.src === 'hand' ? old.F : {}), ...o.data.F };      // रसीद में पूरा ब्योरा नहीं होता: पहले से पढ़े आँकड़े न मिटें
  const data = thin && old ? { ...old, ack: o.data.ack || old.ack, on: o.data.on || old.on, F } : { ...o.data, ack: o.data.ack || old?.ack || '', on: o.data.on || old?.on || '', F }, r = await filed({ q: `FY${o.fy}`, kind: 'ret', fp: '', name: file.name, data }), [kept, warn] = await safe(file, { fys: [o.fy], fids: [r.id], kind: 'ret', q: `FY${o.fy}` }); return { fy: o.fy, r, kept, bad: !kept, warn, text: `${data.form}, ${fyL(o.fy)}${F.ti !== undefined ? `, टैक्स लगने वाली आमदनी ${rs(F.ti)}` : ''}${thin && !old ? '। यह रसीद है, पूरा मिलान JSON या "Download Form" वाली PDF से होगा' : ''}।` };
}

// ── 🔍 यह क्या है? ──
const QN = { 'apr-jun': 2, 'jul-sep': 3, 'oct-dec': 4, 'jan-mar': 1 };
/** नाम में Oct-Dec 2026 लिखा हो तो तिमाही */
export const qOfName = n => { const m = /(apr-jun|jul-sep|oct-dec|jan-mar)\D{0,3}(20\d\d)/i.exec(String(n).replace(/[_\s]+/g, ' ').replace(/ ?(-|to) ?/g, '-')); return m ? `${m[2]}-${QN[m[1].toLowerCase()]}` : ''; };
const byText = t => (/form\s*(no\.?\s*)?(16a|130a|131)\b/i.test(t) ? 'tds' : /form\s*(no\.?\s*)?(16|130)\b/i.test(t) ? 'pens' : /26\s*as\b|annual\s*information\s*statement|taxpayer\s*information/i.test(t) ? 'ais' : /interest\s*certificate|provisional\s*(interest|certificate)/i.test(t) ? 'loancert' : /sanction\s*letter|loan\s*agreement/i.test(t) ? 'loandoc' : /itr-?\s?[1-7v]\b|indian\s*income\s*tax\s*return/i.test(t) ? 'ret' : /md\s*automobile/i.test(t) && /gst|invoice/i.test(t) ? 'mdrep' : 'misc');
/** → { as:'bank'|'ca'|'other'|'oyear'|'plain', kind, pdf } */
export async function sniff(file, ask) {
  if (/^image\//.test(file.type) || IMG.test(file.name)) return { as: 'plain', kind: byText(file.name.replace(/[_-]+/g, ' ')) }; const name = file.name.replace(/[_-]+/g, ' '), head = new Uint8Array(await file.slice(0, 5).arrayBuffer()), sig = String.fromCharCode(...head);
  if (sig.startsWith('%PDF')) {
    const pdf = await (await import('./pdfRead')).readPdf(file, { ask }), t = pdf?.text || '', top = t.slice(0, 2500); if (!pdf) return { as: 'plain', kind: byText(name), pdf };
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

/** कई file एक साथ. हर file का नतीजा अलग पंक्ति में */
export async function takeFiles(list, { fy = 0, to = null, slot = '', kind = '', q = '', ask = askPw, onStep } = {}) {
  const msgs = [], loose = [], pageFy = fy, elsewhere = (y, x = 'वहाँ दिखेगा') => { if (pageFy && y !== pageFy) msgs.push(['👉', `यह ${fyL(y)} का है। ऊपर से वही साल चुनें, ${x}।`]); }; let last = null; fy = fy || fyNow();      // दूसरे साल या तिमाही का काग़ज़ हो तो बता दो कि कहाँ मिलेगा
  for (const f of list) {
    onStep?.([...msgs, ['⏳', `${f.name} पढ़ी जा रही है…`]]);
    try {
      const img = /^image\//.test(f.type) || IMG.test(f.name); if (img && slot && !kind) throw say('फ़ोटो से GST का form या Excel नहीं पढ़ी जाती। PDF, JSON या Excel डालें।'); const w = kind === 'ret' && !img ? { as: 'ret' } : kind ? { as: 'plain', kind } : slot && !img ? { as: slot } : to ? { as: img ? 'plain' : 'bank', kind: 'bank' } : await sniff(f, ask);
      if (w.as === 'bank') { const r = await bankIn(f, { to, ask, pdf: w.pdf }); if (!to) loose.push(r); msgs.push([r.bad ? '⚠️' : '✅', `${f.name} → ${r.text}`]); last = { fy: r.recs[0].fy }; if (!r.recs.some(x => x.fy === pageFy)) elsewhere(r.recs[0].fy); }
      else if (w.as === 'ca' || w.as === 'other') { const r = await gstIn(f, w.as, q); msgs.push([r.bad ? '⚠️' : '✅', `${f.name}: ${DOCS[r.kind][1]}, ${quarterOf(r.q).hi}।${r.warn}`]); last = { fy: fyOfQ(r.q) }; if (q && r.q !== q) msgs.push(['👉', `यह ${quarterOf(r.q).hi} की है। ऊपर से वही तिमाही चुनें, वहाँ दिखेगी।`]); }
      else if (w.as === 'ret') { const r = await retIn(f, { ask, pdf: w.pdf }); msgs.push([r.bad ? '⚠️' : '✅', `${f.name}: ${r.text}${r.warn}`]); last = { fy: r.fy }; elsewhere(r.fy, 'ITR वाले पेज पर पूरा मिलान दिखेगा'); }
      else if (w.as === 'oyear') { const r = await yearIn(f); msgs.push([r.bad ? '⚠️' : '✅', `${f.name}: ${DOCS.oyear[1]}, ${fyL(r.fy)}।${r.warn}`]); last = { fy: r.fy }; elsewhere(r.fy); }
      else { const k = w.kind || 'misc', qq = ['mdrep', 'chal'].includes(k) ? q || qOfName(f.name) : '', y = qq ? fyOfQ(qq) : fy; await keep(f, { fys: [y], fids: [], kind: k, q: qq, ref: to?.id || '' }); last = { fy: y }; msgs.push(['✅', `${f.name}: "${DOCS[k][1]}" में रखी।${k === 'bank' ? ' यह फ़ोटो है, इसमें से रक़म अपने-आप नहीं पढ़ी जाती। बैंक की Excel या PDF डालेंगे तो पूरा हिसाब बनेगा।' : k === 'misc' ? ' यह क्या है, ITR वाले पेज के "दूसरा काग़ज़" में चुन लें।' : ''}`]); }
    } catch (e) { if (!e.say) console.error(e); msgs.push(['⚠️', `${f.name}: ${nice(e)}`]); }
  }
  // जिस खाते में पहुँची, उसका नंबर, IFSC, बाक़ी रक़म भी भर दो
  let d = null; const book = () => apiFetch(`/api/my-book?fy=${last?.fy || fy}`); if (loose.length) {
    d = await book().catch(() => null); let n = 0; for (const r of loose) {
      const id = r.recs[0].r.id, has = x => x.docs.some(y => y.id === id), a = d && (d.acs.find(has) || d.loans.find(l => has(l.st))), o = r.recs[0].r.data, free = a || !d ? [] : seedsOf(d).filter(x => (o.type === 'od' ? x.k === 'od' : o.type === 'loan' && x.k === 'emi' && (!o.lk || o.lk === x.use)) && o.bank && x.n.toLowerCase().includes(o.bank.toLowerCase())), to = a ? { to: a.id } : free.length === 1 ? { seed: free[0] } : null;
      if (to) await apiPut(`/api/my-book/assign?fy=${last?.fy || fy}`, { id, ...to }).then(x => { d = x; n++; }).catch(e => console.warn('[docIn] assign', e.message)); if (!a && free.length === 1) msgs.push(['✅', `"${free[0].n}" का कार्ड इसी से भर गया।`]);
    }
    if (d?.loose.length) msgs.push(['👇', `${d.loose.length === 1 ? 'एक स्टेटमेंट' : `${d.loose.length} स्टेटमेंट`} किस खाते का है, यह पक्का नहीं हुआ। नीचे लाल डिब्बे में खाता चुनें।`]);
  }
  return { msgs, d, fy: last?.fy || fy };
}
