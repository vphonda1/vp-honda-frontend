// components/ShareApp.jsx — 📤 ग्राहक ऐप का QR और share 🆕 (स्टाफ़ के हर पन्ने का ⚡ बटन, "ग्राहक ऐप" पन्ना, और ग्राहक का अपना ऐप)
// स्टाफ़ वाले किसी हिस्से को यहाँ मत बुलाओ: यह ग्राहक के ऐप में भी जाता है, वहाँ हल्का रहना चाहिए.
import { useMemo, useState } from 'react';
import { qrImage } from '../utils/qr';
import { LINK, TEXT, waUrl, smsUrl, mailUrl, copyLink, sharePic, savePic, printPoster } from '../utils/appShare';

const box = (bg, c = '#fff', b = bg) => ({ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, border: `1px solid ${b}`, background: bg, color: c, borderRadius: 12, padding: '12px 10px', fontWeight: 800, fontSize: 15, minHeight: 48, cursor: 'pointer', textDecoration: 'none', textAlign: 'center', fontFamily: 'inherit' }), grid = { display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8 }, plain = box('#fff', '#17202e', '#d5dae2');
export default function ShareApp({ staff }) {
  const qr = useMemo(() => qrImage(LINK, 10), []), [m, setM] = useState(''), [p, setP] = useState(''), ok = /^[6-9]\d{9}$/.test(p), run = fn => async () => { setM('⏳'); try { const r = await fn(); setM(r === 'saved' ? '✅ फ़ोटो फ़ोन में सेव हो गई' : ''); } catch (e) { setM(`⚠️ ${e.message}`); } };
  return <div style={{ color: '#17202e' }}>
    <div style={{ background: '#fff', borderRadius: 18, border: '3px solid #c8102e', padding: '14px 12px 12px', textAlign: 'center', maxWidth: 340, margin: '0 auto' }}>
      <b style={{ fontSize: 20, color: '#c8102e', letterSpacing: '.02em' }}>V P HONDA</b><div style={{ fontSize: 14.5, fontWeight: 700 }}>फ़ोन के कैमरे से scan करें</div>
      <img src={qr} alt="V P HONDA ऐप का QR" style={{ width: '100%', maxWidth: 260, height: 'auto', imageRendering: 'pixelated', display: 'block', margin: '6px auto 2px' }} />
      <div style={{ fontSize: 14, lineHeight: 1.45, color: '#5c6675' }}>ऐप खुलेगा, फिर "फ़ोन में रखें" दबाना है</div></div>
    <div style={{ ...grid, marginTop: 12 }}>
      <a href={waUrl()} target="_blank" rel="noreferrer" style={box('#128C7E')}>💬 WhatsApp</a><a href={smsUrl()} style={box('#1d4ed8')}>✉️ SMS</a><a href={mailUrl()} style={plain}>📧 ईमेल</a>
      <button type="button" style={plain} onClick={async () => setM((await copyLink()) ? '✅ link copy हो गया, कहीं भी paste करें' : `link: ${LINK}`)}>🔗 link copy करें</button>
      {navigator.share && <button type="button" style={plain} onClick={() => navigator.share({ title: 'V P HONDA', text: TEXT }).catch(() => {})}>📤 और ऐप से</button>}<button type="button" style={plain} onClick={run(sharePic)}>🖼️ QR की फ़ोटो भेजें</button>
      {staff && <><button type="button" style={plain} onClick={run(savePic)}>⬇️ फ़ोटो सेव करें</button><button type="button" style={plain} onClick={run(printPoster)}>🖨️ A4 poster छापें</button></>}</div>
    {m && <p role="status" style={{ margin: '10px 0 0', fontWeight: 800, textAlign: 'center', overflowWrap: 'anywhere' }}>{m}</p>}
    <div style={{ background: '#fff', border: '1px solid #d5dae2', borderRadius: 14, padding: 12, marginTop: 12 }}><label style={{ fontWeight: 800, fontSize: 14.5, display: 'block' }}>किसी एक के मोबाइल पर<input type="tel" inputMode="numeric" maxLength={10} value={p} onChange={e => setP(e.target.value.replace(/\D/g, ''))} placeholder="10 अंकों का नंबर" style={{ width: '100%', boxSizing: 'border-box', border: '1.5px solid #d5dae2', borderRadius: 12, padding: 12, fontSize: 17, marginTop: 4, background: '#fff', color: '#17202e' }} /></label>
      <div style={{ ...grid, marginTop: 8 }}>{[[waUrl(p), '💬 WhatsApp करें', '#128C7E'], [smsUrl(p), '✉️ SMS करें', '#1d4ed8']].map(([u, t, c]) => <a key={t} href={ok ? u : undefined} aria-disabled={!ok} target={u.startsWith('http') ? '_blank' : undefined} rel="noreferrer" style={{ ...box(ok ? c : '#94a3b8'), pointerEvents: ok ? 'auto' : 'none' }}>{t}</a>)}</div></div>
  </div>;
}
