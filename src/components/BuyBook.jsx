// ════════════════════════════════════════════════════════════════════════════
// BuyBook.jsx — 🆕 Excel की ख़रीद का पूरा पन्ना, सारांश और graph समेत (Parts पेज के दो tab)
//   🔩 kind="parts" → Parts + RAJ + Akash sheet      🎁 kind="acc" → AcS_SUR + AcS SAHU sheet
//   ऊपर: कितना ख़रीदा, कितने का, कितना लगा, कितना बचा · बीच में: महीने-वार और सबसे ज़्यादा बिका/ख़रीदा · नीचे: पूरी sheet
// server: GET /api/inventory/register (routes/inventory.js)
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { openForm } from '../utils/formDock';
import { C, btn, card, chip, fld, rs, fmt } from './EntryKit';
import { IN, OUT, n0, monName, H, Tile, small, link } from './Inventory';

const K = {
  parts: { icon: '🔩', name: 'Parts', sheets: 'Parts, RAJ, Akash', out: 'bill में लगे' },
  acc: { icon: '🎁', name: 'Accessories', sheets: 'AcS_SUR, AcS SAHU', out: 'दी / बिकीं' },
};
const TOP = [['out', '🔥 सबसे ज़्यादा बिका', 'नग'], ['in', '🛒 सबसे ज़्यादा ख़रीदा', 'नग'], ['amt', '💰 सबसे ज़्यादा पैसा लगा', '₹'], ['stock', '📦 सबसे ज़्यादा बचा', 'नग']];

/** महीने-वार: ₹ (एक पट्टी) या नग (आया / लगा) */
function Months({ list, owner }) {
  const [mode, setMode] = useState(owner ? 'amt' : 'qty'), [on, setOn] = useState(''), l = list.slice(-12), money = mode === 'amt', cur = l.find(x => x.m === on);
  const val = x => (money ? [[x.amt, IN]] : [[x.in, IN], [x.out, OUT]]), max = Math.max(1, ...l.flatMap(x => val(x).map(v => v[0]))), short = v => (money ? (v >= 1e5 ? `${(v / 1e5).toFixed(1)}L` : v >= 1000 ? `${Math.round(v / 1000)}K` : v || '') : v || '');
  const yr = {}; list.forEach(x => { const y = x.m.slice(0, 4); yr[y] = (yr[y] || 0) + (money ? x.amt : x.in); });
  return (
    <section style={card}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'flex-start', marginBottom: 6 }}><div style={{ flex: '1 1 180px' }}><H sub={Object.entries(yr).map(([y, v]) => `${y}: ${money ? rs(v) : `${n0(v)} नग`}`).join(' · ')}>📈 महीने-वार {money ? 'ख़रीद की रक़म' : 'आया और लगा'}</H></div>
        {owner && [['amt', '₹'], ['qty', 'नग']].map(([k, t]) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)} style={{ ...chip(mode === k), padding: '6px 12px' }}>{t}</button>)}</div>
      <div style={{ display: 'flex', gap: 14, fontSize: 12.5, fontWeight: 700, marginBottom: 4, flexWrap: 'wrap' }}>
        {!money && [[IN, 'आया'], [OUT, 'लगा']].map(([c, t]) => <span key={t}><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: c, marginRight: 5 }} />{t}</span>)}
        <span style={{ ...small, marginLeft: 'auto' }}>{cur ? `${monName(cur.m)}: ${owner ? `${rs(cur.amt)} की ख़रीद, ` : ''}आया ${n0(cur.in)}, लगा ${n0(cur.out)}` : 'महीने पर दबाएँ'}</span></div>
      <div style={{ display: 'flex', gap: 4, alignItems: 'flex-end', borderBottom: `1px solid ${C.line}` }} onMouseLeave={() => setOn('')}>
        {l.map(x => (
          <button key={x.m} type="button" onMouseEnter={() => setOn(x.m)} onFocus={() => setOn(x.m)} onClick={() => setOn(x.m)} aria-label={`${monName(x.m)}: ${owner ? rs(x.amt) : ''} आया ${x.in} लगा ${x.out}`}
            style={{ flex: 1, minWidth: 0, height: 146, background: on === x.m ? C.soft : 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 2 }}>
            {val(x).map(([v, c]) => <span key={c} style={{ width: money ? '64%' : '42%', maxWidth: money ? 34 : 20, display: 'flex', flexDirection: 'column', alignItems: 'center' }}><span style={{ fontSize: 9.5, color: C.sub, lineHeight: '14px', whiteSpace: 'nowrap' }}>{short(v)}</span><span style={{ width: '100%', height: v ? Math.max(3, v / max * 124) : 0, background: c, borderRadius: '4px 4px 0 0' }} /></span>)}
          </button>))}
      </div>
      <div style={{ display: 'flex', gap: 4 }}>{l.map(x => <span key={x.m} style={{ flex: 1, minWidth: 0, textAlign: 'center', fontSize: 10, color: C.sub }}>{monName(x.m)}</span>)}</div>
    </section>
  );
}

function TopList({ items, owner, open }) {
  const [k, setK] = useState('out'), t = TOP.find(x => x[0] === k), l = useMemo(() => items.filter(x => x[k] > 0).sort((a, b) => b[k] - a[k]).slice(0, 10), [items, k]), max = l[0]?.[k] || 1, show = v => (t[2] === '₹' ? rs(v) : n0(v));
  return (
    <section style={card}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>{TOP.filter(x => owner || x[0] !== 'amt').map(([key, name]) => <button key={key} type="button" aria-pressed={k === key} onClick={() => setK(key)} style={{ ...chip(k === key), padding: '7px 10px', fontSize: 12.5 }}>{name}</button>)}</div>
      {!l.length && <p style={small}>अभी कुछ दर्ज नहीं।</p>}
      {l.map((x, i) => (
        <button key={x.id} type="button" onClick={() => open(x.id)} style={{ display: 'block', width: '100%', background: 'none', border: 'none', padding: '5px 0', cursor: 'pointer', color: C.ink, textAlign: 'left' }}>
          <span style={{ display: 'flex', gap: 8, fontSize: 13 }}><span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i + 1}. <b>{x.name}</b> <span style={{ ...small, fontFamily: 'monospace' }}>{x.code}</span></span><b>{show(x[k])}</b></span>
          <span style={{ display: 'block', height: 8, background: C.bg, borderRadius: 4, marginTop: 3 }}><span style={{ display: 'block', height: 8, borderRadius: 4, width: `${x[k] / max * 100}%`, background: k === 'out' ? OUT : IN }} /></span>
        </button>))}
    </section>
  );
}

/** 🧩 Akash sheet में Part No नहीं लिखा — मालिक एक बार बता दें, फिर हमेशा अपने-आप जुड़ेगा */
function Loose({ list, items, reload }) {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [pick, setPick] = useState({}), sure = list.filter(x => x.guess), rest = list.filter(x => !x.guess);
  const run = async (fn, say) => { setBusy(true); setMsg(''); try { await fn(); setMsg('✅ ' + say); await reload(); window.dispatchEvent(new Event('vp-stock')); } catch (e) { setMsg('❌ ' + e.message); } setBusy(false); };
  const join = (x, to) => apiPost('/api/inventory/merge', { keep: to, drop: [x.id] });
  const coded = useMemo(() => items.filter(x => x.code).sort((a, b) => a.name.localeCompare(b.name)), [items]);
  if (!list.length) return null;
  const line = { display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', borderTop: `1px solid ${C.line}`, padding: '8px 0', fontSize: 13.5 };
  return (
    <section style={{ ...card, border: '1px solid #f59e0b' }}>
      <H sub="Akash sheet में Part No नहीं लिखा होता। सही part से एक बार जोड़ दें, तो उसका stock सही निकलेगा और अगली बार अपने-आप जुड़ेगा">🧩 बाहर का माल: यह कौन-सा part है?</H>
      {msg && <p role="status" style={{ fontWeight: 700, fontSize: 13 }}>{msg}</p>}
      {sure.map(x => (
        <div key={x.id} style={line}><span style={{ flex: '1 1 220px', minWidth: 0 }}><b>{x.name}</b> <span style={small}>({n0(x.in)} नग)</span><span style={{ display: 'block', fontSize: 12.5 }}>→ {x.guess.name} <span style={{ ...small, fontFamily: 'monospace' }}>{x.guess.code}</span><span style={small}> · ख़रीदे {n0(x.guess.in)}, लगे {n0(x.guess.out)}</span></span></span>
          <button type="button" disabled={busy} onClick={() => run(() => join(x, x.guess.id), 'जुड़ गया')} style={{ ...btn(C.green), padding: '7px 12px' }}>✅ यही है</button>
          <button type="button" disabled={busy} onClick={() => run(() => apiPost('/api/inventory/solo', { id: x.id }), 'अलग रखा')} style={{ ...btn('#fff', C.ink, C.line), padding: '7px 12px' }}>अलग है</button></div>))}
      {sure.length > 1 && <button type="button" disabled={busy} onClick={() => window.confirm(`${sure.length} नाम ऊपर दिखाए part से जोड़ें?`) && run(async () => { for (const x of sure) await join(x, x.guess.id); }, `${sure.length} जुड़ गए`)} style={{ ...btn(C.ink), width: '100%', marginTop: 6 }}>{busy ? '⏳ जुड़ रहे हैं…' : `सुझाव वाले सब ${sure.length} जोड़ें`}</button>}
      {rest.length > 0 && <details style={{ marginTop: 8 }}><summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 13.5 }}>{rest.length} और नाम, इनका part ख़ुद चुनें</summary>
        {rest.map(x => (
          <div key={x.id} style={line}><span style={{ flex: '1 1 130px' }}><b>{x.name}</b> <span style={small}>({n0(x.in)})</span></span>
            <select aria-label={`${x.name} कौन-सा part है`} value={pick[x.id] || ''} onChange={e => setPick({ ...pick, [x.id]: e.target.value })} style={{ ...fld, marginTop: 0, flex: '2 1 180px', width: 'auto', fontSize: 14 }}><option value="">— part चुनें —</option>{coded.map(p => <option key={p.id} value={p.id}>{p.name} · {p.code}</option>)}</select>
            <button type="button" disabled={busy || !pick[x.id]} onClick={() => run(() => join(x, pick[x.id]), 'जुड़ गया')} style={{ ...btn(C.green), padding: '7px 12px', opacity: pick[x.id] ? 1 : .45 }}>जोड़ें</button>
            <button type="button" disabled={busy} onClick={() => run(() => apiPost('/api/inventory/solo', { id: x.id }), 'अलग रखा')} style={{ ...btn('#fff', C.ink, C.line), padding: '7px 12px' }}>अलग है</button></div>))}
      </details>}
    </section>
  );
}

/** 📄 Excel जैसी पूरी सूची. पहला कॉलम (नाम) जगह पर रहता है, बाक़ी दाएँ खिसकते हैं */
function Sheet({ d, open }) {
  const [q, setQ] = useState(''), [sheet, setSheet] = useState(''), [year, setYear] = useState(''), [n, setN] = useState(60);
  const years = useMemo(() => [...new Set(d.rows.map(r => r.d.slice(0, 4)))], [d]), sheets = useMemo(() => [...new Set(d.rows.map(r => r.sheet || 'ऐप से'))], [d]);
  const list = useMemo(() => { const t = q.trim().toUpperCase(), k = t.replace(/[^A-Z0-9]/g, ''); return d.rows.filter(r => (!year || r.d.startsWith(year)) && (!sheet || (r.sheet || 'ऐप से') === sheet) && (!t || r.name.toUpperCase().includes(t) || (k && (r.code + r.as).toUpperCase().replace(/[^A-Z0-9]/g, '').includes(k)) || r.remark.toUpperCase().includes(t) || r.supplier.includes(t) || r.bill === q.trim())); }, [d, q, sheet, year]);
  useEffect(() => { setN(60); }, [q, sheet, year]);
  const mon = useMemo(() => { const m = {}; list.forEach(r => { const e = m[r.d.slice(0, 7)] = m[r.d.slice(0, 7)] || { n: 0, q: 0, t: 0 }; e.n++; e.q += r.qty; e.t += r.total || 0; }); return m; }, [list]);
  const th = { padding: '7px 6px', textAlign: 'right', fontSize: 12, fontWeight: 800, color: C.sub, whiteSpace: 'nowrap', background: C.bg }, td = { padding: '7px 6px', textAlign: 'right', fontSize: 13, whiteSpace: 'nowrap', borderTop: `1px solid ${C.line}` }, first = { position: 'sticky', left: 0, textAlign: 'left', background: '#fff', minWidth: 118, maxWidth: window.innerWidth < 600 ? 138 : 260, whiteSpace: 'normal', zIndex: 1 };
  const o = d.owner, m2 = v => (v ? Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : ''), cols = o ? 13 : 8;
  let last = '';
  return (
    <section style={card}>
      <H sub={`${K[d.kind].sheets} sheet और ऐप से डाली ख़रीद · नई ऊपर`}>📄 पूरी sheet ({n0(list.length)} पंक्तियाँ)</H>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 नाम, Part Code, remark या bill नंबर" style={{ ...fld, marginTop: 0 }} />
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '8px 0' }}>
        {['', ...sheets].map(x => <button key={x} type="button" onClick={() => setSheet(x)} style={{ ...chip(sheet === x), padding: '6px 10px', fontSize: 12.5 }}>{x || 'सब'}</button>)}
        <select aria-label="साल" value={year} onChange={e => setYear(e.target.value)} style={{ ...fld, marginTop: 0, width: 'auto', padding: '6px 8px', fontSize: 14 }}><option value="">सब साल</option>{years.map(y => <option key={y}>{y}</option>)}</select>
      </div>
      <div style={{ overflowX: 'auto', border: `1px solid ${C.line}`, borderRadius: 10 }}>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead><tr><th style={{ ...th, ...first, background: C.bg }}>नाम / Part Code</th><th style={th}>तारीख़</th><th style={th}>मात्रा</th>{o && <th style={th}>कुल ₹</th>}<th style={th}>MRP</th>{o && <><th style={th}>Unit ₹</th><th style={th}>छूट %</th><th style={th}>Taxable</th><th style={th}>GST</th></>}<th style={th}>HSN</th><th style={th}>sheet</th><th style={th}>किससे</th><th style={th}>Remark</th></tr></thead>
          <tbody>{list.slice(0, n).flatMap(r => {
            const m = r.d.slice(0, 7), head = m !== last && (last = m) && <tr key={m}><td colSpan={cols} style={{ background: '#eef4fc', padding: '6px 8px', fontSize: 12.5, fontWeight: 800 }}><span style={{ position: 'sticky', left: 8 }}>{monName(m)} · {mon[m].n} पंक्तियाँ · {n0(mon[m].q)} नग{o ? ` · ${rs(mon[m].t)}` : ''}</span></td></tr>;
            return [head, <tr key={r.id}>
              <td style={{ ...td, ...first }}><button type="button" onClick={() => r.part && open(r.part)} style={{ ...link, color: C.ink, fontWeight: 700 }}>{r.name || r.code}<span style={{ ...small, display: 'block', fontFamily: 'monospace', fontWeight: 500 }}>{r.code || (r.as ? `= ${r.as}` : '')}</span></button></td>
              <td style={td}>{`${r.d.slice(8)}-${r.d.slice(5, 7)}-${r.d.slice(2, 4)}`}</td><td style={{ ...td, fontWeight: 800 }}>{n0(r.qty)}</td>{o && <td style={{ ...td, fontWeight: 800 }}>{m2(Math.round(r.total))}</td>}<td style={td}>{m2(r.mrp)}</td>
              {o && <><td style={td}>{m2(r.unit)}</td><td style={td}>{m2(r.disc)}</td><td style={td}>{m2(r.taxable)}</td><td style={td}>{m2(r.gst)}</td></>}<td style={td}>{r.hsn}</td>
              <td style={td}>{r.app ? <b style={{ color: '#166534' }}>ऐप से</b> : r.sheet}</td><td style={td}>{r.supplier}{r.bill ? ` #${r.bill}` : ''}</td><td style={td}>{r.remark}</td></tr>];
          })}</tbody>
        </table>
      </div>
      {!list.length && <p style={small}>कुछ नहीं मिला।</p>}
      {list.length > n && <button type="button" onClick={() => setN(n + 150)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginTop: 8 }}>और {n0(list.length - n)} पंक्तियाँ दिखाएँ</button>}
    </section>
  );
}

export default function BuyBook({ kind, open }) {
  const [d, setD] = useState(null), [err, setErr] = useState(''), k = K[kind];
  const load = useCallback(() => apiFetch(`/api/inventory/register?kind=${kind}`).then(x => { setD(x); setErr(''); }).catch(e => setErr(e.message)), [kind]);
  useEffect(() => { load(); window.addEventListener('vp-stock', load); return () => window.removeEventListener('vp-stock', load); }, [load]);
  const t = d?.total;
  return (
    <div>
      <button type="button" onClick={() => openForm(kind)} style={{ ...btn(C.green), width: '100%', fontSize: 16, padding: 14, marginBottom: 10 }}>➕ {k.name} का माल आया, stock में जोड़ें</button>
      {err && <p role="alert" style={{ color: C.red }}>{err}</p>}
      {!d && !err && <p style={small}>⏳ आ रहा है…</p>}
      {d && !d.rows.length && <section style={card}><b>अभी कोई ख़रीद नहीं आई।</b><p style={small}>📥 इंपोर्ट केंद्र में Excel चुनें और "{k.icon} {k.name} ख़रीद" पर टिक रखें।</p></section>}
      {d && d.rows.length > 0 && <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 8, marginBottom: 10 }}>
          <Tile label="कुल ख़रीदा" value={d.owner ? rs(t.amt) : `${n0(t.in)} नग`} sub={`${n0(t.in)} नग · ${n0(t.rows)} बार`} tone={IN} />
          <Tile label={k.out} value={`${n0(t.out)} नग`} sub={rs(t.sell)} tone={OUT} />
          <Tile label="अभी बचा" value={`${n0(t.stock)} नग`} sub={t.worth ? `MRP पर ${rs(t.worth)}` : `${t.kinds} तरह के`} />
          <Tile label="इस महीने आया" value={d.owner ? rs(t.month) : `${n0(t.monthIn)} नग`} sub={`${n0(t.monthIn)} नग · लगा ${n0(t.monthOut)}`} />
          <Tile label="आख़िरी ख़रीद" value={<span style={{ fontSize: 17 }}>{fmt(t.last)}</span>} sub={`${t.kinds} तरह की चीज़ें`} />
        </div>
        {kind === 'acc' && d.items.some(x => x.est && x.stock > 0) && <p style={{ ...card, background: '#fffbeb', borderColor: '#fde68a', fontSize: 13, margin: '0 0 10px' }}>⚠️ गाड़ी के साथ दिए Helmet, Leg guard, Seat cover Excel में नग से नहीं लिखे, इसलिए "अभी बचा" असल से ज़्यादा दिख रहा है। एक बार <button type="button" onClick={() => openForm('acc')} style={link}>🔢 गिनकर भर दें</button>। आगे बिक्री फ़ॉर्म में चुनेंगे तो अपने-आप घटेगा।</p>}
        <Loose list={d.loose} items={d.items} reload={load} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 10, alignItems: 'start' }}><Months list={d.months} owner={d.owner} /><TopList items={d.items} owner={d.owner} open={open} /></div>
        <section style={card}><H>🏪 किससे कितना आया</H>{d.by.map(x => <div key={x.name} style={{ display: 'flex', gap: 10, borderTop: `1px solid ${C.line}`, padding: '7px 0', fontSize: 13.5 }}><b style={{ flex: 1 }}>{x.name}</b><span style={small}>{n0(x.n)} बार</span><span style={{ minWidth: 70, textAlign: 'right' }}>{n0(x.q)} नग</span>{d.owner && <b style={{ minWidth: 86, textAlign: 'right' }}>{rs(x.amt)}</b>}</div>)}</section>
        <Sheet d={d} open={open} />
      </>}
    </div>
  );
}
