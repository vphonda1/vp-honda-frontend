// components/OutsideCars.jsx — 🆕 🔧 बाहर की गाड़ियाँ: हमारे यहाँ से नहीं बिकीं, पर सर्विस पर आती हैं (ग्राहक पेज का एक हिस्सा)
// पहले इनके लिए तीन अलग पेज थे (New Customers, Service Customers, Add Service Customer) और तीनों में पूरी सूची नहीं दिखती थी.
// नई गाड़ी जोड़नी नहीं पड़ती: सर्विस फ़ॉर्म या जॉब कार्ड में भरते ही यहाँ आ जाती है. server: GET /api/home/outside
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../utils/apiConfig';
import { C, btn, card, chip, fld, fmt, small, n0, Grid, Stat, tel, GOOD, BAD } from './DashKit';

export default function OutsideCars() {
  const nav = useNavigate(), [d, setD] = useState(null), [err, setErr] = useState(''), [q, setQ] = useState(''), [f, setF] = useState(''), [n, setN] = useState(20);
  useEffect(() => { apiFetch('/api/home/outside').then(setD).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)); }, []);
  const list = useMemo(() => { const t = q.trim().toLowerCase(), k = t.replace(/[^a-z0-9]/g, ''); return (d?.rows || []).filter(r => (!f || (f === 'due' ? r.next && r.next < d.today : r.n >= 2)) && (!t || r.name.toLowerCase().includes(t) || (k.length > 2 && `${r.ph} ${r.reg} ${r.m}`.toLowerCase().replace(/[^a-z0-9]/g, '').includes(k)))); }, [d, q, f]);
  const act = { ...btn('#fff', C.ink, C.line), padding: '8px 10px', fontSize: 13 };
  if (err) return <section style={{ ...card, color: BAD, fontWeight: 800 }}>⚠️ {err}</section>;
  if (!d) return <section style={{ ...card, textAlign: 'center', padding: 24, color: C.sub }}>⏳ आ रहा है…</section>;
  return (
    <>
      <Grid min={100}><Stat l="गाड़ियाँ" v={n0(d.rows.length)} /><Stat l="कुल सर्विस" v={n0(d.visits)} /><Stat l="6 महीने में आईं" v={n0(d.six)} /></Grid>
      <input value={q} onChange={e => { setQ(e.target.value); setN(20); }} placeholder="🔎 नाम, फ़ोन या गाड़ी नंबर" aria-label="बाहर की गाड़ी खोजें" style={{ ...fld, marginTop: 0, marginBottom: 8 }} />
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8, alignItems: 'center' }}>{[['', 'सब'], ['due', '⏰ सर्विस का समय निकला'], ['more', '🔁 2 या ज़्यादा बार आईं']].map(([k, l]) => <button key={k} type="button" aria-pressed={f === k} onClick={() => { setF(k); setN(20); }} style={chip(f === k)}>{l}</button>)}<span style={small}>{n0(list.length)} गाड़ियाँ</span></div>
      {!list.length && <section style={{ ...card, textAlign: 'center', padding: 24 }}><b>{q ? `"${q}" से कोई गाड़ी नहीं मिली` : 'यहाँ कोई गाड़ी नहीं'}</b></section>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,310px),1fr))', gap: 8 }}>
        {list.slice(0, n).map(r => { const p = tel(r.ph), late = r.next && r.next < d.today; return (
          <article key={r.id} style={{ ...card, margin: 0 }}>
            <button type="button" onClick={() => nav(`/customer-profile/${encodeURIComponent(r.id)}`)} style={{ display: 'flex', width: '100%', justifyContent: 'space-between', gap: 8, background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', font: 'inherit', color: C.ink }}><span style={{ minWidth: 0 }}><b style={{ fontSize: 15.5, overflowWrap: 'anywhere' }}>{r.name}</b><span style={{ ...small, display: 'block' }}>{[r.m, r.reg || 'नंबर नहीं'].filter(Boolean).join(' · ')}</span></span><span style={{ textAlign: 'center' }}><b style={{ fontSize: 19 }}>{r.n}</b><span style={{ ...small, display: 'block', fontSize: 11.5 }}>सर्विस</span></span></button>
            <div style={{ fontSize: 13, margin: '4px 0 8px' }}>{r.last ? `आख़िरी ${fmt(r.last)}${r.km ? ` · ${n0(r.km)} KM` : ''}` : 'अभी सर्विस दर्ज नहीं'}{r.next && <> · <b style={{ color: late ? BAD : C.ink }}>अगली {fmt(r.next)}</b></>}</div>
            {p && <div style={{ display: 'flex', gap: 6 }}><a href={`tel:${p}`} style={{ ...act, textDecoration: 'none', color: GOOD }}>📞 {p}</a><a href={`https://wa.me/91${p}`} target="_blank" rel="noreferrer" aria-label={`${r.name} को WhatsApp`} style={{ ...act, textDecoration: 'none' }}>💬</a></div>}
          </article>); })}
      </div>
      {list.length > n && <button type="button" onClick={() => setN(n + 40)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', padding: 13, marginTop: 8 }}>और दिखाएँ ({n0(list.length - n)} बाक़ी)</button>}
    </>
  );
}
