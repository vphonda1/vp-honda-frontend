// ════════════════════════════════════════════════════════════════════════════
// DataImportCenter.jsx — 📥 Excel इंपोर्ट केंद्र 🆕   (route: /data-import)
//
// एक ही Veh_Details.xlsm — एक बार चुनिए, app का सब कुछ एक साथ अपडेट:
//   Price List → गाड़ी बिक्री/ग्राहक (cost_detl) → गाड़ी स्टॉक (Challan) →
//   पुरानी गाड़ियाँ (OLD BIKE) → Parts (Job_card) → Profit & Loss (Summary)
//
// पहले हर पेज पर अलग Import बटन था और हर बटन file अलग ढंग से पढ़ता था — इसी से
// डेटा आपस में मेल नहीं खाता था. अब सब utils/excelImporters.js के एक ही नियम से.
// अब पूरे app में import सिर्फ़ यहीं से — पेजों पर import बटन नहीं. पुराने हर बटन के
// नियम यहीं हैं: स्टॉक और P&L में "🔍 कॉलम ख़ुद मिलाएँ" से वही पुरानी जाँच वाली स्क्रीन,
// और नीचे 🧾 PDF बिल (Vehicle Tax Invoice / Service PDFs) — Invoice पेज वाला ही parser.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useRef, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { IMPORTERS, readWorkbook } from '../utils/excelImporters';

// भारी हिस्से सिर्फ़ ज़रूरत पर load (app धीमा न हो)
const StockImportPanel = lazy(() => import('../components/StockImportPanel'));
const PnlExcelImport   = lazy(() => import('../components/PnlExcelImport'));

const C = { bg:'#0b1220', card:'rgba(255,255,255,.04)', border:'rgba(255,255,255,.1)', muted:'#94a3b8', dim:'#64748b', green:'#22c55e', red:'#ef4444', amber:'#f59e0b' };

const fmtTime = d => d ? new Date(d).toLocaleString('hi-IN', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' }) : '';
const LS_LAST = 'vpImportCenterLast';

export default function DataImportCenter({ user }) {
  const nav = useNavigate();
  // मालिक: सब कुछ. Staff: वही जो पहले उनके पेजों पर खुला था — बिल PDF और Parts (Job_card).
  // (ग्राहक / स्टॉक / P&L / दाम पूरी सूची बदलते हैं — सिर्फ़ मालिक)
  const isAdmin = user?.role === 'admin';
  const LIST = isAdmin ? IMPORTERS : IMPORTERS.filter(im => im.key === 'parts');
  const inputRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [reading, setReading]   = useState(false);
  const [info, setInfo]         = useState({});     // key → detect() का नतीजा
  const [pick, setPick]         = useState({});     // key → चुना है?
  const [status, setStatus]     = useState({});     // key → { s:'run'|'ok'|'err'|'skip', msg }
  const [running, setRunning]   = useState(false);
  const [err, setErr]           = useState('');
  const book = useRef(null);                       // { XLSX, wb, file } — एक बार पढ़ी file
  const [detail, setDetail] = useState('');       // 'stock' | 'pnl' — विस्तार वाली स्क्रीन
  // 🧾 PDF बिल
  const pdfRef = useRef(null);
  const [pdfType, setPdfType] = useState('vehicle');
  const [pdfProg, setPdfProg] = useState(null);   // { cur, total }
  const [pdfMsg, setPdfMsg]   = useState('');
  const [last] = useState(() => { try { return JSON.parse(localStorage.getItem(LS_LAST) || 'null'); } catch { return null; } });

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setErr(''); setReading(true); setInfo({}); setStatus({}); setFileName(f.name);
    try {
      const { XLSX, wb } = await readWorkbook(f);
      book.current = { XLSX, wb, file: f };
      const out = {}, sel = {};
      for (const im of LIST) {
        try { out[im.key] = await im.detect(XLSX, wb); }
        catch (e2) { out[im.key] = { ok: false, error: e2.message }; }
        sel[im.key] = !!out[im.key]?.ok;
      }
      setInfo(out); setPick(sel);
    } catch (e2) {
      setErr('File नहीं पढ़ी जा सकी: ' + e2.message);
    }
    setReading(false);
  };

  const chosen = LIST.filter(im => pick[im.key] && info[im.key]?.ok);

  // 🔍 मिलान: Summary की महीने-वार गाड़ियाँ बनाम cost_detl में उस महीने की तारीख़ वाली गाड़ियाँ.
  //    फ़र्क़ = cost_detl में किसी की तारीख़ ग़लत टाइप है (जैसे 2025 की जगह 2024).
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const crossCheck = (() => {
    const c = info.customers, p = info.pnl;
    if (!c?.ok || !p?.ok) return [];
    const cnt = {};
    c.rows.forEach(r => { if (r.date) { const k = `${MON[+r.date.slice(5, 7) - 1]}-${r.date.slice(0, 4)}`; cnt[k] = (cnt[k] || 0) + 1; } });
    const out = [];
    p.rows.forEach(r => { const k = `${r.m}-${r.y}`; if ((cnt[k] || 0) !== r.veh) out.push({ k, sum: r.veh, cd: cnt[k] || 0 }); delete cnt[k]; });
    Object.entries(cnt).forEach(([k, n]) => out.push({ k, sum: 0, cd: n }));
    return out;
  })();

  const runAll = async () => {
    if (!chosen.length) return;
    if (!window.confirm(`इन ${chosen.length} हिस्सों को Excel से अपडेट करें?\n\n` + chosen.map(im => '• ' + im.title).join('\n')
      + '\n\nग्राहक, पुरानी गाड़ियाँ और P&L — Excel जैसे हो जाएँगे (server पहले backup रखता है).')) return;
    setRunning(true);
    const st = {};
    const done = [];
    for (const im of chosen) {
      // ग्राहक सेव न हुए तो स्टॉक का मिलान पुराने ग्राहकों से होगा — इसलिए छोड़ दो
      if (im.key === 'stock' && st.customers?.s === 'err') {
        st.stock = { s:'skip', msg:'छोड़ा — पहले ग्राहक सेव होने चाहिए (बिकी गाड़ियाँ उन्हीं से मिलती हैं)' };
        setStatus({ ...st }); continue;
      }
      st[im.key] = { s:'run', msg:'चल रहा है…' }; setStatus({ ...st });
      try {
        const msg = await im.save(info[im.key], {
          fileName, user,
          onProgress: p => { st[im.key] = { s:'run', msg:`चल रहा है… ${p}` }; setStatus({ ...st }); },
        });
        st[im.key] = { s:'ok', msg };
        done.push(im.key);
      } catch (e2) {
        st[im.key] = { s:'err', msg: e2.message + (e2.status === 404 ? ' (Render पर नया backend deploy करें)' : '') };
      }
      setStatus({ ...st });
    }
    try { localStorage.setItem(LS_LAST, JSON.stringify({ at: new Date().toISOString(), file: fileName, done })); } catch { /* ignore */ }
    setRunning(false);
  };

  // विस्तार वाली स्क्रीन से import हुआ → उस हिस्से पर ✅ लगाओ
  const detailDone = (key, msg) => {
    setStatus(st => ({ ...st, [key]: { s:'ok', msg } }));
    setPick(p => ({ ...p, [key]: false }));      // "सब अपडेट" में दोबारा न चले
    setDetail('');
  };

  // 💰 Price List — पहले जैसा पूरा preview (▲▼ बदलाव) Price List पेज पर, वहीं "सेव करें"
  const openPricePreview = () => {
    const p = info.price;
    if (!p?.ok) return;
    try {
      sessionStorage.setItem('vpPendingPriceList', JSON.stringify({
        title: p.title, groups: p.groups, headers: p.headers, rows: p.rows, notes: p.notes, warnings: p.warnings,
        sheetName: p.sheetName, modelCount: p.modelCount, sourceFile: fileName,
      }));
      nav('/price-list');
    } catch (e2) { setErr('Price list preview नहीं खुला: ' + e2.message); }
  };

  // 🧾 PDF बिल — Invoice पेज वाला ही parser और नियम (utils/invoicePdfImport.js)
  const pickPdf = (type) => { setPdfType(type); setPdfMsg(''); pdfRef.current?.click(); };
  const onPdf = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    setPdfProg({ cur: 0, total: files.length });
    try {
      const { importInvoicePDFs } = await import('../utils/invoicePdfImport');
      const out = await importInvoicePDFs(files, pdfType, (cur, total) => setPdfProg({ cur, total }));
      setPdfMsg(out.message + (out.errors.length ? '\n' + out.errors.slice(0, 5).join('\n') : ''));
    } catch (e2) { setPdfMsg('❌ ' + e2.message); }
    setPdfProg(null);
  };

  const box = { background:C.card, border:`1px solid ${C.border}`, borderRadius:16, padding:14 };

  return (
    <div style={{ minHeight:'100vh', background:`linear-gradient(160deg,#0f172a,${C.bg})`, color:'#f1f5f9', padding:'16px 14px 110px' }}>
      <div style={{ maxWidth:900, margin:'0 auto' }}>
        <h1 style={{ fontSize:21, fontWeight:900, margin:'0 0 4px' }}>📥 Excel इंपोर्ट केंद्र</h1>
        <p style={{ color:C.muted, fontSize:12.5, margin:'0 0 14px', lineHeight:1.6 }}>
          अपनी <b style={{ color:'#e2e8f0' }}>Veh_Details.xlsm</b> एक बार चुनिए — app अपने आप पहचान लेगा कि उसमें कौन-कौन सी sheet है,
          फिर एक बटन से सब अपडेट. हर पेज पर अलग-अलग import करने की ज़रूरत नहीं.
        </p>

        {last && !fileName && (
          <p style={{ color:C.dim, fontSize:11.5, margin:'0 0 12px' }}>
            पिछली बार: {fmtTime(last.at)} · {last.file} · {last.done?.length || 0} हिस्से अपडेट हुए
          </p>
        )}

        <button onClick={() => inputRef.current?.click()} disabled={reading || running} style={{
          width:'100%', padding:'26px 16px', background:'rgba(34,197,94,.07)', border:'2px dashed rgba(34,197,94,.45)',
          borderRadius:16, color:'#86efac', fontSize:15, fontWeight:800, cursor:'pointer', marginBottom:14,
        }}>
          {reading ? '⏳ file पढ़ी जा रही है…' : fileName ? `📄 ${fileName} — दूसरी file चुनें` : '📂 Excel file चुनें (.xlsm / .xlsx)'}
        </button>
        <input ref={inputRef} type="file" accept=".xlsm,.xlsx,.xls" onChange={onFile} style={{ display:'none' }}/>

        {err && <p style={{ color:'#fca5a5', fontSize:12.5, margin:'0 0 12px' }}>⚠️ {err}</p>}

        {fileName && !reading && (
          <>
            <div style={{ display:'grid', gap:10, marginBottom:14 }}>
              {LIST.map(im => {
                const d = info[im.key] || {}, st = status[im.key];
                const col = st?.s === 'ok' ? C.green : st?.s === 'err' ? C.red : st?.s === 'skip' ? C.amber : d.ok ? '#cbd5e1' : C.dim;
                return (
                  <div key={im.key} style={{ ...box, borderColor: st?.s === 'ok' ? 'rgba(34,197,94,.4)' : st?.s === 'err' ? 'rgba(239,68,68,.4)' : C.border, opacity: d.ok ? 1 : .6 }}>
                    <label style={{ display:'flex', gap:10, alignItems:'flex-start', cursor: d.ok ? 'pointer' : 'default' }}>
                      <input type="checkbox" disabled={!d.ok || running} checked={!!pick[im.key] && !!d.ok}
                        onChange={e => setPick(p => ({ ...p, [im.key]: e.target.checked }))} style={{ marginTop:3, width:17, height:17 }}/>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ display:'flex', justifyContent:'space-between', gap:8, flexWrap:'wrap' }}>
                          <b style={{ fontSize:14, color:col }}>{im.title}</b>
                          {d.ok && im.key === 'price' && !running && st?.s !== 'ok' && (
                            <button onClick={e => { e.preventDefault(); openPricePreview(); }} style={{ background:'rgba(59,130,246,.15)', border:'1px solid rgba(59,130,246,.4)', borderRadius:8, color:'#93c5fd', fontSize:11.5, fontWeight:700, padding:'3px 9px', cursor:'pointer' }}>
                              🔍 पूरी list देखकर सेव करें
                            </button>
                          )}
                          {d.ok && (im.key === 'stock' || im.key === 'pnl') && !running && st?.s !== 'ok' && (
                            <button onClick={e => { e.preventDefault(); setDetail(im.key); }} style={{ background:'rgba(59,130,246,.15)', border:'1px solid rgba(59,130,246,.4)', borderRadius:8, color:'#93c5fd', fontSize:11.5, fontWeight:700, padding:'3px 9px', cursor:'pointer' }}>
                              🔍 कॉलम ख़ुद मिलाएँ
                            </button>
                          )}
                          {st?.s === 'ok' && (
                            <button onClick={e => { e.preventDefault(); nav(im.page); }} style={{ background:'none', border:'none', color:'#93c5fd', fontSize:12, fontWeight:700, cursor:'pointer' }}>देखें →</button>
                          )}
                        </div>
                        <p style={{ margin:'3px 0 0', fontSize:12, color: d.ok ? C.muted : C.dim }}>
                          {d.ok ? d.line : `इस file में नहीं — ${d.error || 'sheet नहीं मिली'}`}
                        </p>
                        {d.ok && d.warn?.map(w => (
                          <p key={w} style={{ margin:'4px 0 0', fontSize:11.5, color:'#fcd34d' }}>⚠️ {w}</p>
                        ))}
                        {st && (
                          <p style={{ margin:'6px 0 0', fontSize:12, fontWeight:700, color:col }}>
                            {st.s === 'run' ? '⏳ ' : st.s === 'ok' ? '✅ ' : st.s === 'skip' ? '⏭️ ' : '❌ '}{st.msg}
                          </p>
                        )}
                      </div>
                    </label>
                  </div>
                );
              })}
            </div>

            {crossCheck.length > 0 && (
              <div style={{ ...box, borderColor:'rgba(245,158,11,.4)', marginBottom:14 }}>
                <p style={{ margin:'0 0 6px', fontWeight:800, fontSize:13, color:'#fcd34d' }}>🔍 Summary और cost_detl की गाड़ी-गिनती अलग है</p>
                <p style={{ margin:'0 0 6px', fontSize:11.5, color:C.muted }}>मतलब cost_detl में किसी ग्राहक की तारीख़ ग़लत महीने/साल में टाइप है. Excel में ठीक करके दोबारा चुनें (import फिर भी हो सकता है):</p>
                {crossCheck.map(x => (
                  <p key={x.k} style={{ margin:'2px 0', fontSize:12 }}>• <b>{x.k}</b>: Summary में {x.sum}, cost_detl में {x.cd}</p>
                ))}
              </div>
            )}

            <button onClick={runAll} disabled={running || !chosen.length} style={{
              width:'100%', padding:14, border:'none', borderRadius:14, fontSize:15, fontWeight:900, color:'#fff',
              background: chosen.length ? 'linear-gradient(135deg,#059669,#047857)' : '#334155',
              cursor: chosen.length && !running ? 'pointer' : 'not-allowed', opacity: running ? .7 : 1,
            }}>
              {running ? '⏳ अपडेट हो रहा है… पेज बंद न करें' : `✅ चुने हुए ${chosen.length} हिस्से अपडेट करें`}
            </button>
          </>
        )}

        {/* ── 🧾 PDF बिल ─────────────────────────────────────────────────── */}
        <div style={{ ...box, marginTop:18 }}>
          <p style={{ margin:'0 0 4px', fontWeight:900, fontSize:15 }}>🧾 बिल PDF import</p>
          <p style={{ margin:'0 0 10px', fontSize:12, color:C.muted }}>
            Honda की Tax Invoice PDF — ग्राहक, गाड़ी, parts, रक़म सब अपने आप. जो invoice नंबर पहले से है वह छोड़ दिया जाता है.
            Service वाली से Reminders की सर्विस-तारीख़ें और parts की गिनती भी अपडेट होती है.
          </p>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
            <button onClick={() => pickPdf('vehicle')} disabled={!!pdfProg} style={{ padding:'14px 8px', border:'none', borderRadius:12, background:'linear-gradient(135deg,#2563eb,#1d4ed8)', color:'#fff', fontWeight:800, fontSize:13, cursor:'pointer' }}>
              🏍️ Vehicle Tax Invoice
            </button>
            <button onClick={() => pickPdf('service')} disabled={!!pdfProg} style={{ padding:'14px 8px', border:'none', borderRadius:12, background:'linear-gradient(135deg,#16a34a,#15803d)', color:'#fff', fontWeight:800, fontSize:13, cursor:'pointer' }}>
              🔧 Service PDFs (कई एक साथ)
            </button>
          </div>
          <input ref={pdfRef} type="file" accept=".pdf" multiple onChange={onPdf} style={{ display:'none' }}/>
          {pdfProg && (
            <div style={{ marginTop:10 }}>
              <p style={{ margin:0, fontSize:12.5, color:'#93c5fd', fontWeight:700 }}>⏳ PDF import: {pdfProg.cur}/{pdfProg.total} — text निकालना → VP Honda parse → सेव</p>
              <div style={{ height:6, background:'#334155', borderRadius:4, marginTop:6 }}>
                <div style={{ height:6, background:'#3b82f6', borderRadius:4, width:`${pdfProg.total ? pdfProg.cur / pdfProg.total * 100 : 0}%` }}/>
              </div>
            </div>
          )}
          {pdfMsg && (
            <p style={{ margin:'10px 0 0', fontSize:12.5, fontWeight:700, whiteSpace:'pre-line', color: pdfMsg.includes('❌') || pdfMsg.includes('⚠️') ? '#fcd34d' : '#86efac' }}>
              {pdfMsg} {!pdfMsg.startsWith('❌') && <button onClick={() => nav('/invoice-management')} style={{ background:'none', border:'none', color:'#93c5fd', fontWeight:700, cursor:'pointer' }}>देखें →</button>}
            </p>
          )}
        </div>

        <div style={{ ...box, marginTop:16 }}>
          <p style={{ margin:'0 0 6px', fontWeight:800, fontSize:13 }}>ℹ️ ध्यान दें</p>
          <ul style={{ margin:0, paddingLeft:18, color:C.muted, fontSize:12, lineHeight:1.7 }}>
            <li>क्रम अपने आप सही रहता है: पहले दाम, फिर ग्राहक (बिक्री), फिर स्टॉक — ताकि बिकी गाड़ियाँ स्टॉक से हटें.</li>
            <li>ग्राहक, पुरानी गाड़ियाँ और P&amp;L Excel जैसे हो जाते हैं. ग्राहक बदलने से पहले server अपने आप backup रखता है.</li>
            <li>Parts में सिर्फ़ नए part जुड़ते हैं — किसी part का stock नहीं बदलता.</li>
            <li>"🔍 कॉलम ख़ुद मिलाएँ" — स्टॉक और P&amp;L के लिए वही पुरानी जाँच वाली स्क्रीन: कॉलम हाथ से चुनना, sheet जोड़ना/बदलना.</li>
          </ul>
        </div>
      </div>

      {/* 🔍 विस्तार वाली स्क्रीनें — उसी पढ़ी हुई file से */}
      {detail === 'stock' && book.current && (
        <div onClick={() => setDetail('')} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,.85)', zIndex:60, overflowY:'auto', padding:'20px 10px' }}>
          <div onClick={e => e.stopPropagation()} style={{ maxWidth:880, margin:'0 auto', background:'#fff', borderRadius:16, padding:14 }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8, color:'#0f172a' }}>
              <b style={{ fontSize:15 }}>🚚 गाड़ी स्टॉक — Import से पहले जाँच लें · {fileName}</b>
              <button onClick={() => setDetail('')} style={{ background:'none', border:'none', fontSize:18, cursor:'pointer' }}>✕</button>
            </div>
            <Suspense fallback={<p style={{ color:'#64748b' }}>⏳ खुल रहा है…</p>}>
              <StockImportPanel XLSX={book.current.XLSX} wb={book.current.wb} fileName={fileName}
                onDone={msg => detailDone('stock', msg)} onCancel={() => setDetail('')}/>
            </Suspense>
          </div>
        </div>
      )}
      {detail === 'pnl' && book.current && (
        <Suspense fallback={null}>
          <PnlExcelImport file={book.current.file}
            onClose={() => setDetail('')}
            onDone={() => detailDone('pnl', 'Profit & Loss सेव (कॉलम ख़ुद मिलाकर)')}/>
        </Suspense>
      )}
    </div>
  );
}
