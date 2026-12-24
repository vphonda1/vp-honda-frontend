// ════════════════════════════════════════════════════════════════════════════
// components/MsgOne.jsx — ✉️ एक ग्राहक को संदेश: WhatsApp, ईमेल या SMS 🆕
// ════════════════════════════════════════════════════════════════════════════
// रिमाइंडर के कार्ड, नंबरों की सूची और ग्राहक के पन्ने से खुलता है. who = { p, n, e, veh, reg, stop }, start = { t, v, k }
// स्टाफ़ तैयार संदेश ही भेजता है; मालिक ईमेल और WhatsApp के शब्द बदल सकते हैं. SMS में हमेशा DLT वाला ही जाता है.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useMemo, useRef, useState } from 'react';
import { apiPost } from '../utils/apiConfig';
import { loadTexts, fill, varsOf, slots, nk, waUrl, nice, carOf, smsParts } from '../utils/msgText';
import { C, btn, fld, F, Err, newId } from './EntryKit';
import { small } from './DashKit';
import BottomSheet from './BottomSheet';

const AUTO = ['नाम', 'गाड़ी', 'नंबर', 'सर्विस', 'ग्राहक', 'रिश्ता'].map(nk), DAY = nk('तारीख़');
export default function MsgOne({ who, start = {}, close, done }) {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [t, setT] = useState(start.t || ''), [v, setV] = useState(() => ({ 'नाम': nice(who.n), 'गाड़ी': carOf(who.veh), 'नंबर': who.reg || '', ...(start.v || {}) })), [mail, setMail] = useState(who.e || ''), [own, setOwn] = useState(null), [busy, setBusy] = useState(''), [ok, setOk] = useState(''), id = useRef(newId());
  useEffect(() => { loadTexts().then(x => { setD(x); setT(a => a || 'after'); }).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)); }, []);
  const T = d?.list.find(x => x.id === t), all = useMemo(() => varsOf(v), [v]), text = own ?? (T ? fill(T.text, all) : ''), need = T ? slots(`${T.text}\n${T.subj}`).filter(s => !AUTO.includes(s)) : [], sms = T?.sms ? fill(T.sms, all) : '', key = start.k && t === start.t ? start.k : '';
  const real = k => Object.keys(v).find(z => nk(z) === k) || k, get = k => (k === DAY ? v.d || '' : v[real(k)] ?? ''), set = (k, x) => { setV(o => ({ ...o, ...(k === DAY ? { d: x } : { [real(k)]: x }) })); setOwn(null); };
  const send = ch => async () => {
    setErr(''); setOk(''); if (ch === 'email' && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(mail.trim())) return setErr('पहले ग्राहक का ईमेल भरें।');
    if (who.stop && ch !== 'wa' && !window.confirm('इन्होंने संदेश के लिए मना किया है। फिर भी भेजें?')) return undefined;
    setBusy(ch); try { const x = await apiPost('/api/msg/one', { p: who.p, n: who.n, e: ch === 'email' ? mail.trim() : '', t, ch, v, k: key, id: id.current, ...(own !== null && ch === 'email' ? { text: own, subj: T ? fill(T.subj, all) : '' } : {}) }); if (ch !== 'wa') { setOk(`✅ ${ch === 'email' ? `ईमेल ${x.to} पर` : `SMS ${x.to} पर`} चला गया`); id.current = newId(); } done?.(ch); } catch (e) { if (ch !== 'wa') setErr(e.message); } setBusy(''); return undefined;
  };
  return (
    <BottomSheet title={`✉️ ${nice(who.n) || who.p}`} close={close}>
      <div style={{ ...small, marginTop: -6, marginBottom: 8 }}>{[who.p, carOf(who.veh), who.reg].filter(Boolean).join(' · ')}</div>
      <Err>{err}</Err>{!d && !err && <p style={{ textAlign: 'center', padding: 20, color: C.sub }}>⏳ संदेश आ रहे हैं…</p>}
      {d && <>
        <label style={{ fontSize: 13, fontWeight: 800, display: 'block', marginBottom: 9 }}>कौन सा संदेश<select value={t} onChange={e => { setT(e.target.value); setOwn(null); }} style={fld}>{d.list.map(x => <option key={x.id} value={x.id}>{x.i} {x.name}</option>)}</select></label>
        {need.map(k => (k === DAY ? <F key={k} l="तारीख़" type="date" v={get(k)} set={x => set(k, x)} /> : <F key={k} l={real(k)} v={get(k)} set={x => set(k, x)} placeholder={{ [nk('ऑफ़र')]: 'ख़ाली छोड़ें तो यह पंक्ति नहीं जाएगी', [nk('बात')]: 'जैसे: आधार की फ़ोटो' }[k] || ''} />))}
        <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 3 }}>यही जाएगा</div>
        <textarea aria-label="संदेश" value={text} onChange={e => setOwn(e.target.value)} readOnly={!d.owner} rows={Math.min(12, Math.max(5, text.split('\n').length + 1))} style={{ ...fld, marginTop: 0, lineHeight: 1.5, background: d.owner ? '#fff' : C.soft }} />
        <a href={waUrl(who.p, text)} target="_blank" rel="noreferrer" onClick={send('wa')} style={{ ...btn('#128C7E'), display: 'block', textAlign: 'center', textDecoration: 'none', padding: 13, fontSize: 16, margin: '10px 0' }}>💬 WhatsApp पर भेजें</a>
        <div style={{ borderTop: `1px solid ${C.line}`, paddingTop: 10 }}>
          <F l="ईमेल" type="email" inputMode="email" autoCapitalize="none" v={mail} set={x => setMail(x.trim())} placeholder="ram@gmail.com" hint={who.e ? '' : mail ? 'भेजते ही यह ईमेल ग्राहक के नाम पर सेव हो जाएगा' : ''} />
          <button type="button" disabled={!!busy || !d.email} onClick={send('email')} style={{ ...btn(d.email ? C.blue : '#94a3b8'), width: '100%', padding: 12, fontSize: 15 }}>{busy === 'email' ? '⏳ जा रहा है…' : '📧 ईमेल भेजें (मुफ़्त)'}</button>
          {!d.email && <div style={{ ...small, marginTop: 4 }}>ईमेल का रास्ता अभी चालू नहीं है (Render में Brevo की key)।</div>}
        </div>
        <div style={{ borderTop: `1px solid ${C.line}`, paddingTop: 10, marginTop: 10 }}>
          {sms && <div style={{ ...small, marginBottom: 6 }}>📱 SMS में: “{sms}”</div>}
          <button type="button" disabled={!!busy || !d.sms || !T?.dlt} onClick={send('sms')} style={{ ...btn(d.sms && T?.dlt ? C.ink : '#94a3b8'), width: '100%', padding: 12, fontSize: 15 }}>{busy === 'sms' ? '⏳ जा रहा है…' : `📱 SMS भेजें${d.sms && T?.dlt ? ` (${smsParts(sms)} SMS)` : ''}`}</button>
          {(!d.sms || !T?.dlt) && <div style={{ ...small, marginTop: 4 }}>{d.sms ? 'इस संदेश का DLT ID नहीं भरा है।' : 'SMS अभी चालू नहीं है। DLT पूरा होते ही चलेगा।'}</div>}
        </div>
        {ok && <div role="status" style={{ background: '#f0fdf4', color: '#166534', borderRadius: 10, padding: 10, fontWeight: 800, marginTop: 10 }}>{ok}</div>}
      </>}
    </BottomSheet>
  );
}
