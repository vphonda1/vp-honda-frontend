// ════════════════════════════════════════════════════════════════════════════
// src/components/AccountModal.jsx — 🆕 🔑 मेरा login
// ════════════════════════════════════════════════════════════════════════════
// username / password बदलना (स्टाफ़ का password ईमेल वाले OTP से ही बदलता है), जुड़े हुए फ़ोन, OTP की जाँच.
// मालिक: OTP का ईमेल/मोबाइल, स्टाफ़ के और अपने login पर OTP कब (🆕 हर 6 घंटे में / नए फ़ोन पर / बंद). 🆕 👆 फिंगरप्रिंट की सेटिंग का बटन. खुलता है: ऊपर अपने नाम पर दबाने से, या Admin पन्ने से.
// ════════════════════════════════════════════════════════════════════════════
import { b3 } from '../utils/ui3d';      // 🆕 3D बटन
import { useState, useEffect } from 'react';
import { authPost, pushEndpoint } from '../utils/authClient';
import { saveAssistSession } from '../utils/assistantSession';
import { renamed } from '../utils/passkey';      // 🆕 👆

const C = { ink: '#0f172a', sub: '#475569', line: '#cbd5e1', red: '#dc2626', green: '#15803d', soft: '#f8fafc' };
const inp = { width: '100%', boxSizing: 'border-box', border: `2px solid ${C.line}`, borderRadius: 10, padding: '10px 12px', fontSize: 16, color: C.ink, background: '#fff' };
const btn = (bg, fg = '#fff') => ({ ...b3(bg), color: fg, border: 'none', borderRadius: 10, padding: '11px 14px', fontWeight: 800, fontSize: 15, cursor: 'pointer' });
const F = ({ label, hint, children }) => (
  <label style={{ display: 'block', marginBottom: 12 }}>
    <span style={{ display: 'block', fontSize: 13, fontWeight: 800, color: C.ink, marginBottom: 4 }}>{label}</span>
    {children}
    {hint && <span style={{ display: 'block', fontSize: 12, color: C.sub, marginTop: 3 }}>{hint}</span>}
  </label>
);
const when = t => new Date(t).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' });

/** 🆕 OTP कब: h = कितने घंटे वाला नियम (0 = बंद) */
const WHEN = h => [<option key="a" value="always">{h ? `हर ${h} घंटे में (फिंगरप्रिंट चालू हो तो logout तक नहीं)` : 'हर login पर'}</option>, <option key="n" value="new">सिर्फ़ नए फ़ोन पर</option>, <option key="o" value="off">बंद</option>];

const bad = e => '❌ ' + String(e.message || '').replace(/^❌\s*/, '');

export default function AccountModal({ onClose }) {
  const [a, setA]     = useState(null);
  const [f, setF]     = useState({ username: '', new1: '', new2: '', email: '', phone: '', otpOwn: '', otpStaff: '', logoutAll: false, old: '' });
  const [otp, setOtp] = useState(null);              // 🆕 {rid, sent} — password बदलने का OTP
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const set = (k, v) => { setF(x => ({ ...x, [k]: v })); setMsg(''); setOtp(null); setCode(''); };
  const load = d => { setA(d); setF({ username: d.username, new1: '', new2: '', email: d.email, phone: d.phone, otpOwn: d.otpOwn || '', otpStaff: d.otpStaff || '', logoutAll: false, old: '' }); setOtp(null); setCode(''); };

  useEffect(() => { pushEndpoint().then(endpoint => authPost('/account', { endpoint })).then(load).catch(e => setMsg(bad(e))); }, []);

  const act = (name, fn) => async (e) => {
    e?.preventDefault?.();
    if (busy) return;
    setBusy(name); setMsg('');
    try { setMsg('✅ ' + await fn()); } catch (x) { setMsg(bad(x)); }
    setBusy('');
  };
  const save = act('save', async () => {
    if (f.new1 !== f.new2) throw new Error('नया password दोनों बार एक जैसा लिखें।');
    if (!f.old) throw new Error('सेव करने के लिए मौजूदा password लिखें।');
    const body = { old: f.old, username: f.username, logoutAll: f.logoutAll, endpoint: await pushEndpoint() };
    if (f.new1) body.password = f.new1;
    if (a.role === 'admin') Object.assign(body, { email: f.email, phone: f.phone, otpStaff: f.otpStaff, ...(a.otpHours ? { otpOwn: f.otpOwn } : { otpNew: f.otpOwn === 'new' }) });
    if (otp) { if (code.length !== 6) throw new Error('6 अंक का OTP भरें।'); Object.assign(body, { rid: otp.rid, code }); }
    const d = await authPost('/account/save', body).catch(e => { if (e.data?.expired) { setOtp(null); setCode(''); } throw e; });
    if (d.needOtp) { setOtp(d); setCode(''); return 'OTP भेज दिया। नीचे भरकर "password बदलें" दबाएँ।'; }
    saveAssistSession(d.session); renamed(d.session);
    load(d.account);
    return f.new1 ? 'सेव हो गया। अब नए password से login होगा; बाक़ी फ़ोन पर दोबारा login करना पड़ेगा।' : f.logoutAll ? 'बाक़ी सब फ़ोन logout हो गए।' : 'सेव हो गया।';
  });
  const test = act('test', async () => { const d = await authPost('/otp/test'); return `जाँच वाला OTP यहाँ भेजा: ${d.sent.join(' · ')}${d.why ? `. ⚠️ ${d.why}` : ''}`; });

  const owner = a?.role === 'admin', here = a?.devices.find(d => d.here);
  const off = [owner && !a?.senders.email && !a?.mailState?.why && 'ईमेल', owner && !a?.senders.sms && 'SMS'].filter(Boolean), ms = owner && a?.mailState;

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(15,23,42,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
      <div role="dialog" aria-label="मेरा login" onClick={e => e.stopPropagation()} style={{ background: '#fff', color: C.ink, borderRadius: 16, width: '100%', maxWidth: 440, maxHeight: '92vh', overflowY: 'auto', padding: 18, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ flex: 1, fontWeight: 900, fontSize: 19 }}>🔑 मेरा login</div>
          <button onClick={onClose} aria-label="बंद करें" style={{ ...btn('#e2e8f0', C.ink), padding: '6px 12px' }}>✕</button>
        </div>
        {!a && !msg && <p style={{ color: C.sub }}>⏳ खुल रहा है…</p>}
        {a && <button type="button" onClick={() => { onClose(); window.dispatchEvent(new Event('vp-passkey-open')); }} style={{ ...btn('#15803d'), width: '100%', marginBottom: 14 }}>👆 {/Android/i.test(navigator.userAgent) ? 'फिंगरप्रिंट' : 'फिंगरप्रिंट / चेहरे'} से खोलना</button>}
        {a && (
          <form onSubmit={save}>
            <F label="Username" hint={owner ? 'login में यह, या नीचे लिखा ईमेल/मोबाइल चलेगा' : 'login में यह या आपका मोबाइल नंबर चलेगा'}>
              <input value={f.username} onChange={e => set('username', e.target.value)} autoComplete="username" autoCapitalize="none" style={inp} /></F>
            <F label="नया password" hint={`नहीं बदलना तो ख़ाली छोड़ें। कम से कम ${owner ? 8 : 6} अक्षर।`}>
              <input type="password" value={f.new1} onChange={e => set('new1', e.target.value)} autoComplete="new-password" maxLength={72} style={inp} /></F>
            {f.new1 && <F label="वही नया password दोबारा">
              <input type="password" value={f.new2} onChange={e => set('new2', e.target.value)} autoComplete="new-password" maxLength={72} style={inp} /></F>}

            {owner && <>
              <F label="OTP का ईमेल"><input type="email" value={f.email} onChange={e => set('email', e.target.value)} autoComplete="email" style={inp} /></F>
              <F label="OTP का मोबाइल"><input inputMode="tel" value={f.phone} onChange={e => set('phone', e.target.value)} autoComplete="tel" style={inp} /></F>
              {off.length > 0 && <p style={{ fontSize: 12.5, color: C.sub, margin: '-4px 0 12px' }}>{off.join(' और ')} पर OTP भेजना अभी चालू नहीं है (Render में key नहीं डली)।{a.senders.email ? '' : ' अभी OTP जुड़े हुए फ़ोन पर notification से आता है।'}</p>}
              {ms && (ms.ok || ms.why) && <div style={{ background: ms.ok ? '#f0fdf4' : '#fef2f2', color: ms.ok ? '#166534' : '#991b1b', borderRadius: 10, padding: 11, marginBottom: 12, fontSize: 13.5, fontWeight: 700 }}>
                {ms.ok ? `✅ ईमेल चालू है। OTP ${ms.from} से जाएगा।` : `❌ ईमेल नहीं जा रहा: ${ms.why}।`}
                {ms.last && <div style={{ color: '#92400e', marginTop: 5 }}>⚠️ पिछली बार ({new Date(ms.last.at).toLocaleTimeString('hi-IN', { hour: 'numeric', minute: '2-digit' })}) नहीं गया: {ms.last.why}।</div>}
              </div>}
              {(a.senders.email || a.senders.sms) && <div style={{ background: C.soft, border: `1px solid ${C.line}`, borderRadius: 10, padding: 11, marginBottom: 12, fontSize: 13.5 }}>
                <label><b>स्टाफ़ के login पर ईमेल OTP</b>
                  <select value={f.otpStaff} onChange={e => set('otpStaff', e.target.value)} style={{ ...inp, marginTop: 5 }}>
                    {WHEN(a.otpHours)}</select></label>
                {a.otpHours > 0 && <div style={{ color: C.sub, marginTop: 5 }}>{f.otpStaff === 'always' ? `जिस फ़ोन पर फिंगरप्रिंट चालू है वहाँ logout करने तक OTP नहीं। बाक़ी फ़ोन पर हर ${a.otpHours} घंटे में password और OTP।` : 'इस चुनाव में स्टाफ़ के फ़ोन पर फिंगरप्रिंट नहीं चलेगा।'}</div>}
                <div style={{ color: C.sub, marginTop: 5 }}>चालू हो तो स्टाफ़ अपना password भी OTP से ही बदल पाएगा।</div>
                {a.noMail?.length > 0 && f.otpStaff !== 'off' && <div style={{ color: '#b45309', fontWeight: 700, marginTop: 6 }}>⚠️ इनका ईमेल Staff पन्ने पर भरा नहीं है, इसलिए इनका OTP आपके पास आएगा: {a.noMail.join(', ')}</div>}
              </div>}
              <div style={{ background: C.soft, border: `1px solid ${C.line}`, borderRadius: 10, padding: 11, marginBottom: 12, fontSize: 13.5 }}>
                <label><b>मेरे अपने login पर OTP</b>
                  <select value={f.otpOwn} onChange={e => set('otpOwn', e.target.value)} style={{ ...inp, marginTop: 5 }}>{a.otpHours ? WHEN(a.otpHours) : WHEN(0).slice(1)}</select></label>
                {a.otpHours > 0 && f.otpOwn === 'always' && <div style={{ color: C.sub, marginTop: 5 }}>फिंगरप्रिंट चालू हो तो logout करने तक OTP नहीं। OTP कभी न आए तो Render में ASSISTANT_OWNER_PASSWORD बदल दें, वह password बिना OTP के चलता है।</div>}
                {a.otpHours > 0 && f.otpOwn !== 'always' && <div style={{ color: C.sub, marginTop: 5 }}>इस चुनाव में आपके फ़ोन पर फिंगरप्रिंट नहीं चलेगा।</div>}
                {f.otpOwn === 'always' && !f.email.trim() && <div style={{ color: '#b45309', fontWeight: 700, marginTop: 6 }}>⚠️ ऊपर "OTP का ईमेल" नहीं भरा है। भरें, वरना आपके login पर OTP नहीं लग पाएगी और फिंगरप्रिंट चालू नहीं होगा।</div>}
              </div>
            </>}

            <div style={{ background: C.soft, border: `1px solid ${C.line}`, borderRadius: 10, padding: 11, marginBottom: 12, fontSize: 13.5 }}>
              <b>जुड़े हुए फ़ोन ({a.devices.length})</b>
              {a.devices.map((d, i) => <div key={i} style={{ marginTop: 5 }}>{d.push ? '🔔' : '🔕'} {d.ua}{d.here ? ' — यह फ़ोन' : ''} <span style={{ color: C.sub }}>· {when(d.at)}</span></div>)}
              {here && !here.push && <div style={{ marginTop: 7, color: '#b45309' }}>🔕 इस फ़ोन पर OTP नहीं आ सकता। रिमाइंडर पन्ने पर notification "चालू करें", फिर यहाँ दोबारा आएँ।</div>}
              <button type="button" onClick={test} disabled={!!busy} style={{ ...btn('#e2e8f0', C.ink), padding: '8px 12px', fontSize: 13.5, marginTop: 9 }}>{busy === 'test' ? '⏳ भेज रहे हैं…' : '🧪 OTP की जाँच करें'}</button>
              {a.devices.length > 1 && <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10 }}>
                <input type="checkbox" checked={f.logoutAll} onChange={e => set('logoutAll', e.target.checked)} style={{ width: 18, height: 18 }} /> बाक़ी सब फ़ोन से logout करो</label>}
            </div>

            <F label="मौजूदा password" hint="हर बदलाव के लिए ज़रूरी">
              <input type="password" value={f.old} onChange={e => set('old', e.target.value)} autoComplete="current-password" style={inp} /></F>
            {!owner && f.new1 && !otp && <p style={{ fontSize: 12.5, color: C.sub, margin: '-4px 0 12px' }}>{a.mail ? `password बदलने के लिए OTP आपके ईमेल ${a.mail} पर आएगा।` : ''}</p>}
            {otp && <div style={{ background: '#fffbeb', border: '2px solid #f59e0b', borderRadius: 10, padding: 11, marginBottom: 12 }}>
              <F label="6 अंक का OTP" hint={`यहाँ गया है: ${otp.sent.join(' · ')} · 10 मिनट चलेगा`}>
                <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code} onChange={e => { setCode(e.target.value.replace(/\D/g, '')); setMsg(''); }} style={{ ...inp, fontSize: 22, fontWeight: 800, letterSpacing: 6, textAlign: 'center' }} /></F>
              <button type="button" disabled={!!busy} onClick={act('again', async () => { const d = await authPost('/otp/resend', { rid: otp.rid }); setOtp({ ...otp, ...d }); return 'नया OTP भेज दिया।'; })} style={{ ...btn('#e2e8f0', C.ink), padding: '7px 12px', fontSize: 13 }}>दोबारा भेजें</button>
            </div>}
          </form>
        )}
        {msg && <div role="status" style={{ background: msg[0] === '✅' ? '#f0fdf4' : '#fef2f2', color: msg[0] === '✅' ? C.green : '#b91c1c', borderRadius: 10, padding: '10px 12px', fontSize: 14, fontWeight: 700, marginBottom: 12 }}>{msg}</div>}
        {a && <button onClick={save} disabled={!!busy} style={{ ...btn(C.red), width: '100%' }}>{busy === 'save' ? '⏳ सेव हो रहा है…' : otp ? 'password बदलें' : 'सेव करें'}</button>}
      </div>
    </div>
  );
}
