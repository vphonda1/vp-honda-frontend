// ════════════════════════════════════════════════════════════════════════════
// components/SmsBox.jsx — 📱 code का SMS: चालू है या क्यों नहीं जा रहा (ग्राहक ऐप → "code भेजें", सिर्फ़ मालिक) 🆕
// ════════════════════════════════════════════════════════════════════════════
// यही SMS ग्राहक के code और (ईमेल न जाए तो) स्टाफ़ के OTP में जाता है. server: /api/cust/sms (backend utils/otpSms.js)
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, apiPost, apiPut } from '../utils/apiConfig';
import { C, btn, card, F, Err } from './EntryKit';
import { small, GOOD, BAD } from './DashKit';

const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'अभी' : m < 60 ? `${m} मिनट पहले` : `${Math.round(m / 60)} घंटे पहले`; };
const Line = ({ ok, t, d }) => <div style={{ display: 'flex', gap: 9, borderTop: `1px solid ${C.line}`, padding: '9px 0' }}><span>{ok ? '✅' : '⚠️'}</span><span style={{ minWidth: 0, overflowWrap: 'anywhere' }}><b style={{ fontSize: 14.5 }}>{t}</b>{d && <span style={{ ...small, display: 'block', lineHeight: 1.5 }}>{d}</span>}</span></div>;
export default function SmsBox() {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(''), [p, setP] = useState(''), [mid, setMid] = useState('');
  const run = useCallback(async (k, fn, say) => { setBusy(k); setErr(''); setOk(''); try { const r = await fn(); setD(r); say?.(r); } catch (e) { setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message); } setBusy(''); }, []);
  useEffect(() => { run('get', () => apiFetch('/api/cust/sms')); }, [run]);
  const test = () => run('test', () => apiPost('/api/cust/sms/test', { p }), r => (r.test.ok ? setOk('✅ Fast2SMS ने ले लिया। फ़ोन पर 123456 वाला SMS देखें।') : setErr(`SMS नहीं गया। ${r.test.why}`)));
  const choose = m => run('mid', () => apiPut('/api/cust/sms', { mid: m }), () => { setMid(''); setOk(m ? '✅ अब इसी template से जाएगा। नीचे से जाँच लें।' : '✅ ऐप ख़ुद चुनेगा'); });
  const copy = () => navigator.clipboard?.writeText(d.ask).then(() => setOk('✅ copy हो गया')).catch(() => {});
  return <section style={{ ...card, marginTop: 12 }} aria-label="code का SMS">
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}><b style={{ fontSize: 16 }}>📱 code का SMS अपने-आप</b><button type="button" disabled={!!busy} onClick={() => run('get', () => apiFetch('/api/cust/sms?new=1'))} style={{ ...btn('#fff', C.ink, C.line), padding: '8px 12px' }}>{busy === 'get' ? '⏳' : '🔄 ताज़ा'}</button></div>
    {!d ? !err && <p style={small}>⏳ Fast2SMS से पूछ रहे हैं…</p> : <>
      <Line ok={d.key} t={d.key ? 'Fast2SMS की key लगी है' : 'Fast2SMS की key नहीं है'} d={d.key ? d.err || `Sender ID: ${d.sender}${d.wallet !== null ? ` · wallet में ₹${d.wallet}` : ''}` : 'Render → vp-honda-backend → Environment में FAST2SMS_API_KEY डालें।'} />
      {d.key && <Line ok={!!d.pick} t={d.pick ? `OTP वाला template: ${d.pick.mid}${d.pick.by === 'me' ? ' (आपका चुना)' : ''}` : 'OTP वाला DLT template नहीं मिला'} d={d.pick ? d.pick.text || 'शब्द Fast2SMS की सूची में नहीं दिखे, जाँच का SMS भेजकर देख लें।' : d.odd ? 'Fast2SMS से सूची आई, पर ऐप उसे पढ़ नहीं पाया। नीचे "template ख़ुद चुनना" में Message ID भर दें।' : d.list.length ? `Fast2SMS में ${d.list.length} template मिले, पर code भेजने वाला कोई नहीं। नीचे वाला DLT पर मंज़ूर कराएँ।` : 'Fast2SMS के DLT Manager में अभी कोई template नहीं जुड़ा है।'} />}
      {d.last && <Line ok={d.last.ok} t={d.last.ok ? 'पिछला SMS चला गया' : 'पिछला SMS नहीं गया'} d={`${d.last.to} · ${ago(d.last.at)}${d.last.ok ? ` · ${d.last.by}` : ` · ${d.last.why}`}`} />}
      {d.key && !d.pick && !(d.last?.ok && d.last.via === 'q') && <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 12, padding: 11, margin: '4px 0 10px' }}><b style={{ fontSize: 14 }}>आज ही SMS चालू करना हो</b><p style={{ margin: '6px 0 8px', fontSize: 14.5, lineHeight: 1.55 }}>Fast2SMS → Account Setting → API Key → "API Access" और "Quick API Access" दोनों चालू करें। आपके मोबाइल पर आया OTP डालें, फिर यहाँ नीचे से जाँच का SMS भेजें। एक SMS का दाम वहीं बटन के साथ लिखा रहता है।</p><a href="https://www.fast2sms.com/" target="_blank" rel="noreferrer" style={{ ...btn('#fff', C.ink, C.line), display: 'inline-block', padding: '9px 12px', textDecoration: 'none' }}>Fast2SMS खोलें</a></div>}
      {d.key && !d.pick && <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 12, padding: 11, margin: '4px 0 10px' }}><b style={{ fontSize: 14 }}>DLT पर यही शब्द दर्ज करें</b><p style={{ margin: '6px 0', fontSize: 14.5, lineHeight: 1.5, overflowWrap: 'anywhere' }}>{d.ask}</p><button type="button" onClick={copy} style={{ ...btn('#fff', C.ink, C.line), padding: '9px 12px' }}>📋 copy करें</button><p style={{ ...small, margin: '8px 0 0', lineHeight: 1.55 }}>श्रेणी: Service Implicit। मंज़ूर होते ही Fast2SMS → DLT Manager में यह template जोड़ें, फिर यहाँ "ताज़ा" दबाएँ। ऐप ख़ुद उठा लेगा।</p></div>}
      {d.key && <details style={{ borderTop: `1px solid ${C.line}`, padding: '9px 0' }}><summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 14 }}>template ख़ुद चुनना</summary>
        {d.list.filter(t => t.fit).map(t => <button key={t.mid} type="button" disabled={!!busy} aria-pressed={d.pick?.mid === t.mid} onClick={() => choose(t.mid)} style={{ ...btn('#fff', C.ink, d.pick?.mid === t.mid ? GOOD : C.line), display: 'block', width: '100%', textAlign: 'left', marginTop: 7, fontWeight: 600, fontSize: 13.5, lineHeight: 1.45 }}><b>{t.mid} · {t.sender}</b><br />{t.text}</button>)}
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginTop: 8 }}><div style={{ flex: 1, minWidth: 0 }}><F l="Message ID" inputMode="numeric" placeholder="DLT Manager का छोटा नंबर" v={mid} set={v => setMid(v.replace(/\D/g, ''))} /></div><button type="button" disabled={!mid || !!busy} onClick={() => choose(mid)} style={{ ...btn(mid ? C.ink : '#94a3b8'), marginBottom: 9 }}>लगाएँ</button></div>
        {d.pick?.by === 'me' && <button type="button" disabled={!!busy} onClick={() => choose('')} style={btn('#fff', C.ink, C.line)}>फिर अपने-आप चुनने दें</button>}</details>}
      {d.key && <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', borderTop: `1px solid ${C.line}`, paddingTop: 9 }}><div style={{ flex: 1, minWidth: 0 }}><F l="जाँच: किस मोबाइल पर" type="tel" inputMode="numeric" maxLength={10} v={p} set={v => setP(v.replace(/\D/g, ''))} /></div><button type="button" disabled={p.length !== 10 || !!busy} onClick={test} style={{ ...btn(p.length === 10 ? C.green : '#94a3b8'), marginBottom: 9 }}>{busy === 'test' ? '⏳…' : 'SMS भेजें'}</button></div>}
    </>}
    <Err>{err}</Err>{ok && <div role="status" style={{ color: GOOD, fontWeight: 800, fontSize: 14, marginTop: 4 }}>{ok}</div>}{d?.last && !d.last.ok && !err && <div style={{ color: BAD, fontWeight: 700, fontSize: 13.5, marginTop: 4 }}>जब तक SMS नहीं जाता, ऊपर वाला WhatsApp बटन चलता रहेगा।</div>}
  </section>;
}
