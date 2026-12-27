// ════════════════════════════════════════════════════════════════════════════
// src/components/ExpenseBook.jsx — 🆕 🧾 महीने का ख़र्च, मद-वार (सैलरी पेज का "ख़र्च" टैब)
// ════════════════════════════════════════════════════════════════════════════
// किराया   = सैलरी खाते के "किराया" से (उस महीने का बना) — यहाँ दोबारा नहीं भरना
// बाक़ी सब = /api/expenses (बिजली बिल, मेंटेनेंस, पानी…), जिस महीने का है उसी में
// ════════════════════════════════════════════════════════════════════════════
import { b3, cardLook, fldLook } from '../utils/ui3d';      // 🆕 3D बटन
import { lazy, Suspense, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../utils/apiConfig';
import { fmtMonth, fmtFull, nextMonth, rs } from '../utils/salaryLedger';
import { esc, inr, openPrint, header } from '../utils/salaryPrint';
import { EXPENSE_CATS, SHOP_PLACE, expLabel, sumBy } from '../utils/expenseCats';

const C = { ink: '#0f172a', sub: '#64748b', line: '#e2e8f0', soft: '#f8fafc', red: '#DC0000', green: '#16a34a', blue: '#2563eb', navy: '#1e1b4b' };
const btn = (bg, fg = '#fff', bd) => ({ ...b3(bg), color: fg, border: `1px solid ${bd || bg}`, borderRadius: 10, padding: '9px 12px', fontSize: 13, fontWeight: 800, cursor: 'pointer' });
const fld = { ...fldLook, padding: '9px 10px', fontSize: 15, color: C.ink, boxSizing: 'border-box', width: '100%', marginTop: 3 };
const card = { ...cardLook, padding: 12, marginBottom: 10 };
const prev = mk => { const [y, m] = mk.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
const lb = { fontSize: 13, fontWeight: 800, display: 'block' };

const CostBook = lazy(() => import('./CostBook'));      // 🆕 Excel की तीनों sheet

export async function sendExpense(method, body, id = '') {
  const r = await fetch(api(`/api/expenses${id ? `/${id}` : ''}`), { method, headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `सेव नहीं हुआ (${r.status})`);
  return d;
}

/** ➕ / ✏️ ख़र्च का form — run(fn) सैलरी पेज का (सेव → ताज़ा → बंद) */
export function ExpenseForm({ init = {}, places, today, busy, run }) {
  const [f, setF] = useState({ category: 'electricity', label: '', place: places[0] || SHOP_PLACE, amount: '', date: today, month: today.slice(0, 7), mode: 'CASH', billNo: '', notes: '', ...init });
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const all = [...new Set([...places, SHOP_PLACE, f.place].filter(Boolean))];
  const months = (() => { const o = []; let mk = nextMonth(today.slice(0, 7)); for (let i = 0; i < 14; i++) { o.push(mk); mk = prev(mk); } if (!o.includes(f.month)) o.push(f.month); return o; })();
  const save = () => run(async () => {
    if (!(Number(f.amount) > 0)) throw new Error('रक़म भरें');
    await sendExpense(init._id ? 'PUT' : 'POST', { ...f, amount: Number(f.amount) }, init._id);
  });
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 10 }}>
        {EXPENSE_CATS.map(([k, i, l]) => (
          <button key={k} type="button" onClick={() => set('category', k)} aria-pressed={f.category === k} style={{ ...btn(f.category === k ? C.ink : '#fff', f.category === k ? '#fff' : C.ink, f.category === k ? C.ink : C.line), padding: '8px 6px', fontSize: 12.5 }}>{i} {l}</button>
        ))}
      </div>
      {f.category === 'other' && <label style={lb}>किस चीज़ का ख़र्च<input value={f.label} onChange={e => set('label', e.target.value)} style={{ ...fld, marginBottom: 8 }} /></label>}
      <label style={lb}>रक़म (₹)<input type="number" inputMode="decimal" value={f.amount} onChange={e => set('amount', e.target.value)} style={{ ...fld, fontSize: 20, fontWeight: 900 }} autoFocus /></label>
      <label style={{ ...lb, marginTop: 8 }}>किस जगह का
        <select value={f.place} onChange={e => set('place', e.target.value)} style={fld}>{all.map(p => <option key={p} value={p}>{p}</option>)}</select>
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
        <label style={lb}>किस महीने का
          <select value={f.month} onChange={e => set('month', e.target.value)} style={fld}>{months.map(mk => <option key={mk} value={mk}>{fmtMonth(mk)}</option>)}</select></label>
        <label style={lb}>कब दिया<input type="date" value={f.date} max={today} onChange={e => set('date', e.target.value)} style={fld} /></label>
        <label style={lb}>कैसे<select value={f.mode} onChange={e => set('mode', e.target.value)} style={fld}><option value="CASH">नकद</option><option value="UPI">UPI</option><option value="BANK">बैंक</option></select></label>
        <label style={lb}>बिल नंबर<input value={f.billNo} onChange={e => set('billNo', e.target.value)} style={fld} /></label>
      </div>
      <label style={{ ...lb, marginTop: 8 }}>नोट<input value={f.notes} onChange={e => set('notes', e.target.value)} style={fld} /></label>
      <button type="button" disabled={busy} onClick={save} style={{ ...btn(C.green), width: '100%', marginTop: 10, fontSize: 15 }}>{busy ? '⏳' : '✅ सेव करें'}</button>
      <div style={{ fontSize: 11.5, color: C.sub, marginTop: 6 }}>यह दिया हुआ ख़र्च है — किराये के "देना है" में नहीं जुड़ता, न घटता।</div>
    </>
  );
}

export default function ExpenseTab({ books, expenses, today, onAdd, onEdit, reload }) {
  const nav = useNavigate(), [mk, setMk] = useState(today.slice(0, 7));
  const [openCat, setOpenCat] = useState('');
  const [err, setErr] = useState('');
  const rents = books.filter(L => L.e.type === 'rent');
  const rentOf = k => rents.reduce((t, L) => t + (L.months.find(m => m.mk === k && !m.notStarted)?.earned || 0), 0);
  const list = expenses.filter(x => x.month === mk);
  const by = sumBy(list), rent = rentOf(mk), exp = list.reduce((t, x) => t + x.amount, 0);
  const rentRows = rents.map(L => ({ L, m: L.months.find(m => m.mk === mk && !m.notStarted) })).filter(x => x.m && (x.m.earned || x.m.paid));
  const last6 = (() => { const o = []; let k = today.slice(0, 7); for (let i = 0; i < 6; i++) { o.unshift(k); k = prev(k); } return o; })();
  const newest = [...last6].reverse();                 // फ़ोन पर चालू महीना पहले दिखे
  const usedCats = EXPENSE_CATS.filter(([k]) => expenses.some(x => x.category === k && last6.includes(x.month)));
  const del = async (x) => {
    if (!window.confirm(`यह ख़र्च हटाएँ?\n${expLabel(x)} ${rs(x.amount)} · ${fmtFull(x.date)}`)) return;
    try { await sendExpense('DELETE', null, x._id); setErr(''); reload(); } catch (e) { setErr(e.message); }
  };
  const print = () => openPrint(`Expenses ${mk}`, `${header(`महीने का ख़र्च — ${fmtMonth(mk)}`)}
<table><tr><th>मद</th><th>जगह</th><th>तारीख़</th><th>बिल नं. / नोट</th><th class="r">रक़म</th></tr>
${rentRows.map(({ L, m }) => `<tr><td>किराया</td><td>${esc(L.e.name)}</td><td>${fmtMonth(mk)}</td><td>इस महीने दिया ${inr(m.paid)}</td><td class="r">${inr(m.earned)}</td></tr>`).join('')}
${EXPENSE_CATS.flatMap(([k]) => list.filter(x => x.category === k)).map(x => `<tr><td>${esc(expLabel(x))}</td><td>${esc(x.place)}</td><td>${fmtFull(x.date)}</td><td>${esc([x.billNo, x.notes].filter(Boolean).join(' · '))}</td><td class="r">${inr(x.amount)}</td></tr>`).join('')}
<tr class="tot"><td colspan="4">किराया ${inr(rent)} + बाक़ी ख़र्च ${inr(exp)}</td><td class="r">${inr(rent + exp)}</td></tr></table>
<table><tr><th>मद</th>${last6.map(k => `<th class="r">${fmtMonth(k)}</th>`).join('')}</tr>
<tr><td>किराया</td>${last6.map(k => `<td class="r">${inr(rentOf(k))}</td>`).join('')}</tr>
${usedCats.map(([c, , l]) => `<tr><td>${l}</td>${last6.map(k => `<td class="r">${inr(expenses.filter(x => x.month === k && x.category === c).reduce((t, x) => t + x.amount, 0))}</td>`).join('')}</tr>`).join('')}
<tr class="tot"><td>कुल</td>${last6.map(k => `<td class="r">${inr(rentOf(k) + expenses.filter(x => x.month === k).reduce((t, x) => t + x.amount, 0))}</td>`).join('')}</tr></table>
<div class="note">किराया = उस महीने का बना किराया। बाक़ी ख़र्च जिस महीने का है उसी में गिना है। वेतन इसमें नहीं है।</div>`);
  const line = { display: 'flex', justifyContent: 'space-between', gap: 8, padding: '9px 0', borderTop: `1px dashed ${C.line}`, width: '100%', background: 'none', border: 'none', textAlign: 'left', color: C.ink, fontSize: 14 };
  const th = { padding: '6px 8px', whiteSpace: 'nowrap', textAlign: 'right', borderBottom: `1px solid ${C.line}` };
  return (
    <>
      <div style={card}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <button onClick={() => setMk(prev(mk))} aria-label="पिछला महीना" style={btn('#fff', C.ink, C.line)}>◀</button>
          <b style={{ fontSize: 16 }}>{fmtMonth(mk)}</b>
          <button onClick={() => setMk(nextMonth(mk))} disabled={mk >= today.slice(0, 7)} aria-label="अगला महीना" style={{ ...btn('#fff', C.ink, C.line), opacity: mk >= today.slice(0, 7) ? .4 : 1 }}>▶</button>
        </div>
        <div style={{ textAlign: 'center', margin: '10px 0 4px' }}>
          <div style={{ fontSize: 12.5, color: C.sub, fontWeight: 700 }}>इस महीने का कुल (किराया + ख़र्च)</div>
          <div style={{ fontSize: 27, fontWeight: 900, color: C.red }}>{rs(rent + exp)}</div>
        </div>
        {err && <div style={{ color: '#b91c1c', fontWeight: 700, fontSize: 13 }}>⚠️ {err}</div>}

        <button onClick={() => setOpenCat(openCat === 'rent' ? '' : 'rent')} aria-expanded={openCat === 'rent'} style={{ ...line, cursor: 'pointer' }}><span>🏠 किराया</span><b>{rs(rent)}</b></button>
        {openCat === 'rent' && rentRows.map(({ L, m }) => <div key={L.e._id} style={{ fontSize: 12.5, color: C.sub, padding: '2px 0 6px 24px' }}>{L.e.name}: बना {rs(m.earned)} · इस महीने दिया {rs(m.paid)}</div>)}
        {EXPENSE_CATS.filter(([k]) => by[k]).map(([k, i, l]) => (
          <div key={k} style={{ borderTop: `1px dashed ${C.line}` }}>
            <button onClick={() => setOpenCat(openCat === k ? '' : k)} aria-expanded={openCat === k} style={{ ...line, cursor: 'pointer' }}><span>{i} {l}</span><b>{rs(by[k])}</b></button>
            {openCat === k && list.filter(x => x.category === k).map(x => (
              <div key={x._id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, padding: '4px 0 6px 24px' }}>
                <span>{k === 'other' && x.label ? <b>{x.label} · </b> : ''}{x.place} · {fmtFull(x.date)}{x.mode !== 'CASH' ? ` · ${x.mode}` : ''}{x.billNo ? ` · बिल ${x.billNo}` : ''}{x.notes ? <span style={{ color: C.sub }}> · {x.notes}</span> : ''}</span>
                <span style={{ whiteSpace: 'nowrap' }}><b>{rs(x.amount)}</b>
                  <button onClick={() => onEdit(x)} aria-label="सुधारें" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px 6px' }}>✏️</button>
                  <button onClick={() => del(x)} aria-label="हटाएँ" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.sub, padding: '4px 6px' }}>✕</button></span>
              </div>
            ))}
          </div>
        ))}
        {!list.length && <div style={{ fontSize: 13, color: C.sub, padding: '8px 0' }}>इस महीने बिजली, मेंटेनेंस वग़ैरह का कोई ख़र्च नहीं लिखा।</div>}
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button onClick={() => onAdd({ month: mk })} style={{ ...btn(C.green), flex: 1.6, fontSize: 14.5 }}>➕ ख़र्च जोड़ें</button>
          <button onClick={print} style={{ ...btn(C.navy), flex: 1 }}>🖨️ PDF</button>
        </div>
        <button type="button" onClick={() => nav('/bills?kind=cost')} style={{ ...btn('#fff', '#92400e', '#fcd34d'), width: '100%', marginTop: 8 }}>📸 पक्का बिल है? फ़ोटो यहाँ डालें, CA को वही जाता है ›</button>
      </div>

      <div style={{ ...card, padding: 0, overflowX: 'auto' }}>
        <div style={{ fontWeight: 900, fontSize: 14, padding: '10px 12px 4px' }}>📅 पिछले 6 महीने</div>
        <table style={{ borderCollapse: 'collapse', fontSize: 13, width: '100%' }}>
          <thead><tr><th style={{ ...th, textAlign: 'left' }}>मद</th>{newest.map(k => <th key={k} style={th}>{fmtMonth(k).replace(/ \d{2}(\d{2})$/, ' $1')}</th>)}</tr></thead>
          <tbody>
            <tr><td style={{ ...th, textAlign: 'left' }}>🏠 किराया</td>{newest.map(k => <td key={k} style={th}>{rentOf(k) ? rs(rentOf(k)) : '—'}</td>)}</tr>
            {usedCats.map(([c, i, l]) => <tr key={c}><td style={{ ...th, textAlign: 'left' }}>{i} {l}</td>{newest.map(k => { const v = expenses.filter(x => x.month === k && x.category === c).reduce((t, x) => t + x.amount, 0); return <td key={k} style={th}>{v ? rs(v) : '—'}</td>; })}</tr>)}
            <tr style={{ fontWeight: 900, background: C.soft }}><td style={{ ...th, textAlign: 'left' }}>कुल</td>{newest.map(k => <td key={k} style={th}>{rs(rentOf(k) + expenses.filter(x => x.month === k).reduce((t, x) => t + x.amount, 0))}</td>)}</tr>
          </tbody>
        </table>
      </div>
      <div style={card}><div style={{ fontWeight: 900, fontSize: 16, marginBottom: 8 }}>📗 शुरू से अब तक का पूरा ब्योरा</div><Suspense fallback={<div style={{ color: C.sub }}>⏳ खुल रहा है…</div>}><CostBook /></Suspense></div>
    </>
  );
}
