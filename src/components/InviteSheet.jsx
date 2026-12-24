// components/InviteSheet.jsx — 📱 ग्राहक को उसके ऐप का link WhatsApp से भेजना 🆕
// link उसी नंबर के लिए, 7 दिन, 3 बार. संदेश सर्वर बनाता है (backend routes/cust.js POST /invite)
import { useEffect, useState } from 'react';
import { apiPost } from '../utils/apiConfig';
import { C, btn, fld, Err } from './EntryKit';
import BottomSheet from './BottomSheet';

export const wa = (p, t) => `https://wa.me/91${p}?text=${encodeURIComponent(t)}`;
export default function InviteSheet({ p, n, close }) {
  const [d, setD] = useState(null), [t, setT] = useState(''), [err, setErr] = useState(''), [sent, setSent] = useState(false);
  useEffect(() => { apiPost('/api/cust/invite', { p, n }).then(x => { setD(x); setT(x.text); }).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं।' : e.message)); }, [p, n]);
  return <BottomSheet title="📱 ऐप का link भेजें" close={close}>
    <p style={{ margin: '0 0 8px', fontSize: 14.5, lineHeight: 1.5 }}><b>{n || p}</b> को इसी नंबर <b>{p}</b> के WhatsApp पर जाएगा। {d?.joined ? 'इनका ऐप पहले से चालू है, नया link फिर भी चलेगा।' : 'ग्राहक link खोलकर अपना नंबर भरेंगे, तो सिर्फ़ उनकी अपनी गाड़ी दिखेगी।'}</p>
    <Err>{err}</Err>{!d && !err && <p style={{ textAlign: 'center', padding: 20, color: C.sub }}>⏳ link बन रहा है…</p>}
    {d && <><textarea rows={9} value={t} onChange={e => setT(e.target.value)} aria-label="संदेश" style={{ ...fld, lineHeight: 1.5 }} />
      <a href={wa(p, t)} target="_blank" rel="noreferrer" onClick={() => setSent(true)} style={{ ...btn('#128C7E'), display: 'block', textAlign: 'center', textDecoration: 'none', fontSize: 16, padding: 14, marginTop: 8 }}>💬 WhatsApp पर भेजें</a>
      {sent && <p role="status" style={{ margin: '10px 0 0', fontWeight: 800, color: '#15803d', fontSize: 14 }}>WhatsApp में "भेजें" दबाना न भूलें।</p>}</>}
  </BottomSheet>;
}
