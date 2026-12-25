// ════════════════════════════════════════════════════════════════════════════
// PnlBook.jsx — 📒 पूरा P&L खाता (पहले Dashboard का Profit टैब). Dashboard → 💹 मुनाफ़ा → "पूरा P&L खाता" से खुलता है
//   • महीने-वार मुनाफ़ा/घाटा, कमाई और ख़र्च के हर मद का अपना ग्राफ़
//   • Excel Summary की नीचे वाली तालिका (गाड़ी ख़रीद, सर्विस, EW, Acc+EW) और मॉडल-वार बिक्री
//   • ✏️ ख़र्च ठीक करना: खाना बदलो → server पर सेव → हर फ़ोन पर वही
// डेटा: GET /api/pnl, /api/pnl/meta   बदलाव: PUT /api/pnl/:key
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch, apiPut } from '../utils/apiConfig';
import { C, btn, chip, BLUE, ORANGE, GOOD, BAD, small, n0, money, Grid, Stat, Head, None, Months } from './DashKit';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप

const LS = 'vph_expense_overrides';                         // पुरानी चाबी — पहले किए बदलाव सुरक्षित
const MN = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const INC = [['access', 'Access (गाड़ी का मुनाफ़ा)'], ['rto', 'RTO'], ['ins', 'Insurance'], ['service', 'Service'], ['ew', 'EW']];
const EXP = [['rent', 'किराया + वेतन'], ['parts', 'Parts ख़रीद'], ['accesory', 'Accessory ख़रीद'], ['gift', 'Gift'], ['other', 'अन्य ख़र्च']];
const getOv = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch { return {}; } };
const setOv = v => { try { localStorage.setItem(LS, JSON.stringify(v)); } catch { /* */ } };
const pftOf = r => [...INC, ...EXP].reduce((t, [k]) => t + (Number(r[k]) || 0), 0);
const th = { padding: '7px 8px', textAlign: 'right', borderBottom: `1px solid ${C.line}`, fontSize: 12.5, color: C.sub, whiteSpace: 'nowrap', fontWeight: 800 }, td = { padding: '6px 8px', textAlign: 'right', whiteSpace: 'nowrap', borderBottom: `1px solid ${C.bg}` };
const left = { textAlign: 'left', fontWeight: 800, position: 'sticky', left: 0, background: '#fff' }, Table = ({ w, children }) => <div style={{ overflowX: 'auto' }}><table style={{ borderCollapse: 'collapse', fontSize: 13, minWidth: w, width: '100%' }}>{children}</table></div>;

export default function PnlBook() {
  const nav = useNavigate(), [rows, setRows] = useState(null), [meta, setMeta] = useState(null), [ov, setO] = useState(getOv), [err, setErr] = useState(''), [yr, setYr] = useState(0), [msg, setMsg] = useState('');
  const load = () => {
    apiFetch('/api/pnl').then(d => setRows(Array.isArray(d) ? d : [])).catch(e => { if (!rows) setErr(e.message); });
    apiFetch('/api/pnl/meta').then(setMeta).catch(() => {});
  };
  useEffect(load, []);      // eslint-disable-line react-hooks/exhaustive-deps
  useFresh(load);
  // इस फ़ोन पर हाथ से बदला ख़र्च ऊपर से; महीना "2026-11" के रूप में
  const all = useMemo(() => (rows || []).map(r => {
    const o = ov[`${r.y}-${r.m}`] || {}, x = { ...r, k: `${r.y}-${String(MN[r.m]).padStart(2, '0')}` };
    EXP.forEach(([k]) => { if (o[k] !== undefined) x[k] = -Math.abs(Number(o[k])); });
    return { ...x, pft: pftOf(x) };
  }), [rows, ov]);
  const l = yr ? all.filter(r => r.y === yr) : all, T = k => l.reduce((t, r) => t + (Number(r[k]) || 0), 0), years = [...new Set(all.map(r => r.y))].sort();
  if (err) return <None>⚠️ {err}</None>;
  if (!rows) return <None>खाता आ रहा है…</None>;
  if (!all.length) return <None>अभी कोई P&L नहीं। इंपोर्ट केंद्र से Excel की Summary लाएँ।</None>;

  const save = (r, f, v) => {
    if (v === '' || Math.abs(Number(v)) === Math.abs(Number(r[f]) || 0)) return;            // सिर्फ़ असली बदलाव पर
    const next = { ...ov, [`${r.y}-${r.m}`]: { ...(ov[`${r.y}-${r.m}`] || {}), [f]: v } }; setO(next); setOv(next);
    const { k, ...rest } = r, u = { ...rest, [f]: -Math.abs(Number(v) || 0) }; u.pft = pftOf(u);
    setRows(rs => rs.map(x => (x.y === r.y && x.m === r.m ? u : x)));
    apiPut(`/api/pnl/${encodeURIComponent(`${r.y}-${r.m}`)}`, u).then(() => setMsg(`✅ ${r.m} ${r.y} सेव हो गया`)).catch(e => setMsg(`⚠️ सेव नहीं हुआ: ${e.message}`));
  };
  const nOv = Object.values(ov).reduce((t, o) => t + Object.keys(o || {}).length, 0), mini = l.slice(-18), pick = (k, s) => mini.map(r => ({ k: r.k, v: s * (Number(r[k]) || 0) }));
  const drop = () => { if (window.confirm(`इस फ़ोन पर ${nOv} ख़र्च हाथ से बदले हुए हैं, इसलिए ये Excel से अलग दिख सकते हैं।\n\nइन्हें हटाकर सर्वर वाले आँकड़े दिखाएँ?`)) { setO({}); setOv({}); apiFetch('/api/pnl').then(setRows).catch(() => {}); } };
  const apP = l.reduce((t, r) => t + (r.appParts || 0), 0), apA = l.reduce((t, r) => t + (r.appAcc || 0), 0), low = l.some(r => r.vehPurchase != null || r.serviceQty != null || r.ewQty != null || r.vehSaleText), cash = v => (v == null ? '—' : money(v));

  return (
    <div style={{ borderTop: `2px solid ${C.line}`, marginTop: 14, paddingTop: 10 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>{[0, ...years].map(y => <button key={y} type="button" aria-pressed={yr === y} onClick={() => setYr(y)} style={chip(yr === y)}>{y || 'सब साल'}</button>)}<span style={small}>{all.length} महीने Excel से</span>
        {nOv > 0 && <button type="button" onClick={drop} style={{ ...btn('#fffbeb', '#92400e', '#fcd34d'), padding: '7px 11px', fontSize: 13 }}>⚠️ {nOv} हाथ के बदलाव — हटाएँ</button>}</div>
      {(apP > 0 || apA > 0) && <div style={{ ...small, marginTop: 6 }}>📝 फ़ॉर्म से डाली ख़रीद भी जुड़ी है, जो अभी Excel में नहीं: Parts {money(apP)} · Accessories {money(apA)}</div>}
      <div style={{ height: 10 }} />
      <Grid min={124}><Stat l="कुल कमाई" v={money(INC.reduce((t, [k]) => t + T(k), 0))} /><Stat l="कुल ख़र्च" v={money(Math.abs(EXP.reduce((t, [k]) => t + T(k), 0)))} /><Stat l="शुद्ध मुनाफ़ा" v={<span style={{ color: T('pft') < 0 ? BAD : GOOD }}>{money(T('pft'))}</span>} /><Stat l="फ़ायदे के महीने" v={`${l.filter(r => r.pft > 0).length} / ${l.length}`} /></Grid>
      <Head right={l.length > 18 ? 'आख़िरी 18 महीने' : ''}>📊 महीने-वार मुनाफ़ा / घाटा</Head>
      <Months data={mini.map(r => ({ k: r.k, v: r.pft }))} sign h={130} series={[{ k: 'v', l: 'मुनाफ़ा', cash: true }]} />
      {[['💰 कमाई के मद', INC, 1, BLUE], ['💸 ख़र्च के मद', EXP, -1, ORANGE]].map(([t, list, s, c]) => <div key={t}><Head>{t}</Head>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: '14px 20px' }}>{list.map(([k, n]) => <div key={k}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, fontWeight: 800 }}><span>{n}</span><span>{money(s * T(k))}</span></div><Months h={56} data={pick(k, s)} series={[{ k: 'v', l: n, cash: true, c }]} /></div>)}</div></div>)}
      <p style={small}>Access = गाड़ी बिक्री का मुनाफ़ा (Excel का Access कॉलम)। Accessory ख़रीद = Accesory (Buy) कॉलम, यह ख़र्च है।</p>

      {low && <><Head>📋 Summary: गाड़ी, सर्विस और EW</Head><p style={{ ...small, margin: '0 0 6px' }}>Acc+EW मुनाफ़ा = Margine − EW लागत − Acessories (यह TOTAL PFT में अलग से नहीं जुड़ता)।</p>
        <Table w={900}><thead><tr>{['महीना', 'बिक्री (F+C)', 'DLX / STD ब्योरा', 'गाड़ी ख़रीद', 'सर्विस', 'EW संख्या', 'EW लागत', 'Acc+EW वसूली', 'Acessories', 'Acc+EW मुनाफ़ा'].map((h, i) => <th key={h} style={{ ...th, ...(i < 3 ? { textAlign: 'left' } : {}) }}>{h}</th>)}</tr></thead>
          <tbody>{l.map(r => <tr key={r.k}><td style={{ ...td, ...left }}>{r.m} {r.y}</td><td style={{ ...td, textAlign: 'left' }}>{r.vehSaleText || `${r.fin || 0}(F)+${r.cash || 0}(C) = ${r.veh}`}</td><td style={{ ...td, textAlign: 'left', whiteSpace: 'normal', fontSize: 12, color: C.sub, minWidth: 220 }}>{[r.dlxText, r.stdText].filter(Boolean).map(z => z.replace(/\s*\n\s*/g, ' · ')).join('  |  ') || '—'}</td><td style={td}>{r.vehPurchase ?? '—'}</td><td style={td}>{r.serviceQty ?? '—'}</td><td style={td}>{r.ewQty ?? '—'}</td><td style={td}>{cash(r.ewCost)}</td><td style={td}>{cash(r.ewMargin)}</td><td style={td}>{cash(r.accBuy)}</td><td style={{ ...td, fontWeight: 900, color: (r.accEwPft || 0) < 0 ? BAD : GOOD }}>{cash(r.accEwPft)}</td></tr>)}</tbody>
          <tfoot><tr style={{ fontWeight: 900 }}><td style={{ ...td, ...left }}>कुल</td><td style={{ ...td, textAlign: 'left' }}>{T('veh')} गाड़ियाँ</td><td style={td} /><td style={td}>{T('vehPurchase')}</td><td style={td}>{T('serviceQty')}</td><td style={td}>{T('ewQty')}</td>{['ewCost', 'ewMargin', 'accBuy', 'accEwPft'].map(k => <td key={k} style={td}>{money(T(k))}</td>)}</tr></tfoot></Table>
        {meta?.notes?.length > 0 && <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 8 }}>{meta.notes.map(n => <span key={n.label} style={{ border: `1px solid ${C.line}`, background: C.soft, borderRadius: 9, padding: '6px 10px', fontSize: 13 }}>{n.label}: <b style={{ color: n.value < 0 ? BAD : GOOD }}>{money(n.value)}</b></span>)}</div>}</>}

      {meta?.models?.length > 0 && <><Head right="शुरू से अब तक">🏍️ मॉडल-वार बिक्री (Summary)</Head><Table w={300}><thead><tr>{['मॉडल', 'STD', 'DLX', 'कुल'].map((h, i) => <th key={h} style={{ ...th, ...(i ? {} : { textAlign: 'left' }) }}>{h}</th>)}</tr></thead><tbody>{meta.models.map(m => <tr key={m.model}><td style={{ ...td, ...left }}>{m.model}</td><td style={td}>{m.std}</td><td style={td}>{m.dlx}</td><td style={{ ...td, fontWeight: 900 }}>{m.qty}</td></tr>)}</tbody>{meta.modelTotal && <tfoot><tr style={{ fontWeight: 900 }}><td style={{ ...td, ...left }}>कुल</td><td style={td}>{meta.modelTotal.std}</td><td style={td}>{meta.modelTotal.dlx}</td><td style={td}>{meta.modelTotal.qty}</td></tr></tfoot>}</Table></>}

      <Head right={msg}>✏️ ख़र्च ठीक करें</Head><p style={{ ...small, margin: '0 0 6px' }}>खाना बदलकर बाहर दबाएँ, सेव हो जाएगा। सबसे नीचे कुल Excel की Grand Total पंक्ति से मिलाएँ।</p>
      <Table w={980}><thead><tr>{['महीना', 'गाड़ी', 'Access', 'RTO', 'Ins', 'Service', 'EW', ...EXP.map(e => e[1]), 'मुनाफ़ा'].map((h, i) => <th key={h} style={{ ...th, ...(i ? {} : { textAlign: 'left' }) }}>{h}</th>)}</tr></thead>
        <tbody>{l.map(r => <tr key={r.k}><td style={{ ...td, ...left }}>{r.m} {r.y}</td><td style={td}>{r.veh}</td>{INC.map(([k]) => <td key={k} style={td}>{n0(Math.round(r[k] || 0))}</td>)}{EXP.map(([k, n]) => <td key={k} style={{ ...td, padding: '3px 4px' }}><input key={`${r.k}${k}${r[k]}`} type="number" inputMode="numeric" defaultValue={Math.abs(r[k] || 0)} onBlur={e => save(r, k, e.target.value)} aria-label={`${r.m} ${r.y} ${n}`} style={{ width: 88, border: `1px solid ${C.line}`, borderRadius: 7, padding: '6px', fontSize: 14, textAlign: 'right' }} /></td>)}<td style={{ ...td, fontWeight: 900, color: r.pft < 0 ? BAD : GOOD }}>{n0(Math.round(r.pft))}</td></tr>)}</tbody>
        <tfoot><tr style={{ fontWeight: 900 }}><td style={{ ...td, ...left }}>कुल</td><td style={td}>{T('veh')}</td>{INC.map(([k]) => <td key={k} style={td}>{n0(Math.round(T(k)))}</td>)}{EXP.map(([k]) => <td key={k} style={td}>{n0(Math.abs(Math.round(T(k))))}</td>)}<td style={{ ...td, color: T('pft') < 0 ? BAD : GOOD }}>{n0(Math.round(T('pft')))}</td></tr></tfoot></Table>
      <button type="button" onClick={() => nav('/data-import')} style={{ ...btn(C.green), marginTop: 10 }}>📥 नया महीना Excel से लाएँ</button>
    </div>
  );
}
