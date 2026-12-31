// ════════════════════════════════════════════════════════════════════════════
// src/components/PasskeySheet.jsx — 🆕 👆 फिंगरप्रिंट / चेहरा: पूछने वाला डिब्बा और सेटिंग
// ════════════════════════════════════════════════════════════════════════════
// AppLock.jsx इसे खोलता है (तभी download होता है). kind:
//   'set'  सेटिंग: नियम, यह फ़ोन, OTP का बचा समय, सारे फ़ोन की सूची
//   'otp'  OTP से login के बाद: "अगली बार फिंगरप्रिंट / चेहरे से खोलें?"
//   'old'  पुराना login: एक बार password और OTP से login करने को कहना
//   'mail' मालिक: अपना OTP वाला ईमेल नहीं भरा, इसलिए OTP नहीं लगी
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from 'react';
import { b3 } from '../utils/ui3d';
import { authPost } from '../utils/authClient';
import { saveAssistSession } from '../utils/assistantSession';
import { BIO, bioWait, androidFace, keepOn, pkMark, setMark, passkeySupported, enablePasskey, lastUser, leftText, otpUntil, skip, touch } from '../utils/passkey';

const C = { ink: '#0f172a', sub: '#475569', line: '#cbd5e1', green: '#15803d', red: '#b91c1c' };
const btn = (bg, fg = '#fff') => ({ ...b3(bg), color: fg, border: 0, borderRadius: 12, padding: '12px 14px', fontWeight: 800, fontSize: 15, cursor: 'pointer' });
const box = { background: '#f8fafc', border: `1px solid ${C.line}`, borderRadius: 13, padding: 12, marginBottom: 12, fontSize: 14.5, lineHeight: 1.6 };
const day = t => (t ? new Date(t).toLocaleString('hi-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
const ON = `✅ चालू हो गया। अब logout करने तक ${BIO} से खुलेगा`;
const isAndroid = /Android/i.test(navigator.userAgent);
const LOG = { PASSKEY_ADDED: 'चालू किया', PASSKEY_REMOVED: 'हटाया' };

function Frame({ title, onClose, children }) {
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 10002, background: 'rgba(15,23,42,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()} style={{ background: '#fff', color: C.ink, borderRadius: 18, width: '100%', maxWidth: 430, maxHeight: '92vh', overflowY: 'auto', padding: 18, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}><div style={{ flex: 1, fontWeight: 900, fontSize: 19, lineHeight: 1.35 }}>{title}</div><button type="button" onClick={onClose} aria-label="बंद करें" style={{ ...btn('#e2e8f0', C.ink), padding: '6px 12px' }}>✕</button></div>
        {children}
      </div>
    </div>
  );
}
const Say = ({ m }) => (m ? <div role="status" style={{ background: m[0] === '✅' ? '#f0fdf4' : '#fef2f2', color: m[0] === '✅' ? C.green : C.red, borderRadius: 11, padding: '10px 12px', fontSize: 14, fontWeight: 700, lineHeight: 1.55, marginBottom: 12, whiteSpace: 'pre-line' }}>{m}</div> : null);

export default function PasskeySheet({ kind, user, onClose, onLogout }) {
  const uid = user.id, owner = user.role === 'admin', hrs = lastUser()?.h || 6;
  const [can, setCan] = useState(null), [d, setD] = useState(null), [mark, setM] = useState(() => pkMark(uid)), [msg, setMsg] = useState(''), [busy, setBusy] = useState('');
  const load = useCallback(() => authPost('/passkey').then(setD).catch(e => setMsg(`❌ ${e.message}`)), []);
  useEffect(() => { passkeySupported().then(setCan); if (kind === 'set') load(); }, [kind, load]);
  // इस फ़ोन की चाबी किसी और फ़ोन से हटा दी गई हो → यहाँ का निशान भी हटे
  useEffect(() => { if (d && mark?.id && !d.list.some(k => k.id === mark.id)) { setMark(uid, null); setM(null); } }, [d, mark, uid]);

  const act = async (name, fn) => { if (busy) return; setBusy(name); setMsg(''); try { setMsg(await fn()); } catch (e) { setMsg(`❌ ${e.message}`); } setBusy(''); };
  const turnOn = () => act('on', async () => { await enablePasskey(uid); touch(); setM(pkMark(uid)); if (kind === 'set') load(); return ON; });
  const remove = (id, name) => { if (!window.confirm(`"${name}" हटाएँ? उस फ़ोन पर फिंगरप्रिंट से नहीं खुलेगा, पासवर्ड और OTP लगेगा।`)) return; act(id, async () => { const r = await authPost('/passkey/remove', { id }); setD(x => ({ ...x, list: r.list })); return '✅ हटा दिया।'; }); };
  const turnOff = () => act('off', async () => { if (mark?.id) { const r = await authPost('/passkey/remove', { id: mark.id }); setD(x => (x ? { ...x, list: r.list } : x)); if (r.session) saveAssistSession(r.session); } setMark(uid, null); setM(null); if (kind === 'set') load(); return '✅ इस फ़ोन से बंद कर दिया। अब पासवर्ड से खुलेगा।'; });
  const again = () => { try { sessionStorage.setItem('vpLoginMsg', 'पासवर्ड और OTP से लॉगिन करें। उसके बाद ऐप पूछेगा: "फिंगरप्रिंट / चेहरे से खोलें?" वहाँ "चालू करें" दबा दें।'); } catch { /* */ } onLogout(); };
  const later = days => { skip(uid, days); onClose(); };

  if (kind === 'otp') return (
    <Frame title={`👆 अगली बार ${BIO} से खोलें?`} onClose={() => (msg[0] === '✅' ? onClose() : later(30))}>
      {msg[0] !== '✅' && <p style={{ fontSize: 15, lineHeight: 1.6, margin: '0 0 14px' }}>जब तक आप logout नहीं करेंगे, न पासवर्ड लगेगा, न OTP। फिंगरप्रिंट आपके फ़ोन में ही रहता है, कहीं नहीं जाता।</p>}
      <Say m={msg} />
      {msg[0] === '✅' ? <button type="button" onClick={onClose} style={{ ...btn('#0f172a'), width: '100%' }}>ठीक है</button>
        : <div style={{ display: 'flex', gap: 9 }}><button type="button" onClick={() => later(30)} style={{ ...btn('#e2e8f0', C.ink), flex: 1 }}>अभी नहीं</button><button type="button" onClick={turnOn} disabled={!!busy} style={{ ...btn(C.green), flex: 1.6 }}>{busy ? bioWait : 'चालू करें'}</button></div>}
    </Frame>
  );
  if (kind === 'old') return (
    <Frame title={`👆 अब ऐप ${BIO} से खुलेगा`} onClose={() => later(3)}>
      <p style={{ fontSize: 15, lineHeight: 1.6, margin: '0 0 14px' }}>इसके लिए एक बार पासवर्ड और OTP से लॉगिन करना होगा, फिर "चालू करें" दबाना है। उसके बाद logout करने तक सिर्फ़ उँगली या चेहरा।</p>
      <div style={{ display: 'flex', gap: 9 }}><button type="button" onClick={() => later(3)} style={{ ...btn('#e2e8f0', C.ink), flex: 1 }}>बाद में</button><button type="button" onClick={again} style={{ ...btn(C.green), flex: 1.6 }}>अभी करें</button></div>
    </Frame>
  );
  if (kind === 'mail') return (
    <Frame title="🔐 आपके login पर OTP नहीं लगी" onClose={() => later(3)}>
      <p style={{ fontSize: 15, lineHeight: 1.6, margin: '0 0 14px' }}>इसलिए फिंगरप्रिंट भी चालू नहीं हो सकता। "मेरा login" में <b>OTP का ईमेल</b> भरें (और अब तक Render वाले password से आते हों तो अपना नया password भी)। फिर logout करके दोबारा login करें।</p>
      <div style={{ display: 'flex', gap: 9 }}><button type="button" onClick={() => later(3)} style={{ ...btn('#e2e8f0', C.ink), flex: 1 }}>बाद में</button><button type="button" onClick={() => { onClose(); window.dispatchEvent(new Event('vp-account')); }} style={{ ...btn(C.green), flex: 1.6 }}>मेरा login खोलें</button></div>
    </Frame>
  );

  const h = d?.otpHours || 6, off = d && d.otpMode !== 'always', need = d && !off && (!d.otpUntil || d.via === 'otp-skipped');
  return (
    <Frame title={isAndroid ? '👆 फिंगरप्रिंट' : '👆 फिंगरप्रिंट / चेहरा'} onClose={onClose}>
      <div style={{ ...box, background: '#eff6ff', borderColor: '#bfdbfe' }}>
        <div>1. एक बार पासवर्ड और OTP से लॉगिन, फिर यहाँ "चालू करें"।</div>
        <div>2. उसके बाद जब तक logout नहीं करते, सिर्फ़ {isAndroid ? 'उँगली' : 'उँगली या चेहरा'}।</div>
        <div>3. ऐप नया खोलने पर, या 5 मिनट बाहर रहकर लौटने पर माँगता है।</div>
        <div>4. फिंगरप्रिंट चालू न हो तो हर {h} घंटे में पासवर्ड और OTP। चालू हो पर 30 दिन तक ऐप एक बार भी न खोलें, तब भी।</div>
        {androidFace && <div style={{ marginTop: 6, color: C.sub }}>🙂 {androidFace}</div>}
      </div>
      <div style={box}>
        <div><b>यह फ़ोन: </b>{can === null ? '…' : !can ? '❌ यह फ़ोन / browser फिंगरप्रिंट से खोलना नहीं चला पाता' : mark ? '✅ चालू' : 'बंद'}</div>
        {!!d?.otpUntil && <div><b>OTP: </b>{keepOn() ? 'logout करने तक नहीं लगेगा' : `${leftText(otpUntil())} बाक़ी`}</div>}
        {can === false && <div style={{ color: C.sub, marginTop: 4 }}>फ़ोन में स्क्रीन लॉक और फिंगरप्रिंट लगाएँ, फिर ऐप दोबारा खोलें। कंप्यूटर में Windows Hello या Touch ID चाहिए।</div>}
        {off && <div style={{ color: '#92400e', fontWeight: 700, marginTop: 4 }}>{!d.otpHours ? 'यह सुविधा अभी बंद है (Render में LOGIN_OTP_TRUST_HOURS = 0)।' : owner ? 'आपके login पर "हर 6 घंटे में OTP" नहीं चुना है, इसलिए फिंगरप्रिंट बंद है। "मेरा login" में बदलें।' : 'मालिक ने स्टाफ़ के login पर "हर 6 घंटे में OTP" नहीं चुना है, इसलिए फिंगरप्रिंट बंद है।'}</div>}
        {can && need && !mark && <div style={{ color: '#92400e', fontWeight: 700, marginTop: 4 }}>{d.via === 'otp-skipped' ? 'पिछले login पर OTP नहीं लगी थी। "मेरा login" में OTP का ईमेल और अपना password भरें, फिर दोबारा login करें।' : 'यह login पुराना है। एक बार पासवर्ड और OTP से लॉगिन करें, फिर चालू करें।'}</div>}
        {can && d && <div style={{ marginTop: 10 }}>{mark ? <button type="button" onClick={turnOff} disabled={!!busy} style={{ ...btn('#e2e8f0', C.ink), width: '100%' }}>{busy === 'off' ? '⏳ …' : 'इस फ़ोन से बंद करें'}</button>
          : off ? null : need ? <button type="button" onClick={again} style={{ ...btn(C.green), width: '100%' }}>logout करके दोबारा login करें</button>
            : <button type="button" onClick={turnOn} disabled={!!busy} style={{ ...btn(C.green), width: '100%' }}>{busy === 'on' ? bioWait : 'इस फ़ोन पर चालू करें'}</button>}</div>}
      </div>
      <Say m={msg} />
      {!d && !msg && <p style={{ color: C.sub }}>⏳ खुल रहा है…</p>}
      {d && <div style={box}>
        <b>चालू फ़ोन ({d.list.length})</b>
        {!d.list.length && <div style={{ color: C.sub }}>अभी किसी फ़ोन पर चालू नहीं है।</div>}
        {d.list.map(k => <div key={k.id} style={{ display: 'flex', alignItems: 'center', gap: 9, borderTop: `1px solid ${C.line}`, paddingTop: 8, marginTop: 8 }}>
          <span style={{ flex: 1, minWidth: 0 }}><b>{k.name}{mark?.id === k.id ? ' (यह फ़ोन)' : ''}</b><span style={{ display: 'block', fontSize: 12.5, color: C.sub }}>जोड़ा {day(k.at)} · आख़िरी बार {day(k.last)}</span></span>
          <button type="button" onClick={() => (mark?.id === k.id ? turnOff() : remove(k.id, k.name))} disabled={!!busy} style={{ ...btn('#fee2e2', C.red), padding: '8px 11px', fontSize: 13.5 }}>{busy === k.id ? '⏳' : 'हटाएँ'}</button></div>)}
        <div style={{ color: C.sub, fontSize: 13, marginTop: 9 }}>फ़ोन खो जाए तो यहाँ से हटाएँ, या पासवर्ड बदलें।</div>
        {d.log?.length > 0 && <details style={{ marginTop: 8, fontSize: 13 }}><summary style={{ cursor: 'pointer', fontWeight: 700 }}>पिछला रिकॉर्ड</summary>{d.log.map((x, i) => <div key={i} style={{ color: C.sub }}>{day(x.at)}: {x.name} — {LOG[x.t] || x.t}</div>)}</details>}
      </div>}
    </Frame>
  );
}
