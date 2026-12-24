// ════════════════════════════════════════════════════════════════════════════
// components/ReceiptSheet.jsx — 🧾 बनी हुई रसीद: WhatsApp, PDF, छापें 🆕
// ════════════════════════════════════════════════════════════════════════════
// पैसा जमा होते ही यही खुलती है: Payments, रिमाइंडर, नई बिक्री (डाउन पेमेंट) और रसीदें पेज.
//   r = रसीद · id = रसीद का id · entry = { trackerId, entryId } पहले से जमा पैसा, रसीद अभी बनेगी (पैसा दोबारा नहीं जुड़ता)
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { saveFile } from '../utils/taxInvoice';
import { receiptBody, receiptPdf, printReceipt, inr, rday } from '../utils/receiptDoc';
import { C, btn, Err } from './EntryKit';
import { BAD, GOOD, tel } from './DashKit';
import BottomSheet from './BottomSheet';

const act = { ...btn('#fff', C.ink, C.line), padding: '9px 11px', fontSize: 13 };
export default function ReceiptSheet({ r: r0, id, entry, note, close, del, made }) {
  const [r, setR] = useState(r0 || null), [err, setErr] = useState(''), [busy, setBusy] = useState(''), [m, setM] = useState('');
  useEffect(() => {
    if (r0) { setR(r0); return undefined; } let on = true;
    (entry ? apiPost('/api/payment-receipts', entry) : apiFetch(`/api/payment-receipts/${id}`)).then(x => { if (on) { setR(x); if (entry && !x.again) made?.(x); } }).catch(e => on && setErr(e.message)); return () => { on = false; };
  }, [r0, id, entry?.entryId]);      // eslint-disable-line react-hooks/exhaustive-deps
  const p = tel(String(r?.customerPhone || '').match(/\d{10}/)?.[0]), run = (k, fn) => async () => { setBusy(k); setM(''); try { setM(await fn() || ''); } catch (e) { setM('❌ ' + e.message); } setBusy(''); };
  const share = run('wa', async () => {
    const f = await receiptPdf(r), text = `नमस्ते ${r.customerName} जी 🙏\n\nआपका ${inr(r.amount)} मिल गया है।\nरसीद नंबर: ${r.receiptNumber}\nतारीख़: ${rday(r.receiptDate)}${typeof r.balance === 'number' ? `\n${r.balance > 0 ? `अब बाक़ी: ${inr(r.balance)}` : 'आपका पूरा हिसाब चुक गया ✅'}` : ''}\n\nधन्यवाद\nV P HONDA, भोपाल · 9713394738`;
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: f.name, text }); return ''; } catch (e) { return e.name === 'AbortError' ? '' : '✅ PDF तैयार है, एक बार फिर दबाएँ।'; } }
    saveFile(f); if (p) window.open(`https://wa.me/91${p}?text=${encodeURIComponent(text)}`, '_blank', 'noopener'); return 'PDF डाउनलोड हो गई, WhatsApp में 📎 से जोड़ दें।';
  });
  return (
    <BottomSheet title={r ? `🧾 ${r.receiptNumber}` : '🧾 रसीद'} close={close}>
      {note && <div role="status" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534', borderRadius: 10, padding: '9px 11px', fontWeight: 800, marginBottom: 10 }}>{note}</div>}
      <Err>{err}</Err>{!r && !err && <p style={{ textAlign: 'center', padding: 24, color: C.sub }}>⏳ रसीद बन रही है…</p>}
      {r && <>
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 12 }}>
          <button type="button" disabled={!!busy} onClick={share} style={{ ...btn('#128C7E'), flex: '1 1 140px' }}>{busy === 'wa' ? '⏳…' : '📤 WhatsApp पर भेजें'}</button>
          <button type="button" disabled={!!busy} onClick={run('pdf', async () => { saveFile(await receiptPdf(r)); return '✅ PDF डाउनलोड हो गई।'; })} style={{ ...btn('#15803d'), flex: '1 1 90px' }}>{busy === 'pdf' ? '⏳…' : '⬇️ PDF'}</button>
          <button type="button" disabled={!!busy} onClick={run('print', async () => { printReceipt(r); })} style={{ ...btn('#c2410c'), flex: '1 1 90px' }}>🖨️ छापें</button>
          {del && <button type="button" onClick={() => del(r)} aria-label="रसीद हटाएँ" style={{ ...act, color: BAD }}>🗑️</button>}
        </div>
        {m && <div role="status" style={{ marginBottom: 10, fontWeight: 700, color: m.startsWith('❌') ? BAD : GOOD }}>{m}</div>}
        <div dangerouslySetInnerHTML={{ __html: receiptBody(r) }} />
      </>}
    </BottomSheet>
  );
}
