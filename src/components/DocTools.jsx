// ════════════════════════════════════════════════════════════════════════════
// components/DocTools.jsx — 📁 Document Wallet: काग़ज़ देखना और सारे काग़ज़ों की जाँच 🆕
// ════════════════════════════════════════════════════════════════════════════
// DocView   फ़ोटो / PDF / video. PDF अब फ़ोन पर भी पन्ने-पन्ने दिखती है (Android का browser iframe में PDF नहीं खोलता, ख़ाली दिखता था)
// DocCheck  मालिक: हर काग़ज़ की फ़ाइल सचमुच खुल रही है या नहीं — server POST /api/storage/docs-check (utils/docsCloud.js)
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../utils/apiConfig';

const http = s => /^https?:\/\//i.test(String(s || ''));
/** पुराने record में type नहीं लिखा — फ़ाइल से पहचानो */
export const typeOf = (doc, src) => doc?.fileType || (/^data:application\/pdf|\.pdf($|\?)/i.test(src || '') ? 'pdf' : /^data:video|\/video\/upload\/|\.(mp4|mov)($|\?)/i.test(src || '') ? 'video' : 'image');
/** folder में छोटी फ़ोटो (Cloudinary वाली ही, ~8 KB) */
export const thumbOf = d => (http(d?.fileUrl) && typeOf(d, d.fileUrl) === 'image' && d.fileUrl.includes('/image/upload/') ? d.fileUrl.replace('/image/upload/', '/image/upload/w_240,h_160,c_fill,q_auto,f_auto/') : '');
const pageUrl = (u, p) => (u.includes('/image/upload/') ? u.replace('/image/upload/', `/image/upload/pg_${p},w_1200,c_limit,q_auto,f_jpg/`).replace(/\.pdf($|\?.*$)/i, '.jpg') : '');
const note = { color: '#cbd5e1', fontSize: 14, textAlign: 'center', padding: 24, lineHeight: 1.6 };

function Pdf({ src, pagesOf }) {
  const cloud = http(src) && !!pageUrl(src, 1);
  const [n, setN] = useState(1), [end, setEnd] = useState(false), [local, setLocal] = useState(cloud ? null : 'wait'), [err, setErr] = useState('');
  useEffect(() => {                                                       // Cloudinary पन्ना न बना पाए (raw / पुरानी फ़ाइल) → फ़ोन ख़ुद बनाए
    if (local !== 'wait') return undefined; let on = true, urls = [];
    pagesOf().then(l => { if (!on) return; urls = l.map(b => URL.createObjectURL(b)); setLocal(urls); }).catch(e => on && setErr(e?.message || 'PDF नहीं खुली'));
    return () => { on = false; if (local === null) urls.forEach(u => URL.revokeObjectURL(u)); };
  }, [local]);                                                            // eslint-disable-line react-hooks/exhaustive-deps
  const img = { width: '100%', display: 'block', marginBottom: 6, background: '#fff' };
  if (err) return <p role="alert" style={note}>⚠️ PDF यहाँ नहीं दिख पाई। ऊपर "↗️ खोलें" दबाकर देखें।</p>;
  if (local === 'wait') return <p role="status" style={note}>⏳ PDF के पन्ने बन रहे हैं…</p>;
  if (local) return <div style={{ width: '100%', alignSelf: 'flex-start' }}>{local.map((u, i) => <img key={u} src={u} alt={`पन्ना ${i + 1}`} style={img} />)}</div>;
  return <div style={{ width: '100%', alignSelf: 'flex-start' }}>
    {Array.from({ length: n }, (_, i) => <img key={i} src={pageUrl(src, i + 1)} alt={i + 1 === n && !end ? 'पन्ना आ रहा है…' : `पन्ना ${i + 1}`} style={{ ...img, color: '#334155', minHeight: i + 1 === n && !end ? 60 : 0 }}
      onLoad={() => { if (i + 1 === n && !end && n < 25) setN(n + 1); }} onError={() => { if (i === 0) setLocal('wait'); else { setEnd(true); setN(i); } }} />)}
  </div>;
}

export function DocView({ doc, src, err, pagesOf, retry }) {
  const [bad, setBad] = useState(false), t = typeOf(doc, src);
  useEffect(() => setBad(false), [src]);
  if (err || bad) return <div style={note}><p style={{ margin: '0 0 12px' }}>⚠️ {err || 'यह फ़ाइल नहीं खुली। internet देखें, या फ़ाइल Cloudinary पर नहीं है।'}</p><button type="button" onClick={retry} style={{ background: '#1d4ed8', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 18px', fontWeight: 700, fontSize: 14 }}>🔄 फिर खोलें</button></div>;
  if (!src) return <p role="status" style={note}>⏳ खुल रहा है…</p>;
  if (t === 'pdf') return <Pdf key={src.slice(0, 200)} src={src} pagesOf={pagesOf} />;
  if (t === 'video') return <video src={src} controls onError={() => setBad(true)} style={{ width: '100%', maxHeight: '80vh' }} />;
  return <img src={src} alt={doc.docTypeLabel || 'काग़ज़'} onError={() => setBad(true)} style={{ maxWidth: '100%', maxHeight: '80vh' }} />;
}

/** नई खिड़की में पूरी फ़ाइल (फ़ोटो बड़ी करके देखने, PDF उतारने के लिए) */
export async function openFile(src) {
  if (http(src)) { window.open(src, '_blank', 'noopener'); return; }
  const w = window.open('', '_blank'), u = URL.createObjectURL(await (await fetch(src)).blob()); if (w) w.location.href = u; else window.location.href = u;
}

export function DocCheck({ total, onOpen, onClose }) {
  const [s, setS] = useState({ n: 0, ok: 0, db: 0, bad: [], on: true, err: '' }), go = useRef(true), key = useRef('');
  const run = async () => {
    go.current = true; let miss = 0; setS(x => ({ ...x, on: true, err: '' }));
    while (go.current) {
      try {
        const o = await apiFetch('/api/storage/docs-check', { method: 'POST', body: JSON.stringify({ after: key.current }) }); miss = 0; key.current = o.next || key.current;
        setS(x => ({ ...x, n: x.n + o.n, ok: x.ok + o.ok, db: x.db + o.db, bad: [...x.bad, ...o.bad], fin: !!o.end })); if (o.end) break;
      } catch (e) { if (++miss >= 3) { setS(x => ({ ...x, err: e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं।' : e.message })); break; } await new Promise(r => setTimeout(r, 3000)); }
    }
    setS(x => ({ ...x, on: false }));
  };
  useEffect(() => { run(); return () => { go.current = false; }; }, []);     // eslint-disable-line react-hooks/exhaustive-deps
  const done = !s.on && !s.err && s.fin, box = { background: '#fff', color: '#0f172a', border: `1px solid ${s.bad.length ? '#b45309' : done ? '#15803d' : '#e2e8f0'}`, borderRadius: 12, padding: 14, marginBottom: 12, fontSize: 14, lineHeight: 1.6 };
  return <section style={box}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' }}><b role="status" style={{ fontSize: 15 }}>{s.on ? `🩺 जाँच चल रही है… ${s.n} / ${total}` : s.err ? `⚠️ जाँच रुक गई: ${s.err}` : s.bad.length ? `⚠️ ${s.bad.length} काग़ज़ों की फ़ाइल नहीं खुली` : s.fin ? '✅ सारे काग़ज़ सही हैं' : `⏸️ ${s.n} जाँचे, सब सही`}</b><button type="button" onClick={onClose} aria-label="बंद करें" style={{ background: 'none', border: 'none', color: '#475569', fontSize: 18, padding: '0 6px' }}>✕</button></div>
    {s.on && <div style={{ height: 8, borderRadius: 5, background: '#f1f5f9', margin: '8px 0', overflow: 'hidden' }}><div style={{ height: '100%', width: `${Math.min(100, s.n / Math.max(1, total) * 100)}%`, background: '#3b82f6' }} /></div>}
    <div style={{ color: '#475569' }}>Cloudinary पर खुल रहे {s.ok}{s.db > 0 && <> · अभी database में {s.db}</>}{s.bad.length > 0 && <> · नहीं खुले {s.bad.length}</>}</div>
    {s.bad.length > 0 && <><p style={{ margin: '8px 0 4px' }}>इनकी फ़ाइल दोबारा डालनी होगी। नाम दबाएँ तो ग्राहक का folder खुलेगा।</p><ul style={{ listStyle: 'none', margin: 0, padding: 0, maxHeight: 260, overflowY: 'auto' }}>{s.bad.slice(0, 200).map(b => <li key={b.id}><button type="button" onClick={() => onOpen(b)} style={{ width: '100%', textAlign: 'left', background: 'none', border: 'none', borderTop: '1px solid #e2e8f0', color: '#0f172a', padding: '9px 2px', fontSize: 14 }}><b>{b.name}</b> · {b.label}<span style={{ display: 'block', color: '#b45309', fontSize: 12.5 }}>{b.why}</span></button></li>)}</ul></>}
    {s.on ? <button type="button" onClick={() => { go.current = false; }} style={{ marginTop: 10, background: '#fff', color: '#0f172a', border: '1px solid #e2e8f0', borderRadius: 10, padding: '9px 14px', fontSize: 14 }}>⏸️ रोकें</button> : (s.err || !s.fin) && <button type="button" onClick={run} style={{ marginTop: 10, background: '#1d4ed8', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 14px', fontSize: 14, fontWeight: 700 }}>▶️ आगे जाँचें</button>}
  </section>;
}
