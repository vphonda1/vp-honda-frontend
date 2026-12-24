// ════════════════════════════════════════════════════════════════════════════
// components/MsgTpl.jsx — 📝 सारे तैयार संदेश: ईमेल / WhatsApp के शब्द, SMS का DLT वाला रूप 🆕   (रिमाइंडर → 📝 Template)
// ════════════════════════════════════════════════════════════════════════════
// मालिक: बदलना, अपना नया बनाना, ✨ लिखवाना, DLT ID भरना. स्टाफ़: पढ़ना और WhatsApp के लिए copy.
// तैयार संदेश backend utils/msgTemplates.js में; बदला हुआ database में.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
import { apiFetch, apiPost, apiPut, apiDelete } from '../utils/apiConfig';
import { loadTexts, dropTexts, fill, varsOf, smsGuess, isGsm } from '../utils/msgText';
import { C, btn, card, chip, fld, F, Err, Seg, CopyBtn, today } from './EntryKit';
import { small, GOOD, BAD } from './DashKit';
import BottomSheet from './BottomSheet';
import { Rich } from './MsgTabs';

const act = { ...btn('#fff', C.ink, C.line), padding: '8px 11px', fontSize: 13.5 };
export const SHOW = { 'नाम': 'रमेश कुमार', 'गाड़ी': 'SP 125', 'नंबर': 'MP04AB1234', 'सर्विस': 'दूसरी', d: today(), 'रक़म': '₹2,500', 'त्योहार': 'दिवाली', 'ऑफ़र': 'आपका ऑफ़र', 'बात': 'आपकी बात', 'समय': '11:00', 'ग्राहक': 'रमेश कुमार', 'रिश्ता': 'आपकी पत्नी' };
const dltOf = t => String(t || '').replace(/\{([^{}\n]{1,24})\}/g, '{#var#}');
/** ✨ विषय और लहजा बताओ, संदेश लिखा हुआ मिले */
export function Writer({ got, start = '' }) {
  const [w, setW] = useState(start), [tone, setTone] = useState('warm'), [n, setN] = useState(0), [busy, setBusy] = useState(false), [note, setNote] = useState('');
  const go = async () => { setBusy(true); setNote(''); try { const r = await apiPost('/api/msg/ai', { what: w, tone, turn: n }); setN(n + 1); got(r); setNote(r.ai ? '✨ AI ने लिख दिया। पढ़कर ठीक कर लें।' : r.noKey ? 'AI की key Render में नहीं है, इसलिए ऐप ने अपना तैयार मसौदा दिया है।' : 'AI से जवाब नहीं आया, इसलिए ऐप का तैयार मसौदा दिया है।'); } catch (e) { setNote(`❌ ${e.message}`); } setBusy(false); };
  return <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: 12, padding: 10, marginBottom: 10 }}>
    <F l="✨ किस बारे में लिखवाना है" placeholder="जैसे: दिवाली पर पुरानी गाड़ी बदलने का ऑफ़र" v={w} set={setW} />
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>{[['warm', 'आदर से'], ['short', 'छोटा'], ['fun', 'जोश से'], ['firm', 'साफ़ और सख़्त']].map(([k, l]) => <button key={k} type="button" aria-pressed={tone === k} onClick={() => setTone(k)} style={{ ...chip(tone === k), padding: '6px 10px' }}>{l}</button>)}</div>
    <button type="button" disabled={busy || w.trim().length < 3} onClick={go} style={{ ...btn(w.trim().length < 3 ? '#94a3b8' : '#6d28d9'), width: '100%' }}>{busy ? '⏳ लिखा जा रहा है…' : n ? '🔄 दूसरा लिखवाएँ' : '✨ लिखवाएँ'}</button>
    <div role="status" style={{ ...small, marginTop: note ? 6 : 0, fontWeight: 700, color: note.startsWith('❌') ? BAD : C.sub }}>{note}</div>
    <div style={{ ...small, marginTop: 4 }}>बाहर सिर्फ़ यह विषय जाता है, किसी ग्राहक का नाम या नंबर नहीं।</div>
  </div>;
}
export default function MsgTpl() {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [kind, setKind] = useState(''), [open, setOpen] = useState(null), [dlt, setDlt] = useState(false);
  const load = () => { dropTexts(); return loadTexts(true).then(async x => { if (x.owner) { const a = await apiFetch('/api/msg/all').catch(() => null); if (a) x = { ...x, list: a.tpls, st: a.st }; } setD(x); setErr(''); }).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)); };
  useEffect(() => { load(); }, []);
  if (!d) return <><Err>{err}</Err>{!err && <div style={{ ...card, textAlign: 'center', padding: 30, color: C.sub }}>⏳ संदेश आ रहे हैं…</div>}</>;
  const l = d.list.filter(x => !kind || (kind === 'own' ? x.own : x.kind === kind));
  return <>
    {msg && <div role="status" style={{ ...card, marginRight: 56, fontWeight: 800, color: msg.startsWith('❌') ? BAD : GOOD }}>{msg}</div>}
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '0 56px 10px 0' }}>{[['', `सब ${d.list.length}`], ['svc', 'काम की सूचना'], ['promo', 'बधाई और ऑफ़र'], ...(d.owner ? [['own', 'मेरे बनाए']] : [])].map(([k, t]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} style={chip(kind === k)}>{t}</button>)}</div>
    {d.owner && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}><button type="button" onClick={() => setOpen({ own: 1, fresh: 1, i: '✍️', name: '', kind: 'promo', subj: '', text: 'नमस्ते {नाम} जी 🙏\n\n', sms: '', std: {} })} style={btn(C.green)}>➕ नया template</button><button type="button" onClick={() => setDlt(true)} style={btn('#fff', C.ink, C.line)}>📋 DLT में दर्ज करने की सूची</button></div>}
    {!l.length && <div style={{ ...card, textAlign: 'center', padding: 24 }}><b>अभी कोई अपना template नहीं बनाया।</b></div>}
    {l.map(x => <article key={x.id} style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}><b style={{ fontSize: 15.5 }}>{x.i} {x.name}</b><span style={{ ...small, whiteSpace: 'nowrap', color: x.dlt ? GOOD : C.sub, fontWeight: 700 }}>{x.dlt ? '📱 SMS तैयार' : x.sms ? '📱 DLT ID बाक़ी' : 'SMS नहीं'}</span></div>
      <div style={{ whiteSpace: 'pre-wrap', fontSize: 13.5, lineHeight: 1.5, background: C.soft, borderRadius: 10, padding: '8px 10px', margin: '7px 0', overflowWrap: 'anywhere' }}><Rich t={fill(x.text, varsOf(SHOW))} /></div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{d.owner && <button type="button" onClick={() => setOpen(x)} aria-label={`${x.name} बदलें`} style={act}>✏️ बदलें</button>}<CopyBtn text={x.text}>📋 Copy</CopyBtn></div>
    </article>)}
    {open && <Edit x={open} close={() => setOpen(null)} done={t => { setOpen(null); setMsg(t); load(); }} />}
    {dlt && <Dlt list={d.list} close={() => setDlt(false)} />}
  </>;
}
function Edit({ x, close, done }) {
  const [f, setF] = useState({ name: x.name, kind: x.kind, subj: x.subj, text: x.text, sms: x.sms || '', dlt: x.dlt === 1 ? '' : x.dlt || '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false), S = k => v => setF(o => ({ ...o, [k]: v }));
  const parts = smsGuess(f.sms), moved = !x.fresh && x.dlt && f.sms.trim() !== (x.sms || ''), save = async () => {
    setBusy(true); setErr(''); try { if (x.fresh) { await apiPost('/api/msg/tpl', f); done('✅ नया template बन गया'); } else { const r = await apiPut('/api/msg/tpl', { id: x.id, ...f }); done(r.dltChanged ? '✅ सेव हुआ। SMS के शब्द बदले हैं: DLT पर नया template मंज़ूर कराकर उसका ID भरें, वरना SMS नहीं जाएगा।' : '✅ सेव हुआ'); } } catch (e) { setErr(e.message); setBusy(false); } };
  const area = (k, l, rows, hint) => <label style={{ fontSize: 13, fontWeight: 800, display: 'block', marginBottom: 9 }}>{l}<textarea value={f[k]} onChange={e => S(k)(e.target.value)} rows={rows} style={{ ...fld, lineHeight: 1.5 }} />{hint}</label>;
  return (
    <BottomSheet title={x.fresh ? '➕ नया template' : `✏️ ${x.name}`} close={close} wide>
      <Err>{err}</Err><Writer start={x.fresh ? '' : x.name} got={r => setF(o => ({ ...o, subj: r.subj, text: r.text, ...(o.dlt ? {} : { sms: r.sms }) }))} />
      {x.own && <><F l="नाम" need v={f.name} set={S('name')} placeholder="जैसे: मानसून कैंप" /><Seg v={f.kind} set={S('kind')} options={[['promo', '🎁 बधाई / ऑफ़र'], ['svc', '📌 काम की सूचना']]} /></>}
      {area('text', 'संदेश (ईमेल और WhatsApp)', 9, <span style={{ ...small, display: 'block', fontWeight: 600 }}>{'{नाम} {गाड़ी} {नंबर} {तारीख़} {रक़म} {ऑफ़र} {त्योहार} {बात}'} अपने-आप भरते हैं। जिस पंक्ति की जानकारी न हो वह पंक्ति नहीं जाती। *तारे* के बीच का हिस्सा मोटा दिखता है।</span>)}
      <F l="ईमेल का विषय" v={f.subj} set={S('subj')} />
      {area('sms', 'SMS (अंग्रेज़ी अक्षरों में लिखें, सस्ता पड़ता है)', 4, <span style={{ ...small, display: 'block', fontWeight: 600, color: parts > 1 ? BAD : C.sub }}>{f.sms ? `क़रीब ${parts} SMS का पैसा लगेगा${isGsm(f.sms.replace(/\{[^}]*\}/g, '')) ? '' : '। हिंदी अक्षर हैं, इसलिए 70 अक्षर में ही एक SMS पूरा हो जाता है'}` : 'ख़ाली छोड़ें तो SMS नहीं जाएगा'}</span>)}
      {moved && <div style={{ background: '#fff7ed', color: '#9a3412', borderRadius: 10, padding: 9, fontSize: 13.5, fontWeight: 700, marginBottom: 9 }}>⚠️ यह SMS DLT पर मंज़ूर है। एक अक्षर भी बदला तो नया template मंज़ूर कराना होगा।</div>}
      {f.sms && <F l="DLT Template ID" inputMode="numeric" v={f.dlt} set={v => S('dlt')(v.replace(/\D/g, ''))} hint="मंज़ूरी के बाद Vi (vilpower) पर मिला 19 अंकों का नंबर" />}
      <button type="button" disabled={busy} onClick={save} style={{ ...btn(C.green), width: '100%', padding: 13, fontSize: 16 }}>{busy ? '⏳…' : '✅ सेव करें'}</button>
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>{!x.own && (f.text !== x.std.text || f.sms !== x.std.sms || f.subj !== x.std.subj) && <button type="button" onClick={() => setF(o => ({ ...o, ...x.std }))} style={act}>↩️ पहले वाला लाएँ</button>}{x.own && !x.fresh && <button type="button" onClick={async () => { if (!window.confirm(`"${x.name}" हटाएँ?`)) return; try { await apiDelete(`/api/msg/tpl/${x.id}`); done('🗑️ हट गया'); } catch (e) { setErr(e.message); } }} style={{ ...act, color: BAD }}>🗑️ हटाएँ</button>}</div>
    </BottomSheet>
  );
}
/** DLT पोर्टल पर क्या-क्या दर्ज कराना है: शब्द हूबहू, श्रेणी के साथ */
function Dlt({ list, close }) {
  const l = list.filter(x => x.sms), line = (x, i) => `${i + 1}. ${x.name}\nTemplate name: VPH_${x.id.toUpperCase()}\nType: ${x.kind === 'svc' ? 'Service (Implicit)' : 'Promotional'}\n${dltOf(x.sms)}`;
  return <BottomSheet title="📋 DLT में दर्ज करने वाले SMS" close={close} wide>
    <div style={{ fontSize: 13.5, lineHeight: 1.6, marginBottom: 10 }}>vilpower.in पर Entity ID मिलने के बाद <b>Content Template</b> वाले हिस्से में एक-एक जोड़ें। शब्द यही रखें और जहाँ <b>{'{#var#}'}</b> है वहाँ portal का variable लगाएँ। दुकान का नंबर 9713394738 भी portal की <b>CTA / Whitelist</b> सूची में जोड़ें, वरना template रुक सकता है।<br />मंज़ूरी के बाद मिला Template ID उसी संदेश के ✏️ में भर दें।<br /><b>पहले ये 6 दर्ज कराएँ:</b> सर्विस का समय, सर्विस निकल गई, बीमा, उधारी (दोनों), पैसा मिला।</div>
    <CopyBtn text={l.map(line).join('\n\n')}>📋 सब एक साथ copy</CopyBtn>
    {l.map((x, i) => <div key={x.id} style={{ borderTop: `1px solid ${C.line}`, padding: '9px 0', marginTop: 8 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ fontSize: 14 }}>{i + 1}. {x.name}</b><span style={{ ...small, color: x.dlt ? GOOD : C.sub }}>{x.dlt ? '✅ ID भरा है' : x.kind === 'svc' ? 'Service' : 'Promotional'}</span></div><div style={{ fontSize: 13.5, margin: '4px 0', overflowWrap: 'anywhere' }}>{dltOf(x.sms)}</div><CopyBtn text={dltOf(x.sms)}>📋 Copy</CopyBtn></div>)}
  </BottomSheet>;
}

