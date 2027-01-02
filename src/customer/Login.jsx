// customer/Login.jsx — 📱 ग्राहक का login: मोबाइल + तस्वीर के अंक, फिर WhatsApp का link या 6 अंकों का code 🆕
import { useCallback, useEffect, useState } from 'react';
import { call, dev, setToken } from './api';
import { Err, K } from './ui';

// 🆕 code माँगकर WhatsApp देखने गए, या नंबर वाले पन्ने पर लौट आए: 1 घंटे तक "मेरे पास code है" से वहीं पहुँचें, दोबारा माँगना न पड़े
const RK = 'vpcRid', keep = x => { try { if (x) localStorage.setItem(RK, JSON.stringify(x)); else localStorage.removeItem(RK); } catch { /* storage बंद */ } };
const kept = () => { try { const x = JSON.parse(localStorage.getItem(RK) || 'null'); return x?.rid && Date.now() - x.at < 55 * 60000 ? x : null; } catch { return null; } };

const PL = /^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{1,4}$/;      // 🆕 गाड़ी नंबर
export default function Login({ shop, link, done }) {
  const [by, setBy] = useState('p'), [v, setV] = useState(''), [p, setP] = useState(''), [name, setName] = useState(''), [cap, setCap] = useState(null), [c, setC] = useState(''), [code, setCode] = useState(''), [rid, setRid] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [viaLink, setViaLink] = useState(!!link), [slow, setSlow] = useState(false), [old, setOld] = useState(kept), [hold, setHold] = useState(null), [, tick] = useState(0);
  const pic = useCallback(() => { setC(''); return call('/captcha', {}).then(setCap).catch(e => setErr(e.message)); }, []);
  useEffect(() => { pic(); const t = setTimeout(() => setSlow(true), 6000); return () => clearTimeout(t); }, [pic]);
  useEffect(() => { if (!hold?.till) return undefined; const t = setInterval(() => { tick(n => n + 1); if (Date.now() >= hold.till) { setHold(h => (h?.call ? { ...h, till: 0 } : null)); setErr(''); } }, 1000); return () => clearInterval(t); }, [hold]);
  const run = async fn => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); if (e.wait || e.call) setHold({ till: e.wait ? Date.now() + e.wait * 1000 : 0, call: e.call }); if (!rid) pic(); } setBusy(false); };
  const enter = r => { keep(null); setToken(r.token); done(); };
  const first = e => { e.preventDefault(); const veh = by === 'v' && !viaLink; if (veh && !PL.test(v)) return setErr('गाड़ी नंबर ऐसे लिखें: MP04AB1234'); if (!veh && !/^[6-9]\d{9}$/.test(p)) return setErr('अपना 10 अंकों का मोबाइल नंबर भरें।'); if (c.length < 5) return setErr('तस्वीर में दिख रहे 5 अंक भरें।'); return run(async () => { const b = { p, cap: c, capId: cap?.id, dev: dev() }; if (veh) { try { sessionStorage.setItem('vpcReg', v); } catch { /* */ } const r = await call('/start', { v, cap: c, capId: cap?.id }), x = { ...r, reg: v, p: '', at: Date.now() }; keep(x); setOld(x); setHold(null); setRid(x); return; }      // 🆕 🏍️
 if (viaLink) enter(await call('/open', { ...b, k: link })); else { const r = await call('/start', { ...b, name }), x = { ...r, p, at: Date.now() }; keep(x); setOld(x); setHold(null); setRid(r); } }); };
  const second = e => { e.preventDefault(); if (code.length !== 6) return setErr('6 अंकों का code भरें।'); return run(async () => enter(await call('/verify', { rid: rid.rid, code, dev: dev() }))); };
  const wa = (shop?.phones || [])[0]?.p, sec = hold?.till ? Math.max(0, Math.ceil((hold.till - Date.now()) / 1000)) : 0;
  if (rid) return <form className="c" onSubmit={second} aria-label="code भरें"><h2>code भरें</h2>
    {rid.veh ? <><p>गाड़ी <b>{rid.reg}</b> अगर हमारे यहाँ दर्ज है, तो उसके बिल पर लिखे मोबाइल पर 6 अंकों का code भेजा है।</p><p className="s">पहली बार आए हैं, या वह मोबाइल अब नहीं है? नीचे से मोबाइल नंबर वाला रास्ता चुनें।</p></> : <><p>{rid.sms || rid.wa ? `+91 ${p} पर ${[rid.wa && 'WhatsApp', rid.sms && 'SMS'].filter(Boolean).join(' और ')} से 6 अंकों का code भेजा है।` : `+91 ${p} का code इनमें से किसी जगह आएगा:`}</p>
    {!rid.sms && !rid.wa && <ul style={{ margin: '0 0 10px', paddingLeft: 20, lineHeight: 1.55 }}><li>इसी नंबर से V P HONDA ऐप पहले से चल रहा हो: फ़ोन की सूचना में</li><li>ईमेल दर्ज हो: ईमेल में (Spam भी देखें)</li><li>नहीं तो showroom से WhatsApp पर, दुकान खुली हो तो कुछ मिनट में</li></ul>}</>}
    <input className="fld" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} aria-label="6 अंकों का code" autoFocus style={{ fontSize: 26, letterSpacing: '.3em', textAlign: 'center' }} />
    <Err>{err}</Err><button className="b f" disabled={busy} style={{ marginTop: 12 }}>{busy ? 'देख रहे हैं…' : 'अंदर जाएँ'}</button>
    {!rid.sms && !rid.wa && wa && <a className="b w f" style={{ marginTop: 8 }} href={`https://wa.me/91${wa}?text=${encodeURIComponent('नमस्ते, मुझे V P HONDA ऐप का code चाहिए।')}`} target="_blank" rel="noreferrer">💬 WhatsApp पर code माँगें</a>}
    <button type="button" className="b w f" style={{ marginTop: 8 }} onClick={() => { setRid(null); setCode(''); setErr(''); setBy('p'); pic(); }}>{rid.veh ? '📱 मोबाइल नंबर से आएँ' : 'नंबर बदलें या code फिर माँगें'}</button></form>;
  return <form className="c" onSubmit={first} aria-label="login">
    <h2>{viaLink ? 'अपना नंबर पक्का करें' : by === 'v' ? 'गाड़ी नंबर से आएँ' : 'अपने मोबाइल नंबर से आएँ'}</h2>
    {!viaLink && <div className="chips" role="group" aria-label="किससे आएँ" style={{ marginBottom: 12 }}>{[['p', '📱 मोबाइल नंबर'], ['v', '🏍️ गाड़ी नंबर']].map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={by === k} onClick={() => { setBy(k); setErr(''); }}>{l}</button>)}</div>}
    {by === 'v' && !viaLink ? <label>गाड़ी नंबर<input className="fld" value={v} maxLength={16} autoCapitalize="characters" autoComplete="off" placeholder="MP04AB1234" onChange={e => setV(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11))} style={{ letterSpacing: '.06em', fontWeight: 700 }} /><span className="s">code उसी मोबाइल पर जाएगा जो इस गाड़ी के बिल पर है।</span></label> : <label>मोबाइल नंबर<input className="fld" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={p} onChange={e => setP(e.target.value.replace(/\D/g, ''))} placeholder="वही नंबर जो बिल पर है" /></label>}
    {!viaLink && by === 'p' && <label style={{ display: 'block', marginTop: 10 }}>आपका नाम <span className="s">(पहली बार आए हैं तो)</span><input className="fld" value={name} maxLength={40} onChange={e => setName(e.target.value)} autoComplete="name" /></label>}
    <div style={{ marginTop: 10 }}>तस्वीर के अंक<div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
      <span style={{ width: 150, height: 50, flex: 'none', borderRadius: 10, overflow: 'hidden', background: '#f1f5f9', display: 'grid', placeItems: 'center' }}>{cap ? <img alt="5 अंकों की तस्वीर" src={`data:image/svg+xml;utf8,${encodeURIComponent(cap.svg)}`} width="150" height="48" /> : <span className="s">⏳</span>}</span>
      <button type="button" className="b w" onClick={pic} aria-label="नई तस्वीर" style={{ padding: '10px 12px' }}>🔄</button>
      <input className="fld" inputMode="numeric" maxLength={5} value={c} onChange={e => setC(e.target.value.replace(/\D/g, ''))} aria-label="तस्वीर के 5 अंक" style={{ marginTop: 0, minWidth: 0 }} /></div>
      {!cap && slow && <p className="s" style={{ marginTop: 6 }}>सर्वर चालू हो रहा है, आधा मिनट लग सकता है।</p>}</div>
    <Err>{err}</Err>
    {hold?.call && wa && <a className="b w f" style={{ marginTop: 8 }} href={`tel:+91${wa}`}>📞 showroom को फ़ोन करें, ताला हटवाएँ</a>}
    {old && !viaLink && <button type="button" className="b w f" style={{ marginTop: 10 }} onClick={() => { setP(old.p); setErr(''); setRid(old); }}>🔢 मेरे पास code है, यहाँ भरें</button>}
    <button className="b f" disabled={busy || !cap || (sec > 0 && !hold.call)} style={{ marginTop: 14 }}>{busy ? 'देख रहे हैं…' : sec > 0 && !hold.call ? `${sec} सेकंड बाद माँगें` : viaLink ? 'मेरा ऐप खोलें' : 'code माँगें'}</button>
    {viaLink && err && <button type="button" className="b w f" style={{ marginTop: 8 }} onClick={() => { setViaLink(false); setErr(''); pic(); }}>link नहीं चला? code माँगें</button>}
    <p className="s" style={{ margin: '12px 0 0', borderTop: `1px solid ${K.line}`, paddingTop: 10 }}>🔒 आपको सिर्फ़ आपकी अपनी जानकारी दिखेगी। code किसी को न बताएँ।</p>
  </form>;
}
