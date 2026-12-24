// ════════════════════════════════════════════════════════════════════════════
// components/ReminderPushButton.jsx — 📲 "आज के काम" वाली सूचना अभी सबके फ़ोन पर (मालिक)
// ════════════════════════════════════════════════════════════════════════════
// 🆕 पहले यह 5 ग्राहकों के रिमाइंडर एक-एक करके सबके फ़ोन पर भेजता था. अब एक ही सूचना जाती है, दबाने पर हर एक को अपने काम और PDF मिलती है.
// एक-एक रिमाइंडर सिर्फ़ चुने हुए फ़ोन पर जाते हैं (Reports → सेटिंग्स → "रिमाइंडर किसके फ़ोन पर").
// ════════════════════════════════════════════════════════════════════════════
import { useState } from 'react';
import { apiPost } from '../utils/apiConfig';
import { C, btn } from './EntryKit';
import { small, GOOD, BAD } from './DashKit';

/** 👑 मालिक: सुबह वाली सूचना अभी सबके फ़ोन पर */
export default function ReminderPushButton() {
  const [m, setM] = useState(''), [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); setM(''); try { const r = await apiPost('/api/reminder-push/day', {}); setM(r.sent ? `✅ ${r.sent} फ़ोन पर भेज दी। दबाने पर हर एक को अपने काम दिखेंगे।` : '❌ किसी फ़ोन पर नहीं पहुँची। सबके फ़ोन में रिमाइंडर चालू हैं या नहीं, देखें।'); } catch (e) { setM('❌ ' + e.message); } setBusy(false); };
  return <div style={{ borderTop: `1px solid ${C.line}`, paddingTop: 9, marginTop: 4 }}><button type="button" disabled={busy} onClick={go} style={{ ...btn('#b91c1c'), width: '100%' }}>{busy ? '⏳ भेज रहे हैं…' : '📲 आज के काम अभी सबके फ़ोन पर भेजें'}</button><div style={{ ...small, marginTop: 5 }}>रोज़ सुबह 8:30 के आसपास यह अपने-आप जाता है।</div>{m && <div role="status" style={{ marginTop: 6, fontWeight: 700, fontSize: 13.5, color: m.startsWith('❌') ? BAD : GOOD }}>{m}</div>}</div>;
}
