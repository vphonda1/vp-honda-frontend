// customer/lock.jsx — 👆 ग्राहक ऐप का ताला: फिंगरप्रिंट / Face ID 🆕
// एक बार code से अंदर आकर चालू करें. फिर logout करने तक: ऐप नया खोलें या 5 मिनट बाहर रहकर लौटें → उँगली / चेहरा.
// निशान फ़ोन में ही रहता है. सर्वर सिर्फ़ जाँचता है कि वही फ़ोन, वही आदमी है (backend routes/my.js /lock/…).
import { useCallback, useEffect, useRef, useState } from 'react';
import { call, setToken } from './api';
import { Err, K } from './ui';

const LK = 'vpcLock', SEEN = 'vpcSeen', SKIP = 'vpcLockSkip', AWAY = 5 * 60000, android = /Android/i.test(navigator.userAgent), apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const BIO = android ? 'फिंगरप्रिंट' : apple ? 'Face ID / फिंगरप्रिंट' : 'फिंगरप्रिंट / चेहरे';
const rd = (s, k) => { try { return JSON.parse(s().getItem(k) || 'null'); } catch { return null; } }, wr = (s, k, v) => { try { if (v === null) s().removeItem(k); else s().setItem(k, JSON.stringify(v)); } catch { /* storage बंद */ } }, L = () => window.localStorage, S = () => window.sessionStorage;
export const mark = () => rd(L, LK), clearMark = () => wr(L, LK, null);
const touch = () => wr(S, SEEN, Date.now()), stale = () => { const t = rd(S, SEEN); return !t || Date.now() - t > AWAY; };
let CAN = null;
export const canLock = () => CAN || (CAN = (async () => { try { const P = window.PublicKeyCredential; return !!(P && window.isSecureContext && navigator.credentials?.create && 'getPublicKey' in (window.AuthenticatorAttestationResponse?.prototype || {}) && await P.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; } })());
const enc = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, dec = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)).buffer, ids = l => (l || []).map(k => ({ ...k, id: dec(k.id) }));
const FLAKY = /^(NotReadableError|UnknownError|ConstraintError)$/, NO = 'नहीं खुला। दोबारा दबाएँ।';
const why = e => (e.status || e.net || !e.name || e.name === 'Error' ? e : new Error(/^(NotAllowed|Abort)Error$/.test(e.name) ? NO : `फ़ोन ने नहीं पढ़ा। दोबारा दबाएँ (${e.name})।`));

const get = o => navigator.credentials.get({ publicKey: { challenge: dec(o.challenge), rpId: o.rpId, timeout: 60000, userVerification: 'required', allowCredentials: ids(o.allowCredentials) } });
export async function openLock() {
  const m = mark(); let o;
  try { o = await Promise.race([call('/lock/ask', {}), new Promise((_, no) => { setTimeout(() => no(Object.assign(new Error('internet नहीं चल रहा।'), { net: true })), 6000); })]); }
  catch (e) {      // internet नहीं: उँगली की जाँच फ़ोन ख़ुद करे. data तो सर्वर अपनी पहचान से ही देता है
    if (e.status === 410 || e.status === 401) { clearMark(); throw e; } if (!e.net || !m?.id) throw e;
    let c; try { c = await get({ challenge: enc(crypto.getRandomValues(new Uint8Array(32))), rpId: window.location.hostname, allowCredentials: [{ type: 'public-key', id: m.id, transports: ['internal'] }] }); } catch (x) { throw why(x); }
    if (c.id !== m.id || !(new Uint8Array(c.response.authenticatorData)[32] & 4)) throw new Error(NO); return;
  }
  let c; try { c = await get(o); } catch (e) { throw why(e); } const r = c.response;
  const d = await call('/lock/open', { id: c.id, rawId: enc(c.rawId), type: c.type, response: { clientDataJSON: enc(r.clientDataJSON), authenticatorData: enc(r.authenticatorData), signature: enc(r.signature) } }); if (d.token) setToken(d.token); wr(L, LK, { id: d.id });
}
export async function turnOn() {
  const o = await call('/lock/new', {}), make = rk => navigator.credentials.create({ publicKey: { ...o, challenge: dec(o.challenge), user: { ...o.user, id: dec(o.user.id) }, excludeCredentials: ids(o.excludeCredentials), authenticatorSelection: { ...o.authenticatorSelection, residentKey: rk, requireResidentKey: false } } }); let c;
  try { try { c = await make('discouraged'); } catch (e) { if (!FLAKY.test(e.name)) throw e; c = await make('preferred'); } }
  catch (e) { if (e.name === 'InvalidStateError') { await openLock(); touch(); return; } throw e.name === 'NotAllowedError' ? new Error('रद्द हुआ। दोबारा दबाकर उँगली या चेहरा लगाएँ।') : new Error(`फ़ोन में स्क्रीन लॉक और फिंगरप्रिंट लगा हो, यह देखकर दोबारा दबाएँ (${e.name})।`); }
  const r = c.response, d = await call('/lock/add', { id: c.id, rawId: enc(c.rawId), type: c.type, response: { clientDataJSON: enc(r.clientDataJSON), authenticatorData: enc(r.getAuthenticatorData()), publicKey: enc(r.getPublicKey()), publicKeyAlgorithm: r.getPublicKeyAlgorithm() } }); wr(L, LK, { id: d.id }); touch();
}
export async function turnOff() { const m = mark(); clearMark(); if (m?.id) await call('/lock/off', { id: m.id }).catch(() => {}); }

/** ताला लगा है? */
export function useLock(inn) {
  const [on, setOn] = useState(() => inn && !!mark() && stale()), ref = useRef(on); ref.current = on;
  useEffect(() => {
    if (!inn) { setOn(false); return undefined; } if (!ref.current) touch(); canLock().then(ok => { if (!ok && ref.current) { touch(); setOn(false); } });
    const look = () => { if (document.hidden) { if (!ref.current && !stale()) touch(); return; } if (ref.current) return; if (mark() && stale()) setOn(true); else touch(); }, t = setInterval(() => { if (!document.hidden) look(); }, 30000);
    document.addEventListener('visibilitychange', look); window.addEventListener('pageshow', look); return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); window.removeEventListener('pageshow', look); };
  }, [inn]);
  return [on, useCallback(() => { touch(); setOn(false); }, [])];
}
export function LockScreen({ open, out }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), go = async () => { setBusy(true); setErr(''); try { await openLock(); open(); return; } catch (e) { setErr(e.message); } setBusy(false); };
  return <div role="dialog" aria-modal="true" aria-label="ऐप का ताला" style={{ position: 'fixed', inset: 0, zIndex: 50, background: `linear-gradient(155deg,${K.red},#6d0719)`, color: '#fff', display: 'grid', placeItems: 'center', padding: 20, textAlign: 'center' }}><div style={{ width: '100%', maxWidth: 360 }}><img src="/logo.png" alt="" width="84" height="84" style={{ borderRadius: '50%', background: '#fff' }} /><h1 style={{ margin: '12px 0 20px', color: '#fff' }}>V P HONDA</h1><button type="button" className="b lt f" disabled={busy} onClick={go} style={{ fontSize: 18, padding: 16 }}>{busy ? (android ? 'उँगली लगाएँ…' : 'उँगली / चेहरा लगाएँ…') : `👆 ${BIO} से खोलें`}</button><Err>{err}</Err><button type="button" onClick={() => { if (window.confirm('बाहर निकलकर मोबाइल नंबर और code से दोबारा आना होगा। निकलें?')) out(); }} style={{ border: 0, background: 'none', color: '#fff', textDecoration: 'underline', marginTop: 20, padding: 10, cursor: 'pointer' }}>code से दोबारा आएँ</button></div></div>;
}
/** offer = होम पर एक बार पूछना; नहीं तो "मेरी जानकारी" वाला पक्का डिब्बा */
export function LockSet({ offer }) {
  const [can, setCan] = useState(null), [on, setOn] = useState(() => !!mark()), [m, setM] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [hide, setHide] = useState(() => (offer ? (rd(L, SKIP) || 0) > Date.now() || !!mark() : false)); useEffect(() => { canLock().then(setCan); }, []);
  if (hide || can === null || (offer && !can)) return null;
  const flip = async () => { setBusy(true); setErr(''); setM(''); try { if (on) { await turnOff(); setOn(false); setM('बंद कर दिया।'); } else { await turnOn(); setOn(true); setM(`✅ चालू। अब logout करने तक ${BIO} से खुलेगा।`); } } catch (e) { setErr(e.message); } setBusy(false); };
  return <section className="c" style={offer ? { background: K.soft, borderColor: '#f3c9cf' } : undefined}><h2>👆 {BIO} से खोलें</h2><p style={{ margin: 0 }}>{!can ? 'इस फ़ोन या browser में यह नहीं चलता। फ़ोन में स्क्रीन लॉक और फिंगरप्रिंट लगाकर ऐप दोबारा खोलें।' : on ? 'चालू है। logout करने तक दोबारा code नहीं माँगेगा।' : 'आपकी जानकारी सिर्फ़ आप खोल पाएँ, और बार-बार code भी न लगे।'}</p>{can && android && !offer && <p className="s" style={{ margin: '6px 0 0' }}>ज़्यादातर Android फ़ोन अपना face unlock दूसरे ऐप को नहीं देते, इसलिए उँगली माँगी जाती है। उँगली न पढ़े तो फ़ोन का PIN चलेगा।</p>}{can && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>{(!offer || !on) && <button type="button" className={`b${on ? ' w' : ''}`} disabled={busy} onClick={flip}>{busy ? '…' : on ? 'बंद करें' : 'चालू करें'}</button>}{offer && <button type="button" className="b w" onClick={() => { if (!on) wr(L, SKIP, Date.now() + 14 * 864e5); setHide(true); }}>{on ? 'ठीक है' : 'बाद में'}</button>}</div>}{m && <p role="status" style={{ margin: '8px 0 0', fontWeight: 700, color: K.ok }}>{m}</p>}<Err>{err}</Err></section>;
}
