// ════════════════════════════════════════════════════════════════════════════
// components/BillActions.jsx — 🆕 🧾 Tax Invoice के बटन: छापें · PDF · WhatsApp पर भेजें
// ════════════════════════════════════════════════════════════════════════════
// सर्विस फ़ॉर्म (सेव होने के बाद) और Invoice पेज दोनों में. bill = पूरा record या सिर्फ़ उसका id.
// ════════════════════════════════════════════════════════════════════════════
import { b3 } from '../utils/ui3d';      // 🆕 3D बटन
import { useRef, useState } from 'react';
import { printTaxInvoice, taxInvoicePdf, saveFile } from '../utils/taxInvoice';

const btn = bg => ({ ...b3(bg), color: '#fff', border: 0, borderRadius: 10, padding: '11px 12px', fontSize: 14, fontWeight: 800, cursor: 'pointer', flex: '1 1 130px' });

export default function BillActions({ bill, stamp }) {
  const [busy, setBusy] = useState(''), [msg, setMsg] = useState(''), made = useRef(null);
  const key = `${typeof bill === 'object' ? bill._id : bill}|${stamp || ''}`;
  const pdf = async () => { if (made.current?.key !== key) made.current = { key, file: await taxInvoicePdf(bill) }; return made.current.file; };
  const run = (name, fn) => async () => { if (busy) return; setBusy(name); setMsg(''); try { setMsg(await fn() || ''); } catch (e) { setMsg('❌ ' + e.message); } setBusy(''); };
  const send = run('send', async () => {
    const file = await pdf();
    if (!navigator.canShare?.({ files: [file] })) { saveFile(file); return 'PDF डाउनलोड हो गई। WhatsApp में 📎 से जोड़कर भेज दें।'; }
    try { await navigator.share({ files: [file], title: file.name }); } catch (e) {
      if (e.name === 'AbortError') return '';
      return '✅ PDF तैयार है। अब "WhatsApp पर भेजें" एक बार फिर दबाएँ।';               // बनने में देर लगी तो phone दोबारा दबाने को कहता है
    }
    return '';
  });
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" onClick={run('print', () => printTaxInvoice(bill))} disabled={!!busy} style={btn('#c2410c')}>{busy === 'print' ? '⏳…' : '🖨️ Tax Invoice छापें'}</button>
        <button type="button" onClick={run('pdf', async () => { saveFile(await pdf()); return '✅ PDF डाउनलोड हो गई।'; })} disabled={!!busy} style={btn('#15803d')}>{busy === 'pdf' ? '⏳ बन रही है…' : '⬇️ PDF'}</button>
        <button type="button" onClick={send} disabled={!!busy} style={btn('#128C7E')}>{busy === 'send' ? '⏳ PDF बन रही है…' : '📤 WhatsApp पर भेजें'}</button>
      </div>
      {msg && <div role="status" style={{ marginTop: 7, fontSize: 13.5, fontWeight: 700, color: msg.startsWith('❌') ? '#dc2626' : '#16a34a' }}>{msg}</div>}
    </div>
  );
}
