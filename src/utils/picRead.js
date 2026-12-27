// ════════════════════════════════════════════════════════════════════════════
// utils/picRead.js — 🖼️ फ़ोटो या screenshot किस चीज़ का है: लोन (credit report), पेंशन का SMS, ज़मीन की रजिस्ट्री, या बिल 🆕
// ════════════════════════════════════════════════════════════════════════════
//   whatIs(text)      → { as:'loan', bank, l4, amt, left, from, tot } · { as:'pens', a, day, l4 } · { as:'land', no, d, price, val, duty, fee, cash } · { as:'bill', pro } · null
//   readPic(blob)     फ़ोटो → सर्वर से लिखा हुआ → whatIs.  slim(file)  बड़ी scan वाली PDF छोटी करना
//   inbox             { file, got } बिल की फ़ोटो जो खाते वाले पेज से आई: pages/BillsPage.jsx खुलते ही उठा लेता है
// ⚠️ ₹ का निशान पढ़ने में "2", "7" या "%" बन जाता है (₹1,75,844 → 21,75,844). इसलिए रक़म को छपे हुए % से जाँचकर ही मानते हैं.
// ════════════════════════════════════════════════════════════════════════════
import { ocr } from './billRead';

export const inbox = [];
const S = v => String(v ?? '').replace(/\s+/g, ' ').trim(), MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], two = n => String(n).padStart(2, '0');
const BANK = [['Bandhan', /bandhan/i], ['SBI', /state\s*bank\s*of\s*india|\bsbi\b/i], ['Bajaj', /bajaj/i], ['Axis', /axis/i], ['HDFC', /hdfc/i], ['ICICI', /icici/i], ['Indifi', /indi\s?fi/i], ['Kotak', /kotak/i], ['PNB', /punjab\s*national/i]];
const day = t => { const m = /(\d{1,2})[-/. ]([A-Za-z]{3,9}|\d{1,2}),?[-/. ](20\d\d)/.exec(t || ''); if (!m) return ''; const k = /^\d/.test(m[2]) ? +m[2] : MON.indexOf(m[2].slice(0, 3).toLowerCase()) + 1; return k > 0 && k < 13 ? `${m[3]}-${two(k)}-${two(m[1])}` : ''; };
/** "21,75,844" → [2175844, 175844]: पहला अंक ₹ का निशान भी हो सकता है */
const maybe = s => { const t = String(s).replace(/^[^\d]+/, ''), n = x => Number(x.replace(/,/g, '')); return /^[₹]/.test(String(s).trim()) ? [n(t)] : [n(t), /^\d{1,3}(,\d{2,3})+$/.test(t.slice(1).replace(/^,/, '')) || /^\d/.test(t.slice(1)) ? n(t.slice(1).replace(/^,/, '')) : 0].filter(x => x > 0); };

export function whatIs(text) {
  const T = String(text || '').replace(/\t/g, '  '), L = T.split('\n').map(S).filter(Boolean), one = re => (re.exec(T) || [])[1] || '';
  // लोन: CIBIL, Google Pay, Paytm जैसी credit report का पन्ना
  if (/repaid|paid\s*till\s*date|loan\s*issued|payment\s*history/i.test(T) && /loan/i.test(T)) {
    const bank = BANK.find(([, re]) => re.test(L.slice(0, 12).join(' ')))?.[0] || '', l4 = one(/account\s*n\w*\D{0,14}?[*Xx•.K]*\s*(\d{4})\b/i), pct = Number(one(/(?:paid\s*till\s*date)[\s\S]{0,20}?(\d{1,3})\s*%/i) || one(/\b(\d{1,3})\s*%(?!\s*on\s*time)/i)), at = L.findIndex(l => /repaid/i.test(l)), near = (at >= 0 ? L.slice(Math.max(0, at - 4), at + 3).join(' ') : T).replace(/(^|\s)\d{1,3}\s*%(?!\s?\d)/g, ' '), N = (near.match(/[₹%]?\s?\d[\d,]{4,}/g) || []).map(maybe);
    let best = null; if (N.length >= 2) for (const a of N[0]) for (const b of N[1]) { const e = Math.abs(a / b * 100 - pct); if (a < b && (!pct || e <= 1.01) && (!best || e < best.e)) best = { a, b, e }; }
    const iss = day(one(/issued\s*on\s*:?\s*([^\n]{6,20})/i)), y = +one(/duration[^\d\n]{0,8}(\d{1,2})\s*year/i), mo = +one(/duration[^\n]{0,24}?(\d{1,2})\s*month/i), k = iss ? +iss.slice(0, 4) * 12 + +iss.slice(5, 7) : 0; if (!best && !iss) return null;
    return { as: 'loan', bank, l4, ...(best ? { amt: best.b, cr: Math.round(best.b - best.a) } : {}), ...(k ? { got: iss, from: `${Math.floor(k / 12)}-${two(k % 12 + 1)}` } : {}), ...(y || mo ? { tot: y * 12 + mo } : {}) };
  }
  // पेंशन: SPARSH / DEFPEN का SMS. कई SMS दिखें तो आख़िरी
  if (/pension/i.test(T) && /credited|sparsh/i.test(T)) { const m = [...T.replace(/\s+/g, ' ').matchAll(/(?:no\.?\s*[X*]*(\d{4}))?[^.]{0,60}amount\s*of\s*Rs\.?\s*([\d,]+)[^.]{0,30}(?:monthly\s*)?pension\.?(?:[^.]{0,50}?on\s*(\d{1,2}[-\s][A-Za-z]{3}[-\s]20\d\d))?/gi)].at(-1); if (m) { const d = day(m[3]); return { as: 'pens', a: Number(m[2].replace(/,/g, '')), l4: m[1] || one(/X{3,}(\d{4})/), ...(d ? { d, day: +d.slice(8) } : {}) }; } }
  // ज़मीन, मकान की रजिस्ट्री (म.प्र. पंजीयन विभाग का पहला पन्ना)
  if (/registration\s*(and\s*stamp|certificate)|sub[\s-]*registrar/i.test(T)) { const num = re => Number(one(re).replace(/,/g, '')) || 0, price = num(/consideration[^\n\d]{0,60}([\d,]{4,})/i), val = num(/market\s*value[^\n\d]{0,40}([\d,]{4,})/i); if (price || val) return { as: 'land', no: one(/\b(MP\d{6,}[A-Z]?\d{4,})/i), d: day(one(/registration\s*date[^\d\n]{0,8}(\d{1,2}[/-]\d{1,2}[/-]20\d\d)/i)), price, val, duty: num(/(?:total\s*)?stamp\s*duty[^\n\d]{0,20}([\d,]{3,})/i), fee: num(/registration\s*fee[^\n\d]{0,20}([\d,]{3,})/i), cash: /नगद|नक़द|\bcash\b/i.test(T) ? 1 : 0 }; }
  if (/invoice|quotation|estimate|cash\s*memo|bill\s*no|gstin/i.test(T)) return { as: 'bill', pro: /per\s?forma|pro\s?-?\s?forma/i.test(T) ? 'perf' : /quotation|estimate/i.test(T) && !/tax\s*invoice/i.test(T) ? 'quote' : '' };
  return null;
}
export async function readPic(blob) { const r = await ocr(blob), o = r ? whatIs(r.text) : null; return o && { ...o, got: r.key ? null : r }; }      // got = पढ़ा हुआ, ताकि बिल वाला पेज दोबारा न पढ़े

/** scan वाली PDF 6 MB से बड़ी हो तो हर पन्ना हल्की तस्वीर बनाकर नई PDF: 20 पन्ने ≈ 2 MB, पढ़ने में साफ़ */
export async function slim(file, { ask, onStep } = {}) {
  const { pdfPages } = await import('./pdfRead'), { PDFDocument } = await import('pdf-lib'); for (const [width, q] of [[1240, 0.6], [1000, 0.5]]) { const o = await pdfPages(file, { ask, max: 60, width, q, onStep }); if (o.total > 60) return null; const d = await PDFDocument.create(); for (const b of o.pages) { const im = await d.embedJpg(await b.arrayBuffer()), h = 595 * im.height / im.width, p = d.addPage([595, h]); p.drawImage(im, { x: 0, y: 0, width: 595, height: h }); } const f = new File([await d.save()], file.name, { type: 'application/pdf' }); if (f.size < 5.8 * 1048576) return f; } return null;
}
