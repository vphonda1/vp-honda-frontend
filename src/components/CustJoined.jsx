// components/CustJoined.jsx — 🆕 जिन ग्राहकों ने ऐप में ख़ुद अपनी गाड़ी की जानकारी भरी ("ग्राहक ऐप" पन्ना → नए ग्राहक). server: /api/cust/joined
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { Err, C, btn, card, fld, fmt } from './EntryKit';
import { small, GOOD, BAD } from './DashKit';
import { nice } from '../utils/msgText';
import { wa } from './InviteSheet';

const act = { ...btn('#fff', C.ink, C.line), padding: '9px 12px', fontSize: 13.5, textDecoration: 'none' }, ST = { bill: ['✅ bill से जुड़ गया', GOOD], match: ['⚠️ गाड़ी मिलती है, मोबाइल अलग है', BAD], wait: ['⏳ सर्विस bill चढ़ते ही अपने-आप जुड़ेगा', '#b45309'] };
export default function CustJoined() {
  const nav = useNavigate(), [d, setD] = useState(null), [err, setErr] = useState(''), [q, setQ] = useState(''), [busy, setBusy] = useState('');
  useEffect(() => { apiFetch('/api/cust/joined').then(x => setD(x.rows || [])).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं।' : e.message)); }, []);
  const join = async (x, c, on) => { if (on && !window.confirm(`${c.reg} की जानकारी ${nice(x.n)} (${x.p}) के ऐप में दिखने लगेगी। पक्का यही मालिक हैं?`)) return; setBusy(x.p + c.reg); setErr(''); try { setD((await apiPost('/api/cust/joined', { p: x.p, reg: c.reg, on })).rows); } catch (e) { setErr(e.message); } setBusy(''); };
  if (!d) return <><Err>{err}</Err>{!err && <div style={{ ...card, textAlign: 'center', padding: 24 }}>⏳ आ रहा है…</div>}</>;
  const s = q.trim().toLowerCase(), l = d.filter(x => !s || `${x.n} ${x.p} ${x.cars.map(c => `${c.reg} ${c.model}`).join(' ')}`.toLowerCase().includes(s));
  return <><Err>{err}</Err><p style={{ ...small, margin: '0 0 8px', lineHeight: 1.55 }}>QR या link से आए ग्राहक ने जो ख़ुद भरा। सर्विस फ़ॉर्म और जॉब कार्ड में इनका नाम, मोबाइल या गाड़ी नंबर खोजेंगे तो यही जानकारी अपने-आप भर जाएगी।</p>
    {d.length > 5 && <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 नाम, मोबाइल या गाड़ी नंबर" aria-label="खोजें" style={{ ...fld, marginTop: 0, marginBottom: 8 }} />}
    {!l.length && <section style={{ ...card, textAlign: 'center', padding: 24 }}><b>{d.length ? 'कोई नहीं मिला।' : 'अभी किसी ने फ़ॉर्म नहीं भरा।'}</b>{!d.length && <p style={{ ...small, margin: '6px 0 0' }}>ऊपर "📱 QR" दिखाएँ: ग्राहक scan करके ऐप रखेगा और अपनी गाड़ी लिखेगा।</p>}</section>}
    {l.slice(0, 200).map(x => <section key={x.p} style={{ ...card, marginBottom: 8, opacity: x.on ? 1 : .6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ fontSize: 16 }}>{nice(x.n)}</b><b>{x.p}</b></div><div style={small}>{[x.want === 'new' ? '🏍️ नई गाड़ी लेनी है' : '', x.addr, `${fmt(String(x.at).slice(0, 10))} को भरा`, x.bell ? '🔔 सूचना चालू' : '🔕 सूचना बंद'].filter(Boolean).join(' · ')}</div>
      {x.cars.map((c, i) => <div key={i} style={{ borderTop: `1px solid ${C.line}`, marginTop: 9, paddingTop: 9 }}><b>{[c.model, c.reg || 'नंबर अभी नहीं'].filter(Boolean).join(' · ')}</b><div style={small}>{[c.color, c.km > 0 && `${c.km.toLocaleString('en-IN')} KM`, c.ch && `चेसिस ${c.ch}`, c.eng && `इंजन ${c.eng}`, c.buy && `${fmt(c.buy)} को ली`, c.from].filter(Boolean).join(' · ')}</div>
        <div style={{ fontWeight: 800, fontSize: 13.5, color: ST[c.st][1], marginTop: 3 }}>{ST[c.st][0]}{c.next && c.st === 'bill' ? ` · अगली सर्विस ${fmt(c.next)}` : ''}</div>
        {c.st === 'match' && <p style={{ ...small, margin: '3px 0 0', lineHeight: 1.5 }}>हमारे यहाँ यह गाड़ी {c.who.n || 'किसी और'} के नाम है, मोबाइल …{c.who.e || '????'}। वही आदमी या परिवार का हो तो जोड़ दें।</p>}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7 }}>{c.can && <button type="button" disabled={!!busy} onClick={() => join(x, c, true)} style={{ ...btn(C.green), padding: '9px 12px', fontSize: 13.5 }}>{busy === x.p + c.reg ? '⏳…' : '🔗 यही ग्राहक है, जोड़ें'}</button>}{c.linked && <button type="button" disabled={!!busy} onClick={() => join(x, c, false)} style={{ ...act, color: BAD }}>जोड़ हटाएँ</button>}{c.to && <button type="button" onClick={() => nav(c.to)} style={act}>👤 पूरा पन्ना</button>}</div></div>)}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 9 }}><a href={`tel:${x.p}`} style={{ ...act, color: GOOD }}>📞 Call</a><a href={wa(x.p, `नमस्ते ${nice(x.n)} जी, V P HONDA से।`)} target="_blank" rel="noreferrer" style={act}>💬 WhatsApp</a>{x.want !== 'new' && <button type="button" onClick={() => nav('/service-form')} style={act}>🔧 सर्विस फ़ॉर्म</button>}</div></section>)}
  </>;
}
