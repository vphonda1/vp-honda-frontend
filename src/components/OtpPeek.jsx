// ════════════════════════════════════════════════════════════════════════════
// src/components/OtpPeek.jsx — 🆕 🔐 अभी के OTP
// ════════════════════════════════════════════════════════════════════════════
// स्टाफ़ का ईमेल न जा पाए तो उसका OTP मालिक के पास आता है. notification पर दबाने से
// (या उस समय ऐप खोलने से) यह डिब्बा खुलता है: किसका OTP, कितना समय बाक़ी, ईमेल क्यों नहीं गया.
// App.jsx का NotificationNavigator इसे खोलता है — जो पन्ना खुला है वह वहीं रहता है.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect } from 'react';
import { authPost } from '../utils/authClient';

const C = { ink: '#0f172a', sub: '#475569', line: '#cbd5e1' };
const btn = (bg, fg) => ({ background: bg, color: fg, border: 'none', borderRadius: 10, padding: '10px 14px', fontWeight: 800, fontSize: 14.5, cursor: 'pointer' });

export default function OtpPeek({ onClose, onStaff }) {
  const [d, setD]     = useState(null);              // { list, at }
  const [err, setErr] = useState('');
  const [now, setNow] = useState(Date.now());
  const [copied, setCopied] = useState('');
  const load = () => { setErr(''); authPost('/otp/pending').then(r => { setD({ list: r.list, at: Date.now() }); setNow(Date.now()); }).catch(e => setErr(e.message)); };

  useEffect(() => { load(); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const left = x => x.left - Math.floor((now - d.at) / 1000);
  const list = d?.list.filter(x => left(x) > 0) || [];
  const copy = async c => { try { await navigator.clipboard.writeText(c); setCopied(c); } catch { /* copy न हो तो सामने लिखा ही है */ } };

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 10001, background: 'rgba(15,23,42,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
      <div role="dialog" aria-label="OTP" onClick={e => e.stopPropagation()} style={{ background: '#fff', color: C.ink, borderRadius: 16, width: '100%', maxWidth: 400, maxHeight: '90vh', overflowY: 'auto', padding: 18, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ flex: 1, fontWeight: 900, fontSize: 19 }}>🔐 OTP</div>
          <button type="button" onClick={onClose} aria-label="बंद करें" style={{ ...btn('#e2e8f0', C.ink), padding: '6px 12px' }}>✕</button>
        </div>
        {!d && !err && <p style={{ color: C.sub }}>⏳ देख रहे हैं…</p>}
        {err && <p style={{ color: '#b91c1c', fontWeight: 700 }}>❌ {err}</p>}
        {list.map(x => { const s = left(x); return (
          <div key={x.code} style={{ border: `2px solid ${C.line}`, borderRadius: 12, padding: 14, marginBottom: 12 }}>
            <div style={{ fontWeight: 800, fontSize: 16 }}>{x.test ? '🧪 जाँच वाला OTP' : x.name ? `${x.name} का OTP` : 'आपका OTP'}</div>
            <div style={{ color: C.sub, fontSize: 13.5, marginTop: 2 }}>{x.purpose} के लिए · {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')} मिनट बाक़ी</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '8px 0' }}>
              <span style={{ flex: 1, fontSize: 36, fontWeight: 900, letterSpacing: 5, fontVariantNumeric: 'tabular-nums' }}>{x.code}</span>
              <button type="button" onClick={() => copy(x.code)} style={btn('#e2e8f0', C.ink)}>{copied === x.code ? '✅ कॉपी' : '📋 कॉपी'}</button>
            </div>
            {x.name && !x.test && <div style={{ fontSize: 13.5, color: C.sub }}>पहले पक्का करें कि {x.name} ने ही माँगा है, फिर बताएँ।</div>}
            {x.why && <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', color: '#92400e', borderRadius: 9, padding: 9, marginTop: 9, fontSize: 13.5 }}>⚠️ OTP ईमेल पर नहीं जा सका: {x.why}।
              {/Staff पन्ने/.test(x.why) && <div style={{ marginTop: 7 }}><button type="button" onClick={onStaff} style={{ ...btn('#92400e', '#fff'), padding: '7px 12px', fontSize: 13 }}>Staff पन्ना खोलें</button></div>}</div>}
          </div>); })}
        {d && !list.length && <p style={{ fontSize: 14.5, lineHeight: 1.6 }}>अभी कोई OTP बाक़ी नहीं है। OTP 10 मिनट चलता है और लगते ही हट जाता है।<br /><span style={{ color: C.sub }}>समय निकल गया हो तो स्टाफ़ से login पन्ने पर "दोबारा भेजें" दबवाएँ।</span></p>}
        <button type="button" onClick={load} style={{ ...btn('#f1f5f9', C.ink), width: '100%' }}>🔄 फिर से देखें</button>
      </div>
    </div>
  );
}
