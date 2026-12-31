// ════════════════════════════════════════════════════════════════════════════
// src/components/AppLock.jsx — 🆕 🔒 ऐप का ताला (फिंगरप्रिंट / चेहरा) और OTP के 6 घंटे
// ════════════════════════════════════════════════════════════════════════════
// App.jsx में एक बार लगा है, हर पन्ने पर काम करता है:
//   • ताला: इस फ़ोन पर फिंगरप्रिंट चालू हो और ऐप नया खुला, या 5 मिनट बाहर रहकर लौटे. नीचे भरा जा रहा फ़ॉर्म वैसा ही रहता है.
//   • OTP के 10 मिनट बचे → ऊपर पट्टी, ताकि भरा हुआ सेव हो जाए. पूरे होते ही सर्वर से पक्का करके login पन्ना.
//   • login के बाद एक बार "अगली बार फिंगरप्रिंट से खोलें?" (बाक़ी popup बंद होने के बाद)
//   • 'vp-passkey-open' event → सेटिंग का डिब्बा
// भारी हिस्सा (PasskeySheet.jsx) तभी उतरता है जब खुलना हो — ऐप धीमा नहीं होता.
// ════════════════════════════════════════════════════════════════════════════
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { b3 } from '../utils/ui3d';
import { pkMark, setMark, stale, touch, forget, otpUntil, keepOn, BIO, bioWait, leftText, passkeySupported, warmUnlock, unlockWithPasskey, offerFlag, clearOffer, skipped } from '../utils/passkey';

const PasskeySheet = lazy(() => import('./PasskeySheet'));
const TOP = 2147483000;                                       // सबसे ऊपर — कोई popup ताले के ऊपर न दिखे

/** पूरी स्क्रीन का ताला */
function LockScreen({ user, onOpen, onLogout }) {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [, tick] = useState(0), box = useRef(null), until = otpUntil(), over = until && until <= Date.now();
  // नीचे का पन्ना वैसा ही रहे, पर उसे छुआ या पढ़ा न जा सके
  useLayoutEffect(() => {
    const mine = box.current, rest = [...document.body.children].filter(x => x !== mine && !x.inert), was = document.body.style.overflow;
    rest.forEach(x => { x.inert = true; }); document.body.style.overflow = 'hidden'; document.activeElement?.blur?.(); mine?.querySelector('button')?.focus?.();
    return () => { rest.forEach(x => { x.inert = false; }); document.body.style.overflow = was; };
  }, []);
  useEffect(() => { warmUnlock(user.id); const t = setInterval(() => tick(n => n + 1), 20000); return () => clearInterval(t); }, [user.id]);
  const open = async () => {
    if (busy) return;
    setBusy(true); setMsg('');
    try { await unlockWithPasskey(user.id); onOpen(); return; }
    catch (e) { if (e.gone || e.data?.gone || e.data?.code === 'PASSKEY_UNAVAILABLE') setMark(user.id, null); setMsg(e.message); }
    setBusy(false);
  };
  // ताला पहले नहीं हटता: "रद्द" दबाया तो भी बंद ही रहे
  const out = () => { if (window.confirm('पासवर्ड से लॉगिन करने के लिए logout होगा। जो फ़ॉर्म अभी सेव नहीं किया, वह दोबारा भरना पड़ सकता है। आगे बढ़ें?')) onLogout(); };
  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label="ऐप का ताला" style={{ position: 'fixed', inset: 0, zIndex: TOP, overflowY: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18, background: 'linear-gradient(160deg,#0f172a,#1e1b4b 55%,#450a0a)', color: '#fff', fontFamily: 'inherit' }}>
      <div style={{ width: '100%', maxWidth: 380, textAlign: 'center' }}>
        <img src="/logo.png" alt="" width={76} height={76} style={{ width: 76, height: 76, objectFit: 'contain', borderRadius: '50%', background: '#fff', margin: '0 auto 10px', display: 'block' }} />
        <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: 1 }}>🔒 VP Honda</div>
        <div style={{ fontSize: 16, color: '#cbd5e1', margin: '4px 0 22px' }}>{user.role === 'admin' ? 'मालिक' : user.name}</div>
        <button type="button" onClick={open} disabled={busy} style={{ ...b3('#15803d'), width: '100%', color: '#fff', border: 0, borderRadius: 16, padding: '17px 12px', fontSize: 18, fontWeight: 900, cursor: 'pointer', opacity: busy ? .8 : 1 }}>{busy ? bioWait : `👆 ${BIO} से खोलें`}</button>
        {msg && <div role="alert" style={{ background: '#fef2f2', color: '#991b1b', borderRadius: 12, padding: '11px 13px', marginTop: 12, fontSize: 14.5, fontWeight: 700, whiteSpace: 'pre-line', textAlign: 'left' }}>{msg}</div>}
        {!!until && <div style={{ fontSize: 14, color: '#cbd5e1', marginTop: 12 }}>{over ? '🔐 OTP का समय पूरा हो गया, अब पासवर्ड और OTP से खुलेगा' : keepOn() ? 'logout करने तक OTP नहीं लगेगा' : `OTP के ${leftText(until)} बाक़ी`}</div>}
        <button type="button" onClick={out} style={{ background: 'transparent', color: '#fff', border: '1.5px solid rgba(255,255,255,.45)', borderRadius: 13, padding: '11px 16px', marginTop: 24, fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>पासवर्ड से लॉगिन करें</button>
      </div>
    </div>
  );
}

/** कोई और popup खुला है, या कुछ लिखा जा रहा है → अभी मत पूछो */
const busyNow = () => document.hidden || document.body.style.overflow === 'hidden' || !!document.querySelector('[role="dialog"],[aria-modal="true"]') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');

export default function AppLock({ user, onLogout }) {
  const uid = user.id, [locked, setLocked] = useState(() => !!pkMark(uid) && stale()), [sheet, setSheet] = useState(''), [warn, setWarn] = useState(0), can = useRef(null), want = useRef(''), hush = useRef(false), shut = useRef(false), lockedRef = useRef(locked);
  lockedRef.current = locked;
  const open = useCallback(() => { touch(); setLocked(false); }, []);

  // ── ताला ──
  useEffect(() => {
    let on = true;
    passkeySupported().then(ok => { can.current = ok; if (on && !ok && lockedRef.current) open(); });      // फ़ोन में अब फिंगरप्रिंट / स्क्रीन लॉक ही नहीं → कोई फँसे नहीं
    if (lockedRef.current) forget(); else touch();
    const look = () => {
      if (document.hidden) { if (!lockedRef.current && !stale()) touch(); return; }
      if (lockedRef.current) return;
      if (can.current !== false && pkMark(uid) && stale()) { forget(); setLocked(true); } else touch();
    };
    const beat = setInterval(() => { if (!document.hidden && !lockedRef.current) look(); }, 30000);
    document.addEventListener('visibilitychange', look); window.addEventListener('pageshow', look); window.addEventListener('focus', look);
    return () => { on = false; clearInterval(beat); document.removeEventListener('visibilitychange', look); window.removeEventListener('pageshow', look); window.removeEventListener('focus', look); };
  }, [uid, open]);

  // ── OTP का समय: 10 मिनट पहले पट्टी, पूरा होते ही सर्वर से पक्का ──
  useEffect(() => {
    let t; const run = () => {
      const u = otpUntil(), left = u - Date.now(); if (!u) return;
      if (left <= 0) { setWarn(0); window.dispatchEvent(new Event('vp-401')); t = setTimeout(run, 60000); return; }
      if (left <= 10 * 60000 && !shut.current) setWarn(Math.ceil(left / 60000));
      t = setTimeout(run, Math.max(1000, left > 10 * 60000 ? Math.min(left - 10 * 60000, 3600000) : Math.min(left + 1500, 30000)));
    };
    run(); const back = () => { if (!document.hidden) { clearTimeout(t); run(); } };
    document.addEventListener('visibilitychange', back);
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', back); };
  }, [uid]);

  // ── सेटिंग और एक बार पूछना ──
  useEffect(() => {
    const go = () => { want.current = ''; clearOffer(); setSheet('set'); };
    const me = e => {      // पुराना login (6 घंटे वाले नियम से पहले का): एक बार बताओ
      const d = e.detail || {}; if (d.otpMode === 'always' && !d.otpUntil && !want.current && !hush.current) want.current = 'old';
    };
    window.addEventListener('vp-passkey-open', go); window.addEventListener('vp-me', me);
    want.current = offerFlag() || '';
    const t = setInterval(() => {
      const w = want.current; if (!w || lockedRef.current || can.current === null) return;
      if (skipped(uid) || (w !== 'mail' && (!can.current || pkMark(uid)))) { want.current = ''; hush.current = true; clearOffer(); return; }
      if (busyNow()) return;
      want.current = ''; hush.current = true; clearOffer(); setSheet(w);
    }, 2500);
    return () => { clearInterval(t); window.removeEventListener('vp-passkey-open', go); window.removeEventListener('vp-me', me); };
  }, [uid]);

  return createPortal(<>
    {warn > 0 && !locked && <div role="status" style={{ position: 'fixed', top: 54, left: 8, right: 8, zIndex: 180, maxWidth: 560, margin: '0 auto', background: '#fffbeb', color: '#78350f', border: '2px solid #f59e0b', borderRadius: 13, padding: '10px 12px', display: 'flex', gap: 10, alignItems: 'center', fontSize: 14, lineHeight: 1.5, boxShadow: '0 8px 24px rgba(15,23,42,.25)' }}>
      <span style={{ flex: 1 }}>⏳ <b>OTP का समय {warn} मिनट में पूरा होगा।</b> कुछ भर रहे हों तो सेव कर लें। फिर पासवर्ड और OTP से दोबारा लॉगिन होगा।</span>
      <button type="button" onClick={() => { shut.current = true; setWarn(0); }} aria-label="बंद करें" style={{ background: '#fde68a', color: '#78350f', border: 0, borderRadius: 9, padding: '7px 11px', fontWeight: 900, cursor: 'pointer' }}>✕</button></div>}
    {sheet && !locked && <Suspense fallback={null}><PasskeySheet kind={sheet} user={user} onLogout={onLogout} onClose={() => setSheet('')} /></Suspense>}
    {locked && <LockScreen user={user} onOpen={open} onLogout={onLogout} />}
  </>, document.body);
}
