// ════════════════════════════════════════════════════════════════════════════
// components/MsgSend.jsx — 📣 बहुत लोगों को एक साथ: त्योहार, ऑफ़र, सूचना 🆕   (रिमाइंडर → 📣 सबको भेजें, सिर्फ़ मालिक)
// ════════════════════════════════════════════════════════════════════════════
// किसे → क्या → किस रास्ते → कब. भेजना सर्वर करता है (backend utils/msgEngine.js), पन्ना बंद करने पर भी चलता है.
// जिनका ईमेल / SMS नहीं, उनकी WhatsApp सूची बनती है: एक बटन, एक आदमी, अगला अपने-आप सामने.
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { fill, varsOf, slots, nk, nice, waUrl, smsParts, isGsm } from '../utils/msgText';
import { C, btn, card, chip, fld, F, Err, fmt, today, goTop } from './EntryKit';
import { small, GOOD, BAD, n0 } from './DashKit';
import BottomSheet from './BottomSheet';
import { Writer } from './MsgTpl';
import { Rich } from './MsgTabs';

const act = { ...btn('#fff', C.ink, C.line), padding: '8px 11px', fontSize: 13.5 }, ST = { run: ['🟢 भेजा जा रहा है', GOOD], pause: ['⏸️ रुका हुआ', '#b45309'], stop: ['⛔ बंद किया', BAD], done: ['✅ पूरा', GOOD] };
const WHO = [['all', '📇 सब'], ['sale', '🏍️ जिन्होंने गाड़ी ली'], ['svc', '🔧 सर्विस वाले'], ['open', '🔥 पूछा, गाड़ी नहीं ली'], ['quote', '📋 Quotation वाले'], ['visit', '👤 Showroom आए'], ['vbuy', '🛒 गाड़ी लेने आए थे'], ['vlook', '👀 सिर्फ़ देखने आए'], ['vsvc', '🔧 सर्विस / Parts के लिए आए'], ['with', '👫 साथ में आए'], ['app', '📱 ऐप वाले'], ['noapp', '📵 जिनके पास ऐप नहीं'], ['due', '💳 उधारी वाले'], ['old', '😴 6 महीने से नहीं आए'], ['out', '🛵 बाहर की गाड़ी']];
const FEST = nk('त्योहार'), OFFER = nk('ऑफ़र'), TALK = nk('बात'), DAY = nk('तारीख़');

export default function MsgSend({ pre }) {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [ok, setOk] = useState(''), [g, setG] = useState(pre?.g || []), [m, setM] = useState(''), [cnt, setCnt] = useState(null), [t, setT] = useState(pre?.t || ''), [text, setText] = useState(''), [subj, setSubj] = useState(''), [v, setV] = useState(pre?.v || {}), [ch, setCh] = useState(['email']), [at, setAt] = useState(''), [busy, setBusy] = useState(false), [wa, setWa] = useState(null), [ai, setAi] = useState(false), seq = useRef(0);
  const load = useCallback(() => apiFetch('/api/msg/all').then(x => { setD(x); setErr(''); return x; }).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)), []);
  const pick = useCallback((x, id) => { const T = x?.tpls.find(z => z.id === id); setT(id); setText(T?.text || ''); setSubj(T?.subj || ''); setOk(''); }, []);
  useEffect(() => { load().then(x => { if (x && pre?.t) pick(x, pre.t); }); }, [load, pick]);      // eslint-disable-line react-hooks/exhaustive-deps
  const live = d?.camps.some(c => c.state === 'run' && c.left > 0 && !(c.at > Date.now())); useEffect(() => { if (!live) return undefined; const i = setInterval(load, 5000); return () => clearInterval(i); }, [live, load]);
  useEffect(() => { if (!g.length) { setCnt(null); return undefined; } const my = ++seq.current, i = setTimeout(() => apiFetch(`/api/msg/people?g=${g.join(',')}&m=${encodeURIComponent(m)}`).then(x => my === seq.current && setCnt(x)).catch(e => my === seq.current && setErr(e.message)), 350); return () => clearTimeout(i); }, [g, m]);
  const T = d?.tpls.find(x => x.id === t), need = useMemo(() => slots(`${text}\n${subj}`).filter(k => [FEST, OFFER, TALK, DAY].includes(k)), [text, subj]), vars = varsOf(v), seen = fill(text, { 'नाम': 'रमेश कुमार', 'गाड़ी': 'SP 125', 'नंबर': 'MP04AB1234', ...vars });
  if (!d) return <><Err>{err}</Err>{!err && <div style={{ ...card, textAlign: 'center', padding: 30, color: C.sub }}>⏳ तैयार हो रहा है…</div>}</>;
  const flip = k => { setOk(''); setG(k === 'all' ? (g.includes('all') ? [] : ['all']) : g.includes(k) ? g.filter(x => x !== k) : [...g.filter(x => x !== 'all'), k]); }, smsOk = d.st.sms.ok && !!T?.dlt, canMail = d.st.email.ok;
  const mails = ch.includes('email') && canMail ? cnt?.email || 0 : 0, sms = ch.includes('sms') && smsOk ? (cnt?.n || 0) - mails : 0, wn = (cnt?.n || 0) - mails - sms, one = smsParts(fill(T?.sms || '', { 'नाम': 'Ramesh Kumar', 'गाड़ी': 'SP 125 DLX', ...vars }));
  const val = k => (k === DAY ? v.d || '' : Object.entries(v).find(([a]) => nk(a) === k)?.[1] || ''), put = (k, l) => x => setV(o => ({ ...Object.fromEntries(Object.entries(o).filter(([a]) => nk(a) !== k)), ...(k === DAY ? { d: x } : { [l]: x }) }));
  const go = async () => {
    setErr(''); setOk(''); if (!g.length) return setErr('पहले चुनें किसे भेजना है।'); if (!text.trim()) return setErr('कौन सा संदेश भेजना है, चुनें या लिखें।'); if (need.includes(FEST) && !val(FEST)) return setErr('त्योहार का नाम भरें।'); if (need.includes(TALK) && !val(TALK)) return setErr('क्या बताना है, वह खाना भरें।');
    if (!window.confirm(`${cnt?.n || 0} लोगों के लिए लगाएँ?\n\n📧 ईमेल: ${mails}\n📱 SMS: ${sms}${sms ? ` (क़रीब ₹${n0(sms * one * .25)})` : ''}\n💬 WhatsApp से भेजने वाले: ${wn}${at ? `\n\nसमय: ${at.replace('T', ' ')}` : ''}`)) return undefined;
    setBusy(true); try { const r = await apiPost('/api/msg/camp', { g, m, t, title: T ? (val(FEST) ? `${val(FEST)}: ${T.name}` : T.name) : 'मेरा संदेश', subj, text, v, ch: [...(mails ? ['email'] : []), ...(sms ? ['sms'] : [])], ...(at ? { at: new Date(at).toISOString() } : {}) }); setOk(r.camp.left ? `✅ ${r.camp.left} को जाना शुरू हो गया${r.camp.wa ? `, ${r.camp.wa} को WhatsApp से भेजने हैं` : ''}। नीचे "भेजे जा रहे" में देखें।` : `✅ ${r.camp.wa} लोगों की WhatsApp सूची बन गई। नीचे से एक-एक करके भेजें।`); setT(''); setText(''); setSubj(''); setG([]); setAt(''); await load(); goTop(); } catch (e) { setErr(e.message); } setBusy(false); return undefined;
  };
  const state = async (c, s) => { if (s === 'stop' && !window.confirm(`बाक़ी ${c.left} लोगों को भेजना हमेशा के लिए बंद करें?`)) return; try { await apiPost(`/api/msg/camp/${c.id}/state`, { state: s }); } catch (e) { setErr(e.message); } load(); };
  const step = (n, l) => <h3 style={{ margin: '0 0 8px', fontSize: 15.5, fontWeight: 900 }}><span style={{ background: C.ink, color: '#fff', borderRadius: 8, padding: '1px 8px', marginRight: 7 }}>{n}</span>{l}</h3>;
  return <>
    {ok && <div role="status" style={{ ...card, marginRight: 56, background: '#f0fdf4', borderColor: '#bbf7d0', color: '#166534', fontWeight: 800 }}>{ok}</div>}<Err>{err}</Err>
    <section style={{ ...card, marginRight: 56 }}>{step(1, 'किसे')}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{WHO.map(([k, l]) => <button key={k} type="button" aria-pressed={g.includes(k)} onClick={() => flip(k)} style={chip(g.includes(k))}>{l}</button>)}</div>
      <div style={{ marginTop: 9 }}><F l="सिर्फ़ किसी एक गाड़ी वाले (मर्ज़ी)" placeholder="जैसे: Activa" v={m} set={setM} /></div>
      {cnt && <div aria-live="polite" style={{ fontSize: 14 }}><b style={{ fontSize: 18 }}>{cnt.n}</b> लोग{cnt.n > 0 && <span style={{ color: C.sub }}> · {cnt.email} का ईमेल है{cnt.some.length ? ` · ${cnt.some.slice(0, 3).join(', ')}…` : ''}</span>}</div>}
    </section>
    <section style={card}>{step(2, 'क्या')}
      <label style={{ fontSize: 13, fontWeight: 800, display: 'block', marginBottom: 9 }}>तैयार संदेश<select value={t} onChange={e => pick(d, e.target.value)} style={fld}><option value="">— चुनें, या नीचे ख़ुद लिखें —</option>{['promo', 'svc'].map(k => <optgroup key={k} label={k === 'promo' ? 'बधाई और ऑफ़र' : 'काम की सूचना'}>{d.tpls.filter(x => x.kind === k).map(x => <option key={x.id} value={x.id}>{x.i} {x.name}</option>)}</optgroup>)}</select></label>
      {!ai ? <button type="button" onClick={() => setAi(true)} style={{ ...act, marginBottom: 9 }}>✨ AI से लिखवाएँ</button> : <Writer got={r => { setSubj(r.subj); setText(r.text); }} />}
      {need.includes(FEST) && <><F l="त्योहार" need v={val(FEST)} set={put(FEST, 'त्योहार')} list="vp-fest" placeholder="जैसे: दिवाली" /><datalist id="vp-fest">{d.fests.map(f => <option key={f.id} value={f.name} />)}</datalist></>}
      {need.includes(OFFER) && <F l="ऑफ़र (ख़ाली छोड़ें तो यह पंक्ति नहीं जाएगी)" v={val(OFFER)} set={put(OFFER, 'ऑफ़र')} placeholder="जैसे: Accessories पर 20% छूट" />}{need.includes(TALK) && <F l="क्या बताना है" need v={val(TALK)} set={put(TALK, 'बात')} placeholder="जैसे: 26 जनवरी को शोरूम बंद रहेगा" />}{need.includes(DAY) && <F l="तारीख़" type="date" min={today()} v={v.d || ''} set={put(DAY)} />}
      <label style={{ fontSize: 13, fontWeight: 800, display: 'block' }}>संदेश<textarea value={text} onChange={e => setText(e.target.value)} rows={8} placeholder={'नमस्ते {नाम} जी 🙏\n…'} style={{ ...fld, lineHeight: 1.5 }} /></label>
      {text && <details style={{ marginTop: 8 }} open><summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 13.5 }}>👁️ ग्राहक को ऐसा दिखेगा</summary><div style={{ whiteSpace: 'pre-wrap', background: '#ecfdf5', borderRadius: 10, padding: 10, fontSize: 14, lineHeight: 1.5, marginTop: 5, overflowWrap: 'anywhere' }}><Rich t={seen} /></div></details>}
    </section>
    <section style={card}>{step(3, 'किस रास्ते और कब')}
      <label style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0', opacity: canMail ? 1 : .6 }}><input type="checkbox" disabled={!canMail} checked={canMail && ch.includes('email')} onChange={() => setCh(ch.includes('email') ? ch.filter(x => x !== 'email') : ['email', ...ch])} style={{ width: 20, height: 20 }} /><span><b>📧 ईमेल</b> <span style={small}>{canMail ? `मुफ़्त · आज ${d.used.email} / ${d.cap.email}` : d.st.email.why}</span></span></label>
      <label style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0', borderTop: `1px solid ${C.line}`, opacity: smsOk ? 1 : .6 }}><input type="checkbox" disabled={!smsOk} checked={smsOk && ch.includes('sms')} onChange={() => setCh(ch.includes('sms') ? ch.filter(x => x !== 'sms') : [...ch, 'sms'])} style={{ width: 20, height: 20 }} /><span><b>📱 SMS</b> <span style={small}>{smsOk ? `जिनका ईमेल नहीं${ch.includes('email') ? '' : ' (और बाक़ी सब)'} · आज ${d.used.sms} / ${d.cap.sms}` : !d.st.sms.ok ? d.st.sms.why : 'चुने हुए संदेश का DLT ID नहीं भरा'}</span></span></label>
      {smsOk && ch.includes('sms') && <div style={{ ...small, margin: '0 0 6px 30px' }}>SMS में DLT वाला ही जाएगा: “{fill(T.sms, { 'नाम': 'Ramesh Kumar', 'गाड़ी': 'SP 125', ...vars })}”{!isGsm(val(OFFER) + val(TALK)) && ' ऑफ़र हिंदी में है, इसलिए SMS महँगा पड़ेगा।'}</div>}
      <div style={{ padding: '8px 0', borderTop: `1px solid ${C.line}`, fontSize: 14 }}><b>💬 WhatsApp</b> <span style={small}>बाक़ी लोगों की सूची बनेगी, एक-एक बटन दबाकर भेजेंगे</span></div>
      <F l="कब (ख़ाली = अभी)" type="datetime-local" v={at} set={setAt} hint="सुबह 10 से शाम 8 के बीच ही जाता है" />
      <button type="button" disabled={busy || !cnt?.n} onClick={go} style={{ ...btn(cnt?.n ? C.green : '#94a3b8'), width: '100%', padding: 14, fontSize: 16 }}>{busy ? '⏳…' : cnt?.n ? `📣 ${cnt.n} लोगों के लिए लगाएँ` : '📣 पहले लोग चुनें'}</button>
    </section>
    <h3 style={{ fontSize: 15.5, fontWeight: 900, margin: '14px 0 6px' }}>📤 भेजे जा रहे और भेजे हुए</h3>
    {!d.camps.length && <div style={{ ...card, color: C.sub, fontSize: 14 }}>अभी किसी को एक साथ नहीं भेजा।</div>}
    {d.camps.map(c => { const s = c.at > Date.now() && c.state === 'run' ? [`🕙 ${new Date(c.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} को जाएगा`, C.blue] : c.state === 'done' && c.wa > 0 ? ['💬 WhatsApp बाक़ी', '#128C7E'] : ST[c.state] || ST.done, gone = c.sent + c.waDone; return <article key={c.id} style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ fontSize: 15, overflowWrap: 'anywhere' }}>{c.title}</b><b style={{ fontSize: 13, color: s[1], whiteSpace: 'nowrap' }}>{s[0]}</b></div>
      <div style={{ height: 8, background: C.line, borderRadius: 6, margin: '7px 0', overflow: 'hidden' }}><div style={{ width: `${c.total ? gone / c.total * 100 : 0}%`, height: '100%', background: GOOD }} /></div>
      <div style={{ fontSize: 13.5 }}>{[`${c.total} में से ${gone} को गया`, c.left && `${c.left} बाक़ी`, c.fail && `${c.fail} नहीं गए`, c.wa && `${c.wa} WhatsApp से भेजने हैं`, c.skip && `${c.skip} ने मना किया`].filter(Boolean).join(' · ')}</div>{c.note && c.state === 'run' && <div style={{ ...small, color: '#b45309', fontWeight: 700 }}>{c.note}</div>}
      <div style={{ ...small }}>{fmt(String(c.on).slice(0, 10))} · {c.by}</div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7 }}>{c.wa > 0 && c.state !== 'stop' && <button type="button" onClick={() => setWa(c)} style={btn('#128C7E')}>💬 WhatsApp से भेजें ({c.wa})</button>}{c.state === 'run' && c.left > 0 && <button type="button" onClick={() => state(c, 'pause')} style={act}>⏸️ रोकें</button>}{c.state === 'pause' && <button type="button" onClick={() => state(c, 'run')} style={{ ...act, color: GOOD }}>▶️ फिर चालू</button>}{['run', 'pause'].includes(c.state) && <button type="button" onClick={() => state(c, 'stop')} style={{ ...act, color: BAD }}>⛔ बंद करें</button>}</div>
    </article>; })}
    {wa && <WaQueue c={wa} close={() => { setWa(null); load(); }} />}
  </>;
}
/** 💬 एक-एक करके: बटन दबाओ → WhatsApp खुले → वापस आओ, अगला नाम सामने */
function WaQueue({ c, close }) {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [i, setI] = useState(0);
  useEffect(() => { apiFetch(`/api/msg/camp/${c.id}`).then(setD).catch(e => setErr(e.message)); }, [c.id]);
  const l = useMemo(() => (d?.list || []).filter(x => x.st === 'm'), [d]), x = l[i], text = x && fill(d.text, { ...varsOf(d.vars), 'नाम': nice(x.n), 'गाड़ी': x.v, 'नंबर': x.r });
  const mark = () => { apiPost(`/api/msg/camp/${c.id}/mark`, { p: x.p }).catch(e => setErr(e.message)); setTimeout(() => setI(k => k + 1), 700); };
  return <BottomSheet title={`💬 ${c.title}`} close={close}><Err>{err}</Err>{!d && !err && <p style={{ textAlign: 'center', padding: 20 }}>⏳…</p>}
    {d && !x && <div style={{ textAlign: 'center', padding: 24 }}><div style={{ fontSize: 34 }}>🎉</div><b>सबको भेज दिया।</b></div>}
    {x && <><div style={{ ...small, marginBottom: 6 }}>{i + 1} / {l.length}</div><b style={{ fontSize: 19 }}>{nice(x.n) || x.p}</b><div style={small}>{[x.p, x.v].filter(Boolean).join(' · ')}</div><div style={{ whiteSpace: 'pre-wrap', background: '#ecfdf5', borderRadius: 10, padding: 10, fontSize: 14, lineHeight: 1.5, margin: '10px 0', maxHeight: '32vh', overflowY: 'auto' }}><Rich t={text} /></div>
      <a href={waUrl(x.p, text)} target="_blank" rel="noreferrer" onClick={mark} style={{ ...btn('#128C7E'), display: 'block', textAlign: 'center', textDecoration: 'none', padding: 15, fontSize: 17 }}>💬 WhatsApp खोलें</a><button type="button" onClick={() => setI(i + 1)} style={{ ...act, width: '100%', marginTop: 8 }}>इन्हें छोड़ें →</button></>}
  </BottomSheet>;
}
