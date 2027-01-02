// ════════════════════════════════════════════════════════════════════════════
// components/StaffResult.jsx — 🏆 मालिक: हर स्टाफ़ का महीना, व्यवहार, टारगेट पक्का करना, इंसेंटिव देना 🆕
//   /sop?tab=result[&staff=…][&m=YYYY-MM]       data: /api/sop/score…
//   रक़म सैलरी में तभी जुड़ती है जब मालिक यहाँ बटन दबाए.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { money, todayIST } from '../utils/sopData';
import { C, btn, fld, card, tFetch, post, Msg, Loading, Stars } from './SopCommon';
import { MonthView, TargetForm, TeamLines, Bar, GC, monT } from './StaffMonth';

export default function StaffResult() {
  const [sp, setSp] = useSearchParams(), cur = todayIST().slice(0, 7), m = /^\d{4}-\d\d$/.test(sp.get('m') || '') ? sp.get('m') : cur, sid = sp.get('staff') || '', [b, setB] = useState(null), [err, setErr] = useState(''), [set, setSet] = useState(false), [n, setN] = useState(0);
  const put = o => setSp(p => { const q = new URLSearchParams(p); q.set('tab', 'result'); for (const [k, v] of Object.entries(o)) { if (v) q.set(k, v); else q.delete(k); } return q; }, { replace: !('staff' in o) });
  useEffect(() => { if (sid) return undefined; let on = true; setB(null); setErr(''); tFetch(`/api/sop/score?month=${m}`).then(v => { if (on) setB(v); }).catch(e => { if (on) setErr(e.message); }); return () => { on = false; }; }, [m, sid, n]);
  const bar = <div style={{ ...card, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>{sid ? <button type="button" onClick={() => put({ staff: '' })} style={btn('#fff', C.ink, C.line)}>← पूरी टीम</button> : <b style={{ fontSize: 15, flex: 1 }}>🏆 किसने कैसा काम किया</b>}<input type="month" value={m} onChange={e => e.target.value && put({ m: e.target.value })} style={{ ...fld, marginLeft: 'auto' }} aria-label="महीना" /></div>;
  if (sid) return <>{bar}<Person key={`${sid}${m}`} sid={sid} m={m} /></>;
  const L = b?.staff || [], got = L.filter(x => x.score !== null), by = k => got.filter(x => x.grade.k === k).length, todo = L.filter(x => (x.target.rows.length || x.target.free.length) && !x.target.ok).length, none = L.filter(x => x.target.need).length, money0 = L.reduce((s, x) => s + (x.pay.given.length ? 0 : x.pay.sum), 0);
  return (<>{bar}<Msg m={err && `⚠️ ${err}`} />
    {!b ? !err && <Loading /> : <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(138px,1fr))', gap: 8, marginBottom: 10 }}>{[['औसत अंक', got.length ? Math.round(got.reduce((s, x) => s + x.score, 0) / got.length) : '–', C.blue], ['टारगेट पूरे', `${L.filter(x => x.target.full).length} / ${L.length}`, '#15803d'], ['🚨 लापरवाह', L.filter(x => x.careless).length, '#b91c1c'], ['इंसेंटिव बनता है', money(money0), '#7e22ce']].map(([l, v, c]) => <div key={l} style={{ ...card, marginBottom: 0, borderTop: `4px solid ${c}` }}><div style={{ fontSize: 12.5, color: C.sub, fontWeight: 700 }}>{l}</div><div style={{ fontSize: 21, fontWeight: 900, color: c }}>{v}</div></div>)}</div>
      {(todo > 0 || none > 0) && <div style={{ ...card, background: '#fffbeb', borderColor: '#fcd34d', fontSize: 14 }}>{[todo && `${todo} का टारगेट आपको पक्का करना है`, none && `${none} ने टारगेट नहीं लिखा`].filter(Boolean).join(' · ')}। नाम दबाकर खोलें।</div>}
      <section style={card}><TeamLines list={L} go={to => { const q = new URLSearchParams(to.split('?')[1]); put({ staff: q.get('staff'), m: q.get('m') }); }} /></section>
      {got.length > 0 && <section style={card}><b style={{ fontSize: 15 }}>📊 अंक की तुलना</b>{got.map(x => <div key={x.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(70px,110px) 1fr 30px', gap: 8, alignItems: 'center', fontSize: 13.5, marginTop: 7 }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.name}</span><Bar p={x.score} c={GC[x.careless ? 'poor' : x.grade.k][0]} h={13} /><b>{x.score}</b></div>)}<div style={{ fontSize: 13, color: C.sub, marginTop: 8 }}>🏆 एक्सीलेंट {by('best')} · 👍 अच्छा {by('good')} · 🙂 ठीक-ठाक {by('ok')} · ⚠️ कमज़ोर {by('poor')}</div></section>}
      <button type="button" aria-expanded={set} onClick={() => setSet(!set)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginBottom: 10, padding: 12 }}>💰 किसे कितना इंसेंटिव, तय करें {set ? '▲' : '▼'}</button>
      {set && <PayRules b={b} done={() => setN(v => v + 1)} />}
      <div style={{ ...card, fontSize: 13.5, lineHeight: 1.6 }}><b>अंक कैसे बनते हैं (100 में से)</b><br />🎯 टारगेट 35 · 📝 रोज़ का फ़ॉर्म 20 · 🕘 हाज़िरी और समय 20 · 🤝 व्यवहार 15 · 📋 दिए काम 10<br />85 से ऊपर एक्सीलेंट, 70 अच्छा, 50 ठीक-ठाक, उससे नीचे कमज़ोर। 3 चेतावनी पर 10 अंक कटते हैं, आगे हर एक पर 3।</div>
    </>}</>);
}

function PayRules({ b, done }) {
  const [v, setV] = useState(() => JSON.parse(JSON.stringify(b.pay || {}))), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), K = [['t', 'टारगेट पूरा'], ['x', '120% से ऊपर, और'], ['e', 'एक्सीलेंट, और']];
  const save = async () => { setBusy(true); setMsg(''); try { await tFetch('/api/sop/score/pay', { method: 'PUT', body: JSON.stringify({ pay: v }) }); done(); } catch (e) { setMsg(`⚠️ ${e.message}`); setBusy(false); } };
  return <section style={card}><div style={{ fontSize: 13.5, marginBottom: 6 }}>रक़म ₹ में। "सबके लिए" भरें, या किसी का अलग रखना हो तो उसके नाम के आगे। ख़ाली = सबके लिए वाली रक़म।</div>
    {[['all', 'सबके लिए'], ...b.staff.map(s => [s.id, s.name])].map(([id, name]) => <div key={id} style={{ borderTop: `1px dashed ${C.line}`, padding: '7px 0' }}><b style={{ fontSize: 14 }}>{name}</b><div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 6, marginTop: 3 }}>{K.map(([k, l]) => <label key={k} style={{ fontSize: 12.5, color: C.sub, fontWeight: 700 }}>{l}<input type="number" min="0" inputMode="numeric" value={v[id]?.[k] ?? ''} placeholder={id === 'all' ? '₹' : v.all?.[k] ? String(v.all[k]) : '₹'} aria-label={`${name}: ${l}`} onChange={e => setV(o => ({ ...o, [id]: { ...(o[id] || {}), [k]: e.target.value } }))} style={{ ...fld, width: '100%', marginTop: 2 }} /></label>)}</div></div>)}
    <Msg m={msg} /><button type="button" disabled={busy} onClick={save} style={{ ...btn(C.green), width: '100%', marginTop: 6, padding: 12 }}>{busy ? '⏳' : '✅ सेव करें'}</button></section>;
}

function Person({ sid, m }) {
  const nav = useNavigate(), [x, setX] = useState(null), [err, setErr] = useState(''), [form, setForm] = useState(false), [app, setApp] = useState({}), [beh, setBeh] = useState({ v: 0, note: '' }), [msg, setMsg] = useState(''), [pay, setPay] = useState({ type: 'incentive', amount: '', note: '' }), [sure, setSure] = useState(false), [busy, setBusy] = useState(false);
  const take = v => { setX(v); setBeh({ v: v.beh.v, note: v.beh.note }); setPay(p => ({ ...p, amount: v.pay.sum ? String(v.pay.sum) : '' })); };
  useEffect(() => { let on = true; tFetch(`/api/sop/score/one?staffId=${encodeURIComponent(sid)}&month=${m}`).then(v => { if (on) take(v); }).catch(e => { if (on) setErr(e.message); }); tFetch(`/api/sop/app?staffId=${encodeURIComponent(sid)}&month=${m}`).then(r => { if (on) setApp(r.v || {}); }).catch(() => {}); return () => { on = false; }; }, [sid, m]);
  const run = async (path, body, ok) => { setBusy(true); setMsg(''); try { take(await post(`/api/sop/score/${path}`, { staffId: sid, month: m, ...body })); setMsg(`✅ ${ok}`); setSure(false); } catch (e) { setMsg(`⚠️ ${e.message}`); } setBusy(false); };
  if (!x) return err ? <Msg m={`⚠️ ${err}`} /> : <Loading />;
  const has = x.target.rows.length > 0 || x.target.free.length > 0;
  return (<>
    <div style={{ fontWeight: 900, fontSize: 18, margin: '2px 4px 8px' }}>{x.name} <span style={{ fontSize: 13.5, color: C.sub, fontWeight: 700 }}>{x.position}</span></div>
    <Msg m={msg} />
    <section style={{ ...card, background: '#fffbeb', borderColor: '#fcd34d' }}>
      <b style={{ fontSize: 15 }}>🤝 इनका व्यवहार और काम कैसा है</b>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '4px 0' }}><Stars value={beh.v} size={30} onChange={v => setBeh(b => ({ ...b, v }))} /><span style={{ fontSize: 13.5, fontWeight: 700 }}>{['अभी नहीं बताया', 'ख़राब', 'सुधार चाहिए', 'ठीक', 'अच्छा', 'बहुत अच्छा'][beh.v]}</span></div>
      {x.beh.auto && !beh.v && <div style={{ fontSize: 13, color: C.sub }}>अभी रोज़ की समीक्षा के औसत {x.beh.avg}/5 से गिना है।</div>}
      <div style={{ display: 'flex', gap: 6 }}><input value={beh.note} maxLength={400} placeholder="कोई बात, कर्मचारी को भी दिखेगी" aria-label="व्यवहार की टिप्पणी" onChange={e => setBeh(b => ({ ...b, note: e.target.value }))} style={{ ...fld, flex: 1 }} /><button type="button" disabled={busy} onClick={() => run('beh', beh, 'व्यवहार के अंक जुड़ गए')} style={btn(C.green)}>सेव</button></div>
    </section>
    <MonthView x={x} owner tools={{ app: has ? app : {}, waive: (date, on) => run('waive', { date, on }, on ? 'चेतावनी माफ़, हाज़िरी खुल गई' : 'माफ़ी हटाई'),
      pay: <section style={{ ...card, background: '#f0fdf4', borderColor: '#86efac' }}><b style={{ fontSize: 15 }}>🎁 इंसेंटिव, बोनस, बढ़ोतरी</b>
        {x.pay.earn.map(e => <div key={e.k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginTop: 4 }}><span>✔ {e.l}</span><b>{money(e.v)}</b></div>)}
        {!x.pay.earn.length && <div style={{ fontSize: 13.5, marginTop: 4 }}>{x.pay.rule.t || x.pay.rule.x || x.pay.rule.e ? 'अभी नियम के हिसाब से कुछ नहीं बनता।' : 'रक़म के नियम अभी तय नहीं हैं। "पूरी टीम" में "किसे कितना इंसेंटिव" से भरें।'} चाहें तो नीचे अपनी तरफ़ से दें।</div>}
        {x.pay.given.map(g => <div key={g.id} style={{ fontSize: 14, fontWeight: 800, color: '#15803d', marginTop: 5 }}>✅ {g.type === 'bonus' ? 'बोनस' : 'इंसेंटिव'} {money(g.v)} सैलरी में जुड़ा{g.note ? ` · ${g.note}` : ''}</div>)}
        <div style={{ display: 'flex', gap: 6, marginTop: 9 }}>{[['incentive', '⭐ इंसेंटिव'], ['bonus', '🎁 बोनस']].map(([k, l]) => <button key={k} type="button" aria-pressed={pay.type === k} onClick={() => { setSure(false); setPay(p => ({ ...p, type: k })); }} style={{ ...btn(pay.type === k ? '#15803d' : '#fff', pay.type === k ? '#fff' : C.ink, pay.type === k ? '#15803d' : C.line), flex: 1 }}>{l}</button>)}<input type="number" min="1" inputMode="numeric" value={pay.amount} placeholder="₹" aria-label="कितनी रक़म" onChange={e => { setSure(false); setPay(p => ({ ...p, amount: e.target.value })); }} style={{ ...fld, width: 100 }} /></div>
        <input value={pay.note} maxLength={200} placeholder="किस बात के लिए (वैकल्पिक)" aria-label="इनाम किस बात के लिए" onChange={e => setPay(p => ({ ...p, note: e.target.value }))} style={{ ...fld, width: '100%', marginTop: 6 }} />
        {!sure ? <button type="button" disabled={!(Number(pay.amount) > 0)} onClick={() => setSure(true)} style={{ ...btn(Number(pay.amount) > 0 ? '#15803d' : '#94a3b8'), width: '100%', marginTop: 7, padding: 12 }}>💰 {monT(m)} की सैलरी में जोड़ें</button>
          : <div style={{ background: '#fff', border: '2px solid #15803d', borderRadius: 11, padding: 10, marginTop: 7 }}><b style={{ fontSize: 14.5 }}>{x.name} की {monT(m)} की सैलरी में {money(pay.amount)} {pay.type === 'bonus' ? 'बोनस' : 'इंसेंटिव'} जोड़ें?</b><div style={{ display: 'flex', gap: 8, marginTop: 7 }}><button type="button" onClick={() => setSure(false)} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>नहीं</button><button type="button" disabled={busy} onClick={() => run('award', pay, 'सैलरी में जुड़ गया, कर्मचारी को बधाई भेज दी')} style={{ ...btn('#15803d'), flex: 1.5 }}>{busy ? '⏳' : 'हाँ, जोड़ें'}</button></div></div>}
        {x.raise && <div style={{ background: '#dcfce7', borderRadius: 10, padding: '8px 10px', fontSize: 14, fontWeight: 800, marginTop: 9 }}>📈 तीन महीने लगातार एक्सीलेंट। सैलरी बढ़ाने पर सोच सकते हैं।</div>}
        <button type="button" onClick={() => nav(`/salary-management?staff=${encodeURIComponent(x.name)}`)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginTop: 8 }}>📈 सैलरी बढ़ानी है (इंक्रीमेंट) → वेतन पेज</button></section> }}
      edit={form || !has ? <TargetForm x={x} owner onSaved={v => { take(v); setForm(false); setMsg('✅ टारगेट पक्का, कर्मचारी को सूचना गई'); }} close={has ? () => setForm(false) : null} /> : <div style={{ display: 'flex', gap: 8, marginTop: 8 }}><button type="button" onClick={() => setForm(true)} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>✏️ बदलें</button>{!x.target.ok && <button type="button" disabled={busy} onClick={() => run('target', { rows: x.target.rows, free: x.target.free, note: x.target.note }, 'टारगेट पक्का')} style={{ ...btn(C.green), flex: 1.4 }}>✅ पक्का करें</button>}</div>} />
  </>);
}
