// ════════════════════════════════════════════════════════════════════════════
// VehDashboard.jsx — 🏍️ Vehicle Sales (route: /veh-dashboard)      ?tab=list|stock  ?svc=0|1|2|3|4  ?bill=<ग्राहक id>
// ════════════════════════════════════════════════════════════════════════════
//   📊 हिसाब    बिक्री के graph · किसने कितनी बार सर्विस कराई · सर्विस का मुनाफ़ा · सबसे ज़्यादा लगे parts
//   📋 गाड़ियाँ   हर बिकी गाड़ी: कितनी बार सर्विस, अगली कब, फ़ोन / WhatsApp, Tax Invoice, सुधारें
//   🚚 स्टॉक     VehicleStockPage        🚲 पुरानी गाड़ियाँ → ग्राहक पेज (एक ही जगह)
// 🆕 पहले यह पेज सारे ग्राहक मँगाकर फ़ोन में गिनता था (और भारी chart library खोलता था). अब तैयार हिसाब एक ही request में आता है:
//    server GET /api/home/vehicles → utils/pageData.js
// ════════════════════════════════════════════════════════════════════════════
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../utils/apiConfig';
import { Page, topBtn, Err } from '../components/EntryKit';
import { C, btn, card, chip, fld, fmt, small, n0, money, monL, Months, Bars, None, GOOD, BAD, BLUE, ORANGE, tel } from '../components/DashKit';
import { Box, Wall, Donut, Legend, top5 } from '../components/DashCharts';
import BottomSheet from '../components/BottomSheet';
import VehicleBill from '../components/VehicleBill';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप

const VehicleStockPage = lazy(() => import('./VehicleStockPage'));
const me = () => { try { return JSON.parse(localStorage.getItem('vpSession') || '{}'); } catch { return {}; } };
const AMBER = '#b45309', rs = v => `${v < 0 ? '−' : ''}₹${Math.abs(Math.round(v || 0)).toLocaleString('en-IN')}`;
const clean = m => String(m || '').toUpperCase().replace(/[-\s]*OBD\s*2B?/i, '').replace(/\s+/g, ' ').trim() || 'लिखा नहीं';
const thisMonth = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 7);
const FOOT = '\n\n📍 V P HONDA, नरसिंहगढ़ रोड, परवलिया सड़क, भोपाल\n📞 9713394738';
const first = n => { const w = String(n || '').trim().split(/\s+/)[0] || ''; return w.charAt(0) + w.slice(1).toLowerCase(); };
const waOf = r => `नमस्ते ${first(r.name)} जी 🙏\n\n${r.n === 0 ? `आपकी *${clean(r.m)}* ${fmt(r.d)} को ली गई थी, पर उसकी *पहली सर्विस* अभी तक नहीं हुई है। समय पर सर्विस से इंजन और माइलेज दोनों ठीक रहते हैं, और warranty भी बनी रहती है।` : `आपकी *${clean(r.m)}* की पिछली सर्विस ${fmt(r.last)} को हुई थी।${r.next ? ` अगली सर्विस ${fmt(r.next)} के आसपास है।` : ''}`}\n\nकब लाना चाहेंगे, बता दें, हम समय रख देंगे।${FOOT}`;
const SVC = [['', 'सब'], ['0', 'एक भी नहीं'], ['new', 'अभी नई (30 दिन)'], ['1', '1 बार'], ['2', '2 बार'], ['3', '3 बार'], ['4', '4 या ज़्यादा']];
const inSvc = (r, k) => (!k ? true : r.n === null ? false : k === '0' ? r.n === 0 && r.age > 30 : k === 'new' ? r.n === 0 && r.age <= 30 : k === '4' ? r.n >= 4 : r.n === Number(k));

export default function VehDashboard() {
  const nav = useNavigate(), [sp, setSp] = useSearchParams(), user = me(), owner = user.role === 'admin';
  const tab = ['list', 'stock'].includes(sp.get('tab')) ? sp.get('tab') : sp.get('svc') !== null ? 'list' : 'board', [range, setRange] = useState('all');
  const [d, setD] = useState(null), [err, setErr] = useState(''), [bill, setBill] = useState('');
  const load = useCallback(() => apiFetch(`/api/home/vehicles?range=${range}`).then(x => { setD(x); setErr(''); }).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)), [range]);
  useEffect(() => { load(); }, [load]);
  useFresh(load);
  useEffect(() => { try { localStorage.removeItem('vpCustomers'); } catch { /* */ } }, []);      // पुराना पेज फ़ोन में ग्राहकों की copy छोड़ता था — अब ज़रूरत नहीं
  useEffect(() => { const id = sp.get('bill'); if (!id) return; setSp({ tab: 'list' }, { replace: true }); setBill(id); }, [sp, setSp]);      // पता पहले साफ़, फिर खिड़की
  const go = (t, more = {}) => { setSp(t === 'board' ? {} : { tab: t, ...more }, { replace: true }); window.scrollTo(0, 0); };
  const billFor = d?.rows.find(r => r.id === bill);

  return (
    <Page icon="🏍️" title="Vehicle Sales" sub="कितनी बिकीं, किसने सर्विस कराई, कौन-सा part ज़्यादा लगा, कितना मुनाफ़ा" color="#b91c1c"
      right={<><button type="button" onClick={() => nav('/sale-form')} style={topBtn}>➕ नई बिक्री</button>{owner && <button type="button" onClick={() => nav('/data-import')} style={topBtn}>📥 Excel से लाएँ</button>}<button type="button" onClick={() => nav('/customers?tab=oldBikes')} style={topBtn}>🚲 पुरानी गाड़ियाँ</button></>}>
      <div role="tablist" style={{ display: 'flex', gap: 6, marginBottom: 10, marginRight: 56, overflowX: 'auto' }}>{[['board', '📊 हिसाब'], ['list', `📋 गाड़ियाँ${d ? ` ${d.rows.length}` : ''}`], ['stock', '🚚 स्टॉक']].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => go(k)} style={{ ...chip(tab === k), whiteSpace: 'nowrap' }}>{l}</button>)}</div>
      <Err>{err}</Err>
      {tab === 'stock' ? <Suspense fallback={<None>⏳ स्टॉक आ रहा है…</None>}><VehicleStockPage user={user} embedded /></Suspense>
        : !d ? !err && <section style={{ ...card, textAlign: 'center', padding: 28, color: C.sub }}>⏳ हिसाब आ रहा है…</section>
          : tab === 'list' ? <List rows={d.rows} owner={owner} start={sp.get('svc') || ''} openBill={setBill} reload={load} />
            : <Board d={d} owner={owner} range={range} setRange={setRange} pick={k => go('list', { svc: k })} />}
      {bill && <BottomSheet title={`🧾 ${billFor?.name || 'गाड़ी'} का Tax Invoice`} close={() => { setBill(''); load(); }}><VehicleBill key={bill} saleId={bill} /></BottomSheet>}
    </Page>
  );
}

function Board({ d, owner, range, setRange, pick }) {
  const nav = useNavigate(), s = d.sales, v = d.svc, p = d.profit, parts = d.parts, [by, setBy] = useState('byQ'), T = thisMonth(), months = s.months.map(m => m.k).reverse();
  const HL = ['एक भी नहीं', '1 बार', '2 बार', '3 बार', '4 या ज़्यादा'], maxH = Math.max(1, ...v.hist.map(h => h.n)), when = range === 'all' ? 'अब तक' : d.label;
  const fin = [{ l: 'फ़ाइनेंस', v: s.fin, c: BLUE }, { l: 'नक़द', v: s.n - s.fin, c: ORANGE }], list = parts?.[by] || [];
  return (
    <>
      <div style={{ ...card, marginRight: 56, padding: '10px 12px' }}>
        <div style={{ fontSize: 15, lineHeight: 1.6 }}>{when} <b>{n0(s.n)} गाड़ियाँ</b> बिकीं।{v.known > 0 && <> {n0(v.known)} में से <b style={{ color: GOOD }}>{n0(v.came)} सर्विस पर आ चुकीं</b>, <b style={{ color: BAD }}>{n0(v.never)} एक बार भी नहीं आईं</b>।</>}{p?.n > 0 && <> {when} सर्विस से मुनाफ़ा <b style={{ color: p.pft < 0 ? BAD : GOOD }}>{rs(p.pft)}</b>।</>}</div>
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10, alignItems: 'center' }}>
        {[['all', 'अब तक'], ['year', 'इस साल'], ['month', 'इस महीने']].map(([k, l]) => <button key={k} type="button" aria-pressed={range === k} onClick={() => setRange(k)} style={chip(range === k)}>{l}</button>)}
        <select value={/^\d{4}-\d\d$/.test(range) ? range : ''} onChange={e => setRange(e.target.value || 'all')} aria-label="महीना चुनें" style={{ ...fld, width: 'auto', marginTop: 0, padding: '8px 9px', fontSize: 14 }}><option value="">महीना चुनें</option>{months.filter(m => m !== T).map(m => <option key={m} value={m}>{monL(m)}</option>)}</select>
      </div>
      <Wall>
        <Box t="📈 हर महीने कितनी बिकीं" r={s.years.map(y => `${y.y}: ${y.n}`).join(' · ')} wide><Months data={s.months.map(m => ({ k: m.k, n: m.n }))} series={[{ k: 'n', l: 'गाड़ियाँ', c: BLUE, u: 'गाड़ियाँ' }]} /></Box>
        <Box t="🔧 किसने कितनी बार सर्विस कराई" r={`कुल ${n0(v.visits)} सर्विस`} wide>
          {v.known ? <>{v.hist.map(h => (
            <button key={h.k} type="button" onClick={() => pick(h.k ? String(h.k) : '0')} aria-label={`${HL[h.k]}: ${h.n} गाड़ियाँ, सूची देखें`} style={{ display: 'grid', gridTemplateColumns: '86px 1fr 62px', gap: 8, alignItems: 'center', width: '100%', background: 'none', border: 'none', padding: '5px 0', cursor: 'pointer', font: 'inherit', color: C.ink, textAlign: 'left' }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{HL[h.k]}</span><span style={{ height: 16, background: C.bg, borderRadius: 5 }}><span style={{ display: 'block', height: 16, borderRadius: 5, width: `${Math.max(2, h.n / maxH * 100)}%`, background: h.k ? BLUE : ORANGE }} /></span><b style={{ textAlign: 'right', fontSize: 14 }}>{n0(h.n)} <span style={{ color: C.blue }}>›</span></b></button>))}
            <div style={{ ...small, marginTop: 6 }}>{v.early > 0 && `"एक भी नहीं" में ${v.early} गाड़ियाँ 30 दिन से नई हैं, उनका समय अभी आया नहीं। `}{v.others.cars > 0 && `बाहर की ${n0(v.others.cars)} गाड़ियों की ${n0(v.others.visits)} सर्विस अलग हुई हैं।`}</div></> : <None>सर्विस का हिसाब अभी नहीं मिला।</None>}
        </Box>
        {p && <Box t="💰 सर्विस से कितना मुनाफ़ा" r={when} wide>
          {p.n ? <>
            <div style={{ fontSize: 28, fontWeight: 900, color: p.pft < 0 ? BAD : GOOD, lineHeight: 1.2 }}>{rs(p.pft)}</div>
            <div style={{ fontSize: 13.5, margin: '6px 0 8px' }}>{[[`${n0(p.n)} सर्विस bill`, rs(p.amt)], ['GST हटाकर', rs(p.tax)], ['इनमें लगे parts की ख़रीद लागत', `− ${rs(p.cost)}`]].map(([a, b]) => <div key={a} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '3px 0', borderTop: `1px solid ${C.line}` }}><span style={{ color: C.sub }}>{a}</span><b style={{ whiteSpace: 'nowrap' }}>{b}</b></div>)}</div>
            <Bars val={rs} rows={[{ l: 'Parts बेचकर', v: p.fromGoods, c: p.fromGoods < 0 ? BAD : BLUE }, { l: 'लेबर, धुलाई, consumable से', v: p.fromWork, c: ORANGE }]} />
          </> : <None>{when} कोई सर्विस bill दर्ज नहीं।</None>}
          <div style={{ marginTop: 10 }}><b style={{ fontSize: 13 }}>हर महीने का मुनाफ़ा</b><Months data={p.months.map(m => ({ k: m.k, v: m.pft }))} sign h={92} series={[{ k: 'v', l: 'मुनाफ़ा', cash: true }]} note={c => { const m = p.months.find(x => x.k === c.k); return m ? ` · ${m.n} bill` : ''; }} /></div>
          <details style={{ marginTop: 8 }}><summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 13 }}>यह कैसे गिना?</summary><div style={{ ...small, lineHeight: 1.6, marginTop: 4 }}>हर part की लागत = bill से पहले की आख़िरी ख़रीद का दाम। {p.est > 0 && `${rs(p.est)} के parts की ख़रीद दर्ज नहीं मिली, उनकी लागत बाक़ी parts के औसत से मानी है। `}{p.blank > 0 && `₹0 वाले ${p.blank} bill इसमें कुछ नहीं जोड़ते। `}मैकेनिक का वेतन, किराया और बिजली इसमें नहीं घटे हैं, वे Dashboard के मुनाफ़े (P&L) में हैं। P&L में ख़रीदा हुआ सारा माल घटता है, यहाँ सिर्फ़ वह जो गाड़ियों में लगा।</div></details>
        </Box>}
        {parts && <Box t="🔩 सबसे ज़्यादा लगे parts" r={when} wide>
          <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>{[['byQ', 'कितने नग'], ['byV', 'कितनी रक़म'], ...(owner ? [['byP', 'कितना मुनाफ़ा']] : [])].map(([k, l]) => <button key={k} type="button" aria-pressed={by === k} onClick={() => setBy(k)} style={{ ...chip(by === k), padding: '5px 10px', fontSize: 12.5 }}>{l}</button>)}</div>
          {list.length ? <Bars val={by === 'byQ' ? x => `${n0(x)} नग` : rs} rows={list.slice(0, 10).map(x => ({ l: x.name, s: by === 'byQ' ? rs(x.v) : x.work ? '' : `${n0(x.q)} नग`, v: by === 'byQ' ? x.q : by === 'byV' ? x.v : x.p }))} /> : <None>{when} कोई part नहीं लगा।</None>}
          <button type="button" onClick={() => nav('/parts')} style={{ ...btn('#fff', C.ink, C.line), marginTop: 8, padding: '8px 11px', fontSize: 13 }}>📦 Parts इन्वेंटरी खोलें</button>
        </Box>}
        <Box t="🏍️ कौन-सा मॉडल" r={when}><Donut rows={top5(s.models.map(m => ({ l: clean(m.m), v: m.n })))} mid={n0(s.n)} sub="गाड़ियाँ" /><Legend rows={top5(s.models.map(m => ({ l: clean(m.m), v: m.n })))} /></Box>
        <Box t="🏦 फ़ाइनेंस या नक़द" r={when}><Donut rows={fin} mid={n0(s.n)} sub="गाड़ियाँ" /><Legend rows={fin} />{owner && s.amt > 0 && <div style={{ ...small, marginTop: 8 }}>बिक्री की रक़म {money(s.amt)}</div>}</Box>
      </Wall>
    </>
  );
}

const csv = rows => { const q = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }, keys = Object.keys(rows[0]); return `\ufeff${[keys.join(','), ...rows.map(r => keys.map(k => q(r[k])).join(','))].join('\r\n')}`; };
function List({ rows, owner, start, openBill, reload }) {
  const nav = useNavigate(), [svc, setSvc] = useState(start), [q, setQ] = useState(''), [model, setModel] = useState(''), [mon, setMon] = useState(''), [old, setOld] = useState(start === '0'), [n, setN] = useState(20), [msg, setMsg] = useState('');
  useEffect(() => { setSvc(start); setOld(false); }, [start]);
  useEffect(() => { setN(20); }, [svc, q, model, mon, old]);
  const models = useMemo(() => [...new Set(rows.map(r => clean(r.m)))].sort(), [rows]), years = useMemo(() => [...new Set(rows.map(r => r.d.slice(0, 7)).filter(Boolean))].sort().reverse(), [rows]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase(), k = t.replace(/[^a-z0-9]/g, ''), l = rows.filter(r => inSvc(r, svc) && (!model || clean(r.m) === model) && (!mon || r.d.startsWith(mon)) && (!t || r.name.toLowerCase().includes(t) || (k.length > 2 && [r.ph, r.reg, r.billNo].some(x => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '').includes(k)))));
    return old ? [...l].reverse() : l;
  }, [rows, svc, q, model, mon, old]);
  const act = { ...btn('#fff', C.ink, C.line), padding: '8px 10px', fontSize: 13 };
  const save = () => { if (!list.length) return; const u = URL.createObjectURL(new Blob([csv(list.map(r => ({ 'नाम': r.name, 'फ़ोन': r.ph, 'मॉडल': r.m, 'गाड़ी नंबर': r.reg, 'बिक्री': r.d, 'कितनी सर्विस': r.n ?? '', 'आख़िरी सर्विस': r.last, 'KM': r.km || '', 'अगली सर्विस': r.next })))], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a'); a.href = u; a.download = 'VPHonda_gaadi_service.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
  const del = async r => { if (!window.confirm(`${r.name} की बिक्री हटाएँ? यह वापस नहीं आएगी।`)) return; try { await apiFetch(`/api/customers/${r.id}`, { method: 'DELETE' }); setMsg('✅ हट गई'); reload(); } catch (e) { setMsg('❌ ' + e.message); } };
  return (
    <>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 नाम, फ़ोन या गाड़ी नंबर" aria-label="गाड़ी खोजें" style={{ ...fld, marginTop: 0, marginBottom: 8, width: 'calc(100% - 56px)' }} />
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6 }}>{SVC.map(([k, l]) => <button key={k} type="button" aria-pressed={svc === k} onClick={() => setSvc(k)} style={{ ...chip(svc === k), whiteSpace: 'nowrap', flexShrink: 0 }}>{k ? '🔧 ' : ''}{l} {n0(rows.filter(r => inSvc(r, k)).length)}</button>)}</div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '4px 0 8px' }}>
        <select value={model} onChange={e => setModel(e.target.value)} aria-label="मॉडल" style={{ ...fld, flex: '1 1 130px', width: 'auto', marginTop: 0, padding: 8, fontSize: 14 }}><option value="">सब मॉडल</option>{models.map(m => <option key={m}>{m}</option>)}</select>
        <select value={mon} onChange={e => setMon(e.target.value)} aria-label="कब बिकी" style={{ ...fld, flex: '1 1 130px', width: 'auto', marginTop: 0, padding: 8, fontSize: 14 }}><option value="">कभी भी बिकी</option>{years.map(m => <option key={m} value={m}>{monL(m)}</option>)}</select>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}><b style={{ fontSize: 14 }}>{n0(list.length)} गाड़ियाँ</b><button type="button" onClick={() => setOld(!old)} style={{ ...act, padding: '6px 10px' }}>{old ? '⬆️ पुरानी पहले' : '⬇️ नई पहले'}</button><button type="button" onClick={save} disabled={!list.length} style={{ ...act, padding: '6px 10px' }}>⬇️ Excel</button></div>
      {svc === '0' && list.length > 0 && <div style={{ ...card, background: '#fff7ed', borderColor: '#fed7aa', fontSize: 13.5, lineHeight: 1.55 }}>इन गाड़ियों को बिके 30 दिन से ज़्यादा हो गए और एक भी सर्विस दर्ज नहीं है। 💬 दबाते ही संदेश लिखा हुआ खुलेगा। कहीं और सर्विस करा ली हो तो ग्राहक के पन्ने पर दर्ज कर दें।</div>}
      {msg && <div role="status" style={{ fontWeight: 800, marginBottom: 8, color: msg.startsWith('❌') ? BAD : GOOD }}>{msg}</div>}
      {!list.length && <section style={{ ...card, textAlign: 'center', padding: 24 }}><b>इसमें कोई गाड़ी नहीं मिली।</b></section>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,320px),1fr))', gap: 8 }}>
        {list.slice(0, n).map(r => { const p = tel(r.ph), none = r.n === 0 && r.age > 30; return (
          <article key={r.id} style={{ ...card, margin: 0, borderLeft: `5px solid ${r.n === null ? C.line : none ? BAD : r.n === 0 ? AMBER : GOOD}` }}>
            <button type="button" onClick={() => nav(`/customer-profile/${r.id}`)} style={{ display: 'flex', width: '100%', gap: 8, background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', font: 'inherit', color: C.ink }}>
              <span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 15.5, overflowWrap: 'anywhere' }}>{r.name}</b><span style={{ ...small, display: 'block' }}>{[clean(r.m), r.v, r.reg].filter(Boolean).join(' · ')}</span></span>
              <span style={{ textAlign: 'center', flexShrink: 0, minWidth: 58 }}><b style={{ fontSize: 20, color: none ? BAD : C.ink }}>{r.n ?? '—'}</b><span style={{ ...small, display: 'block', fontSize: 11.5 }}>सर्विस</span></span></button>
            <div style={{ fontSize: 13, lineHeight: 1.6, margin: '5px 0 8px' }}>{r.d ? <>बिकी {fmt(r.d)} <span style={{ color: C.sub }}>({r.age} दिन पहले)</span></> : 'बिक्री की तारीख़ नहीं'}<br />{r.n > 0 ? <>आख़िरी सर्विस {fmt(r.last)}{r.km ? ` · ${n0(r.km)} KM` : ''}</> : <b style={{ color: none ? BAD : AMBER }}>{none ? 'एक भी सर्विस नहीं कराई' : r.n === 0 ? `पहली सर्विस ${fmt(r.next)} तक` : 'सर्विस का पता नहीं'}</b>}{r.n > 0 && r.next ? <> · अगली {fmt(r.next)}</> : ''}{owner && r.price ? <><br />दाम {rs(r.price)}{r.fin ? ` · ${r.fin}` : ''}</> : ''}</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {p ? <><a href={`tel:${p}`} style={{ ...act, textDecoration: 'none', color: GOOD }}>📞 {p}</a><a href={`https://wa.me/91${p}?text=${encodeURIComponent(waOf(r))}`} target="_blank" rel="noreferrer" aria-label={`${r.name} को WhatsApp`} style={{ ...act, textDecoration: 'none' }}>💬</a></> : <span style={{ ...act, color: C.sub }}>📵 नंबर नहीं</span>}
              {owner && <><button type="button" onClick={() => (r.bill ? nav(`/invoice/${r.bill}`) : openBill(r.id))} aria-label={`${r.name} का Tax Invoice`} style={{ ...act, ...(r.bill ? { borderColor: '#86efac' } : {}) }}>🧾 {r.bill ? 'bill' : 'bill बनाएँ'}</button><button type="button" onClick={() => nav(`/sale-form?id=${r.id}`)} aria-label={`${r.name} सुधारें`} style={act}>✏️</button><button type="button" onClick={() => del(r)} aria-label={`${r.name} हटाएँ`} style={{ ...act, color: BAD }}>🗑️</button></>}
            </div>
          </article>); })}
      </div>
      {list.length > n && <button type="button" onClick={() => setN(n + 40)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', padding: 13, marginTop: 8 }}>और दिखाएँ ({n0(list.length - n)} बाक़ी)</button>}
    </>
  );
}
