// ════════════════════════════════════════════════════════════════════════════
// components/NotifyAsk.jsx — 🔔 इस फ़ोन में सूचना बंद है: एक बटन से चालू करें 🆕
// ════════════════════════════════════════════════════════════════════════════
// पहले यह बटन सिर्फ़ रिमाइंडर पेज पर था, इसलिए जिसने वह पेज नहीं खोला उसके फ़ोन पर न ग्राहकों की याद गई, न सुबह की PDF.
// अब login के बाद हर पेज पर ऊपर पीली पट्टी. चालू होते ही हमेशा के लिए हट जाती है. "बाद में" = स्टाफ़ को कल फिर, मालिक को 7 दिन बाद.
//   ?notify=1   WhatsApp वाले link से आए (Reports → "WhatsApp पर भेजें"): "बाद में" दबाया हो तब भी दिखे
//   'vp-push'   App.jsx: अनुमति है पर फ़ोन सर्वर से जुड़ नहीं पाया
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
import { ensurePushSubscription } from '../utils/pushSubscribe';

const KEY = 'vp_notify_later', can = () => 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent), installed = () => !!(window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone);
const later = () => { try { return Date.now() < Number(localStorage.getItem(KEY) || 0); } catch { return false; } };
const first = () => { const ask = new URLSearchParams(window.location.search).get('notify') === '1'; if (!ask && later()) return ''; if (!can()) return isIOS() && !installed() ? 'ios' : ''; const p = Notification.permission; return p === 'default' ? 'ask' : p === 'denied' ? 'denied' : ''; };
const HOW = { ios: 'iPhone में सूचना तभी आती है जब ऐप Home Screen पर हो: Safari में Share (⬆️) → "Add to Home Screen", फिर उसी icon से खोलें।' };

export default function NotifyAsk({ user }) {
  const [st, setSt] = useState(first), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  useEffect(() => { const f = e => { const r = e.detail || {}; if (r.ok) setSt(''); else if (can() && Notification.permission === 'granted' && !later()) setSt('fail'); }; window.addEventListener('vp-push', f); return () => window.removeEventListener('vp-push', f); }, []);
  // Settings से चालू करके लौटे → पट्टी अपने-आप हटे
  useEffect(() => { if (st !== 'denied') return undefined; const f = () => { if (!document.hidden && Notification.permission === 'granted') ensurePushSubscription(false).then(r => setSt(r.ok ? '' : 'fail')); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [st]);
  if (!st) return null;
  const on = async () => {
    setBusy(true); setMsg(''); const r = await ensurePushSubscription(true); setBusy(false);
    if (r.ok) { setSt('done'); setTimeout(() => setSt(''), 4000); return; }
    if (Notification.permission === 'denied') setSt('denied'); else setMsg(Notification.permission === 'granted' ? 'फ़ोन जुड़ नहीं पाया। internet देखकर एक बार फिर दबाएँ।' : 'अनुमति नहीं मिली। फिर दबाएँ और Allow चुनें।');
  };
  const wait = () => { try { localStorage.setItem(KEY, String(Date.now() + (user?.role === 'admin' ? 7 : 1) * 864e5)); } catch { /* जगह न हो */ } setSt(''); };
  const box = { background: '#fffbeb', borderBottom: '2px solid #f59e0b', color: '#0f172a', padding: '10px 84px 10px 14px', fontSize: 14.5, lineHeight: 1.5 }, b = { border: 'none', borderRadius: 9, padding: '9px 15px', fontSize: 14.5, fontWeight: 800, cursor: 'pointer' };
  if (st === 'done') return <div role="status" style={{ ...box, background: '#f0fdf4', borderColor: '#16a34a' }}><b>✅ हो गया।</b> अब ग्राहकों की याद और सुबह का काम इस फ़ोन पर आएगा।</div>;
  return (
    <div role="region" aria-label="सूचना चालू करें" style={box}>
      <b>🔔 इस फ़ोन में सूचना {st === 'fail' ? 'जुड़ नहीं पाई' : 'बंद है'}।</b> ग्राहकों की याद और सुबह के काम की PDF यहाँ नहीं आएगी।
      {st === 'ios' && <div style={{ marginTop: 4 }}>{HOW.ios}</div>}
      {st === 'denied' && <div style={{ marginTop: 4 }}>{isIOS() ? 'iPhone की Settings → Notifications → VP Honda → Allow चालू करें।' : installed() ? 'फ़ोन की Settings → Apps → VP Honda → Notifications चालू करें, फिर यहाँ लौटें।' : 'Chrome में पते के बाईं ओर वाला निशान दबाएँ → Permissions → Notifications → Allow, फिर पेज दोबारा खोलें।'}</div>}
      {msg && <div role="alert" style={{ marginTop: 4, color: '#b91c1c', fontWeight: 700 }}>{msg}</div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
        {(st === 'ask' || st === 'fail') && <button type="button" disabled={busy} onClick={on} style={{ ...b, background: '#15803d', color: '#fff' }}>{busy ? 'जोड़ रहे हैं…' : st === 'fail' ? '🔄 फिर से जोड़ें' : '🔔 सूचना चालू करें'}</button>}
        <button type="button" onClick={wait} style={{ ...b, background: '#fff', color: '#334155', border: '1px solid #cbd5e1' }}>बाद में</button>
      </div>
    </div>
  );
}
