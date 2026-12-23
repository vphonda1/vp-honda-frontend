// ════════════════════════════════════════════════════════════════════════════
// pdfImportJob.js — 🧾 PDF import पीछे-पीछे चलता रहे 🆕
//
// पहले import इंपोर्ट केंद्र के पन्ने के अंदर चलता था — पन्ना बदला तो गिनती गई, इसलिए बैठकर
// इंतज़ार करना पड़ता था. अब काम यहाँ (पन्नों से अलग) चलता है: कोई भी पेज खोलो, import चलता
// रहता है. नीचे छोटी पट्टी (components/PdfImportPill.jsx) में गिनती दिखती है.
// ⚠️ browser का tab / app ही बंद कर दें तो रुकेगा — तब वही PDF दोबारा चुन लें, जो सेव हो चुके वे दोहरे नहीं बनते.
// ════════════════════════════════════════════════════════════════════════════
let job = { running: false, prog: null, out: null, msg: '', type: 'service', seen: true };
let stopped = false;
const subs = new Set();
const set = (o) => { job = { ...job, ...o }; subs.forEach(f => f()); };

export const getJob = () => job;
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const stopJob = () => { stopped = true; set({ stopping: true }); };
export const markSeen = () => { if (!job.running && !job.seen) set({ seen: true }); };

const guard = (e) => { e.preventDefault(); e.returnValue = ''; };      // बीच में tab बंद करें तो browser पूछे

/** बचा समय (सेकंड) — अब तक की रफ़्तार से */
export const leftSec = (j = job) => {
  const p = j.prog, done = p ? Math.min(p.read, p.saved) : 0, spent = (Date.now() - j.started) / 1000;
  return p && done >= 20 ? Math.max(1, Math.round(spent / done * (p.total - done))) : 0;
};

export async function startJob(files, type) {
  if (job.running) return;
  stopped = false;
  set({ running: true, stopping: false, seen: false, out: null, msg: '', type, started: Date.now(), prog: { read: 0, saved: 0, scan: 0, total: files.length } });
  window.__vpImportBusy = true;
  window.addEventListener('beforeunload', guard);
  window.dispatchEvent(new Event('vp-pdf-job'));                       // App पट्टी दिखाए
  try {
    const { importInvoicePDFs } = await import('./invoicePdfImport');
    const out = await importInvoicePDFs(files, type, (prog) => set({ prog }), () => stopped);
    set({ out, msg: out.message, took: Math.round((Date.now() - job.started) / 1000) });
  } catch (e) { set({ msg: '❌ ' + e.message }); }
  window.removeEventListener('beforeunload', guard);
  window.__vpImportBusy = false;
  set({ running: false, stopping: false });
}
