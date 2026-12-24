// ════════════════════════════════════════════════════════════════════════════
// components/EntrySheet.jsx — 📋 चढ़ी हुई ख़रीद, हूबहू Excel की sheet जैसी (Parts / Accessories entry के नीचे) 🆕
// ════════════════════════════════════════════════════════════════════════════
// कॉलम और उनका क्रम वही जो Excel की "Parts" और "AcS_SUR" sheet में है. एक महीना एक बार में आता है (GET /api/entry/stock/sheet), ताकि पन्ना हल्का रहे.
// हर तारीख़ के ऊपर उस दिन का जोड़, नीचे महीने का जोड़. स्टाफ़ को ख़रीद का दाम नहीं दिखता. ऐप वाली पंक्ति दबाने पर मालिक सुधार या हटा सकते हैं.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useMemo, useState } from 'react';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { C, btn, card, chip, fld, rs, fmt } from './EntryKit';

const ML = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'], mon = k => `${ML[+k.slice(5) - 1]} ${k.slice(0, 4)}`, dmy = d => `${d.slice(8)}-${d.slice(5, 7)}-${d.slice(2, 4)}`;
const m2 = v => (v ? Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : '');
/** [शीर्षक, मान, बाएँ सटा?, सिर्फ़ मालिक?, जोड़?] */
const COLS = {
  parts: [['Description', r => r.name, 1], ['HSN Code', r => r.hsn], ['MRP', r => m2(r.mrp)], ['Unit Price', r => m2(r.unit), 0, 1], ['Qty', r => r.qty, 0, 0, 'qty'], ['UoM', r => r.uom], ['Disc %', r => m2(r.disc), 0, 1], ['Disc Amt', r => m2(r.discAmt), 0, 1, 'discAmt'], ['Taxable Amt', r => m2(r.taxable), 0, 1, 'taxable'], ['SGST %', r => m2(r.gstRate / 2), 0, 1], ['Amt', r => m2(r.gst / 2), 0, 1, 'half'], ['CGST %', r => m2(r.gstRate / 2), 0, 1], ['Amt', r => m2(r.gst / 2), 0, 1, 'half'], ['Total Amt', r => m2(r.total), 0, 1, 'total'], ['Date', r => dmy(r.d)]],
  acc: [['Parts name', r => r.name, 1], ['Date', r => dmy(r.d)], ['MRP', r => m2(r.mrp)], ['Disc %', r => m2(r.disc), 0, 1], ['Disc Amt', r => m2(r.discAmt), 0, 1, 'discAmt'], ['Qty', r => r.qty, 0, 0, 'qty'], ['Tax Amt', r => m2(r.taxable), 0, 1, 'taxable'], ['SGST', r => m2(r.gst / 2), 0, 1, 'half'], ['CGST', r => m2(r.gst / 2), 0, 1, 'half'], ['G TOTAL', r => m2(r.total), 0, 1, 'total'], ['Remark', r => r.remark, 1], ['HSN code', r => r.hsn]],
};

export default function EntrySheet({ kind, ver, sups, onBack, onGone }) {
  const [m, setM] = useState(''), [d, setD] = useState(null), [err, setErr] = useState(''), [sup, setSup] = useState(''), [q, setQ] = useState(''), [on, setOn] = useState(''), [busy, setBusy] = useState(false), [n, setN] = useState(60), hi = Object.fromEntries(sups);
  useEffect(() => { let live = true; apiFetch(`/api/entry/stock/sheet?kind=${kind}${m ? `&m=${m}` : ''}`).then(x => { if (live) { setD(x); setErr(''); } }).catch(e => live && setErr(e.message)); return () => { live = false; }; }, [kind, m, ver]);
  useEffect(() => { setN(60); setOn(''); }, [m, sup, q]);
  const own = d?.owner, cols = COLS[kind].filter(c => own || !c[3]), k = q.toUpperCase().replace(/[^A-Z0-9]/g, ''), all = d?.rows || [];
  const rows = useMemo(() => all.filter(r => (!sup || r.sup === sup) && (!q.trim() || (k && `${r.code}${r.name}`.toUpperCase().replace(/[^A-Z0-9]/g, '').includes(k)) || r.name.toUpperCase().includes(q.trim().toUpperCase()) || r.bill === q.trim())), [d, sup, q]);      // eslint-disable-line react-hooks/exhaustive-deps
  const sum = l => l.reduce((t, r) => ({ qty: t.qty + r.qty, discAmt: t.discAmt + (r.discAmt || 0), taxable: t.taxable + (r.taxable || 0), half: t.half + (r.gst || 0) / 2, total: t.total + (r.total || 0) }), { qty: 0, discAmt: 0, taxable: 0, half: 0, total: 0 }), T = sum(rows), days = [...new Set(rows.slice(0, n).map(r => r.d))], names = [...new Set(all.map(r => r.sup))];
  const drop = async (r, back) => { if (!window.confirm(back ? `${r.name} × ${r.qty} को सुधारने के लिए फ़ॉर्म में लाएँ?\nपुरानी entry हटेगी, सुधारकर फिर सेव करें।` : `${fmt(r.d)} की यह entry हटाएँ?\n${r.name} × ${r.qty}\nstock से भी ${r.qty} नग घट जाएँगे।`)) return; setBusy(true); try { await apiPost('/api/entry/stock/undo', { id: r.id }); setOn(''); if (back) onBack(r); else onGone(); } catch (e) { window.alert(e.message); } setBusy(false); };
  const th = { padding: '7px 7px', fontSize: 12, fontWeight: 800, color: '#fff', background: '#1e3a8a', whiteSpace: 'nowrap', textAlign: 'right', borderRight: '1px solid #3b5bab' }, td = { padding: '7px 7px', fontSize: 13, whiteSpace: 'nowrap', textAlign: 'right', borderTop: `1px solid ${C.line}`, borderRight: `1px solid ${C.line}` }, stick = { position: 'sticky', left: 0, zIndex: 1, textAlign: 'left', minWidth: 128, maxWidth: 150, whiteSpace: 'normal', overflowWrap: 'anywhere' }, full = cols.length + 3;
  return (
    <section style={card}>
      <h2 style={{ fontWeight: 900, fontSize: 16, margin: '0 0 2px' }}>📋 चढ़ी हुई entries, Excel जैसी</h2>
      <div style={{ fontSize: 12.5, color: C.sub, marginBottom: 8 }}>नई तारीख़ ऊपर · दाईं तरफ़ सरकाएँ तो बाक़ी कॉलम{own ? ' · ऐप वाली पंक्ति दबाकर सुधारें या हटाएँ' : ''}</div>
      {err && <p role="alert" style={{ color: '#b91c1c', fontSize: 13.5 }}>⚠️ {err}</p>}{!d && !err && <p style={{ fontSize: 13.5, color: C.sub }}>⏳ सूची आ रही है…</p>}
      {d && <>
        <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}><select value={d.m} onChange={e => setM(e.target.value)} aria-label="महीना" style={{ ...fld, marginTop: 0, flex: 1, minWidth: 0 }}>{!d.months.some(x => x.m === d.m) && <option value={d.m}>{mon(d.m)}</option>}{d.months.map(x => <option key={x.m} value={x.m}>{mon(x.m)} · {x.n} entries{own ? ` · ${rs(x.amt)}` : ''}</option>)}</select></div>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔍 इस महीने में Part No या नाम" aria-label="सूची में खोजें" style={{ ...fld, marginTop: 0, marginBottom: 6 }} />
        {names.length > 1 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>{['', ...names].map(x => <button key={x} type="button" aria-pressed={sup === x} onClick={() => setSup(x)} style={{ ...chip(sup === x), padding: '6px 11px' }}>{x ? hi[x] || x : 'सब'}</button>)}</div>}
        {rows.length > 0 && <div style={{ overflowX: 'auto', border: `1px solid ${C.line}`, borderRadius: 10 }}><table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%' }}>
          <thead><tr><th style={{ ...th, ...stick, zIndex: 2 }}>S No · Part Code</th>{cols.map((c, i) => <th key={i} style={{ ...th, textAlign: c[2] ? 'left' : 'right' }}>{c[0]}</th>)}<th style={{ ...th, textAlign: 'left' }}>किसका</th><th style={{ ...th, textAlign: 'left' }}>bill</th></tr></thead>
          {days.map(day => { const l = rows.filter(r => r.d === day), t = sum(l); return (
            <tbody key={day}>
              <tr><td colSpan={full} style={{ background: '#e8eefc', padding: '6px 8px', fontSize: 13, fontWeight: 800, borderTop: `1px solid ${C.line}` }}><span style={{ position: 'sticky', left: 8 }}>{fmt(day)} · {l.length} चीज़ें · {t.qty} नग{own ? ` · ${rs(t.total)}` : ''}</span></td></tr>
              {l.map((r, i) => { const sel = on === r.id, bg = sel ? '#fffbeb' : '#fff', can = own && r.app; return [
                <tr key={r.id} onClick={() => can && setOn(sel ? '' : r.id)} style={{ cursor: can ? 'pointer' : 'default' }}><td style={{ ...td, ...stick, background: bg }}><span style={{ color: C.sub }}>{i + 1}.</span> <b style={{ fontFamily: 'monospace' }}>{r.code || '—'}</b>{r.app && <span style={{ display: 'block', fontSize: 11, fontWeight: 800, color: r.xl ? C.sub : '#166534' }}>ऐप से{r.by ? ` · ${r.by}` : ''}{can ? ' ✏️' : ''}</span>}</td>
                  {cols.map((c, j) => <td key={j} style={{ ...td, background: bg, textAlign: c[2] ? 'left' : 'right', ...(c[2] ? { whiteSpace: 'normal', minWidth: 112, maxWidth: 170, overflowWrap: 'anywhere' } : {}), fontWeight: ['Qty', 'Total Amt', 'G TOTAL'].includes(c[0]) ? 800 : 500 }}>{c[1](r)}</td>)}<td style={{ ...td, background: bg, textAlign: 'left' }}>{hi[r.sup] || r.sup}</td><td style={{ ...td, background: bg, textAlign: 'left' }}>{r.bill}</td></tr>,
                sel && <tr key={`${r.id}x`}><td colSpan={full} style={{ background: '#fffbeb', padding: 8 }}><span style={{ position: 'sticky', left: 8, display: 'inline-flex', gap: 6 }}><button type="button" disabled={busy} onClick={() => drop(r, true)} style={btn(C.navy)}>✏️ सुधारें</button><button type="button" disabled={busy} onClick={() => drop(r)} style={btn('#fff', '#b91c1c', '#fecaca')}>🗑️ हटाएँ</button></span></td></tr>]; })}
            </tbody>); })}
          <tbody><tr>{[<td key="t" style={{ ...td, ...stick, background: C.ink, color: '#fff', fontWeight: 900 }}>कुल ({rows.length})</td>, ...cols.map((c, j) => <td key={j} style={{ ...td, background: C.ink, color: '#fff', fontWeight: 900 }}>{c[4] ? (c[4] === 'qty' ? T.qty : m2(Math.round(T[c[4]] * 100) / 100)) : ''}</td>), <td key="a" colSpan={2} style={{ ...td, background: C.ink }} />]}</tr></tbody>
        </table></div>}
        {!rows.length && <p style={{ fontSize: 13.5, color: C.sub }}>{q || sup ? 'इस खोज में कुछ नहीं मिला।' : 'इस महीने अभी कोई entry नहीं।'}</p>}
        {rows.length > n && <button type="button" onClick={() => setN(n + 150)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginTop: 8 }}>और {rows.length - n} पंक्तियाँ दिखाएँ</button>}
      </>}
    </section>
  );
}
