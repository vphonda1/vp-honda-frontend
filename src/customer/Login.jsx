// customer/Login.jsx — 📱 ग्राहक का login: मोबाइल + तस्वीर के अंक, फिर WhatsApp का link या 6 अंकों का code 🆕
import { useCallback, useEffect, useState } from 'react';
import { call, dev, setToken } from './api';
import { Err, K } from './ui';

export default function Login({ shop, link, done }) {
  const [p, setP] = useState(''), [name, setName] = useState(''), [cap, setCap] = useState(null), [c, setC] = useState(''), [code, setCode] = useState(''), [rid, setRid] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [viaLink, setViaLink] = useState(!!link), [slow, setSlow] = useState(false);
  const pic = useCallback(() => { setC(''); return call('/captcha', {}).then(setCap).catch(e => setErr(e.message)); }, []);
  useEffect(() => { pic(); const t = setTimeout(() => setSlow(true), 6000); return () => clearTimeout(t); }, [pic]);
  const run = async fn => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); if (!rid) pic(); } setBusy(false); };
  const enter = r => { setToken(r.token); done(); };
  const first = e => { e.preventDefault(); if (!/^[6-9]\d{9}$/.test(p)) return setErr('अपना 10 अंकों का मोबाइल नंबर भरें।'); if (c.length < 5) return setErr('तस्वीर में दिख रहे 5 अंक भरें।'); return run(async () => { const b = { p, cap: c, capId: cap?.id, dev: dev() }; if (viaLink) enter(await call('/open', { ...b, k: link })); else setRid(await call('/start', { ...b, name })); }); };
  const second = e => { e.preventDefault(); if (code.length !== 6) return setErr('6 अंकों का code भरें।'); return run(async () => enter(await call('/verify', { rid: rid.rid, code, dev: dev() }))); };
  const wa = (shop?.phones || [])[0]?.p;
  if (rid) return <form className="c" onSubmit={second} aria-label="code भरें"><h2>code भरें</h2>
    <p>{rid.sms ? `+91 ${p} पर SMS से 6 अंकों का code भेजा है।` : `+91 ${p} का code इनमें से किसी जगह आएगा:`}</p>
    {!rid.sms && <ul style={{ margin: '0 0 10px', paddingLeft: 20, lineHeight: 1.55 }}><li>इसी नंबर से V P HONDA ऐप पहले से चल रहा हो: फ़ोन की सूचना में</li><li>ईमेल दर्ज हो: ईमेल में (Spam भी देखें)</li><li>नहीं तो showroom से WhatsApp पर, दुकान खुली हो तो कुछ मिनट में</li></ul>}
    <input className="fld" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} aria-label="6 अंकों का code" autoFocus style={{ fontSize: 26, letterSpacing: '.3em', textAlign: 'center' }} />
    <Err>{err}</Err><button className="b f" disabled={busy} style={{ marginTop: 12 }}>{busy ? 'देख रहे हैं…' : 'अंदर जाएँ'}</button>
    {!rid.sms && wa && <a className="b w f" style={{ marginTop: 8 }} href={`https://wa.me/91${wa}?text=${encodeURIComponent('नमस्ते, मुझे V P HONDA ऐप का code चाहिए।')}`} target="_blank" rel="noreferrer">💬 WhatsApp पर code माँगें</a>}
    <button type="button" className="b w f" style={{ marginTop: 8 }} onClick={() => { setRid(null); setCode(''); setErr(''); pic(); }}>नंबर बदलें या code फिर माँगें</button></form>;
  return <form className="c" onSubmit={first} aria-label="login">
    <h2>{viaLink ? 'अपना नंबर पक्का करें' : 'अपने मोबाइल नंबर से आएँ'}</h2>
    <label>मोबाइल नंबर<input className="fld" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={p} onChange={e => setP(e.target.value.replace(/\D/g, ''))} placeholder="वही नंबर जो बिल पर है" /></label>
    {!viaLink && <label style={{ display: 'block', marginTop: 10 }}>आपका नाम <span className="s">(गाड़ी अभी नहीं ली है तो)</span><input className="fld" value={name} maxLength={40} onChange={e => setName(e.target.value)} autoComplete="name" /></label>}
    <div style={{ marginTop: 10 }}>तस्वीर के अंक<div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
      <span style={{ width: 150, height: 50, flex: 'none', borderRadius: 10, overflow: 'hidden', background: '#f1f5f9', display: 'grid', placeItems: 'center' }}>{cap ? <img alt="5 अंकों की तस्वीर" src={`data:image/svg+xml;utf8,${encodeURIComponent(cap.svg)}`} width="150" height="48" /> : <span className="s">⏳</span>}</span>
      <button type="button" className="b w" onClick={pic} aria-label="नई तस्वीर" style={{ padding: '10px 12px' }}>🔄</button>
      <input className="fld" inputMode="numeric" maxLength={5} value={c} onChange={e => setC(e.target.value.replace(/\D/g, ''))} aria-label="तस्वीर के 5 अंक" style={{ marginTop: 0, minWidth: 0 }} /></div>
      {!cap && slow && <p className="s" style={{ marginTop: 6 }}>सर्वर चालू हो रहा है, आधा मिनट लग सकता है।</p>}</div>
    <Err>{err}</Err>
    <button className="b f" disabled={busy || !cap} style={{ marginTop: 14 }}>{busy ? 'देख रहे हैं…' : viaLink ? 'मेरा ऐप खोलें' : 'code माँगें'}</button>
    {viaLink && err && <button type="button" className="b w f" style={{ marginTop: 8 }} onClick={() => { setViaLink(false); setErr(''); pic(); }}>link नहीं चला? code माँगें</button>}
    <p className="s" style={{ margin: '12px 0 0', borderTop: `1px solid ${K.line}`, paddingTop: 10 }}>🔒 आपको सिर्फ़ आपकी अपनी जानकारी दिखेगी। code किसी को न बताएँ।</p>
  </form>;
}
