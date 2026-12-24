// customer/Talk.jsx — 📱 ग्राहक ऐप: बुकिंग, शिकायत, राय, चैट, वीडियो कॉल 🆕
import { useCallback, useEffect, useRef, useState } from 'react';
import { call } from './api';
import { K, Err, Wait, day, plus, today, when } from './ui';

const TOPIC = { issue: ['स्टार्ट नहीं हो रही', 'ब्रेक', 'आवाज़ आ रही है', 'बैटरी / लाइट', 'तेल ज़्यादा पी रही है', 'रास्ते में बंद हो गई', 'कुछ और'], complaint: ['सर्विस ठीक नहीं हुई', 'पैसे ज़्यादा लिए', 'व्यवहार', 'काग़ज़ नहीं मिले', 'देर हुई', 'कुछ और'], service: ['नियमित सर्विस', 'Engine Oil', 'ब्रेक', 'धुलाई', 'कुछ और'], paper: ['Tax Invoice', 'बीमा', 'RC', 'रसीद', 'कुछ और'], video: ['गाड़ी में दिक्कत दिखानी है', 'नई गाड़ी देखनी है', 'काग़ज़ की बात'] };
const HEAD = { service: ['🔧 सर्विस बुक करें', 'बुक करें'], issue: ['🛠️ गाड़ी में क्या दिक्कत है?', 'भेजें'], part: ['🔩 कौन सा part चाहिए?', 'माँग भेजें'], complaint: ['📣 शिकायत', 'शिकायत भेजें'], feedback: ['⭐ आपकी राय', 'राय भेजें'], video: ['📹 वीडियो कॉल', 'कॉल माँगें'], ride: ['🛵 Test ride', 'बुक करें'], paper: ['📄 कौन सा काग़ज़ चाहिए?', 'माँगें'] };
const HINT = { service: 'और कुछ बताना हो (मर्ज़ी)', ride: 'कौन सी गाड़ी चलानी है', issue: 'क्या हो रहा है, लिखें', part: 'जैसे: दाईं तरफ़ का शीशा, brake shoe, seat cover', complaint: 'पूरी बात लिखें। यह मालिक पढ़ेंगे।', feedback: 'क्या अच्छा लगा, क्या नहीं (मर्ज़ी)', video: 'किस बारे में (मर्ज़ी)', paper: 'और कुछ (मर्ज़ी)' };

export function Ask({ d, go, load, kind }) {
  const [f, setF] = useState({ day: '', slot: 'सुबह', topic: '', text: '', stars: 0, pick: false, car: 0 }), [err, setErr] = useState(''), [busy, setBusy] = useState(false), S = o => { setErr(''); setF(x => ({ ...x, ...o })); }, [title, act] = HEAD[kind] || ['', ''], date = ['service', 'ride'].includes(kind);
  if (!HEAD[kind] || !d.shop.kinds.some(x => x.k === kind)) return <section className="c"><p>यह सेवा अभी चालू नहीं है।</p><button type="button" className="b" onClick={() => go('talk')}>हमें लिखें</button></section>;
  const send = async e => {
    e.preventDefault(); if (date && !f.day) return setErr('आने का दिन चुनें।'); if (kind === 'feedback' && !f.stars) return setErr('कितने तारे देंगे, चुनें।'); if (['issue', 'complaint'].includes(kind) && !f.topic && f.text.trim().length < 2) return setErr('क्या हुआ, चुनें या लिखें।'); if (kind === 'part' && f.text.trim().length < 2) return setErr('कौन सा part चाहिए, लिखें।'); if (kind === 'paper' && !f.topic) return setErr('कौन सा काग़ज़ चाहिए, चुनें।');
    setBusy(true); setErr(''); try { const r = await call('/thread', { kind, ...f, text: f.text.trim() || (['issue', 'complaint', 'paper'].includes(kind) ? f.topic : '') }); load(); go(`talk/${r.id}`); } catch (x) { setErr(x.message); setBusy(false); } return undefined;
  };
  return <form className="c" onSubmit={send} style={{ marginTop: 16 }}><h1 style={{ fontSize: 20, marginBottom: 12 }}>{title}</h1>
    {d.cars.length > 1 && !['ride'].includes(kind) && <><b>कौन सी गाड़ी</b><div className="chips" style={{ margin: '6px 0 14px' }}>{d.cars.map((c, i) => <button key={i} type="button" className="chip" aria-pressed={f.car === i} onClick={() => S({ car: i })}>{c.model}</button>)}</div></>}
    {kind === 'feedback' && <div role="group" aria-label="तारे" style={{ display: 'flex', gap: 6, marginBottom: 12 }}>{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" aria-label={`${n} तारे`} aria-pressed={f.stars === n} onClick={() => S({ stars: n })} style={{ border: 0, background: 'none', fontSize: 38, lineHeight: 1, padding: 4, cursor: 'pointer', filter: n <= f.stars ? 'none' : 'grayscale(1) opacity(.35)' }}>⭐</button>)}</div>}
    {date && <><b>किस दिन</b><div className="chips" style={{ margin: '6px 0 8px' }}>{[['कल', 1], ['परसों', 2]].map(([l, n]) => <button key={n} type="button" className="chip" aria-pressed={f.day === plus(n)} onClick={() => S({ day: plus(n) })}>{l}</button>)}</div><input className="fld" type="date" min={today()} max={plus(60)} value={f.day} onChange={e => S({ day: e.target.value })} aria-label="तारीख़" /><div className="chips" style={{ margin: '10px 0 14px' }}>{['सुबह', 'दोपहर', 'शाम'].map(s => <button key={s} type="button" className="chip" aria-pressed={f.slot === s} onClick={() => S({ slot: s })}>{s}</button>)}</div></>}
    {TOPIC[kind] && <div className="chips" style={{ marginBottom: 12 }}>{TOPIC[kind].map(t => <button key={t} type="button" className="chip" aria-pressed={f.topic === t} onClick={() => S({ topic: f.topic === t ? '' : t })}>{t}</button>)}</div>}
    <textarea className="fld" rows={4} maxLength={800} value={f.text} onChange={e => S({ text: e.target.value })} placeholder={HINT[kind]} aria-label={HINT[kind]} />
    {kind === 'service' && <label style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '12px 0', cursor: 'pointer' }}><input type="checkbox" checked={f.pick} onChange={() => S({ pick: !f.pick })} style={{ width: 24, height: 24 }} />गाड़ी घर से ले जाएँ <span className="s">(हो सका तो बताएँगे)</span></label>}
    {kind === 'part' && <p className="s" style={{ margin: '10px 0 0' }}>हम आपकी गाड़ी के हिसाब से सही part मँगाएँगे। आते ही यहीं सूचना आएगी।</p>}
    <Err>{err}</Err><button className="b f" disabled={busy} style={{ marginTop: 10 }}>{busy ? 'भेज रहे हैं…' : act}</button></form>;
}
const ST = { new: ['भेज दिया', K.sub], doing: ['देख रहे हैं', K.warn], done: ['पूरा हुआ', K.ok] };
export function Talks({ go }) {
  const [l, setL] = useState(null), [err, setErr] = useState(''), [t, setT] = useState(''), [busy, setBusy] = useState(false); useEffect(() => { call('/threads').then(setL).catch(e => setErr(e.message)); }, []);
  const send = async e => { e.preventDefault(); if (t.trim().length < 2) return; setBusy(true); try { const r = await call('/thread', { kind: 'chat', text: t.trim() }); go(`talk/${r.id}`); } catch (x) { setErr(x.message); setBusy(false); } };
  return <><h1 style={{ marginTop: 16 }}>बातचीत</h1><form className="c" onSubmit={send}><textarea className="fld" rows={2} maxLength={800} value={t} onChange={e => setT(e.target.value)} placeholder="कुछ भी पूछें…" aria-label="आपका सवाल" /><button className="b f" disabled={busy || t.trim().length < 2} style={{ marginTop: 8 }}>{busy ? 'भेज रहे हैं…' : 'भेजें'}</button></form><Err>{err}</Err>
    {!l ? !err && <Wait /> : l.map(x => <button key={x.id} type="button" className="c" onClick={() => go(`talk/${x.id}`)} style={{ display: 'flex', width: '100%', textAlign: 'left', justifyContent: 'space-between', gap: 10, cursor: 'pointer' }}><span><b>{x.title}</b><span className="s" style={{ display: 'block' }}>{[x.day && `${day(x.day)}, ${x.slot}`, when(x.last)].filter(Boolean).join(' · ')}</span></span><span style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{x.new > 0 ? <b style={{ color: K.red }}>{x.new} नया</b> : x.kind !== 'chat' && <span style={{ color: ST[x.st]?.[1], fontWeight: 700, fontSize: 14 }}>{ST[x.st]?.[0]}</span>}</span></button>)}</>;
}
export function Talk({ id, go, load }) {
  const [x, setX] = useState(null), [t, setT] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), end = useRef(null);
  const get = useCallback(() => call(`/thread/${id}`).then(d => { setX(d); setErr(''); }).catch(e => setErr(e.message)), [id]);
  useEffect(() => { get().then(load); const v = () => { if (!document.hidden) get(); }, i = setInterval(v, 12000); window.addEventListener('vpc-push', v); document.addEventListener('visibilitychange', v); return () => { clearInterval(i); window.removeEventListener('vpc-push', v); document.removeEventListener('visibilitychange', v); }; }, [get, load]);
  const n = x?.msgs.length || 0; useEffect(() => { if (n) end.current?.scrollIntoView({ block: 'end' }); }, [n]);
  const send = async e => { e.preventDefault(); if (!t.trim()) return; setBusy(true); try { setX(await call(`/thread/${id}`, { text: t.trim() })); setT(''); setErr(''); } catch (z) { setErr(z.message); } setBusy(false); };
  if (!x) return <><Err>{err}</Err>{!err && <Wait />}</>;
  return <><div style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '14px 0 6px' }}><button type="button" className="b w" onClick={() => go('talk')} aria-label="वापस" style={{ padding: '8px 14px' }}>←</button><div><h1 style={{ fontSize: 19 }}>{x.title}</h1><span className="s">{[x.day && `${day(x.day)}, ${x.slot}`, x.kind !== 'chat' && ST[x.st]?.[0]].filter(Boolean).join(' · ')}</span></div></div>
    {x.link && <a className="b f" href={x.link} target="_blank" rel="noreferrer" style={{ margin: '6px 0 10px' }}>📹 वीडियो कॉल में जुड़ें</a>}
    <div role="log" aria-label="बातचीत">{x.msgs.map((m, i) => <div key={i} className={`say ${m.w === 'c' ? 'me' : 'us'}`}>{m.t}<small>{m.n ? `${m.n} · ` : ''}{when(m.at)}</small></div>)}</div>
    {x.msgs.at(-1)?.w === 'c' && <p className="s" style={{ textAlign: 'center' }}>हमें मिल गया। जवाब यहीं आएगा।</p>}<Err>{err}</Err>
    <form onSubmit={send} style={{ display: 'flex', gap: 8, marginTop: 8 }}><textarea className="fld" rows={1} maxLength={800} value={t} onChange={e => setT(e.target.value)} placeholder="लिखें…" aria-label="आपका संदेश" style={{ marginTop: 0 }} /><button className="b" disabled={busy || !t.trim()}>{busy ? '…' : 'भेजें'}</button></form><div ref={end} style={{ height: 1 }} /></>;
}
