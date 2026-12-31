// customer/Shop.jsx — 🏪 showroom का परिचय: login से पहले और "Showroom" वाली पट्टी पर 🆕
// सारे शब्द, फ़ोटो और Google review का link मालिक के हैं (Reports → सेटिंग्स → ग्राहक ऐप). यहाँ सिर्फ़ सजावट है.
// ⭐ राय असली ग्राहकों की: ग्राहक ने दिखाने की इजाज़त दी और मालिक ने चुनी, तभी. औसत सबकी राय का.
import { useEffect, useRef, useState } from 'react';
import { K } from './ui';

const LINK = 'https://vp-honda-frontend.vercel.app/my/';
const km = (a, b) => { const r = x => x * Math.PI / 180, h = Math.sin(r(b[0] - a[0]) / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(r(b[1] - a[1]) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
export const Stars = ({ n, size = 18 }) => <span role="img" aria-label={`5 में से ${n} तारे`} style={{ fontSize: size, letterSpacing: 1, color: '#d97706' }}>{'★'.repeat(Math.round(n))}<span style={{ color: '#d5d9e0' }}>{'★'.repeat(5 - Math.round(n))}</span></span>;

/** 🔊 चिट्ठी सुनना: फ़ोन में हिंदी आवाज़ हो तभी बटन */
function Listen({ text }) {
  const [v, setV] = useState(null), [on, setOn] = useState(false);
  useEffect(() => { const S = window.speechSynthesis; if (!S) return undefined; const f = () => setV(S.getVoices().find(x => /^hi/i.test(x.lang)) || null); f(); S.addEventListener?.('voiceschanged', f); return () => { S.removeEventListener?.('voiceschanged', f); S.cancel(); }; }, []);
  if (!v) return null;
  const go = () => { const S = window.speechSynthesis; S.cancel(); if (on) return setOn(false); const u = new SpeechSynthesisUtterance(text.replace(/[^\p{L}\p{M}\p{N}\s.,।?!:]/gu, ' ')); u.voice = v; u.lang = v.lang; u.rate = .95; u.onend = () => setOn(false); u.onerror = () => setOn(false); setOn(true); return S.speak(u); };
  return <button type="button" className="b w" onClick={go} style={{ padding: '8px 14px', minHeight: 40 }}>{on ? '⏹️ रोकें' : '🔊 सुनें'}</button>;
}
/** 📍 ग्राहक से असली दूरी. जगह सिर्फ़ उसके फ़ोन में नापी जाती है, हमें नहीं आती */
function Far({ at, map }) {
  const [m, setM] = useState(''), [busy, setBusy] = useState(false); if (!at || !navigator.geolocation) return null;
  const go = () => { setBusy(true); navigator.geolocation.getCurrentPosition(p => { const d = km([p.coords.latitude, p.coords.longitude], at); setBusy(false); setM(d < 1 ? 'आप बिल्कुल पास में हैं, 1 किलोमीटर से भी कम!' : `आप यहाँ से क़रीब ${d < 10 ? d.toFixed(1) : Math.round(d)} किलोमीटर दूर हैं (सीधी दूरी)।`); }, () => { setBusy(false); setM('फ़ोन की location बंद है। चालू करके फिर दबाएँ।'); }, { timeout: 12000, maximumAge: 600000 }); };
  return <div style={{ marginTop: 10 }}>{m ? <p role="status" style={{ margin: 0, fontWeight: 700, color: K.ok }}>{m} <a href={map} target="_blank" rel="noreferrer" style={{ whiteSpace: 'nowrap' }}>रास्ता देखें</a></p> : <button type="button" className="b w" disabled={busy} onClick={go}>{busy ? 'नाप रहे हैं…' : '📍 मुझसे कितनी दूर?'}</button>}</div>;
}
/** 🖼️ showroom की फ़ोटो: उँगली से सरकती हैं */
function Photos({ l }) {
  const [i, setI] = useState(0), box = useRef(null), small = u => u.replace('/upload/', '/upload/w_900,h_600,c_fill,q_auto,f_auto/');
  return <div style={{ position: 'relative' }}><div ref={box} className="pics" onScroll={() => setI(Math.round(box.current.scrollLeft / box.current.clientWidth))}>{l.map((u, k) => <img key={u} src={small(u)} alt={`V P HONDA showroom, फ़ोटो ${k + 1}`} loading={k ? 'lazy' : 'eager'} width="900" height="600" />)}</div>{l.length > 1 && <div aria-hidden="true" style={{ position: 'absolute', bottom: 8, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 6 }}>{l.map((u, k) => <span key={u} style={{ width: k === i ? 18 : 7, height: 7, borderRadius: 9, background: '#fff', opacity: k === i ? 1 : .6, transition: 'width .2s' }} />)}</div>}</div>;
}
export const reviewBtn = (s, cls = 'b') => (s.review ? <a className={cls} href={s.review} target="_blank" rel="noreferrer">⭐ Google पर review लिखें</a> : null);

export default function Shop({ s, out, go, name }) {
  const tel = s.phones[0]?.p, has = k => s.kinds?.some(x => x.k === k), share = async () => { const t = `V P HONDA, भोपाल: नई गाड़ी, सर्विस और सीधे बात। ${LINK}`; if (navigator.share) navigator.share({ title: 'V P HONDA', text: t }).catch(() => {}); else window.open(`https://wa.me/?text=${encodeURIComponent(t)}`, '_blank'); };
  const wa = tel && `https://wa.me/91${tel}?text=${encodeURIComponent('नमस्ते, मुझे नई Honda के बारे में जानना है।')}`;
  return <>
    <section className="hero">{s.photos?.length > 0 && <Photos l={s.photos} />}
      <div className="hin"><h1 style={{ fontSize: 'clamp(25px,7.4vw,34px)', lineHeight: 1.28, textWrap: 'balance' }}>{s.title || 'V P HONDA, भोपाल'}</h1><p style={{ margin: '10px 0 0', fontSize: 16.5, lineHeight: 1.55, opacity: .95 }}>{s.about}</p>
        {s.stars && <p style={{ margin: '12px 0 0', fontWeight: 700 }}><span style={{ background: '#fff', borderRadius: 999, padding: '4px 11px', color: K.ink, display: 'inline-flex', gap: 7, alignItems: 'center' }}><Stars n={s.stars.avg} size={16} />{s.stars.avg} · {s.stars.n} ग्राहकों की राय</span></p>}
        <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', marginTop: 16 }}>{!out && go && has('ride') ? <button type="button" className="b lt" onClick={() => go('ask/ride')}>🛵 Test ride बुक करें</button> : wa && <a className="b lt" href={wa} target="_blank" rel="noreferrer">💬 WhatsApp पर पूछें</a>}{tel && <a className="b gh" href={`tel:+91${tel}`}>📞 फ़ोन करें</a>}</div></div></section>

    {s.cards?.length > 0 && <><h2 className="hh">यहीं से क्यों लें?</h2><div className="why">{s.cards.map((c, i) => <div key={i} className="wc"><i aria-hidden="true">{c.i}</i><b>{c.t}</b>{c.d && <span>{c.d}</span>}</div>)}</div></>}

    {s.letter && <section className="c let"><h2 style={{ fontSize: 19 }}>{name ? `${name} जी, आपके नाम एक चिट्ठी` : 'आपके नाम एक चिट्ठी'}</h2><p style={{ whiteSpace: 'pre-wrap', margin: '0 0 12px', fontSize: 17, lineHeight: 1.7 }}>{s.letter}</p><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' }}>{s.sign && <b style={{ whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>{s.sign}</b>}<Listen text={s.letter} /></div></section>}

    {s.says?.length > 0 && <><h2 className="hh">ग्राहक क्या कहते हैं</h2><div className="says">{s.says.map((x, i) => <figure key={i} className="c" style={{ margin: 0 }}><Stars n={x.s} /><blockquote style={{ margin: '6px 0 8px', lineHeight: 1.55 }}>{x.t}</blockquote><figcaption className="s" style={{ fontWeight: 700 }}>{x.n || 'ग्राहक'}</figcaption></figure>)}</div></>}
    {!out && <section className="c" style={{ textAlign: 'center' }}><h2>हमारी सेवा कैसी लगी?</h2><p className="s">अच्छा लगा तो हौसला बढ़ेगा, कमी लगी तो सुधारेंगे।</p><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>{go && has('feedback') && <button type="button" className="b" onClick={() => go('ask/feedback')}>⭐ राय दें</button>}{reviewBtn(s, 'b w')}</div></section>}

    {s.why.length > 0 && <section className="c"><h2>हमारे यहाँ यह भी</h2><ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none' }}>{s.why.map((w, i) => <li key={i} style={{ display: 'flex', gap: 10, padding: '6px 0' }}><span aria-hidden="true" style={{ color: K.ok, fontWeight: 800 }}>✓</span><span>{w}</span></li>)}</ul></section>}
    <section className="c"><h2 style={{ fontSize: 19 }}>📍 आइए, चाय पर मिलते हैं</h2><p style={{ marginBottom: 6 }}>{s.address}</p>{s.hours && <p className="s">🕘 {s.hours}</p>}<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><a className="b" href={s.map} target="_blank" rel="noreferrer">🗺️ रास्ता देखें</a>{tel && <a className="b w" href={`https://wa.me/91${tel}`} target="_blank" rel="noreferrer">💬 WhatsApp</a>}</div><Far at={s.at} map={s.map} />{s.phones.map(x => <div className="row" key={x.p} style={{ marginTop: 10 }}><span>{x.n}</span><a href={`tel:+91${x.p}`} style={{ fontWeight: 800 }}>📞 {x.p}</a></div>)}</section>
    {!out && <section className="c"><h2>अपनों को भी बताएँ</h2><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button type="button" className="b" onClick={share}>दोस्त को भेजें</button>{s.group && <a className="b w" href={s.group} target="_blank" rel="noreferrer">📢 WhatsApp पर जुड़ें</a>}</div></section>}
  </>;
}
