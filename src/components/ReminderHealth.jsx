// ════════════════════════════════════════════════════════════════════════════
// ReminderHealth.jsx — 🔔 "रिमाइंडर सच में चल रहे हैं या नहीं" — एक नज़र में 🆕
//   • इस फ़ोन पर चालू? नहीं तो एक बटन से चालू
//   • आज के आठों समय: गया ✅ / बाक़ी ⏳ / छूटा ⚠️
//   • 🧪 असली जाँच — server से इसी फ़ोन पर (app बंद हो तब जैसी)
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect, useCallback } from 'react';
import { api } from '../utils/apiConfig';
import { ensurePushSubscription, getDeviceId } from '../utils/pushSubscribe';

const box = { background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, padding: '11px 14px', marginBottom: 14, color: '#cbd5e1', fontSize: 12.5 };
const b = bg => ({ background: bg, color: '#fff', border: 'none', borderRadius: 9, padding: '9px 13px', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' });
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const installed = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone;
const when = t => new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function ReminderHealth() {
  const supported = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
  const [perm, setPerm] = useState(supported ? Notification.permission : 'none');
  const [st, setSt] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch(api(`/api/reminder-push/status?deviceId=${encodeURIComponent(getDeviceId())}`));
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'जवाब नहीं मिला');
      setSt(d); setErr('');
      return d;
    } catch (e) { setErr(e.message); return null; }
  }, []);
  useEffect(() => {
    (async () => {
      const d = await load();
      // अनुमति है पर server पर यह फ़ोन दर्ज नहीं → चुपचाप जोड़ दो
      if (d && !d.thisDevice && supported && Notification.permission === 'granted') {
        const r = await ensurePushSubscription(false);
        if (r.ok) load();
      }
    })();
  }, [load, supported]);

  const turnOn = async () => {
    setBusy(true); setMsg('⏳ जोड़ रहे हैं…');
    const r = await ensurePushSubscription(true);
    setPerm(supported ? Notification.permission : 'none');
    setMsg(r.ok ? '✅ यह फ़ोन जुड़ गया' : r.reason === 'denied' ? '❌ अनुमति नहीं मिली — नीचे का तरीक़ा देखें' : `❌ नहीं जुड़ा: ${r.reason}`);
    await load(); setBusy(false);
  };
  const test = async () => {
    setBusy(true); setMsg('⏳ server से भेज रहे हैं…');
    try {
      const r = await fetch(api('/api/reminder-push/test'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: getDeviceId() }) });
      const d = await r.json();
      setMsg(d.ok ? '✅ भेज दी — 10 सेकंड में न दिखे तो फ़ोन Settings → Apps → Chrome → Notifications चालू करें और Battery "Unrestricted" करें' : `❌ ${d.error || `फ़ोन ने नहीं ली (${Object.keys(d.fail || {}).join(', ')})`}`);
    } catch (e) { setMsg('❌ ' + e.message); }
    setBusy(false);
  };

  const on = perm === 'granted' && st?.thisDevice;
  const missed = (st?.slots || []).filter(s => s.state === 'missed').length;
  const bad = !supported || perm !== 'granted' || (st && !st.thisDevice) || missed > 0 || st?.vercelDbError;
  const icon = { done: '✅', pending: '⏳', missed: '⚠️', later: '🕘' };

  return (
    <div style={{ ...box, borderColor: bad ? 'rgba(245,158,11,.5)' : 'rgba(34,197,94,.4)' }}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ background: 'none', border: 'none', color: '#e2e8f0', padding: 0, width: '100%', textAlign: 'left', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13.5, fontWeight: 800 }}>
        <span>🔔 {!supported ? 'इस browser में रिमाइंडर नहीं आ सकते' : on ? 'इस फ़ोन पर रिमाइंडर चालू हैं' : perm === 'granted' ? (st ? 'यह फ़ोन अभी जुड़ा नहीं है' : err ? 'हालत नहीं मिली' : 'देख रहे हैं…') : 'इस फ़ोन पर रिमाइंडर बंद हैं'}</span>
        <span style={{ color: '#94a3b8', fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap' }}>{open ? '▲' : 'जाँचें ▼'}</span>
      </button>
      {st && <div style={{ color: '#94a3b8', fontSize: 12, marginTop: 4 }}>{st.lastSentAt ? `पिछली बार गया: ${when(st.lastSentAt)}` : 'अभी तक कोई नहीं गया'} · {st.devices} फ़ोन जुड़े</div>}

      {!supported && <div style={{ marginTop: 7 }}>{isIOS() && !installed() ? 'iPhone पर: Safari में Share (⬆️) → "Add to Home Screen" करें, फिर app उसी आइकन से खोलें।' : 'Chrome में खोलें।'}</div>}
      {supported && perm === 'denied' && <div style={{ marginTop: 7, color: '#fcd34d' }}>अनुमति बंद है। Chrome में पते के बाईं ओर 🔒 → Permissions → Notifications → Allow, फिर पेज दोबारा खोलें।</div>}
      {supported && perm !== 'denied' && !on && (st || perm !== 'granted') && <button onClick={turnOn} disabled={busy} style={{ ...b('#16a34a'), marginTop: 9, width: '100%' }}>🔔 इस फ़ोन पर चालू करें</button>}
      {msg && <div style={{ marginTop: 7, fontWeight: 700, color: msg[0] === '❌' ? '#fca5a5' : '#86efac' }}>{msg}</div>}

      {open && (
        <div style={{ marginTop: 10 }}>
          {err && <div style={{ color: '#fcd34d' }}>⚠️ {err} <button onClick={load} style={{ ...b('#334155'), padding: '4px 9px' }}>दोबारा</button></div>}
          {st?.vercelDbError && <div style={{ background: 'rgba(245,158,11,.12)', borderRadius: 9, padding: '8px 10px', marginBottom: 8, color: '#fcd34d', lineHeight: 1.5 }}>⚠️ Vercel का database password पुराना है। अभी रिमाइंडर Render से जा रहे हैं। Vercel → Settings → Environment Variables → MONGODB_URI में Render वाला ही मान डालें और Redeploy करें।</div>}
          {(st?.slots || []).map(s => (
            <div key={s.n} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '5px 0', borderTop: '1px dashed rgba(255,255,255,.08)' }}>
              <span>{icon[s.state]} {s.at} · {s.label}</span>
              <span style={{ color: '#94a3b8', textAlign: 'right' }}>{s.state === 'done' ? (s.count ? (s.sent ? `${s.count} रिमाइंडर गए` : '⚠️ किसी फ़ोन पर नहीं पहुँचे') : 'नया कुछ नहीं था') : s.state === 'pending' ? 'जल्द जाएगा' : s.state === 'missed' ? 'नहीं गया' : 'बाद में'}</span>
            </div>
          ))}
          {st && <div style={{ color: '#94a3b8', marginTop: 8, lineHeight: 1.6 }}>
            अभी: आज {st.counts.today} · कल {st.counts.tomorrow} · निकल चुके {st.counts.overdue}<br />
            एक-एक रिमाइंडर: {st.single?.length ? st.single.map(x => `${x.name}${x.on ? '' : ' (फ़ोन नहीं जुड़ा ⚠️)'}`).join(', ') : 'सबके फ़ोन पर'} · 📄 सुबह की PDF: सबको<br />
            जुड़े फ़ोन: {Object.entries(st.byUser).map(([k, v]) => `${k} (${v})`).join(', ') || 'कोई नहीं'}<br />
            हर काम की याद: 7, 3, 1 दिन पहले → उसी दिन → फिर 1, 3, 7, 15, 30 दिन बाद। RTO आख़िरी 4 दिन रोज़। समय 1 घंटे तक आगे-पीछे हो सकता है।
          </div>}
          {on && <button onClick={test} disabled={busy} style={{ ...b('#2563eb'), marginTop: 9, width: '100%' }}>🧪 इस फ़ोन पर जाँच भेजें</button>}
        </div>
      )}
    </div>
  );
}
