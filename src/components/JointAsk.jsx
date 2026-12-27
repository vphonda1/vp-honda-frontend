// components/JointAsk.jsx — 👥 दो SBI सेविंग खातों में से जॉइंट कौन सा है: एक बार पूछो, फिर हर जगह और CA की सूची में लिखा आए 🆕
import { useState } from 'react';
import { apiPut } from '../utils/apiConfig';
import { C, btn, card } from './EntryKit';
import { BAD, small } from './DashKit';

export default function JointAsk({ d, put }) {
  const sav = d.acs.filter(a => a.k === 'sav'), [busy, setBusy] = useState(false), [err, setErr] = useState(''); if (sav.length < 2 || sav.some(a => a.jt !== undefined)) return null;
  const set = async ids => { setBusy(true); setErr(''); try { let r; for (const a of sav) r = await apiPut(`/api/my-book/account?fy=${d.fy}`, { acc: { ...a, jt: ids.includes(a.id) } }); put(r); } catch (e) { setErr(e.message); } setBusy(false); };
  return <div style={{ ...card, padding: 14, background: '#f5f3ff', borderColor: '#c4b5fd' }}><b style={{ fontSize: 15 }}>👥 दो सेविंग खातों में से जॉइंट कौन सा है?</b><p style={{ ...small, margin: '3px 0 9px' }}>एक बार बता दें, CA की सूची में भी यही लिखा जाएगा।{!sav.some(a => a.l4) && ' फिर उसी नाम के कार्ड में जॉइंट खाते का स्टेटमेंट डालें।'}</p><div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>{[...sav.map(a => [`${a.n}${a.l4 ? ` …${a.l4}` : ''}`, [a.id]]), ['दोनों', sav.map(a => a.id)]].map(([l, ids]) => <button key={l} type="button" disabled={busy} onClick={() => set(ids)} style={{ ...btn('#fff', C.ink, '#c4b5fd'), flex: '1 1 130px', padding: 11 }}>{l}</button>)}</div>{err && <div role="alert" style={{ color: BAD, fontWeight: 700, fontSize: 13.5, marginTop: 7 }}>⚠️ {err}</div>}</div>;
}
