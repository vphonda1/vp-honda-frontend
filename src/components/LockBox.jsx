// ════════════════════════════════════════════════════════════════════════════
// components/LockBox.jsx — 🔓 login का ताला उसी समय हटाना (सिर्फ़ मालिक) 🆕
// ════════════════════════════════════════════════════════════════════════════
// ग्राहक ऐप → "code भेजें" में दोनों (ग्राहक, स्टाफ़), और स्टाफ़ पेज पर सिर्फ़ स्टाफ़ वाला (part="staff": ताला न हो तो कुछ नहीं दिखता).
// server: /api/cust/locks, /api/cust/unlock (backend utils/loginGate.js, utils/accounts.js)
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { visibleInterval } from '../utils/pollControl';
import { C, btn, card, Err } from './EntryKit';
import { small, GOOD, BAD } from './DashKit';
import { nice } from '../utils/msgText';

const mins = ms => (ms < 60000 ? `${Math.ceil(ms / 1000)} सेकंड` : `${Math.ceil(ms / 60000)} मिनट`);
export default function LockBox({ part = '' }) {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState('');
  const load = useCallback(() => apiFetch('/api/cust/locks').then(x => { setD(x); setErr(''); return true; }).catch(e => { setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message); return false; }), []);
  useEffect(() => { load(); return visibleInterval(load, 20000); }, [load]);
  const rows = [...(part === 'staff' ? [] : (d?.cust || []).map(x => ({ ...x, k: x.p, b: { p: x.p }, t: '🏍️ ग्राहक' }))), ...(d?.staff || []).map(x => ({ ...x, k: x.uid, b: { uid: x.uid }, t: '👷 स्टाफ़' }))];
  const open = x => async () => { setBusy(x.k); setErr(''); setOk(''); try { setD(await apiPost('/api/cust/unlock', x.b)); setOk(`✅ ${nice(x.name) || x.p} का ताला हट गया। अब वे तुरंत दोबारा कोशिश कर सकते हैं।`); } catch (e) { setErr(e.message); } setBusy(''); };
  if (part === 'staff' && !rows.length && !ok) return null;
  return <section style={{ ...card, marginBottom: 12, ...(part ? { marginRight: 60 } : {}), ...(rows.length ? { borderLeft: `5px solid ${BAD}` } : {}) }} aria-label="login का ताला">
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginRight: part ? 0 : 56 }}><b style={{ fontSize: 16 }}>{rows.length ? `🔒 ताला लगा है (${rows.length})` : '🔓 login का ताला'}</b>{!rows.length && <button type="button" onClick={load} style={{ ...btn('#fff', C.ink, C.line), padding: '8px 12px' }}>🔄 देखें</button>}</div>
    {!rows.length && d && <p style={{ ...small, margin: '6px 0 0', lineHeight: 1.5 }}>अभी किसी पर ताला नहीं है। लगेगा तो नाम यहाँ दिखेगा और एक बटन से हटेगा।</p>}
    {rows.map(x => <div key={x.k} style={{ borderTop: `1px solid ${C.line}`, padding: '10px 0', marginTop: 8 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ fontSize: 15.5, minWidth: 0, overflowWrap: 'anywhere' }}>{nice(x.name) || 'नाम दर्ज नहीं'}</b><b>{x.p}</b></div><div style={small}>{x.t} · {x.why} · {mins(x.left)} बाक़ी</div><button type="button" disabled={!!busy} onClick={open(x)} style={{ ...btn(C.green), width: '100%', padding: 12, marginTop: 8, fontSize: 15 }}>{busy === x.k ? '⏳…' : '🔓 ताला हटाएँ'}</button></div>)}
    {!!rows.length && <p style={{ ...small, margin: '4px 0 0', lineHeight: 1.5 }}>पहले फ़ोन पर पक्का कर लें कि वही आदमी है। password या code इससे नहीं बदलता।</p>}
    <Err>{err}</Err>{ok && <div role="status" style={{ color: GOOD, fontWeight: 800, fontSize: 14, marginTop: 6 }}>{ok}</div>}
  </section>;
}
