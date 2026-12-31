// customer/AskBox.jsx — 🔎 "कुछ पूछना है?": अपनी गाड़ी का जवाब उसी समय, बाक़ी सीधे सही टीम के पास 🆕
// जवाब सिर्फ़ उसी जानकारी से जो इस ग्राहक के ऐप में पहले से है (home). जो न पता हो वह गढ़ता नहीं, टीम को भेजता है.
import { useState } from 'react';
import { call } from './api';
import { Err, K, ago, day, nice, plate, rs } from './ui';

const flat = s => String(s || '').normalize('NFD').replace(/\u093c/g, '').normalize('NFC').toLowerCase();
export function answer(d, q) {
  const t = flat(q), c = d.cars[0], S = d.shop, is = re => re.test(t);
  if (is(/खराब|kharab|दिक्कत|dikkat|problem|आवाज|awaz|aawaz|स्टार्ट|start nahi|ब्रेक|brake|बंद हो/)) return null;      // गाड़ी की दिक्कत: इंसान ही देखे
  if (c && is(/बीमा|bima|insur|policy|पॉलिसी/) && !is(/कॉपी|copy|भेज|bhej|चाहिए|chahiye|नया|naya|renew|claim|क्लेम/)) return c.ins.end ? `आपका बीमा ${day(c.ins.end)} तक है${c.ins.left < 0 ? ', यानी ख़त्म हो चुका है। नया कराने के लिए हमें लिख दें।' : c.ins.left < 45 ? `, ${c.ins.left} दिन बाक़ी हैं।` : '।'}` : null;
  if (c && is(/सर्विस|servic/) && is(/कब|kab|तारीख|date|अगली|agli|next|बाकी|due/)) return c.next?.d ? `अगली सर्विस ${day(c.next.d)}${c.next.km ? ` या ${c.next.km.toLocaleString('en-IN')} KM` : ''} पर है${ago(c.next.d) < 0 ? `। ${-ago(c.next.d)} दिन निकल गए, जल्दी करा लें।` : '।'}` : null;
  if (c && is(/कितन|kitn|बाकी|baki|उधार|due/) && is(/पैस|pais|रुपय|rupay|बाकी|baki|due|उधार/)) return c.left > 0 ? `${rs(c.left)} बाक़ी हैं।` : 'आपका कोई पैसा बाक़ी नहीं है। धन्यवाद 🙏';
  if (c && is(/गाड़ी नंबर|गाडी नंबर|gadi number|gaadi number|नंबर आया|number aaya|नंबर प्लेट|number plate|\brc\b|आरसी/) && !is(/कॉपी|copy|भेज|bhej|चाहिए|chahiye/)) return c.reg ? `आपकी गाड़ी का नंबर ${plate(c.reg)} आ चुका है।` : null;
  if (is(/चेसिस|chassis|इंजन नंबर|engine number|engine no/) && c?.chassis) return `चेसिस नंबर: ${c.chassis}${c.engine ? `\nइंजन नंबर: ${c.engine}` : ''}`;
  if (is(/खुल|khul|बंद कब|समय|timing|kab tak|कब तक|कितने बजे/) && S.hours) return `showroom ${S.hours} खुला रहता है।`;
  if (is(/कहां|kaha|पता|address|रास्ता|rasta|location/)) return `हम यहाँ हैं: ${S.address}`;
  if (is(/फोन|phone|नंबर दो|contact|call/) && S.phones[0]) return `${S.phones[0].n}: ${S.phones[0].p}`;
  return null;
}
const DID = d => (d.cars.length ? ['अगली सर्विस कब है?', 'बीमा कब तक है?', 'कितने पैसे बाक़ी हैं?', 'showroom कब खुलता है?'] : ['Activa का on-road दाम?', 'किस्त पर मिलेगी?', 'पुरानी गाड़ी बदल सकते हैं?', 'showroom कब खुलता है?']);
export default function AskBox({ d, go, load }) {
  const [q, setQ] = useState(''), [a, setA] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const team = async text => { setBusy(true); setErr(''); try { const r = await call('/thread', { kind: 'chat', text }); load(); go(`talk/${r.id}`); } catch (x) { setErr(x.message); setBusy(false); } };
  const ask = (text, e) => { e?.preventDefault(); const t = text.trim(); if (t.length < 2) return; setErr(''); setQ(t); const x = answer(d, t); if (x) setA({ q: t, x }); else if (e) team(t); else setA({ q: t, x: '' }); };
  return <section className="c ask"><h2 style={{ fontSize: 19, marginBottom: 10 }}>कुछ पूछना है{d.name ? `, ${nice(d.name).split(' ')[0]} जी` : ''}?</h2>
    <form onSubmit={e => ask(q, e)} style={{ display: 'flex', gap: 8 }}><input className="fld" value={q} onChange={e => { setQ(e.target.value); setA(null); }} maxLength={300} placeholder="यहाँ लिखें…" aria-label="आपका सवाल" enterKeyHint="send" style={{ marginTop: 0, minWidth: 0 }} /><button className="b" disabled={busy || q.trim().length < 2}>{busy ? '…' : 'पूछें'}</button></form>
    {!a && <div className="chips" style={{ marginTop: 10 }}>{DID(d).map(x => <button key={x} type="button" className="chip" onClick={() => ask(x)} style={{ padding: '7px 12px', fontSize: 14.5, fontWeight: 600 }}>{x}</button>)}</div>}
    {a && <div role="status" style={{ background: '#f1f7f4', border: '1px solid #cfe5da', borderRadius: 12, padding: 12, marginTop: 10 }}><p style={{ margin: 0, whiteSpace: 'pre-wrap', fontWeight: 600 }}>{a.x || 'यह हमारी टीम बताएगी। भेज दें?'}</p><button type="button" disabled={busy} onClick={() => team(a.q)} style={{ border: 0, background: 'none', padding: '8px 0 0', color: K.red, fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}>{busy ? 'भेज रहे हैं…' : a.x ? 'और जानना है, टीम से पूछें' : 'हाँ, टीम को भेजें'}</button></div>}
    <Err>{err}</Err></section>;
}
