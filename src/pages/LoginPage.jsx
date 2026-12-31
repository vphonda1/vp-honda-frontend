// ════════════════════════════════════════════════════════════════════════════
// src/pages/LoginPage.jsx — 🔐 Login: username + password + captcha · OTP से नया password
// ════════════════════════════════════════════════════════════════════════════
// 🆕 ऊपर तीन रास्ते: 👑 Admin · 👷 स्टाफ़ · 🏍️ ग्राहक. हर एक का अपना login, और अंदर वही दिखता है जो उसके नियम में है:
//   Admin  — पूरा ऐप
//   स्टाफ़  — वही हिस्से जो मालिक ने "किसको क्या दिखे" में दिए (utils/perms.js, सर्वर: utils/apiLock.js)
//   ग्राहक — मोबाइल नंबर + code (components/CustLogin.jsx) → अलग ग्राहक ऐप /my/, दुकान का कुछ नहीं
// Admin और स्टाफ़ की जाँच पूरी तरह सर्वर पर (/api/auth): ग़लत रास्ता चुना तो अंदर नहीं —
// इस file में या फ़ोन पर कोई password / PIN नहीं रहता, सिर्फ़ पहचान का token.
//   क़दम: login → (नया फ़ोन हो और मालिक ने चालू किया हो तो otp) → (पहली बार हो तो first) → ऐप
//         पासवर्ड भूल गए: forgot → otp → newpw → ऐप
//   🆕 👆 OTP के बाद 6 घंटे तक इसी फ़ोन पर: "फिंगरप्रिंट / चेहरे से खोलें" बटन (utils/passkey.js)
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { Eye, EyeOff, RefreshCw } from 'lucide-react';
import { api } from '../utils/apiConfig';
import { b3 } from '../utils/ui3d';
import { clearAssistSession, saveAssistSession, wrongRole } from '../utils/assistantSession';
import { authPost, pushEndpoint } from '../utils/authClient';
import { clearApiCache, purgePrivate, unlockAs } from '../utils/apiGuard';
import { BIO, bioWait, allKeys, afterLogin, allTrust, dropTrust, lastUser, leftText, loginWithPasskey, passkeySupported, pkMark, setMark, trustOf, warmLogin } from '../utils/passkey';      // 🆕 👆

// 🆕 ग्राहक वाला हिस्सा तभी download होता है जब कोई "ग्राहक" चुने
const CustLogin = lazy(() => import('../components/CustLogin').catch(() => ({ default: () => <a href="/my/" style={{ display: 'block', textAlign: 'center', padding: 16, borderRadius: 12, background: '#c8102e', color: '#fff', fontWeight: 800, textDecoration: 'none' }}>ग्राहक ऐप खोलें</a> })));
const WAYS = [
  { k: 'admin',    i: '👑', t: 'Admin',  s: 'मालिक का login',            c: '#1e3a8a', see: 'पूरा ऐप: मुनाफ़ा, GST, ITR, वेतन, सारी सेटिंग' },
  { k: 'staff',    i: '👷', t: 'स्टाफ़',  s: 'कर्मचारी का login',          c: '#0f766e', see: 'वही काम जो मालिक ने आपको दिए हैं' },
  { k: 'customer', i: '🏍️', t: 'ग्राहक', s: 'मोबाइल नंबर और code से', c: '#c8102e', see: 'सिर्फ़ आपकी अपनी गाड़ी, सर्विस, बिल और बीमा' },
];
const uidRole = u => (u ? (u.uid === 'admin-1' ? 'admin' : 'staff') : '');
/** पिछली बार क्या चुना था; पहली बार ख़ाली → तीनों बड़े बटन */
const wayNow = () => { let w = ''; try { w = localStorage.getItem('vpLoginAs') || ''; } catch { /* storage बंद */ } return WAYS.some(x => x.k === w) ? w : uidRole(lastUser()); };
const keepWay = w => { try { localStorage.setItem('vpLoginAs', w); } catch { /* storage बंद */ } };

// App.jsx यहीं से doLogout लेता है
export const doLogout = () => {
  localStorage.removeItem('vpSession');
  localStorage.removeItem('vpAdminSession');
  localStorage.removeItem('vpStaffSession');
  clearAssistSession();
  unlockAs(null); clearApiCache(); purgePrivate(true);      // 🆕 अगला आदमी पिछले वाले का data न देखे
};

// ── Role-wise permissions ───────────────────────────────────────────────────
export const ROLE_PERMISSIONS = {
  admin: {
    canViewAll:         true,
    canEditStaff:       true,
    canDeleteStaff:     true,
    canAddPayment:      true,
    canAddIncentive:    true,
    canAddNote:         true,
    canViewPaySlip:     true,
    canDownloadPaySlip: true,
    canViewAllStaff:    true,
    canAccessAdmin:     true,
    canEditSettings:    true,
    canManageUsers:     true,
    canViewReports:     true,
    canExportData:      true,
    canDeleteQuotation: true,   // Quotation delete — admin only
    canViewDataMgmt:    true,   // Data Management menu — admin only
    staffId:            null,
  },
  staff: {
    canViewAll:         false,
    canEditStaff:       false,
    canDeleteStaff:     false,
    canAddPayment:      false,
    canAddIncentive:    false,
    canAddNote:         false,
    canViewPaySlip:     true,
    canDownloadPaySlip: true,
    canViewAllStaff:    false,
    canAccessAdmin:     false,
    canEditSettings:    false,
    canManageUsers:     false,
    canViewReports:     false,
    canExportData:      false,
    canDeleteQuotation: false,  // Staff को delete नहीं
    canViewDataMgmt:    false,  // Data Management hidden
    staffId:            null,
  },
};

const INPUT = 'w-full border-2 border-gray-300 focus:border-blue-600 rounded-lg px-4 py-3 text-gray-800 text-base outline-none bg-white';
const BTN   = 'w-full bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold py-3 rounded-lg text-base';
const LINK  = 'text-blue-700 font-bold text-sm py-2';

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-gray-700 text-sm font-bold mb-1">{label}</span>
      {children}
      {hint && <span className="block text-gray-500 text-xs mt-1">{hint}</span>}
    </label>
  );
}

function PassInput({ value, onChange, auto, autoFocus }) {
  const [show, setShow] = useState(false);
  return (
    <span className="relative block">
      <input type={show ? 'text' : 'password'} value={value} onChange={e => onChange(e.target.value)} autoComplete={auto} autoFocus={autoFocus}
        maxLength={72} className={`${INPUT} pr-12`} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'छिपाएँ' : 'दिखाएँ'} className="absolute right-1 top-1 p-3 text-gray-500">
        {show ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </span>
  );
}

/** तस्वीर वाले अंक. सर्वर सो रहा हो तो ख़ुद दोबारा कोशिश करता है */
function Captcha({ cap, reload, value, onChange }) {
  return (
    <div>
      <span className="block text-gray-700 text-sm font-bold mb-1">तस्वीर में दिख रहे 5 अंक लिखें</span>
      <span className="flex gap-2 items-center">
        <span className="flex items-center justify-center rounded-lg bg-slate-100 border-2 border-gray-300 overflow-hidden flex-shrink-0" style={{ width: 160, height: 52 }}>
          {cap.svg ? <img alt="5 अंक" width={160} height={51} src={`data:image/svg+xml;utf8,${encodeURIComponent(cap.svg)}`} />
            : <span className="text-xs text-gray-600 text-center px-2">{cap.msg || '⏳ आ रही है…'}</span>}
        </span>
        <button type="button" onClick={reload} aria-label="दूसरी तस्वीर" className="p-2 text-gray-600"><RefreshCw size={20} /></button>
        <input inputMode="numeric" autoComplete="off" maxLength={5} value={value} onChange={e => onChange(e.target.value.replace(/\D/g, ''))}
          aria-label="तस्वीर वाले अंक" className={`${INPUT} tracking-widest`} style={{ minWidth: 0, paddingLeft: 10, paddingRight: 4 }} />
      </span>
    </div>
  );
}

/** 🆕 👆 इस फ़ोन पर फिंगरप्रिंट चालू है? {u, until} → बटन; until 0 → OTP के 6 घंटे पूरे; null → कुछ नहीं */
const fpNow = () => { const u = lastUser(); return u && pkMark(u.uid) ? { u, until: trustOf(u.uid)?.until || 0 } : null; };

export default function LoginPage({ onLogin }) {
  const [step, setStep]   = useState('login');
  const [f, setF]         = useState({ username: '', password: '', cap: '', code: '', user2: '', new1: '', new2: '' });
  const [cap, setCap]     = useState({});
  const [otp, setOtp]     = useState({});              // {rid, sent, at}
  const [ticket, setTicket] = useState('');
  const [got, setGot]     = useState(null);            // login हो चुका, पहले password बनाना है
  const [busy, setBusy]   = useState(false);
  const [error, setError] = useState('');
  const [note, setNote]   = useState(() => {
    try { const m = sessionStorage.getItem('vpLoginMsg') || ''; sessionStorage.removeItem('vpLoginMsg'); return m; } catch { return ''; }
  });
  const [now, setNow]     = useState(Date.now());
  const [fp, setFp]       = useState(fpNow), [finger, setFinger] = useState(false);      // 🆕 👆
  const [as, setAs]       = useState(wayNow);         // 🆕 admin | staff | customer | '' (अभी चुना नहीं)
  const way = WAYS.find(w => w.k === as), myFp = fp && uidRole(fp.u) === as ? fp : null;      // मालिक का फिंगरप्रिंट स्टाफ़ वाले हिस्से में नहीं, और उल्टा भी नहीं
  const capRun = useRef(0), lock = useRef(false);
  const pick = k => { if (busy || finger || k === as) return; setAs(k); keepWay(k); setError(''); setNote(''); setF(x => ({ ...x, username: '', password: '' })); };
  const set = k => v => { setF(x => ({ ...x, [k]: v })); setError(''); };

  const loadCap = useCallback(async () => {
    const run = ++capRun.current;
    setCap({}); setF(x => ({ ...x, cap: '' }));
    const slow = setTimeout(() => { if (run === capRun.current) setCap(c => (c.svg ? c : { msg: '⏳ सर्वर जाग रहा है… 30–50 सेकंड' })); }, 4000);
    for (let i = 0; i < 12 && run === capRun.current; i++) {
      try {
        const d = await authPost('/captcha');
        if (run === capRun.current) setCap(d);
        break;
      } catch (e) {
        if (run !== capRun.current) break;
        if (e.status === 404 || e.status === 429) { setCap({ msg: '⚠️ नहीं आई' }); setError(e.message); break; }
        setCap({ msg: '⏳ सर्वर से जोड़ रहे हैं…' });
        await new Promise(r => setTimeout(r, 5000));
      }
    }
    clearTimeout(slow);
  }, []);

  useEffect(() => {
    loadCap();
    // पहले से login है → सीधे अंदर
    try {
      const u = JSON.parse(localStorage.getItem('vpSession') || 'null');
      if (u?.role && wrongRole(u.role)) doLogout();
      else if (u?.role === 'admin') onLogin(u);
      else if (u?.role === 'staff') {
        const list = JSON.parse(localStorage.getItem('staffData') || '[]');
        if (list.some(s => String(s.id) === String(u.staffId))) onLogin({ ...u }); else doLogout();
      }
    } catch { doLogout(); }
    return () => { capRun.current++; };
  }, []); // eslint-disable-line

  // 🆕 👆 फ़ोन यह चला न पाए तो बटन नहीं. सर्वर कहे कि OTP का समय पूरा → बटन की जगह सूचना
  const noFp = useCallback((uid, e) => {
    const code = e?.data?.code;
    if (code === 'OTP_REQUIRED') { dropTrust(uid); setFp(x => (x ? { ...x, until: 0 } : x)); return true; }
    if (code === 'PASSKEY_UNAVAILABLE') { setMark(uid, null); setFp(null); }
    return false;
  }, []);
  useEffect(() => {
    if (!fp) return undefined;
    let on = true;
    passkeySupported().then(ok => { if (!on) return; if (!ok) setFp(null); else if (fp.until) warmLogin(fp.u.uid).catch(e => on && noFp(fp.u.uid, e)); });
    const t = setInterval(() => { if (on) setFp(x => (x?.until && x.until <= Date.now() ? { ...x, until: 0 } : x && { ...x })); }, 30000);
    return () => { on = false; clearInterval(t); };
  }, []); // eslint-disable-line
  const byFinger = async () => {
    if (lock.current) return;
    lock.current = true; setFinger(true); setError(''); setNote('');
    try { landed(await loginWithPasskey(fp.u.uid)); return; }
    catch (x) { if (!noFp(fp.u.uid, x)) setError(x.message); }
    finally { lock.current = false; setFinger(false); }
  };

  useEffect(() => {                                    // "दोबारा भेजें" की गिनती
    if (step !== 'otp') return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [step, otp.at]);

  const go = (s) => { setStep(s); setError(''); setNote(''); if (s === 'login' || s === 'forgot') loadCap(); };

  /** ऐप में दाख़िल — session की शक्ल पहले जैसी ही */
  const enter = (d) => {
    saveAssistSession(d); afterLogin(d); keepWay(d.user.role === 'admin' ? 'admin' : 'staff');
    const user = { ...d.user, permissions: d.user.role === 'admin' ? ROLE_PERMISSIONS.admin : { ...ROLE_PERMISSIONS.staff, staffId: d.user.staffId } };
    localStorage.setItem('vpSession', JSON.stringify(user));
    if (user.role === 'admin') localStorage.setItem('vpAdminSession', 'true');
    else {
      localStorage.removeItem('vpAdminSession');
      localStorage.setItem('vpStaffSession', JSON.stringify({ id: user.staffId, name: user.name, position: user.position }));
    }
    // स्टाफ़ सूची ताज़ा — ऐप के बाक़ी पन्ने इसी से चलते हैं (सर्वर अब इसे login के बाद ही देता है)
    try { localStorage.removeItem('staffData'); } catch {}
    fetch(api('/api/staff')).then(r => (r.ok ? r.json() : [])).then(l => {
      if (Array.isArray(l) && l.length) localStorage.setItem('staffData', JSON.stringify(l));
    }).catch(() => {});
    onLogin(user);
  };
  const landed = (d) => {
    if (!d.must && !d.first) return enter(d);
    saveAssistSession(d); afterLogin(d);
    setGot(d); setF(x => ({ ...x, user2: d.username === 'admin' ? '' : d.username })); go('first');
  };

  const run = (fn) => async (e) => {
    e?.preventDefault?.();
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { await fn(); }
    catch (x) {
      setError(x.message);
      if (x.data?.as) { setAs(x.data.as); setError(x.data.as === 'admin' ? 'यह मालिक का खाता है, इसलिए ऊपर "Admin" चुन दिया है। तस्वीर के नए अंक भरकर Login दबाएँ।' : 'यह स्टाफ़ का खाता है, इसलिए ऊपर "स्टाफ़" चुन दिया है। तस्वीर के नए अंक भरकर Login दबाएँ।'); }      // 🆕
      if (x.data?.expired) { setStep(otp.reset ? 'forgot' : 'login'); loadCap(); }
      else if (step === 'login' || step === 'forgot') loadCap();       // captcha एक ही बार चलती है
    }
    lock.current = false; setBusy(false);
  };
  const needCap = () => { if (f.cap.length !== 5) throw new Error('तस्वीर वाले 5 अंक लिखें।'); };
  const match2  = () => { if (f.new1 !== f.new2) throw new Error('दोनों बार एक जैसा password लिखें।'); };

  const login = run(async () => {
    needCap();
    const d = await authPost('/login', { as, username: f.username, password: f.password, capId: cap.id, cap: f.cap, trust: allTrust(), pks: allKeys(), endpoint: await pushEndpoint() });
    if (d.needOtp) { setOtp({ ...d, at: Date.now() }); setF(x => ({ ...x, code: '' })); setStep('otp'); } else landed(d);
  });
  const forgot = run(async () => {
    needCap();
    const d = await authPost('/forgot', { username: f.username, capId: cap.id, cap: f.cap });
    setOtp({ ...d, reset: true, at: Date.now() }); setF(x => ({ ...x, code: '' })); setNote(''); setStep('otp');
  });
  const verify = run(async () => {
    const d = await authPost('/otp/verify', { rid: otp.rid, code: f.code, pks: allKeys(), endpoint: await pushEndpoint() });
    if (d.ticket) { setTicket(d.ticket); setF(x => ({ ...x, username: d.username, new1: '', new2: '' })); setStep('newpw'); } else landed(d);
  });
  const resend = run(async () => {
    const d = await authPost('/otp/resend', { rid: otp.rid });
    setOtp(o => ({ ...o, ...d, at: Date.now() })); setF(x => ({ ...x, code: '' })); setNote('नया OTP भेज दिया।');
  });
  const newpw = run(async () => { match2(); enter(await authPost('/reset', { ticket, password: f.new1, endpoint: await pushEndpoint() })); });
  const first = run(async () => {
    match2();
    const d = await authPost('/account/save', { old: f.password, password: f.new1, ...(f.user2.trim() ? { username: f.user2 } : {}), endpoint: await pushEndpoint() });
    if (d.needOtp) { go('login'); throw new Error('OTP का समय निकल गया। उसी password से दोबारा login करें, नया OTP आएगा।'); }
    enter(d.session);
  });

  const wait = Math.min(60, Math.max(0, 60 - Math.floor((now - (otp.at || 0)) / 1000)));
  const TITLE = { login: way ? `${way.i} ${way.t} login` : 'आप कौन हैं?', forgot: 'पासवर्ड भूल गए?', otp: 'OTP डालें', newpw: 'नया password बनाएँ', first: got?.must ? 'अपना password बनाएँ' : 'नया password बना लें' };
  const passHint = `कम से कम ${got?.user?.role === 'admin' ? 8 : 6} अक्षर। नाम, मोबाइल या 123456 जैसा न रखें।`;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center text-white mb-4">
          <img src="/logo.png" alt="VP Honda" width={72} height={72} className="mx-auto mb-2 object-contain" style={{ width: 72, height: 72 }} />
          <h1 className="text-2xl font-black tracking-widest">VP HONDA</h1>
          <p className="text-blue-300 text-sm">Parwaliya Sadak, Bhopal (M.P.)</p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-5">
          {/* 🆕 तीन रास्ते: पहली बार बड़े बटन, फिर ऊपर तीन छोटे */}
          {step === 'login' && way && <div role="group" aria-label="किसका login" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 8, marginBottom: 16 }}>{WAYS.map(w => { const on = w.k === as; return <button key={w.k} type="button" aria-pressed={on} onClick={() => pick(w.k)} style={{ ...(on ? b3(w.c) : { background: '#fff' }), border: `2px solid ${on ? w.c : '#d1d5db'}`, color: on ? '#fff' : '#1f2937', borderRadius: 12, padding: '9px 4px', minHeight: 66, fontSize: 15, fontWeight: 800, lineHeight: 1.3 }}><span style={{ display: 'block', fontSize: 22 }}>{w.i}</span>{w.t}</button>; })}</div>}
          <h2 className="text-xl font-black text-gray-800 mb-3">{TITLE[step]}</h2>
          {step === 'login' && way && <p style={{ margin: '-6px 0 14px', fontSize: 14, lineHeight: 1.45, color: '#4b5563' }}>अंदर दिखेगा: {way.see}</p>}
          {step === 'login' && !way && <div style={{ display: 'grid', gap: 10 }}>{WAYS.map(w => <button key={w.k} type="button" onClick={() => pick(w.k)} style={{ ...b3(w.c), display: 'flex', alignItems: 'center', gap: 14, width: '100%', textAlign: 'left', border: 0, borderRadius: 14, padding: '14px 16px', color: '#fff' }}><span style={{ fontSize: 30, lineHeight: 1 }}>{w.i}</span><span style={{ minWidth: 0 }}><b style={{ display: 'block', fontSize: 19, lineHeight: 1.3 }}>{w.t}</b><span style={{ fontSize: 14, lineHeight: 1.4 }}>{w.s}</span></span></button>)}</div>}
          {note && !(step === 'login' && myFp && !myFp.until && note.startsWith('🔐')) && <div className="mb-3 p-3 bg-blue-50 border border-blue-300 rounded-lg text-blue-900 text-sm">{note}</div>}
          {error && <div role="alert" className="mb-3 p-3 bg-red-50 border border-red-300 rounded-lg text-red-700 text-sm font-medium">{error}</div>}

          {step === 'login' && as === 'customer' && <Suspense fallback={<p className="text-sm text-gray-600 text-center" style={{ padding: 20 }}>खुल रहा है…</p>}><CustLogin /></Suspense>}

          {step === 'login' && myFp && (myFp.until ? (
            <div className="mb-4">
              <button type="button" onClick={byFinger} disabled={busy || finger} style={{ ...b3('#15803d'), width: '100%', color: '#fff', border: 0, borderRadius: 14, padding: '16px 10px', fontSize: 17, fontWeight: 900 }}>{finger ? bioWait : `👆 ${BIO} से खोलें`}</button>
              <p className="text-xs text-gray-600 text-center mt-2">खाता: <b>{fp.u.name || fp.u.username}</b> ({fp.u.username}) · OTP के {leftText(fp.until)} बाक़ी — उसके बाद पासवर्ड + OTP</p>
              <p className="text-sm text-gray-500 text-center mt-3" style={{ borderTop: '1px solid #e5e7eb', paddingTop: 12 }}>या password से login करें</p>
            </div>
          ) : (
            <div className="mb-3 p-3 bg-blue-50 border border-blue-300 rounded-lg text-blue-900 text-sm">🔐 OTP के {fp.u.h || 6} घंटे पूरे हो गए — नीचे पासवर्ड और OTP से लॉगिन करें. उसके बाद logout करने तक फिर फिंगरप्रिंट से खुलेगा.</div>
          ))}

          {step === 'login' && (as === 'admin' || as === 'staff') && (
            <form key={as} onSubmit={login} className="space-y-4">
              <Field label="Username" hint="username, मोबाइल नंबर या पूरा नाम">
                <input value={f.username} onChange={e => set('username')(e.target.value)} autoComplete="username" autoCapitalize="none" autoFocus={!myFp?.until} className={INPUT} />
              </Field>
              <Field label="Password" hint={as === 'staff' ? 'पहली बार: password की जगह अपना पुराना PIN लिखें' : ''}>
                <PassInput value={f.password} onChange={set('password')} auto="current-password" />
              </Field>
              <Captcha cap={cap} reload={loadCap} value={f.cap} onChange={set('cap')} />
              <button type="submit" disabled={busy || !cap.svg} className={BTN} style={{ background: way.c }}>{busy ? '⏳ जाँच रहे हैं…' : 'Login'}</button>
              <div className="text-center"><button type="button" onClick={() => go('forgot')} className={LINK}>पासवर्ड भूल गए?</button></div>
            </form>
          )}

          {step === 'forgot' && (
            <form onSubmit={forgot} className="space-y-4">
              <Field label="Username या मोबाइल नंबर" hint={as === 'staff' ? 'OTP आपके ईमेल पर आता है। ईमेल न जा पाए तो मालिक की ऐप पर।' : 'OTP आपके ईमेल पर आता है।'}>
                <input value={f.username} onChange={e => set('username')(e.target.value)} autoComplete="username" autoCapitalize="none" autoFocus className={INPUT} />
              </Field>
              <Captcha cap={cap} reload={loadCap} value={f.cap} onChange={set('cap')} />
              <button type="submit" disabled={busy || !cap.svg} className={BTN}>{busy ? '⏳ भेज रहे हैं…' : 'OTP भेजें'}</button>
              <div className="text-center"><button type="button" onClick={() => go('login')} className={LINK}>← वापस login पर</button></div>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={verify} className="space-y-4">
              <div className="text-sm text-gray-700">
                {!otp.reset && <p className="mb-1">password सही है। अब OTP डालें, तभी login होगा।{otp.hours > 0 && ` इसके बाद ${otp.hours} घंटे तक इस फ़ोन पर OTP दोबारा नहीं लगेगी।`}</p>}
                OTP यहाँ गया है:
                <ul className="mt-1 space-y-1">{(otp.sent || []).map(x => <li key={x} className="font-bold">✅ {x}</li>)}</ul>
                {(otp.sent || []).some(x => /^ईमेल/.test(x)) && <p className="mt-1 text-xs text-gray-600">ईमेल न दिखे तो Spam में भी देखें।</p>}
              </div>
              <Field label="6 अंक का OTP" hint="10 मिनट तक चलेगा">
                <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={f.code} onChange={e => set('code')(e.target.value.replace(/\D/g, ''))}
                  className={`${INPUT} text-center font-bold tracking-widest`} style={{ fontSize: 24 }} />
              </Field>
              <button type="submit" disabled={busy || f.code.length !== 6} className={BTN}>{busy ? '⏳ जाँच रहे हैं…' : 'आगे बढ़ें'}</button>
              <div className="flex justify-between">
                <button type="button" onClick={() => go('login')} className={LINK}>← वापस</button>
                <button type="button" onClick={resend} disabled={busy || wait > 0} className={`${LINK} disabled:text-gray-500`}>{wait ? `दोबारा भेजें (${wait})` : 'दोबारा भेजें'}</button>
              </div>
            </form>
          )}

          {step === 'newpw' && (
            <form onSubmit={newpw} className="space-y-4">
              <p className="text-sm text-gray-700">आपका username: <b>{f.username}</b></p>
              <input type="text" value={f.username} autoComplete="username" readOnly hidden />
              <Field label="नया password" hint="कम से कम 6 अक्षर (मालिक का 8)। नाम, मोबाइल या 123456 जैसा न रखें।"><PassInput value={f.new1} onChange={set('new1')} auto="new-password" autoFocus /></Field>
              <Field label="वही password दोबारा"><PassInput value={f.new2} onChange={set('new2')} auto="new-password" /></Field>
              <button type="submit" disabled={busy || !f.new1 || !f.new2} className={BTN}>{busy ? '⏳ सेव हो रहा है…' : 'सेव करके login करें'}</button>
            </form>
          )}

          {step === 'first' && (
            <form onSubmit={first} className="space-y-4">
              <p className="text-sm text-gray-700">{got.must
                ? `नमस्ते ${got.name}! अब अपना password बनाएँ — आगे इसी से login होगा। पुराना PIN बंद हो जाएगा।`
                : 'अभी आप Render वाले password से आए हैं। ऐप में अपना नया password बना लें — फिर वह पुराना बंद हो जाएगा।'}</p>
              <Field label="अपना username" hint="अंग्रेज़ी में, 3–20 अक्षर। आगे login में यही लिखना है।">
                <input value={f.user2} onChange={e => set('user2')(e.target.value)} placeholder={got.username} autoComplete="username" autoCapitalize="none" className={INPUT} />
              </Field>
              <Field label="नया password" hint={passHint}><PassInput value={f.new1} onChange={set('new1')} auto="new-password" /></Field>
              <Field label="वही password दोबारा"><PassInput value={f.new2} onChange={set('new2')} auto="new-password" /></Field>
              <button type="submit" disabled={busy || !f.new1 || !f.new2} className={BTN}>{busy ? '⏳ सेव हो रहा है…' : 'सेव करके आगे बढ़ें'}</button>
              {!got.must && <div className="text-center"><button type="button" onClick={() => enter(got)} className={LINK}>बाद में बनाऊँगा</button></div>}
            </form>
          )}
        </div>
        <p className="text-center text-slate-400 text-xs mt-4">© 2026 VP Honda Dealership, Bhopal</p>
      </div>
    </div>
  );
}
