// ════════════════════════════════════════════════════════════════════════════
// DataImportCenter.jsx — 📥 Excel इंपोर्ट केंद्र 🆕   (route: /data-import)
//
// एक ही Veh_Details.xlsm — एक बार चुनिए, app का सब कुछ एक साथ अपडेट:
//   Price List → गाड़ी बिक्री/ग्राहक (cost_detl) → गाड़ी स्टॉक (Challan) →
//   पुरानी गाड़ियाँ (OLD BIKE) → Parts की सूची (Job_card) → 🔩 Parts ख़रीद → 🎁 Accessories ख़रीद (AcS_SUR) →
//   🔧 पार्ट्स/सर्विस bill (Data_Backup) → Profit & Loss (Summary)
//
// पहले हर पेज पर अलग Import बटन था और हर बटन file अलग ढंग से पढ़ता था — इसी से
// डेटा आपस में मेल नहीं खाता था. अब सब utils/excelImporters.js के एक ही नियम से.
// अब पूरे app में import सिर्फ़ यहीं से — पेजों पर import बटन नहीं. पुराने हर बटन के
// नियम यहीं हैं: स्टॉक और P&L में "🔍 कॉलम ख़ुद मिलाएँ" से वही पुरानी जाँच वाली स्क्रीन,
// और नीचे 🧾 PDF बिल — 🏍️ गाड़ी और 🔧 पार्ट्स/सर्विस Tax Invoice अलग-अलग (utils/invoicePdfImport.js).
// ════════════════════════════════════════════════════════════════════════════
import { useState, useRef, useEffect, useSyncExternalStore, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { IMPORTERS, readWorkbook } from '../utils/excelImporters';
import { getJob, subscribe, startJob, stopJob, markSeen, leftSec } from '../utils/pdfImportJob';

// भारी हिस्से सिर्फ़ ज़रूरत पर load (app धीमा न हो)
const StockImportPanel = lazy(() => import('../components/StockImportPanel'));
const PnlExcelImport   = lazy(() => import('../components/PnlExcelImport'));
const ExcelBack        = lazy(() => import('../components/ExcelBack'));          // 🆕 📤 उसी .xlsm में वापस भरना
const SuranaImport     = lazy(() => import('../components/SuranaImport'));       // 🆕 🤝 सुराना का Statement यहीं से
const InvoiceCleanup   = lazy(() => import('../components/InvoiceCleanup'));     // 🧹 दोहरे bill (सिर्फ़ मालिक)

const C = { bg:'#0b1220', card:'rgba(255,255,255,.04)', border:'rgba(255,255,255,.1)', muted:'#94a3b8', dim:'#64748b', green:'#22c55e', red:'#ef4444', amber:'#f59e0b' };

const fmtTime = d => d ? new Date(d).toLocaleString('hi-IN', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' }) : '';
const LS_LAST = 'vpImportCenterLast';

// लंबी सूची: 5 सीधे, बाक़ी दबाने पर
function More({ color, head, list }) {
  return (
    <details open={list.length <= 5} style={{ margin:'8px 0 0', fontSize:12, lineHeight:1.6, color, overflowWrap:'anywhere' }}>
      <summary style={{ cursor:'pointer', fontWeight:800 }}>{head}</summary>
      <div style={{ maxHeight:260, overflowY:'auto', paddingLeft:16 }}>{list.map((x, i) => <div key={i}>{x}</div>)}</div>
    </details>
  );
}

// 🧾 PDF import का नतीजा — क्या हुआ, क्या नहीं, और आगे क्या करना है
function PdfResult({ o, retry, busy }) {
  const st = o.stock, few = (l, k = 6) => l.slice(0, k).join(', ') + (l.length > k ? ` …और ${l.length - k}` : '');
  const V = [...o.added, ...o.updated].filter(x => x.type === 'vehicle').length, S = o.added.length + o.updated.length - V;
  const p = (color, t, key) => t && <p key={key || t} style={{ margin:'6px 0 0', fontSize:12, lineHeight:1.6, color, overflowWrap:'anywhere' }}>{t}</p>;
  return (
    <div style={{ marginTop:4 }}>
      {p('#cbd5e1', V + S > 0 && `सेव हुए: 🏍️ गाड़ी ${V} · 🔧 पार्ट्स/सर्विस ${S}`)}
      {p(C.muted, o.retyped > 0 && `ℹ️ ${o.retyped} PDF दूसरे बटन से चुनी थीं — अंदर देखकर सही type में डालीं`)}
      {p('#cbd5e1', st.cut > 0 && `📦 stock से ${st.cut} नग घटे`)}
      {p(C.muted, st.oldBill > 0 && `📦 ${st.oldBill} नग सिर्फ़ गिनती में — ये bill stock भरने से पहले के हैं, इसलिए stock नहीं घटाया`)}
      {o.notes?.length > 0 && <More color="#93c5fd" head={`ℹ️ ${o.notes.length} bill का नंबर अपने-आप ठीक किया`} list={o.notes}/>}
      {p('#fcd34d', st.zero.length > 0 && `⚠️ इनका stock 0 लिखा है, इसलिए कुछ घटा नहीं — 📦 Parts पेज पर "गिनकर भरें": ${few(st.zero)}`)}
      {p('#fcd34d', st.short.length > 0 && `⚠️ stock कम था, 0 पर रुक गया: ${few(st.short)}`)}
      {p('#fcd34d', st.notFound.length > 0 && `ℹ️ ये Parts सूची में नहीं थे — दो या ज़्यादा बार लगे हों तो अपने-आप जुड़ गए: ${few(st.notFound)}`)}
      {o.conflicts.map(c => p('#fcd34d', c.why === 'chassis'
        ? `⚠️ #${c.number} (${c.customer}, ${c.file}) सेव नहीं हुआ — यही गाड़ी (chassis) पहले से bill #${c.existing?.number} में है. नया bill सही हो तो पहले पुराना हटाएँ`
        : `⚠️ #${c.number} (${c.customer}, ${c.file}) सेव नहीं हुआ — यह नंबर पहले से ${c.existing?.customer || '—'} (₹${Number(c.existing?.total || 0).toLocaleString('en-IN')}) के bill पर है`, c.file))}
      {o.warnings.length > 0 && <More color="#fcd34d" head={`⚠️ ${o.warnings.length} बातें जाँच लें`} list={o.warnings}/>}
      {/* एक ही वजह वाली सब file एक साथ — क्यों नहीं पढ़ी गईं, साफ़ दिखे */}
      {Object.entries(o.errors.reduce((m, e) => { (m[e.why] = m[e.why] || []).push(e.file); return m; }, {})).sort((x, y) => y[1].length - x[1].length)
        .map(([why, files]) => <More key={why} color="#fca5a5" head={`❌ ${files.length} file: ${why}`} list={files}/>)}
      {p(C.muted, o.stopped > 0 && `⏹️ रोका गया — ${o.stopped} file बाक़ी रह गईं. वही सूची दोबारा चुनें, जो सेव हो चुके वे दोहरे नहीं बनेंगे`)}
      {o.failedFiles.length > 0 && (
        <button onClick={retry} disabled={busy} style={{ marginTop:8, padding:'8px 14px', background:'rgba(239,68,68,.15)', border:'1px solid rgba(239,68,68,.45)', borderRadius:10, color:'#fca5a5', fontWeight:800, fontSize:12.5, cursor:'pointer' }}>
          🔁 इन {o.failedFiles.length} को फिर से पढ़ें
        </button>
      )}
    </div>
  );
}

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
  const [book1, setBook1] = useState(null);        // 🆕 चुनी हुई file (📤 वापस भरने वाले हिस्से के लिए)
  const [sur, setSur] = useState(false);
  const [detail, setDetail] = useState('');       // 'stock' | 'pnl' — विस्तार वाली स्क्रीन
  // 🧾 PDF बिल
  const pdfRef = useRef(null);
  const [pdfType, setPdfType] = useState('vehicle');
  const job = useSyncExternalStore(subscribe, getJob);
  const pdfProg = job.running ? job.prog : null, pdfMsg = job.msg, pdfOut = job.out, left = leftSec(job);
  useEffect(() => { markSeen(); }, [job.running]);         // नतीजा यहीं दिख गया → छोटी पट्टी की ज़रूरत नहीं
  const [last] = useState(() => { try { return JSON.parse(localStorage.getItem(LS_LAST) || 'null'); } catch { return null; } });

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setErr(''); setReading(true); setBook1(null); setInfo({}); setStatus({}); setFileName(f.name);
    try {
      const { XLSX, wb } = await readWorkbook(f);
      book.current = { XLSX, wb, file: f }; setBook1(f);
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
      + '\n\nपुरानी गाड़ियाँ और P&L — Excel जैसे हो जाएँगे.\nग्राहक — Excel में जो बदला वही बदलेगा; फ़ॉर्म से भरी बिक्री बनी रहेगी (server पहले backup रखता है).')) return;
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
    window.dispatchEvent(new Event('vp-stock'));             // Parts पेज / फ़ॉर्म खुले हों तो stock ताज़ा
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

  // 🧾 PDF बिल — नियम utils/invoicePdfImport.js में; काम utils/pdfImportJob.js में चलता है, इसलिए पन्ना बदलने पर नहीं रुकता
  const pickPdf = (type) => { setPdfType(type); pdfRef.current?.click(); };
  const onPdf = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length) startJob(files, pdfType);
  };

  const box = { background:C.card, border:`1px solid ${C.border}`, borderRadius:16, padding:14 };

  return (
    <div style={{ minHeight:'100vh', background:`linear-gradient(160deg,#0f172a,${C.bg})`, color:'#f1f5f9', padding:'16px 14px 110px' }}>
      <div style={{ maxWidth:900, margin:'0 auto' }}>
        <h1 style={{ fontSize:21, fontWeight:900, margin:'0 0 4px' }}>📥 Excel केंद्र: लाना और वापस भरना</h1>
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
            एक साथ कई PDF चुन सकते हैं. वही bill दोबारा चुनने पर नया नहीं बनता. पार्ट्स bill से stock घटता है और सर्विस-तारीख़ें Reminders में जाती हैं.
          </p>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
            <button onClick={() => pickPdf('vehicle')} disabled={!!pdfProg} style={{ padding:'14px 8px', border:'none', borderRadius:12, background:'linear-gradient(135deg,#ea580c,#c2410c)', color:'#fff', fontWeight:800, fontSize:13, cursor:'pointer', lineHeight:1.5 }}>
              🏍️ गाड़ी<br/>Tax Invoice
            </button>
            <button onClick={() => pickPdf('service')} disabled={!!pdfProg} style={{ padding:'14px 8px', border:'none', borderRadius:12, background:'linear-gradient(135deg,#16a34a,#15803d)', color:'#fff', fontWeight:800, fontSize:13, cursor:'pointer', lineHeight:1.5 }}>
              🔧 पार्ट्स / सर्विस<br/>Tax Invoice
            </button>
          </div>
          <input ref={pdfRef} type="file" accept=".pdf,application/pdf" multiple onChange={onPdf} style={{ display:'none' }}/>
          {pdfProg && (
            <div style={{ marginTop:10 }}>
              <p style={{ margin:0, fontSize:13, color:'#93c5fd', fontWeight:800 }}>⏳ {pdfProg.total} में से {pdfProg.read} पढ़ीं · {pdfProg.saved} सेव{left ? ` · लगभग ${left > 90 ? `${Math.round(left / 60)} मिनट` : `${left} सेकंड`} और` : ''}</p>
              <div style={{ height:6, background:'#334155', borderRadius:4, margin:'6px 0' }}>
                <div style={{ height:6, background:'#22c55e', borderRadius:4, width:`${pdfProg.total ? (pdfProg.read + pdfProg.saved) / pdfProg.total * 50 : 0}%` }}/>
              </div>
              {pdfProg.scan > 0 && pdfProg.read >= pdfProg.total && <p style={{ margin:'0 0 6px', fontSize:12, color:'#fcd34d' }}>📷 {pdfProg.scan} PDF यहाँ नहीं खुलीं (फ़ोटो/scan) — वे server पर धीरे पढ़ी जा रही हैं</p>}
              <p style={{ margin:0, fontSize:12, color:'#86efac' }}>✅ आप दूसरे पेज पर काम करते रहें, यह पीछे चलता रहेगा. बस ऐप का tab बंद न करें.
                {' '}<button onClick={stopJob} disabled={job.stopping} style={{ background:'none', border:'none', color:'#fca5a5', fontWeight:700, cursor:'pointer', textDecoration:'underline' }}>{job.stopping ? 'रुक रहा है…' : 'रोकें'}</button></p>
            </div>
          )}
          {pdfMsg && (
            <p style={{ margin:'10px 0 0', fontSize:13, fontWeight:800, lineHeight:1.7, color: pdfMsg.startsWith('❌') ? '#fca5a5' : '#86efac' }}>
              {pdfMsg}{job.took ? ` · ${job.took > 90 ? `${Math.round(job.took / 60)} मिनट` : `${job.took} सेकंड`} में` : ''} {!pdfMsg.startsWith('❌') && <button onClick={() => nav('/invoice-management')} style={{ background:'none', border:'none', color:'#93c5fd', fontWeight:700, cursor:'pointer' }}>देखें →</button>}
            </p>
          )}
          {pdfOut && <PdfResult o={pdfOut} busy={!!pdfProg} retry={() => startJob(pdfOut.failedFiles, job.type)}/>}
        </div>

        {isAdmin && (<>
          <div style={{ ...box, marginTop:16, borderColor:'rgba(34,197,94,.45)' }}>
            <Suspense fallback={<p style={{ color:C.muted, fontSize:12 }}>⏳</p>}><ExcelBack file={book1} fresh={running}/></Suspense>
          </div>
          <div style={{ ...box, marginTop:16 }}>
            <p style={{ margin:'0 0 4px', fontSize:16, fontWeight:900 }}>🤝 सुराना का Statement</p>
            <p style={{ margin:'0 0 10px', fontSize:12.5, lineHeight:1.65, color:C.muted }}>सुराना से मिली .xlsx यहीं डालें, मिलान अपने-आप बन जाएगा। आपकी Ledger sheet ऊपर वाली Veh_Details से आ जाती है।</p>
            <div style={{ display:'flex', gap:9, flexWrap:'wrap' }}>
              <button type="button" onClick={() => setSur(true)} style={{ flex:'1 1 160px', padding:12, background:'#7c2d12', border:'none', borderBottom:'4px solid rgba(0,0,0,.28)', borderRadius:12, color:'#fff', fontWeight:900, fontSize:14, cursor:'pointer' }}>📥 Statement डालें</button>
              <button type="button" onClick={() => nav('/surana')} style={{ flex:'1 1 160px', padding:12, background:'transparent', border:`1px solid ${C.border}`, borderRadius:12, color:'#e2e8f0', fontWeight:800, fontSize:14, cursor:'pointer' }}>मिलान देखें ›</button>
            </div>
          </div>
        </>)}
        {isAdmin && (
          <div style={{ ...box, marginTop:16 }}>
            <p style={{ margin:'0 0 4px', fontSize:16, fontWeight:900 }}>📸 पक्के बिल, GST, ITR, बैंक</p>
            <p style={{ margin:'0 0 10px', fontSize:12.5, lineHeight:1.65, color:C.muted }}>इनके अपने पेज हैं। वहाँ हर काग़ज़ का अलग बटन है और लिखा है कि वह कहाँ से उतरेगा।</p>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))', gap:9 }}>
              {[['/bills', '📸 ख़रीद के बिल'], ['/gst?go=form', '🧾 GSTR-1, 3B, 2B'], ['/itr?go=docs', '📘 ITR के काग़ज़'], ['/my-business?tab=loan', '🏦 बैंक स्टेटमेंट']].map(([to, t]) => <button key={to} type="button" onClick={() => nav(to)} style={{ padding:12, background:'transparent', border:`1px solid ${C.border}`, borderRadius:12, color:'#e2e8f0', fontWeight:800, fontSize:14, cursor:'pointer' }}>{t} ›</button>)}
            </div>
          </div>
        )}
        {sur && <Suspense fallback={null}><SuranaImport close={() => setSur(false)} done={async () => {}}/></Suspense>}

        {isAdmin && (
          <div style={{ ...box, marginTop:16 }}>
            <Suspense fallback={<p style={{ color:C.muted, fontSize:12 }}>⏳</p>}><InvoiceCleanup/></Suspense>
          </div>
        )}

        <div style={{ ...box, marginTop:16 }}>
          <p style={{ margin:'0 0 6px', fontWeight:800, fontSize:13 }}>ℹ️ ध्यान दें</p>
          <ul style={{ margin:0, paddingLeft:18, color:C.muted, fontSize:12, lineHeight:1.7 }}>
            <li>क्रम अपने आप सही रहता है: पहले दाम, फिर ग्राहक (बिक्री), फिर स्टॉक — ताकि बिकी गाड़ियाँ स्टॉक से हटें.</li>
            <li>पुरानी गाड़ियाँ और P&amp;L Excel जैसे हो जाते हैं.</li>
            <li>ग्राहक: वही गाड़ी हो तो उसी record पर Excel का data लिखा जाता है, दूसरा नहीं बनता. Excel का खाना ख़ाली हो तो फ़ॉर्म में भरा बना रहता है. फ़ॉर्म से भरी जो बिक्री Excel में नहीं है, वह भी बनी रहती है. बदलने से पहले server backup रखता है.</li>
            <li><b style={{ color:'#e2e8f0' }}>🏍️ गाड़ी का bill</b> एक गाड़ी का एक ही बनता है (chassis से पहचान). <b style={{ color:'#e2e8f0' }}>🔧 पार्ट्स का bill</b> एक गाड़ी के कितने भी — 1st, 2nd, 3rd सर्विस. दोनों की सूची और नंबर अलग.</li>
            <li>🔩 Parts और 🎁 Accessories की ख़रीद से stock बढ़ता है, bill से घटता है. जो part list में न हो वह बन जाता है, एक ही part दो बार हो तो जुड़ जाता है.</li>
            <li>जिस part का stock आपने गिनकर भरा है, पुराना bill या पुरानी ख़रीद उसे नहीं बदलती.</li>
            <li>पार्ट्स bill Excel की Data_Backup sheet से आ जाते हैं. PDF से ऊपर से सर्विस नंबर और KM जुड़ता है.</li>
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
