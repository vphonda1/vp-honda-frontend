// ════════════════════════════════════════════════════════════════════════════
// PnlExcelImport.jsx — Veh_Details.xlsm की "Summary" sheet सीधे app में
// ════════════════════════════════════════════════════════════════════════════
// क्यों बना:
//   Profit & Loss का पूरा डेटा Dashboard.jsx में hardcode पड़ा था. नया महीना
//   जोड़ने के लिए हर बार code बदलना पड़ता — app में कोई बटन ही नहीं था.
//
// अब: Excel file चुनिए → column अपने आप पहचाने जाते हैं → preview देखिए →
//     गलत लगे तो हाथ से column बदल लीजिए → "लागू करें" दबाइए.
//
// वही महीना दोबारा import हो तो नया record नहीं बनता, पुराना update होता है.
// इसलिए Excel में नया महीना भरकर पूरी file दोबारा import करना सुरक्षित है.
// ════════════════════════════════════════════════════════════════════════════

import { useState, useRef, useEffect } from 'react';
import { Upload, X, CheckCircle, AlertTriangle, FileSpreadsheet } from 'lucide-react';
import { api } from '../utils/apiConfig';

// 🆕 Summary पढ़ने का सारा code अब utils/summaryExcel.js में है — ताकि यह P&L import और
// "Excel इंपोर्ट केंद्र" दोनों एक ही नियम से पढ़ें. यहाँ सिर्फ़ दिखाने/चुनने का UI है.
// नया: Summary की नीचे वाली तालिका (EW, गाड़ी ख़रीद, सर्विस संख्या, Acc+EW मुनाफ़ा)
//      और मॉडल-वार तालिका भी साथ में सेव होती है.
import { FIELDS, norm, fmtINR, autoMap, findHeaderRow, readSummaryGrid, saveSummary } from '../utils/summaryExcel';

const C = { border:'rgba(255,255,255,.1)', muted:'#94a3b8', dim:'#64748b' };
const fld = {
  background:'rgba(255,255,255,.05)', border:`1px solid ${C.border}`, borderRadius:9,
  padding:'7px 9px', color:'#fff', fontSize:12, outline:'none', width:'100%', boxSizing:'border-box',
};

// file = इंपोर्ट केंद्र से पहले से चुनी हुई file (तब "file चुनें" वाला क़दम नहीं आता)
export default function PnlExcelImport({ onDone, onClose, file }) {
  const [step,    setStep]    = useState('pick');   // pick | map | done
  const [sheets,  setSheets]  = useState([]);
  const [sheet,   setSheet]   = useState('');
  const [grid,    setGrid]    = useState([]);       // पूरी sheet, कच्ची
  const [headerRow, setHeaderRow] = useState(0);
  const [mapping, setMapping] = useState({});       // fieldKey → column index
  const [err,     setErr]     = useState('');
  const [busy,    setBusy]    = useState(false);
  const [result,  setResult]  = useState(null);
  const [fileName, setFileName] = useState('');
  const [existing, setExisting] = useState([]);        // server पर अभी के महीने
  const [removeOld, setRemoveOld] = useState(true);    // Excel में न होने वाले महीने हटाएँ
  const inputRef = useRef(null);

  // server पर अभी कौन-कौन से महीने हैं — ताकि Excel में न होने वाले (फ़ालतू) दिखा सकें
  useEffect(() => {
    if (step !== 'map') return;
    fetch(api('/api/pnl')).then(r => (r.ok ? r.json() : [])).then(d => setExisting(Array.isArray(d) ? d : [])).catch(() => {});
  }, [step]);

  // ── file पढ़ो ────────────────────────────────────────────────────────────
  const fileObj = useRef(null);
  useEffect(() => { if (file) readFile(file); }, [file]);   // eslint-disable-line react-hooks/exhaustive-deps

  const onFile = (e) => readFile(e.target.files?.[0]);
  const readFile = async (f) => {
    if (!f) return;
    fileObj.current = f;
    setErr(''); setBusy(true); setFileName(f.name);
    try {
      const XLSX = await import('xlsx');
      const buf = await f.arrayBuffer();
      const wb = XLSX.read(buf, { type:'array', cellDates:true });
      setSheets(wb.SheetNames);

      // "Summary" नाम की sheet अपने आप चुन लो
      const pick = wb.SheetNames.find(n => norm(n).includes('summary')) || wb.SheetNames[0];
      loadSheet(wb, pick, XLSX);
      setStep('map');
    } catch (e2) {
      setErr('File नहीं पढ़ी जा सकी: ' + e2.message);
    }
    setBusy(false);
  };

  const loadSheet = (wb, name, XLSX) => {
    setSheet(name);
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header:1, defval:'', raw:true });
    setGrid(rows);

    // header वाली पंक्ति खोजो — जिसमें "month" जैसा शब्द हो
    const hr = findHeaderRow(rows);
    setHeaderRow(hr);
    setMapping(autoMap(rows[hr] || []));
  };

  const changeSheet = async (name) => {
    setBusy(true);
    try {
      const XLSX = await import('xlsx');
      const f = fileObj.current || inputRef.current?.files?.[0];
      if (!f) return;
      const wb = XLSX.read(await f.arrayBuffer(), { type:'array', cellDates:true });
      loadSheet(wb, name, XLSX);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };

  const reMapHeader = (hr) => { setHeaderRow(hr); setMapping(autoMap(grid[hr] || [])); };

  // ── preview बनाओ (ऊपर + नीचे की तालिका, मॉडल-वार, नोट) ───────────────────
  const parsed = mapping.month === undefined ? null : readSummaryGrid(grid, sheet, headerRow, mapping);
  const preview = parsed ? parsed.rows : [];

  const apply = async () => {
    if (!preview.length) { setErr('कोई महीना नहीं मिला — column mapping जाँचें'); return; }
    if (dupKeys.length) { setErr(`ये महीने Excel में दो बार हैं: ${dupKeys.join(', ')} — Month कॉलम जाँचें`); return; }
    setBusy(true); setErr('');
    try {
      // महीने + मॉडल-वार/नोट सेव; Excel में न होने वाले महीने (जैसे पहले बना "Aug 2024") हटाओ
      const out = await saveSummary(preview, parsed?.meta, removeOld ? staleKeys : []);
      setResult(out); setStep('done');
      onDone?.();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };

  const header = grid[headerRow] || [];
  const previewKeys = preview.map(r => `${r.y}-${r.m}`);
  const dupKeys = parsed?.dupKeys || [];
  const staleKeys = existing.map(r => r.key || `${r.y}-${r.m}`).filter(k => !previewKeys.includes(k));
  const sumPft = preview.reduce((t, r) => t + (Number(r.pft) || 0), 0);
  const sumVeh = preview.reduce((t, r) => t + (Number(r.veh) || 0), 0);
  const missing = FIELDS.filter(f => f.need && mapping[f.key] === undefined);

  return (
    <div onClick={onClose} style={{
      position:'fixed', inset:0, background:'rgba(0,0,0,.9)', backdropFilter:'blur(8px)',
      zIndex:60, display:'flex', alignItems:'center', justifyContent:'center', padding:14,
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        background:'linear-gradient(135deg,#1e293b,#0f172a)', border:`1px solid ${C.border}`,
        borderRadius:20, width:'100%', maxWidth:940, maxHeight:'92vh', overflowY:'auto', padding:20,
      }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6 }}>
          <h3 style={{ margin:0, fontSize:17, fontWeight:800, display:'flex', alignItems:'center', gap:8 }}>
            <FileSpreadsheet size={18} color="#22c55e"/> Excel से Profit &amp; Loss
          </h3>
          <button onClick={onClose} style={{ background:'rgba(255,255,255,.06)', border:'none', borderRadius:'50%', width:30, height:30, color:C.muted, cursor:'pointer' }}>
            <X size={15}/>
          </button>
        </div>

        {/* ── 1. file चुनें ── */}
        {step === 'pick' && (
          <>
            <p style={{ color:C.dim, fontSize:12, margin:'0 0 16px' }}>
              अपनी <b style={{ color:'#cbd5e1' }}>Veh_Details_Jan_25.xlsm</b> चुनिए. उसकी
              <b style={{ color:'#cbd5e1' }}> Summary</b> sheet अपने आप पहचान ली जाएगी.
            </p>
            <button onClick={() => inputRef.current?.click()} style={{
              width:'100%', padding:'34px 20px', background:'rgba(34,197,94,.07)',
              border:'2px dashed rgba(34,197,94,.4)', borderRadius:16, color:'#86efac',
              fontSize:14, fontWeight:700, cursor:'pointer', display:'flex',
              flexDirection:'column', alignItems:'center', gap:10,
            }}>
              <Upload size={30}/>
              Excel file चुनें
              <span style={{ color:C.dim, fontSize:11, fontWeight:600 }}>.xlsm · .xlsx · .xls · .csv</span>
            </button>
            <p style={{ color:C.dim, fontSize:11, margin:'14px 0 0', lineHeight:1.6 }}>
              ℹ️ कुछ मिटेगा नहीं. जो महीने पहले से हैं वे <b style={{ color:'#cbd5e1' }}>update</b> होंगे,
              नए <b style={{ color:'#cbd5e1' }}>जुड़</b> जाएँगे. लगाने से पहले पूरा preview दिखेगा.
            </p>
          </>
        )}

        {/* ── 2. mapping + preview ── */}
        {step === 'map' && (
          <>
            <p style={{ color:C.dim, fontSize:11.5, margin:'0 0 12px' }}>
              📄 {fileName} · <b style={{ color:'#cbd5e1' }}>{preview.length} महीने</b> मिले
            </p>

            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))', gap:9, marginBottom:14 }}>
              <div>
                <label style={{ color:C.muted, fontSize:10.5, fontWeight:700, display:'block', marginBottom:4 }}>Sheet</label>
                <select value={sheet} onChange={e => changeSheet(e.target.value)} style={fld}>
                  {sheets.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label style={{ color:C.muted, fontSize:10.5, fontWeight:700, display:'block', marginBottom:4 }}>
                  Header किस पंक्ति में है
                </label>
                <select value={headerRow} onChange={e => reMapHeader(Number(e.target.value))} style={fld}>
                  {grid.slice(0, 45).map((r, i) => (
                    <option key={i} value={i}>
                      पंक्ति {i + 1} — {r.filter(c => String(c).trim()).slice(0, 4).join(' | ').slice(0, 46) || '(खाली)'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* column मिलान */}
            <div style={{ background:'rgba(255,255,255,.03)', border:`1px solid ${C.border}`, borderRadius:14, padding:13, marginBottom:14 }}>
              <p style={{ color:'#cbd5e1', fontSize:12, fontWeight:800, margin:'0 0 3px' }}>Column मिलान</p>
              <p style={{ color:C.dim, fontSize:10.5, margin:'0 0 11px' }}>
                अपने आप पहचाने गए हैं. कोई गलत लगे तो यहीं बदल दीजिए.
              </p>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(178px,1fr))', gap:8 }}>
                {FIELDS.map(f => (
                  <div key={f.key}>
                    <label style={{ color: mapping[f.key] === undefined ? '#64748b' : '#86efac', fontSize:10, fontWeight:700, display:'block', marginBottom:3 }}>
                      {f.label}{f.need ? ' *' : ''}
                    </label>
                    <select
                      value={mapping[f.key] ?? ''}
                      onChange={e => setMapping(m => ({ ...m, [f.key]: e.target.value === '' ? undefined : Number(e.target.value) }))}
                      style={{ ...fld, fontSize:11, padding:'6px 8px',
                        borderColor: f.need && mapping[f.key] === undefined ? '#ef4444' : C.border }}
                    >
                      <option value="">— नहीं है —</option>
                      {header.map((h, i) => (
                        <option key={i} value={i}>
                          {String.fromCharCode(65 + (i % 26))}: {String(h).slice(0, 22) || '(खाली)'}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            {missing.length > 0 && (
              <p style={{ color:'#fca5a5', fontSize:11.5, background:'rgba(239,68,68,.08)', border:'1px solid rgba(239,68,68,.25)', borderRadius:10, padding:'9px 12px', margin:'0 0 12px' }}>
                <AlertTriangle size={12} style={{ verticalAlign:'-2px' }}/> ज़रूरी column नहीं मिला: {missing.map(f => f.label).join(', ')}
              </p>
            )}

            {/* preview */}
            {preview.length > 0 && (
              <div style={{ marginBottom:14 }}>
                <p style={{ color:'#cbd5e1', fontSize:12, fontWeight:800, margin:'0 0 7px' }}>
                  Preview — यही सेव होगा
                </p>
                <div style={{ overflowX:'auto', maxHeight:270, overflowY:'auto', border:`1px solid ${C.border}`, borderRadius:12 }}>
                  <table style={{ width:'100%', borderCollapse:'collapse', fontSize:11, minWidth:1100 }}>
                    <thead style={{ position:'sticky', top:0, background:'#0f172a' }}>
                      <tr style={{ color:C.muted }}>
                        {['महीना','गाड़ी','Access','RTO','Ins','Service','Gift','Acc.खरीद','किराया','अन्य','Parts','लाभ','गाड़ी ख़रीद','सर्विस','EW संख्या','EW लागत','Acc+EW वसूली','Acc+EW मुनाफ़ा'].map((h, i) => (
                          <th key={h} style={{ padding:'7px 8px', textAlign: i === 0 ? 'left' : 'right', borderBottom:`1px solid ${C.border}`, fontWeight:700, whiteSpace:'nowrap' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.map((r, i) => (
                        <tr key={i} style={{ borderBottom:`1px solid rgba(255,255,255,.04)` }}>
                          <td style={{ padding:'5px 8px', fontWeight:700, whiteSpace:'nowrap' }}>{r.m} {r.y}</td>
                          <td style={{ padding:'5px 8px', textAlign:'right' }}>{r.veh}</td>
                          {['access','rto','ins','service'].map(k => (
                            <td key={k} style={{ padding:'5px 8px', textAlign:'right', color:'#4ade80' }}>{fmtINR(r[k])}</td>
                          ))}
                          {['gift','accesory','rent','other','parts'].map(k => (
                            <td key={k} style={{ padding:'5px 8px', textAlign:'right', color:'#fca5a5' }}>{fmtINR(-Math.abs(r[k]))}</td>
                          ))}
                          <td style={{ padding:'5px 8px', textAlign:'right', fontWeight:900, color: r.pft > 0 ? '#22c55e' : '#ef4444' }}>{fmtINR(r.pft)}</td>
                          {/* 🆕 Summary की नीचे वाली तालिका से */}
                          {['vehPurchase','serviceQty','ewQty'].map(k => (
                            <td key={k} style={{ padding:'5px 8px', textAlign:'right', color:'#93c5fd' }}>{r[k] ?? '—'}</td>
                          ))}
                          {['ewCost','ewMargin','accEwPft'].map(k => (
                            <td key={k} style={{ padding:'5px 8px', textAlign:'right', color: k === 'accEwPft' ? (r[k] >= 0 ? '#4ade80' : '#fca5a5') : '#cbd5e1' }}>{r[k] == null ? '—' : fmtINR(r[k])}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p style={{ color:C.dim, fontSize:10.5, margin:'7px 0 0' }}>
                  ℹ️ "Grand Total" जैसी पंक्तियाँ अपने आप छूट जाती हैं — जिनमें महीना नहीं लिखा, वे नहीं आतीं।
                </p>
              </div>
            )}

            {/* ✔ Excel से मिलान — कुल यहाँ देखकर Summary की Grand Total पंक्ति से मिलाएँ */}
            {preview.length > 0 && (
              <div style={{ background:'rgba(59,130,246,.08)', border:'1px solid rgba(59,130,246,.3)', borderRadius:12, padding:'9px 12px', marginBottom:10, fontSize:11.5, color:'#bfdbfe' }}>
                ✔ Excel से मिलाएँ: <b>{preview.length} महीने</b> ({preview[0].m}-{preview[0].y} से {preview[preview.length - 1].m}-{preview[preview.length - 1].y}) ·
                कुल गाड़ियाँ <b>{sumVeh}</b> · कुल नफ़ा/नुक़सान <b>{fmtINR(sumPft)}</b>
                <span style={{ color:C.dim }}> — Summary sheet की "Grand Total" पंक्ति (TOTAL PFT) से यही आना चाहिए</span>
                {dupKeys.length > 0 && <div style={{ color:'#fca5a5', marginTop:4 }}>⚠️ दो बार आए महीने: {dupKeys.join(', ')}</div>}
                <div style={{ marginTop:4, color: parsed?.meta?.lowerFound ? '#86efac' : '#fcd34d' }}>
                  {parsed?.meta?.lowerFound
                    ? `✔ नीचे वाली तालिका भी मिली (EW, गाड़ी ख़रीद, सर्विस संख्या, Acc+EW) · मॉडल-वार ${parsed.meta.models.length} मॉडल · ${parsed.meta.notes.length} नोट`
                    : '⚠️ Summary की नीचे वाली तालिका (Veh Sale / VEH PRCS / EW…) नहीं मिली — सिर्फ़ ऊपर वाली सेव होगी'}
                </div>
                {parsed?.vehMismatch?.length > 0 && <div style={{ color:'#fcd34d', marginTop:4 }}>⚠️ गाड़ी संख्या ऊपर/नीचे अलग: {parsed.vehMismatch.join(' · ')}</div>}
              </div>
            )}
            {staleKeys.length > 0 && (
              <label style={{ display:'flex', gap:8, alignItems:'flex-start', background:'rgba(245,158,11,.08)', border:'1px solid rgba(245,158,11,.3)', borderRadius:12, padding:'9px 12px', marginBottom:10, fontSize:11.5, color:'#fcd34d', cursor:'pointer' }}>
                <input type="checkbox" checked={removeOld} onChange={e => setRemoveOld(e.target.checked)} style={{ marginTop:2 }}/>
                <span>
                  app में ये महीने हैं पर इस Excel में नहीं: <b>{staleKeys.join(', ')}</b> — इन्हें हटा दें
                  <span style={{ color:C.dim }}> (पहले के import में तारीख़ एक दिन खिसकने से बने फ़ालतू महीने — इनसे कुल जोड़ ग़लत आता है)</span>
                </span>
              </label>
            )}

            {err && <p style={{ color:'#fca5a5', fontSize:12, margin:'0 0 10px' }}>⚠️ {err}</p>}

            <div style={{ display:'flex', gap:9 }}>
              <button onClick={() => { setStep('pick'); setGrid([]); }} style={{
                flex:1, background:'rgba(255,255,255,.04)', border:`1px solid ${C.border}`,
                borderRadius:12, padding:11, color:C.muted, fontSize:12, fontWeight:700, cursor:'pointer',
              }}>दूसरी file चुनें</button>
              <button onClick={apply} disabled={busy || !preview.length} style={{
                flex:2, background: preview.length ? 'linear-gradient(135deg,#059669,#047857)' : '#334155',
                border:'none', borderRadius:12, padding:11, color:'#fff', fontSize:12.5, fontWeight:800,
                cursor: preview.length ? 'pointer' : 'not-allowed', opacity: busy ? .6 : 1,
              }}>
                {busy ? '⏳ लग रहा है…' : `✅ ${preview.length} महीने लागू करें`}
              </button>
            </div>
          </>
        )}

        {/* ── 3. हो गया ── */}
        {step === 'done' && result && (
          <div style={{ textAlign:'center', padding:'26px 10px' }}>
            <CheckCircle size={44} color="#22c55e" style={{ marginBottom:12 }}/>
            <p style={{ fontSize:17, fontWeight:800, margin:'0 0 6px' }}>हो गया!</p>
            <p style={{ color:C.muted, fontSize:13, margin:'0 0 4px' }}>
              {result.added} नए महीने जुड़े · {result.updated} update हुए
            </p>
            {result.skipped?.length > 0 && (
              <p style={{ color:C.dim, fontSize:11 }}>{result.skipped.length} पंक्तियाँ छोड़ी गईं (महीना नहीं मिला)</p>
            )}
            {result.metaSaved && <p style={{ color:'#86efac', fontSize:12 }}>📋 मॉडल-वार तालिका और नोट भी सेव हुए</p>}
            {result.removed?.length > 0 && (
              <p style={{ color:'#fcd34d', fontSize:12 }}>🗑️ फ़ालतू महीने हटाए: {result.removed.join(', ')}</p>
            )}
            <p style={{ color:C.dim, fontSize:11 }}>इस phone पर हाथ से बदले ख़र्च भी हटा दिए — अब सब Excel जैसा।</p>
            <button onClick={onClose} style={{
              marginTop:18, background:'linear-gradient(135deg,#059669,#047857)', border:'none',
              borderRadius:12, padding:'11px 30px', color:'#fff', fontSize:12.5, fontWeight:800, cursor:'pointer',
            }}>बंद करें</button>
          </div>
        )}

        <input ref={inputRef} type="file" accept=".xlsx,.xlsm,.xls,.csv" onChange={onFile} style={{ display:'none' }}/>
      </div>
    </div>
  );
}
