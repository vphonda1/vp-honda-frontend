// ════════════════════════════════════════════════════════════════════════════
// src/utils/passkey.js — 🆕 👆 फिंगरप्रिंट / चेहरे से खोलना (WebAuthn)
// ════════════════════════════════════════════════════════════════════════════
// फिंगरप्रिंट फ़ोन से बाहर कभी नहीं जाता: फ़ोन सिर्फ़ "पक्का हुआ" की मोहर भेजता है, जिसे सर्वर public key से जाँचता है
// (backend utils/webauthn.js). कोई नया package नहीं. सर्वर से बात सिर्फ़ authPost से.
//
// इस फ़ोन पर क्या रहता है (uid = 'admin-1' या 'staff-3'; username बदल सकता है, यह नहीं):
//   localStorage   vpPasskey:<uid>     { id, name }          इस फ़ोन पर चालू है. id null = चाबी iCloud / Google से आई हुई
//                  vpPasskeyLast       { uid, username, name, h }  आख़िरी बार कौन अंदर था (login पन्ने का बटन)
//                  vpOtpTrust:<uid>    { token, until }      OTP के बाद 6 घंटे: इसी फ़ोन पर दोबारा OTP नहीं
//                  vpPasskeySkip:<uid> समय                    "अभी नहीं" दबाया: तब तक न पूछो
//   sessionStorage vpUnlocked          ऐप आख़िरी बार कब खुला और सामने था (5 मिनट से पुराना → ताला)
//                  vpOfferPasskey      login के बाद एक बार पूछना है
// ════════════════════════════════════════════════════════════════════════════
import { authPost, pushEndpoint } from './authClient';
import { getAssistSession, phoneTime, saveAssistSession } from './assistantSession';

// ── याद रखना (storage बंद हो तो भी ऐप चले) ──────────────────────────────────────
const get = (s, k) => { try { return JSON.parse(s().getItem(k) || 'null'); } catch { return null; } };
const put = (s, k, v) => { try { if (v === null) s().removeItem(k); else s().setItem(k, JSON.stringify(v)); } catch { /* storage बंद */ } };
const L = () => window.localStorage, S = () => window.sessionStorage;

export const AWAY = 5 * 60000;                                // इतनी देर बाहर रहे तो ताला
export const pkMark  = uid => get(L, `vpPasskey:${uid}`);
export const setMark = (uid, m) => put(L, `vpPasskey:${uid}`, m);
export const lastUser = () => get(L, 'vpPasskeyLast');
export const trustOf = uid => { const t = get(L, `vpOtpTrust:${uid}`); return t?.token && t.until > Date.now() ? t : null; };
export const dropTrust = uid => put(L, `vpOtpTrust:${uid}`, null);
export const allTrust = () => { try { return Object.keys(localStorage).filter(k => k.startsWith('vpOtpTrust:')).map(k => trustOf(k.slice(11))?.token).filter(Boolean).slice(0, 8); } catch { return []; } };
export const touch  = () => put(S, 'vpUnlocked', Date.now());
export const forget = () => put(S, 'vpUnlocked', null);
export const stale  = () => { const t = get(S, 'vpUnlocked'); return !t || Date.now() - t > AWAY; };
export const skipped = uid => (get(L, `vpPasskeySkip:${uid}`) || 0) > Date.now();
export const skip    = (uid, days) => put(L, `vpPasskeySkip:${uid}`, Date.now() + days * 86400000);
export const offerFlag = () => get(S, 'vpOfferPasskey');
export const clearOffer = () => put(S, 'vpOfferPasskey', null);
/** OTP का समय कब तक (0 = यह नियम इस login पर नहीं) */
export const otpUntil = () => Number(getAssistSession()?.otpUntil) || 0;
/** 🆕 इस फ़ोन पर फिंगरप्रिंट से चल रहा login: logout करने तक, 6 घंटे वाली सीमा नहीं */
export const keepOn = () => !!getAssistSession()?.keep;
/** 🆕 इस फ़ोन पर लिखी चाबियाँ: password / OTP से login करते समय सर्वर को बताते हैं */
export const allKeys = () => { try { return Object.keys(localStorage).filter(k => k.startsWith('vpPasskey:')).map(k => pkMark(k.slice(10))?.id).filter(Boolean).slice(0, 8); } catch { return []; } };
/** "5 घंटे 20 मिनट" */
export function leftText(until) {
  const m = Math.max(0, Math.ceil((until - Date.now()) / 60000)), h = Math.floor(m / 60);
  return [h ? `${h} घंटे` : '', m % 60 || !h ? `${m % 60} मिनट` : ''].filter(Boolean).join(' ');
}
/** हर सफल login पर (LoginPage) */
export function afterLogin(d) {
  const uid = d.user?.id; if (!uid) return;
  touch();
  if (d.trustToken) put(L, `vpOtpTrust:${uid}`, { token: d.trustToken, until: phoneTime(d) });
  put(L, 'vpPasskeyLast', { uid, username: d.username, name: d.name, h: d.otpHours });
  put(S, 'vpOfferPasskey', d.via === 'otp' ? 'otp' : d.via === 'otp-skipped' && d.user.role === 'admin' ? 'mail' : null);
}
/** "मेरा login" में username बदला */
export function renamed(d) { const l = lastUser(); if (l && d?.user?.id === l.uid) put(L, 'vpPasskeyLast', { ...l, username: d.username }); }

// ── फ़ोन यह कर सकता है? ─────────────────────────────────────────────────────────
let CAN = null;
/** स्क्रीन लॉक / फिंगरप्रिंट / चेहरा / Windows Hello न हो → false: तब न सुझाव, न ताला, न बटन */
export const passkeySupported = () => CAN || (CAN = (async () => {
  try {
    const P = window.PublicKeyCredential;
    return !!(P && window.isSecureContext && navigator.credentials?.create && navigator.credentials?.get
      && 'getPublicKey' in (window.AuthenticatorAttestationResponse?.prototype || {})
      && await P.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch { return false; }
})());
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const isPhone = () => /Android/i.test(navigator.userAgent);
/** 🆕 इस फ़ोन में क्या चलेगा, वही लिखो. Android में Chrome चेहरा तभी मानता है जब फ़ोन का face unlock सबसे पक्के दर्जे (Class 3) का हो; ज़्यादातर में नहीं होता */
export const BIO = isPhone() ? 'फिंगरप्रिंट' : isApple() ? 'Face ID / फिंगरप्रिंट' : 'फिंगरप्रिंट / चेहरे';
export const bioWait = isPhone() ? 'फ़ोन पर उँगली लगाएँ…' : 'फ़ोन पर उँगली / चेहरा लगाएँ…';
export const androidFace = isPhone() ? 'चेहरा (Face lock): ज़्यादातर Android फ़ोन अपना face unlock किसी वेबसाइट या ऐप को नहीं देते, इसलिए यहाँ उँगली माँगी जाती है। जिस फ़ोन में मिलेगा, वहाँ डिब्बे में ख़ुद दिखेगा। उँगली न पढ़े तो उसी डिब्बे में फ़ोन का PIN या pattern चलेगा।' : '';

// ── base64url ↔ ArrayBuffer ──────────────────────────────────────────────────
const enc = b => { const a = new Uint8Array(b); let s = ''; for (let i = 0; i < a.length; i += 1) s += String.fromCharCode(a[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const dec = s => { const x = atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), a = new Uint8Array(x.length); for (let i = 0; i < x.length; i += 1) a[i] = x.charCodeAt(i); return a.buffer; };
const ids = l => (l || []).map(k => ({ ...k, id: dec(k.id) }));

// ── सर्वर के options 2½ मिनट याद ────────────────────────────────────────────────
// पुराना iPhone "उँगली से दबाने" के तुरंत बाद ही Face ID खोलता है. सर्वर से पूछने में वह पल निकल जाए तो दूसरी बार
// दबाने पर बिना पूछे सीधे फ़ोन वाला कदम चलता है. सफल होते ही याद मिट जाती है (सर्वर की पहेली एक ही बार चलती है).
const OPT = {};
function options(key, path, body) {
  const o = OPT[key];
  if (o && Date.now() - o.at < 150000) return o.p;
  const p = authPost(path, body), rec = { at: Date.now(), p };
  OPT[key] = rec; p.catch(() => { if (OPT[key] === rec) delete OPT[key]; });
  return p;
}
const used = key => { delete OPT[key]; };

// ── संदेश ────────────────────────────────────────────────────────────────────
const FLAKY = /^(NotReadableError|UnknownError|ConstraintError)$/;      // Android की "credential manager" वाली गड़बड़ी
const NOT = 'फिंगरप्रिंट से नहीं खुला — दोबारा दबाएँ';
const say = (message, extra) => Object.assign(new Error(message), extra);
function whyGet(e) {
  if (e.status || !e.name || e.name === 'Error') return e;              // सर्वर का अपना हिंदी संदेश
  return say(e.name === 'NotAllowedError' || e.name === 'AbortError' ? NOT : `फिंगरप्रिंट नहीं पढ़ा गया — दोबारा दबाएँ, या पासवर्ड से लॉगिन करें (कोड: ${e.name})`, { name: e.name });
}
function whyMake(e) {
  if (e.status || !e.name || e.name === 'Error') return e;
  const no = e.name === 'NotAllowedError' || e.name === 'AbortError';
  if (isApple()) return say(`${no ? 'रद्द हुआ या चाबी नहीं बनी.' : `फ़ोन चाबी नहीं बना पाया (कोड: ${e.name}).`} iPhone पर ये जाँचें:
1) Settings → Face ID और पासकोड — पासकोड और Face ID / Touch ID चालू हो
2) Settings → ऊपर आपका नाम → iCloud → "Passwords and Keychain" (पासवर्ड और कीचेन) चालू हो
3) iOS 16 या नया हो (Settings → General → Software Update)
फिर "चालू करें" दोबारा दबाएँ`);
  if (no) return say('रद्द हुआ या चाबी नहीं बनी. "चालू करें" दोबारा दबाएँ और फ़ोन पर उँगली / चेहरा लगाएँ.');
  if (!isPhone()) return say(`कंप्यूटर चाबी नहीं बना पाया (कोड: ${e.name}). Windows में Settings → Accounts → Sign-in options में Windows Hello (PIN, fingerprint या चेहरा) लगा हो, Mac में Touch ID. फिर दोबारा दबाएँ.`);
  return say(`फ़ोन फिंगरप्रिंट की चाबी नहीं बना पाया (कोड: ${e.name}). ये जाँचकर दोबारा दबाएँ:
1) फ़ोन में स्क्रीन लॉक और फिंगरप्रिंट लगा हो (Settings → सुरक्षा)
2) फ़ोन में Google खाता जुड़ा हो
3) Settings → Google → "Autofill" / "Passwords, passkeys" → Google Password Manager चुना हो
4) Play Store से "Google Play services" और Chrome update करें`);
}

// ── फ़ोन वाले कदम ───────────────────────────────────────────────────────────────
// 'discouraged' = चाबी सिर्फ़ इसी फ़ोन में, सीधे फ़ोन के fingerprint से (Google Password Manager के बिना). वह न चले तो 'preferred'.
const make = (o, rk) => navigator.credentials.create({ publicKey: {
  ...o, challenge: dec(o.challenge), user: { ...o.user, id: dec(o.user.id) }, excludeCredentials: ids(o.excludeCredentials),
  authenticatorSelection: { ...o.authenticatorSelection, residentKey: rk, requireResidentKey: false },
} });
async function ask(o) {
  const f = () => navigator.credentials.get({ publicKey: { challenge: dec(o.challenge), rpId: o.rpId, timeout: o.timeout, userVerification: 'required', allowCredentials: ids(o.allowCredentials) } });
  try { return await f(); } catch (e) { if (!FLAKY.test(e.name)) throw e; await new Promise(r => setTimeout(r, 400)); return f(); }
}
const proof = c => ({ id: c.id, rawId: enc(c.rawId), type: c.type, response: { clientDataJSON: enc(c.response.clientDataJSON), authenticatorData: enc(c.response.authenticatorData), signature: enc(c.response.signature) } });

/** इस फ़ोन पर चालू करो → { name, already? } */
export async function enablePasskey(uid) {
  const key = `reg:${uid}`, o = await options(key, '/passkey/register/options');
  let c;
  try {
    try { c = await make(o, 'discouraged'); } catch (e) { if (!FLAKY.test(e.name)) throw e; c = await make(o, 'preferred'); }
  } catch (e) {
    if (e.name !== 'InvalidStateError') throw whyMake(e);
    used(key);                                                   // इसी खाते की चाबी यहाँ पहले से है (iCloud / Google से आई, या निशान मिट गया था) — नई मत बनाओ
    const m = { id: null, name: 'पहले से जुड़ी चाबी' }; setMark(uid, m); await unlockWithPasskey(uid).catch(() => {}); return { ...(pkMark(uid) || m), already: true };      // 🆕 एक बार खोलकर login भी लंबा कर लो
  }
  used(key);
  const r = c.response, pk = r.getPublicKey?.();
  if (!pk) throw say('यह फ़ोन / browser फिंगरप्रिंट से खोलना नहीं चला पाता');
  const d = await authPost('/passkey/register', { id: c.id, rawId: enc(c.rawId), type: c.type, response: { clientDataJSON: enc(r.clientDataJSON), authenticatorData: enc(r.getAuthenticatorData()), publicKey: enc(pk), publicKeyAlgorithm: r.getPublicKeyAlgorithm() } });
  setMark(uid, { id: d.id, name: d.name }); if (d.session) saveAssistSession(d.session);
  return { name: d.name };
}

/** सर्वर से options पहले ही मँगा लो, ताकि दबाते ही उँगली माँगे */
export const warmUnlock = uid => { options(`open:${uid}`, '/passkey/unlock/options').catch(() => {}); };
/**
 * ऐप का ताला खोलो. सर्वर 4 सेकंड में न मिले (internet नहीं, या सर्वर सो रहा है) तो उँगली की जाँच फ़ोन ख़ुद करता है:
 * ताला सिर्फ़ इस फ़ोन की स्क्रीन का है, data तो सर्वर अपने login से ही देता है. OTP का समय निकल चुका हो तो यह रास्ता भी बंद.
 */
export async function unlockWithPasskey(uid) {
  const key = `open:${uid}`, m = pkMark(uid), p = options(key, '/passkey/unlock/options'), wait = Math.max(0, 4000 - (Date.now() - (OPT[key]?.at || 0)));
  let o;
  try { o = await Promise.race([p, new Promise((_, no) => { setTimeout(() => no(say('सर्वर से connection नहीं हुआ — internet जाँचें।')), wait); })]); }
  catch (e) {
    if (e.status || !m?.id || otpUntil() <= Date.now()) throw e;
    let c; try { c = await ask({ challenge: enc(crypto.getRandomValues(new Uint8Array(32))), rpId: window.location.hostname, timeout: 60000, allowCredentials: [{ type: 'public-key', id: m.id, transports: ['internal'] }] }); } catch (x) { throw whyGet(x); }
    if (c.id !== m.id || !(new Uint8Array(c.response.authenticatorData)[32] & 4)) throw say(NOT);
    return { ok: true, local: true };
  }
  if (m?.id && !o.allowCredentials.some(k => k.id === m.id)) { used(key); throw say('इस फ़ोन की चाबी हटा दी गई है — पासवर्ड से लॉगिन करें', { gone: true }); }
  let c; try { c = await ask(o); } catch (e) { throw whyGet(e); }
  used(key);
  const d = await authPost('/passkey/unlock', proof(c));
  if (d.session) saveAssistSession(d.session); if (d.id && m && !m.id) setMark(uid, { ...m, id: d.id });      // 🆕 हर बार खोलने पर login आगे बढ़ता है
  return d;
}

/** login पन्ना खुलते ही options मँगा लो → दबाते ही उँगली माँगे. सर्वर कहे "समय पूरा" तो पन्ने को पहले ही पता चल जाए */
export const warmLogin = uid => options(`login:${uid}`, '/passkey/login/options', { uid, trustToken: trustOf(uid)?.token || '' });
/** login पन्ने से → वही जवाब जो password वाला login देता है */
export async function loginWithPasskey(uid) {
  const key = `login:${uid}`, trustToken = trustOf(uid)?.token || '', o = await options(key, '/passkey/login/options', { uid, trustToken });
  let c; try { c = await ask(o); } catch (e) { throw whyGet(e); }
  used(key);
  return authPost('/passkey/login', { uid, trustToken, credential: proof(c), endpoint: await pushEndpoint() });
}
