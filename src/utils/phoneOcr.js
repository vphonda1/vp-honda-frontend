// ════════════════════════════════════════════════════════════════════════════
// utils/phoneOcr.js — 📷 फ़ोटो का लिखा हुआ फ़ोन ख़ुद पढ़े (सर्वर वाली मुफ़्त सेवा की सीमा पूरी हो या वह बंद हो, तब भी) 🆕
// ════════════════════════════════════════════════════════════════════════════
//   phoneText(blob, onStep, enough)  → [लिखा हुआ, …] दो तरीक़ों से पढ़ा; enough(text) सच हो तो पहले पर ही रुक जाता है. एक पंक्ति = बिल की एक पंक्ति, खानों के बीच tab
// Tesseract (खुला हुआ, मुफ़्त) browser में ही चलता है: फ़ोटो कहीं नहीं जाती और कोई सीमा नहीं. npm package नहीं, PDF वाले औज़ार
// (utils/pdfRead.js) की तरह ज़रूरत पड़ने पर CDN से एक बार उतरता है, फिर फ़ोन याद रखता है.
// फ़ोटो पहले साफ़ होती है: छाया हटाना → टेढ़ापन सीधा करना → खानों की लकीरें मिटाना (लकीरें अक्षर समझ ली जाती हैं).
// clean() और rows() सिर्फ़ हिसाब हैं, browser की कोई चीज़ नहीं — इसलिए अलग से जाँचे जा सकते हैं.
// ════════════════════════════════════════════════════════════════════════════
const VER = '5.1.1', CDN = [`https://cdn.jsdelivr.net/npm/tesseract.js@${VER}/dist`, `https://unpkg.com/tesseract.js@${VER}/dist`];

/** 0..255 की सादी तस्वीर → औसत वाली (छाया कितनी है). r = कितनी दूर तक */
function blur(a, w, h, r) {
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let s = 0; const k = y * w; for (let x = -r; x < w; x++) { if (x + r < w) s += a[k + x + r]; if (x - r - 1 >= 0) s -= a[k + x - r - 1]; if (x >= 0) t[k + x] = s / (Math.min(w - 1, x + r) - Math.max(0, x - r) + 1); } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h; y++) { if (y + r < h) s += t[(y + r) * w + x]; if (y - r - 1 >= 0) s -= t[(y - r - 1) * w + x]; if (y >= 0) o[y * w + x] = s / (Math.min(h - 1, y + r) - Math.max(0, y - r) + 1); } }
  return o;
}
/** एक पट्टी कितनी टेढ़ी है (ढलान): किस ढलान पर लिखी पंक्तियाँ सबसे साफ़ अलग होती हैं → [ढलान, कितना पक्का] */
function tilt(pts, h) {
  const n = pts.length / 2; if (n < 250) return [0, 0]; let sum = 0, cnt = 0, best = 0, top = -1; const H = h + 400, b = new Float32Array(H), score = k => { b.fill(0); for (let i = 0; i < pts.length; i += 2) { const j = Math.round(pts[i + 1] - pts[i] * k) + 200; if (j >= 0 && j < H) b[j]++; } let s = 0; for (let j = 1; j < H; j++) s += (b[j] - b[j - 1]) ** 2; return s; };
  for (let k = -0.11; k <= 0.1101; k += 0.005) { const s = score(k); sum += s; cnt++; if (s > top) { top = s; best = k; } } const c = best; for (let k = c - 0.004; k <= c + 0.0041; k += 0.001) { const s = score(k); if (s > top) { top = s; best = k; } } return [best, Math.max(0, top / (sum / cnt) - 1.15) * Math.sqrt(n)];
}
/** सादी तस्वीर (Uint8, w × h) → काला-सफ़ेद, सीधी, बिना लकीरों के → { data, w, h } */
export function clean(g, w, h) {
  const bg = blur(g, w, h, Math.max(14, Math.round(w / 45))), n = new Float32Array(w * h); for (let i = 0; i < n.length; i++) n[i] = Math.min(1, g[i] / Math.max(24, bg[i]));
  const ink = new Uint8Array(w * h); for (let i = 0; i < n.length; i++) ink[i] = n[i] < 0.8 ? 1 : 0;
  // सीधा करो. ऊपर से खींची फ़ोटो में ऊपर और नीचे का टेढ़ापन अलग होता है, इसलिए पट्टी-पट्टी नापकर एक सीधी रेखा: ढलान = a + b × ऊँचाई
  const q = Math.max(1, w / 800), x0 = w * 0.1, x1 = w * 0.9, B = 7, hh = h / (B + 1) * 2, fit = []; for (let i = 0; i < B; i++) { const y0 = i * h / (B + 1), pts = []; for (let y = y0; y < y0 + hh && y < h; y += q) for (let x = x0; x < x1; x += q) if (ink[Math.floor(y) * w + Math.floor(x)]) pts.push((x - w / 2) / q, (y - y0) / q); const [k, sure] = tilt(pts, Math.ceil(hh / q)); if (sure > 0) fit.push([(y0 + hh / 2) / h - 0.5, k, sure]); }
  const line = l => { const W = l.reduce((s, f) => s + f[2], 0); if (!W) return [0, 0]; const my = l.reduce((s, f) => s + f[0] * f[2], 0) / W, mk = l.reduce((s, f) => s + f[1] * f[2], 0) / W, v = l.reduce((s, f) => s + f[2] * (f[0] - my) ** 2, 0), c = l.reduce((s, f) => s + f[2] * (f[0] - my) * (f[1] - mk), 0), m = v > 1e-6 && l.length > 2 ? c / v : 0; return [mk - m * my, m]; };
  let [ka, kb] = line(fit); const near = fit.filter(f => Math.abs(ka + kb * f[0] - f[1]) < 0.012); if (near.length >= 3) [ka, kb] = line(near);      // एक पट्टी (मेज़ की लकीर, तस्वीर) ग़लत नापी जाए तो छोड़ो
  const v = new Float32Array(w * h).fill(1); for (let y = 0; y < h; y++) { const k = ka + kb * (y / h - 0.5); for (let x = 0; x < w; x++) { const sy = y + (x - w / 2) * k, sx = x - (y - h / 2) * ka, y0 = Math.floor(sy), x0 = Math.floor(sx); if (y0 < 0 || x0 < 0 || y0 + 1 >= h || x0 + 1 >= w) continue; const fy = sy - y0, fx = sx - x0, i = y0 * w + x0; v[y * w + x] = (n[i] * (1 - fx) + n[i + 1] * fx) * (1 - fy) + (n[i + w] * (1 - fx) + n[i + w + 1] * fx) * fy; } }
  for (let i = 0; i < v.length; i++) ink[i] = v[i] < 0.8 ? 1 : 0;
  // लकीरें: बहुत लंबी, पतली स्याही. अक्षर इतने लंबे नहीं होते
  const gone = new Uint8Array(w * h), run = (len, W, H, at) => { for (let a = 0; a < H; a++) { let from = -1, gap = 0, last = 0; for (let b = 0; b <= W; b++) { const on = b < W && (ink[at(a, b)] || (a > 0 && ink[at(a - 1, b)]) || (a + 1 < H && ink[at(a + 1, b)])); if (on) { if (from < 0) from = b; last = b; gap = 0; } else if (from >= 0 && (++gap > 2 || b === W)) { if (last - from >= len) for (let z = from; z <= last; z++) for (let d = -2; d <= 2; d++) if (a + d >= 0 && a + d < H) gone[at(a + d, z)]++; from = -1; gap = 0; } } } };
  run(Math.round(w / 22), w, h, (a, b) => a * w + b); run(Math.round(w / 30), h, w, (a, b) => b * w + a);
  const o = new Uint8Array(w * h); for (let i = 0; i < o.length; i++) { const x = gone[i] ? 1 : v[i]; o[i] = Math.max(0, Math.min(255, Math.round((x - 0.5) / 0.38 * 255))); } return { data: o, w, h, k: [ka, kb] };
}
/** शब्द [{ t, x0, y0, x1, y1 }] → पंक्तियाँ. बाएँ से दाएँ चलते हुए हर शब्द सबसे पास वाली पंक्ति में: मुड़ा काग़ज़ भी चलता है */
export function rows(words) {
  const W = words.filter(q => /[A-Za-z0-9₹]/.test(q.t) && q.y1 - q.y0 > 5), hs = W.map(q => q.y1 - q.y0).sort((a, b) => a - b), H = hs[hs.length >> 1] || 12, L = []; W.sort((a, b) => a.x0 - b.x0);
  for (const q of W) { const c = (q.y0 + q.y1) / 2; let best = null, far = H * 0.58; for (const l of L) { if (q.x0 < l.x - H * 0.5) continue; const d = Math.abs(c - l.c); if (d < far) { far = d; best = l; } } if (best) { best.w.push(q); best.c = best.c * 0.35 + c * 0.65; best.x = q.x1; } else L.push({ w: [q], c, x: q.x1, y: c }); }
  return L.sort((a, b) => a.w[0].y0 - b.w[0].y0).map(l => l.w.reduce((s, q, i) => s + (i ? (q.x0 - l.w[i - 1].x1 > H * 1.15 ? '\t' : ' ') : '') + q.t, ''));
}

let lib = null, boss = null, idle = 0, from = '';
const script = src => new Promise((ok, no) => { const s = document.createElement('script'), t = setTimeout(() => no(new Error('देर')), 40000); s.src = src; s.async = true; s.crossOrigin = 'anonymous'; s.onload = () => { clearTimeout(t); ok(); }; s.onerror = () => { clearTimeout(t); no(new Error('नहीं उतरा')); }; document.head.appendChild(s); });
async function load() { if (window.Tesseract) return window.Tesseract; lib ||= (async () => { for (const c of CDN) { try { await script(`${c}/tesseract.min.js`); if (window.Tesseract) { from = c; return window.Tesseract; } } catch { /* अगला पता */ } } lib = null; throw new Error('फ़ोन वाला औज़ार नहीं उतरा'); })(); return lib; }
let tell = () => {};
async function worker() {
  if (!boss) { boss = (async () => { const T = await load(), w = await T.createWorker('eng', 1, { logger: m => tell(m), ...(from ? { workerPath: `${from}/worker.min.js` } : {}) }); await w.setParameters({ preserve_interword_spaces: '1', user_defined_dpi: '220' }); return w; })(); boss.catch(() => { boss = null; }); }
  return boss;
}
/** आख़िरी बिल के 2 मिनट बाद बंद: फ़ोन की memory ख़ाली */
const rest = () => { clearTimeout(idle); idle = setTimeout(() => { const b = boss; boss = null; b?.then(w => w.terminate()).catch(() => {}); }, 120000); };

/** फ़ोटो → सीधी, साफ़ तस्वीर (canvas) */
export async function cleaned(blob, width = 2200) {
  let bm; try { bm = await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { bm = await createImageBitmap(blob); }
  const s = Math.min(1.6, width / Math.min(bm.width, bm.height * 1.05)), w = Math.round(bm.width * s), h = Math.round(bm.height * s), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(bm, 0, 0, w, h); bm.close?.();
  const d = x.getImageData(0, 0, w, h), g = new Uint8Array(w * h); for (let i = 0; i < g.length; i++) g[i] = (d.data[i * 4] * 77 + d.data[i * 4 + 1] * 151 + d.data[i * 4 + 2] * 28) >> 8; const o = clean(g, w, h); for (let i = 0; i < g.length; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = o.data[i]; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); return c;
}
const wordsOf = d => (d.words?.length ? d.words : (d.blocks || []).flatMap(b => (b.paragraphs || []).flatMap(p => (p.lines || []).flatMap(l => l.words || [])))).filter(q => q.confidence > 12).map(q => ({ t: q.text, ...q.bbox }));
const turned = (c, deg) => { const o = document.createElement('canvas'); o.width = c.height; o.height = c.width; const x = o.getContext('2d'); x.translate(o.width / 2, o.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2); return o; };
/** एक समय में एक ही फ़ोटो. onStep false लौटाए = मालिक ने "रद्द" दबा दिया, वहीं रुक जाओ */
let queue = Promise.resolve();
export function phoneText(...a) { const p = queue.then(() => readOne(...a)); queue = p.catch(() => {}); return p; }
async function readOne(blob, onStep = () => {}, enough = () => false) {
  clearTimeout(idle); let c, nth = 1; const out = []; tell = m => { if (m.status === 'recognizing text') onStep(`फ़ोन ख़ुद पढ़ रहा है… ${Math.round((m.progress || 0) * 100)}%${nth > 1 ? ' (दूसरी बार, पक्का करने के लिए)' : ''}`); else if (/loading|initializ/.test(m.status || '')) onStep('पढ़ने वाला औज़ार उतर रहा है (सिर्फ़ पहली बार, थोड़ा रुकें)…'); };
  try {
    if (onStep('फ़ोटो साफ़ की जा रही है…') === false) return out; await new Promise(r => setTimeout(r, 30)); c = await cleaned(blob).catch(() => cleaned(blob, 1400)); const w = await worker(), see = async (cv, mode) => { await w.setParameters({ tessedit_pageseg_mode: mode }); const { data } = await w.recognize(cv, {}, { text: true, blocks: true }); return wordsOf(data); };
    let W = await see(c, '11'); const solid = l => l.filter(q => /[A-Za-z]{4}/.test(q.t)).length;
    if (solid(W) < 12) for (const deg of [90, -90]) { const t = turned(c, deg), X = await see(t, '11'); if (solid(X) > solid(W) + 8) { W = X; c.width = 0; c = t; break; } t.width = 0; }      // बिल आड़ा खींचा गया
    if (!W.length) return out; out.push(rows(W).join('\n')); if (enough(out[0]) || onStep('फ़ोन एक बार और देख रहा है…') === false) return out; nth = 2; const X = await see(c, '6'); if (X.length) out.push(rows(X).join('\n')); return out;
  } finally { tell = () => {}; if (c) c.width = 0; rest(); }
}
