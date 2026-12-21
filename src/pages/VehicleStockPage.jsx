// ════════════════════════════════════════════════════════════════════════════
// src/pages/VehicleStockPage.jsx — 🆕 🏍️ नई गाड़ियों का स्टॉक (/vehicle-stock)
// ════════════════════════════════════════════════════════════════════════════
// • 📥 Excel की "Challan" sheet से गाड़ियाँ स्टॉक में (चेसिस नंबर से पहचान —
//   वही file दोबारा डालें तो गाड़ी दोबारा नहीं जुड़ती, सिर्फ़ ब्योरा अपडेट)
// • 🔗 Vehicle Sales में जिस गाड़ी (चेसिस/इंजन) का ग्राहक आ गया, वह अपने-आप
//   "बिक गई" होकर स्टॉक से हट जाती है. बिक्री रद्द हो तो वापस स्टॉक में.
// • मॉडल × रंग गिनती, 60 दिन से पुरानी गाड़ियाँ, खोज
// • Excel के कॉलम अपने-आप पहचाने जाते हैं; न पहचाने तो import से पहले
//   हाथ से चुन लें — चुनाव इसी phone में याद रहता है.
// xlsx library सिर्फ़ Import दबाने पर download होती है.
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../utils/apiConfig';

const C = { ink: '#0f172a', sub: '#64748b', line: '#e2e8f0', soft: '#f8fafc', red: '#DC0000', navy: '#1e1b4b', blue: '#2563eb', green: '#16a34a' };
const btn = (bg, fg = '#fff', bd) => ({
  background: bg, color: fg, border: `1px solid ${bd || bg}`, borderRadius: 10, padding: '8px 12px',
  fontSize: 12.5, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap',
});
const SHOW_STEP = 50;
const MAP_KEY = 'vpStockColMap';

// ── Excel कॉलम → हमारे field (नाम को छोटा करके, सिर्फ़ अक्षर-अंक) ─────────────
const FIELDS = [
  { key: 'chassisNo',   label: 'चेसिस नंबर *', syn: ['chassisno', 'chassis', 'chasisno', 'chasis', 'chassisnumber', 'frameno', 'frame', 'framenumber', 'vin', 'vinno'] },
  { key: 'engineNo',    label: 'इंजन नंबर',     syn: ['engineno', 'engine', 'ingineno', 'ingine', 'enginenumber', 'engno'] },
  { key: 'model',       label: 'मॉडल',          syn: ['model', 'modelname', 'veh', 'vehicle', 'vehiclemodel', 'vehiclename', 'modeldescription', 'modeldesc', 'product', 'productname', 'itemname', 'item', 'description', 'particulars'] },
  { key: 'variant',     label: 'Variant',       syn: ['variant', 'varit', 'varient', 'variantname', 'type'] },
  { key: 'color',       label: 'रंग',           syn: ['colour', 'color', 'colourname', 'colorname', 'clr', 'colourdesc', 'colordesc'] },
  { key: 'modelCode',   label: 'मॉडल कोड',      syn: ['modelcode', 'itemcode', 'materialcode', 'material', 'partno', 'code'] },
  { key: 'keyNo',       label: 'Key नंबर',      syn: ['keyno', 'key', 'keynumber'] },
  { key: 'batteryNo',   label: 'Battery नंबर',  syn: ['batteryno', 'btyno', 'battery', 'batteryserial'] },
  { key: 'challanNo',   label: 'चालान नंबर',    syn: ['challanno', 'challan', 'challannumber', 'chlnno', 'dcno', 'deliverychallanno', 'invoiceno', 'invno', 'billno', 'docno'] },
  { key: 'challanDate', label: 'चालान तारीख़',  syn: ['challandate', 'chlndate', 'date', 'dcdate', 'invoicedate', 'invdate', 'billdate', 'docdate', 'receiveddate', 'receivedate', 'dispatchdate'] },
  { key: 'price',       label: 'दाम',           syn: ['price', 'amount', 'rate', 'value', 'exshowroom', 'cost', 'taxablevalue', 'netamount', 'total'] },
];
const normH = (h) => String(h ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
function guessField(h) {
  const n = normH(h);
  if (!n) return null;
  for (const f of FIELDS) if (f.syn.includes(n)) return f.key;
  for (const f of FIELDS) if (f.syn.some(s => s.length >= 5 && n.includes(s))) return f.key;
  return null;
}
const cleanCh = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

const daysSince = (iso) => {
  if (!iso) return null;
  const t = Date.parse(iso);
  return isNaN(t) ? null : Math.floor((Date.now() - t) / 86400000);
};
const fmt = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return isNaN(d) ? iso : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};
const xlDate = (v) => {                                   // Excel serial → YYYY-MM-DD (बाक़ी सर्वर समझता है)
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  if (v instanceof Date && !isNaN(v)) return v.toISOString().slice(0, 10);
  return v ?? '';
};

// ════════════════════════════════════════════════════════════════════════════
export default function VehicleStockPage({ user }) {
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const fileRef = useRef(null);

  const [tab, setTab] = useState('in_stock');            // in_stock | sold | all
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [q, setQ] = useState('');
  const [model, setModel] = useState('');
  const [show, setShow] = useState(SHOW_STEP);
  const [imp, setImp] = useState(null);                   // import की तैयारी
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (which = tab) => {
    setLoading(true); setErr('');
    try {
      const [list, sum] = await Promise.all([
        apiFetch(`/api/vehicle-stock?status=${which}`),
        apiFetch('/api/vehicle-stock/summary'),
      ]);
      setRows(Array.isArray(list) ? list : []);
      setSummary(sum);
    } catch (e) { setErr(e.message); }
    setLoading(false);
  }, [tab]);
  useEffect(() => { load(tab); setShow(SHOW_STEP); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── खोज + मॉडल filter ─────────────────────────────────────────────────────
  const models = useMemo(() => [...new Set(rows.map(r => r.model).filter(Boolean))].sort(), [rows]);
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    const sc = cleanCh(q);
    return rows.filter(r => {
      if (model && r.model !== model) return false;
      if (!s) return true;
      if (sc.length >= 3 && (r.chassisNo.includes(sc) || (r.engineNo || '').includes(sc))) return true;
      return [r.model, r.variant, r.color, r.challanNo, r.soldTo, r.modelCode].some(x => String(x || '').toLowerCase().includes(s));
    });
  }, [rows, q, model]);

  // मॉडल → रंग गिनती (स्टॉक में)
  const grid = useMemo(() => {
    const g = new Map();
    (summary?.byModel || []).forEach(({ model: m, color, n }) => {
      const e = g.get(m) || { model: m, total: 0, colors: [] };
      e.total += n; e.colors.push({ color, n }); g.set(m, e);
    });
    return [...g.values()].sort((a, b) => b.total - a.total);
  }, [summary]);

  // ════════════════════════════════════════════════════════════════════════
  // 📥 Excel → Challan sheet
  // ════════════════════════════════════════════════════════════════════════
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMsg(''); setErr(''); setBusy(true);
    try {
      const XLSX = await import('xlsx');
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: false });
      const names = wb.SheetNames;
      const pick = names.find(n => /challan|चालान|chln/i.test(n)) || '';
      setImp({ XLSX, wb, fileName: file.name, sheets: names, sheet: pick || names[0], found: !!pick });
    } catch (x) { setErr('Excel नहीं खुली: ' + x.message); }
    setBusy(false);
  };

  // चुनी sheet पढ़ो → header row ढूँढो → कॉलम पहचानो
  const parsed = useMemo(() => {
    if (!imp) return null;
    const ws = imp.wb.Sheets[imp.sheet];
    if (!ws) return null;
    const aoa = imp.XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
    let hr = 0, best = -1;
    for (let i = 0; i < Math.min(aoa.length, 25); i++) {
      const fs = (aoa[i] || []).map(guessField);
      const score = new Set(fs.filter(Boolean)).size + (fs.includes('chassisNo') ? 3 : 0);
      if (score > best) { best = score; hr = i; }
    }
    const headers = (aoa[hr] || []).map((h, i) => String(h || '').trim() || `कॉलम ${i + 1}`);
    const sig = headers.map(normH).join('|');
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(MAP_KEY) || '{}')[sig] || {}; } catch {}
    const auto = {};
    headers.forEach((h, i) => { const f = guessField(h); if (f && auto[f] === undefined) auto[f] = i; });
    const map = { ...auto, ...(imp.map || saved) };
    const body = aoa.slice(hr + 1).filter(r => r.some(c => String(c).trim() !== ''));
    return { headers, hr, body, map, sig };
  }, [imp]);

  const importRows = useMemo(() => {
    if (!parsed) return [];
    const { map, body } = parsed;
    const get = (r, k) => (map[k] === undefined || map[k] === '' ? '' : r[map[k]]);
    return body.map(r => ({
      chassisNo: String(get(r, 'chassisNo') ?? '').trim(),
      engineNo: String(get(r, 'engineNo') ?? '').trim(),
      model: String(get(r, 'model') ?? '').trim(),
      variant: String(get(r, 'variant') ?? '').trim(),
      color: String(get(r, 'color') ?? '').trim(),
      modelCode: String(get(r, 'modelCode') ?? '').trim(),
      keyNo: String(get(r, 'keyNo') ?? '').trim(),
      batteryNo: String(get(r, 'batteryNo') ?? '').trim(),
      challanNo: String(get(r, 'challanNo') ?? '').trim(),
      challanDate: xlDate(get(r, 'challanDate')),
      price: get(r, 'price'),
    })).filter(r => cleanCh(r.chassisNo).length >= 6);
  }, [parsed]);

  const setMap = (field, col) => setImp(s => ({ ...s, map: { ...(parsed?.map || {}), [field]: col === '' ? '' : Number(col) } }));

  const doImport = async () => {
    if (!importRows.length) return;
    setBusy(true); setErr('');
    try {
      // यह कॉलम-चुनाव इसी phone में याद रहे
      try {
        const all = JSON.parse(localStorage.getItem(MAP_KEY) || '{}');
        all[parsed.sig] = parsed.map;
        localStorage.setItem(MAP_KEY, JSON.stringify(all));
      } catch {}
      let added = 0, updated = 0, skipped = 0, soldNow = 0;
      for (let i = 0; i < importRows.length; i += 400) {
        const r = await apiFetch('/api/vehicle-stock/import', {
          method: 'POST', body: JSON.stringify({ rows: importRows.slice(i, i + 400), fileName: imp.fileName }),
        });
        added += r.added || 0; updated += r.updated || 0; skipped += r.skipped || 0; soldNow += r.soldNow || 0;
      }
      setImp(null);
      setMsg(`✅ ${added} नई गाड़ियाँ स्टॉक में जुड़ीं · ${updated} पहले से थीं (अपडेट) · ${soldNow} पहले ही बिक चुकी थीं, स्टॉक से हटाई गईं${skipped ? ` · ${skipped} पंक्तियाँ छोड़ीं (चेसिस ख़ाली/दोहरा)` : ''}`);
      setTab('in_stock'); load('in_stock');
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  // ── 🔄 बिक्री से मिलाएँ ──────────────────────────────────────────────────
  const syncNow = async () => {
    setBusy(true); setErr('');
    try {
      const r = await apiFetch('/api/vehicle-stock/sync', { method: 'POST' });
      setMsg(`🔄 मिलान हुआ — ${r.sold || 0} गाड़ियाँ बिक चुकी थीं, स्टॉक से हटाईं${r.back ? ` · ${r.back} की बिक्री रद्द मिली, वापस स्टॉक में` : ''}।`);
      await load();
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  // ── हाथ से बदलना (सिर्फ़ मालिक) ─────────────────────────────────────────────
  const markSold = async (r) => {
    const name = window.prompt(`${r.model || 'गाड़ी'} (चेसिस …${r.chassisNo.slice(-5)}) किसे बेची? ग्राहक का नाम:`);
    if (name === null) return;
    try { await apiFetch(`/api/vehicle-stock/${r._id}`, { method: 'PATCH', body: JSON.stringify({ status: 'sold', soldTo: name }) }); load(); }
    catch (x) { setErr(x.message); }
  };
  const backToStock = async (r) => {
    if (!window.confirm(`${r.model || 'गाड़ी'} (…${r.chassisNo.slice(-5)}) वापस स्टॉक में डालें?${r.soldBy === 'auto' ? '\n⚠️ इसका ग्राहक Vehicle Sales में है — अगले मिलान में यह फिर "बिक गई" हो जाएगी।' : ''}`)) return;
    try { await apiFetch(`/api/vehicle-stock/${r._id}`, { method: 'PATCH', body: JSON.stringify({ status: 'in_stock' }) }); load(); }
    catch (x) { setErr(x.message); }
  };
  const remove = async (r) => {
    if (!window.confirm(`चेसिस ${r.chassisNo} का record पूरी तरह हटाएँ? यह वापस नहीं आएगा।`)) return;
    try { await apiFetch(`/api/vehicle-stock/${r._id}`, { method: 'DELETE' }); load(); }
    catch (x) { setErr(x.message); }
  };

  // ════════════════════════════════════════════════════════════════════════
  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '14px 12px 28px', color: C.ink }}>
      {/* ── सिर ─────────────────────────────────────────────────────────── */}
      <div style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.red})`, color: '#fff', borderRadius: 16, padding: 14, marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 180 }}>
            <div style={{ fontSize: 18, fontWeight: 900 }}>🏍️ गाड़ी स्टॉक</div>
            <div style={{ fontSize: 12, opacity: .85 }}>Challan Excel से आती हैं · बिकते ही अपने-आप हटती हैं</div>
          </div>
          {isAdmin && (
            <>
              <input ref={fileRef} type="file" accept=".xlsx,.xls,.xlsm,.csv" onChange={onFile} style={{ display: 'none' }} />
              <button onClick={() => fileRef.current?.click()} disabled={busy} style={btn('#facc15', C.ink)}>📥 Challan Excel से Import</button>
            </>
          )}
          <button onClick={syncNow} disabled={busy} style={btn('rgba(255,255,255,.15)', '#fff', 'rgba(255,255,255,.4)')}>🔄 बिक्री से मिलाएँ</button>
          {isAdmin && <button onClick={() => navigate('/veh-dashboard')} style={btn('rgba(255,255,255,.15)', '#fff', 'rgba(255,255,255,.4)')}>🏍️ Vehicle Sales</button>}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 12 }}>
          {[['स्टॉक में', summary?.total ?? '…'], ['इस महीने बिकीं', summary?.soldMonth ?? '…'], ['60 दिन से पुरानी', summary?.aged ?? '…']].map(([l, v]) => (
            <div key={l} style={{ background: 'rgba(255,255,255,.14)', borderRadius: 12, padding: '8px 10px' }}>
              <div style={{ fontSize: 11, opacity: .85, fontWeight: 700 }}>{l}</div>
              <div style={{ fontSize: 20, fontWeight: 900 }}>{v}</div>
            </div>
          ))}
        </div>
      </div>

      {msg && <Note color="#166534" bg="#f0fdf4" bd="#bbf7d0" onClose={() => setMsg('')}>{msg}</Note>}
      {err && <Note color="#b91c1c" bg="#fef2f2" bd="#fecaca" onClose={() => setErr('')}>⚠️ {err}</Note>}

      {/* ── 📥 Import की तैयारी ──────────────────────────────────────────── */}
      {imp && parsed && (
        <div style={{ background: '#fff', border: `2px solid ${C.blue}`, borderRadius: 14, padding: 12, marginBottom: 12 }}>
          <div style={{ fontWeight: 900, fontSize: 15 }}>📥 Import से पहले जाँच लें — {imp.fileName}</div>
          {!imp.found && <div style={{ fontSize: 12.5, color: '#b45309', marginTop: 4 }}>⚠️ "Challan" नाम की sheet नहीं मिली — नीचे से सही sheet चुनें।</div>}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
            <label style={{ fontSize: 12.5, fontWeight: 700 }}>Sheet:</label>
            <select value={imp.sheet} onChange={(e) => setImp(s => ({ ...s, sheet: e.target.value, map: undefined }))} style={sel}>
              {imp.sheets.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
            <span style={{ fontSize: 12, color: C.sub }}>शीर्षक पंक्ति: {parsed.hr + 1} · कुल पंक्तियाँ: {parsed.body.length}</span>
          </div>

          <div style={{ fontSize: 12.5, fontWeight: 800, marginTop: 10 }}>कौन सा कॉलम क्या है (अपने-आप पहचाना — ग़लत हो तो बदलें):</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 6, marginTop: 6 }}>
            {FIELDS.map(f => (
              <label key={f.key} style={{ fontSize: 12, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontWeight: 700, color: f.key === 'chassisNo' ? C.red : C.ink }}>{f.label}</span>
                <select value={parsed.map[f.key] ?? ''} onChange={(e) => setMap(f.key, e.target.value)} style={sel}>
                  <option value="">— नहीं है —</option>
                  {parsed.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
                </select>
              </label>
            ))}
          </div>

          <div style={{ fontSize: 12.5, marginTop: 10 }}>
            <b>{importRows.length}</b> गाड़ियाँ मिलीं (जिनमें चेसिस नंबर है)। पहली कुछ:
          </div>
          <div style={{ overflowX: 'auto', marginTop: 6 }}>
            <table style={{ borderCollapse: 'collapse', fontSize: 11.5, minWidth: 560 }}>
              <thead><tr>{['चेसिस', 'इंजन', 'मॉडल', 'Variant', 'रंग', 'चालान', 'तारीख़'].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {importRows.slice(0, 6).map((r, i) => (
                  <tr key={i}>{[r.chassisNo, r.engineNo, r.model, r.variant, r.color, r.challanNo, r.challanDate].map((v, j) => <td key={j} style={td}>{String(v || '—')}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          {(parsed.map.chassisNo === undefined || parsed.map.chassisNo === '') && <div style={{ fontSize: 12.5, color: C.red, marginTop: 6 }}>❗ चेसिस नंबर वाला कॉलम चुनें — उसी से गाड़ी पहचानी जाती है।</div>}

          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <button onClick={doImport} disabled={busy || !importRows.length} style={btn(C.green)}>{busy ? '⏳ डाल रहे हैं…' : `✅ ${importRows.length} गाड़ियाँ स्टॉक में डालें`}</button>
            <button onClick={() => setImp(null)} style={btn('#fff', C.ink, C.line)}>रद्द करें</button>
          </div>
          <div style={{ fontSize: 11.5, color: C.sub, marginTop: 6 }}>वही गाड़ी (चेसिस) पहले से हो तो दोबारा नहीं जुड़ती — सिर्फ़ ब्योरा अपडेट होता है। जो पहले ही बिक चुकी हैं, वे अपने-आप "बिक गईं" में जाएँगी।</div>
        </div>
      )}

      {/* ── मॉडल × रंग ───────────────────────────────────────────────────── */}
      {tab === 'in_stock' && grid.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8, marginBottom: 12 }}>
          {grid.map(g => (
            <button key={g.model} onClick={() => setModel(m => (m === g.model ? '' : g.model))}
              style={{ textAlign: 'left', background: model === g.model ? '#eff6ff' : '#fff', border: `1px solid ${model === g.model ? C.blue : C.line}`, borderRadius: 12, padding: '8px 10px', cursor: 'pointer' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: 13.5 }}>
                <span>{g.model}</span><span style={{ color: C.red }}>{g.total}</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                {g.colors.map(c => <span key={c.color} style={{ fontSize: 11, background: C.soft, border: `1px solid ${C.line}`, borderRadius: 999, padding: '1px 7px' }}>{c.color} · {c.n}</span>)}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* ── टैब + खोज ────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
        {[['in_stock', '🏍️ स्टॉक में'], ['sold', '✅ बिक गईं'], ['all', '📋 सब']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} style={btn(tab === k ? C.red : '#fff', tab === k ? '#fff' : C.ink, tab === k ? C.red : C.line)}>{l}</button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
        <input value={q} onChange={(e) => { setQ(e.target.value); setShow(SHOW_STEP); }} placeholder="चेसिस / इंजन के अंक, मॉडल, रंग, चालान, ग्राहक"
          aria-label="खोजें" style={{ flex: 1, minWidth: 0, border: `1px solid ${C.line}`, borderRadius: 10, padding: '9px 12px', fontSize: 14 }} />
        <select value={model} onChange={(e) => setModel(e.target.value)} style={{ ...sel, maxWidth: 150 }} aria-label="मॉडल">
          <option value="">सारे मॉडल</option>
          {models.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>

      {/* ── सूची ─────────────────────────────────────────────────────────── */}
      {loading ? (
        <div style={{ textAlign: 'center', color: C.sub, padding: 30 }}>⏳ खुल रहा है…</div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', color: C.sub, padding: 30, background: '#fff', borderRadius: 12, border: `1px dashed ${C.line}` }}>
          {rows.length === 0 && tab === 'in_stock'
            ? (isAdmin ? 'अभी स्टॉक ख़ाली है — ऊपर "📥 Challan Excel से Import" दबाएँ।' : 'अभी स्टॉक ख़ाली है — मालिक Challan Excel import करेंगे।')
            : 'इस खोज से कोई गाड़ी नहीं मिली।'}
        </div>
      ) : (
        <>
          <div style={{ fontSize: 12, color: C.sub, marginBottom: 6 }}>{filtered.length} गाड़ियाँ</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {filtered.slice(0, show).map(r => {
              const age = r.status === 'in_stock' ? daysSince(r.challanDate) : null;
              const sold = r.status === 'sold';
              return (
                <div key={r._id} style={{ background: '#fff', border: `1px solid ${C.line}`, borderLeft: `4px solid ${sold ? C.green : age > 60 ? '#f59e0b' : C.red}`, borderRadius: 12, padding: '8px 10px' }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 900, fontSize: 14 }}>{[r.model, r.variant].filter(Boolean).join(' ') || 'गाड़ी'} {r.color && <span style={{ fontWeight: 700, color: C.sub, fontSize: 12.5 }}>· {r.color}</span>}</div>
                      <div style={{ fontSize: 12, color: C.sub, marginTop: 2, wordBreak: 'break-all' }}>
                        चेसिस {r.chassisNo}{r.engineNo ? ` · इंजन ${r.engineNo}` : ''}
                      </div>
                      <div style={{ fontSize: 12, color: C.sub }}>
                        {r.challanNo ? `चालान ${r.challanNo} · ` : ''}{fmt(r.challanDate)}
                        {age !== null && <b style={{ color: age > 60 ? '#b45309' : C.ink }}> · {age} दिन{age > 60 ? ' ⚠️' : ''}</b>}
                      </div>
                      {sold && (
                        <div style={{ fontSize: 12.5, marginTop: 3, color: C.green, fontWeight: 800 }}>
                          ✅ बिक गई{r.soldTo ? ` — ${r.soldTo}` : ''} · {fmt(r.soldAt)} {r.soldBy === 'manual' ? '(हाथ से)' : ''}
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                      {sold && r.customerId && <button onClick={() => navigate(`/customer-profile/${r.customerId}`)} style={{ ...btn('#eff6ff', C.blue, '#bfdbfe'), padding: '5px 9px' }}>👤 ग्राहक</button>}
                      {isAdmin && !sold && <button onClick={() => markSold(r)} style={{ ...btn('#f0fdf4', C.green, '#bbf7d0'), padding: '5px 9px' }}>✅ बिक गई</button>}
                      {isAdmin && sold && <button onClick={() => backToStock(r)} style={{ ...btn('#fff', C.ink, C.line), padding: '5px 9px' }}>↩️ स्टॉक में</button>}
                      {isAdmin && <button onClick={() => remove(r)} aria-label="हटाएँ" style={{ ...btn('#fff', '#b91c1c', '#fecaca'), padding: '5px 9px' }}>🗑️</button>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {filtered.length > show && (
            <button onClick={() => setShow(s => s + SHOW_STEP)} style={{ ...btn('#fff', C.ink, C.line), marginTop: 10, width: '100%', justifyContent: 'center' }}>
              और दिखाएँ ({filtered.length - show})
            </button>
          )}
        </>
      )}
    </div>
  );
}

const sel = { border: `1px solid ${C.line}`, borderRadius: 8, padding: '6px 8px', fontSize: 12.5, background: '#fff', minWidth: 0 };
const th = { textAlign: 'left', borderBottom: `2px solid ${C.line}`, padding: '4px 6px', whiteSpace: 'nowrap' };
const td = { borderBottom: `1px solid ${C.line}`, padding: '4px 6px', whiteSpace: 'nowrap' };

function Note({ children, color, bg, bd, onClose }) {
  return (
    <div style={{ background: bg, border: `1px solid ${bd}`, color, borderRadius: 12, padding: '8px 12px', marginBottom: 10, fontSize: 13, fontWeight: 700, display: 'flex', gap: 8 }}>
      <span style={{ flex: 1 }}>{children}</span>
      <button onClick={onClose} aria-label="बंद करें" style={{ background: 'none', border: 'none', cursor: 'pointer', color, fontWeight: 900 }}>✕</button>
    </div>
  );
}
