// ════════════════════════════════════════════════════════════════════════════
// InvoiceCleanup.jsx — 🧹 दोहरे bill की सफ़ाई 🆕  (इंपोर्ट केंद्र में, सिर्फ़ मालिक)
//   पहले सूची दिखती है → आप देखकर हटाते हैं → 60 दिन तक "वापस लाएँ".
//   साथ में: जिन पार्ट्स bills की गिनती छूटी थी, वे गिनती में जुड़ते हैं (stock नहीं छूता).
// ════════════════════════════════════════════════════════════════════════════
import { useState } from 'react';
import { api } from '../utils/apiConfig';
import { mergeInvoices, cacheInvoices } from '../utils/invoiceKey';

const C = { muted:'#94a3b8', dim:'#64748b', line:'rgba(255,255,255,.08)' };
const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
const dmy = (d) => (d ? d.split('-').reverse().join('-') : '—');
const icon = (t) => (t === 'vehicle' ? '🏍️' : '🔧');

const call = async (path, body) => {
  const r = await fetch(api('/api/invoices/duplicates' + path), body ? { method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify(body) } : undefined);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 404 ? 'पहले Render पर नया backend डालें' : d.error || `server ${r.status}`);
  return d;
};

const Row = ({ x, right }) => (
  <div style={{ display:'flex', justifyContent:'space-between', gap:8, padding:'6px 0', borderBottom:`1px solid ${C.line}`, fontSize:12 }}>
    <span style={{ minWidth:0 }}>
      <b>{icon(x.type)} #{x.number}</b> {x.customer || '—'}
      <span style={{ display:'block', color:C.dim, fontSize:11, overflowWrap:'anywhere' }}>{dmy(x.date)} · {inr(x.total)}{x.file ? ` · ${x.file}` : ''}</span>
    </span>
    {right && <span style={{ color:'#fcd34d', fontSize:11, textAlign:'right', flexShrink:0, maxWidth:'45%' }}>{right}</span>}
  </div>
);

export default function InvoiceCleanup() {
  const [d, setD]       = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg]   = useState('');
  const [batch, setBatch] = useState('');
  const [all, setAll]   = useState(false);

  const run = async (label, fn) => { setBusy(label); setMsg(''); try { await fn(); } catch (e) { setMsg('❌ ' + e.message); } setBusy(''); };
  // हटाने/लौटाने के बाद इस फ़ोन की सूची भी server जैसी
  const refreshPhone = async () => {
    try { const r = await fetch(api('/api/invoices?lite=1')); if (r.ok) { cacheInvoices(mergeInvoices(await r.json(), JSON.parse(localStorage.getItem('invoices') || '[]'))); window.dispatchEvent(new Event('storage')); } } catch { /* अगली बार */ }
  };
  const check = () => run('check', async () => setD(await call('')));
  const clean = () => {
    if (d.drop.length && !window.confirm(`${d.drop.length} दोहरे bill हटाएँ?\n\nअसली bill रहेंगे. ग़लती हो तो 60 दिन तक वापस ला सकते हैं.`)) return;
    run('clean', async () => {
      const r = await call('/clean', { ids: d.drop.map(x => x.id) });
      setBatch(r.batch);
      setMsg(`✅ ${r.removed} दोहरे हटे` + (r.counted ? ` · ${r.counted} पार्ट्स bill गिनती में जुड़े` : '') + (r.stockBack ? ` · ${r.stockBack} parts का stock वापस` : ''));
      setD(await call('')); await refreshPhone();
    });
  };
  const undo = () => run('undo', async () => { const r = await call('/undo', { batch }); setBatch(''); setMsg(`↩️ ${r.back} bill वापस आ गए`); setD(await call('')); await refreshPhone(); });

  const btn = (bg) => ({ padding:'11px 14px', border:'none', borderRadius:11, background:bg, color:'#fff', fontWeight:800, fontSize:13, cursor: busy ? 'wait' : 'pointer', opacity: busy ? .7 : 1 });
  const shown = d ? (all ? d.drop : d.drop.slice(0, 6)) : [];

  return (
    <div>
      <p style={{ margin:'0 0 4px', fontWeight:900, fontSize:15 }}>🧹 दोहरे bill साफ़ करें</p>
      <p style={{ margin:'0 0 10px', fontSize:12, color:C.muted, lineHeight:1.6 }}>पुराने import से बने दोहरे और ख़ाली bill ढूँढता है. पहले सूची दिखेगी, आपके कहे बिना कुछ नहीं हटता.</p>
      <button onClick={check} disabled={!!busy} style={btn('#475569')}>{busy === 'check' ? '⏳ देख रहा है…' : d ? '🔄 फिर से देखें' : '🔍 दोहरे bill ढूँढें'}</button>
      {msg && <p style={{ margin:'10px 0 0', fontSize:12.5, fontWeight:700, color: msg.startsWith('❌') ? '#fca5a5' : '#86efac' }}>{msg}
        {batch && <button onClick={undo} disabled={!!busy} style={{ marginLeft:8, background:'none', border:'1px solid rgba(147,197,253,.5)', borderRadius:8, color:'#93c5fd', fontSize:12, fontWeight:700, padding:'3px 10px', cursor:'pointer' }}>↩️ वापस लाएँ</button>}</p>}

      {d && (
        <div style={{ marginTop:12 }}>
          <p style={{ margin:'0 0 8px', fontSize:12.5 }}>कुल {d.total} bill: 🏍️ गाड़ी <b>{d.vehicle}</b> · 🔧 पार्ट्स/सर्विस <b>{d.service}</b></p>

          {d.drop.length > 0 ? <>
            <p style={{ margin:'0 0 2px', fontSize:13, fontWeight:800, color:'#fca5a5' }}>{d.drop.length} दोहरे / ख़ाली bill</p>
            {shown.map(x => <Row key={x.id} x={x} right={x.why}/>)}
            {d.drop.length > 6 && <button onClick={() => setAll(!all)} style={{ background:'none', border:'none', color:'#93c5fd', fontWeight:700, fontSize:12, padding:'8px 0', cursor:'pointer' }}>{all ? 'कम दिखाएँ' : `बाक़ी ${d.drop.length - 6} भी देखें`}</button>}
          </> : <p style={{ margin:'0 0 8px', fontSize:12.5, color:'#86efac', fontWeight:700 }}>✅ कोई दोहरा bill नहीं</p>}
          <button onClick={clean} disabled={!!busy} style={{ ...btn(d.drop.length ? '#dc2626' : '#0f766e'), width:'100%', marginTop:8 }}>
            {busy === 'clean' ? '⏳ हो रहा है…' : d.drop.length ? `🧹 ${d.drop.length} दोहरे हटाएँ और parts की गिनती मिलाएँ` : '🔢 parts की गिनती मिलाएँ'}
          </button>

          {d.clash.length > 0 && <div style={{ marginTop:14 }}>
            <p style={{ margin:'0 0 2px', fontSize:12.5, fontWeight:800, color:'#fcd34d' }}>⚠️ ये आप ख़ुद देखें — अपने आप नहीं हटेंगे ({d.clash.length})</p>
            {d.clash.slice(0, 10).map(([a, b]) => <Row key={a.id + b.id} x={a} right={b.why === 'chassis' ? `यही गाड़ी bill #${b.number} में भी` : `यही नंबर ${b.customer || '—'} · ${inr(b.total)} पर भी`}/>)}
          </div>}
          {d.noNumber.length > 0 && <div style={{ marginTop:14 }}>
            <p style={{ margin:'0 0 2px', fontSize:12.5, fontWeight:800, color:'#fcd34d' }}>इनका असली नंबर नहीं पढ़ा गया था ({d.noNumber.length})</p>
            <p style={{ margin:'0 0 2px', fontSize:11.5, color:C.muted }}>इनकी PDF ऊपर से दोबारा चुन दें — नया bill नहीं बनेगा, यही ठीक हो जाएँगे.</p>
            {d.noNumber.slice(0, 5).map(x => <Row key={x.id} x={x}/>)}
            {d.noNumber.length > 5 && <p style={{ margin:'6px 0 0', fontSize:11.5, color:C.dim }}>…और {d.noNumber.length - 5}</p>}
          </div>}
          {d.oldRead > 0 && <p style={{ margin:'12px 0 0', fontSize:11.5, color:C.muted, lineHeight:1.6 }}>ℹ️ {d.oldRead} bill पुराने तरीके से पढ़े हुए हैं (रक़म या मात्रा ग़लत हो सकती है). वही PDF दोबारा चुनने पर अपने आप सुधरेंगे.</p>}
        </div>
      )}
    </div>
  );
}
