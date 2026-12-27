// ════════════════════════════════════════════════════════════════════════════
// utils/domPdf.js — 🆕 HTML का पन्ना → असली PDF (अक्षर अक्षर ही रहते हैं, तस्वीर नहीं)
// ════════════════════════════════════════════════════════════════════════════
// html2pdf पन्ने की फ़ोटो खींचकर PDF बनाता है: धीमा, भारी (500 KB+), और पन्ना छिपा हो तो PDF ख़ाली निकलती है (invoice-APP-1.pdf).
// यह browser से हर डिब्बे और हर अक्षर की जगह पूछकर सीधे PDF लिखता है: 1 सेकंड से कम, ~40 KB, छपाई एकदम साफ़.
// लंबी सूची (रिमाइंडर की PDF): <tr class="rep"> = हर नए पन्ने पर दोहराओ · <tr class="nb"> = इसके ठीक ऊपर से पन्ना मत तोड़ो · foot = नीचे पन्ना नंबर.
// अंग्रेज़ी/अंक = PDF का अपना Helvetica. हिंदी और ₹ = छोटी तस्वीर. table की लाइनें, रंग वाले डिब्बे, <img> — बस इतना ही समझता है.
// ════════════════════════════════════════════════════════════════════════════
const W = { // Helvetica के अक्षरों की चौड़ाई (32–126)
  n: '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number),
  b: '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'.split(' ').map(Number),
};
const K = 0.75, PW = 595.28, PH = 841.89, f = n => (Math.round(n * 100) / 100).toString();
const rgb = c => { const m = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[, /]+([\d.]+))?/.exec(c || ''); return m && m[4] !== '0' ? [m[1], m[2], m[3]].map(x => f(x / 255)).join(' ') : ''; };
const jpegBytes = url => Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0));
const canvasOf = (w, h, bg = '#fff') => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); return [c, g]; };

/** html = पूरा document. लौटाता है Blob (application/pdf) */
export const htmlToPdf = (html, title = '', { foot = '' } = {}) => htmlsToPdf([html], title, { foot });

/** 🆕 कई document एक ही PDF में, हर एक नए पन्ने से. list में html या () => html (तब एक-एक करके बनता है, फ़ोन की memory नहीं भरती) */
export async function htmlsToPdf(list, title = '', { foot = '', onStep } = {}) {
  const images = [], cache = new Map(), sheets = [], many = list.length > 1 && typeof CompressionStream !== 'undefined';
  for (const [i, h] of list.entries()) { sheets.push(...await pagesOf(typeof h === 'function' ? await h() : h, foot, images, cache)); if (onStep) { onStep(i + 1); await new Promise(r => setTimeout(r)); } }
  return pdfOf(sheets, images, title, foot, many);
}
const enc = new TextEncoder(), used = s => [...new Set([...s.matchAll(/\/I(\d+) Do/g)].map(m => +m[1]))];
const squeeze = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());

/** एक document → [पन्ने का PDF लेख]. तस्वीरें images में जुड़ती जाती हैं */
async function pagesOf(html, foot, images, cache) {
  const box = document.createElement('iframe'); box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:fixed;left:-3000px;top:0;width:794px;height:1123px;border:0;visibility:hidden';
  document.body.appendChild(box);
  try {
    const D = box.contentDocument, V = box.contentWindow; D.open(); D.write(html); D.close();
    await Promise.all([...D.images].map(i => (i.complete && i.naturalWidth ? 0 : new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 4000); }))));
    const ops = [], seen = new Set(), [, pen] = canvasOf(1, 1);
    const image = (key, make) => { if (!cache.has(key)) { const c = make(); images.push({ w: c.width, h: c.height, data: jpegBytes(c.toDataURL('image/jpeg', 0.94)) }); cache.set(key, images.length); } return cache.get(key); };
    const box4 = (x, y, w, h, col) => { const k = `${f(x)},${f(y)},${f(w)},${f(h)},${col}`; if (w > 0 && h > 0 && !seen.has(k)) { seen.add(k); ops.push({ y, b: y + h, z: 1, rect: [x, y, w, h], col }); } };

    for (const el of D.body.querySelectorAll('*')) {
      if (/^(STYLE|SCRIPT|COL|COLGROUP|BR)$/.test(el.tagName)) continue;
      const s = V.getComputedStyle(el), r = el.getBoundingClientRect(); if (s.display === 'none' || !r.width || !r.height) continue;
      const bg = rgb(s.backgroundColor); if (bg && bg !== '1 1 1') ops.push({ y: r.top, b: r.bottom, z: 0, rect: [r.left, r.top, r.width, r.height], col: bg });
      const mid = /^(TD|TH|TABLE)$/.test(el.tagName) && s.borderCollapse === 'collapse';                 // जुड़ी हुई table: लाइन दो डिब्बों के ठीक बीच
      for (const e of ['Top', 'Bottom', 'Left', 'Right']) {
        const w = parseFloat(s[`border${e}Width`]) || 0; if (!w || /none|hidden/.test(s[`border${e}Style`])) continue;
        const o = mid ? w / 2 : 0, col = rgb(s[`border${e}Color`]) || '0 0 0', end = e === 'Bottom' || e === 'Right' ? w - o : o, h = mid ? w / 2 : 0;
        if (e === 'Top' || e === 'Bottom') box4(r.left - h, (e === 'Top' ? r.top : r.bottom) - end, r.width + 2 * h, w, col); else box4((e === 'Left' ? r.left : r.right) - end, r.top - h, w, r.height + 2 * h, col);
      }
      if (el.tagName === 'IMG' && el.naturalWidth) { const n = image(el.src, () => { const [c, g] = canvasOf(el.naturalWidth, el.naturalHeight); g.drawImage(el, 0, 0); return c; }); ops.push({ y: r.top, b: r.bottom, z: 2, img: n, rect: [r.left, r.top, r.width, r.height] }); }
    }

    const walk = D.createTreeWalker(D.body, 4), R = D.createRange();
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      const p = t.parentElement; if (!p || /^(STYLE|SCRIPT)$/.test(p.tagName) || !t.data.trim()) continue;
      const s = V.getComputedStyle(p), size = parseFloat(s.fontSize), bold = Number(s.fontWeight) >= 600, font = `${bold ? '700' : '400'} ${size}px ${s.fontFamily}`, col = rgb(s.color) || '0 0 0';
      pen.font = font; const m = pen.measureText('Hg'), up = m.fontBoundingBoxAscent || size * 0.905;
      let run = null; const runs = [];
      for (let i = 0; i < t.data.length; i++) {
        R.setStart(t, i); R.setEnd(t, i + 1); const c = R.getClientRects()[0], ch = t.data[i].replace(/[\s\u00a0]/, ' '), plain = ch >= ' ' && ch <= '~'; if (!c) continue;
        if (!c.width && plain) continue;
        if (run && run.plain === plain && Math.abs(run.top - c.top) < 2) { run.text += ch; run.right = Math.max(run.right, c.right); } else runs.push(run = { text: ch, plain, left: c.left, right: c.right, top: c.top, bottom: c.bottom });
      }
      const line = p.closest('[style*="underline"]') ? 1 : 0;
      let under = '#fff'; for (let e = p; e && e !== D.body; e = e.parentElement) { const c = V.getComputedStyle(e).backgroundColor; if (rgb(c)) { under = c; break; } }         // रंगीन डिब्बे पर हिंदी के पीछे सफ़ेद धब्बा न दिखे
      for (const x of runs) {
        const base = x.top + up, text = x.text.replace(/ +$/, ''); if (!text) continue;
        if (line) ops.push({ y: base + 1.4, b: base + 2.3, z: 1, rect: [x.left, base + 1.4, x.right - x.left, 0.9], col });
        if (x.plain) ops.push({ y: x.top, b: x.bottom, z: 3, x: x.left, base, text: x.text, w: x.right - x.left, size, bold, col });
        else {
          // 🆕 "बिकीं" की बिंदी और "कुल" का उ अपने डिब्बे से ज़रा बाहर निकलते हैं: उतनी जगह तस्वीर में जोड़ो, वरना कट जाते हैं
          const w = x.right - x.left, h = x.bottom - x.top, ink = pen.measureText(text), out = v => (v > .05 ? Math.min(size * .35, v + .3) : 0), pl = out(ink.actualBoundingBoxLeft || 0), pr = out((ink.actualBoundingBoxRight || 0) - w), pt = out((ink.actualBoundingBoxAscent || 0) - up), pb = out((ink.actualBoundingBoxDescent || 0) - (h - up));
          const n = image(`${font}|${text}|${s.color}|${under}`, () => { const [c, g] = canvasOf((w + pl + pr) * 5, (h + pt + pb) * 5, under); g.scale(5, 5); g.fillStyle = s.color; g.font = font; g.fillText(text, pl, up + pt); return c; }); ops.push({ y: x.top, b: x.bottom, z: 2, img: n, rect: [x.left - pl, x.top - pt, w + pl + pr, h + pt + pb] });
        }
      }
    }

    // पन्ने: 297mm से लंबा हो तो किसी पंक्ति के ऊपर से तोड़ो
    const end = Math.max(...ops.map(o => o.b)), fit = !foot && end > PH / K + 2 && end < PH / K * 1.14 ? PH / K / end : 1, k = K * fit, X = x => f(x * k + PW * (1 - fit) / 2);      // ज़रा-सा बड़ा → छोटा करके एक ही पन्ने में
    const full = PH / k, cuts = [...D.querySelectorAll('tr, h2.cut')].filter(r => !r.closest('.in') && !r.matches('.nb')).map(r => r.getBoundingClientRect().top - (r.matches('.rep') ? 6 : r.matches('h2') ? 5 : 0)), pages = [];
    const reps = [...D.querySelectorAll('table')].map(t => { const r = t.querySelectorAll('tr.rep'); return r.length ? { from: r[0].getBoundingClientRect().top, to: r[r.length - 1].getBoundingClientRect().bottom, end: t.getBoundingClientRect().bottom } : null; }).filter(Boolean);
    for (let from = 0; from < end;) {
      const head = from ? reps.find(h => from >= h.to - 1 && from < h.end - 2) : null, top = (from ? 26 : 0) + (head ? head.to - head.from : 0), room = full - top - (foot ? 30 : 12); let to = end;
      if (end - from > (from || foot ? room : full + 2)) to = Math.max(...cuts.filter(c => c > from + 40 && c <= from + room), 0) || from + room;
      pages.push({ from, to, top, head }); from = to;
    }

    ops.sort((a, b) => a.z - b.z);
    const paint = (pg, i) => {
      const Y = y => f(PH - (y - pg.from + pg.top) * k); let s = `q 0 ${Y(pg.to + 1)} ${PW} ${f((pg.to - pg.from + 1 + (i ? 1 : pg.top)) * k)} re W n\n`;
      for (const o of ops) {
        if (o.b < pg.from - 0.5 || o.y > pg.to + 0.5) continue; if (o.z >= 2 && (o.y + o.b) / 2 >= pg.to) continue; if (o.z >= 2 && (o.y + o.b) / 2 < pg.from) continue;
        if (o.img) { const [x, y, w, h] = o.rect; s += `q ${f(w * k)} 0 0 ${f(h * k)} ${X(x)} ${Y(y + h)} cm /I${o.img} Do Q\n`; }
        else if (o.rect) { const [x, y, w, h] = o.rect; s += `${o.col} rg ${X(x)} ${Y(y + h)} ${f(w * k)} ${f(h * k)} re f\n`; }
        else { const T = W[o.bold ? 'b' : 'n'], own = [...o.text].reduce((a, c) => a + T[c.charCodeAt(0) - 32], 0) * o.size / 1000; s += `BT ${o.col} rg /F${o.bold ? 2 : 1} ${f(o.size * k)} Tf ${f(Math.min(130, Math.max(70, o.w / own * 100)))} Tz ${X(o.x)} ${Y(o.base)} Td (${o.text.replace(/[\\()]/g, '\\$&')}) Tj ET\n`; }
      }
      return s + 'Q';
    };
    return pages.map((pg, i) => paint(pg, i) + (pg.head ? `\n${paint({ from: pg.head.from, to: pg.head.to, top: 26 }, 1)}` : ''));
  } finally { box.remove(); }
}

/** पन्नों के लेख + तस्वीरें → PDF की file. zip = बहुत पन्ने हों तो लेख दबाकर (file 4 गुना छोटी) */
async function pdfOf(sheets, images, title, foot, zip) {
  const parts = [], at = []; let size = 0;
  const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; };
  const obj = (n, head, body) => { at[n] = size; push(`${n} 0 obj\n${head}\n`); if (body) { push('stream\n'); push(body); push('\nendstream\n'); } push('endobj\n'); };
  const I0 = 6, P0 = I0 + images.length;
  push('%PDF-1.4\n%\u00e2\u00e3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${sheets.length} /Kids [${sheets.map((_, i) => `${P0 + i * 2} 0 R`).join(' ')}] >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  obj(5, `<< /Title (${title.replace(/[^\x20-\x7e]/g, '').replace(/[\\()]/g, '\\$&')}) /Producer (VP Honda App) >>`);
  images.forEach((im, i) => obj(I0 + i, `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>`, im.data));
  for (const [i, s] of sheets.entries()) {
    const raw = enc.encode(s + (foot ? `\nBT 0.35 0.4 0.48 rg /F1 8 Tf 24 13 Td (${foot.replace(/[^\x20-\x7e]/g, '').replace(/[\\()]/g, '\\$&')}   |   Page ${i + 1} of ${sheets.length}) Tj ET` : '')), body = zip ? await squeeze(raw) : raw;
    obj(P0 + i * 2, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Contents ${P0 + i * 2 + 1} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${used(s).map(j => `/I${j} ${I0 + j - 1} 0 R`).join(' ')} >> >> >>`);
    obj(P0 + i * 2 + 1, `<< ${zip ? '/Filter /FlateDecode ' : ''}/Length ${body.length} >>`, body);
  }
  const start = size, n = P0 + sheets.length * 2;
  push(`xref\n0 ${n}\n0000000000 65535 f \n${Array.from({ length: n - 1 }, (_, i) => `${String(at[i + 1]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${n} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
