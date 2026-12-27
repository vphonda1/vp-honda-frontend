// ════════════════════════════════════════════════════════════════════════════
// utils/billRead.js — 📸 पक्का बिल पढ़ना: फ़ोटो या PDF से सप्लायर, नंबर, तारीख़, GST, कुल रक़म, और एक-एक सामान 🆕
// ════════════════════════════════════════════════════════════════════════════
//   readBill(file, { book, onStep })  → { f: { sup, gstin, no, d, t, g, v, kind, own, lines, how, irn }, seen: [पक्के पढ़े खाने], say }
// क्रम: 1 बिल पर छपा GST का QR (e-invoice): बिल्कुल सही  →  2 PDF का लिखा हुआ  →  3 फ़ोटो सर्वर से पढ़वाना (backend utils/purchaseBills.js read)  →  4 हाथ से
// फ़ोटो पढ़ने में ग़लती हो सकती है, इसलिए रक़म का जोड़ (बिना GST + GST = कुल) यहीं जाँचा जाता है और पन्ना सेव से पहले दिखाता है.
// ════════════════════════════════════════════════════════════════════════════
import { apiPost } from './apiConfig';
import { SHOP, gstinOk, todayIst } from './gstBase';
import { b64 } from './fileSend';

const n0 = v => Number(v) || 0, r2 = v => Math.round(n0(v) * 100) / 100, S = v => String(v ?? '').replace(/\s+/g, ' ').trim(), num = s => Number(String(s).replace(/[,\s₹]/g, '')), MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// ── 1. QR ──
/** e-invoice का QR: बीच वाला हिस्सा JSON है { SellerGstin, BuyerGstin, DocNo, DocDt, TotInvVal, ItemCnt, Irn } */
export function qrBill(raw) {
  const dec = s => { const a = atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')); return new TextDecoder().decode(Uint8Array.from(a, c => c.charCodeAt(0))); }; let o = null;
  try { const p = String(raw).trim().split('.'); o = JSON.parse(p.length === 3 ? dec(p[1]) : raw); if (typeof o.data === 'string') o = JSON.parse(o.data); else if (o.data) o = o.data; } catch { return null; }
  const g = String(o?.SellerGstin || '').toUpperCase(), d = /^(\d{1,2})[/-](\d{1,2})[/-](20\d\d)/.exec(o?.DocDt || ''); if (!g || !o.DocNo || !(n0(o.TotInvVal) > 0)) return null;
  return { gstin: g, no: S(o.DocNo), d: d ? `${d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}` : '', v: r2(o.TotInvVal), own: String(o.BuyerGstin || '').toUpperCase() === SHOP.gstin ? 1 : 0, irn: S(o.Irn), items: n0(o.ItemCnt), typ: o.DocTyp || 'INV' };
}
/** पूरी फ़ोटो में, फिर टुकड़ों में ढूँढो: घना QR छोटा हो तो पूरे पन्ने से नहीं पढ़ा जाता */
async function scanQr(blob) {
  if (typeof BarcodeDetector === 'undefined') return null; let bm; try { const D = new window.BarcodeDetector({ formats: ['qr_code'] }); bm = await createImageBitmap(blob); const W = bm.width, H = bm.height, hit = async src => { for (const q of await D.detect(src)) { const o = qrBill(q.rawValue); if (o) return o; } return null; }; const o = await hit(bm); if (o) return o;
    const w = Math.round(W / 2), h = Math.round(H / 3), k = Math.min(3, 1600 / w); for (const [x, y] of [[W - w, 0], [0, 0], [W - w, H - h], [0, H - h], [W - w, h], [0, h], [Math.round(w / 2), 0], [Math.round(w / 2), H - h]]) { const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(bm, x, y, w, h, 0, 0, c.width, c.height); const z = await hit(c); c.width = 0; if (z) return z; } return null; } catch { return null; } finally { bm?.close?.(); }
}

// ── 2. लिखे हुए से ──
const TO_D = { O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', S: '5', B: '8', G: '6', T: '7' }, TO_A = { 0: 'O', 1: 'I', 5: 'S', 8: 'B', 2: 'Z', 6: 'G' }, SHAPE = 'DDAAAAADDDDA*Z*';
/** 23BCYPD9538B1ZG जैसा, O और 0 की गड़बड़ सुधारकर; आख़िरी अक्षर से जाँचा हुआ */
export function gstins(text) {
  const out = []; for (const m of String(text).toUpperCase().replace(/[^A-Z0-9\n ]/g, ' ').matchAll(/(?=\b([A-Z0-9]{15})\b)/g)) { const s = [...m[1]].map((c, i) => (SHAPE[i] === 'D' ? TO_D[c] || c : SHAPE[i] === 'A' ? TO_A[c] || c : SHAPE[i] === 'Z' && c === '2' ? 'Z' : c)).join(''); if (gstinOk(s) && !out.includes(s)) out.push(s); } return out;
}
const day = (a, b, y) => { const Y = y.length === 2 ? `20${y}` : y, M = /^\d+$/.test(b) ? +b : MON.indexOf(b.slice(0, 3).toLowerCase()) + 1, s = `${Y}-${String(M).padStart(2, '0')}-${a.padStart(2, '0')}`; return M >= 1 && M <= 12 && +a <= 31 && +a >= 1 && s >= '2024-04-01' && s <= todayIst() ? s : ''; };
const dates = t => [...String(t).matchAll(/\b(\d{1,2})\s?[-/. ]\s?(\d{1,2}|[A-Za-z]{3,9})\s?[-/., ]\s?(20\d\d|\d\d)\b/g)].map(m => day(m[1], m[2], m[3])).filter(Boolean);
/** एक पंक्ति की रक़में. part नंबर, GSTIN, तारीख़ इसमें नहीं आते */
const amts = t => String(t).split(/[\s|₹()]+/).map(x => x.replace(/^(rs\.?|inr)/i, '').replace(/[%/=-]+$/, '')).filter(x => /^(\d{1,3}(,\d{2,3})+|\d+)(\.\d{1,2})?$/.test(x)).map(num).filter(x => x > 0 && x < 1e7);
const LV = /grand\s*total|invoice\s*(total|value|amt|amount)|bill\s*(amount|value|total)|net\s*(amount|payable|total|amt)|amount\s*(payable|chargeable)|total\s*(amount|payable|after\s*tax|invoice|value)|^\W*total\b/i, LT = /\b(CGST|SGST|IGST|UTGST|UTST)\b|total\s*(gst|tax)/i, SKIP = /tax\s*invoice|original|duplicate|triplicate|recipient|gstin|gst\s*(no|in)|phone|mobile|\bmob\b|\bph\b|e-?\s?way|\birn\b|\back\b|bill\s*to|ship\s*to|buyer|consignee|page|cash\s*memo|credit\s*memo|\bdate\b|invoice\s*no|email|www\.|state\s*code|place\s*of/i, US = /v\s*\.?\s*p\s*\.?\s*honda|vishnu/i;
const ACC = /helmet|helmat|seat\s*cover|guard|floor\s*mat|\bmat\b|accessor|mirror\s*cover|foot\s*rest|body\s*cover|pipe\s*type/i, PART = /\b(8714|2710|3403|8511|8539|4016|8483|8512|6813|8421)\d{0,4}\b|chain\s*sprocket|brake|clutch|gasket|engine\s*oil|spark\s*plug|bearing|\d{5}-[A-Z0-9]{3}-[A-Z0-9]{3}/i, COST = /printing|paint|hardware|electrical|computer|stationery|plywood|cement|sanitary|furniture|flex|tent|catering|courier|transport/i;

/** एक सामान की पंक्ति: मात्रा × दाम − छूट = बिना GST, और उस पर GST = कुल. जोड़ बैठे तभी मानते हैं */
function itemOf(line) {
  const c = /\b(\d{5}-?[A-Z0-9]{2,3}-?[A-Z0-9]{3,6}|[A-Z0-9]{5}-[A-Z0-9]{3}-[A-Z0-9]{3,6})\b/i.exec(line)?.[1] || '', rest = c ? line.replace(c, ' ') : line, h = /\b\d{8}\b/.exec(rest)?.[0] || /\b(8714|2710|3403|4016|8511|8483)\b/.exec(rest)?.[0] || '', body = (h ? rest.replace(h, ' ') : rest).replace(/^\s*\d{1,3}[.)]?\s+(?=[A-Za-z])/, ' '), n = amts(body); if (n.length < 3 || !/[A-Za-z]{3}/.test(body)) return null; let best = null;
  for (const [qi, q] of n.entries()) if (Number.isInteger(q) && q < 1000) for (const [ui, u] of n.entries()) if (ui !== qi) for (const d of [0, ...n.filter((x, i) => i !== qi && i !== ui && x < 100)]) { const w = u * q * (1 - d / 100); if (w < 1) continue; const t = n.find((x, i) => i !== qi && i !== ui && Math.abs(x - w) <= Math.max(0.6, w * 0.002)); if (t === undefined) continue; for (const r of [18, 28, 12, 5, 0]) { const z = n.find(x => Math.abs(x - t * (1 + r / 100)) <= Math.max(0.6, t * 0.002)); if (z === undefined || (!r && best)) continue; const p = r * 1e6 + t; if (!best || p > best.p) best = { p, q, t, v: z, m: Math.max(...n.filter(x => x >= u && x <= u * 1.6)) }; break; } }
  if (!best) return null; const name = S(body.split(/[\s|]+/).filter(x => /[A-Za-z]{2}/.test(x) && !/^(nos|pcs|pc|each|unt)\.?,?$/i.test(x)).join(' ')).replace(/^[^A-Za-z]+/, ''); return { c: c.toUpperCase(), n: name.toUpperCase().slice(0, 90), h, m: r2(best.m), q: best.q, t: r2(best.t), g: r2(best.v - best.t), v: r2(best.v) };
}
/** लिखा हुआ → खाने. sure = PDF (फ़ोटो नहीं): तब "GSTIN नहीं छपा" भी पक्का माना जाता है */
export function parseText(text, { book = [], sure = false } = {}) {
  const T = String(text || '').replace(/\t/g, ' | ').replace(/(\d)\s+\.\s?(\d\d)\b/g, '$1.$2').replace(/(\d)\.(\d{3})\.(\d\d)\b/g, '$1,$2.$3'), L = T.split('\n').map(S).filter(Boolean), G = gstins(T), gstin = G.find(g => g !== SHOP.gstin) || '', known = book.find(b => b.gstin === gstin), f = { gstin, own: G.includes(SHOP.gstin) || /BCYPD\s?9538/i.test(T.replace(/O/gi, '0').replace(/\s/g, '')) ? 1 : sure && gstin ? 0 : -1, sup: '', no: '', d: '', t: 0, g: 0, v: 0, lines: [] };
  // नंबर, तारीख़
  const isNo = x => /\d/.test(x) && !dates(x).length && !gstins(x).length && x.length < 26 && !/^\d+\.\d\d$/.test(x); for (const [i, l] of L.entries()) { if (f.no || /way\s*bill|\back\b|\birn\b|order\s*no|\bp\.?o\.?\s*no/i.test(l)) continue; const m = /(?:invoice|\binv|bill|voucher|memo)\.?\s*(?:serial\s*)?(?:no|num|number|#)\b[\s.:#|-]*([A-Z0-9][A-Z0-9/_.-]{0,24})?/i.exec(l); if (!m) continue; f.no = m[1] && isNo(m[1]) ? m[1] : String(L[i + 1] || '').split(/[\s|]+/).find(isNo) || ''; f.no = f.no.replace(/[.\-_/]+$/, ''); }
  const at = L.findIndex(l => /(invoice|bill|inv)\.?\s*(date|dt)|\bdated?\b/i.test(l) && !/due|ack|way/i.test(l)); f.d = (at >= 0 && (dates(L[at])[0] || dates(L[at + 1] || '')[0])) || dates(T)[0] || '';
  // रक़म: बिना GST + GST = कुल, यही जोड़ ढूँढो. सबसे बड़ा जोड़ बिल का होता है
  const N = [...new Set(L.flatMap(amts))].filter(x => x >= 5).sort((a, b) => b - a).slice(0, 160), lab = L.flatMap((l, i) => (LV.test(l) && !/taxable|before\s*tax/i.test(l) ? [amts(l).at(-1) ?? amts(L[i + 1] || '').at(-1)] : [])).filter(Boolean), tax = new Map(); for (const l of L) { const k = LT.exec(l)?.[1]?.toUpperCase(), a = amts(l).filter(x => x !== 9 && x !== 18 && x !== 14 && x !== 28 && x !== 5 && x !== 2.5 && x !== 6 && x !== 12); if (k && a.length && !tax.has(k)) tax.set(k, a.at(-1)); } const gst = r2([...tax.values()].reduce((s, x) => s + x, 0)), max = Math.max(0, ...lab);
  const fit = v => { for (const t of N) if (t < v) for (const p of [18, 28, 12, 5, 40, 3]) if (Math.abs(t * (1 + p / 100) - v) <= 1.6 && t > 20) return { v, t, g: r2(v - t), p }; const t = gst && N.find(x => Math.abs(x + gst - v) <= 1.6); return t ? { v, t, g: gst, p: 0 } : null; }; let hit = null; for (const v of lab.sort((a, b) => b - a)) { hit = fit(v); if (hit) break; } for (const v of N) { if (hit && v <= hit.v * 1.02) break; const x = fit(v); if (x) { hit = x; break; } }      // "Grand Total" लिखा हुआ पहले: सामान की पंक्ति का जोड़ उससे कुछ पैसे ऊपर हो सकता है
  if (hit && hit.v >= max * 0.98) { f.v = hit.v; f.t = hit.t; f.g = gst && Math.abs(gst - hit.g) <= 1.6 ? gst : hit.g; } else if (max) { f.v = max; f.g = gst && gst < max * 0.3 ? gst : 0; f.t = r2(max - f.g); }
  // सामान
  for (const l of L) { const x = itemOf(l); if (x && x.v <= (f.v || 1e9) * 1.01) f.lines.push(x); }
  f.sup = known?.sup || (L.slice(0, 14).find(l => /[A-Za-z]{4}/.test(l) && !SKIP.test(l) && !US.test(l) && !amts(l).some(x => x > 999999)) || '').replace(/\|/g, ' ').replace(/^[^A-Za-z]+|[^A-Za-z.)]+$/g, '').replace(/^m\/?s\.?\s+/i, '').slice(0, 60).toUpperCase(); f.sup = S(f.sup);
  f.kind = known?.kind || (ACC.test(T) && !/\d{5}-[A-Z0-9]{3}-[A-Z0-9]{3}/.test(T) ? 'acc' : PART.test(T) ? 'parts' : COST.test(T) ? 'cost' : ''); return f;
}
/** फ़ोटो में O और 0, I और 1 बदल जाते हैं: part नंबर ऐसे मिलाओ कि यह फ़र्क़ न पड़े */
export const codeKey = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/[OQD]/g, '0').replace(/[IL]/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2').replace(/G/g, '6');
/** सामान का जोड़ बिल के कुल से मिले, तभी stock में चढ़ाने लायक */
export const linesOk = f => f.lines?.length > 0 && f.v > 0 && Math.abs(f.lines.reduce((s, x) => s + n0(x.v), 0) - f.v) <= Math.max(2, f.v * 0.003);
const fromAi = (a, book) => { const g = gstins(`${a.gstin || ''}`)[0] || '', known = book.find(b => b.gstin === g), d = /^20\d\d-\d\d-\d\d$/.test(a.date || '') && a.date <= todayIst() ? a.date : ''; return { gstin: g, own: gstins(`${a.buyer_gstin || ''}`)[0] === SHOP.gstin ? 1 : -1, sup: known?.sup || S(a.supplier).toUpperCase().slice(0, 60), no: S(a.no).slice(0, 30), d, t: r2(a.taxable), g: r2(a.gst), v: r2(a.total), kind: known?.kind || (ACC.test(JSON.stringify(a.lines || '')) ? 'acc' : (a.lines || []).some(x => PART.test(`${x.hsn} ${x.code} ${x.name}`)) ? 'parts' : ''), lines: (Array.isArray(a.lines) ? a.lines : []).slice(0, 120).map(x => ({ c: S(x.code).toUpperCase(), n: S(x.name).toUpperCase(), h: S(x.hsn), m: r2(x.mrp), q: n0(x.qty), t: r2(x.taxable), g: r2(x.gst), v: r2(x.total) || r2(n0(x.taxable) + n0(x.gst)) })).filter(x => (x.c || x.n) && x.q > 0) }; };

async function small(file) { const { compressImageRobust } = await import('./docFiles'); for (const [w, q] of [[1900, 0.8], [1700, 0.7], [1500, 0.6]]) { const r = await compressImageRobust(file, w, q); if (r?.blob && !r.failed && r.blob.size < 990000) return r.blob; } return null; }
export async function readBill(file, { book = [], onStep = () => {} } = {}) {
  const pdf = /pdf/.test(file.type) || /\.pdf$/i.test(file.name); let f = null, how = 'hand', pic = pdf ? null : file, qr = null;
  if (pdf) { onStep('PDF पढ़ी जा रही है…'); const R = await import('./pdfRead'), p = await R.readPdf(file).catch(e => { if (/password/.test(e.message)) throw e; return null; }); if (p) { const { linesOf } = await import('./gstFiled'); f = parseText(linesOf(p).join('\n'), { book, sure: true }); if (f.v) how = 'pdf'; } if (!f?.v || !f.no || !f.d) { const o = await R.pdfPages(file, { max: 1, width: 1800 }).catch(() => null); pic = o?.pages[0] || null; } }
  if (pic) { onStep('बिल का QR ढूँढ रहे हैं…'); qr = await scanQr(pic); }
  if (pic && how !== 'pdf') { onStep('लिखा हुआ पढ़ रहे हैं, 10 से 20 सेकंड…'); try { const b = await small(pic); if (b) { const r = await apiPost('/api/my-book/bill/read', { b64: await b64(b), type: 'image/jpeg' }); if (r.ai) { f = fromAi(r.ai, book); how = f.v ? 'ai' : 'hand'; } else if (r.text) { f = parseText(r.text, { book }); how = f.v || f.no ? 'ocr' : 'hand'; } } } catch (e) { console.warn('[bill]', e.message); } }
  f ||= { gstin: '', own: -1, sup: '', no: '', d: '', t: 0, g: 0, v: 0, kind: '', lines: [] };
  if (qr) { const ok = f.v && Math.abs(f.v - qr.v) <= 2, k = book.find(b => b.gstin === qr.gstin); f = { ...f, gstin: qr.gstin, no: qr.no, d: qr.d || f.d, v: qr.v, own: qr.own, irn: qr.irn, sup: k?.sup || f.sup, kind: k?.kind || f.kind, ...(ok ? {} : { t: r2(qr.v / 1.18), g: r2(qr.v - qr.v / 1.18), guess: 1 }) }; how = 'qr'; }
  const seen = qr ? ['gstin', 'no', 'd', 'v'] : how === 'pdf' ? ['gstin', 'no', 'd', 'v', 't', 'g'].filter(k => f[k]) : [], say = how === 'qr' ? `✅ बिल पर छपा GST का QR पढ़ा गया। नंबर, तारीख़ और कुल रक़म पक्की है।${f.guess ? ' GST 18% मानकर निकाला है, बिल से मिला लें।' : ''}` : how === 'pdf' ? '✅ PDF से पढ़ा गया। एक बार बिल से मिला लें।' : how === 'ai' || how === 'ocr' ? '📷 फ़ोटो से पढ़ा गया। इसमें ग़लती हो सकती है, हर खाना बिल से मिलाकर ही सेव करें।' : '✍️ यह अपने-आप नहीं पढ़ा गया। नीचे बिल देखकर भर दें।';
  return { f: { ...f, how }, seen, say };
}
