// ════════════════════════════════════════════════════════════════════════════
// utils/docPack.js — 📤 CA को देने के लिए: खाते और लोन की सूची (PDF), सारे काग़ज़ एक PDF में, या एक ZIP में 🆕
// ════════════════════════════════════════════════════════════════════════════
//   listPdf(d)                     हर खाते का नंबर, IFSC, बाक़ी रक़म; हर लोन की किस्त, ब्याज, मूलधन; पेंशन कब-कब आई
//   onePdf(items, { pack, onStep }) items = [{ t:नाम, file }]. PDF के पन्ने, फ़ोटो, और Excel की table, सब एक के बाद एक. सबसे ऊपर सूची
//   oneZip(items, pack)            असली file जैसी हैं वैसी (Excel भी)        pack = { t: ऊपर का नाम, when: 'अक्टूबर से दिसंबर 2026', file: 'GST_Oct-Dec_2026' }
//   billsPdf(list, …)              पक्के बिलों की सूची, फिर हर बिल की फ़ोटो. बिना GST + GST + Round Off = कुल
// ════════════════════════════════════════════════════════════════════════════
import { PDF_CSS, SHOP, dmy, pdfTable, todayIst } from './gstReport';
import { htmlToPdf, htmlsToPdf } from './domPdf';
import { zipOf } from './xlsxMake';
import { fyL } from './ownerView';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), n0 = v => Number(v) || 0, n = v => (v === null || v === undefined ? '' : `${v < 0 ? '-' : ''}${Math.abs(Math.round(v)).toLocaleString('en-IN')}`), n2 = v => (v ? n0(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '');
const ME = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], mon = m => (m ? `${ME[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}` : ''), sum = (l, f) => l.reduce((s, x) => s + n0(f(x)), 0), file = (blob, name, type = 'application/pdf') => new File([blob], name, { type });
const page = (title, body) => `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><title>${title}</title><style>${PDF_CSS}h2{font-size:14px;margin:15px 0 5px}.mut{color:#64748b;font-size:10.5px}</style></head><body><div class="pg">${body}</div></body></html>`;
const top = p => `<h1>${SHOP.name}</h1><div class="sub">PAN ${SHOP.gstin.slice(2, 12)} &nbsp;|&nbsp; GSTIN ${SHOP.gstin} &nbsp;|&nbsp; ${esc(p.when)}</div><div class="sub"><b>${esc(p.t)}</b>, ${dmy(todayIst())} को बनी</div>`;
const head = (d, t) => `<h1>${SHOP.name}</h1><div class="sub">PAN ${SHOP.gstin.slice(2, 12)} &nbsp;|&nbsp; GSTIN ${SHOP.gstin} &nbsp;|&nbsp; ${fyL(d.fy)}</div><div class="sub"><b>${t}</b>, ${dmy(d.today)} को बनी</div>`;
const USE = { biz: 'धंधे का', home: 'मकान का', me: 'पर्सनल' }, OF = { vp: 'VP Honda', md: 'MD Automobile, फ़ाइनेंस', me: 'घर, पर्सनल' }, KIND = { sav: 'सेविंग', cur: 'चालू' };

/** हर खाता, OD, लोन, पेंशन: एक सूची. यह CA की ITR में "Bank Account Details" और ब्याज के लिए है */
export function listHtmls(d) {
  const emi = d.loans.filter(l => l.k !== 'od'), od = d.loans.filter(l => l.k === 'od'), span = st => (st.docs.length ? `${dmy(st.docs.at(-1).from)} से ${dmy(st.docs[0].to)}` : 'नहीं डाला'), num = x => esc(x.no || (x.l4 ? `...${x.l4}` : '-')), later = [...d.acs.filter(a => !a.docs.length), ...d.loans.filter(l => !l.st.docs.length)].map(x => x.n);
  const one = `${head(d, 'बैंक खाते, OD और लोन की सूची')}
<h2>1. बैंक खाते</h2>${pdfTable([19, 9, 19, 14, 13, 13, 13], [['खाता'], ['प्रकार', 'c'], ['खाता नंबर, IFSC'], ['किस काम का'], ['जमा (₹)', 'r'], ['निकासी (₹)', 'r'], ['बाक़ी (₹)', 'r']], d.acs.map(a => [`<b>${esc(a.n)}</b><br><span class="mut">${esc([a.bank, a.br].filter(Boolean).join(', '))}</span>`, `${KIND[a.k] || ''}${a.jt ? '<br><span class="mut">जॉइंट</span>' : ''}`, `${num(a)}<br><span class="mut">${esc(a.ifsc || '')}</span>`, OF[a.of] || '', a.docs.length ? n(a.tot.cr) : '', a.docs.length ? n(a.tot.dr) : '', a.bal === null ? '-' : `${n(a.bal)}<br><span class="mut">${dmy(a.balAt)}</span>`]))}
${od.length ? `<h2>2. OD खाते</h2>${pdfTable([20, 21, 14, 14, 9, 22], [['OD'], ['खाता नंबर'], ['Limit (₹)', 'r'], ['निकाला हुआ (₹)', 'r'], ['दर', 'c'], [`${fyL(d.fy)} का ब्याज (₹)`, 'r']], od.map(l => [`<b>${esc(l.n)}</b><br><span class="mut">${USE[l.use]}</span>`, num(l), n(l.lim), `${n(l.now.left)}<br><span class="mut">${l.at ? dmy(l.at) : ''}</span>`, l.rate ? `${l.rate}%` : '', `${n(l.y.int)}<br><span class="mut">${l.y.est ? `${l.y.est} महीने अंदाज़ा` : 'स्टेटमेंट से'}</span>`]), ['कुल', '', '', n(sum(od, l => l.now.left)), '', n(sum(od, l => l.y.int))])}` : ''}
${emi.length ? `<h2>${od.length ? 3 : 2}. लोन</h2>${pdfTable([17, 17, 12, 9, 12, 8, 12, 13], [['लोन'], ['खाता नंबर'], ['किस्त (₹)', 'r'], ['तारीख़', 'c'], ['बाक़ी मूलधन', 'r'], ['दर', 'c'], ['साल का ब्याज', 'r'], ['साल में मूलधन चुका', 'r']], emi.map(l => [`<b>${esc(l.n)}</b><br><span class="mut">${USE[l.use]}${l.total ? `, ${l.paid ?? '?'} / ${l.total} किस्त` : ''}</span>`, `${num(l)}<br><span class="mut">${esc(l.ac || '')} से</span>`, n(l.emi), l.day || '', `${n(l.now.left)}<br><span class="mut">${l.now.over ? `${mon(l.now.over)} तक` : ''}</span>`, l.rate ? `${l.rate}%` : '', n(l.y.int), n(l.y.prin)]), ['कुल', '', n(sum(emi, l => l.emi)), '', n(sum(emi, l => l.now.left)), '', n(sum(emi, l => l.y.int)), n(sum(emi, l => l.y.prin))])}<div class="sub">धंधे वाले लोन का सिर्फ़ ब्याज ख़र्च है। ब्याज ${emi.some(l => l.y.bank) ? 'जहाँ स्टेटमेंट है वहाँ उससे, बाक़ी ' : ''}किस्त के हिसाब से निकाला है, बैंक के ब्याज certificate से मिला लें।</div>` : ''}
<h2>पेंशन</h2><div class="sub">${d.tot.pen ? `${fyL(d.fy)} में अब तक Rs ${n(d.tot.pen)}${d.pensLog.length ? ` (${d.pensLog.length} बार, बैंक स्टेटमेंट से)` : ' (आपकी भरी रक़म से)'}` : 'नहीं भरी'}</div>
<h2>किसका स्टेटमेंट कब तक का है</h2>${pdfTable([34, 26, 40], [['खाता'], ['स्टेटमेंट'], ['जो महीने बाक़ी हैं']], [...d.acs, ...d.loans.map(l => ({ n: l.n, ...l.st }))].filter(x => x.docs.length).map(x => [esc(x.n), span(x), x.gap.length ? x.gap.map(m => mon(m)).join(', ') : 'पूरा है']))}${later.length ? `<div class="sub">इनका स्टेटमेंट अलग से भेजा जाएगा: ${esc(later.join(', '))}</div>` : ''}`;
  const T = { paid: 'कटी', miss: 'स्टेटमेंट में नहीं दिखी', next: 'आनी है', none: 'स्टेटमेंट नहीं' }, two = emi.filter(l => l.log.length).map(l => `<h2 class="cut">${esc(l.n)}: ${fyL(d.fy)} की किस्तें</h2>${pdfTable([15, 14, 14, 14, 16, 27], [['तारीख़'], ['किस्त (₹)', 'r'], ['ब्याज (₹)', 'r'], ['मूलधन (₹)', 'r'], ['बाक़ी (₹)', 'r'], ['हाल']], l.log.map(x => [x.due ? dmy(x.due) : mon(x.m), n(x.v ?? x.emi), n(x.int), n(x.prin), n(x.left), `${T[x.st]}${x.d ? ` ${dmy(x.d)}` : ''}`]), ['कुल', n(sum(l.log, x => x.v ?? x.emi)), n(sum(l.log, x => x.int)), n(sum(l.log, x => x.prin)), '', ''])}`).join('') + (d.pensLog.length ? `<h2 class="cut">पेंशन कब-कब आई</h2>${pdfTable([30, 30, 40], [['तारीख़'], ['रक़म (₹)', 'r'], ['खाता']], d.pensLog.map(x => [dmy(x.d), n(x.v), esc(d.acs.find(a => a.id === x.id)?.n || '')]), ['कुल', n(sum(d.pensLog, x => x.v)), ''])}` : '');
  return [one, two].filter(Boolean).map(b => page('Khate Loan Soochi', b));
}
const FY = d => `FY_${fyL(d.fy)}`;
export async function listPdf(d) { return file(await htmlsToPdf(listHtmls(d), 'Khate Loan Soochi', { foot: `V P HONDA   |   Accounts and Loans   |   ${fyL(d.fy)}` }), `Khate_aur_Loan_Soochi_${FY(d)}.pdf`); }

/** Excel, CSV → PDF में table. स्टेटमेंट हो तो तारीख़, विवरण, निकासी, जमा, बाक़ी */
async function sheetPdf(t, f) {
  const o = /GSTR|GST_|Hisaab|ITR_/i.test(f.name) ? null : await (await import('./bankRead')).openBank(f).catch(() => null);
  if (o?.list.length > 1) { const l = o.list.slice(0, 2500); return htmlToPdf(page(t, `<h2>${esc(t)}</h2><div class="sub">${esc(f.name)}</div>${pdfTable([12, 46, 14, 14, 14], [['Date'], ['Description'], ['Debit', 'r'], ['Credit', 'r'], ['Balance', 'r']], l.map(x => [dmy(x.d), esc(x.t.slice(0, 160)), n2(x.dr), n2(x.cr), x.bal === null ? '' : `${x.bal < 0 ? '-' : ''}${n2(Math.abs(x.bal))}`]), ['Total', `${o.list.length} entries`, n2(sum(o.list, x => x.dr)), n2(sum(o.list, x => x.cr)), ''])}`), t, { foot: 'Statement' }); }
  const X = await import('xlsx'), wb = X.read(await f.arrayBuffer(), { type: 'array', cellDates: false }), { tidy } = await import('./docIn'), num = v => typeof v === 'number', H = wb.SheetNames.filter(x => !/^read\s*me$|^पढ़/i.test(x.trim())).slice(0, 8).map(s => {
    const r = tidy(X.utils.sheet_to_json(wb.Sheets[s], { header: 1, defval: '', blankrows: false })), all = Math.max(1, ...r.slice(0, 80).map(x => x.length)), w = Math.min(14, all), l = r.slice(0, 500), more = [r.length > 500 && `और ${r.length - 500} पंक्तियाँ`, all > w && `और ${all - w} कॉलम`].filter(Boolean); if (r.length < 2) return '';      // ख़ाली sheet छोड़ें
    return page(s, `<h2>${esc(t)}: ${esc(s)}</h2><table style="font-size:${w > 10 ? 8.5 : 10}px">${l.map(x => `<tr>${Array.from({ length: w }, (_, i) => `<td class="${num(x[i]) ? 'r' : ''}">${num(x[i]) ? x[i].toLocaleString('en-IN', { maximumFractionDigits: 2 }) : esc(String(x[i] ?? '').slice(0, 120))}</td>`).join('')}</tr>`).join('')}</table>${more.length ? `<div class="sub">${more.join(', ')} असली Excel में हैं।</div>` : ''}`);
  }).filter(Boolean); if (!H.length) throw new Error('sheet ख़ाली');
  return htmlsToPdf(H, t, { foot: 'Sheet' });
}
/** सब एक PDF में. → { file, skip:[नाम] } */
export async function onePdf(items, { pack, onStep, ask, bare } = {}) {
  const { PDFDocument } = await import('pdf-lib'), out = await PDFDocument.create(), skip = [], done = [];
  const add = async bytes => { const src = await PDFDocument.load(bytes), l = await out.copyPages(src, src.getPageIndices()); l.forEach(p => out.addPage(p)); return l.length; }, pic = async b => { const by = await b.arrayBuffer(), im = /png/.test(b.type) ? await out.embedPng(by) : await out.embedJpg(by), p = out.addPage([595.28, 841.89]), k = Math.min(555 / im.width, 802 / im.height); p.drawImage(im, { x: (595.28 - im.width * k) / 2, y: 821 - im.height * k, width: im.width * k, height: im.height * k }); return 1; };
  for (const [i, x] of items.entries()) {
    onStep?.(i + 1, items.length, x.t); const f = x.file; try {
      let k = 0; if (/pdf/.test(f.type)) { try { k = await add(await f.arrayBuffer()); } catch { const r = await (await import('./pdfRead')).pdfPages(f, { ask, max: 60 }); for (const b of r.pages) k += await pic(b); } }      // password वाली: पन्नों की तस्वीर
      else if (/jpe?g|png/.test(f.type)) k = await pic(f); else if (/sheet|excel|csv|plain/.test(f.type)) k = await add(await (await sheetPdf(x.t, f)).arrayBuffer()); else { skip.push(x.t); continue; } done.push([x.t, k, f.name]);
    } catch (e) { console.warn('[docPack]', x.t, e.message); skip.push(x.t); }
  }
  if (!done.length) throw Object.assign(new Error('कोई काग़ज़ PDF में नहीं आ पाया। ZIP बनाकर भेजें।'), { say: true });
  if (bare) return { file: file(await out.save(), `${pack.file}.pdf`), skip, n: done.length };
  // सूची ख़ुद जितने पन्ने की हो, नंबर उतने आगे से
  const list = async from => { let at = from; const html = page('Soochi', `${top(pack)}<h2>इस PDF में क्या-क्या है</h2>${pdfTable([8, 62, 15, 15], [['#', 'c'], ['काग़ज़'], ['पन्ना नंबर', 'c'], ['कितने पन्ने', 'c']], done.map(([t, k, f], i) => { const r = [i + 1, `<b>${esc(t)}</b><br><span class="mut">${esc(f)}</span>`, at, k]; at += k; return r; }))}${skip.length ? `<div class="sub">ये अलग से भेजे जाएँगे: ${esc(skip.join(', '))}</div>` : ''}`); return PDFDocument.load(await (await htmlToPdf(html, 'Soochi')).arrayBuffer()); };
  let idx = await list(2); if (idx.getPageCount() > 1) idx = await list(idx.getPageCount() + 1); (await out.copyPages(idx, idx.getPageIndices())).forEach((p, i) => out.insertPage(i, p));
  out.setTitle(`V P HONDA ${pack.file}`); const { StandardFonts, rgb } = await import('pdf-lib'), font = await out.embedFont(StandardFonts.Helvetica), P = out.getPages(); P.forEach((p, i) => p.drawText(`${i + 1} / ${P.length}`, { x: p.getSize().width - 52, y: 8, size: 8, font, color: rgb(0.35, 0.4, 0.48) }));
  return { file: file(await out.save(), `CA_${pack.file}.pdf`), skip, n: done.length };
}
/** 📸 पक्के बिल: ऊपर सूची (सप्लायर, नंबर, GST), फिर हर बिल. get(id) = असली file */
export async function billsPdf(list, { pack, get, onStep, ask }) {
  const K = { parts: 'Parts', acc: 'Accessories', cost: 'ख़र्च', asset: 'सामान, मशीन' }, n = v => n2(v) || '0.00', ro = b => Math.round((n0(b.v) - n0(b.t) - n0(b.g)) * 100) / 100, l = [...list].sort((a, b) => (a.d < b.d ? -1 : 1)), html = page('Bill Soochi', `${top(pack)}${pdfTable([5, 22, 18, 15, 11, 10, 8, 11], [['#', 'c'], ['सप्लायर'], ['GSTIN'], ['बिल नंबर, तारीख़'], ['बिना GST', 'r'], ['GST', 'r'], ['Round Off', 'r'], ['कुल', 'r']], l.map((b, i) => [i + 1, `<b>${esc(b.sup)}</b><br><span class="mut">${K[b.kind] || ''}</span>`, esc(b.gstin), `${esc(b.no || '-')}<br>${dmy(b.d)}`, n(b.t), n(b.g), n(ro(b)), n(b.v)]), ['', 'कुल', '', `${l.length} बिल`, n(sum(l, b => b.t)), n(sum(l, b => b.g)), n(sum(l, ro)), n(sum(l, b => b.v))])}`);
  const { PDFDocument } = await import('pdf-lib'), first = await htmlToPdf(html, 'Bill Soochi'), pics = l.filter(b => b.file), items = []; for (const [i, b] of pics.entries()) { onStep?.(i + 1, pics.length, `${b.sup} ${b.no}`); items.push({ t: `${b.sup} ${b.no || dmy(b.d)}`, file: await get(b.file) }); }
  if (!items.length) return file(first, `${pack.nm || 'Pakke_Bill'}_${pack.file}.pdf`); const r = await onePdf(items, { pack, ask, bare: true }), out = await PDFDocument.load(await first.arrayBuffer()), src = await PDFDocument.load(await r.file.arrayBuffer()); (await out.copyPages(src, src.getPageIndices())).forEach(p => out.addPage(p)); return file(await out.save(), `${pack.nm || 'Pakke_Bill'}_${pack.file}.pdf`);
}
const clean = s => String(s).normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._()-]/gu, ' ').replace(/\s+/g, ' ').trim();
export async function oneZip(items, pack) {
  const seen = new Map(), l = []; for (const x of items) { let nm = clean(x.file.name); const k = seen.get(nm) || 0; seen.set(nm, k + 1); if (k) nm = nm.replace(/(\.\w+)$/, `_${k + 1}$1`); l.push([`${clean(x.g || 'Kagaz')}/${nm}`, new Uint8Array(await x.file.arrayBuffer())]); } return file(await zipOf(l), `CA_${pack.file}.zip`, 'application/zip');
}
/** WhatsApp, ईमेल के साथ जाने वाला लिखा हुआ. कॉपी करके कहीं भी चिपका सकते हैं */
export function letterOf(d, titles, ca) {
  const l4 = x => (x.no ? ` ${x.no}` : x.l4 ? ` …${x.l4}` : ''), R = v => `₹${n(v)}`;
  return `नमस्ते${ca ? ` ${ca} जी` : ''},\n\nV P HONDA (PAN ${SHOP.gstin.slice(2, 12)}, GSTIN ${SHOP.gstin}) के ${fyL(d.fy)} के काग़ज़:\n\nबैंक खाते:\n${d.acs.filter(a => a.no || a.l4 || a.bal !== null).map(a => `- ${a.n}${l4(a)}${a.ifsc ? `, IFSC ${a.ifsc}` : ''}${a.bal === null ? '' : `, बाक़ी ${R(a.bal)} (${dmy(a.balAt)})`}`).join('\n')}${d.loans.length ? `\n\nलोन और OD:\n${d.loans.map(l => `- ${l.n}${l4(l)}${l.k === 'od' ? `, निकाला हुआ ${R(l.now.left)}` : `, किस्त ${R(l.emi)}, मूलधन बाक़ी ${R(l.now.left)}`}, साल का ब्याज ${R(l.y.int)}`).join('\n')}` : ''}${d.tot.pen ? `\n\nपेंशन: ${R(d.tot.pen)}` : ''}${titles.length ? `\n\nसाथ में ${titles.length} काग़ज़:\n${titles.map((t, i) => `${i + 1}. ${t}`).join('\n')}` : ''}\n\nV P HONDA, भोपाल\n${SHOP.phone}`;
}
