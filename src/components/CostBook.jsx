// ════════════════════════════════════════════════════════════════════════════
// CostBook.jsx — 🧾 Gift, वेतन, किराया और दुकान का ख़र्च, एक-एक पंक्ति 🆕
//   Dashboard → 💹 मुनाफ़ा, और वेतन वाले पेज का "ख़र्च" टैब, दोनों जगह यही
//   Excel की Gift_other, Expense, Sallery sheet + ऐप में डाला ख़र्च (जो Excel में अभी नहीं)
// डेटा: GET /api/pnl/costs (सिर्फ़ मालिक). इन्हीं पंक्तियों का जोड़ मुनाफ़े में जाता है: backend utils/costBook.js
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../utils/apiConfig';
import { C, btn, card, chip, fld, ORANGE, small, money, n0, monL, Grid, Stat, Head, None, Months, Bars } from './DashKit';
import { EXPENSE_CATS } from '../utils/expenseCats';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप

const KIND = [['', 'सब'], ['staff', '👷 वेतन'], ['rent', '🏠 किराया'], ['home', '🏡 घर'], ['gift', '🎁 Gift'], ['other', '🧾 दुकान का ख़र्च']], NAME = { staff: 'वेतन', rent: 'किराया', home: 'घर', gift: 'Gift', other: 'दुकान का ख़र्च' }, XL = { gift: 'Gift_other', pay: 'Sallery', other: 'Expense' };
const day = d => (/^\d{4}-\d\d-\d\d$/.test(d || '') ? d.split('-').reverse().join('-') : ''), cat = c => (EXPENSE_CATS.find(x => x[0] === c) || [])[2];

export default function CostBook({ total }) {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [k, setK] = useState(''), [m, setM] = useState(''), [q, setQ] = useState(''), [n, setN] = useState(30), [by, setBy] = useState('');
  const load = () => apiFetch('/api/pnl/costs').then(setD).catch(e => { if (!d) setErr(e.message); });
  useEffect(() => { load(); }, []);      // eslint-disable-line react-hooks/exhaustive-deps
  useFresh(load);
  const all = useMemo(() => [...(d?.rows || []).map(x => ({ ...x, g: x.k === 'pay' ? x.c || 'staff' : x.k })), ...(d?.app || []).map(x => ({ ...x, n: x.n || cat(x.cat) || 'ख़र्च', g: 'other', app: 1 }))], [d]);
  if (err) return <None>⚠️ ख़र्च का ब्योरा नहीं आया: {err}</None>;
  if (!d) return <None>ख़र्च का ब्योरा आ रहा है…</None>;
  if (!d.rows.length) return <div style={{ ...card, background: '#fffaf0', borderColor: '#fcd34d' }}><b>Gift, ख़र्च और वेतन का ब्योरा अभी नहीं आया।</b><p style={{ ...small, margin: '4px 0 0' }}>इंपोर्ट केंद्र में वही Excel एक बार चुनें। तीनों sheet अपने-आप पढ़ी जाएँगी और हर ख़र्च यहाँ दिखेगा।{d.app.length ? ` ऐप में डाले ${d.app.length} ख़र्च (${money(d.app.reduce((t, x) => t + x.a, 0))}) मुनाफ़े में गिने जा रहे हैं।` : ''}</p></div>;

  const months = [...new Set(all.map(x => x.m))].sort(), sum = l => l.reduce((t, x) => t + (Number(x.a) || 0), 0), inTime = all.filter(x => !m || x.m === m || x.m.slice(0, 4) === m), T = g => sum(inTime.filter(x => x.g === g));
  const find = q.trim().toLowerCase(), key = x => (!x.s && (x.g === 'other' || x.g === 'gift') ? x.n.toUpperCase() : x.n);
  const base = inTime.filter(x => (!k || x.g === k) && (!find || `${x.n} ${x.t || ''}`.toLowerCase().includes(find))), list = base.filter(x => !by || key(x) === by).sort((a, b) => b.m.localeCompare(a.m) || (b.d || '').localeCompare(a.d || '') || b.a - a.a);
  const names = [...base.reduce((M, x) => M.set(key(x), (M.get(key(x)) || 0) + x.a), new Map())].map(([l, v]) => ({ l, v })).sort((a, b) => b.v - a.v), home = sum(all.filter(x => x.g === 'home')), shown = all.filter(x => !k || x.g === k), pick = f => { f(); setN(30); setBy(''); };
  return (
    <div data-cost-book>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>{KIND.map(([x, l]) => <button key={x} type="button" aria-pressed={k === x} onClick={() => pick(() => setK(x))} style={chip(k === x)}>{l}</button>)}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
        <select aria-label="कब का" value={m} onChange={e => pick(() => setM(e.target.value))} style={fld}><option value="">शुरू से अब तक</option>{[...new Set(months.map(x => x.slice(0, 4)))].reverse().map(y => <option key={y} value={y}>पूरा {y}</option>)}{[...months].reverse().map(x => <option key={x} value={x}>{monL(x)}</option>)}</select>
        <input aria-label="ख़र्च खोजें" value={q} onChange={e => pick(() => setQ(e.target.value))} placeholder="खोजें, जैसे tiles" style={fld} />
      </div>
      <Grid min={150}>{['staff', 'rent', 'home', 'gift', 'other'].filter(g => !k || g === k).map(g => <Stat key={g} l={NAME[g]} v={money(T(g))} />)}<Stat l="कुल" v={money(k ? T(k) : sum(inTime))} /></Grid>
      {!k && !m && home > 0 && Number.isFinite(total) && <p style={{ ...small, margin: '0 0 10px' }}>Excel घर का {money(home)} भी दुकान के ख़र्च में गिनता है। उसे हटाकर देखें तो अब तक कुल {money(total + home)} बनता है, अभी {money(total)} है।</p>}
      {d.diffs.length > 0 && <div style={{ ...card, background: '#fffaf0', borderColor: '#fcd34d' }}><b style={{ fontSize: 14 }}>⚠️ Excel का जोड़ इन महीनों में ग़लत है, यहाँ और मुनाफ़े में सही वाला लगा है</b>{d.diffs.map(x => <div key={x.m + x.k} style={{ fontSize: 13.5, marginTop: 5 }}>{monL(x.m)}, {XL[x.k]} sheet: Excel में {money(x.xl)}, पंक्तियों का जोड़ <b>{money(x.real)}</b> ({money(Math.abs(x.real - x.xl))} {x.real > x.xl ? 'छूटा था' : 'दो बार गिना था'})</div>)}</div>}
      {!m && <><Head right="महीने पर दबाएँ">📅 महीने-वार</Head><Months data={months.slice(-18).map(x => ({ k: x, v: sum(shown.filter(r => r.m === x)) }))} series={[{ k: 'v', l: 'ख़र्च', cash: true, c: ORANGE }]} h={90} /></>}
      <Head right={names.length > 8 ? `सबसे बड़े 8, कुल ${names.length}` : ''}>किस पर कितना</Head><Bars color={ORANGE} rows={names.slice(0, 8)} val={money} />
      <Head right={`${n0(list.length)} ख़र्च · ${money(sum(list))}`}>📜 एक-एक ख़र्च</Head>
      {names.length > 1 && <select aria-label="किसका" value={by} onChange={e => { setBy(e.target.value); setN(30); }} style={{ ...fld, marginBottom: 8 }}><option value="">सब नाम</option>{names.map(x => <option key={x.l} value={x.l}>{x.l} · {money(x.v)}</option>)}</select>}
      {list.slice(0, n).map((x, i) => (
        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '9px 2px', borderTop: i ? `1px solid ${C.line}` : 'none' }}>
          <span style={{ minWidth: 0 }}><b style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{x.n}</b><span style={{ display: 'block', ...small }}>{[monL(x.m), day(x.d) && x.d.slice(0, 7) === x.m ? day(x.d) : '', NAME[x.g], x.t, x.app ? 'ऐप में डाला, Excel में नहीं' : ''].filter(Boolean).join(' · ')}</span></span>
          <b style={{ whiteSpace: 'nowrap', fontSize: 14.5 }}>{money(x.a)}</b>
        </div>))}
      {!list.length && <None>यहाँ कोई ख़र्च नहीं।</None>}
      {list.length > n && <button type="button" onClick={() => setN(n + 60)} style={{ ...btn('#fff', C.ink, '#cbd5e1'), width: '100%', marginTop: 8 }}>और दिखाएँ ({list.length - n} बाक़ी)</button>}
      <p style={{ ...small, marginTop: 10 }}>{d.file ? `${d.file} से, ${day(d.at.slice(0, 10))} को आया। ` : ''}2024 के महीनों का ब्योरा Excel में नहीं है, इसलिए वहाँ सिर्फ़ महीने का जोड़ है।</p>
    </div>
  );
}
