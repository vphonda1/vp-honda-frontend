// ════════════════════════════════════════════════════════════════════════════
// components/PermsBox.jsx — 🔐 किसको क्या दिखे (Reports → सेटिंग्स, सिर्फ़ मालिक) 🆕
// ════════════════════════════════════════════════════════════════════════════
// एक कर्मचारी चुनो → 12 हिस्सों पर टिक. टिक हटाते ही उसका मेनू, पन्ना और सर्वर, तीनों बंद (1 मिनट के अंदर).
// पूरे पद के लिए भी बदल सकते हैं. किसी के नाम पर बदला हो तो पद वाला नियम उस पर नहीं चलता. नियम: backend utils/perms.js
// ════════════════════════════════════════════════════════════════════════════
import { useState } from 'react';
import { apiPut } from '../utils/apiConfig';
import { C, btn, chip } from './EntryKit';
import { small, GOOD, BAD } from './DashKit';

const ONLY = ['मुनाफ़ा, घाटा और महीने का ख़र्च', 'खाते, लोन, OD, पेंशन, प्रॉपर्टी', 'GST, ITR, CA के काग़ज़, पक्के बिल', 'दूसरों का वेतन और किराया', 'दुकान का ख़र्च', 'सुराना का हिसाब', 'गाड़ी पर दुकान की बचत', 'कुछ भी हटाना या पुराना बदलना', 'Excel import, backup, सेटिंग्स', 'सबको एक साथ संदेश'], CUST = ['सिर्फ़ अपनी गाड़ी, सर्विस, बिल और बीमा', 'सर्विस, शिकायत, चैट, वीडियो कॉल', 'पैसा बाक़ी हो तो गाड़ी नंबर और बीमा नंबर नहीं'];
export default function PermsBox({ s, saved }) {
  // 🆕 login पन्ने पर भी यही तीन रास्ते हैं: Admin, स्टाफ़, ग्राहक
  const P = s.perms, [who, setWho] = useState(() => (P?.staff[0] ? `s:${P.staff[0].id}` : 'r:sales')), [m, setM] = useState(''); if (!P) return <p style={small}>सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं।</p>;
  const isS = who[0] === 's', id = who.slice(2), man = isS ? P.staff.find(x => x.id === id) : null, now = isS ? man?.keys || [] : P.now[id] || [], own = isS ? man?.own : JSON.stringify([...(P.now[id] || [])].sort()) !== JSON.stringify([...(P.std[id] || [])].sort());
  const put = async (keys, say) => { setM('…'); try { saved(await apiPut('/api/home/settings', { part: 'perms', value: { ...(isS ? { id } : { role: id }), keys } })); setM(say); } catch (e) { setM(`⚠️ ${e.message}`); } };
  const flip = k => { const keys = now.includes(k) ? now.filter(x => x !== k) : [...now, k]; saved({ ...s, perms: { ...P, ...(isS ? { staff: P.staff.map(x => (x.id === id ? { ...x, keys, own: true } : x)) } : { now: { ...P.now, [id]: keys } }) } }); put(keys, '✅ सेव हो गया'); };
  return <>
    <div style={{ fontWeight: 900, fontSize: 14.5 }}>👤 किस कर्मचारी को</div>
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '6px 0 10px' }}>{P.staff.map(x => <button key={x.id} type="button" aria-pressed={who === `s:${x.id}`} onClick={() => { setWho(`s:${x.id}`); setM(''); }} style={chip(who === `s:${x.id}`)}>{x.name}</button>)}</div>
    <details open={!isS} style={{ marginBottom: 10 }}><summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 13.5 }}>या पूरे पद के लिए</summary><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>{Object.entries(P.roles).map(([k, l]) => <button key={k} type="button" aria-pressed={who === `r:${k}`} onClick={() => { setWho(`r:${k}`); setM(''); }} style={chip(who === `r:${k}`)}>{l}</button>)}</div></details>
    <div style={{ background: C.soft, borderRadius: 10, padding: '9px 11px', fontSize: 13.5, lineHeight: 1.5, marginBottom: 4 }}>{isS ? <><b>{man?.name}</b>{man?.pos ? ` (${man.pos})` : ''}: {own ? 'आपने इनके नाम पर अलग से चुना है।' : `"${P.roles[man?.role] || 'बाक़ी स्टाफ़'}" वाले नियम लगे हैं।`}</> : <><b>{P.roles[id]}</b>: {P.staff.filter(x => x.role === id).map(x => x.name).join(', ') || 'इस पद पर अभी कोई नहीं'}{P.staff.some(x => x.role === id && x.own) ? '। जिनके नाम पर अलग से चुना है, उन पर यह नहीं चलेगा।' : ''}</>}</div>
    {Object.entries(P.keys).map(([k, [ic, t, d]]) => <label key={k} style={{ display: 'flex', gap: 11, alignItems: 'center', borderTop: `1px solid ${C.line}`, padding: '10px 0', cursor: 'pointer' }}><input type="checkbox" checked={now.includes(k)} onChange={() => flip(k)} style={{ width: 22, height: 22, flexShrink: 0 }} /><span style={{ minWidth: 0 }}><b style={{ fontSize: 14.5 }}>{ic} {t}</b><span style={{ ...small, display: 'block' }}>{d}</span></span></label>)}
    <div style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '8px 0 14px', flexWrap: 'wrap' }}>{own && <button type="button" onClick={() => put(null, isS ? '✅ पद वाला नियम लग गया' : '✅ शुरू वाला लग गया')} style={btn('#fff', C.ink, C.line)}>{isS ? 'पद वाला नियम लगाएँ' : 'शुरू जैसा करें'}</button>}{m && <span role="status" style={{ fontWeight: 800, fontSize: 14, color: m.startsWith('⚠️') ? BAD : GOOD }}>{m}</span>}</div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))', gap: 8 }}>{[['👑 हमेशा सिर्फ़ मालिक', ONLY], ['📱 ग्राहक को अपने ऐप में', CUST], ['✅ हर कर्मचारी को', ['अपनी हाज़िरी, छुट्टी और वेतन', 'अपने काम, SOP रिपोर्ट, चैट', 'Price List, Calendar, मदद']]].map(([t, l]) => <div key={t} style={{ border: `1px solid ${C.line}`, borderRadius: 10, padding: 10 }}><b style={{ fontSize: 13.5 }}>{t}</b><ul style={{ margin: '5px 0 0', paddingLeft: 18, fontSize: 13, lineHeight: 1.55 }}>{l.map(x => <li key={x}>{x}</li>)}</ul></div>)}</div>
  </>;
}
