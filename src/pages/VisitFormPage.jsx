// ════════════════════════════════════════════════════════════════════════════
// pages/VisitFormPage.jsx — 👁️ showroom में आए लोग: नाम, नंबर, किसलिए, साथ कौन 🆕   (📝 फ़ॉर्म → "Showroom में आए लोग", या /visit-form)
// ════════════════════════════════════════════════════════════════════════════
// सेव → हर नंबर के लिए स्वागत का WhatsApp तैयार: 6 अंकों का code, ऐप का link, group का link. वे code बता दें → नंबर पक्का ✓
// जो गाड़ी लेने आया वह इंक्वायरी में भी जाता है; साथ वाले सिर्फ़ नंबर सूची में ("साथ में आए"), इंक्वायरी में नहीं गिने जाते.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { Page, Section, F, Pick, Err, C, btn, chip, card, fld, grid2, today, goTop, useFormNav } from '../components/EntryKit';
import { wa } from '../components/InviteSheet';

const WHY = [['Purchase', '🏍️ गाड़ी लेनी है'], ['Look', '👀 देखने आए'], ['Service', '🔧 सर्विस'], ['Spare Parts', '🔩 Parts'], ['Insurance', '🛡️ बीमा / RTO'], ['General Inquiry', '💬 दूसरी बात']], REL = ['परिवार', 'दोस्त', 'साथ में', 'दूसरा'];
const FROM = ['Walk-in', 'Phone', 'WhatsApp', 'जान-पहचान', 'Facebook', 'अन्य'], blank = () => ({ formId: `v-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, name: '', phone: '', purpose: 'Purchase', model: '', budget: '', source: 'Walk-in', notes: '', next: '', email: '', ok: false, party: [] }), num10 = v => v.replace(/\D/g, '').slice(0, 10);

export default function VisitFormPage() {
  const go = useFormNav(), [f, setF] = useState(blank), [err, setErr] = useState(''), [bad, setBad] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(null), [models, setModels] = useState([]), S = k => v => { setErr(''); setBad(''); setF(x => ({ ...x, [k]: v })); };
  useEffect(() => { apiFetch('/api/price-list').then(d => setModels([...new Set((d?.rows || []).filter(r => r.type === 'model').map(r => r.model))])).catch(() => {}); }, []);
  const party = (i, o) => S('party')(f.party.map((x, j) => (j === i ? { ...x, ...o } : x)));
  const save = async () => {
    const stop = (k, m) => { setBad(k); setErr(m); goTop(); }; if (f.name.trim().length < 2) return stop('name', 'नाम भरें।'); if (f.phone.length !== 10) return stop('phone', 'मोबाइल 10 अंकों का भरें।'); if (f.party.some(x => x.phone && x.phone.length !== 10)) return stop('party', 'साथ वाले का मोबाइल 10 अंकों का भरें, या ख़ाली छोड़ें।'); if (!f.ok) return stop('ok', 'पहले उनसे पूछ लें कि संदेश भेज सकते हैं, फिर निशान लगाएँ।');
    setBusy(true); setErr(''); try { const r = await apiPost('/api/cust/visit', f); setDone(r); goTop(); window.dispatchEvent(new Event('vp-visit')); } catch (e) { setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं।' : e.message); goTop(); } setBusy(false); return undefined;
  };
  const head = { icon: '👁️', title: 'Showroom में आए लोग', sub: 'नंबर लें, स्वागत भेजें, जुड़े रहें', color: '#7c3aed' };
  if (done) return <Page {...head}><Done d={done} buy={f.purpose === 'Purchase'} fresh={() => { setF(blank()); setDone(null); goTop(); }} go={go} f={f} /></Page>;
  return <Page {...head}><Err>{err}</Err>
    <Section title="कौन आया">
      <F name="name" l="नाम" need v={f.name} set={S('name')} bad={bad === 'name'} />
      <F name="phone" l="मोबाइल" need type="tel" inputMode="numeric" maxLength={10} v={f.phone} set={v => S('phone')(num10(v))} bad={bad === 'phone'} hint="WhatsApp वाला नंबर लें" />
      <b style={{ fontSize: 13 }}>किसलिए आए</b><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '4px 0 10px' }}>{WHY.map(([k, l]) => <button key={k} type="button" aria-pressed={f.purpose === k} onClick={() => S('purpose')(k)} style={chip(f.purpose === k)}>{l}</button>)}</div>
      {['Purchase', 'Look'].includes(f.purpose) && <><F l="कौन सी गाड़ी" list="vp-vm" placeholder="जैसे: SHINE 125" v={f.model} set={S('model')} /><datalist id="vp-vm">{models.map(m => <option key={m} value={m} />)}</datalist></>}
    </Section>
    <Section title={`साथ में कौन आया${f.party.length ? ` (${f.party.length})` : ''}`}>
      {f.party.map((x, i) => <div key={i} style={{ borderTop: i ? `1px solid ${C.line}` : 0, paddingTop: i ? 8 : 0 }}><div style={grid2}><F l="नाम" v={x.name} set={v => party(i, { name: v })} /><F l="मोबाइल" type="tel" inputMode="numeric" maxLength={10} v={x.phone} set={v => party(i, { phone: num10(v) })} bad={bad === 'party' && x.phone && x.phone.length !== 10} /></div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>{REL.map(r => <button key={r} type="button" aria-pressed={x.rel === r} onClick={() => party(i, { rel: r })} style={{ ...chip(x.rel === r), padding: '6px 10px' }}>{r}</button>)}<button type="button" onClick={() => S('party')(f.party.filter((_, j) => j !== i))} aria-label={`${x.name || 'यह नाम'} हटाएँ`} style={{ ...btn('#fff', C.sub, C.line), padding: '6px 10px' }}>✕</button></div></div>)}
      {f.party.length < 8 && <button type="button" onClick={() => S('party')([...f.party, { name: '', phone: '', rel: 'परिवार' }])} style={{ ...btn('#fff', C.ink, C.line), width: '100%' }}>➕ साथ वाले का नाम जोड़ें</button>}
    </Section>
    <details style={card}><summary style={{ cursor: 'pointer', fontWeight: 800 }}>और जानकारी (मर्ज़ी)</summary><div style={{ marginTop: 10 }}><div style={grid2}><F l="बजट ₹" inputMode="numeric" v={f.budget} set={v => S('budget')(v.replace(/\D/g, ''))} /><Pick l="कैसे पता चला" v={f.source} set={S('source')} options={FROM} /></div><F l="फिर फ़ोन कब करें" type="date" min={today()} v={f.next} set={S('next')} /><F l="ईमेल" type="email" autoCapitalize="none" v={f.email} set={v => S('email')(v.trim())} /><label style={{ fontSize: 13, fontWeight: 800, display: 'block' }}>क्या बात हुई<textarea rows={2} value={f.notes} onChange={e => S('notes')(e.target.value)} style={fld} /></label></div></details>
    <label style={{ ...card, display: 'flex', gap: 12, alignItems: 'center', cursor: 'pointer', ...(bad === 'ok' ? { border: `2px solid ${C.red}` } : {}) }}><input type="checkbox" checked={f.ok} onChange={e => S('ok')(e.target.checked)} style={{ width: 24, height: 24, flexShrink: 0 }} /><span style={{ fontSize: 14.5, lineHeight: 1.45 }}><b>पूछ लिया:</b> "क्या हम आपको WhatsApp पर ऑफ़र और जानकारी भेज सकते हैं?" और उन्होंने हाँ कहा।</span></label>
    <button type="button" disabled={busy} onClick={save} style={{ ...btn(C.green), width: '100%', padding: 14, fontSize: 16 }}>{busy ? '⏳ सेव हो रहा है…' : '✅ सेव करें और स्वागत भेजें'}</button>
  </Page>;
}
function Done({ d, buy, fresh, go, f }) {
  return <>
    <section style={{ ...card, background: '#f0fdf4', borderColor: '#bbf7d0', paddingRight: 58 }}><b style={{ fontSize: 17 }}>✅ {f.name.trim()} का नाम जुड़ गया</b><div style={{ fontSize: 14, marginTop: 4, lineHeight: 1.5 }}>{d.cust ? `ये पहले से हमारे ग्राहक हैं: ${d.cust.n}${d.cust.veh ? `, ${d.cust.veh}` : ''}।` : 'अब एक-एक को स्वागत भेजें। संदेश में code है, वे बता दें तो यहाँ भरें: नंबर पक्का हो जाएगा।'}</div></section>
    {d.people.map(x => <One key={x.i} x={x} id={d.id} />)}
    {!d.group && <p style={{ fontSize: 13, color: C.sub, lineHeight: 1.5 }}>संदेश में अभी WhatsApp group का link नहीं है। मालिक सेटिंग्स → "ग्राहक ऐप" में डाल सकते हैं।</p>}
    <div style={grid2}><button type="button" onClick={fresh} style={{ ...btn(C.ink), padding: 13 }}>➕ अगला नाम</button>{buy ? <button type="button" onClick={() => go(`/quotation?name=${encodeURIComponent(f.name.trim())}&phone=${f.phone}`)} style={{ ...btn('#fff', C.ink, C.line), padding: 13 }}>📋 Quotation बनाएँ</button> : <button type="button" onClick={() => go('/visitors')} style={{ ...btn('#fff', C.ink, C.line), padding: 13 }}>सूची देखें</button>}</div>
  </>;
}
function One({ x, id }) {
  const [sent, setSent] = useState(false), [v, setV] = useState(''), [m, setM] = useState(''), [ok, setOk] = useState(false), at = useRef(null);
  const check = async () => { setM(''); try { await apiPost('/api/cust/visit/ok', { id, i: x.i, code: x.code, digits: v }); setOk(true); } catch (e) { setM(e.message); } };
  return <section style={card}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ fontSize: 15.5 }}>{x.name || 'साथ वाले'}</b><b>{x.phone}</b></div>
    {ok ? <div role="status" style={{ color: '#15803d', fontWeight: 800, marginTop: 6 }}>✓ नंबर पक्का हो गया</div> : <><a href={wa(x.phone, x.text)} target="_blank" rel="noreferrer" onClick={() => { setSent(true); setTimeout(() => at.current?.focus(), 800); }} style={{ ...btn(sent ? '#fff' : '#128C7E', sent ? C.ink : '#fff', sent ? C.line : undefined), display: 'block', textAlign: 'center', textDecoration: 'none', padding: 12, margin: '8px 0', fontSize: 15 }}>💬 {sent ? 'फिर भेजें' : 'स्वागत भेजें'}</a>
      <div style={{ display: 'flex', gap: 8 }}><input ref={at} inputMode="numeric" maxLength={6} value={v} onChange={e => setV(e.target.value.replace(/\D/g, ''))} placeholder="उनका बताया code" aria-label={`${x.name || x.phone} का code`} style={{ ...fld, marginTop: 0 }} /><button type="button" disabled={v.length !== 6} onClick={check} style={btn(v.length === 6 ? C.green : '#94a3b8')}>पक्का करें</button></div>{m && <div role="alert" style={{ color: '#b91c1c', fontWeight: 700, fontSize: 13.5, marginTop: 6 }}>{m}</div>}</>}
  </section>;
}
