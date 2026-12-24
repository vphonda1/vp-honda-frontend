// ════════════════════════════════════════════════════════════════════════════
// components/MsgLog.jsx — 📜 किसे क्या गया, कब गया, क्यों नहीं गया 🆕   (रिमाइंडर → 📜 भेजे हुए, सिर्फ़ मालिक)
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
import { apiFetch } from '../utils/apiConfig';
import { loadTexts } from '../utils/msgText';
import { C, card, chip, fld, Err } from './EntryKit';
import { small, Grid, Stat, BLUE, ORANGE, GOOD, BAD } from './DashKit';

const WA = '#00b894', CH = { email: ['📧', 'ईमेल', BLUE], sms: ['📱', 'SMS', ORANGE], wa: ['💬', 'WhatsApp', WA] };
export default function MsgLog() {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [ch, setCh] = useState(''), [q, setQ] = useState(''), [T, setT] = useState({}), [pick, setPick] = useState('');
  useEffect(() => { loadTexts().then(x => setT(Object.fromEntries(x.list.map(t => [t.id, t.name])))).catch(() => {}); }, []);
  useEffect(() => { let on = true; apiFetch(`/api/msg/log${ch === 'bad' ? '?bad=1' : ch ? `?ch=${ch}` : ''}`).then(x => on && (setD(x), setErr(''))).catch(e => on && setErr(e.message)); return () => { on = false; }; }, [ch]);
  if (!d) return <><Err>{err}</Err>{!err && <div style={{ ...card, textAlign: 'center', padding: 30, color: C.sub }}>⏳…</div>}</>;
  const now = Date.now() + 330 * 60000, days = Array.from({ length: 30 }, (_, i) => new Date(now - (29 - i) * 864e5).toISOString().slice(0, 10)), at = k => d.days[k] || { email: 0, sms: 0, wa: 0 }, sum = k => days.reduce((s, x) => s + at(x)[k], 0), max = Math.max(1, ...days.map(x => at(x).email + at(x).sms + at(x).wa)), tot = sum('email') + sum('sms') + sum('wa'), s = q.trim().toLowerCase();
  const l = d.list.filter(x => !s || `${x.n} ${x.p} ${x.to} ${T[x.t] || ''}`.toLowerCase().includes(s)), dm = k => `${+k.slice(8)}/${+k.slice(5, 7)}`, p = pick && at(pick);
  return <>
    <div style={{ marginRight: 56 }}><Grid min={100}><Stat l="30 दिन में गए" v={tot} /><Stat l="📧 ईमेल" v={sum('email')} sub="मुफ़्त" tone={BLUE} /><Stat l="📱 SMS" v={sum('sms')} sub={d.sms ? `${d.sms} SMS का पैसा, क़रीब ₹${Math.round(d.sms * .25)}` : ''} tone={ORANGE} /><Stat l="💬 WhatsApp" v={sum('wa')} sub="बटन दबाकर" /></Grid></div>
    {tot > 0 && <section style={card}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}><b style={{ fontSize: 14.5 }}>रोज़ कितने गए</b><span style={small} aria-live="polite">{p ? `${dm(pick)}: ईमेल ${p.email}, SMS ${p.sms}, WhatsApp ${p.wa}` : 'किसी दिन पर दबाएँ'}</span></div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 96, borderBottom: `1px solid ${C.line}` }}>{days.map(k => { const a = at(k), n = a.email + a.sms + a.wa; return <button key={k} type="button" onClick={() => setPick(k)} onMouseEnter={() => setPick(k)} aria-label={`${dm(k)}: ${n}`} style={{ flex: 1, minWidth: 0, height: '100%', padding: 0, border: 'none', background: pick === k ? '#f1f5f9' : 'none', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 2, cursor: 'pointer' }}>{['wa', 'sms', 'email'].map(c => a[c] > 0 && <span key={c} style={{ height: Math.max(3, a[c] / max * 86), background: CH[c][2], borderRadius: 2 }} />)}</button>; })}</div>
      <div style={{ ...small, display: 'flex', justifyContent: 'space-between', marginTop: 3 }}><span>{dm(days[0])}</span><span>{dm(days[14])}</span><span>आज</span></div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 6, fontSize: 13 }}>{Object.entries(CH).map(([k, [, t, c]]) => <span key={k}><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: c, marginRight: 5 }} />{t}</span>)}</div></section>}
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '4px 0 8px' }}>{[['', 'सब'], ['email', '📧 ईमेल'], ['sms', '📱 SMS'], ['wa', '💬 WhatsApp'], ['bad', '❌ नहीं गए']].map(([k, t]) => <button key={k} type="button" aria-pressed={ch === k} onClick={() => setCh(k)} style={chip(ch === k)}>{t}</button>)}</div>
    <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔍 नाम या मोबाइल" aria-label="भेजे हुए में खोजें" style={{ ...fld, marginTop: 0, marginBottom: 8 }} />
    {!l.length && <div style={{ ...card, textAlign: 'center', padding: 24 }}><b>{ch === 'bad' ? 'सब चले गए, कोई अटका नहीं।' : 'अभी कुछ नहीं भेजा।'}</b></div>}
    {l.length > 0 && <section style={card}>{l.map((x, i) => <div key={i} style={{ borderTop: i ? `1px solid ${C.line}` : 'none', padding: '8px 0', display: 'flex', gap: 9 }}><span aria-label={CH[x.ch]?.[1]}>{CH[x.ch]?.[0]}</span><div style={{ flex: 1, minWidth: 0 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{x.n || x.p || x.to}</b><span style={{ ...small, whiteSpace: 'nowrap' }}>{new Date(x.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span></div><div style={{ ...small, overflowWrap: 'anywhere' }}>{[T[x.t] || 'संदेश', x.to || x.p, x.kind === 'auto' ? '⚡ अपने-आप' : x.by].filter(Boolean).join(' · ')}</div>{x.ok === false ? <div style={{ fontSize: 13, fontWeight: 700, color: BAD }}>❌ {x.why || 'नहीं गया'}</div> : x.ok === null ? <div style={{ ...small, fontWeight: 700 }}>⏳ पता नहीं चला, गया या नहीं</div> : <span style={{ ...small, color: GOOD, fontWeight: 700 }}>✅ {x.ch === 'wa' ? 'WhatsApp खोला' : 'गया'}</span>}</div></div>)}</section>}
  </>;
}
