// GatePassPage.jsx — 🚪 सारे गेट पास की table 🆕   (route: /gate-pass)   data: /api/gate-pass
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, apiPut } from '../utils/apiConfig';
import { isOwner } from '../utils/owner';
import { C, Page, btn, card, fld } from '../components/EntryKit';
import BottomSheet from '../components/BottomSheet';
import GatePass, { at } from '../components/GatePass';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप
const ST = { issued: ['गाड़ी दुकान में', '#b45309'], delivered: ['दे दी', '#166534'], cancelled: ['रद्द', '#64748b'] };
const td = { borderBottom: `1px solid ${C.line}`, padding: '9px 8px', textAlign: 'left', verticalAlign: 'top', whiteSpace: 'nowrap' };

function MailTo() {
  const [d, setD] = useState(null), [msg, setMsg] = useState('');
  const open = e => { if (e.currentTarget.open && !d) apiFetch('/api/gate-pass/mail-to').then(setD).catch(x => setMsg(`⚠️ ${x.message}`)); };
  const flip = async id => { const staff = d.staff.map(s => (s.id === id ? { ...s, on: !s.on } : s)); setD({ ...d, staff }); try { await apiPut('/api/gate-pass/mail-to', { ids: staff.filter(s => s.on).map(s => s.id) }); setMsg('✅ सेव हुआ'); } catch (x) { setMsg(`⚠️ ${x.message}`); } };
  return <details style={card} onToggle={open}><summary style={{ fontWeight: 800, cursor: 'pointer', fontSize: 14.5 }}>📧 ईमेल किन-किन को जाए</summary>
    {d && <div style={{ marginTop: 8, fontSize: 14 }}><div style={{ padding: '6px 0' }}>✅ मालिक: {d.owner || 'ईमेल नहीं भरा'}</div>{d.staff.map(s => <label key={s.id} style={{ display: 'flex', gap: 9, padding: '7px 0', borderTop: `1px dashed ${C.line}`, alignItems: 'center' }}><input type="checkbox" checked={s.on} onChange={() => flip(s.id)} style={{ width: 20, height: 20 }} /><span><b>{s.name}</b><br /><span style={{ color: s.email ? C.sub : '#b91c1c', fontSize: 13 }}>{s.email || 'ईमेल नहीं भरा, Staff पेज पर भरें'}</span></span></label>)}</div>}
    {msg && <div role="status" style={{ fontSize: 13, fontWeight: 700 }}>{msg}</div>}</details>;
}
export default function GatePassPage() {
  const [d, setD] = useState(null), [q, setQ] = useState(''), [err, setErr] = useState(''), [open, setOpen] = useState('');
  const load = useCallback(() => apiFetch(`/api/gate-pass?q=${encodeURIComponent(q.trim())}`).then(r => { setD(r); setErr(''); }).catch(e => setErr(e.message)), [q]);
  useEffect(() => { const t = setTimeout(load, q ? 350 : 0); return () => clearTimeout(t); }, [load, q]);
  useFresh(load);
  return <Page icon="🚪" title="गेट पास" sub="कौन सी गाड़ी किसने, कब और किसको दी" color={C.red} max={1100}>
    {d && <div style={{ ...card, fontSize: 14.5 }}>कुल <b>{d.total}</b> गेट पास, <b style={{ color: C.amber }}>{d.waiting}</b> गाड़ियाँ अभी दुकान में</div>}
    <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔍 नाम, मोबाइल, चेसिस, GP नंबर" aria-label="गेट पास खोजें" style={{ ...fld, marginTop: 0, marginBottom: 10 }} />
    {err && <div role="alert" style={{ ...card, color: '#b91c1c', fontWeight: 700 }}>⚠️ {err} <button type="button" onClick={load} style={btn('#fff', C.ink, C.line)}>फिर करें</button></div>}
    {d && <div style={{ ...card, padding: 0, overflowX: 'auto' }}><table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 13.5 }}><thead><tr style={{ background: C.soft }}>{['GP', 'ग्राहक', 'गाड़ी किसने दी', 'तारीख़, समय', 'गाड़ी', 'किसको दी', 'पास किसने बनाया'].map(h => <th key={h} style={{ ...td, fontSize: 12.5 }}>{h}</th>)}</tr></thead>
      <tbody>{d.list.map(g => <tr key={g.id} onClick={() => setOpen(g.saleId)} style={{ cursor: 'pointer' }}>
        <td style={td}><button type="button" onClick={() => setOpen(g.saleId)} style={{ border: 0, background: 'none', color: C.blue, fontWeight: 800, padding: 0, cursor: 'pointer', fontSize: 13.5 }}>{g.no}</button></td><td style={td}><b>{g.name}</b><br />{g.phone}</td><td style={{ ...td, color: ST[g.status]?.[1], fontWeight: 800 }}>{ST[g.status]?.[0]}{g.givenBy && <><br /><span style={{ color: C.ink }}>{g.givenBy}</span></>}</td><td style={td}>{at(g.givenAt).split(', ').map(x => <div key={x}>{x}</div>)}</td><td style={td}>{g.model}<br />{g.color} …{String(g.chassisNo).slice(-6)}</td><td style={td}>{g.toName}{g.toRel && g.toRel !== 'ख़ुद' ? ` (${g.toRel})` : ''}</td><td style={td}>{g.issuedBy}<br />{at(g.issuedAt)}</td></tr>)}</tbody></table>
      {!d.list.length && <div style={{ padding: 16, color: C.sub, fontSize: 14 }}>{q ? 'कुछ नहीं मिला।' : 'अभी कोई गेट पास नहीं। नई बिक्री सेव होने पर यहाँ आएगा।'}</div>}</div>}
    {isOwner() && <MailTo />}
    {open && <BottomSheet title="🚪 गेट पास" close={() => { setOpen(''); load(); }}><GatePass saleId={open} /></BottomSheet>}
  </Page>;
}
