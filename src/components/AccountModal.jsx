// ════════════════════════════════════════════════════════════════════════════
// src/components/AccountModal.jsx — 🆕 🔑 मेरा login
// ════════════════════════════════════════════════════════════════════════════
// username / password बदलना, जुड़े हुए फ़ोन, OTP की जाँच. मालिक: OTP का ईमेल/मोबाइल और
// "नए फ़ोन पर OTP" का स्विच. खुलता है: ऊपर अपने नाम पर दबाने से, या Admin पन्ने से.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect } from 'react';
import { authPost, pushEndpoint } from '../utils/authClient';
import { saveAssistSession } from '../utils/assistantSession';

const C = { ink: '#0f172a', sub: '#475569', line: '#cbd5e1', red: '#dc2626', green: '#15803d', soft: '#f8fafc' };
const inp = { width: '100%', boxSizing: 'border-box', border: `2px solid ${C.line}`, borderRadius: 10, padding: '10px 12px', fontSize: 16, color: C.ink, background: '#fff' };
const btn = (bg, fg = '#fff') => ({ background: bg, color: fg, border: 'none', borderRadius: 10, padding: '11px 14px', fontWeight: 800, fontSize: 15, cursor: 'pointer' });
const F = ({ label, hint, children }) => (
  <label style={{ display: 'block', marginBottom: 12 }}>
    <span style={{ display: 'block', fontSize: 13, fontWeight: 800, color: C.ink, marginBottom: 4 }}>{label}</span>
    {children}
    {hint && <span style={{ display: 'block', fontSize: 12, color: C.sub, marginTop: 3 }}>{hint}</span>}
  </label>
);
const when = t => new Date(t).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' });

export default function AccountModal({ onClose }) {
  const [a, setA]     = useState(null);
  const [f, setF]     = useState({ username: '', new1: '', new2: '', email: '', phone: '', otpNew: false, logoutAll: false, old: '' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const set = (k, v) => { setF(x => ({ ...x, [k]: v })); setMsg(''); };
  const load = d => { setA(d); setF({ username: d.username, new1: '', new2: '', email: d.email, phone: d.phone, otpNew: d.otpNew, logoutAll: false, old: '' }); };

  useEffect(() => { pushEndpoint().then(endpoint => authPost('/account', { endpoint })).then(load).catch(e => setMsg('❌ ' + e.message)); }, []);

  const act = (name, fn) => async (e) => {
    e?.preventDefault?.();
    if (busy) return;
    setBusy(name); setMsg('');
    try { setMsg('✅ ' + await fn()); } catch (x) { setMsg('❌ ' + x.message); }
    setBusy('');
  };
  const save = act('save', async () => {
    if (f.new1 !== f.new2) throw new Error('नया password दोनों बार एक जैसा लिखें।');
    if (!f.old) throw new Error('सेव करने के लिए मौजूदा password लिखें।');
    const body = { old: f.old, username: f.username, logoutAll: f.logoutAll, endpoint: await pushEndpoint() };
    if (f.new1) body.password = f.new1;
    if (a.role === 'admin') Object.assign(body, { email: f.email, phone: f.phone, otpNew: f.otpNew });
    const d = await authPost('/account/save', body);
    saveAssistSession(d.session);
    load(d.account);
    return f.new1 ? 'सेव हो गया। अब नए password से login होगा; बाक़ी फ़ोन पर दोबारा login करना पड़ेगा।' : f.logoutAll ? 'बाक़ी सब फ़ोन logout हो गए।' : 'सेव हो गया।';
  });
  const test = act('test', async () => `जाँच वाला OTP यहाँ भेजा: ${(await authPost('/otp/test')).sent.join(' · ')}`);

  const owner = a?.role === 'admin', here = a?.devices.find(d => d.here);
  const off = [owner && !a?.senders.email && 'ईमेल', owner && !a?.senders.sms && 'SMS'].filter(Boolean);

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(15,23,42,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
      <div role="dialog" aria-label="मेरा login" onClick={e => e.stopPropagation()} style={{ background: '#fff', color: C.ink, borderRadius: 16, width: '100%', maxWidth: 440, maxHeight: '92vh', overflowY: 'auto', padding: 18, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ flex: 1, fontWeight: 900, fontSize: 19 }}>🔑 मेरा login</div>
          <button onClick={onClose} aria-label="बंद करें" style={{ ...btn('#e2e8f0', C.ink), padding: '6px 12px' }}>✕</button>
        </div>
        {!a && !msg && <p style={{ color: C.sub }}>⏳ खुल रहा है…</p>}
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
              {off.length > 0 && <p style={{ fontSize: 12.5, color: C.sub, margin: '-4px 0 12px' }}>{off.join(' और ')} पर OTP भेजना अभी चालू नहीं है (Render में key नहीं डली)। अभी OTP जुड़े हुए फ़ोन पर notification से आता है।</p>}
              <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: C.soft, border: `1px solid ${C.line}`, borderRadius: 10, padding: 11, marginBottom: 12 }}>
                <input type="checkbox" checked={f.otpNew} onChange={e => set('otpNew', e.target.checked)} style={{ width: 20, height: 20, marginTop: 1 }} />
                <span style={{ fontSize: 13.5 }}><b>नए फ़ोन पर OTP भी माँगो</b><br /><span style={{ color: C.sub }}>आप या स्टाफ़ किसी नए फ़ोन/कंप्यूटर से login करें तो password के बाद OTP भी लगेगा।</span></span>
              </label>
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
          </form>
        )}
        {msg && <div role="status" style={{ background: msg[0] === '✅' ? '#f0fdf4' : '#fef2f2', color: msg[0] === '✅' ? C.green : '#b91c1c', borderRadius: 10, padding: '10px 12px', fontSize: 14, fontWeight: 700, marginBottom: 12 }}>{msg}</div>}
        {a && <button onClick={save} disabled={!!busy} style={{ ...btn(C.red), width: '100%' }}>{busy === 'save' ? '⏳ सेव हो रहा है…' : 'सेव करें'}</button>}
      </div>
    </div>
  );
}
