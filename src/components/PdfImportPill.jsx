// 🧾 PDF import की छोटी पट्टी — किसी भी पेज पर दिखे, दबाने पर इंपोर्ट केंद्र 🆕  (काम: utils/pdfImportJob.js)
import { useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getJob, subscribe, leftSec, markSeen } from '../utils/pdfImportJob';

export default function PdfImportPill() {
  const j = useSyncExternalStore(subscribe, getJob), nav = useNavigate(), { pathname } = useLocation();
  if (pathname === '/data-import' || (!j.running && j.seen)) return null;
  const p = j.prog || { read: 0, saved: 0, total: 0 }, left = leftSec(j), pc = p.total ? (p.read + p.saved) / p.total * 50 : 0;
  return (
    <div role="status" className="bottom-20 lg:bottom-4" style={{ position: 'fixed', left: 12, zIndex: 60, width: 'min(270px, calc(100vw - 100px))', background: '#0f172a', color: '#fff', border: '1px solid #334155', borderRadius: 13, boxShadow: '0 8px 28px rgba(0,0,0,.4)', overflow: 'hidden', display: 'flex' }}>
      <button onClick={() => nav('/data-import')} style={{ flex: 1, minWidth: 0, background: 'none', border: 'none', color: 'inherit', textAlign: 'left', padding: '9px 12px', cursor: 'pointer' }}>
        <b style={{ fontSize: 13 }}>{j.running ? `🧾 bill import ${p.saved}/${p.total}` : '🧾 bill import पूरा'}</b>
        <span style={{ display: 'block', fontSize: 11.5, color: '#cbd5e1', marginTop: 2 }}>{j.running ? (left ? `लगभग ${left > 90 ? `${Math.round(left / 60)} मिनट` : `${left} सेकंड`} और` : 'चल रहा है, आप अपना काम करते रहें') : j.msg}</span>
        {j.running && <span style={{ display: 'block', height: 4, background: '#334155', borderRadius: 3, marginTop: 6 }}><span style={{ display: 'block', height: 4, width: `${pc}%`, background: '#22c55e', borderRadius: 3 }} /></span>}
      </button>
      {!j.running && <button onClick={markSeen} aria-label="पट्टी हटाएँ" style={{ background: 'none', border: 'none', color: '#94a3b8', padding: '0 12px', cursor: 'pointer', fontSize: 15 }}>✕</button>}
    </div>
  );
}
