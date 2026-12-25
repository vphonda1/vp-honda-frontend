// ════════════════════════════════════════════════════════════════════════════
// StockImportPanel.jsx — गाड़ी स्टॉक: Import से पहले जाँच 🆕 (जगह बदली, नियम वही)
//
// यह पहले VehicleStockPage के अंदर था ("📥 Excel से Import"). अब import सिर्फ़
// "📥 इंपोर्ट केंद्र" से होता है — वहाँ "🔍 कॉलम ख़ुद मिलाएँ" दबाने पर यही खुलता है.
// सब वैसा ही: sheet चुनना/हटाना, गाड़ी-वार ↔ मॉडल-वार बदलना, हर कॉलम हाथ से चुनना
// (phone में याद रहता है), "2.02E+16" वाले चेसिस छोड़ना, Return/Refund/EXCG गिनना,
// कोई और sheet जोड़ना, पहली 5 पंक्तियाँ दिखाना.
// ════════════════════════════════════════════════════════════════════════════
import { b3 } from '../utils/ui3d';      // 🆕 3D बटन
import { useMemo, useState } from 'react';
import { SHEET_KINDS, readSheet, kindOf, findStockSheets, importStockSheets, rs } from '../utils/stockExcel';

const C = { ink: '#0f172a', sub: '#64748b', line: '#e2e8f0', soft: '#f8fafc', red: '#DC0000', navy: '#1e1b4b', blue: '#2563eb', green: '#16a34a', amber: '#b45309' };
const btn = (bg, fg = '#fff', bd) => ({
  ...b3(bg), color: fg, border: `1px solid ${bd || bg}`, borderRadius: 10, padding: '8px 12px',
  fontSize: 12.5, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap',
});
const sel = { border: `1px solid ${C.line}`, borderRadius: 8, padding: '6px 8px', fontSize: 12.5, background: '#fff', minWidth: 0 };
const th = { textAlign: 'left', borderBottom: `2px solid ${C.line}`, padding: '5px 7px', whiteSpace: 'nowrap', background: C.soft };
const td = { borderBottom: `1px solid ${C.line}`, padding: '5px 7px', whiteSpace: 'nowrap' };

/** XLSX + wb पहले से पढ़ी हुई (इंपोर्ट केंद्र से). onDone(संदेश) / onCancel() */
export default function StockImportPanel({ XLSX, wb, fileName, onDone, onCancel }) {
  const [imp, setImp] = useState(() => ({ XLSX, wb, fileName, names: wb.SheetNames, items: findStockSheets(XLSX, wb), maps: {} }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const pre = useMemo(() => imp.items.map((it, i) => readSheet(imp.XLSX, imp.wb, it.sheet, it.kind, imp.maps[i])), [imp]);

  const setMap = (i, field, col) => setImp(x => ({ ...x, maps: { ...x.maps, [i]: { ...(pre?.[i]?.map || {}), [field]: col === '' ? '' : Number(col) } } }));
  const setItem = (i, patch) => setImp(x => ({ ...x, items: x.items.map((it, j) => (j === i ? { ...it, ...patch } : it)), maps: { ...x.maps, [i]: patch.sheet || patch.kind ? undefined : x.maps[i] } }));
  const addItem = (sheet) => sheet && setImp(x => ({ ...x, items: [...x.items, { sheet, kind: kindOf(x.XLSX, x.wb, sheet) || 'stock', use: true }] }));
  const canImport = !!pre && pre.some((p, i) => imp.items[i].use && p?.ok && p.rows.length);

  const doImport = async () => {
    setBusy(true); setErr('');
    try {
      const parts = await importStockSheets(pre, imp.items, imp.fileName);
      onDone?.(parts.length ? '✅ ' + parts.join(' · ') : 'कुछ import नहीं हुआ — कॉलम जाँचें।');
    } catch (x) { setErr(x.message + (x.status === 404 ? ' (Render पर नया backend deploy करें)' : '')); }
    setBusy(false);
  };

  return (
    <div style={{ color: C.ink }}>
      {!imp.items.length && (
        <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', color: C.amber, borderRadius: 12, padding: 10, marginBottom: 10, fontSize: 13, fontWeight: 700 }}>
          "Challan" या "STOCK" नाम की कोई sheet नहीं मिली जिसमें चेसिस या DESCRIPTION+QTY हो — नीचे से sheet चुनें।
        </div>
      )}
      {err && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: 12, padding: 10, marginBottom: 10, fontSize: 13, fontWeight: 700 }}>⚠️ {err}</div>}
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
            <button onClick={onCancel} style={btn('#fff', C.ink, C.line)}>रद्द करें</button>
          </div>
          <div style={{ fontSize: 11.5, color: C.sub, marginTop: 6 }}>वही file दोबारा डालें तो कुछ दोहराया नहीं जाता — पंक्तियाँ/गाड़ियाँ सिर्फ़ अपडेट होती हैं।</div>
        </div>
    </div>
  );
}
