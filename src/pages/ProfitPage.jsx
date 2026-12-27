// ════════════════════════════════════════════════════════════════════════════
// ProfitPage.jsx — 🆕 💹 असली मुनाफ़ा (सिर्फ़ मालिक): /profit   ?tab=month | have | cost
//   नतीजा      Excel का मुनाफ़ा → क्या-क्या ठीक किया → असली मुनाफ़ा (सीढ़ी वाला चार्ट और टेबल)
//   महीने-वार   हर महीने का ग्राफ़ और पूरी टेबल
//   मेरे पास    खड़ी गाड़ियाँ, parts, accessories, पुरानी गाड़ी, उधार और देनदारी
//   ख़र्च       किस पर कितना, कौन सा ख़र्च एक बार का है, और एक-एक पंक्ति (components/CostBook.jsx)
// हिसाब: GET /api/pnl/true, backend utils/trueProfit.js (नियम वहीं लिखे हैं)
// ════════════════════════════════════════════════════════════════════════════
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { Page, topBtn } from '../components/EntryKit';
import { C, btn, card, chip, BLUE, ORANGE, GOOD, BAD, small, n0, money, monL, Grid, Stat, Head, None, Months, Bars } from '../components/DashKit';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप

const CostBook = lazy(() => import('../components/CostBook'));
const TABS = [['', '📊 नतीजा'], ['month', '📅 महीने-वार'], ['have', '📦 मेरे पास क्या है'], ['cost', '🧾 ख़र्च']];
const full = v => `${v < 0 ? '−' : ''}₹${Math.abs(Math.round(v || 0)).toLocaleString('en-IN')}`, tone = v => (v < 0 ? BAD : GOOD), n1 = v => n0(Math.round(v || 0)), word = v => (v < 0 ? 'घाटा' : 'मुनाफ़ा'), dmy = d => (/^\d{4}-\d\d-\d\d/.test(d || '') ? d.slice(0, 10).split('-').reverse().join('-') : '');
const th = { padding: '8px', textAlign: 'right', borderBottom: `2px solid ${C.line}`, fontSize: 12.5, color: C.sub, whiteSpace: 'nowrap', fontWeight: 800, background: '#f8fafc' }, td = { padding: '8px', textAlign: 'right', whiteSpace: 'nowrap', borderBottom: `1px solid ${C.line}`, fontSize: 13.5 }, first = { textAlign: 'left', position: 'sticky', left: 0, background: '#fff' };
/** cols: [नाम, (r) => क्या दिखे, खाली या शैली] */
function Table({ cols, rows, foot, w = 0 }) {
  return (
    <div style={{ overflowX: 'auto', border: `1px solid ${C.line}`, borderRadius: 12 }}><table style={{ borderCollapse: 'collapse', width: '100%', minWidth: w }}>
      <thead><tr>{cols.map(([h], i) => <th key={h} scope="col" style={{ ...th, ...(i ? {} : { ...first, background: '#f8fafc' }) }}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, j) => <tr key={j}>{cols.map(([h, f, st], i) => <td key={h} style={{ ...td, ...(i ? {} : { ...first, fontWeight: 700, whiteSpace: 'normal', minWidth: 104 }), ...(typeof st === 'function' ? st(r) : st) }}>{f(r)}</td>)}</tr>)}</tbody>
      {foot && <tfoot><tr>{foot.map((x, i) => <td key={i} style={{ ...td, ...(i ? {} : first), fontWeight: 900, background: '#f8fafc', borderBottom: 0 }}>{x}</td>)}</tr></tfoot>}
    </table></div>
  );
}
const Box = ({ children, st }) => <section style={{ ...card, padding: 14, ...st }}>{children}</section>;

/** सीढ़ी: हर क़दम पर मुनाफ़ा कहाँ से कहाँ पहुँचा */
function Stairs({ list }) {
  let at = 0; const rows = list.map(s => { const from = s.total || s.base ? 0 : at; at = s.total ? s.v : from + s.v; return { ...s, from, to: at }; }), lo = Math.min(0, ...rows.flatMap(r => [r.from, r.to])), hi = Math.max(0, ...rows.flatMap(r => [r.from, r.to])), span = hi - lo || 1, x = v => (v - lo) / span * 100;
  return (
    <div role="img" aria-label={rows.map(r => `${r.l} ${full(r.v)}`).join(', ')}>
      {rows.map(r => { const big = r.base || r.total, a = x(Math.min(r.from, r.to)), b = Math.max(1, x(Math.max(r.from, r.to)) - a); return (
        <div key={r.l} style={{ padding: '7px 0', borderTop: r.total ? `2px solid ${C.line}` : 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 14, fontWeight: big ? 900 : 700 }}><span>{r.l}</span><span style={{ whiteSpace: 'nowrap', color: big ? tone(r.v) : C.ink }}>{big ? '' : r.v < 0 ? '' : '+ '}{full(r.v)}</span></div>
          <div style={{ position: 'relative', height: big ? 16 : 12, marginTop: 4, background: '#f1f5f9', borderRadius: 5 }}><i style={{ position: 'absolute', left: `${a}%`, width: `${b}%`, top: 0, bottom: 0, borderRadius: 5, background: big ? tone(r.v) : r.v < 0 ? ORANGE : BLUE }} /><i style={{ position: 'absolute', left: `${x(0)}%`, top: -3, bottom: -3, width: 2, background: C.ink }} /></div>
        </div>); })}
      <div style={small}>काली लकीर = शून्य। उससे बाएँ घाटा, दाएँ मुनाफ़ा।</div>
    </div>
  );
}

function Result({ d, nav, go }) {
  const steps = [...d.steps, { l: 'दुकान का असली हिसाब', v: d.real, total: 1 }, ...(d.home ? [{ l: 'घर का ख़र्च हटाएँ तो', v: d.home }] : []), ...(d.once ? [{ l: 'एक बार का सामान हटाएँ तो', v: d.once }] : []), ...(d.home || d.once ? [{ l: 'रोज़ की दुकान चलाने से', v: d.run, total: 1 }] : [])];
  return (
    <>
      <Box st={{ background: d.real < 0 ? 'linear-gradient(135deg,#7f1d1d,#c62828)' : 'linear-gradient(135deg,#14532d,#15803d)', color: '#fff', border: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 700 }}>{monL(d.from)} से {monL(d.to)} तक, असली {word(d.real)}</div><div style={{ fontSize: 34, fontWeight: 900, lineHeight: 1.25 }}>{full(Math.abs(d.real))}</div>
        <div style={{ fontSize: 14, lineHeight: 1.5 }}>Excel {full(Math.abs(d.xl))} का {word(d.xl)} दिखाती है।{d.home || d.once ? ` घर का ख़र्च और एक बार का सामान अलग रखें तो रोज़ की दुकान से ${full(Math.abs(d.run))} का ${word(d.run)} है।` : ''}</div>
      </Box>
      <Box><Head>📊 Excel से असली हिसाब तक</Head><Stairs list={steps} /></Box>
      <Box><Head>📋 क्या ठीक किया और क्यों</Head>
        <Table cols={[['क्या', r => <>{r.l}<span style={{ display: 'block', ...small, fontWeight: 500 }}>{r.why}</span></>, { whiteSpace: 'normal', minWidth: 210 }], ['रक़म', r => full(r.v), r => ({ fontWeight: 800, color: r.base ? tone(r.v) : C.ink })]]} rows={d.steps} foot={['असली हिसाब', <span key="v" style={{ color: tone(d.real) }}>{full(d.real)}</span>]} /></Box>
      <Box><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(250px,1fr))', gap: '4px 22px' }}><div><Head right={money(d.income.reduce((t, x) => t + x.v, 0))}>💰 कमाई कहाँ से</Head><Bars rows={d.income} val={money} /></div><div><Head right={money(d.spend.reduce((t, x) => t + x.v, 0))}>💸 पैसा कहाँ गया</Head><Bars color={ORANGE} rows={d.spend} val={money} /></div></div></Box>
      {d.note.length > 0 && <Box st={{ background: '#fffaf0', borderColor: '#fcd34d' }}><Head>⚠️ यह देख लें, तब हिसाब और पक्का होगा</Head>{d.note.map(x => <div key={x.t} style={{ padding: '9px 0', borderTop: '1px solid #fde68a' }}><b style={{ fontSize: 14.5 }}>{x.t}</b><div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{x.s}</div>{x.to && <button type="button" onClick={() => nav(x.to)} style={{ ...btn('#fff', C.ink, '#fcd34d'), padding: '6px 12px', fontSize: 13, marginTop: 6 }}>खोलें →</button>}</div>)}</Box>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button type="button" onClick={() => go('have')} style={btn(C.navy)}>📦 बचा सामान देखें</button><button type="button" onClick={() => nav('/dashboard?open=profit')} style={btn('#fff', C.ink, '#cbd5e1')}>Excel वाला P&L →</button></div>
      <p style={{ ...small, marginTop: 10 }}>यह दुकान चलाने के लिए हिसाब है। GST, Income Tax, बैंक ब्याज और बैंक में रखा पैसा इसमें नहीं है। लोन और OD का ब्याज "💼 मेरा पूरा हिसाब" में घटता है।</p>
    </>
  );
}
function ByMonth({ d }) {
  const [w, setW] = useState('real'), [y, setY] = useState(''), ys = [...new Set(d.months.map(x => x.k.slice(0, 4)))], l = d.months.filter(x => !y || x.k.startsWith(y)), S = f => l.reduce((t, x) => t + x[f], 0), best = [...l].sort((a, b) => b[w] - a[w]);
  return (
    <>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>{[['real', 'असली'], ['run', 'रोज़ की दुकान'], ['xl', 'Excel वाला']].map(([k, t]) => <button key={k} type="button" aria-pressed={w === k} onClick={() => setW(k)} style={chip(w === k)}>{t}</button>)}</div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>{['', ...ys].map(k => <button key={k} type="button" aria-pressed={y === k} onClick={() => setY(k)} style={chip(y === k)}>{k || 'सब साल'}</button>)}</div>
      <Grid min={150}><Stat l={`${y || 'अब तक'} कुल`} v={<span style={{ color: tone(S(w)) }}>{money(S(w))}</span>} /><Stat l="फ़ायदे के महीने" v={`${l.filter(x => x[w] > 0).length} / ${l.length}`} /><Stat l="सबसे अच्छा" v={money(best[0][w])} sub={monL(best[0].k)} /><Stat l="सबसे ख़राब" v={money(best.at(-1)[w])} sub={monL(best.at(-1).k)} /></Grid>
      <Box><Head right={l.length > 18 ? 'आख़िरी 18 महीने' : ''}>📈 हर महीने का मुनाफ़ा और घाटा</Head><Months data={l.slice(-18).map(x => ({ k: x.k, v: x[w] }))} sign h={140} series={[{ k: 'v', l: 'मुनाफ़ा', cash: true }]} /></Box>
      <Box><Head>💰 कमाई और 💸 ख़र्च</Head><Months data={l.slice(-12).map(x => ({ k: x.k, a: x.inc, b: x.inc - x.real }))} h={120} series={[{ k: 'a', l: 'कमाई', cash: true, c: BLUE }, { k: 'b', l: 'ख़र्च', cash: true, c: ORANGE }]} /></Box>
      <Head right="दाईं तरफ़ सरकाएँ">📋 पूरी टेबल</Head>
      <Table w={860} rows={[...l].reverse()} cols={[['महीना', r => monL(r.k)], ['गाड़ी', r => r.veh], ['कमाई', r => n1(r.inc)], ['वेतन, किराया', r => n1(r.pay)], ['दुकान ख़र्च', r => n1(r.other)], ['Gift', r => n1(r.gift)], ['Parts बिके', r => n1(r.used)], ['Excel', r => n1(r.xl), r => ({ color: tone(r.xl) })], ['असली', r => n1(r.real), r => ({ fontWeight: 900, color: tone(r.real) })], ['रोज़ की दुकान', r => n1(r.run), r => ({ color: tone(r.run) })]]}
        foot={['कुल', S('veh'), ...['inc', 'pay', 'other', 'gift', 'used', 'xl', 'real', 'run'].map(f => n1(S(f)))]} />
      <p style={{ ...small, marginTop: 8 }}>"वेतन, किराया" में घर का ख़र्च भी है। "रोज़ की दुकान" में घर का और एक बार का सामान नहीं गिना।</p>
    </>
  );
}
function Have({ d, nav }) {
  const [more, setMore] = useState(false), H = d.have.reduce((t, x) => t + x.v, 0), O = d.owe.reduce((t, x) => t + x.v, 0), goods = l => (more ? l : l.slice(0, 12));
  const items = (t, l, n, to, none) => <Box><Head right={n > l.length ? `सबसे महँगे ${l.length}, कुल ${n}` : n ? `${n} तरह के` : ''}>{t}</Head>{l.length ? <Table cols={[['नाम', r => <>{r.n}<span style={{ display: 'block', ...small, fontWeight: 500 }}>{r.no}</span></>], ['बचे', r => `${r.ok ? '' : '≈ '}${n0(r.q)}`], ['क़ीमत', r => full(r.v), { fontWeight: 800 }]]} rows={goods(l)} /> : <None>{none}</None>}<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>{l.length > 12 && <button type="button" onClick={() => setMore(!more)} style={btn('#fff', C.ink, '#cbd5e1')}>{more ? 'कम दिखाएँ' : `और ${l.length - 12} दिखाएँ`}</button>}<button type="button" onClick={() => nav(to)} style={btn(C.navy)}>पूरा stock →</button></div></Box>;
  return (
    <>
      <Grid min={150}>{d.have.map(x => <Stat key={x.l} l={x.l} v={money(x.v)} sub={x.q === null ? '' : `${n0(x.q)} ${x.u}`} onClick={() => nav(x.to)} />)}</Grid>
      <Box><Head right={dmy(d.at)}>📦 कितने का सामान और उधार</Head><Bars rows={d.have.filter(x => x.v > 0)} val={money} />
        <Table cols={[['क्या', r => r.l], ['कितना', r => (r.q === null || r.q === undefined ? '' : `${n0(r.q)} ${r.u}`)], ['रक़म', r => full(r.v), { fontWeight: 800 }]]} rows={d.have} foot={['कुल मेरे पास', '', full(H)]} />
        {d.owe.length > 0 && <><Head>💳 किसका देना है</Head><Table cols={[['किसका', r => r.l], ['रक़म', r => (r.v < 0 ? `${full(-r.v)} लेना` : full(r.v)), r => ({ fontWeight: 800, color: r.v < 0 ? GOOD : BAD })]]} rows={d.owe} foot={['देने के बाद बचा', full(H - O)]} /></>}
        <p style={{ ...small, marginTop: 8 }}>इसमें बैंक और हाथ का पैसा नहीं है। नई गाड़ियाँ मुनाफ़े में नहीं गिनी जातीं, उनकी बचत बिकने पर ही आती है।</p></Box>
      <Box><Head right={`${d.cars.reduce((t, x) => t + x.q, 0)} गाड़ियाँ`}>🏍️ खड़ी गाड़ियाँ, मॉडल से</Head>{d.cars.length ? <><Bars rows={d.cars.slice(0, 10).map(x => ({ l: x.n, v: x.q }))} /><Table w={420} cols={[['मॉडल', r => <>{r.n}<span style={{ display: 'block', ...small, fontWeight: 500 }}>{r.col}</span></>], ['गाड़ी', r => r.q], ['सबसे पुरानी', r => `${r.old} दिन`, r => (r.old > 90 ? { color: BAD, fontWeight: 800 } : null)], ['क़ीमत', r => full(r.v), { fontWeight: 800 }]]} rows={d.cars} foot={['कुल', d.cars.reduce((t, x) => t + x.q, 0), '', full(d.cars.reduce((t, x) => t + x.v, 0))]} /></> : <None>स्टॉक में कोई गाड़ी नहीं।</None>}</Box>
      {items('🔩 Parts', d.parts, d.partsN, '/parts', 'Parts का stock नहीं मिला।')}
      {items('🎁 Accessories, ऐप में दर्ज', d.acc, d.accN, '/parts?tab=acc', 'ऐप में कोई accessory stock में दर्ज नहीं। गिनकर भर दें।')}
      <Box><Head right={d.bikeSold.n ? `${d.bikeSold.n} बिकीं, बचा ${money(d.bikeSold.sale - d.bikeSold.buy)}` : ''}>🚲 पुरानी गाड़ियाँ</Head>{d.bikes.length ? <Table cols={[['गाड़ी', r => <>{r.n}<span style={{ display: 'block', ...small, fontWeight: 500 }}>{r.no}</span></>], ['कब ली', r => dmy(r.d) || '—'], ['ली कितने में', r => full(r.v), { fontWeight: 800 }]]} rows={d.bikes} /> : <None>कोई पुरानी गाड़ी बाक़ी नहीं।</None>}</Box>
      <p style={small}>≈ वाला stock गिना हुआ नहीं है, ख़रीद में से बिक्री घटाकर निकाला है। क़ीमत आपकी ख़रीद के दाम पर है।</p>
    </>
  );
}
function Cost({ d, flip, busy }) {
  const T = d.spend.reduce((t, x) => t + x.v, 0), on = d.big.filter(x => x.on);
  return (
    <>
      <Box><Head right={full(T)}>💸 कुल ख़र्च कहाँ गया</Head><Bars color={ORANGE} rows={[...d.spend].sort((a, b) => b.v - a.v)} val={money} /><Table cols={[['मद', r => r.l], ['रक़म', r => full(r.v), { fontWeight: 800 }], ['हिस्सा', r => `${T ? Math.round(r.v / T * 100) : 0}%`]]} rows={[...d.spend].sort((a, b) => b.v - a.v)} foot={['कुल', full(T), '100%']} /></Box>
      {d.big.length > 0 && <Box><details><summary style={{ cursor: 'pointer', fontWeight: 900, fontSize: 15 }}>🧱 एक बार का सामान चुनें ({on.length} चुने, {money(d.once)})</summary><p style={{ ...small, margin: '6px 0' }}>Tiles, tools, camera जैसा सामान सालों चलता है, रोज़ का ख़र्च नहीं है। जो ग़लत लगे उस पर दबाकर बदलें।</p>
        {d.big.map(x => <label key={x.key} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderTop: `1px solid ${C.line}`, cursor: 'pointer' }}><input type="checkbox" checked={!!x.on} disabled={busy} onChange={() => flip(x)} style={{ width: 22, height: 22, flexShrink: 0 }} /><span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 14, overflowWrap: 'anywhere' }}>{x.n}<span style={{ display: 'block', ...small, fontWeight: 500 }}>{monL(x.m)}</span></span><b style={{ whiteSpace: 'nowrap' }}>{full(x.a)}</b></label>)}</details></Box>}
      <Box><Head>📜 Gift, वेतन, किराया और ख़र्च</Head><Suspense fallback={<None>खुल रहा है…</None>}><CostBook /></Suspense></Box>
    </>
  );
}

export default function ProfitPage() {
  const nav = useNavigate(), [sp, setSp] = useSearchParams(), tab = sp.get('tab') || '', [d, setD] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(() => apiFetch('/api/pnl/true').then(x => { setD(x); setErr(''); }).catch(e => setErr(/404/.test(e.message) ? 'Render पर नया backend अभी नहीं पहुँचा।' : e.message)), []), go = t => { setSp(t ? { tab: t } : {}, { replace: true }); window.scrollTo(0, 0); };
  useEffect(() => { load(); }, [load]);
  useFresh(load);
  const flip = async x => { setBusy(true); setD(o => ({ ...o, big: o.big.map(y => (y.key === x.key ? { ...y, on: !y.on } : y)) })); try { await apiPost('/api/pnl/once', { key: x.key, on: !x.on }); await load(); } catch (e) { setErr(e.message); await load(); } setBusy(false); };
  return (
    <Page icon="💹" title="असली मुनाफ़ा" sub="दुकान सच में कितना कमा रही है, और आपके पास क्या-क्या है" color="#15803d" max={920} right={<button type="button" onClick={load} style={topBtn}>🔄 ताज़ा करें</button>}>
      <div role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>{TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => go(k)} style={chip(tab === k)}>{l}</button>)}</div>
      <button type="button" onClick={() => nav('/my-business')} style={{ ...btn('#0f5132'), width: '100%', textAlign: 'left', marginBottom: 12, padding: '11px 14px', fontSize: 14, lineHeight: 1.4 }}>💼 MD Automobile, फ़ाइनेंस, लोन और पेंशन मिलाकर देखें ›</button>
      {err && <div role="alert" style={{ ...card, color: '#b91c1c', background: '#fef2f2', borderColor: '#fecaca', fontWeight: 700 }}>⚠️ {err}</div>}
      {!d && !err && <Box><None>⏳ हिसाब बन रहा है…</None></Box>}
      {d?.none && <Box><b>अभी कोई महीना नहीं आया।</b><p style={small}>इंपोर्ट केंद्र में Excel एक बार चुनें, हिसाब यहीं बन जाएगा।</p><button type="button" onClick={() => nav('/data-import')} style={btn(C.green)}>📥 इंपोर्ट केंद्र</button></Box>}
      {d?.miss?.length > 0 && <div style={{ ...card, background: '#fffaf0', fontSize: 13.5 }}>⚠️ यह हिस्सा अभी नहीं आया, इसलिए हिसाब अधूरा है: {d.miss.join(', ')}। थोड़ी देर बाद ताज़ा करें।</div>}
      {d && !d.none && (tab === 'month' ? <ByMonth d={d} /> : tab === 'have' ? <Have d={d} nav={nav} /> : tab === 'cost' ? <Cost d={d} flip={flip} busy={busy} /> : <Result d={d} nav={nav} go={go} />)}
    </Page>
  );
}
