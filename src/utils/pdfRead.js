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

/** PDF खोलो. password लगा हो और ask दिया हो तो पूछो (3 बार). password कहीं सेव नहीं होता, सिर्फ़ इस बार ऐप खुला रहने तक याद */
const known = new Map();
async function openPdf(file, ask) {
  const { lib, worker } = await loadPdfJs(), bytes = new Uint8Array(await file.arrayBuffer()); if (!bytes.length) throw new Error('file ख़ाली है (0 KB)');
  const id = `${file.name}|${file.size}`; let password = known.get(id) || '';
  for (let n = 0; ; n++) {
    const task = lib.getDocument({ data: bytes.slice(0), worker, verbosity: 0, isEvalSupported: false, cMapUrl: `https://cdn.jsdelivr.net/npm/pdfjs-dist@${VER}/cmaps/`, cMapPacked: true, ...(password ? { password } : {}) });
    try { const pdf = await task.promise; if (password) known.set(id, password); return { pdf, task }; } catch (e) { task.destroy?.(); if (e?.name !== 'PasswordException' || !ask || n >= 3) throw e; password = (await ask(file.name, n > 0)) || ''; if (!password) throw e; }
  }
}
const why = e => (e?.name === 'PasswordException' ? 'PDF पर password लगा है' : e?.name === 'InvalidPDFException' ? 'file टूटी हुई है, PDF नहीं खुली' : `PDF नहीं खुली (${e?.message || 'वजह पता नहीं'})`);
/** 🆕 पन्ने JPG में: स्क्रीन पर दिखाने के लिए, या कई काग़ज़ों की एक PDF बनाने के लिए. → { total, pages:[Blob] } */
export async function pdfPages(file, { ask, max = 30, width = 1300, q = 0.85, onStep } = {}) {
  let o; try { o = await openPdf(file, ask); } catch (e) { throw e.code === 'nolib' ? e : new Error(why(e)); }
  try {
    const pages = []; for (let p = 1; p <= Math.min(o.pdf.numPages, max); p++) {
      onStep?.(p, o.pdf.numPages); const pg = await o.pdf.getPage(p), v = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: Math.min(3, width / v.width) }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      await pg.render({ canvasContext: g, viewport: vp }).promise; const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); c.width = 0; c.height = 0; pg.cleanup?.(); if (b) pages.push(b);
    }
    return { total: o.pdf.numPages, pages };
  } finally { o.task.destroy?.(); }
}

/** → { text, cells:[{p,x,y,w,s}] } · text न हो (scan) तो null */
export async function readPdf(file, { ask } = {}) {
  let task = null;
  try {
    const o = await openPdf(file, ask), pdf = o.pdf, cells = []; task = o.task;
    let text = '';
    for (let p = 1; p <= pdf.numPages; p++) {
      const items = (await (await pdf.getPage(p)).getTextContent()).items;
      text += items.map(i => i.str).join(' ') + '\n';
      const r1 = (v) => Math.round(v * 10) / 10;
      for (const i of items) if (i.str && i.str.trim() && i.transform) cells.push({ p, x: r1(i.transform[4]), y: r1(i.transform[5]), w: r1(i.width || 0), s: i.str });
    }
    return useless(text) ? null : { text, cells };
  } catch (e) {
    if (e?.code === 'nolib' || /0 KB/.test(e?.message || '')) throw e; throw new Error(why(e));
  } finally { task?.destroy?.(); }
}
