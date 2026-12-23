// ════════════════════════════════════════════════════════════════════════════
// pdfRead.js — 📄 PDF का text यहीं ब्राउज़र में पढ़ना 🆕  (file server पर नहीं जाती)
//
// Excel से बनी PDF में असली text होता है, इसलिए एक PDF सेकंड के छोटे हिस्से में पढ़ ली जाती है.
// pdf.js वही version और वही तरीका जो 📂 Documents पेज में पहले से चल रहा है (नया package नहीं);
// सिर्फ़ PDF import दबाने पर load होता है — app धीमा नहीं होता.
// ════════════════════════════════════════════════════════════════════════════
const VER = '3.11.174';
const CDNS = [
  [`https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${VER}/pdf.min.js`, `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${VER}/pdf.worker.min.js`],
  [`https://cdn.jsdelivr.net/npm/pdfjs-dist@${VER}/legacy/build/pdf.min.js`, `https://cdn.jsdelivr.net/npm/pdfjs-dist@${VER}/legacy/build/pdf.worker.min.js`],
  [`https://unpkg.com/pdfjs-dist@${VER}/legacy/build/pdf.min.js`, `https://unpkg.com/pdfjs-dist@${VER}/legacy/build/pdf.worker.min.js`],
];

const addScript = (src) => new Promise((ok, no) => {
  const s = document.createElement('script'), t = setTimeout(() => no(new Error('timeout')), 20000);
  s.src = src; s.async = true;
  s.onload = () => { clearTimeout(t); ok(); };
  s.onerror = () => { clearTimeout(t); no(new Error('load fail')); };
  document.head.appendChild(s);
});

let ready = null;
const loadPdfJs = () => (ready = ready || (async () => {
  for (const [js, workerUrl] of CDNS) {
    try {
      if (window.pdfjsLib && window.pdfjsLib.version !== VER) window.pdfjsLib = undefined;
      if (!window.pdfjsLib) await addScript(js);
      const r = await fetch(workerUrl);
      if (!r.ok || !window.pdfjsLib?.getDocument) throw new Error('worker');
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([await r.text()], { type: 'text/javascript' }));
      return { lib: window.pdfjsLib, worker: new window.pdfjsLib.PDFWorker({ name: 'vp-pdf-import' }) };     // सब PDF के लिए एक ही worker
    } catch (e) { console.warn('[pdfRead]', js, e.message); }
  }
  ready = null;
  throw Object.assign(new Error('PDF पढ़ने वाला हिस्सा load नहीं हुआ — internet देखकर दोबारा चुनें'), { code: 'nolib' });
})());

/** text ऐसा है जो काम का नहीं (बिगड़े font / scan)? */
const useless = (t) => {
  if (t.trim().length < 50) return true;
  if (/invoice|hsn|part|honda|total|gst|customer|vehicle/i.test(t)) return false;
  return (t.match(/[a-zA-Z0-9]/g) || []).length / t.length < 0.25;
};

/** → { text, cells:[{p,x,y,w,s}] } · text न हो (scan) तो null */
export async function readPdf(file) {
  const { lib, worker } = await loadPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  if (!data.length) throw new Error('file ख़ाली है (0 KB)');
  const task = lib.getDocument({ data, worker, verbosity: 0, isEvalSupported: false, cMapUrl: `https://cdn.jsdelivr.net/npm/pdfjs-dist@${VER}/cmaps/`, cMapPacked: true });
  try {
    const pdf = await task.promise, cells = [];
    let text = '';
    for (let p = 1; p <= pdf.numPages; p++) {
      const items = (await (await pdf.getPage(p)).getTextContent()).items;
      text += items.map(i => i.str).join(' ') + '\n';
      const r1 = (v) => Math.round(v * 10) / 10;
      for (const i of items) if (i.str && i.str.trim() && i.transform) cells.push({ p, x: r1(i.transform[4]), y: r1(i.transform[5]), w: r1(i.width || 0), s: i.str });
    }
    return useless(text) ? null : { text, cells };
  } catch (e) {
    throw new Error(e?.name === 'PasswordException' ? 'PDF पर password लगा है' : e?.name === 'InvalidPDFException' ? 'file टूटी हुई है, PDF नहीं खुली' : `PDF नहीं खुली (${e?.message || 'वजह पता नहीं'})`);
  } finally { task.destroy?.(); }
}
