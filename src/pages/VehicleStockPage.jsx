// ════════════════════════════════════════════════════════════════════════════
// src/pages/VehicleStockPage.jsx — 🆕 🚚 गाड़ी स्टॉक (/vehicle-stock)
// ════════════════════════════════════════════════════════════════════════════
// आपकी Excel (Veh_Details…xlsm) की sheet अपने-आप पहचानी जाती है:
//   🔢 गाड़ी-वार — VP Honda की "Challan_(2)": हर पंक्ति एक गाड़ी (VEHICLE, VARIANT, COLOUR,
//      CHASIS NO / ENGINE NO के आख़िरी अंक, KEY, COST NAME). Yakuza की "STOCK" भी ऐसी ही.
//      जिस गाड़ी के चेसिस/इंजन के आख़िरी अंक किसी बिक्री के पूरे नंबर से मिलें → "बिक गई".
//      COST NAME में Return / Refund / EXCG → "वापस गई" (स्टॉक में नहीं).
//   📜 मॉडल-वार — Yakuza की "Challan": DESCRIPTION + QTY (चेसिस नहीं).
//      स्टॉक = आईं − Vehicle Sales में बिकीं (मॉडल के नाम से मिलान).
//
// कॉलम अपने-आप पहचाने जाते हैं; ग़लत हों तो import से पहले बदलें (phone में याद रहता है).
// xlsx library सिर्फ़ Import दबाने पर download होती है.
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../utils/apiConfig';

const C = { ink: '#0f172a', sub: '#64748b', line: '#e2e8f0', soft: '#f8fafc', red: '#DC0000', navy: '#1e1b4b', blue: '#2563eb', green: '#16a34a', amber: '#b45309' };
const btn = (bg, fg = '#fff', bd) => ({
  background: bg, color: fg, border: `1px solid ${bd || bg}`, borderRadius: 10, padding: '8px 12px',
  fontSize: 12.5, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap',
});
const SHOW_STEP = 50;
const MAP_KEY = 'vpStockColMap';
const rs = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');

// ── Excel कॉलम पहचान — synonym क्रम = प्राथमिकता (GD TOTAL पहले, फिर TOTAL) ─────
const SHEET_KINDS = {
  challan: {
    title: '📜 मॉडल-वार चालान (DESCRIPTION + QTY)',
    sheetRe: /challan|चालान|chln/i,
    fields: [
      { key: 'description', label: 'DESCRIPTION (मॉडल) *', need: true, syn: ['description', 'desc', 'particulars', 'modeldescription', 'itemname', 'item', 'model', 'product', 'vehicle', 'veh'] },
      { key: 'qty',         label: 'QTY (कितनी) *', need: true, syn: ['qty', 'quantity', 'nos', 'units', 'pcs', 'qnty'] },
      { key: 'date',        label: 'तारीख़',       syn: ['date', 'challandate', 'pidate', 'invoicedate', 'billdate', 'dcdate'] },
      { key: 'piNo',        label: 'PI / चालान नंबर', syn: ['pino', 'pinumber', 'challanno', 'invoiceno', 'billno', 'dcno', 'proformano'] },
      { key: 'sNo',         label: 'S NO',         syn: ['sno', 'srno', 'slno', 'serialno', 'sl'] },
      { key: 'unitPrice',   label: 'UNIT PRICE',   syn: ['unitprice', 'rate', 'price', 'unitrate'] },
      { key: 'total',       label: 'कुल रक़म',      syn: ['gdtotal', 'grandtotal', 'totalamount', 'netamount', 'total', 'amount'] },
      { key: 'margin',      label: 'MARGIN',       syn: ['margine', 'margin'] },
    ],
  },
  stock: {
    title: '🔢 गाड़ी-वार (हर गाड़ी का चेसिस / इंजन)',
    sheetRe: /^\s*stock\s*$|स्टॉक|chassis/i,
    fields: [
      { key: 'chassisNo', label: 'चेसिस नंबर *', need: true, syn: ['chasisno', 'chassisno', 'chassis', 'chasis', 'chassisnumber', 'frameno', 'vin', 'vinno'] },
      { key: 'model',     label: 'मॉडल *', need: true, syn: ['vehicle', 'model', 'modelname', 'veh', 'description'] },
      { key: 'engineNo',  label: 'इंजन / मोटर नंबर', syn: ['engineno', 'ingineno', 'motorno', 'engine', 'motor', 'engno'] },
      { key: 'variant',   label: 'Variant',       syn: ['variant', 'varient', 'varit', 'betteryvoltage', 'batteryvoltage'] },
      { key: 'color',     label: 'रंग',           syn: ['colour', 'color', 'clr'] },
      { key: 'keyNo',     label: 'Key नंबर',      syn: ['keyno', 'key'] },
      { key: 'batteryNo', label: 'Battery नंबर',  syn: ['batyno', 'btyno', 'batteryno', 'betterno', 'betteryno', 'battery'] },
      { key: 'challanDate', label: 'चालान / आने की तारीख़', syn: ['date', 'challandate', 'receiveddate'] },
      { key: 'price',     label: 'Ex-Showroom दाम', syn: ['exsh', 'exshowroom', 'price', 'cost'] },
      { key: 'remark',    label: 'टिप्पणी (Return/Refund)', syn: ['costname', 'remark', 'remarks', 'status', 'note', 'notes'] },
    ],
  },
};
const normH = (h) => String(h ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
function autoMap(headers, fields) {
  const n = headers.map(normH);
  const used = new Set();
  const map = {};
  for (const f of fields) {
    let idx = -1;
    for (const s of f.syn) { idx = n.findIndex((h, i) => !used.has(i) && h === s); if (idx >= 0) break; }
    if (idx < 0) for (const s of f.syn) { if (s.length < 5) continue; idx = n.findIndex((h, i) => !used.has(i) && h.includes(s)); if (idx >= 0) break; }
    if (idx >= 0) { map[f.key] = idx; used.add(idx); }
  }
  return map;
}
const cleanCh = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const xlDate = (v) => {
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  if (v instanceof Date && !isNaN(v)) return v.toISOString().slice(0, 10);
  return v ?? '';
};
const fmt = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return isNaN(d) ? iso : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};
const daysSince = (iso) => { const t = Date.parse(iso || ''); return isNaN(t) ? null : Math.floor((Date.now() - t) / 86400000); };

/** एक sheet पढ़ो → header row, कॉलम, पंक्तियाँ */
function readSheet(XLSX, wb, sheet, kind, overrideMap) {
  const ws = wb.Sheets[sheet];
  if (!ws) return null;
  const fields = SHEET_KINDS[kind].fields;
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
  let hr = 0, best = -1;
  for (let i = 0; i < Math.min(aoa.length, 25); i++) {
    const m = autoMap((aoa[i] || []).map(x => String(x ?? '')), fields);
    const score = Object.keys(m).length + fields.filter(f => f.need && m[f.key] !== undefined).length * 2;
    if (score > best) { best = score; hr = i; }
  }
  const headers = (aoa[hr] || []).map((h, i) => String(h ?? '').trim() || `कॉलम ${i + 1}`);
  const sig = `${kind}:` + headers.map(normH).join('|');
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(MAP_KEY) || '{}')[sig] || null; } catch {}
  const map = overrideMap || saved || autoMap(headers, fields);
  const body = aoa.slice(hr + 1).filter(r => r.some(c => String(c ?? '').trim() !== ''));
  const has = (k) => map[k] !== undefined && map[k] !== '';
  const get = (r, k) => (has(k) ? r[map[k]] : '');

  let rows = [], bad = 0;
  if (kind === 'challan') {
    rows = body.map(r => ({
      date: xlDate(get(r, 'date')), piNo: String(get(r, 'piNo') ?? '').trim(), sNo: String(get(r, 'sNo') ?? '').trim(),
      description: get(r, 'description') instanceof Date ? '' : String(get(r, 'description') ?? '').trim(),
      qty: Number(get(r, 'qty')) || 0, unitPrice: get(r, 'unitPrice'), total: get(r, 'total'), margin: get(r, 'margin'),
    })).filter(r => /[A-Za-z\u0900-\u097F]{2,}/.test(r.description) && !/^(total|grand|month|कुल)\b/i.test(r.description)
      && r.qty > 0 && (r.date || r.piNo));
  } else {
    rows = body.map(r => {
      const raw = get(r, 'chassisNo');
      // Excel ने लंबा अंक-वाला चेसिस "2.0251E+16" बना दिया तो असली नंबर खो चुका
      const broken = typeof raw === 'number' && raw > 1e15;
      if (broken) bad++;
      return {
        chassisNo: broken ? '' : String(raw ?? '').trim(), engineNo: String(get(r, 'engineNo') ?? '').trim(),
        model: String(get(r, 'model') ?? '').trim(), variant: String(get(r, 'variant') ?? '').trim(),
        color: String(get(r, 'color') ?? '').trim(), keyNo: String(get(r, 'keyNo') ?? '').trim(),
        batteryNo: String(get(r, 'batteryNo') ?? '').trim(), challanDate: xlDate(get(r, 'challanDate')),
        price: get(r, 'price'), remark: String(get(r, 'remark') ?? '').trim(),
      };
    }).filter(r => cleanCh(r.chassisNo).length >= 5 && /[A-Za-z]/.test(r.model));   // मॉडल न हो = महीने का जोड़
  }
  return { sheet, kind, headers, hr, map, sig, rows, bad, ok: fields.filter(f => f.need).every(f => has(f.key)) };
}

/** sheet किस तरह की है? चेसिस + मॉडल वाले कॉलम → गाड़ी-वार; DESCRIPTION + QTY → मॉडल-वार */
function kindOf(XLSX, wb, sheet) {
  const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, raw: true, defval: '' }).slice(0, 25);
  for (const row of aoa) {
    const h = (row || []).map(x => String(x ?? ''));
    const st = autoMap(h, SHEET_KINDS.stock.fields);
    if (st.chassisNo !== undefined && st.model !== undefined) return 'stock';
  }
  for (const row of aoa) {
    const ch = autoMap((row || []).map(x => String(x ?? '')), SHEET_KINDS.challan.fields);
    if (ch.description !== undefined && ch.qty !== undefined) return 'challan';
  }
  return '';
}

// ════════════════════════════════════════════════════════════════════════════
export default function VehicleStockPage({ user }) {
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const fileRef = useRef(null);

  const [view, setView] = useState('models');           // models | chassis | challans
  const [ms, setMs] = useState(null);                    // /models
  const [chassis, setChassis] = useState([]);
  const [chStatus, setChStatus] = useState('in_stock');
  const [challans, setChallans] = useState([]);
  const [openModel, setOpenModel] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [q, setQ] = useState('');
  const [show, setShow] = useState(SHOW_STEP);
  const [imp, setImp] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadModels = useCallback(async () => {
    try { setMs(await apiFetch('/api/vehicle-stock/models')); } catch (e) { setErr(e.message); }
  }, []);
  const loadChassis = useCallback(async (st) => {
    try { const l = await apiFetch(`/api/vehicle-stock?status=${st}`); setChassis(Array.isArray(l) ? l : []); } catch (e) { setErr(e.message); }
  }, []);
  const loadChallans = useCallback(async () => {
    try { const l = await apiFetch('/api/vehicle-stock/challans'); setChallans(Array.isArray(l) ? l : []); } catch (e) { setErr(e.message); }
  }, []);

  const reload = useCallback(async () => {
    setLoading(true); setErr('');
    await Promise.all([loadModels(), view === 'chassis' ? loadChassis(chStatus) : null, view === 'challans' ? loadChallans() : null]);
    setLoading(false);
  }, [view, chStatus, loadModels, loadChassis, loadChallans]);
  useEffect(() => { reload(); setShow(SHOW_STEP); }, [view, chStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  // मॉडल खोलने पर उसकी चालान-पंक्तियाँ और चेसिस
  const [modelDetail, setModelDetail] = useState({ lines: [], cars: [] });
  useEffect(() => {
    if (!openModel) return;
    let alive = true;
    setModelDetail({ lines: [], cars: [] });
    const k = encodeURIComponent(openModel);
    Promise.all([
      apiFetch(`/api/vehicle-stock/challans?modelKey=${k}`).catch(() => []),
      apiFetch(`/api/vehicle-stock?status=in_stock&modelKey=${k}`).catch(() => []),
    ]).then(([lines, cars]) => { if (alive) setModelDetail({ lines: lines || [], cars: cars || [] }); });
    return () => { alive = false; };
  }, [openModel]);

  // ════════════════════════════════════════════════════════════════════════
  // 📥 Excel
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
      // "Challan", "Challan_(2)", "STOCK" जैसे नाम वाली sheets — कौन सी किस तरह की, कॉलम देखकर
      const items = names.filter(n => /challan|chln|चालान|stock|स्टॉक/i.test(n))
        .map(n => ({ sheet: n, kind: kindOf(XLSX, wb, n) })).filter(x => x.kind)
        .map(x => ({ ...x, use: true }));
      if (!items.length) throw new Error('"Challan" या "STOCK" नाम की कोई sheet नहीं मिली जिसमें चेसिस या DESCRIPTION+QTY हो — नीचे से sheet चुनें।');
      setImp({ XLSX, wb, fileName: file.name, names, items, maps: {} });
    } catch (x) { setErr('Excel नहीं खुली: ' + x.message); }
    setBusy(false);
  };

  const pre = useMemo(() => {
    if (!imp) return null;
    return imp.items.map((it, i) => readSheet(imp.XLSX, imp.wb, it.sheet, it.kind, imp.maps[i]));
  }, [imp]);

  const setMap = (i, field, col) => setImp(x => ({ ...x, maps: { ...x.maps, [i]: { ...(pre?.[i]?.map || {}), [field]: col === '' ? '' : Number(col) } } }));
  const setItem = (i, patch) => setImp(x => ({ ...x, items: x.items.map((it, j) => (j === i ? { ...it, ...patch } : it)), maps: { ...x.maps, [i]: patch.sheet || patch.kind ? undefined : x.maps[i] } }));
  const addItem = (sheet) => sheet && setImp(x => ({ ...x, items: [...x.items, { sheet, kind: kindOf(x.XLSX, x.wb, sheet) || 'stock', use: true }] }));
  const canImport = !!pre && pre.some((p, i) => imp.items[i].use && p?.ok && p.rows.length);

  const doImport = async () => {
    setBusy(true); setErr('');
    try {
      const remember = (p) => { try { const a = JSON.parse(localStorage.getItem(MAP_KEY) || '{}'); a[p.sig] = p.map; localStorage.setItem(MAP_KEY, JSON.stringify(a)); } catch {} };
      const parts = [];
      for (let k = 0; k < pre.length; k++) {
        const p = pre[k];
        if (!imp.items[k].use || !p?.ok || !p.rows.length) continue;
        remember(p);
        if (p.kind === 'challan') {
          const r = await apiFetch('/api/vehicle-stock/challan/import', { method: 'POST', body: JSON.stringify({ rows: p.rows, fileName: imp.fileName }) });
          parts.push(`📜 ${p.sheet}: ${r.added} नई पंक्तियाँ, ${r.updated} अपडेट`);
        } else {
          let added = 0, updated = 0, soldNow = 0, returned = 0, last = null;
          for (let i = 0; i < p.rows.length; i += 400) {
            last = await apiFetch('/api/vehicle-stock/import', { method: 'POST', body: JSON.stringify({ rows: p.rows.slice(i, i + 400), fileName: imp.fileName }) });
            added += last.added || 0; updated += last.updated || 0; soldNow += last.soldNow || 0; returned += last.returned || 0;
          }
          parts.push(`🔢 ${p.sheet}: ${added} नई, ${updated} अपडेट · ${soldNow} बिक चुकी (Vehicle Sales से मिलीं)${returned ? ` · ${returned} वापस गईं` : ''} → स्टॉक में ${last?.total ?? '—'}`);
        }
      }
      setImp(null);
      setMsg(parts.length ? '✅ ' + parts.join(' · ') : 'कुछ import नहीं हुआ — कॉलम जाँचें।');
      await reload();
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  const syncNow = async () => {
    setBusy(true); setErr('');
    try {
      const r = await apiFetch('/api/vehicle-stock/sync', { method: 'POST' });
      setMsg(`🔄 बिक्री से मिलान हुआ${r.sold ? ` — ${r.sold} चेसिस "बिक गईं" में` : ''}${r.back ? ` · ${r.back} की बिक्री रद्द मिली, वापस स्टॉक में` : ''}।`);
      await reload();
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  // ── चेसिस-वार: हाथ से (सिर्फ़ मालिक) ─────────────────────────────────────────
  const markSold = async (r) => {
    const name = window.prompt(`${r.model || 'गाड़ी'} (चेसिस …${r.chassisNo.slice(-5)}) किसे बेची? ग्राहक का नाम:`);
    if (name === null) return;
    try { await apiFetch(`/api/vehicle-stock/${r._id}`, { method: 'PATCH', body: JSON.stringify({ status: 'sold', soldTo: name }) }); reload(); }
    catch (x) { setErr(x.message); }
  };
  const backToStock = async (r) => {
    if (!window.confirm(`${r.model || 'गाड़ी'} (…${r.chassisNo.slice(-5)}) वापस स्टॉक में डालें?${r.soldBy === 'auto' ? '\n⚠️ इसका ग्राहक Vehicle Sales में है — अगले मिलान में यह फिर "बिक गई" हो जाएगी।' : ''}`)) return;
    try { await apiFetch(`/api/vehicle-stock/${r._id}`, { method: 'PATCH', body: JSON.stringify({ status: 'in_stock' }) }); reload(); }
    catch (x) { setErr(x.message); }
  };
  const removeCar = async (r) => {
    if (!window.confirm(`चेसिस ${r.chassisNo} का record पूरी तरह हटाएँ?`)) return;
    try { await apiFetch(`/api/vehicle-stock/${r._id}`, { method: 'DELETE' }); reload(); } catch (x) { setErr(x.message); }
  };
  const removeLine = async (l) => {
    if (!window.confirm(`चालान की यह पंक्ति हटाएँ?\n${l.description} × ${l.qty}\n(स्टॉक की गिनती ${l.qty} घट जाएगी)`)) return;
    try { await apiFetch(`/api/vehicle-stock/challan/${l._id}`, { method: 'DELETE' }); reload(); } catch (x) { setErr(x.message); }
  };

  // ── खोज ──────────────────────────────────────────────────────────────────
  const s = q.trim().toLowerCase(), sc = cleanCh(q);
  const fModels = (ms?.models || []).filter(m => !s || m.model.toLowerCase().includes(s) || m.variants.some(v => v.toLowerCase().includes(s)));
  const fCars = chassis.filter(r => !s || (sc.length >= 3 && (r.chassisNo.includes(sc) || (r.engineNo || '').includes(sc)))
    || [r.model, r.variant, r.color, r.soldTo].some(x => String(x || '').toLowerCase().includes(s)));
  const fLines = challans.filter(l => !s || [l.description, l.piNo, l.model].some(x => String(x || '').toLowerCase().includes(s)));
  const T = ms?.totals;

  // ════════════════════════════════════════════════════════════════════════
  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '14px 12px 28px', color: C.ink }}>
      {/* ── सिर ─────────────────────────────────────────────────────────── */}
      <div style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.red})`, color: '#fff', borderRadius: 16, padding: 14, marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 180 }}>
            <div style={{ fontSize: 18, fontWeight: 900 }}>🚚 गाड़ी स्टॉक</div>
            <div style={{ fontSize: 12, opacity: .85 }}>{ms?.mode === 'qty' ? 'Challan में आईं − Vehicle Sales में बिकीं' : 'Challan की गाड़ियाँ — चेसिस/इंजन के आख़िरी अंक बिक्री से मिलते ही हटती हैं'}</div>
          </div>
          {isAdmin && (
            <>
              <input ref={fileRef} type="file" accept=".xlsx,.xls,.xlsm" onChange={onFile} style={{ display: 'none' }} />
              <button onClick={() => fileRef.current?.click()} disabled={busy} style={btn('#facc15', C.ink)}>📥 Excel से Import</button>
            </>
          )}
          <button onClick={syncNow} disabled={busy} style={btn('rgba(255,255,255,.15)', '#fff', 'rgba(255,255,255,.4)')}>🔄 बिक्री से मिलाएँ</button>
          {isAdmin && <button onClick={() => navigate('/veh-dashboard')} style={btn('rgba(255,255,255,.15)', '#fff', 'rgba(255,255,255,.4)')}>🏍️ Vehicle Sales</button>}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 12 }}>
          {[['स्टॉक में', T?.inStock], ['कुल आईं', T?.received], ['कुल बिकीं', T?.sold]].map(([l, v]) => (
            <div key={l} style={{ background: 'rgba(255,255,255,.14)', borderRadius: 12, padding: '8px 10px' }}>
              <div style={{ fontSize: 11, opacity: .85, fontWeight: 700 }}>{l}</div>
              <div style={{ fontSize: 20, fontWeight: 900 }}>{v ?? '…'}</div>
            </div>
          ))}
        </div>
        {ms?.start && <div style={{ fontSize: 11, opacity: .8, marginTop: 6 }}>पहला चालान {fmt(ms.start)}{ms.mode === 'qty' ? ' — उससे पहले की बिक्री नहीं गिनी जाती' : ''}{ms.returned ? ` · ${ms.returned} गाड़ियाँ कंपनी को वापस (Return/Refund/EXCG)` : ''}</div>}
      </div>

      {msg && <Note color="#166534" bg="#f0fdf4" bd="#bbf7d0" onClose={() => setMsg('')}>{msg}</Note>}
      {err && <Note color="#b91c1c" bg="#fef2f2" bd="#fecaca" onClose={() => setErr('')}>⚠️ {err}</Note>}
      {ms?.mode === 'chassis' && T && (
        <div style={{ fontSize: 12, color: C.sub, margin: '-4px 2px 10px' }}>
          ℹ️ Challan में चेसिस/इंजन के सिर्फ़ आख़िरी अंक होते हैं (जैसे W-314469) — Vehicle Sales के पूरे नंबर (ME4JK…W314469) के आख़िरी 6 अंकों से मिलाया जाता है।
        </div>
      )}

      {/* ── 📥 Import से पहले जाँच ───────────────────────────────────────── */}
      {imp && pre && (
        <div style={{ background: '#fff', border: `2px solid ${C.blue}`, borderRadius: 14, padding: 12, marginBottom: 12 }}>
          <div style={{ fontWeight: 900, fontSize: 15 }}>📥 Import से पहले जाँच लें — {imp.fileName}</div>
          {imp.items.map((it, idx) => {
            const K = SHEET_KINDS[it.kind];
            const p = pre[idx];
            const isStock = it.kind === 'stock';
            return (
              <div key={idx} style={{ borderTop: `1px dashed ${C.line}`, marginTop: 10, paddingTop: 10, opacity: it.use ? 1 : .55 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <input type="checkbox" checked={it.use} onChange={(e) => setItem(idx, { use: e.target.checked })} aria-label={`${it.sheet} डालें`} />
                  <b style={{ fontSize: 13.5 }}>{it.sheet}</b>
                  <select value={it.kind} onChange={(e) => setItem(idx, { kind: e.target.value })} style={sel} aria-label="sheet की तरह">
                    <option value="stock">{SHEET_KINDS.stock.title}</option>
                    <option value="challan">{SHEET_KINDS.challan.title}</option>
                  </select>
                </div>
                {p && (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 6, marginTop: 8 }}>
                      {K.fields.map(f => (
                        <label key={f.key} style={{ fontSize: 11.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <span style={{ fontWeight: 700, color: f.need ? C.red : C.ink }}>{f.label}</span>
                          <select value={p.map[f.key] ?? ''} onChange={(e) => setMap(idx, f.key, e.target.value)} style={sel}>
                            <option value="">— नहीं है —</option>
                            {p.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
                          </select>
                        </label>
                      ))}
                    </div>
                    <div style={{ fontSize: 12.5, marginTop: 8 }}>
                      {p.ok ? <><b>{p.rows.length}</b> {isStock ? 'गाड़ियाँ मिलीं' : `पंक्तियाँ · कुल ${p.rows.reduce((t, r) => t + r.qty, 0)} गाड़ियाँ`}{isStock && p.rows.some(r => /return|refund|excg|exchange/i.test(r.remark)) ? ` (इनमें ${p.rows.filter(r => /return|refund|excg|exchange/i.test(r.remark)).length} Return/Refund/EXCG — "वापस गईं" में)` : ''} · शीर्षक पंक्ति {p.hr + 1}; महीने के जोड़/सारांश वाली पंक्तियाँ छोड़ दीं</>
                        : <span style={{ color: C.red }}>❗ लाल वाले ज़रूरी कॉलम चुनें।</span>}
                    </div>
                    {p.bad > 0 && <div style={{ fontSize: 12, color: C.amber, marginTop: 3 }}>⚠️ {p.bad} गाड़ियों का चेसिस Excel ने "2.02E+16" जैसा नंबर बना दिया — असली नंबर खो चुका, इन्हें छोड़ा।</div>}
                    {p.ok && p.rows.length > 0 && (
                      <div style={{ overflowX: 'auto', marginTop: 6 }}>
                        <table style={{ borderCollapse: 'collapse', fontSize: 11.5, minWidth: 480 }}>
                          <thead><tr>{(isStock ? ['तारीख़', 'मॉडल', 'रंग', 'चेसिस', 'इंजन', 'टिप्पणी'] : ['तारीख़', 'PI', 'DESCRIPTION', 'QTY', 'कुल']).map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
                          <tbody>
                            {p.rows.slice(0, 5).map((r, i) => (
                              <tr key={i}>{(isStock ? [r.challanDate, `${r.model} ${r.variant}`, r.color, r.chassisNo, r.engineNo, r.remark] : [r.date, r.piNo, r.description, r.qty, r.total ? rs(r.total) : '']).map((v, j) => <td key={j} style={td}>{String(v || '—')}</td>)}</tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
          <div style={{ marginTop: 10, fontSize: 12.5 }}>
            <label>➕ कोई और sheet:&nbsp;
              <select value="" onChange={(e) => addItem(e.target.value)} style={sel}>
                <option value="">चुनें…</option>
                {imp.names.filter(n => !imp.items.some(it => it.sheet === n)).map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <button onClick={doImport} disabled={busy || !canImport} style={btn(C.green)}>
              {busy ? '⏳ डाल रहे हैं…' : '✅ स्टॉक में डालें'}
            </button>
            <button onClick={() => setImp(null)} style={btn('#fff', C.ink, C.line)}>रद्द करें</button>
          </div>
          <div style={{ fontSize: 11.5, color: C.sub, marginTop: 6 }}>वही file दोबारा डालें तो कुछ दोहराया नहीं जाता — पंक्तियाँ/गाड़ियाँ सिर्फ़ अपडेट होती हैं।</div>
        </div>
      )}

      {/* ── टैब + खोज ────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
        {[['models', '📦 मॉडल-वार'], ['chassis', '🔢 गाड़ी-वार'], ...(ms?.mode === 'qty' ? [['challans', '📜 चालान']] : [])].map(([k, l]) => (
          <button key={k} onClick={() => { setView(k); setOpenModel(''); }} style={btn(view === k ? C.red : '#fff', view === k ? '#fff' : C.ink, view === k ? C.red : C.line)}>{l}</button>
        ))}
      </div>
      <input value={q} onChange={(e) => { setQ(e.target.value); setShow(SHOW_STEP); }}
        placeholder={view === 'chassis' ? 'चेसिस / मोटर के अंक, मॉडल, रंग, ग्राहक' : 'मॉडल, PI नंबर'} aria-label="खोजें"
        style={{ width: '100%', boxSizing: 'border-box', border: `1px solid ${C.line}`, borderRadius: 10, padding: '9px 12px', fontSize: 14, marginBottom: 10 }} />

      {loading ? (
        <div style={{ textAlign: 'center', color: C.sub, padding: 30 }}>⏳ खुल रहा है…</div>
      ) : view === 'models' ? (
        <>
          {!ms?.hasChallan && <Empty>{isAdmin ? 'अभी कोई चालान नहीं — ऊपर "📥 Excel से Import" दबाकर अपनी Veh Details Excel चुनें।' : 'अभी कोई चालान नहीं — मालिक Excel import करेंगे।'}</Empty>}
          {ms?.unmatchedSales?.length > 0 && (
            <Note color={C.amber} bg="#fffbeb" bd="#fde68a">
              ℹ️ इन मॉडलों की बिक्री किसी चालान से नहीं मिली (गिनती में नहीं): {ms.unmatchedSales.map(u => `${u.model} (${u.n})`).join(', ')}
            </Note>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {fModels.map(m => {
              const open = openModel === m.modelKey;
              return (
                <div key={m.modelKey} style={{ background: '#fff', border: `1px solid ${open ? C.blue : C.line}`, borderRadius: 12, overflow: 'hidden' }}>
                  <button onClick={() => setOpenModel(open ? '' : m.modelKey)} style={{ display: 'flex', width: '100%', textAlign: 'left', gap: 10, alignItems: 'center', background: 'none', border: 'none', padding: '10px 12px', cursor: 'pointer' }}>
                    <div style={{ width: 52, height: 52, borderRadius: 12, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                      background: m.inStock ? '#fef2f2' : '#f1f5f9', color: m.inStock ? C.red : C.sub }}>
                      <span style={{ fontSize: 20, fontWeight: 900, lineHeight: 1 }}>{m.inStock}</span>
                      <span style={{ fontSize: 9.5, fontWeight: 800 }}>स्टॉक</span>
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 900, fontSize: 14.5, color: C.ink }}>{m.model}</div>
                      <div style={{ fontSize: 12, color: C.sub }}>आईं {m.received} · बिकीं {m.sold}{m.returned ? ` · वापस ${m.returned}` : ''}{m.variants.length ? ` · ${m.variants.slice(0, 4).join(', ')}` : ''}</div>
                      <div style={{ fontSize: 11.5, color: m.ageDays > 60 && m.inStock ? C.amber : C.sub }}>
                        आख़िरी चालान {fmt(m.lastDate)}{m.ageDays !== null && m.inStock ? ` · ${ms?.mode === 'qty' ? '' : 'सबसे पुरानी '}${m.ageDays} दिन${m.ageDays > 60 ? ' ⚠️' : ''}` : ''}
                      </div>
                      {m.colors.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 3 }}>
                          {m.colors.map(c => <span key={c.color} style={chipS}>{c.color} · {c.n}</span>)}
                        </div>
                      )}
                      {m.over > 0 && <div style={{ fontSize: 11.5, color: C.red, fontWeight: 800 }}>⚠️ {m.over} बिक्री चालान से ज़्यादा — कोई चालान छूटा है?</div>}
                    </div>
                    <span style={{ color: C.sub }}>{open ? '▲' : '▼'}</span>
                  </button>
                  {open && (
                    <div style={{ borderTop: `1px solid ${C.line}`, padding: '8px 12px', background: C.soft }}>
                      {modelDetail.lines.length > 0 && <div style={{ fontWeight: 800, fontSize: 12.5 }}>📜 चालान</div>}
                      {modelDetail.lines.map(l => (
                        <div key={l._id} style={{ fontSize: 12, display: 'flex', gap: 8, padding: '3px 0' }}>
                          <span style={{ minWidth: 86 }}>{fmt(l.date)}</span><span style={{ flex: 1 }}>{l.description}{l.piNo ? ` · PI ${l.piNo}` : ''}</span><b>× {l.qty}</b>
                        </div>
                      ))}
                      {(() => {
                        const cars = modelDetail.cars;
                        return cars.length > 0 && (
                          <>
                            <div style={{ fontWeight: 800, fontSize: 12.5, marginTop: modelDetail.lines.length ? 6 : 0 }}>🔢 स्टॉक में ये गाड़ियाँ</div>
                            {cars.map(c => <div key={c._id} style={{ fontSize: 12, padding: '2px 0', wordBreak: 'break-all' }}>{[c.variant, c.color].filter(Boolean).join(' · ') || '—'} · चेसिस {c.chassisNo}{c.engineNo ? ` · इंजन ${c.engineNo}` : ''}{c.challanDate ? ` · ${fmt(c.challanDate)}` : ''}</div>)}
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : view === 'chassis' ? (
        <>
          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            {[['in_stock', 'स्टॉक में'], ['sold', 'बिक गईं'], ['returned', 'वापस गईं'], ['all', 'सब']].map(([k, l]) => (
              <button key={k} onClick={() => setChStatus(k)} style={{ ...btn(chStatus === k ? C.blue : '#fff', chStatus === k ? '#fff' : C.ink, chStatus === k ? C.blue : C.line), padding: '5px 10px' }}>{l}</button>
            ))}
          </div>
          {fCars.length === 0 ? <Empty>{chassis.length ? 'इस खोज से कोई गाड़ी नहीं मिली।' : 'चेसिस-वार ब्योरा नहीं — Excel की "STOCK" sheet import करें (ज़रूरी नहीं)।'}</Empty> : (
            <>
              <div style={{ fontSize: 12, color: C.sub, marginBottom: 6 }}>{fCars.length} गाड़ियाँ</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {fCars.slice(0, show).map(r => {
                  const sold = r.status === 'sold';
                  const age = sold ? null : daysSince(r.challanDate);
                  return (
                    <div key={r._id} style={{ background: '#fff', border: `1px solid ${C.line}`, borderLeft: `4px solid ${sold ? C.green : r.status === 'returned' ? C.amber : C.red}`, borderRadius: 12, padding: '8px 10px', display: 'flex', gap: 8 }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 900, fontSize: 14 }}>{[r.model, r.variant].filter(Boolean).join(' ') || 'गाड़ी'} {r.color && <span style={{ fontWeight: 700, color: C.sub, fontSize: 12.5 }}>· {r.color}</span>}</div>
                        <div style={{ fontSize: 12, color: C.sub, wordBreak: 'break-all' }}>चेसिस {r.chassisNo}{r.engineNo ? ` · इंजन ${r.engineNo}` : ''}{r.keyNo ? ` · Key ${r.keyNo}` : ''}{r.challanDate ? ` · चालान ${fmt(r.challanDate)}` : ''}</div>
                        {r.status === 'returned' && <div style={{ fontSize: 12.5, color: C.amber, fontWeight: 800 }}>↩️ कंपनी को वापस{r.notes ? ` — ${r.notes}` : ''}</div>}
                        {age !== null && <div style={{ fontSize: 12, color: age > 60 ? C.amber : C.sub }}>{age} दिन से स्टॉक में{age > 60 ? ' ⚠️' : ''}</div>}
                        {sold && <div style={{ fontSize: 12.5, color: C.green, fontWeight: 800 }}>✅ बिक गई{r.soldTo ? ` — ${r.soldTo}` : ''} · {fmt(r.soldAt)} {r.soldBy === 'manual' ? '(हाथ से)' : ''}</div>}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                        {sold && r.customerId && <button onClick={() => navigate(`/customer-profile/${r.customerId}`)} style={{ ...btn('#eff6ff', C.blue, '#bfdbfe'), padding: '5px 9px' }}>👤 ग्राहक</button>}
                        {isAdmin && r.status === 'in_stock' && <button onClick={() => markSold(r)} style={{ ...btn('#f0fdf4', C.green, '#bbf7d0'), padding: '5px 9px' }}>✅ बिक गई</button>}
                        {isAdmin && sold && <button onClick={() => backToStock(r)} style={{ ...btn('#fff', C.ink, C.line), padding: '5px 9px' }}>↩️ स्टॉक में</button>}
                        {isAdmin && <button onClick={() => removeCar(r)} aria-label="हटाएँ" style={{ ...btn('#fff', '#b91c1c', '#fecaca'), padding: '5px 9px' }}>🗑️</button>}
                      </div>
                    </div>
                  );
                })}
              </div>
              {fCars.length > show && <button onClick={() => setShow(x => x + SHOW_STEP)} style={{ ...btn('#fff', C.ink, C.line), marginTop: 10, width: '100%', justifyContent: 'center' }}>और दिखाएँ ({fCars.length - show})</button>}
            </>
          )}
        </>
      ) : (
        fLines.length === 0 ? <Empty>कोई चालान नहीं।</Empty> : (
          <div style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 12, overflowX: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 12.5, minWidth: 520 }}>
              <thead><tr>{['तारीख़', 'PI', 'DESCRIPTION', 'मॉडल', 'QTY', 'कुल', ''].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {fLines.slice(0, show).map(l => (
                  <tr key={l._id}>
                    <td style={td}>{fmt(l.date)}</td><td style={td}>{l.piNo || '—'}</td>
                    <td style={{ ...td, whiteSpace: 'normal' }}>{l.description}</td><td style={td}><b>{l.model}</b>{l.variant ? ` · ${l.variant}` : ''}</td>
                    <td style={td}><b>{l.qty}</b></td><td style={td}>{l.total ? rs(l.total) : '—'}</td>
                    <td style={td}>{isAdmin && <button onClick={() => removeLine(l)} aria-label="पंक्ति हटाएँ" style={{ background: 'none', border: 'none', cursor: 'pointer' }}>🗑️</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {fLines.length > show && <button onClick={() => setShow(x => x + SHOW_STEP)} style={{ ...btn('#fff', C.ink, C.line), margin: 8 }}>और दिखाएँ ({fLines.length - show})</button>}
          </div>
        )
      )}
    </div>
  );
}

const sel = { border: `1px solid ${C.line}`, borderRadius: 8, padding: '6px 8px', fontSize: 12.5, background: '#fff', minWidth: 0 };
const th = { textAlign: 'left', borderBottom: `2px solid ${C.line}`, padding: '5px 7px', whiteSpace: 'nowrap', background: C.soft };
const td = { borderBottom: `1px solid ${C.line}`, padding: '5px 7px', whiteSpace: 'nowrap' };
const chipS = { fontSize: 11, background: C.soft, border: `1px solid ${C.line}`, borderRadius: 999, padding: '1px 7px' };

const Empty = ({ children }) => (
  <div style={{ textAlign: 'center', color: C.sub, padding: 26, background: '#fff', borderRadius: 12, border: `1px dashed ${C.line}`, marginBottom: 10 }}>{children}</div>
);
function Note({ children, color, bg, bd, onClose }) {
  return (
    <div style={{ background: bg, border: `1px solid ${bd}`, color, borderRadius: 12, padding: '8px 12px', marginBottom: 10, fontSize: 13, fontWeight: 700, display: 'flex', gap: 8 }}>
      <span style={{ flex: 1 }}>{children}</span>
      {onClose && <button onClick={onClose} aria-label="बंद करें" style={{ background: 'none', border: 'none', cursor: 'pointer', color, fontWeight: 900 }}>✕</button>}
    </div>
  );
}
