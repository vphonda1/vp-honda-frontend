// ════════════════════════════════════════════════════════════════════════════
// components/SuranaNote.jsx — 🤝 "सुराना से क्या नहीं मिला", उसी पेज पर जहाँ उसकी जगह है 🆕   (सिर्फ़ मालिक)
// ════════════════════════════════════════════════════════════════════════════
// Parts, Accessories, गाड़ी स्टॉक… हर पेज अपनी वाली entries दिखाता है: bill नंबर, क्या हुआ, क्या करना है, और वहीं से PDF.
// सूची सर्वर से (GET /api/surana/open, backend utils/suranaLinks.js); मिलान सुराना पोर्टल या इंपोर्ट केंद्र पर बनता है.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../utils/apiConfig';
import { isOwner } from '../utils/owner';
import { C, btn, card, small, fmt, GOOD, BAD } from './DashKit';

const act = { ...btn('#fff', C.ink, C.line), padding: '8px 11px', fontSize: 13 }, inr = v => `₹${Math.abs(Number(v) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
/** एक entry: नंबर सबसे ऊपर, ताकि bill सामने रखकर मिलाया जा सके */
export function SuranaRow({ r }) {
  const sur = r.who === 'sur';
  return (
    <div style={{ borderTop: `1px solid ${C.line}`, padding: '9px 0', fontSize: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{r.nos.length > 2 ? `${r.nos.length} ${r.what}` : r.nos.length ? `${r.what} ${r.nos.join(', ')}` : r.t}</b>{Math.abs(r.v) > 0 && <b style={{ color: r.lv === 'ask' ? '#b45309' : BAD, whiteSpace: 'nowrap' }}>{inr(r.v)}</b>}</div>
      <div style={small}>{[r.d && fmt(r.d), r.nos.length ? r.t : '', r.lv === 'ask' ? '🔍 पक्का नहीं' : '❌ पक्की गड़बड़ी'].filter(Boolean).join(' · ')}</div>
      <div style={{ fontSize: 13.5, lineHeight: 1.5, marginTop: 3 }}>{r.why}</div>
      <div style={{ fontSize: 13.5, lineHeight: 1.5, marginTop: 4, background: sur ? '#eff6ff' : '#f0fdf4', borderRadius: 9, padding: '6px 9px' }}><b>{sur ? '☎️ सुराना:' : '✍️ आप:'}</b> {r.todo}{r.at && <span style={{ display: 'block', color: C.sub, fontSize: 12.5 }}>Statement में: {r.at}</span>}</div>
      {r.nos.length > 2 && <details style={{ marginTop: 4 }}><summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 800, color: C.blue }}>सब नंबर देखें</summary><div style={{ fontSize: 13, overflowWrap: 'anywhere' }}>{r.nos.join(', ')}</div></details>}
      {r.told && <div style={{ fontSize: 12.5, fontWeight: 800, color: C.blue, marginTop: 3 }}>☎️ {fmt(r.told)} को बता दिया</div>}
    </div>);
}

export default function SuranaNote({ dept, name, tab }) {
  const own = isOwner(), nav = useNavigate(), [d, setD] = useState(null), [on, setOn] = useState(false), [n, setN] = useState(6), [msg, setMsg] = useState('');
  useEffect(() => { if (!own) return undefined; let live = true; apiFetch(`/api/surana/open?dept=${dept}`).then(x => live && setD(x)).catch(() => {}); return () => { live = false; }; }, [own, dept]);
  if (!own || !d?.has) return null;
  const l = d.list.slice().sort((a, b) => (a.lv === 'ask') - (b.lv === 'ask') || Math.abs(b.v) - Math.abs(a.v)), sur = l.filter(r => r.who === 'sur'), me = l.filter(r => r.who !== 'sur'), till = `Statement ${fmt(d.z)} तक`;
  const pdf = async (rows, to) => { setMsg('⏳ PDF बन रही है…'); try { setMsg(await (await import('../utils/suranaDoc')).sharePdf(d.head, rows, name, to)); } catch (e) { setMsg(`⚠️ ${e.message}`); } };
  if (!l.length) return <div style={{ ...card, background: '#f0fdf4', borderColor: '#bbf7d0', color: '#166534', fontSize: 13.5, fontWeight: 800, padding: '9px 12px' }}>✅ {name}: सुराना से सब मिलता है <span style={{ fontWeight: 600 }}>({till})</span></div>;
  return (
    <section style={{ ...card, borderLeft: `4px solid ${l.some(r => r.lv === 'sure') ? BAD : '#b45309'}` }}>
      <button type="button" aria-expanded={on} onClick={() => setOn(!on)} style={{ display: 'flex', gap: 8, alignItems: 'center', width: '100%', background: 'none', border: 'none', padding: 0, font: 'inherit', color: C.ink, textAlign: 'left', cursor: 'pointer' }}><span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 15 }}>🤝 सुराना से नहीं मिला: {l.length}</b><span style={{ ...small, display: 'block' }}>{[sur.length && `${sur.length} सुराना ठीक करे`, me.length && `${me.length} आपको ठीक करने हैं`, till].filter(Boolean).join(' · ')}</span></span><b style={{ color: C.blue }}>{on ? '▴' : '▾'}</b></button>
      {on && <>
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', margin: '9px 0 4px' }}>{sur.length > 0 && <button type="button" onClick={() => pdf(sur, 'sur')} style={{ ...btn(GOOD), padding: '8px 11px', fontSize: 13 }}>📄 सुराना के लिए PDF ({sur.length})</button>}{me.length > 0 && <button type="button" onClick={() => pdf(me, 'me')} style={act}>📄 अपने लिए PDF ({me.length})</button>}<button type="button" onClick={() => nav(`/surana?tab=${tab || String(dept).split(',')[0]}`)} style={act}>पोर्टल में खोलें ›</button></div>
        {msg && <div role="status" style={{ ...small, fontWeight: 800 }}>{msg}</div>}
        {l.slice(0, n).map(r => <SuranaRow key={r.k} r={r} />)}
        {l.length > n && <button type="button" onClick={() => setN(n + 20)} style={{ ...act, width: '100%', marginTop: 6 }}>और {l.length - n} दिखाएँ</button>}
      </>}
    </section>);
}
