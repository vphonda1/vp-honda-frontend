// components/DobSheet.jsx — 🎂 🆕 असली जन्मदिन भरना (ग्राहक या नॉमिनी). bill, बीमा और RTO वाली DOB नहीं बदलती
import { useState } from 'react';
import { apiPost } from '../utils/apiConfig';
import { F, Err, today } from './EntryKit';
import { C, btn, small } from './DashKit';
import BottomSheet from './BottomSheet';

/** x = { id, w:'c'|'n', name, of, had } */
export default function DobSheet({ x, close, done }) {
  const [v, setV] = useState(/^\d{4}-\d\d-\d\d$/.test(x.had || '') ? x.had : ''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const save = async () => {
    if (!v) return setErr('तारीख़ चुनें।'); setBusy(true); setErr('');
    try { await apiPost('/api/birthdays/dob', { id: x.id, w: x.w, dob: v }); done(`✅ ${x.name} का जन्मदिन सेव हुआ`); } catch (e) { setErr(e.message); setBusy(false); } return undefined;
  };
  return (
    <BottomSheet title={`🎂 ${x.name}`} close={close}>
      <div style={{ ...small, marginBottom: 10 }}>{x.w === 'n' ? `नॉमिनी${x.of ? `, ग्राहक ${x.of}` : ''}। ` : ''}ग्राहक से पूछकर असली जन्मदिन भरें। bill और बीमे वाली तारीख़ नहीं बदलेगी।</div>
      <F l="असली जन्म तारीख़" type="date" max={today()} v={v} set={setV} /><Err>{err}</Err>
      <button type="button" onClick={save} disabled={busy} style={{ ...btn(C.green), width: '100%', padding: 13, fontSize: 16 }}>{busy ? '⏳…' : '✅ सेव करें'}</button>
    </BottomSheet>
  );
}
