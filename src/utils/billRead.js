// ════════════════════════════════════════════════════════════════════════════
// utils/billRead.js — 📸 पक्का बिल पढ़ना: फ़ोटो या PDF से सप्लायर, नंबर, तारीख़, GST, कुल रक़म, और एक-एक सामान 🆕
// ════════════════════════════════════════════════════════════════════════════
//   readBill(file, { book, onStep })  → { f: { sup, gstin, no, d, t, g, v, ro, kind, own, lines, how, irn, pro, more }, seen: [पक्के पढ़े खाने], say }
//        pro = 'perf' Performa / Proforma · 'quote' Quotation, Estimate: ये पक्के बिल नहीं, CA को नहीं जाते      more = कुल रक़म अगले पन्ने पर है 🆕
//   ocr(blob)   फ़ोटो में लिखा हुआ (लोन, पेंशन के screenshot और रजिस्ट्री भी इसी से: utils/picRead.js) 🆕
// क्रम: 1 बिल पर छपा GST का QR (e-invoice): बिल्कुल सही  →  2 PDF का लिखा हुआ  →  3 फ़ोटो सर्वर से (backend utils/purchaseBills.js read)  →  4 सर्वर न पढ़ पाए तो फ़ोन ख़ुद (utils/phoneOcr.js) 🆕  →  5 हाथ से
// 💰 v = बिल पर छपी आख़िरी रक़म (9243.00), t + g = पैसों वाला जोड़ (9242.78), ro = Round Off (0.22). तीनों हमेशा साथ. 🆕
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
const ACC = /helmet|helmat|seat\s*cover|guard|floor\s*mat|\bmat\b|accessor|mirror\s*cover|foot\s*rest|body\s*cover|pipe\s*type/i, PART = /\b(8714|2710|3403|8511|8539|4016|8483|8512|6813|8421)\d{0,4}\b|chain\s*sprocket|brake|clutch|gasket|engine\s*oil|spark\s*plug|bearing|\d{5}-[A-Z0-9]{3}-[A-Z0-9]{3}/i, COST = /printing|electrical|stationery|flex|tent|catering|courier|transport|\bpaints?\b|hardware/i;
const ASSET = /hydraulic|\bramp\b|wrench|compressor|trolley|multimeter|gauge|tool\s*kit|display\s*board|sign\s*board|glow\s*sign|acp\b|\btiles?\b|kajaria|somany|granite|marble|\bcement\b|plywood|sanitary|furniture|sofa|chair|almirah|rack\b|computer|laptop|printer|cctv|camera|inverter|battery\s*back|air\s*condition|\bac\b(?!\s*(no|num|name|[:/.-]))/i;
/** मकान, दुकान की इमारत में लगने वाला सामान: इस पर GST की छूट आम तौर पर नहीं मिलती */
export const BUILD = /\btiles?\b|kajaria|somany|granite|marble|\bcement\b|sanitary|\bbricks?\b|\bsand\b|steel\s*bar|\btmt\b|plumb/i;
/** 08L71-KZL-800 जैसा = Honda की accessory; 06455-KVB-930 = part. बिल में दोनों हों तो जिसकी रक़म ज़्यादा */
export const kindOf = l => { let p = 0, a = 0, o = 0; for (const x of l || []) { const v = n0(x.t) || n0(x.v), acc = /^08[A-Z]\d\d/.test(x.c) || (ACC.test(x.n) && !/^\d{5}-/.test(x.c)); if (acc) a += v; else if (/^\d{5}-/.test(x.c) || PART.test(`${x.h} ${x.n}`)) p += v; else if (ASSET.test(x.n)) o += v; } return Math.max(p, a) <= o || (!p && !a) ? '' : a > p ? 'acc' : 'parts'; };
const PRO = t => (/per\s?forma|pro\s?-?\s?forma|proforma/i.test(t) ? 'perf' : /quotation|\bestimate\b|\bquote\b/i.test(t) && !/tax\s*invoice/i.test(t) ? 'quote' : ''), FIRM = /\b(pvt|private|limited|ltd|llp|traders?|trading|syndicate|company|enterprises?|motors?|agency|agencies|industries|stores?|engineering|distributors?|sales|corporation|brothers|electricals?|tiles|automobiles?|auto\s*parts|associates|house|mart|centre|center|udyog|sons)\b/i;

const RATE = [18, 28, 12, 5, 40, 3, 0], isInt = x => Number.isInteger(x), close = (a, b, e) => Math.abs(a - b) <= e;
/** एक खाने में "2908 49" या "2,908 .49": बीच का बिंदु धुंधला रह गया */
const dots = l => l.replace(/(\d[\d,]*)\s+\.?\s?(\d\d)(?=\s*(?:\||$))/g, (m, x, y) => (x.replace(/,/g, '').length > 1 ? `${x}.${y}` : m));
/** पंक्ति के अंक, और हर एक के दूसरे रूप: ₹ "2" पढ़ा गया (₹597.86 → 2597.86), बिंदु छूट गया (88165 → 881.65) */
const forms = l => { const out = []; for (const x of amts(dots(l))) { const t = String(x); out.push([x, 0]); if (/^2\d{3,}(\.\d+)?$/.test(t)) out.push([Number(t.slice(1)), 1]); if (isInt(x) && t.length >= 4) { out.push([x / 100, 1]); if (t[0] === '2' && t.length > 4) out.push([Number(t.slice(1)) / 100, 2]); } } return out; };
/** एक सामान की पंक्ति: मात्रा × दाम − छूट = बिना GST, और उस पर GST = कुल. जितने अंक आपस में मिलें उतना पक्का; जोड़ न बैठे तो नहीं मानते */
function itemOf(line) {
  const c = /\b(\d{5}-?[A-Z0-9]{2,3}-?[A-Z0-9]{3,6}|\d{2}[A-Z]\d{2}-[A-Z0-9]{3}-[A-Z0-9]{3,6}|[A-Z0-9]{5}-[A-Z0-9]{3}-[A-Z0-9]{3,6})\b/i.exec(line)?.[1] || '', rest = c ? line.replace(c, ' ') : line, h = /\b\d{8}\b/.exec(rest)?.[0] || /\b(8714|2710|3403|4016|8511|8483)\b/.exec(rest)?.[0] || '', body = (h ? rest.replace(h, ' ') : rest).replace(/^\s*\d{1,3}[.)]?\s+(?=[A-Za-z])/, ' ').replace(/^\s*\d{1,3}\s*\|/, ' '), n = amts(dots(body)); if (n.length < 2 || !/[A-Za-z]{3}/.test(body)) return null;
  const raw = dots(body).match(/\d[\d,]*\.\d\d\b/g) || [], paise = new Set(raw.map(num)), V = forms(body), cash = raw.length > 1 ? new Set(V.filter(x => paise.has(x[0]) || !isInt(x[0]) || x[1]).map(x => x[0])) : null, has = (x, e) => { let b = -1; for (const [y, pen] of V) if (close(x, y, e)) b = Math.max(b, 1 - pen * 0.45); return b; }, D = [0, ...new Set(V.flatMap(x => [x[0], ...(isInt(x[0]) && x[0] >= 100 && x[0] < 400 ? [x[0] / 10] : [])]).filter(x => x > 0 && x < 60))], U = [...(cash || new Set(V.map(x => x[0])))].filter(x => x >= 1); let best = null;
  const Q = new Set(V.map(x => x[0]).filter(x => isInt(x) && x > 0 && x < 1000)); for (const g of U) for (const u of U) { const z = g / u; if (z >= 1.98 && z < 400 && close(z, Math.round(z), 0.004 * z)) Q.add(Math.round(z)); } Q.add(1);
  for (const u of U) { const su = has(u, 0.005); for (const q of Q) { const G = u * q; if (G < 1 || G > 1e7) continue; const e = Math.max(0.03, q * 0.006), sq = has(q, 0.001), sg = has(G, e); for (const d of D) { const t = G * (1 - d / 100), tol = Math.max(0.06, q * 0.006 + 0.01), sd = d ? has(G - t, G - t < 3 ? 0.004 : tol) : 0, st = d ? has(t, tol) : sg; if (st < 0 && !(d && sg > 0 && sd > 0)) continue; if (d && sg < 0 && sd < 0 && !(st > 0 && sq > 0 && su > 0)) continue; if (cash && !d && q === 1 && !cash.has(u)) continue; let r = 0, sr = 0; for (const k of RATE) if (k) { const z = t * (1 + k / 100), y = d && close(z, G, tol + 0.05) ? -1 : has(z, tol + 0.02); if (y > sr) { sr = y; r = k; } } const one = q === 1 && sq < 0 && V.filter(x => close(x[0], u, 0.005)).length < 2, s = su + (sq < 0 && q > 1 ? -0.7 : Math.max(0, sq)) + Math.max(0, sg) * (q > 1 || d ? 1.2 : 0.4) + st + Math.max(0, sd) * 1.2 + (d && st > 0 ? 0.9 : 0) + sr * 1.3 - (one ? 1.5 : 0) + (q === 1 && !d && !sr ? -0.4 : 0); if (!best || s > best.s + 1e-9 || (close(s, best.s, 1e-9) && t > best.t)) { const T = V.map(x => x[0]).filter(x => close(x, t, tol)).sort((x, y) => Math.abs(x - t) - Math.abs(y - t))[0] ?? r2(t), Z = r ? V.map(x => x[0]).filter(x => close(x, t * (1 + r / 100), tol + 0.02)).sort((x, y) => Math.abs(x - t * (1 + r / 100)) - Math.abs(y - t * (1 + r / 100)))[0] : T; best = { s, q, u, d, t: T, v: Z, r, m: Math.max(0, ...n.filter(x => x >= u && x <= u * 1.6)) }; } } } }
  if (!best || best.s < 2.1 || best.t < 3) return null; const cells = body.split('|').map(x => S(x.split(/\s+/).filter(y => /[A-Za-z]/.test(y) && !/^(nos|pcs|pc|each|unt|sqft|sft|box|kg|mtr|set)\.?,?$/i.test(y)).join(' '))).filter(x => /[A-Za-z]{2}/.test(x)), name = S(cells.join(' ')).replace(/^[^A-Za-z]+/, ''); return { c: c.toUpperCase(), n: name.toUpperCase().slice(0, 90), h, m: r2(best.m), q: best.q, t: r2(best.t), g: r2(best.v - best.t), v: r2(best.v) };
}
/** बिल के सारे सामान. दो पंक्तियों में टूटा नाम ("LEVER, R STRG / HANDLE") अपनी पंक्ति से जोड़कर */
function itemsOf(L, F) {
  const end = L.findIndex(l => /tax\s*(summ|susam)|^\W*total\b/i.test(l) && amts(l).length < 3 && L.slice(0, L.indexOf(l)).some(x => itemOf(x))), A = end > 0 ? L.slice(0, end) : L, out = [], used = new Set(), bad = /invoice|total|gstin|phone|mobile|contact|address|pin\s*code|order\s*no|e-?mail|a\/?c\s*no|ifsc|\b[cisu][gco]s[tl1]\b|round\s*off/i;
  const it = A.map(l => (bad.test(l) ? null : itemOf(l))); for (const [i, l] of A.entries()) { let x = it[i]; const code = /\b(\d{5}|\d{2}[A-Z]\d{2})-[A-Z0-9]{3}-[A-Z0-9]{3}/i.test(l) || /\b\d{8}\b/.test(l), up = i && !it[i - 1] && !used.has(i - 1) && !bad.test(A[i - 1]) ? A[i - 1] : '', dn = A[i + 1] && !it[i + 1] && !bad.test(A[i + 1]) ? A[i + 1] : ''; if (!x && code) for (const [y, k] of [[up && `${up} | ${l}`, i - 1], [dn && `${l} | ${dn}`, i + 1]]) if (y && !x) { x = itemOf(y); if (x) used.add(k); }
    if (x && /[A-Z]/.test(`${x.c}${x.n}`) && !(F.v > 0 && x.t > F.v * 1.01)) { const extra = [up, dn].filter(z => z && !amts(z).length && /^[A-Za-z][A-Za-z0-9 ,./()-]{2,40}$/.test(z) && !/part\s*no|descri|hsn|^\(?rs|amount|unit|sr\b|^no\b/i.test(z)); if (code && !/[A-Z]{3}/.test(x.n) && extra.length) x.n = S(`${extra.includes(up) ? `${up} ` : ''}${x.n}${extra.includes(dn) ? ` ${dn}` : ''}`).toUpperCase().slice(0, 90); out.push(x); } } return out;
}
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** "Nine Thousand Two Hundred Forty Three Only" → 9243. कुल रक़म का सबसे पक्का सबूत: शब्दों में एक अंक नहीं बदलता */
export function inWords(text) {
  let best = 0; for (const l of String(text).split('\n')) { if (!/\b(hundred|thousand|lakh|lac|crore)/i.test(l)) continue; let tot = 0, cur = 0, ok = 0; for (const w of l.toLowerCase().replace(/paise.*|\bp[ao]ise\b.*/, '').replace(/[^a-z]+/g, ' ').split(' ')) { const a = ONES.indexOf(w), b = TENS.indexOf(w === 'fourty' ? 'forty' : w); if (a >= 0) { cur += a; ok++; } else if (b > 1) { cur += b * 10; ok++; } else if (w === 'hundred') cur = (cur || 1) * 100; else if (w === 'thousand') { tot += (cur || 1) * 1000; cur = 0; } else if (/^la(kh|c)s?$/.test(w)) { tot += (cur || 1) * 1e5; cur = 0; } else if (/^crores?$/.test(w)) { tot += (cur || 1) * 1e7; cur = 0; } } if (ok) best = Math.max(best, tot + cur); } return best;
}
/**
 * बिल का जोड़: बिना GST (t) + GST (g) = पैसों वाला जोड़ (s), और छपी हुई कुल रक़म (v). दुकान वाले पैसे पूरे कर देते हैं: 9242.78 → 9243.00.
 * दोनों छपे होते हैं, इसलिए कभी एक पढ़ा जाता था कभी दूसरा. अब v हमेशा "Grand Total" वाली, और फ़र्क़ ro (Round Off) में.
 */
export function sumsOf(L, words = 0, more = []) {
  const all = L.flatMap(l => forms(l).map(([x, p]) => ({ x, p, l }))).filter(o => o.x >= 5 && o.x < 1e7), N = new Map(); for (const o of all) { const a = N.get(o.x); if (a === undefined || o.p < a) N.set(o.x, o.p); } for (const x of more) if (x > 5 && !N.has(x)) N.set(x, 0.5);      // more = सामान की पंक्तियों का अपना जोड़
  const nums = [...N], hit = (x, e) => { let b = null; for (const [y, p] of nums) if (close(x, y, e) && (!b || p < b[1] || (p === b[1] && Math.abs(x - y) < Math.abs(x - b[0])))) b = [y, p]; return b; }, lab = re => { const o = new Map(); for (const [i, l] of L.entries()) if (re.test(l)) for (const [x, p] of [...forms(l).slice(-6), ...(amts(l).length ? [] : forms(L[i + 1] || ''))]) if (!o.has(x) || p < o.get(x)) o.set(x, p); return o; };
  const big = lab(LV), tax = lab(LT), sub = lab(/taxable|before\s*tax|sub\s*-?\s*total|^\W*total\b/i), top = Math.max(0, ...[...big].filter(x => !x[1]).map(x => x[0])); let best = null;
  const put = (t, pt, g, sg, p) => { const s = t + g, S1 = hit(s, 0.06), W = words && close(words, s, 1.01) ? words : 0; let V = null; for (const [y, q] of nums) if (isInt(y) && close(y, s, 1.005) && (big.has(y) || y === W || !S1)) if (!V || (big.has(y) && !big.has(V[0])) || Math.abs(y - s) < Math.abs(V[0] - s)) V = [y, q]; if (!V && W) V = [W, 0]; if (V && close(V[0], s, 0.005)) V = null; const v = V ? V[0] : S1 ? r2(S1[0]) : 0; if (!v || (top && v < top * 0.98 && !big.has(v) && !(S1 && big.has(S1[0])))) return; const m = (1 - pt * 0.4) + sg + (S1 ? 1 - S1[1] * 0.4 : 0) + (V ? 0.7 : 0) + (big.has(v) || (S1 && big.has(S1[0])) ? 1.6 : 0) + (W ? 2 : 0) + (sub.has(t) ? 0.7 : 0) + Math.log10(v) * 1.1; if (!best || m > best.m) best = { m, t: r2(t), g: r2(g), v: r2(v), p, sure: (S1 || W || (V && big.has(V[0]))) && sg >= 0.6 ? 1 : 0 }; };
  // "बिना GST" धुंधला हो तो: कुल − GST, और दर पूरी बैठे
  for (const [s, ps] of nums) if (s >= 20 && (big.has(s) || (words && close(words, s, 1.01)))) for (const [g, pg] of nums) if (g < s * 0.3 && g > s * 0.02) { const t = r2(s - g); if (!N.has(t)) for (const p of RATE) if (p && close(t * p / 100, g, Math.max(0.03, t * 0.00003))) N.set(t, 0.8 + (ps + pg) / 4); }
  nums.length = 0; nums.push(...N); const T = nums.filter(([x]) => x >= 20).sort((a, b) => b[0] - a[0]).slice(0, 140);
  for (const [t, pt] of T) { for (const p of RATE) if (p) { const g = t * p / 100, e = Math.max(0.12, Math.min(0.6, t * 0.00004 + 0.1)), G = hit(g, e), H = hit(g / 2, e / 2 + 0.01), S1 = [...nums].filter(([y]) => close(y, t + g, e)).sort((a, b) => a[1] - b[1] || Math.abs(a[0] - t - g) - Math.abs(b[0] - t - g))[0]; if (G) put(t, pt, G[0], 1 - G[1] * 0.4, p); else if (H) put(t, pt, H[0] * 2, 0.8, p); else if (S1 && !isInt(S1[0])) put(t, pt, S1[0] - t, 0.5, p); else put(t, pt, r2(g), 0.2, p); } for (const [g, pg] of tax) if (g < t * 0.45 && g > t * 0.02) put(t, pt, g, 0.9 - pg * 0.4, 0); }
  // अलग-अलग दर वाला बिल: CGST + SGST लिखे हुए
  const two = [...tax.keys()].filter(x => ![9, 18, 14, 28, 5, 2.5, 6, 12, 40].includes(x)); for (const c of two) for (const [t, pt] of T) if (c * 2 < t * 0.45 && c > t * 0.01) put(t, pt, c * 2, 0.7, 0);
  // GST है ही नहीं: 124678.13 + Round Off 0.87 = 124679
  const V = words || top, S0 = V && !tax.size && nums.filter(([y, p]) => !p && !isInt(y) && close(y, V, 1.005))[0]; if (!best && S0) best = { t: S0[0], g: 0, v: V, p: 0, sure: 1 }; return { best, top, words };
}
/** लिखा हुआ → खाने. sure = PDF (फ़ोटो नहीं): तब "GSTIN नहीं छपा" भी पक्का माना जाता है */
export function parseText(text, { book = [], sure = false } = {}) {
  const T = String(text || '').replace(/\t/g, ' | ').replace(/(\d)\s+\.\s?(\d\d)\b/g, '$1.$2').replace(/(\d)\.(\d{3})\.(\d\d)\b/g, '$1,$2.$3'), L = T.split('\n').map(S).filter(Boolean), G = gstins(T), gstin = G.find(g => g !== SHOP.gstin) || '', known = book.find(b => b.gstin === gstin), f = { gstin, own: G.includes(SHOP.gstin) || /BCYPD\s?9538/i.test(T.replace(/O/gi, '0').replace(/\s/g, '')) ? 1 : sure && gstin ? 0 : -1, sup: '', no: '', d: '', t: 0, g: 0, v: 0, lines: [] };
  // नंबर, तारीख़
  const isNo = x => /\d/.test(x) && !dates(x).length && !gstins(x).length && x.length < 26 && !/^\d+\.\d\d$/.test(x) && !/^\d{12}$/.test(x), segs = l => String(l || '').split(/\s*\|\s*/); for (const [i, l] of L.entries()) { if (f.no || (/way\s*bill/i.test(l) && !/(invoice|\binv|bill)\.?\s*(no|num)/i.test(l.replace(/e?-?\s?way\s*bill\s*(no|num)?\.?/gi, ''))) || /\back\b|\birn\b|order\s*no|\bp\.?o\.?\s*no/i.test(l)) continue; const col = segs(l).findIndex(x => /(invoice|\binv|bill|voucher|memo)\.?\s*(no|num|number|#)/i.test(x) && !/way/i.test(x)), under = segs(L[i + 1])[col]; if (col > 0 && under && segs(L[i + 1]).length >= segs(l).length - 1) { const z = under.split(/\s+/).find(isNo); if (z) { f.no = z.replace(/[.\-_/]+$/, ''); continue; } } const m = /(?:invoice|\binv|bill|voucher|memo)\.?\s*(?:serial\s*)?(?:no|num|number|#)\b[\s.:#|-]*([A-Z0-9][A-Z0-9/_.-]{0,24})?/i.exec(l); if (!m) continue; const nx = String(L[i + 1] || '').split(/[\s|]+/).filter(isNo); f.no = m[1] && isNo(m[1]) ? m[1] : nx.find(x => /[A-Z]/i.test(x) && /[/-]/.test(x)) || nx.find(x => !/^\d{1,3},$/.test(x)) || ''; f.no = f.no.replace(/[.\-_/]+$/, ''); }
  const at = L.findIndex(l => /(invoice|bill|inv)\.?\s*(date|dt)|\bdated?\b/i.test(l) && !/due|ack|way/i.test(l)); f.d = (at >= 0 && (dates(L[at])[0] || dates(L[at + 1] || '')[0])) || dates(L.filter(l => !/print\s*(date|time)|delivery\s*note/i.test(l)).join('\n'))[0] || '';
  // रक़म: बिना GST + GST = कुल, यही जोड़ ढूँढो. सबसे बड़ा जोड़ बिल का होता है
  f.pro = PRO(L.slice(0, 12).join('\n')) || PRO(T.slice(0, 500)); f.more = /continued\s+(to|on)\s+(next\s+)?page|contd\.{2,}/i.test(T) ? 1 : 0; const W = inWords(T), I = itemsOf(L, {}), Z = sumsOf(L, W, [r2(I.reduce((s, x) => s + x.t, 0))]), X = Z.best, top = Z.words && Z.top && close(Z.words, Z.top, 1.01) ? Z.words : Z.top;
  if (f.more && !top) { /* कुल रक़म अगले पन्ने पर: अंदाज़ा मत लगाओ */ } else if (X && (X.sure || X.v >= top * 0.98) && !(top && X.v < top * 0.9)) { f.v = X.v; f.t = X.t; f.g = X.g; f.sure = X.sure; } else if (top) { f.v = top; f.t = 0; f.g = 0; } else if (Z.words) f.v = Z.words; f.ro = f.t ? r2(f.v - f.t - f.g) : 0; if (Math.abs(f.ro) > 1.01) f.ro = 0;
  // सामान: पंक्ति में सिर्फ़ बिना GST की रक़म हो (GST नीचे अलग तालिका में) तो उसी दर से GST जोड़ो, ताकि सामान का जोड़ बिल के जोड़ से पैसे-पैसे मिले
  f.lines = even(I.filter(x => !(f.v > 0 && x.t > f.v * 1.01)), f);
  const tops = L.slice(0, 18).flatMap(l => l.split(/\s*\|\s*|\s+(?=(?:invoice\s*(?:no|date)|dated\b|delivery\s*note|mode\/|e-?\s?way|\[dated))/i)).map(S).filter(l => /[A-Za-z]{4}/.test(l) && !SKIP.test(l) && !US.test(l) && !/^\W*(price\s*quotation|quotation|performa|proforma|wholesale|office\b|contact\b|to\s*:)/i.test(l) && !amts(l).some(x => x > 999999)); f.sup = known?.sup || (tops.find(l => FIRM.test(l) && l.length < 60) || tops[0] || '').replace(/\|/g, ' ').replace(/^[^A-Za-z]+|[^A-Za-z.)]+$/g, '').replace(/^m\/?s\.?\s+/i, '').slice(0, 60).toUpperCase(); f.sup = S(f.sup);
  f.kind = kindOf(f.lines) || known?.kind || (ACC.test(T) && !/\d{5}-[A-Z0-9]{3}-[A-Z0-9]{3}/.test(T) && !ASSET.test(T) ? 'acc' : /\d{5}-[A-Z0-9]{3}-[A-Z0-9]{3}/.test(T) ? 'parts' : ASSET.test(T) ? 'asset' : PART.test(T) ? 'parts' : COST.test(T) ? 'cost' : ''); f.nc = !['parts', 'acc'].includes(f.kind) && BUILD.test(T) ? 1 : 0; return f;      // parts, accessories पर GST की छूट हमेशा मिलती है. 🔴 पहले बिल के नियमों में छपे "replacements" को cement समझकर निशान लग जाता था
}
/** सामान की रक़में बिल के जोड़ (t, g) से पैसे-पैसे मिलाओ. बहुत अलग हों तो मत छेड़ो: कुछ पढ़ने से छूटा है */
export function even(lines, f) {
  const T = r2(lines.reduce((s, x) => s + n0(x.t), 0)), V = r2(lines.reduce((s, x) => s + n0(x.v), 0)), full = r2(n0(f.t) + n0(f.g)), e = 0.02 * lines.length + 0.06; if (!lines.length || !(f.t > 0)) return lines;
  if (close(T, f.t, e) && !close(V, full, e)) lines = lines.map(x => ({ ...x, g: r2(x.t * f.g / f.t) })); else if (!close(V, full, e) || !close(T, f.t, e)) return lines;
  const fix = (k, want) => { let d = Math.round((want - lines.reduce((s, x) => s + x[k], 0)) * 100); const big = lines.map((x, i) => i).sort((a, b) => lines[b].t - lines[a].t); lines = lines.map(x => ({ ...x })); for (let i = 0; d && i < 500; i++) { const x = lines[big[i % big.length]]; x[k] = r2(x[k] + Math.sign(d) * 0.01); d -= Math.sign(d); } }; fix('t', f.t); fix('g', f.g); return lines.map(x => ({ ...x, v: r2(x.t + x.g) }));
}
/** फ़ोटो में O और 0, I और 1 बदल जाते हैं: part नंबर ऐसे मिलाओ कि यह फ़र्क़ न पड़े */
export const codeKey = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/[OQD]/g, '0').replace(/[IL]/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2').replace(/G/g, '6');
/** सामान का जोड़ बिल के कुल से मिले, तभी stock में चढ़ाने लायक */
export const linesOk = f => f.lines?.length > 0 && f.v > 0 && Math.abs(f.lines.reduce((s, x) => s + n0(x.v), 0) + n0(f.ro) - f.v) <= Math.max(1.05, f.v * 0.0005);
const aiSum = a => { const t = r2(a.taxable), g = r2(a.gst), v = r2(a.total), d = r2(v - t - g), ok = v > 0 && t > 0 && Math.abs(d) <= 1.005; return { t, g, v, ro: ok ? d : 0, sure: ok ? 1 : 0 }; };
const fromAi = (a, book) => { const f = aiBill(a, book); return { ...f, kind: kindOf(f.lines) || f.kind, lines: even(f.lines, f) }; };
const aiBill = (a, book) => { const g = gstins(`${a.gstin || ''}`)[0] || '', known = book.find(b => b.gstin === g), d = /^20\d\d-\d\d-\d\d$/.test(a.date || '') && a.date <= todayIst() ? a.date : ''; return { gstin: g, own: gstins(`${a.buyer_gstin || ''}`)[0] === SHOP.gstin ? 1 : -1, sup: known?.sup || S(a.supplier).toUpperCase().slice(0, 60), no: S(a.no).slice(0, 30), d, ...aiSum(a), pro: PRO(S(a.type)), more: a.continued ? 1 : 0, kind: known?.kind || (ACC.test(JSON.stringify(a.lines || '')) ? 'acc' : (a.lines || []).some(x => PART.test(`${x.hsn} ${x.code} ${x.name}`)) ? 'parts' : (a.lines || []).some(x => ASSET.test(`${x.name}`)) ? 'asset' : ''), lines: (Array.isArray(a.lines) ? a.lines : []).slice(0, 120).map(x => ({ c: S(x.code).toUpperCase(), n: S(x.name).toUpperCase(), h: S(x.hsn), m: r2(x.mrp), q: n0(x.qty), t: r2(x.taxable), g: r2(x.gst), v: r2(x.total) || r2(n0(x.taxable) + n0(x.gst)) })).filter(x => (x.c || x.n) && x.q > 0) }; };

async function small(file) { const { compressImageRobust } = await import('./docFiles'); for (const [w, q] of [[2000, 0.8], [1700, 0.72], [1500, 0.6]]) { const r = await compressImageRobust(file, w, q); if (r?.blob && !r.failed && r.blob.size < 990000) return r.blob; } return null; }
// ── 3. फ़ोटो: पहले सर्वर वाली मुफ़्त सेवा, और वह बंद / धीमी / अधूरी हो तो फ़ोन ख़ुद (utils/phoneOcr.js) ──
let shut = { till: 0, why: '' };                                // सीमा पूरी थी → 20 मिनट सर्वर से दोबारा नहीं पूछना
export const WHY = { limit: 'सर्वर वाली मुफ़्त पढ़ने की सेवा की सीमा अभी पूरी है', down: 'सर्वर वाली पढ़ने की सेवा अभी बंद या धीमी है', key: 'सर्वर वाली पढ़ने की सेवा की key नहीं चल रही (Render में OCR_SPACE_KEY)', big: 'फ़ोटो सर्वर वाली सेवा के लिए बड़ी है', net: 'सर्वर तक नहीं पहुँचे' };
async function askServer(blob, extra = {}) {
  if (Date.now() < shut.till) return { text: '', why: shut.why };
  try { const b = await small(blob instanceof File ? blob : new File([blob], 'p.jpg', { type: 'image/jpeg' })); if (!b) return { text: '', why: 'big' }; const r = await apiPost('/api/my-book/bill/read', { b64: await b64(b), type: 'image/jpeg', ...extra }); if (['limit', 'key'].includes(r.why)) shut = { till: Date.now() + 20 * 60000, why: r.why }; return r; } catch (e) { console.warn('[bill]', e.message); return { text: '', why: 'net' }; }
}
const onPhone = async (blob, onStep, enough) => { try { return await (await import('./phoneOcr')).phoneText(blob, onStep, enough); } catch (e) { console.warn('[phone ocr]', e.message); return null; } };      // null = औज़ार ही नहीं चला
const wait = ms => new Promise(r => setTimeout(r, ms));
/** सारे ज़रूरी खाने पढ़े गए, और रक़म का जोड़ बैठा. दो पन्ने वाले बिल के पहले पन्ने पर रक़म होती ही नहीं */
const full = f => !!(f && f.no && f.d && f.sup && ((f.v > 0 && f.t > 0 && f.sure) || (f.more && !f.v && f.lines.length)));
/** सर्वर से रक़म पक्की आ गई और एक ही खाना छूटा: उसके लिए आधा मिनट मत रुकवाओ, मालिक देखकर भर देगा */
const fair = f => !!(f && f.v > 0 && f.sure && [f.no, f.d, f.sup].filter(Boolean).length >= 2);
/** दो पढ़ाइयों का सामान मिलाओ: एक में जो पंक्ति छूटी वह दूसरी से; रक़म अलग हो तो वह जिससे बिल का जोड़ बैठे */
function weave(a, b, m) {
  const M = new Map(), k = x => codeKey(x.c || '') || x.n; for (const x of a) M.set(k(x), [x]); for (const y of b) { const o = M.get(k(y)); if (!o) M.set(k(y), [y]); else if (Math.abs(o[0].t - y.t) > 0.02 || o[0].q !== y.q) o.push(y); }
  const L = [...M.values()], pair = L.filter(x => x.length > 1); if (pair.length > 10 || !(m.t > 0)) return null;
  for (let z = 0; z < 1 << pair.length; z++) { const out = L.map(x => x[x.length > 1 && z >> pair.indexOf(x) & 1 ? 1 : 0]); if (Math.abs(out.reduce((s, x) => s + n0(x.t), 0) - m.t) <= 0.02 * L.length + 0.03) return out.map((x, i) => ({ ...x, n: L[i].map(y => y.n).sort((p, q) => q.length - p.length)[0] || x.n })); } return null;
}
/** दो बार पढ़ा हुआ जोड़ो: ख़ाली खाना दूसरे से, रक़म वह जिसका जोड़ बैठा, सामान वह जो बिल के जोड़ से मिला */
export function blend(a, b, book = []) {
  if (!a || !b) return a || b; const m = a.v && (a.sure || !b.sure) ? a : b.v ? b : a, ok = x => linesOk({ lines: x.lines, v: m.v, ro: m.ro }), L = [a, b].map(x => ({ ...x, lines: even(x.lines || [], m) })), both = L.some(ok) ? null : weave(a.lines || [], b.lines || [], m), lines = (L.find(ok) || (both && { lines: even(both, m) }) || (L[1].lines.length > L[0].lines.length ? L[1] : L[0])).lines, pick = (k, no) => (a[k] !== no && a[k] ? a[k] : b[k] || a[k]), k = book.find(x => x.gstin && x.gstin === (a.gstin || b.gstin)), seps = x => (String(x || '').match(/[/-]/g) || []).length, good = x => k?.no && x && x.split(/[/-]/)[0] === k.no.split(/[/-]/)[0];
  return { ...b, ...a, gstin: pick('gstin'), own: Math.max(a.own ?? -1, b.own ?? -1), sup: k?.sup || pick('sup'), no: (good(b.no) && !good(a.no)) || (!good(a.no) && b.no && ((linesOk(b) && !linesOk(a)) || seps(b.no) > seps(a.no))) ? b.no : pick('no'), d: pick('d'), t: m.t, g: m.g, v: m.v, ro: m.ro || 0, sure: m.sure || 0, lines, kind: kindOf(lines) || pick('kind'), pro: pick('pro'), nc: ['parts', 'acc'].includes(kindOf(lines)) ? 0 : Math.max(a.nc || 0, b.nc || 0), more: m.v ? 0 : Math.max(a.more || 0, b.more || 0) };
}
/** पिछले बिल का नंबर SMPL/26-27/4391 था और अब SMPU/26-27/4417 पढ़ा गया: अक्षर वाला हिस्सा पिछले जैसा कर दो (एक ही अक्षर अलग हो तभी) */
function likeLast(f, book) {
  const k = book.find(b => b.gstin && b.gstin === f?.gstin), A = /^([A-Z]{2,8})([/-].+)$/i.exec(f?.no || ''), Z = /^([A-Z]{2,8})[/-]/i.exec(k?.no || ''); if (!A || !Z || A[1].length !== Z[1].length) return f; const d = [...A[1].toUpperCase()].filter((c, i) => c !== Z[1][i].toUpperCase()).length; return d === 1 ? { ...f, no: Z[1] + A[2] } : f;
}
const parsed = (r, book) => (r?.ai ? fromAi(r.ai, book) : r?.text ? likeLast(parseText(r.text, { book }), book) : null);
/** फ़ोटो → खाने. → { f, by: 'ai' | 'ocr' | 'phone' | '', why } */
async function readPhoto(blob, { book = [], got = null, onStep = () => {}, need = full, items = true } = {}) {
  if (got?.text) { const f = parsed(got, book); if (need(f)) return { f, by: 'ocr', why: '' }; }
  let A = null; const srv = askServer(blob).then(r => { A = { f: parsed(r, book), by: r.ai ? 'ai' : 'ocr', why: r.why || '' }; return A; }); onStep('लिखा हुआ पढ़ रहे हैं…'); await Promise.race([srv, wait(7000)]);
  const done = x => x?.f && (need(x.f) || fair(x.f)), enough = t => { const f = likeLast(parseText(t, { book }), book); return need(f) && (!items || f.more || !f.lines.length || linesOk(f)); }; if (done(A) || (A?.f && A.by === 'ai' && A.f.v)) return A;
  // सर्वर से 7 सेकंड में पूरा नहीं आया: फ़ोन ख़ुद पढ़े, और इस बीच सर्वर से पूरा आ जाए तो वही
  let P = null, dead = 0; const ph = onPhone(blob, onStep, enough).then(ts => { dead = ts ? 0 : 1; P = (ts || []).map(t => likeLast(parseText(t, { book }), book)).reduce((s, f) => (s ? blend(s, f, book) : f), null); return P; });
  await Promise.race([ph, srv.then(x => (done(x) ? x : ph))]); if (done(A)) return A; if (!need(P) && !A) await srv;
  const f = blend(P, A?.f, book); return { f, by: P ? 'phone' : A?.f ? A.by : '', why: A?.why || '', dead };
}
/** → { ai } या { text }: लोन, पेंशन, रजिस्ट्री की फ़ोटो (utils/picRead.js). सर्वर न पढ़े तो फ़ोन */
export async function ocr(blob) { const r = await askServer(blob, { raw: 1 }); if (r.ai || r.text) return r; const t = await onPhone(blob, () => {}, () => true); return t?.length ? { text: t[0] } : null; }
/** दूसरा पन्ना: कुल रक़म, सामान, और पहले पन्ने पर जो न पढ़ा गया हो */
export async function readMore(file, { book = [], onStep } = {}) { const r = await readPhoto(file, { book, onStep, items: false, need: f => !!(f && f.v > 0 && f.t > 0 && f.sure) }).catch(() => null); return r?.f || null; }
const p2 = n => `₹${n0(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** एक ही बिल के दो पन्ने: रक़म उस पन्ने से जिस पर "कुल" छपा है, सामान दोनों का */
export function twoPages(a, b) {
  if (!b) return a; const m = b.v && (b.sure || !a.v) ? b : a, lines = [...(a.lines || []), ...(b.lines || []).filter(x => !(a.lines || []).some(y => y.c === x.c && y.n === x.n && y.q === x.q && y.v === x.v))], one = (k, bad) => (a[k] && a[k] !== bad ? a[k] : b[k] || a[k]);
  return { ...a, sup: one('sup'), gstin: one('gstin'), no: one('no'), d: one('d'), own: Math.max(a.own ?? -1, b.own ?? -1), t: m.t, g: m.g, v: m.v, ro: m.ro || 0, sure: m.sure || 0, more: m.v ? 0 : 1, lines: even(lines, m) };
}
export async function readBill(file, { book = [], got = null, onStep = () => {} } = {}) {
  const pdf = /pdf/.test(file.type) || /\.pdf$/i.test(file.name); let f = null, how = 'hand', why = '', dead = 0, pic = pdf ? null : file, qr = null;
  if (pdf) { onStep('PDF पढ़ी जा रही है…'); const R = await import('./pdfRead'), p = await R.readPdf(file).catch(e => { if (/password/.test(e.message)) throw e; return null; }); if (p) { const { linesOf } = await import('./gstFiled'); f = parseText(linesOf(p).join('\n'), { book, sure: true }); if (f.v) how = 'pdf'; } if (!f?.v || !f.no || !f.d) { const o = await R.pdfPages(file, { max: 1, width: 1800 }).catch(() => null); pic = o?.pages[0] || null; } }
  if (pic) { onStep('बिल का QR ढूँढ रहे हैं…'); qr = await scanQr(pic); }
  if (pic && how !== 'pdf') { const r = await readPhoto(pic, { book, got, onStep }).catch(e => { console.warn('[bill]', e.message); return { f: null, by: '', why: 'down' }; }); why = r.why; dead = r.dead; if (r.f) { f = r.f; how = f.v || f.no || f.sup ? r.by || 'ocr' : 'hand'; } }
  f ||= { gstin: '', own: -1, sup: '', no: '', d: '', t: 0, g: 0, v: 0, ro: 0, kind: '', lines: [] };
  if (qr) { const ok = f.v && Math.abs(f.v - qr.v) <= 2, k = book.find(b => b.gstin === qr.gstin); f = { ...f, gstin: qr.gstin, no: qr.no, d: qr.d || f.d, v: qr.v, own: qr.own, irn: qr.irn, sup: k?.sup || f.sup, kind: f.kind || k?.kind, ...(ok ? { ro: r2(qr.v - f.t - f.g) } : { t: r2(qr.v / 1.18), g: r2(qr.v - qr.v / 1.18), ro: 0, guess: 1 }) }; how = 'qr'; }
  const pic1 = how === 'ai' || how === 'ocr' || how === 'phone', none = [['sup', 'सप्लायर का नाम'], ['no', 'बिल नंबर'], ['d', 'तारीख़'], ['v', 'कुल रक़म']].filter(([k]) => !f[k]).map(x => x[1]), sum = f.sure && f.t > 0 ? `${p2(f.t)} + GST ${p2(f.g)}${f.ro ? ` ${f.ro > 0 ? '+' : '−'} round off ${p2(Math.abs(f.ro))}` : ''} = ${p2(f.v)}` : '';
  const seen = qr ? ['gstin', 'no', 'd', 'v'] : how === 'pdf' ? ['gstin', 'no', 'd', 'v', 't', 'g'].filter(k => f[k]) : pic1 && f.sure ? ['v', 't', 'g'] : [];
  const say = f.pro ? `${f.pro === 'perf' ? '⚠️ यह Performa Invoice है, पक्का बिल नहीं। ' : '⚠️ यह Quotation है, पक्का बिल नहीं। '}रक़म याद रखी जाएगी, पर CA को नहीं जाएगी। सामान लेने पर Tax Invoice माँगें।`
    : f.more && !f.v ? '📄 यह पहला पन्ना है, कुल रक़म अगले पन्ने पर है। नीचे "📸 दूसरा पन्ना खींचें" या "📂 गैलरी से" दबाकर वह भी डालें।'
      : how === 'qr' ? `✅ बिल पर छपा GST का QR पढ़ा गया। नंबर, तारीख़ और कुल रक़म पक्की है।${f.guess ? ' GST 18% मानकर निकाला है, बिल से मिला लें।' : ''}`
        : how === 'pdf' ? '✅ PDF से पढ़ा गया। एक बार बिल से मिला लें।'
          : pic1 ? `${sum ? `✅ रक़म का जोड़ बैठ गया: ${sum}।` : '📷 फ़ोटो से पढ़ा गया।'} ${none.length ? `ये नहीं पढ़े गए, देखकर भरें: ${none.join(', ')}।` : 'नाम, नंबर और तारीख़ बिल से मिलाकर सेव करें।'}${how === 'phone' && WHY[why] ? ` (${WHY[why]}, इसलिए फ़ोन ने ख़ुद पढ़ा।)` : ''}`
            : `✍️ फ़ोटो से कुछ नहीं पढ़ा गया${dead ? `: ${WHY[why] || 'सर्वर से कुछ नहीं आया'}, और फ़ोन वाला औज़ार नहीं उतरा (internet देखें)` : ''}। ${dead ? '' : 'फ़ोटो सीधी, पास से और रोशनी में लें। '}"🔄 फ़ोटो फिर से पढ़ें" दबाएँ, या नीचे देखकर भर दें।`;
  return { f: { ...f, how: how === 'phone' ? 'ocr' : how }, seen, say, bad: how === 'hand' || (pic1 && none.length > 1) };
}
