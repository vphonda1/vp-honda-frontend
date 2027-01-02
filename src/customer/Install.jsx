// customer/Install.jsx — 📲 QR या link से आए ग्राहक के फ़ोन में ऐप रखना 🆕
// कोई भी website बिना पूछे ख़ुद install नहीं हो सकती (Android और iPhone का नियम). इसलिए सबसे ऊपर एक ही बड़ा बटन; जहाँ फ़ोन बटन की इजाज़त नहीं देता वहाँ उसी फ़ोन के क़दम.
import { useEffect, useState } from 'react';
import { K } from './ui';

const UA = navigator.userAgent, ios = /iphone|ipad|ipod/i.test(UA) || (/macintosh/i.test(UA) && navigator.maxTouchPoints > 1), inside = /FBAN|FBAV|Instagram|Line\/|; wv\)/i.test(UA), iosOther = ios && /CriOS|FxiOS|EdgiOS/i.test(UA);
export const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
const HERE = 'vp-honda-frontend.vercel.app/my/?i=1', Step = ({ n, children }) => <li style={{ display: 'flex', gap: 10, padding: '7px 0', alignItems: 'flex-start' }}><b style={{ background: K.red, color: '#fff', borderRadius: 999, width: 26, height: 26, flex: 'none', display: 'grid', placeItems: 'center', fontSize: 14 }}>{n}</b><span>{children}</span></li>;
export default function Install({ big }) {
  const [ask, setAsk] = useState(() => window.__vpcInstall || null), [late, setLate] = useState(false), [done, setDone] = useState(false), [open, setOpen] = useState(!!big);
  useEffect(() => { const f = e => { e.preventDefault?.(); window.__vpcInstall = e; setAsk(e); }, d = () => setDone(true), t = setTimeout(() => setLate(true), 3500); window.addEventListener('beforeinstallprompt', f); window.addEventListener('appinstalled', d); return () => { clearTimeout(t); window.removeEventListener('beforeinstallprompt', f); window.removeEventListener('appinstalled', d); }; }, []);
  if (standalone()) return null; const go = async () => { ask.prompt(); const r = await ask.userChoice.catch(() => null); window.__vpcInstall = null; setAsk(null); if (r?.outcome === 'accepted') setDone(true); else setLate(true); };
  const wrap = { background: K.soft, borderColor: '#f3c9cf' };
  if (done) return <section className="c" style={wrap} role="status"><h2>✅ ऐप आपके फ़ोन में आ गया</h2><p style={{ margin: 0 }}>फ़ोन की home screen पर "VP Honda सेवा" का निशान दबाकर खोलें। चाहें तो यहीं से भी आगे बढ़ सकते हैं।</p></section>;
  if (!open) return <button type="button" className="b w f" style={{ marginTop: 12 }} onClick={() => setOpen(true)}>📲 यह ऐप फ़ोन में रखें</button>;
  return <section className="c" style={wrap}><h2 style={{ fontSize: 19 }}>📲 V P HONDA ऐप फ़ोन में रखें</h2>
    {ask ? <><p>एक बटन में। जगह न के बराबर लेता है, Play Store की ज़रूरत नहीं।</p><button type="button" className="b f" style={{ fontSize: 18, padding: 15 }} onClick={go}>फ़ोन में रखें</button></>
      : inside ? <><p style={{ margin: 0 }}>यह link किसी दूसरे ऐप के अंदर खुला है, यहाँ से फ़ोन में नहीं रख सकते।</p>{ios ? <ul style={{ margin: 0, padding: 0 }}><Step n={1}>ऊपर या नीचे ⋯ दबाएँ</Step><Step n={2}>"Open in Safari" या "Open in browser" चुनें</Step></ul> : <a className="b f" style={{ marginTop: 10 }} href={`intent://${HERE}#Intent;scheme=https;package=com.android.chrome;end`}>Chrome में खोलें</a>}</>
        : iosOther ? <p style={{ margin: 0 }}>iPhone में यह Safari से होता है। Safari खोलें और यह पता लिखें: <b style={{ overflowWrap: 'anywhere' }}>vp-honda-frontend.vercel.app/my</b></p>
          : ios ? <ul style={{ margin: 0, padding: 0 }}><Step n={1}>नीचे Safari में Share का निशान <b>⬆️</b> दबाएँ</Step><Step n={2}>नीचे सरकाकर <b>"Add to Home Screen"</b> चुनें</Step><Step n={3}>ऊपर <b>Add</b> दबाएँ। फिर home screen वाले निशान से खोलकर login करें</Step></ul>
            : !late ? <p className="s" role="status" style={{ margin: 0 }}>बटन तैयार हो रहा है…</p>
              : <ul style={{ margin: 0, padding: 0 }}><Step n={1}>ऊपर दाएँ कोने में <b>⋮</b> दबाएँ</Step><Step n={2}><b>"Install app"</b> या <b>"Add to Home screen"</b> चुनें (हिंदी फ़ोन में "ऐप्लिकेशन इंस्टॉल करें")</Step><Step n={3}><b>Install</b> दबाएँ</Step></ul>}
    {!big && <button type="button" className="b w" style={{ marginTop: 10 }} onClick={() => setOpen(false)}>बाद में</button>}</section>;
}
