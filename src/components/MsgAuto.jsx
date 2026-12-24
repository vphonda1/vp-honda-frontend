// ════════════════════════════════════════════════════════════════════════════
// components/MsgAuto.jsx — ⚡ अपने-आप जाने वाले संदेश: चालू / बंद, आज की सूची, त्योहार, ईमेल-SMS का रास्ता 🆕
// ════════════════════════════════════════════════════════════════════════════
// रिमाइंडर → ⚡ अपने-आप (सिर्फ़ मालिक). शुरू में सब बंद है. भेजने के नियम backend utils/msgEngine.js में.
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch, apiPost, apiPut } from '../utils/apiConfig';
import { fill, varsOf, waUrl } from '../utils/msgText';
import { longDay } from '../utils/reminderText';
import { C, btn, card, chip, fld, F, Err, linkBtn, today } from './EntryKit';
import { small, GOOD, BAD } from './DashKit';
import BottomSheet from './BottomSheet';
import { Rich } from './MsgTabs';

const act = { ...btn('#fff', C.ink, C.line), padding: '8px 11px', fontSize: 13.5, textDecoration: 'none' };
const ICON = { thanks: '🏍️', svc: '🔧', after: '⭐', ins: '🛡️', due: '💳', paid: '🙏', reg: '🚗', book: '📅', quote: '📋', visit: '👤', bday: '🎂', nom: '🎈' };
const H = { fontSize: 15.5, fontWeight: 900, margin: '14px 0 6px' }, CH = [['auto', 'ईमेल, नहीं तो SMS'], ['email', 'सिर्फ़ ईमेल'], ['sms', 'सिर्फ़ SMS'], ['both', 'दोनों']], WHO = [['sale', 'गाड़ी ली'], ['svc', 'सर्विस कराई'], ['quote', 'Quotation'], ['visit', 'Showroom'], ['all', 'सब']];
export function Switch({ on, set, label, busy }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={busy} onClick={() => set(!on)} style={{ width: 54, height: 32, borderRadius: 20, border: 'none', background: on ? GOOD : '#94a3b8', position: 'relative', cursor: 'pointer', flexShrink: 0, transition: 'background .15s' }}><span style={{ position: 'absolute', top: 3, left: on ? 25 : 3, width: 26, height: 26, borderRadius: '50%', background: '#fff', transition: 'left .15s' }} /></button>;
}
const goneIn = (x, on, open) => (x.st === 'sent' ? [`✅ ${{ email: 'ईमेल', sms: 'SMS', wa: 'WhatsApp' }[x.via] || ''} से गया`, GOOD] : x.st === 'no' ? ['✋ आपने रोका', C.sub] : x.st === 'stop' ? ['🚫 ग्राहक ने मना किया', C.sub] : x.st === 'bad' ? [`❌ ${x.why || 'नहीं गया'}`, BAD] : x.st === 'go' ? [`${on && x.on ? '⏳' : '▫️'} ${x.ch.map(c => (c === 'email' ? '📧 ईमेल' : '📱 SMS')).join(' + ')} ${on && x.on ? (open ? 'थोड़ी देर में जाएगा' : 'सुबह 10 बजे से जाएगा') : 'से जा सकता है'}`, C.blue] : ['💬 WhatsApp से भेजें', '#128C7E']);

export default function MsgAuto() {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(''), [only, setOnly] = useState(''), [n, setN] = useState(10), [fest, setFest] = useState(null), [all, setAll] = useState(false), [see, setSee] = useState(null);
  const load = useCallback(() => apiFetch('/api/msg/all').then(x => { setD(x); setErr(''); }).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)), []);
  useEffect(() => { load(); }, [load]);
  const put = async (b, key = 'x', t = '') => { setBusy(key); setErr(''); try { await apiPut('/api/msg/set', b); await load(); if (t) setMsg(t); return true; } catch (e) { setErr(e.message); return false; } finally { setBusy(''); } };
  const T = useMemo(() => new Map((d?.tpls || []).map(t => [t.id, t])), [d]);
  if (!d) return <><Err>{err}</Err>{!err && <div style={{ ...card, textAlign: 'center', padding: 30, color: C.sub }}>⏳ आज की सूची बन रही है…</div>}</>;
  const h = +new Date(Date.now() + 330 * 60000).toISOString().slice(11, 13), open = h >= d.hours[0] && h < d.hours[1], anyOn = d.rules.some(r => r.on), live = d.q.filter(x => x.on), base = anyOn ? live : d.q, wait = { wa: 0, go: 1, bad: 2, stop: 3, no: 4, sent: 5 }, rows = base.filter(x => !only || x.r === only).sort((a, b) => wait[a.st] - wait[b.st]), cnt = s => live.filter(x => x.st === s).length;
  const text = x => fill(T.get(x.t)?.text || '', varsOf({ 'नाम': x.name, ...x.v }));
  const wa = x => { apiPost('/api/msg/one', { p: x.p, n: x.n, t: x.t, ch: 'wa', k: x.k }).then(load).catch(e => setErr(e.message)); };
  const next = d.fests.filter(f => f.d), shown = all ? d.fests : next.slice(0, 6);
  return <>
    {msg && <div role="status" style={{ ...card, marginRight: 56, background: '#f0fdf4', borderColor: '#bbf7d0', color: '#166534', fontWeight: 800 }}>{msg}</div>}<Err>{err}</Err>
    <section style={{ ...card, marginRight: 56, background: d.on ? '#f0fdf4' : '#fff', borderColor: d.on ? '#86efac' : C.line }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}><div><b style={{ fontSize: 17 }}>{d.on ? '🟢 अपने-आप भेजना चालू है' : '⚪ अपने-आप भेजना बंद है'}</b><div style={small}>{d.on ? 'यह बटन बंद करते ही सब रुक जाता है।' : 'पहले नीचे से चुनें क्या-क्या जाए, फिर यह चालू करें।'}</div></div><Switch on={d.on} label="अपने-आप भेजना" busy={busy === 'on'} set={v => { if (v && !anyOn && !d.fests.some(f => f.on)) return setErr('पहले नीचे कम से कम एक संदेश या त्योहार चालू करें।'); return put({ on: v }, 'on', v ? '✅ चालू हो गया' : '⛔ सब रुक गया। अब अपने-आप कुछ नहीं जाएगा।'); }} /></div>
      <div style={{ ...small, marginTop: 6 }}>सुबह 10 से शाम 8 के बीच। एक ग्राहक को दिन में ज़्यादा से ज़्यादा 2। वही संदेश दोबारा कभी नहीं।</div>
      {d.on && <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 8, fontSize: 14, fontWeight: 700 }}><span>✅ आज गए {d.used.email + d.used.sms}</span><span style={{ color: '#128C7E' }}>💬 WhatsApp से भेजने {cnt('wa')}</span>{cnt('go') > 0 && <span style={{ color: C.blue }}>⏳ जाने वाले {cnt('go')}</span>}{cnt('bad') > 0 && <span style={{ color: BAD }}>❌ नहीं गए {cnt('bad')}</span>}</div>}
    </section>
    <Way d={d} put={put} busy={busy} say={setMsg} fail={setErr} />

    <div style={{ display: 'flex', flexDirection: 'column' }}><div style={{ order: anyOn ? 0 : 2 }}>{/* कोई नियम चालू नहीं → पहले नियम चुनने दें, सूची बाद में */}
    <h3 style={H}>📋 आज के संदेश {base.length > 0 && <span style={{ color: C.sub, fontWeight: 600 }}>({base.length})</span>}</h3>
    {!anyOn && d.q.length > 0 && <div style={{ ...small, marginBottom: 6 }}>अभी कोई नियम चालू नहीं है। नीचे वाले नियम चालू हों तो आज इन लोगों को जाता:</div>}
    {base.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>{[['', 'सब'], ...d.rules.filter(r => base.some(x => x.r === r.id)).map(r => [r.id, `${ICON[r.id]} ${base.filter(x => x.r === r.id).length}`, r.l])].map(([k, l, t]) => <button key={k} type="button" title={t} aria-label={t || l} aria-pressed={only === k} onClick={() => { setOnly(k); setN(10); }} style={{ ...chip(only === k), padding: '7px 11px' }}>{l}</button>)}</div>}
    {!base.length && <div style={{ ...card, color: C.sub, fontSize: 14 }}>आज किसी को भेजने लायक़ कुछ नहीं है।</div>}
    {rows.slice(0, n).map(x => { const [w, c] = goneIn(x, d.on, open), idle = ['sent', 'no', 'stop'].includes(x.st); return <article key={x.k} style={{ ...card, marginBottom: 7, padding: '9px 12px', opacity: idle ? .75 : 1 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ fontSize: 15, minWidth: 0, overflowWrap: 'anywhere' }}>{ICON[x.r]} {x.name || x.p}</b><span style={{ ...small, whiteSpace: 'nowrap' }}>{x.p}</span></div>
      <div style={{ fontSize: 13.5 }}>{T.get(x.t)?.name}{x.v?.['रक़म'] ? ` · ${x.v['रक़म']}` : ''}{x.v?.['गाड़ी'] ? ` · ${x.v['गाड़ी']}` : ''}</div>
      <div style={{ fontSize: 13, fontWeight: 700, color: c, margin: '2px 0 6px' }}>{w}</div>
      {x.st !== 'sent' && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {!['no', 'stop'].includes(x.st) && <a href={waUrl(x.p, text(x))} target="_blank" rel="noreferrer" onClick={() => wa(x)} style={x.st === 'go' ? act : { ...act, background: '#128C7E', color: '#fff', borderColor: '#128C7E' }}>💬 WhatsApp</a>}
        <button type="button" onClick={() => setSee(x)} style={act}>👁️ देखें</button>
        {['go', 'wa', 'bad'].includes(x.st) && <button type="button" disabled={busy === x.k} onClick={() => put({ skip: x.k, p: x.p, n: x.n }, x.k)} style={act}>✋ रोकें</button>}{x.st === 'no' && <button type="button" disabled={busy === x.k} onClick={() => put({ unskip: x.k }, x.k)} style={act}>↩️ वापस</button>}
      </div>}
    </article>; })}
    {rows.length > n && <button type="button" onClick={() => setN(n + 20)} style={{ ...act, width: '100%', padding: 12 }}>और दिखाएँ ({rows.length - n})</button>}</div>

    <div style={{ order: 1 }}><h3 style={H}>⚙️ क्या-क्या अपने-आप जाए</h3>
    <section style={card}>{d.rules.map((r, i) => <div key={r.id} style={{ borderTop: i ? `1px solid ${C.line}` : 'none', padding: '9px 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}><span style={{ fontSize: 14.5, fontWeight: 700 }}>{ICON[r.id]} {r.l}</span><Switch on={r.on} label={r.l} busy={busy === r.id} set={v => put({ auto: r.id, on: v }, r.id)} /></div>
      {r.on && <label style={{ ...small, display: 'flex', gap: 6, alignItems: 'center', marginTop: 5 }}>रास्ता<select value={r.ch} onChange={e => put({ auto: r.id, ch: e.target.value }, r.id)} style={{ ...fld, marginTop: 0, width: 'auto', padding: '6px 8px', fontSize: 13.5 }}>{CH.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>}
      {r.on && d.st.sms.ok && r.ch !== 'email' && r.t.some(t => !T.get(t)?.dlt) && <div style={{ ...small, color: '#b45309' }}>इसका DLT ID नहीं भरा, इसलिए SMS नहीं जाएगा।</div>}
    </div>)}</section></div>

    <div style={{ order: 1 }}><h3 style={H}>🪔 त्योहार की बधाई और ऑफ़र</h3>
    <section style={card}><div style={{ ...small, marginBottom: 4 }}>चालू करें तो उस दिन सुबह 10 बजे से बधाई जाएगी। ऑफ़र भी लिख सकते हैं।</div>
      {shown.map(f => <div key={f.id} style={{ borderTop: `1px solid ${C.line}`, padding: '9px 0', display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
        <button type="button" onClick={() => setFest(f)} aria-label={`${f.name} बदलें`} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', textAlign: 'left', color: C.ink, cursor: 'pointer', minWidth: 0 }}><b style={{ fontSize: 14.5 }}>{f.i} {f.name}</b><div style={small}>{f.d ? longDay(f.d) : 'तारीख़ भरें'}{f.offer ? ` · 🎁 ${f.offer}` : ''} <span style={{ color: C.blue, fontWeight: 700 }}>✏️</span></div></button>
        <Switch on={f.on} label={f.name} busy={busy === f.id} set={v => (v && !f.d ? setFest(f) : put({ fest: f.id, on: v }, f.id))} /></div>)}
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 6 }}>{d.fests.length > shown.length && <button type="button" onClick={() => setAll(true)} style={linkBtn}>सब {d.fests.length} दिखाएँ</button>}<button type="button" onClick={() => setFest({ id: '', name: '', d: '' })} style={linkBtn}>➕ अपना कोई दिन जोड़ें</button></div>
    </section></div></div>
    {fest && <Fest f={fest} close={() => setFest(null)} put={put} sms={d.st.sms.ok} />}
    {see && <BottomSheet title={`${ICON[see.r]} ${see.name}`} close={() => setSee(null)}><div style={{ whiteSpace: 'pre-wrap', background: '#ecfdf5', borderRadius: 10, padding: 11, fontSize: 14.5, lineHeight: 1.55, overflowWrap: 'anywhere' }}><Rich t={text(see)} /></div><div style={{ ...small, marginTop: 8 }}>शब्द बदलने हों तो 📝 Template में "{T.get(see.t)?.name}" खोलें।</div></BottomSheet>}
  </>;
}
function Fest({ f, close, put, sms }) {
  const [v, setV] = useState({ name: f.name, date: f.d || '', offer: f.offer || '', offerSms: f.offerSms || '', who: f.who || ['sale', 'svc'] }), S = k => x => setV(o => ({ ...o, [k]: x })), flip = k => setV(o => ({ ...o, who: k === 'all' ? ['all'] : o.who.includes(k) ? o.who.filter(x => x !== k) : [...o.who.filter(x => x !== 'all'), k] }));
  const save = async on => { if (f.id ? await put({ fest: f.id, date: f.own || f.fixed ? undefined : v.date, offer: v.offer, offerSms: v.offerSms, who: v.who, ...(on === undefined ? {} : { on }) }, f.id, '✅ सेव हुआ') : await put({ festNew: { name: v.name, date: v.date } }, 'new', '✅ दिन जुड़ गया। अब उसे चालू करें।')) close(); };
  return <BottomSheet title={f.id ? `${f.i} ${f.name}` : '➕ अपना दिन'} close={close}>
    {!f.id && <F l="नाम" need v={v.name} set={S('name')} placeholder="जैसे: शोरूम की सालगिरह" />}
    {f.fixed || f.own ? <div style={{ fontWeight: 800, marginBottom: 10 }}>📅 {longDay(v.date)}</div> : <F l="तारीख़" type="date" need min={today()} v={v.date} set={S('date')} hint={f.id ? 'पंचांग की तारीख़ एक दिन आगे-पीछे हो सकती है। यहाँ से सुधार दें।' : ''} />}
    {f.id && <><F l="ऑफ़र (मर्ज़ी)" v={v.offer} set={S('offer')} placeholder="जैसे: नई गाड़ी पर हेलमेट मुफ़्त" />{sms && <F l="यही ऑफ़र SMS के लिए, अंग्रेज़ी अक्षरों में (30 तक)" maxLength={30} v={v.offerSms} set={S('offerSms')} placeholder="Helmet free" />}
      <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 5 }}>किसे</div><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>{WHO.map(([k, l]) => <button key={k} type="button" aria-pressed={v.who.includes(k)} onClick={() => flip(k)} style={chip(v.who.includes(k))}>{l}</button>)}</div></>}
    <button type="button" disabled={!v.date || (!f.id && !v.name.trim()) || !v.who.length} onClick={() => save(f.id && !f.on ? true : undefined)} style={{ ...btn(v.date ? C.green : '#94a3b8'), width: '100%', padding: 13, fontSize: 16 }}>{!f.id ? '➕ जोड़ें' : f.on ? '✅ सेव करें' : '✅ सेव करके चालू करें'}</button>
    {f.own && <button type="button" onClick={async () => { if (window.confirm(`"${f.name}" हटाएँ?`) && await put({ festDel: f.id }, f.id, '🗑️ हट गया')) close(); }} style={{ ...act, color: BAD, width: '100%', marginTop: 8 }}>🗑️ हटाएँ</button>}
  </BottomSheet>;
}
/** ईमेल और SMS का रास्ता: चालू है या क्या बाक़ी है, रोज़ की हद, अपने ऊपर जाँच */
function Way({ d, put, busy, say, fail }) {
  const { email: E, sms: S } = d.st, [cap, setCap] = useState({ email: String(d.cap.email), sms: String(d.cap.sms) }), [ent, setEnt] = useState(S.entity || ''), [to, setTo] = useState({ email: '', sms: '' }), [go, setGo] = useState('');
  const test = ch => async () => { setGo(ch); fail(''); try { const r = await apiPost('/api/msg/test', { ch, to: to[ch], t: ch === 'sms' ? d.tpls.find(t => t.dlt)?.id : 'fest' }); say(`✅ जाँच का ${ch === 'sms' ? 'SMS' : 'ईमेल'} ${r.to} पर भेजा। एक-दो मिनट में देखें${ch === 'sms' ? '' : ', न दिखे तो Spam भी देखें'}।`); } catch (e) { fail(e.message); } setGo(''); };
  const old = x => x && Date.now() - x.at < 864e5 && <div style={{ ...small, color: BAD, fontWeight: 700 }}>पिछली बार: {x.why}</div>, steps = [['key', 'Render → vp-honda-backend → Environment में FAST2SMS_API_KEY डालें (दूसरे ऐप वाली वही key चलेगी)', S.step !== 'key'], ['entity', 'vilpower.in से मिला 19 अंकों का Entity ID नीचे भरें', S.ok || S.step === 'dlt'], ['dlt', '📝 Template में SMS का DLT Template ID भरें (पहले vilpower.in पर मंज़ूर कराएँ)', S.ok]];
  return <details style={card} open={!E.ok && !S.ok}>
    <summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 15 }}>रास्ते: <span style={{ color: E.ok ? GOOD : BAD }}>📧 ईमेल {E.ok ? 'चालू' : 'बंद'}</span> · <span style={{ color: S.ok ? GOOD : BAD }}>📱 SMS {S.ok ? 'चालू' : 'बंद'}</span></summary>
    <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 9, paddingTop: 9 }}><b>📧 ईमेल (Brevo)</b><div style={small}>{E.ok ? `चालू। भेजने वाला: ${E.from}। मुफ़्त में रोज़ 300 तक, उसी में login का OTP और दूसरे ऐप के ईमेल भी गिने जाते हैं।` : `${E.why}। Render → Environment में BREVO_API_KEY और EMAIL_FROM डालें। दूसरे ऐप वाली वही key चलेगी।`}</div>{old(E.last)}
      {E.ok && <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginTop: 6 }}><div style={{ flex: 1 }}><F l="अपने ईमेल पर जाँचें" type="email" autoCapitalize="none" v={to.email} set={x => setTo({ ...to, email: x.trim() })} placeholder="ख़ाली छोड़ें तो मालिक के ईमेल पर" /></div><button type="button" disabled={!!go} onClick={test('email')} style={{ ...act, marginBottom: 9 }}>{go === 'email' ? '⏳' : '🧪 भेजें'}</button></div>}</div>
    <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 5, paddingTop: 9 }}><b>📱 SMS (Fast2SMS)</b>{S.ok ? <div style={small}>चालू। Header: {S.sender}। पैसा Fast2SMS के wallet से कटता है, दोनों ऐप का एक ही wallet।</div> : <div style={{ margin: '5px 0 8px', fontSize: 13.5, lineHeight: 1.6 }}>{steps.map(([k, t, ok], i) => <div key={k} style={{ display: 'flex', gap: 7, color: ok ? GOOD : C.ink }}><b>{ok ? '✅' : `${i + 1}.`}</b><span>{t}</span></div>)}</div>}{old(S.last)}
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}><div style={{ flex: 1 }}><F l="DLT Entity ID" inputMode="numeric" v={ent} set={x => setEnt(x.replace(/\D/g, ''))} placeholder="19 अंक" /></div><button type="button" disabled={busy === 'ent' || ent === (S.entity || '')} onClick={() => put({ entity: ent }, 'ent', '✅ Entity ID सेव हुआ')} style={{ ...act, marginBottom: 9 }}>सेव</button></div>
      {S.ok && <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}><div style={{ flex: 1 }}><F l="अपने नंबर पर जाँचें" type="tel" inputMode="numeric" maxLength={10} v={to.sms} set={x => setTo({ ...to, sms: x.replace(/\D/g, '') })} placeholder="मोबाइल" /></div><button type="button" disabled={!!go || to.sms.length !== 10} onClick={test('sms')} style={{ ...act, marginBottom: 9 }}>{go === 'sms' ? '⏳' : '🧪 भेजें'}</button></div>}</div>
    <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 5, paddingTop: 9 }}><b>रोज़ की हद</b><div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginTop: 5 }}>{[['email', '📧 ईमेल'], ['sms', '📱 SMS']].map(([k, l]) => <div key={k} style={{ flex: 1, minWidth: 0 }}><F l={l} inputMode="numeric" v={cap[k]} set={x => setCap({ ...cap, [k]: x.replace(/\D/g, '') })} /></div>)}<button type="button" disabled={busy === 'cap'} onClick={() => put({ cap }, 'cap', '✅ हद बदल गई')} style={{ ...act, marginBottom: 9 }}>सेव</button></div><div style={small}>इससे ज़्यादा एक दिन में नहीं जाएँगे, बाक़ी अगले दिन। आज: ईमेल {d.used.email}, SMS {d.used.sms}।</div></div>
  </details>;
}
