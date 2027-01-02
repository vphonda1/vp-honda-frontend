// ════════════════════════════════════════════════════════════════════════════
// Dashboard.jsx — 🪞 VP Honda का एकमात्र Dashboard: पूरे ऐप का आईना
// ════════════════════════════════════════════════════════════════════════════
// इसमें मिल गए: पुराना Dashboard (7 टैब), Reports & Analytics, और Admin पेज के आँकड़े.
//
//   परत 1  ऊपर: एक वाक्य में आज का हाल
//   परत 2  KPI: हर विभाग का एक बटन (दो-दो एक पंक्ति में) — आँकड़ा, पिछली बार से फ़र्क़, और 12 महीने का छोटा graph
//          बटन दबाओ → वहीं पूरा ब्योरा; उसी में 📋 पूरी सूची, ⬇️ Excel और उस पेज का बटन
//   परत 3  ⚠️ अभी ध्यान दें: ज़रूरत के क्रम में (आज ही → इस हफ़्ते → जान लें)
//   परत 4  📊 पूरा ऐप एक नज़र में: सारे graph खुलते ही सामने (components/DashCharts.jsx)
//
// सारे आँकड़े एक ही request से: GET /api/home (server: utils/homeData.js). वही हिसाब जो हर पेज पर और "कुछ भी मदद" में है.
// पुराने link भी चलते हैं: /dashboard?tab=profit, /reports …   सीधा कोई हिस्सा: /dashboard?open=staff
// ════════════════════════════════════════════════════════════════════════════
import { pageBg } from '../utils/ui3d';      // 🆕 🎨
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, apiPut } from '../utils/apiConfig';
import { visibleInterval } from '../utils/pollControl';
import { openForm } from '../utils/formDock';
import { C, btn, card, chip, fmt, BLUE, ORANGE, GOOD, BAD, small, n0, money, monL, Delta, Grid, Stat, Head, None, Months, Bars, Line, leftText, FullList, Sheet, Acts, Go, DayStrip, DayKey, Spark, Strip, GREY } from '../components/DashKit';

const DashCharts = lazy(() => import('../components/DashCharts'));
const PnlBook = lazy(() => import('../components/PnlBook'));
const CostBook = lazy(() => import('../components/CostBook'));      // 🆕 🧾
const HomeTeam = lazy(() => import('../components/StaffMonth').then(m => ({ default: m.HomeTeam })));      // 🆕 🏆 स्टाफ़ का टारगेट, रिज़ल्ट
const OnePage = lazy(() => import('../components/OnePage'));      // 🆕 📄 पूरा सार, एक पन्ने की PDF

const RANGES = [['today', 'आज'], ['yesterday', 'कल'], ['week', '7 दिन'], ['month', 'यह महीना'], ['lastmonth', 'पिछला महीना'], ['year', 'यह साल'], ['all', 'अब तक']];
const OLD = { profit: 'profit', payroll: 'staff', insights: 'sales', vehicles: 'sales', customers: 'cust', parts: 'parts' };      // पुराने ?tab=
const LV = { 1: ['आज ही', '#b91c1c', '#fef2f2'], 2: ['इस हफ़्ते', '#b45309', '#fffbeb'], 3: ['जान लें', '#1d4ed8', '#eff6ff'] };
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* जगह न हो */ } } };
const clock = ms => new Date(ms).toLocaleTimeString('hi-IN', { hour: 'numeric', minute: '2-digit' });
const share = (a, b) => (b ? `${Math.round(a / b * 100)}%` : '0%');

// ── 🏍️ बिक्री ─────────────────────────────────────────────────────────────────
function Sales({ d, x, reload }) {
  const g = d.goal, [edit, setEdit] = useState(false), old = useMemo(() => { const t = new Date(); return store.get('vp_targets')?.[`${t.getFullYear()}-${t.getMonth()}`] || {}; }, []);
  const goal = g ? { n: g.n || Number(old.sales) || 0, amt: g.amt || (g.n ? 0 : Number(old.revenue) || 0) } : null, pace = goal?.n ? Math.round(goal.n / g.days * g.day) : 0;
  return (
    <>
      <Grid>
        <Stat l={`${x.label} बिकीं`} v={d.n} sub={<Delta now={d.n} prev={d.prev} was />} to="/veh-dashboard" />
        <Stat l="फ़ाइनेंस / कैश" v={`${d.fin} / ${d.n - d.fin}`} sub={d.n ? `${share(d.fin, d.n)} फ़ाइनेंस` : ''} />
        {d.amt > 0 && <Stat l="बिकी गाड़ियों की क़ीमत" v={money(d.amt)} sub={`औसत ${money(d.amt / Math.max(1, d.n))}`} />}
        <Stat l="गाड़ी के bill" v={d.bill.n} sub={money(d.bill.amt)} to="/invoice-management" />
        {d.stock ? <Stat l="नई गाड़ियाँ स्टॉक में" v={d.stock.n} sub={d.stock.aged ? `${d.stock.aged} पर 60 दिन से ज़्यादा` : 'सब नई'} tone={d.stock.aged ? '#b45309' : ''} to="/vehicle-stock" /> : <Stat l="गाड़ी स्टॉक" v="—" sub="Excel import करें" to="/data-import" />}
        {d.old > 0 && <Stat l="पुरानी गाड़ियाँ" v={d.old} sub="Exchange वाली" to="/customers" />}
      </Grid>
      <Head right={d.years.map(y => `${y.y}: ${y.n}`).join(' · ')}>📈 महीने-वार बिक्री</Head>
      <Months data={d.months} series={[{ k: 'n', l: 'गाड़ियाँ', u: 'गाड़ियाँ', c: BLUE }]} on={x.from?.slice(0, 7)} />
      {g && <>
        <Head right={`${g.days - g.day} दिन बाक़ी`}>🎯 इस महीने का लक्ष्य</Head>
        {goal.n > 0 ? <>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}><b>{g.done} / {goal.n} गाड़ियाँ</b><b style={{ color: g.done >= pace ? GOOD : '#b45309' }}>{share(g.done, goal.n)}</b></div>
          <div style={{ height: 10, background: C.bg, borderRadius: 5, marginTop: 4, position: 'relative' }}><div style={{ height: 10, borderRadius: 5, width: `${Math.min(100, g.done / goal.n * 100)}%`, background: g.done >= pace ? GOOD : '#d97706' }} /><i title="आज तक यहाँ होना चाहिए" style={{ position: 'absolute', top: -3, bottom: -3, width: 2, background: C.ink, left: `${Math.min(99, pace / goal.n * 100)}%` }} /></div>
          <div style={{ ...small, marginTop: 4 }}>आज तक {pace} होनी चाहिए थीं — {g.done >= pace ? 'रफ़्तार ठीक है ✅' : `${pace - g.done} पीछे`}{goal.amt > 0 && g.doneAmt > 0 ? ` · रक़म ${money(g.doneAmt)} / ${money(goal.amt)}` : ''}</div>
        </> : <None>अभी लक्ष्य नहीं लिखा।</None>}
        <div style={{ ...small, marginTop: 2 }}>इसी रफ़्तार से महीने के अंत तक क़रीब <b style={{ color: C.ink }}>{g.guess}</b> गाड़ियाँ। पिछले 6 महीने का औसत {g.avg}।</div>
        {edit ? <GoalForm goal={goal} done={() => { setEdit(false); reload(); }} close={() => setEdit(false)} /> : <button type="button" onClick={() => setEdit(true)} style={{ ...chip(false), marginTop: 6 }}>✏️ लक्ष्य {goal.n ? 'बदलें' : 'लिखें'}</button>}
      </>}
      {d.models.length > 0 && <><Head right={d.more ? `और ${d.more} मॉडल` : ''}>🏷️ कौन-सा मॉडल कितना बिका</Head><Bars rows={d.models.map(m => ({ l: m.m, v: m.n, s: m.avg ? `औसत ${money(m.avg)}` : '' }))} /></>}
      {d.stock?.models.length > 0 && <><Head right={`आईं ${d.stock.in} · बिकीं ${d.stock.sold}`}>🚚 स्टॉक में कौन-सी</Head><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{d.stock.models.map(m => <span key={m.m} style={{ border: `1px solid ${m.age > 60 ? '#fcd34d' : C.line}`, background: m.age > 60 ? '#fffbeb' : C.soft, borderRadius: 99, padding: '5px 10px', fontSize: 13 }}>{m.m} <b>{m.n}</b>{m.age > 60 ? ` · ${m.age} दिन` : ''}</span>)}</div></>}
      {d.last.length > 0 && <><Head>🆕 आख़िरी बिक्री</Head>{d.last.map(l => <Line key={l.id} name={l.name} sub={`${l.sub}${l.fin ? ' · फ़ाइनेंस' : ''}`} right={fmt(l.d)} phone={l.phone} to={`/customer-profile/${l.id}`} />)}</>}
      <Acts><FullList type="sales" range={x.range} /><FullList type="stock" range={x.range} label="🚚 स्टॉक सूची" /><Sheet what="sales" range={x.range} name="bikri" /><Go to="/veh-dashboard">Veh Sales पेज →</Go></Acts>
    </>
  );
}
function GoalForm({ goal, done, close }) {
  const [n, setN] = useState(goal.n || ''), [amt, setAmt] = useState(goal.amt || ''), [e, setE] = useState(''), inp = { border: `1px solid ${C.line}`, borderRadius: 9, padding: 9, fontSize: 16, width: '100%', boxSizing: 'border-box', marginTop: 3 };
  const save = async () => { try { await apiPut('/api/home/goal', { sales: Number(n), amount: Number(amt) || 0 }); done(); } catch (x) { setE(x.message); } };
  return <div style={{ border: `1px solid ${C.line}`, borderRadius: 11, padding: 10, marginTop: 8, background: C.soft }}>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 13, fontWeight: 800 }}><label>गाड़ियाँ *<input inputMode="numeric" value={n} onChange={v => setN(v.target.value)} style={inp} /></label><label>रक़म ₹ (चाहें तो)<input inputMode="numeric" value={amt} onChange={v => setAmt(v.target.value)} style={inp} /></label></div>
    {e && <div role="alert" style={{ color: BAD, fontWeight: 800, fontSize: 13, marginTop: 6 }}>{e}</div>}
    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}><button type="button" onClick={save} style={btn(C.green)}>सेव करें</button><button type="button" onClick={close} style={btn('#fff', C.ink, C.line)}>रहने दें</button></div>
  </div>;
}

// ── 🔧 सर्विस ─────────────────────────────────────────────────────────────────
function Service({ d, x }) {
  const u = d.due, people = u ? (u.top.length ? u.top : u.late) : [];
  return (
    <>
      <Grid>
        <Stat l={`${x.label} सर्विस हुईं`} v={d.n} sub={<Delta now={d.n} prev={d.prev} was />} to="/veh-dashboard" />
        <Stat l="Free / Paid" v={`${d.free} / ${d.paid}`} sub={d.other ? `${d.other} में लिखा नहीं` : ''} />
        <Stat l="सर्विस bill" v={d.bill.n} sub={d.bill.amt !== undefined ? <>{money(d.bill.amt)} <Delta now={d.bill.amt} prev={d.bill.prevAmt} cash /></> : ''} to="/invoice-management" />
        {d.shop && <Stat l="🎫 वर्कशॉप में खड़ी" v={d.shop.n} sub={[d.shop.ready && `${d.shop.ready} तैयार`, d.shop.late && `${d.shop.late} देर`].filter(Boolean).join(' · ') || 'जॉब कार्ड'} tone={d.shop.late ? BAD : ''} to="/job-cards" />}
        {d.never > 0 && <Stat l="एक भी सर्विस नहीं" v={d.never} sub="बिके 30 दिन से ज़्यादा" tone="#b45309" to="/veh-dashboard?svc=0" />}
        {u && <><Stat l="आज सर्विस है" v={u.today} sub={`कल ${u.tomorrow}`} tone={u.today ? BAD : ''} to="/reminders?type=service" /><Stat l="7 दिन में" v={u.week} to="/reminders?type=service" /><Stat l="समय निकल चुका" v={u.overdue} sub={d.lapsed ? `बहुत पुराने ${d.lapsed} अलग` : ''} tone={u.overdue ? '#b45309' : ''} to="/reminders?type=service" /></>}
      </Grid>
      <Head right="सर्विस की असली तारीख़ से">📈 महीने-वार सर्विस</Head>
      <Months data={d.months} series={[{ k: 'n', l: 'सर्विस', u: 'सर्विस', c: BLUE }]} on={x.from?.slice(0, 7)} />
      {people.length > 0 && <><Head right="📞 से सीधे फ़ोन">🔔 इन्हें याद करें</Head>{people.slice(0, 6).map(p => <Line key={p.id} name={p.name} sub={[p.what, p.vehicle].filter(Boolean).join(' · ')} right={leftText(p.left)} tone={p.left < 0 ? BAD : ''} phone={p.phone} to={`/reminders?type=service&rid=${encodeURIComponent(p.id)}`} />)}</>}
      {d.need.length > 0 && <><Head>🔩 आने वाली सर्विस में कम पड़ेंगे</Head>{d.need.map((p, i) => <Line key={i} name={p.name} sub={`चाहिए ${p.need} · बचे ${p.stock}`} right={`${p.short} कम`} tone={BAD} to="/reminders?type=parts" />)}</>}
      {d.last.length > 0 && <><Head>🧾 आख़िरी bill</Head>{d.last.map(l => <Line key={l.id} name={l.name} sub={`#${l.no} · ${l.sub}`} right={l.amt !== undefined ? <>{money(l.amt)}<span style={{ ...small, display: 'block' }}>{fmt(l.d)}</span></> : fmt(l.d)} to={`/invoice/${l.id}`} />)}</>}
      <Acts>{d.bill.amt !== undefined && <FullList type="jobcard" range={x.range} label="📋 सारे bill" />}<FullList type="servicedue" range="week" label="🔔 7 दिन में किसकी" /><FullList type="servicedue" range="all" status="overdue" label="⏰ निकल चुकी" />{d.bill.amt !== undefined && <Sheet what="service" range={x.range} name="service" />}<Go to="/reminders?type=service">Reminders →</Go></Acts>
    </>
  );
}

// ── 🔩 Parts ─────────────────────────────────────────────────────────────────
function Parts({ d, x }) {
  return (
    <>
      <Grid>
        <Stat l={`${x.label} लगे`} v={`${n0(d.used.q)} नग`} sub={<>{money(d.used.v)} <Delta now={d.used.q} prev={d.used.prev} /></>} to="/parts?tab=moves" />
        {d.came.map(c => <Stat key={c.k} l={c.k === 'acc' ? 'Accessories आईं' : 'Parts आए'} v={`${n0(c.q)} नग`} sub={c.v !== undefined ? money(c.v) : ''} to={c.k === 'acc' ? '/parts?tab=acc' : '/parts?tab=buy'} />)}
        <Stat l="ख़त्म" v={d.out} sub={`${n0(d.total)} तरह के parts`} tone={d.out ? BAD : ''} to="/parts?tab=list&show=out" />
        <Stat l="कम बचे" v={d.low} sub="15 दिन से कम चलेंगे" tone={d.low ? '#b45309' : ''} to="/parts?tab=list&show=low" />
        {d.dem?.n > 0 && <Stat l="📝 ग्राहकों की डिमांड" v={d.dem.n} sub={d.dem.call ? `${d.dem.call} का आ गया, बताना है` : `${d.dem.ask} का मँगाना है`} tone={d.dem.call || d.dem.late ? BAD : '#b45309'} to="/parts?tab=demand" />}
        <Stat l="दुकान में माल" v={money(d.value)} sub="MRP पर" to="/parts" />
      </Grid>
      {d.from?.length > 0 && <><Head right={x.label}>🏪 किससे आया</Head>{d.from.map(f => <Line key={f.k + f.name} name={f.name} sub={`${f.k === 'acc' ? '🎁 Accessories' : '🔩 Parts'} · आख़िरी ${fmt(f.d)}`} right={f.v !== undefined ? <>{money(f.v)}<span style={{ ...small, display: 'block', fontWeight: 500 }}>{n0(f.q)} नग</span></> : `${n0(f.q)} नग`} to={`/parts?tab=${f.k === 'acc' ? 'acc' : 'buy'}&from=${encodeURIComponent(f.name)}`} />)}</>}
      <Head right="नग में">📈 महीने-वार आया और लगा</Head>
      <Months data={d.months} series={[{ k: 'in', l: 'आया', c: BLUE }, { k: 'out', l: 'लगा', c: ORANGE }]} on={x.from?.slice(0, 7)} />
      {d.order.length > 0 && <><Head right="पिछले 90 दिन में लगे">🛒 मँगाने हैं</Head>{d.order.map((p, i) => <Line key={i} name={p.name} sub={`${p.no} · 90 दिन में ${n0(p.use)} लगे`} right={p.left > 0 ? `${n0(p.left)} बचे` : 'ख़त्म'} tone={p.left > 0 ? '#b45309' : BAD} to={`/parts?tab=list&q=${encodeURIComponent(p.no || p.name)}`} />)}</>}
      {d.top.length > 0 && <><Head right={x.label}>🔧 सबसे ज़्यादा लगे</Head><Bars color={ORANGE} rows={d.top.map(p => ({ l: p.name, v: p.q, s: money(p.v) }))} val={v => `${n0(v)} नग`} /></>}
      <Acts><FullList type="parts" range={x.range} label="📋 ख़त्म और कम" /><FullList type="parts" status="used" range={x.range} label="🔧 क्या लगा" /><FullList type="parts" status="bought" range={x.range} label="🧾 क्या आया" /><Sheet what="parts" range={x.range} name="parts" /><Go to="/parts">Parts इन्वेंटरी →</Go></Acts>
    </>
  );
}

// ── 👥 ग्राहक ─────────────────────────────────────────────────────────────────
function Cust({ d, x }) {
  return (
    <>
      <Grid>
        <Stat l="कुल ग्राहक" v={n0(d.total)} to="/customers" />
        <Stat l={`${x.label} नए`} v={d.n} sub={<Delta now={d.n} prev={d.prev} />} to="/customers" />
        {d.msg && <Stat l="📨 आज संदेश गए" v={d.msg.on ? n0(d.msg.sent) : 'बंद'} sub={d.msg.on ? (d.msg.wa ? `${d.msg.wa} WhatsApp से भेजने हैं` : 'अपने-आप') : 'चालू करने के लिए दबाएँ'} to="/reminders?v=auto" />}
        <Stat l="सर्विस वाली गाड़ियाँ" v={n0(d.cars)} sub={`हमारी बेची ${n0(d.ours)} · बाहर की ${n0(d.cars - d.ours)}`} to="/customers?tab=outside" />
        <Stat l="6 महीने में आईं" v={n0(d.six)} sub={d.cars ? `${share(d.six, d.cars)} गाड़ियाँ चालू ग्राहक` : ''} tone={GOOD} />
        <Stat l="बहुत दिन से नहीं आए" v={n0(d.lapsed)} sub="फ़ोन करें तो लौट सकते हैं" tone={d.lapsed ? '#b45309' : ''} to="/reminders?type=old" />
        <Stat l={`${x.label} इंक्वायरी`} v={d.enq.n} sub={d.enq.n ? `${d.enq.won} बिकीं (${share(d.enq.won, d.enq.n)})` : d.enq.total ? `अब तक ${d.enq.total}` : 'अभी दर्ज नहीं होतीं'} to="/visitors" />
      </Grid>
      <Head right={d.follow.n ? `${d.follow.n} बाक़ी` : ''}>📞 इंक्वायरी: आज फ़ोन करना है</Head>
      {d.follow.top.length ? d.follow.top.map((f, i) => <Line key={i} name={f.name} sub={f.sub} right={fmt(f.d)} phone={f.phone} to="/visitors" />) : <None>आज कोई फ़ॉलो-अप बाक़ी नहीं ✅</None>}
      <Acts><FullList type="customers" range={x.range} label="📋 नए ग्राहक" /><FullList type="enquiry" range={x.range} label="👁️ इंक्वायरी" /><Go to="/reminders?v=list">📇 नंबर, ईमेल →</Go><Go to="/reminders?type=call&f=quote">📋 Quotation follow-up →</Go><Go to="/customers?tab=outside">बाहर की गाड़ियाँ →</Go><Go to="/customers">ग्राहक पेज →</Go></Acts>
    </>
  );
}

// ── 💰 पैसा ──────────────────────────────────────────────────────────────────
function Money({ d, x }) {
  return (
    <>
      <Grid min={124}>
        <Stat l="ग्राहकों से लेना" v={money(d.due.amt)} sub={`${d.due.n} ग्राहक${d.due.def ? ` · ${d.due.def} डिफ़ॉल्टर` : ''}`} tone={d.due.amt ? '#b45309' : ''} to="/payments" />
        {d.soon && <Stat l="तारीख़ निकल गई" v={d.soon.overdue} sub={`आज ${d.soon.today} · 7 दिन में ${d.soon.week}`} tone={d.soon.overdue ? BAD : ''} to="/reminders?type=payment" />}
        <Stat l={`${x.label} रसीदें`} v={money(d.in.rc)} sub={<>{d.in.n} रसीदें <Delta now={d.in.rc} prev={d.in.prev} cash /></>} to="/received-payments" />
        <Stat l="किस्त / उधारी में जमा" v={money(d.in.tr)} sub="Payment Tracker" to="/payments" />
        {d.bills && <><Stat l="गाड़ी के bill" v={money(d.bills.veh.v)} sub={`${d.bills.veh.n} bill`} to="/invoice-management" /><Stat l="सर्विस / parts bill" v={money(d.bills.svc.v)} sub={`${d.bills.svc.n} bill`} to="/invoice-management" /></>}
      </Grid>
      {d.in.modes.length > 0 && <><Head>कैसे आया</Head><Bars rows={d.in.modes.map(m => ({ l: m.k, v: m.v }))} val={money} /></>}
      {d.went && <Went d={d.went} x={x} />}
      {d.sura && <><Head right={`${fmt(d.sura.z)} तक`}>🤝 सुराना से हिसाब</Head><Grid min={124}><Stat l="Statement से" v={money(Math.abs(d.sura.stmt))} sub={d.sura.stmt > 0 ? 'आपको देना' : 'सुराना को देना'} to="/surana" /><Stat l="आपके Ledger से" v={money(Math.abs(d.sura.ledger))} sub={d.sura.ledger > 0 ? 'आपको देना' : 'सुराना को देना'} to="/surana" /><Stat l="गड़बड़ी" v={d.sura.n} sub={`फ़र्क़ ${money(Math.abs(d.sura.diff))}${d.sura.open ? ' · Opening ग़लत' : ''}`} tone={d.sura.n ? BAD : GOOD} to="/surana?tab=bad" />{d.sura.pft && <Stat l="margin में बचा" v={money(d.sura.pft.tot)} sub={`${n0(d.sura.pft.n)} गाड़ियाँ, EW और accessories घटाकर`} tone={d.sura.pft.tot < 0 ? BAD : GOOD} to="/surana?tab=pft" />}</Grid>{d.sura.top?.slice(0, 4).map((r, i) => <Line key={i} name={r.t} sub={r.why} right={money(r.v)} tone={BAD} to="/surana?tab=bad" />)}</>}
      <Head>⏳ सबसे ज़्यादा किससे लेना है</Head>
      {d.due.top.length ? d.due.top.map((r, i) => <Line key={i} name={r.name} sub={r.sub} right={money(r.amt)} tone="#b45309" phone={r.phone} to="/payments" />) : <None>किसी से कुछ बाक़ी नहीं ✅</None>}
      {d.last.length > 0 && <><Head>🧾 आख़िरी रसीदें</Head>{d.last.map((r, i) => <Line key={i} name={r.name} sub={`${r.sub} · ${fmt(r.d)}`} right={money(r.amt)} to="/received-payments" />)}</>}
      <Acts><FullList type="pending" range="all" label="📋 किससे कितना लेना" /><FullList type="payments" range={x.range} label="🧾 रसीदें" /><Sheet what="money" range="all" name="baaki" /><Go to="/payments">Payments →</Go></Acts>
    </>
  );
}
const Went = ({ d, x }) => (d.total ? <><Head right={`कुल ${money(d.total)}`}>💸 {x.label} कितना गया</Head><Bars color={ORANGE} rows={d.list.filter(l => l.v).map(l => ({ l: l.k, v: l.v }))} val={money} /></> : null);

// ── 💹 मुनाफ़ा ────────────────────────────────────────────────────────────────
/** 🆕 असली मुनाफ़ा पेज का आँकड़ा, यहीं एक लाइन में */
function RealLine({ range }) {
  const nav = useNavigate(), [t, setT] = useState(null); useEffect(() => { let on = true; apiFetch('/api/pnl/true').then(v => on && setT(v)).catch(() => {}); return () => { on = false; }; }, []);
  if (!t || t.none) return null;
  const [a, b = a] = String(range || '').split('|'), l = t.months.filter(m => !a || (m.k >= a && m.k <= b)), v = l.reduce((s, m) => s + m.real, 0); if (!l.length) return null;
  return <button type="button" onClick={() => nav('/profit')} style={{ ...btn(v < 0 ? '#b91c1c' : '#15803d'), width: '100%', textAlign: 'left', marginBottom: 12, padding: '11px 14px', lineHeight: 1.45 }}><span style={{ fontSize: 15 }}>💹 इसी समय का असली {v < 0 ? 'घाटा' : 'मुनाफ़ा'}: {money(Math.abs(v))}</span><span style={{ display: 'block', fontSize: 12.5, fontWeight: 600 }}>ऊपर Excel का है। इसमें बचा सामान, पुरानी गाड़ी और दोहरी कटौती ठीक की है। दबाकर देखें →</span></button>;
}
/** 🆕 💼 तीनों धंधे, लोन, पेंशन मिलाकर: "मेरा पूरा हिसाब" का नतीजा, सबसे ऊपर. पहले पिछला याद रखा, फिर पूरा पन्ना आने के बाद नया */
function AllLine({ ready }) {
  const KEY = 'vp_home_sab', nav = useNavigate(), [t, setT] = useState(() => store.get(KEY));
  useEffect(() => { if (!ready) return undefined; let on = true; apiFetch('/api/my-book/line').then(v => { if (on) { setT(v); store.set(KEY, v); } }).catch(() => {}); return () => { on = false; }; }, [ready]);
  if (!t?.need) return null;
  const left = [!t.need.md && 'MD Automobile', !t.need.fin && 'फ़ाइनेंस', !t.need.loans && 'लोन'].filter(Boolean), has = t.biz !== null, word = v => (v < 0 ? 'घाटा' : 'मुनाफ़ा'), who = left.length === 3 ? 'VP Honda में' : left.length ? 'जितना जुड़ा है उसमें' : 'सब मिलाकर धंधे में';
  return (<>
    <button type="button" onClick={() => nav('/my-business')} style={{ ...btn(!has ? C.navy : t.biz < 0 ? '#b91c1c' : '#0f6b3c'), width: '100%', textAlign: 'left', marginBottom: 8, padding: '11px 14px', lineHeight: 1.45 }}>
      <span style={{ fontSize: 15.5 }}>💼 {has ? `${monL(t.m)}: ${who} ${word(t.biz)} ${money(Math.abs(t.biz))}` : 'मेरा पूरा हिसाब: तीनों धंधे, लोन, पेंशन'}</span>
      <span style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>{left.length ? `${left.join(', ')} जोड़ना बाक़ी है →` : has ? `इस साल अब तक ${word(t.tot)} ${money(Math.abs(t.tot))}, ${t.all} में से ${t.good} महीने फ़ायदे में →` : 'दबाकर देखें →'}</span>
    </button>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(104px,1fr))', gap: 8, marginBottom: 10 }}>{[['/my-business', '📊 एक पेज में सब'], ['/my-business?tab=loan', '🏦 खाते, लोन'], ['/my-business?tab=month', '📆 हर महीना'], ['/gst', '🧾 GST'], ['/itr', '📘 ITR'], ['/bills', '📸 पक्के बिल'], ['/my-business?tab=match', '✅ मिलान']].map(([k, l]) => <button key={k} type="button" onClick={() => nav(k)} style={{ ...btn('#fff', C.ink, C.line), padding: '10px 6px', fontSize: 13.5 }}>{l}</button>)}</div>
  </>);
}
function Profit({ d, x, user }) {
  const [book, setBook] = useState(false), [cost, setCost] = useState(false), when = d.label?.includes('|') ? `${monL(d.label.slice(0, 7))} – ${monL(d.label.slice(8))}` : monL(d.label);
  if (d.none) return <><None>P&L अभी नहीं आया। इंपोर्ट केंद्र से Excel की Summary लाएँ, फिर हर महीना यहीं दिखेगा।</None><Went d={d.went} x={x} /><Acts><Go to="/data-import">📥 इंपोर्ट केंद्र</Go></Acts></>;
  return (
    <>
      {!d.hit && <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, padding: '8px 10px', fontSize: 13.5, marginBottom: 10 }}>इस समय का P&L Excel से अभी नहीं आया। नीचे आख़िरी महीना <b>{when}</b> है।</div>}
      <Grid min={124}>
        <Stat l={`मुनाफ़ा · ${when}`} v={<span style={{ color: d.pft < 0 ? BAD : GOOD }}>{money(d.pft)}</span>} sub={<Delta now={d.pft} prev={d.prev} cash was />} tone={d.pft < 0 ? BAD : GOOD} />
        <Stat l="कमाई" v={money(d.inc)} sub={`${d.veh} गाड़ियाँ`} /><Stat l="ख़र्च" v={money(d.exp)} sub={d.inc ? `कमाई का ${share(d.exp, d.inc)}` : ''} />
        <Stat l="फ़ायदे के महीने" v={`${d.good} / ${d.all}`} sub={`अब तक कुल ${money(d.total)}`} />
      </Grid>
      <RealLine range={d.label} />
      <Head right="ऊपर मुनाफ़ा, नीचे घाटा">📈 महीने-वार</Head>
      <Months data={d.months} sign h={120} series={[{ k: 'v', l: 'मुनाफ़ा', cash: true }]} on={d.label?.slice(-7)} note={m => ` · कमाई ${money(m.inc)} · ख़र्च ${money(m.exp)}`} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(250px,1fr))', gap: '0 18px' }}>
        <div><Head>कमाई कहाँ से</Head><Bars rows={d.income} val={money} /></div><div><Head>ख़र्च कहाँ</Head><Bars color={ORANGE} rows={d.spend} val={money} />{d.buy?.length > 1 && <div style={{ ...small, marginTop: 4 }}>Parts ख़रीद में: {d.buy.map(b => `${b.name} ${money(b.v)}`).join(' · ')}</div>}</div>
      </div>
      <Went d={d.went} x={x} />
      <div style={{ ...small, marginTop: 8 }}>कमाई और ख़रीद Excel की Summary से है। Gift, वेतन, किराया और ख़र्च एक-एक पंक्ति के जोड़ से। "कितना गया" ऐप में दर्ज भुगतान से है, इसलिए वह अलग है।</div>
      <Acts><button type="button" aria-expanded={cost} onClick={() => setCost(!cost)} style={chip(cost)}>🧾 Gift, वेतन, किराया, ख़र्च का ब्योरा</button><button type="button" aria-expanded={book} onClick={() => setBook(!book)} style={chip(book)}>📒 पूरा P&L खाता (सुधारें)</button><Sheet what="profit" range="all" name="pnl" label="P&L Excel" /><Sheet what="pays" range={x.range} name="vetan_diya" label="दिया वेतन Excel" /><Go to="/data-import">📥 Excel import →</Go></Acts>
      {cost && <div style={{ borderTop: `2px solid ${C.line}`, marginTop: 14, paddingTop: 12 }}><Suspense fallback={<None>ब्योरा खुल रहा है…</None>}><CostBook total={d.total} /></Suspense></div>}
      {book && <Suspense fallback={<None>खाता खुल रहा है…</None>}><PnlBook user={user} /></Suspense>}
    </>
  );
}

// ── 👔 स्टाफ़ ─────────────────────────────────────────────────────────────────
const NOW = { in: ['काम पर', '#dcfce7', '#166534'], out: ['चले गए', '#e0f2fe', '#075985'], leave: ['छुट्टी पर', '#fce7f3', '#9d174d'], no: ['नहीं आए', '#fee2e2', '#b91c1c'] };
function Staff({ d, x, owner }) {
  const nav = useNavigate();
  return (
    <>
      <Grid>
        <Stat l="आज आए" v={`${d.here} / ${d.total}`} sub={[d.late && `${d.late} देर से`, d.leave && `${d.leave} छुट्टी पर`].filter(Boolean).join(' · ') || 'सब समय पर'} to={owner ? '/attendance-dashboard' : '/staff-management'} />
        {d.sop && <Stat l="दैनिक रिपोर्ट" v={`${d.sop.submitted} / ${d.sop.total}`} sub="आज जमा" to="/sop" />}
        <Stat l="छुट्टी के आवेदन" v={d.todo.length} sub="फ़ैसला बाक़ी" tone={d.todo.length ? BAD : ''} to="/leave" />
        {d.pay && <><Stat l="वेतन देना (आज तक)" v={money(d.pay.staff)} sub={`महीने का ${money(d.pay.monthly)}`} to="/salary-management" /><Stat l="किराया देना" v={money(d.pay.rent)} to="/salary-management" /><Stat l="इस महीने दिया" v={money(d.pay.paid)} to="/salary-management" /></>}
      </Grid>
      <Head right={monL(d.key)}>🗓️ कौन कितने दिन आया, कैसे आया</Head>
      <DayKey />
      {d.rows.map(r => { const [t, bg, fg] = r.st === 'no' && d.sunday ? ['रविवार', '#e0e7ff', '#3730a3'] : NOW[r.st]; return (
        <div key={r.id} style={{ borderTop: `1px solid ${C.line}`, padding: '9px 0' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <b style={{ fontSize: 14.5 }}>{r.name}</b><span style={small}>{r.pos}</span>
            <span style={{ marginLeft: 'auto', background: bg, color: fg, borderRadius: 99, padding: '2px 9px', fontSize: 12.5, fontWeight: 800 }}>{t}{r.in ? ` ${r.in}${r.out ? `–${r.out}` : ''}` : ''}{r.late ? ' · देर से' : ''}</span>
          </div>
          {r.m && <div style={{ fontSize: 13, marginTop: 3 }}><b>{r.m.came}</b> दिन आए ({r.m.of} काम के दिन) · छुट्टी <b>{r.m.off}</b> · देर <b>{r.m.late}</b>{r.due !== undefined && <button type="button" onClick={() => nav(`/salary-management?staff=${encodeURIComponent(r.name)}`)} style={{ background: 'none', border: 'none', padding: 0, marginLeft: 6, color: C.blue, fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>{r.due >= 0 ? `देना ${money(r.due)}` : `${money(-r.due)} ज़्यादा दिया`} →</button>}</div>}
          <DayStrip m={r.m} />
        </div>); })}
      {!d.rows.length && <None>स्टाफ़ की सूची ख़ाली है।</None>}
      {d.todo.length > 0 && <><Head>🌴 छुट्टी: फ़ैसला बाक़ी</Head>{d.todo.map((l, i) => <Line key={i} name={l.name} sub={`${fmt(l.from)}${l.to !== l.from ? ` – ${fmt(l.to)}` : ''} · ${l.days} दिन${l.why ? ` · ${l.why}` : ''}`} right={l.st === 'manager_ok' ? 'मालिक के पास' : 'मैनेजर के पास'} to="/leave" />)}</>}
      {d.lead?.length > 0 && <><Head right="इंसेंटिव से">🏆 किसने कितना बेचा</Head>{d.lead.map((l, i) => <Line key={l.name} name={`${i + 1}. ${l.name}`} sub={`${l.units} गाड़ियाँ`} right={money(l.amt)} to="/staff-management" />)}</>}
      <Acts>{owner && <FullList type="salary" range={x.range} label="💵 किसे कितना देना" />}<FullList type="sop" range="today" label="📘 दैनिक रिपोर्ट" /><Sheet what="staff" range={x.range} name="staff" /><Go to={owner ? '/attendance-dashboard' : '/staff-management'}>हाज़िरी →</Go>{owner && <Go to="/salary-management">वेतन →</Go>}</Acts>
    </>
  );
}

// ── 🙋 स्टाफ़ का अपना हाल ─────────────────────────────────────────────────────
const LVST = { pending: '⏳ मैनेजर के पास', manager_ok: '⏳ मालिक के पास', approved: '✅ मंज़ूर' };
function Me({ d }) {
  return (
    <>
      <Grid>
        <Stat l="आज" v={d.in || 'नहीं लगी'} sub={d.in ? `${d.out ? `गए ${d.out}` : 'काम पर'}${d.late ? ' · देर से' : ''}` : 'हाज़िरी लगाएँ'} tone={d.in ? GOOD : BAD} to="/staff-management" />
        {d.m && <><Stat l={monL(d.key)} v={`${d.m.came} दिन`} sub={`${d.m.of} काम के दिन`} /><Stat l="छुट्टी / देर" v={`${d.m.off} / ${d.m.late}`} /></>}
        {d.due !== undefined && <Stat l="मेरा वेतन बाक़ी" v={money(Math.max(0, d.due))} sub="आज तक" to="/staff-management" />}
      </Grid>
      <DayStrip m={d.m} /><DayKey />
      <Head>📌 मेरे काम</Head>{d.tasks.length ? d.tasks.map(t => <Line key={t.id} name={t.t} sub={t.c} right={fmt(t.d)} to="/dashboard?brief=1" />) : <None>कोई काम बाक़ी नहीं ✅</None>}
      {d.leave.length > 0 && <><Head>🌴 मेरी छुट्टी</Head>{d.leave.map((l, i) => <Line key={i} name={`${fmt(l.from)}${l.to !== l.from ? ` – ${fmt(l.to)}` : ''}`} sub={`${l.days} दिन`} right={LVST[l.st]} to="/leave" />)}</>}
      <Acts><Go to="/dashboard?brief=1">📋 आज का काम</Go><Go to="/leave">🌴 छुट्टी</Go><Go to="/sop">📘 दैनिक रिपोर्ट</Go></Acts>
    </>
  );
}

// ── 🛡️ बीमा, RTO, काग़ज़ ───────────────────────────────────────────────────────
function Legal({ d }) {
  const i = d.ins, r = d.rto, f = d.docs;
  return (
    <>
      <Grid>
        {r && <><Stat l="RTO बाक़ी" v={r.has ? r.n : '—'} sub={r.has ? (r.noins ? `${r.noins} का बीमा नहीं हुआ` : `${r.last} जल्दी कराने हैं`) : 'Excel import करें'} to="/rto" /><Stat l="RTO पेनल्टी" v={r.penalty} tone={r.penalty ? BAD : ''} to="/rto" /></>}
        {i && <><Stat l="बीमा ख़त्म" v={i.overdue} sub={`30 दिन में ${i.month}`} tone={i.overdue ? BAD : ''} to="/reminders?type=insurance-renewal" /><Stat l="7 दिन में बीमा" v={i.week} to="/reminders?type=insurance-renewal" /></>}
        {f && <><Stat l="काग़ज़ अधूरे" v={f.bad} sub={`${f.folders} ग्राहकों के folder`} tone={f.bad ? '#b45309' : ''} to="/documents?show=bad" /><Stat l="कुल काग़ज़" v={n0(f.files)} to="/documents" /></>}
        {d.ew && <><Stat l="EW policy आईं" v={d.ew.n} sub={d.ew.blank ? `${d.ew.blank} पर नाम भरना है` : 'सब पर नाम है'} to="/ew" /><Stat l="EW आनी बाक़ी" v={d.ew.wait} sub={d.ew.late ? `${d.ew.late} को 10 दिन से ज़्यादा` : ''} tone={d.ew.late ? BAD : ''} to="/ew?tab=wait" /></>}
      </Grid>
      {r?.top.length > 0 && <><Head>🚗 RTO: सबसे पहले ये</Head>{r.top.map((p, k) => <Line key={k} name={p.name} sub={p.sub} right={p.stage === 'penalty' ? 'पेनल्टी' : p.stage === 'noins' ? 'बीमा बाक़ी' : p.left === null ? 'तारीख़ नहीं' : p.left <= 0 ? 'आज ही' : `${p.left} दिन बचे`} tone={p.stage === 'penalty' ? BAD : ''} phone={p.phone} to="/rto" />)}</>}
      {i?.top.length > 0 && <><Head>🛡️ बीमा: इन्हें याद करें</Head>{i.top.map(p => <Line key={p.id} name={p.name} sub={p.vehicle} right={leftText(p.left)} tone={p.left < 0 ? BAD : ''} phone={p.phone} to="/reminders?type=insurance-renewal" />)}</>}
      {f?.top.length > 0 && <><Head>📂 काग़ज़ अधूरे</Head>{f.top.map((p, k) => <Line key={k} name={p.name} sub={p.sub} phone={p.phone} to={`/documents?q=${encodeURIComponent(p.phone || p.name)}`} />)}</>}
      <Acts>{r && <FullList type="rto" range="all" label="📋 RTO सूची" />}{i && <FullList type="insurance" range="month" label="🛡️ 30 दिन में बीमा" />}{f && <FullList type="docs" range="all" label="📂 अधूरे काग़ज़" />}{r && <Go to="/rto">RTO →</Go>}</Acts>
    </>
  );
}

// ── 📌 काम, बुकिंग, pickup ───────────────────────────────────────────────────
function Work({ d, x }) {
  const t = d.tasks;
  return (
    <>
      <Grid>
        {t && <><Stat l="काम बाक़ी" v={t.n} to="/reminders" /><Stat l="तारीख़ निकली" v={t.late} tone={t.late ? BAD : ''} to="/reminders" /></>}
        <Stat l="बुकिंग" v={d.book.n} sub={`आज ${d.book.today}`} to="/calendar" /><Stat l="Pickup / Drop चालू" v={d.pick.n} to="/pickup-drop" />
      </Grid>
      {t?.per.length > 0 && <><Head>👤 किसके पास कितने काम</Head><Bars rows={t.per.map(p => ({ l: p.name, v: p.n, s: p.late ? `${p.late} की तारीख़ निकली` : '' }))} /></>}
      {t?.top.length > 0 && <><Head>📌 बाक़ी काम</Head>{t.top.map(k => <Line key={k.id} name={k.t} sub={[k.who && `👤 ${k.who}`, k.c].filter(Boolean).join(' · ')} right={k.d ? fmt(k.d) : 'तारीख़ नहीं'} to="/reminders" />)}</>}
      {d.book.top.length > 0 && <><Head>📅 आने वाली बुकिंग</Head>{d.book.top.map((b, i) => <Line key={i} name={b.name} sub={b.sub} right={fmt(b.d)} phone={b.phone} to="/calendar" />)}</>}
      {d.pick.top.length > 0 && <><Head>🛵 Pickup / Drop</Head>{d.pick.top.map((b, i) => <Line key={i} name={b.name} sub={b.sub} right={b.st === 'in-transit' ? 'रास्ते में' : 'जाना है'} phone={b.phone} to="/pickup-drop" />)}</>}
      {d.say?.length > 0 && <><Head>💬 स्टाफ़ ने लिखा</Head>{d.say.map((s, i) => <Line key={i} name={s.by} sub={s.t} right={s.at ? fmt(String(s.at).slice(0, 10)) : ''} />)}</>}
      {!t?.n && !d.book.n && !d.pick.n && <None>अभी कोई काम, बुकिंग या pickup बाक़ी नहीं ✅</None>}
      <Acts><FullList type="reminders" range={['today', 'week', 'month'].includes(x.range) ? x.range : 'week'} label="🔔 रिमाइंडर सूची" /><Go to="/calendar">Calendar →</Go><Go to="/reminders">Reminders →</Go></Acts>
    </>
  );
}

// ── 📱 ऐप का हाल ──────────────────────────────────────────────────────────────
function App({ d, x }) {
  const nav = useNavigate(), ago = s => (s ? Math.round((Date.parse(x.today) - Date.parse(s)) / 864e5) : null);
  return (
    <>
      <Grid>
        <Stat l="सर्वर" v="✅ चालू" sub={d.gps ? `GPS ${d.radius} मीटर` : 'GPS जगह नहीं भरी'} to="/reports" />
        <Stat l="रिमाइंडर वाले फ़ोन" v={d.phones ?? '—'} tone={d.phones === 0 ? BAD : ''} to="/reminders" />
        {d.mb !== null && <Stat l="Database भरा" v={`${d.mb} MB`} sub={`512 में से ${share(d.mb, 512)}`} tone={d.mb > 400 ? BAD : ''} to="/reports" />}
        <Stat l="P&L कहाँ तक" v={d.pnl ? monL(d.pnl) : 'नहीं आया'} to="/data-import" />
      </Grid>
      <Head right="बहुत पुराना हो तो भरना छूटा है">🕒 आख़िरी बार कब दर्ज हुआ</Head>
      {d.last.map(l => { const a = ago(l.d); return <Line key={l.l} name={l.l} right={l.d ? `${fmt(l.d)} · ${a === 0 ? 'आज' : a === 1 ? 'कल' : `${a} दिन पहले`}` : 'अभी तक नहीं'} tone={a === null || a > 30 ? BAD : a > 7 ? '#b45309' : GOOD} to={l.to} />; })}
      <Head>🗄️ ऐप में कुल कितना है</Head>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: '0 16px' }}>{d.counts.map(c => <button key={c.l} type="button" onClick={() => nav(c.to)} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '7px 0', borderTop: `1px solid ${C.line}`, borderLeft: 'none', borderRight: 'none', borderBottom: 'none', background: 'none', cursor: 'pointer', fontSize: 13.5, color: C.ink, textAlign: 'left', font: 'inherit' }}><span style={{ fontSize: 13.5 }}>{c.l}</span><b>{n0(c.n)}</b></button>)}</div>
      <Acts><Go to="/data-import">📥 इंपोर्ट केंद्र</Go><Go to="/reports">🩺 पूरी जाँच</Go><Go to="/reports?tab=set">⚙️ सेटिंग्स</Go></Acts>
    </>
  );
}

// ── विभागों के बटन: नाम, बड़ा आँकड़ा, एक पंक्ति ────────────────────────────────────
const per = x => (x.label === 'अब तक' ? 'अब तक' : x.label);
const TILES = [
  ['me', '🙋', 'मेरा हाल', Me, d => ({ v: d.in ? `आए ${d.in}` : 'हाज़िरी नहीं', s: d.m ? `इस महीने ${d.m.came} दिन · ${d.tasks.length} काम` : `${d.tasks.length} काम` })],
  ['sales', '🏍️', 'गाड़ी बिक्री', Sales, (d, x) => ({ v: d.n, u: 'बिकीं', p: [d.n, d.prev], s: d.stock ? `स्टॉक में ${d.stock.n}` : per(x) }), d => <Spark data={d.months.map(m => m.n)} />],
  ['service', '🔧', 'सर्विस', Service, d => ({ v: d.n, u: 'हुईं', p: [d.n, d.prev], s: d.due ? `आज ${d.due.today} · 7 दिन में ${d.due.week}` : '' }), d => <Spark data={d.months.map(m => m.n)} />],
  ['money', '💰', 'पैसा', Money, d => ({ v: money(d.due.amt), u: 'लेना है', s: `रसीदें ${money(d.in.rc)}` }), d => <Spark data={(d.months || []).map(m => m.v)} />],
  ['profit', '💹', 'मुनाफ़ा', Profit, d => (d.none ? { v: '—', s: 'Excel import करें' } : { v: money(d.pft), tone: d.pft < 0 ? BAD : GOOD, s: d.label.includes('|') ? `${d.count} महीने का` : `${monL(d.label)}${d.hit ? '' : ' (आख़िरी)'}` }), d => (d.none ? null : <Spark sign data={d.months.map(m => m.v)} />)],
  ['staff', '👔', 'स्टाफ़', Staff, d => ({ v: `${d.here}/${d.total}`, u: 'आए', s: d.pay ? `वेतन देना ${money(d.pay.staff)}` : [d.late && `${d.late} देर से`, d.leave && `${d.leave} छुट्टी`].filter(Boolean).join(' · ') }), d => <Strip rows={[{ l: 'आए', v: d.here, c: GOOD }, { l: 'नहीं', v: d.total - d.here, c: GREY }]} />],
  ['parts', '🔩', 'Parts', Parts, d => ({ v: n0(d.used.q), u: 'नग लगे', p: [d.used.q, d.used.prev], s: `${d.out} ख़त्म · ${d.low} कम` }), d => <Spark data={d.months.map(m => m.out)} />],
  ['cust', '👥', 'ग्राहक', Cust, d => ({ v: n0(d.total), u: 'कुल', s: `${d.n} नए · ${d.enq.n} इंक्वायरी` }), d => (d.cars ? <Strip rows={[{ l: 'आए', v: d.six, c: GOOD }, { l: 'नहीं', v: d.cars - d.six, c: GREY }]} /> : null)],
  ['legal', '🛡️', 'बीमा, RTO, काग़ज़', Legal, d => (d.rto ? { v: d.rto.has ? d.rto.n : '—', u: 'RTO बाक़ी', s: [d.ins && `बीमा ख़त्म ${d.ins.overdue}`, d.docs && `काग़ज़ अधूरे ${d.docs.bad}`].filter(Boolean).join(' · ') } : { v: d.docs?.bad ?? '—', u: 'अधूरे', s: '' })],
  ['work', '📌', 'काम, बुकिंग', Work, d => ({ v: d.tasks ? d.tasks.n : d.book.n, u: d.tasks ? 'काम बाक़ी' : 'बुकिंग', s: `${d.tasks ? `बुकिंग ${d.book.n}` : `आज ${d.book.today}`} · pickup ${d.pick.n}` })],
  ['app', '📱', 'ऐप का हाल', App, (d, x) => { const l = d.last.map(z => z.d).filter(Boolean).sort().at(-1); return { v: '✅ चालू', s: l ? `आख़िरी entry ${l === x.today ? 'आज' : fmt(l)}` : '' }; }],
];

const PAGES = [['🏍️ Veh Sales', '/veh-dashboard', 1], ['🚚 गाड़ी स्टॉक', '/vehicle-stock'], ['👥 ग्राहक', '/customers'], ['🎫 Job Card', '/job-cards'], ['🔔 Reminders', '/reminders'], ['📄 आज के काम (PDF)', '/reminders?v=day'], ['📨 ग्राहक संदेश', '/reminders?v=auto', 1], ['📇 नंबर, ईमेल', '/reminders?v=list'], ['📦 Parts', '/parts'], ['📄 Invoice', '/invoice-management', 1], ['🤝 सुराना पोर्टल', '/surana', 1], ['🛡️ EW', '/ew'], ['📋 Quotation', '/quotation'], ['🏷️ Price List', '/price-list'], ['💰 Payments', '/payments'], ['🧾 रसीदें', '/received-payments'], ['🚗 RTO', '/rto'], ['📂 काग़ज़', '/documents'], ['👁️ इंक्वायरी', '/visitors'], ['🛵 Pickup-Drop', '/pickup-drop'], ['📅 Calendar', '/calendar'], ['👔 स्टाफ़', '/staff-management'], ['🗓️ हाज़िरी', '/attendance-dashboard', 1], ['💵 वेतन, ख़र्च', '/salary-management', 1], ['🌴 छुट्टी', '/leave'], ['📘 SOP', '/sop'], ['💬 Team Chat', '/chat'], ['🎥 मीटिंग', '/meeting'], ['🎂 जन्मदिन', '/birthdays'], ['📥 इंपोर्ट केंद्र', '/data-import'], ['🩺 Reports', '/reports', 1], ['⚙️ सेटिंग्स', '/reports?tab=set', 1], ['❓ मदद', '/help']];

export default function Dashboard({ user }) {
  const nav = useNavigate(), [sp, setSp] = useSearchParams(), owner = user?.role === 'admin', who = `vp_home_${owner ? 'admin' : user?.staffId || 'x'}`;
  const [range, setRange] = useState(() => { const r = sessionStorage.getItem('vp_home_range'); return r || 'month'; });
  const [x, setX] = useState(() => { const o = store.get(who); return o && o.range === range ? { ...o, stale: true } : null; });
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [more, setMore] = useState(false), [allOpen, setAllOpen] = useState(false), [one, setOne] = useState(false), stamp = useRef(null), seq = useRef(0), box = useRef({});
  const want = sp.get('open') || OLD[sp.get('tab')] || '', open = allOpen ? 'all' : want;

  const load = useCallback(async (r = range) => {
    const my = ++seq.current; setBusy(true);
    try { const d = await apiFetch(`/api/home?range=${r}`); if (my !== seq.current) return; setX(d); setErr(''); store.set(who, d); }
    catch (e) { if (my === seq.current) setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। backend वाली फ़ाइलें GitHub पर डालें और Render का Deploy पूरा होने दें।' : e.message || 'सर्वर तक नहीं पहुँचे'); }
    finally { if (my === seq.current) setBusy(false); }
  }, [range, who]);
  useEffect(() => {
    load();
    // कुछ बदला हो तभी दोबारा — पहले छोटी सी "मुहर" पूछते हैं (server का कोटा बचता है)
    const stop = visibleInterval(async () => {
      try { const p = await apiFetch('/api/pulse'); if (p.stamp && p.stamp === stamp.current) return; const first = !stamp.current; stamp.current = p.stamp; if (first) return; } catch { return; }
      load();
    }, 120000);
    let t; const again = () => { clearTimeout(t); t = setTimeout(() => load(), 900); };        // फ़ॉर्म सेव हुआ (utils/apiGuard.js बताता है)
    window.addEventListener('vp-saved', again);
    return () => { stop(); clearTimeout(t); window.removeEventListener('vp-saved', again); };
  }, [load]);
  useEffect(() => { if (owner && sp.get('saar') !== null) setOne(true); }, [owner, sp]);      // 🆕 menu / सहायक से ?saar=1
  // पुराने link (?tab=profit) और menu से आए तो वही हिस्सा सामने
  useEffect(() => { if (!want || !x || allOpen) return undefined; const t = setTimeout(() => box.current[want]?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60); return () => clearTimeout(t); }, [want, !!x, allOpen]);

  const pick = r => { setRange(r); try { sessionStorage.setItem('vp_home_range', r); } catch { /* */ } };
  const toggle = k => { setAllOpen(false); const n = new URLSearchParams(sp); n.delete('tab'); if (want === k && !allOpen) n.delete('open'); else n.set('open', k); setSp(n, { replace: true }); };
  const show = k => { setAllOpen(false); const n = new URLSearchParams(sp); n.delete('tab'); n.set('open', k); setSp(n, { replace: true }); if (want === k) box.current[k]?.scrollIntoView({ block: 'start', behavior: 'smooth' }); };        // graph दबाया → उसका पूरा ब्योरा
  const tiles = x ? TILES.filter(([k]) => x.s[k]) : [], al = x?.alerts || [], shown = more ? al : al.slice(0, 3), hot = k => al.filter(a => a.sec === k && a.lv === 1).length;
  const custom = !RANGES.some(r => r[0] === range);

  return (
    <div style={{ minHeight: '100vh', background: pageBg('#1d4ed8'), color: C.ink, padding: '12px 10px 110px', fontSize: 14 }}>
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>
        <header style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.red})`, color: '#fff', borderRadius: 16, padding: '13px 66px 13px 14px', marginBottom: 10 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <img src="/logo.png" alt="" width={42} height={42} style={{ width: 42, height: 42, objectFit: 'contain', background: '#fff', borderRadius: 10, padding: 3, boxSizing: 'border-box' }} />
            <div><h1 style={{ margin: 0, fontSize: 18.5, fontWeight: 900 }}>VP Honda का पूरा हाल</h1><div style={{ fontSize: 12.5, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><span>{x ? `${x.name || user?.name || ''} · ${fmt(x.today)}` : user?.name}</span><button type="button" onClick={() => load()} disabled={busy} aria-label="हिसाब ताज़ा करें" style={{ ...btn('rgba(255,255,255,.16)', '#fff', 'rgba(255,255,255,.4)'), padding: '4px 9px', fontSize: 12.5 }}>{busy ? 'ताज़ा हो रहा है…' : `🔄 ${x ? clock(x.at) : 'फिर से'}`}</button></div></div>
          </div>
          {x?.say && !x.stale && <p style={{ margin: '10px 0 0', fontSize: 15.5, fontWeight: 700, lineHeight: 1.5 }}>{x.say}</p>}
          {owner && <button type="button" onClick={() => setOne(true)} style={{ ...btn('#fff', C.navy, '#fff'), width: '100%', padding: '11px 12px', marginTop: 10, fontSize: 15.5 }}>📄 पूरा सार एक पन्ने पर (PDF)</button>}
          <div style={{ display: 'flex', gap: 7, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            {al.length > 0 && <button type="button" onClick={() => document.getElementById('dhyan')?.scrollIntoView({ block: 'start', behavior: 'smooth' })} style={{ ...btn('#fff', '#991b1b', '#fff'), padding: '8px 12px' }}>⚠️ {al.length} पर ध्यान दें</button>}
            {[['sale', '＋ बिक्री'], ['service', '＋ सर्विस'], ['parts', '＋ Parts']].map(([k, l]) => <button key={k} type="button" onClick={() => openForm(k)} style={{ ...btn('rgba(255,255,255,.16)', '#fff', 'rgba(255,255,255,.4)'), padding: '8px 12px' }}>{l}</button>)}
          </div>
        </header>

        {one && <Suspense fallback={null}><OnePage close={() => { setOne(false); if (sp.get('saar') !== null) { const n = new URLSearchParams(sp); n.delete('saar'); setSp(n, { replace: true }); } }} /></Suspense>}
        {err && <div role="alert" style={{ ...card, borderColor: '#fecaca', background: '#fef2f2', color: '#991b1b', fontWeight: 700 }}>⚠️ {err}{x ? ' — नीचे पिछला हिसाब है।' : ''} <button type="button" onClick={() => load()} style={{ ...btn('#fff', '#991b1b', '#fecaca'), padding: '5px 10px', marginLeft: 6 }}>फिर कोशिश</button></div>}
        {x?.stale && !err && <div style={{ ...card, background: '#eff6ff', borderColor: '#bfdbfe', padding: '8px 12px', fontSize: 13.5 }}>यह पिछली बार का हिसाब है ({fmt(new Date(x.at + 330 * 60000).toISOString().slice(0, 10))}, {clock(x.at)})। नया आ रहा है…</div>}
        {x?.miss?.length > 0 && <div style={{ ...card, background: '#fffbeb', borderColor: '#fcd34d', padding: '8px 12px', fontSize: 13.5 }}>इनका हिसाब अभी नहीं आया: {x.miss.join(', ')}। थोड़ी देर में 🔄 दबाएँ।</div>}
        {!x && !err && <div style={{ ...card, textAlign: 'center', padding: 40 }}><b>पूरे ऐप का हिसाब आ रहा है…</b><div style={{ ...small, marginTop: 4 }}>सर्वर सोया हो तो पहली बार आधा मिनट लग सकता है।</div></div>}

        {owner && x && <AllLine ready={!x.stale} />}
        {x && <Suspense fallback={null}><HomeTeam owner={owner} ready={!x.stale} /></Suspense>}
        {x && <>
          {/* ── किस समय का ── */}
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '2px 0 6px' }} role="group" aria-label="किस समय का हिसाब">
            {RANGES.map(([k, l]) => <button key={k} type="button" aria-pressed={range === k} onClick={() => pick(k)} style={{ ...chip(range === k), whiteSpace: 'nowrap', flexShrink: 0 }}>{l}</button>)}
            <label style={{ ...chip(custom), whiteSpace: 'nowrap', flexShrink: 0, display: 'inline-flex', gap: 6, alignItems: 'center' }}>📅 महीना<input type="month" aria-label="कोई और महीना चुनें" max={x.today.slice(0, 7)} value={/^\d{4}-\d\d$/.test(range) ? range : ''} onChange={e => e.target.value && pick(e.target.value)} style={{ border: 'none', background: 'none', color: 'inherit', font: 'inherit', width: 104 }} /></label>
            <label style={{ ...chip(false), ...(/-\d\d-\d\d$/.test(range) ? chip(true) : {}), whiteSpace: 'nowrap', flexShrink: 0, display: 'inline-flex', gap: 6, alignItems: 'center' }}>📅 एक दिन<input type="date" aria-label="कोई एक दिन चुनें" max={x.today} value={/-\d\d-\d\d$/.test(range) ? range : ''} onChange={e => e.target.value && pick(e.target.value)} style={{ border: 'none', background: 'none', color: 'inherit', font: 'inherit', width: 112 }} /></label>
          </div>
          <div style={{ ...small, margin: '0 2px 8px' }}>{x.range !== range ? 'हिसाब बदल रहा है…' : <>{x.from ? `${fmt(x.from)}${x.to !== x.from ? ` – ${fmt(x.to > x.today ? x.today : x.to)}` : ''}` : 'शुरू से आज तक'}{x.prev ? ` · तुलना: ${x.prev}` : ''}</>}</div>

          {/* ── परत 2: विभाग. खुला हिस्सा अपनी पंक्ति के ठीक नीचे पूरी चौड़ाई में ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(155px,1fr))', gridAutoFlow: 'row dense', gap: 8, opacity: x.range !== range ? .55 : 1 }}>
            {tiles.map(([k, icon, name, Body, brief, graph]) => { const d = x.s[k], t = brief(d, x), on = open === 'all' || open === k, h = hot(k); return [
              <button key={k} ref={el => { box.current[k] = el; }} type="button" aria-expanded={on} onClick={() => toggle(k)} style={{ background: '#fff', border: `${on ? 2 : 1}px solid ${on ? C.navy : C.line}`, borderRadius: 14, padding: on ? '10px 11px' : '11px 12px', display: 'flex', flexDirection: 'column', textAlign: 'left', cursor: 'pointer', color: C.ink, font: 'inherit', minWidth: 0, scrollMarginTop: 70, position: 'relative' }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13.5, fontWeight: 800, color: '#334155' }}><span>{icon}</span><span style={{ flex: 1, minWidth: 0 }}>{name}</span>{h > 0 && <span title="आज ही देखें" style={{ background: '#b91c1c', color: '#fff', borderRadius: 99, fontSize: 11, padding: '1px 7px' }}>{h}</span>}<span aria-hidden="true" style={{ color: C.sub, fontSize: 11 }}>{on ? '▲' : '▼'}</span></div>
                <div style={{ fontSize: 23, fontWeight: 900, lineHeight: 1.35, color: t.tone || C.ink }}>{t.v} {t.u && <span style={{ fontSize: 13, fontWeight: 700, color: C.sub }}>{t.u}</span>}</div>
                {t.p && t.p[1] !== null && <div><Delta now={t.p[0]} prev={t.p[1]} /></div>}
                <div style={{ ...small, lineHeight: 1.35 }}>{t.s}</div>
                {graph && <div style={{ marginTop: 'auto' }}>{graph(d)}</div>}
              </button>,
              on && <section key={`${k}+`} aria-label={name} style={{ ...card, gridColumn: '1 / -1', margin: 0, borderColor: C.navy, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}><h2 style={{ margin: 0, flex: 1, fontSize: 17, fontWeight: 900 }}>{icon} {name}</h2>{open !== 'all' && <button type="button" onClick={() => toggle(k)} aria-label={`${name} बंद करें`} style={{ ...btn('#fff', C.ink, C.line), padding: '5px 11px' }}>✕</button>}</div>
                <Body d={d} x={x} owner={owner} user={user} reload={load} />
              </section>]; })}
          </div>
          <button type="button" onClick={() => { setAllOpen(!allOpen); if (allOpen) { const n = new URLSearchParams(sp); n.delete('open'); n.delete('tab'); setSp(n, { replace: true }); } }} style={{ ...btn('#fff', C.navy, C.line), width: '100%', margin: '10px 0' }}>{allOpen ? '▲ सब बंद करें' : '▼ सारे विभाग एक साथ खोलें'}</button>

          {/* ── परत 3: ध्यान दें ── */}
          <section id="dhyan" style={{ ...card, marginTop: 10, scrollMarginTop: 70 }} aria-label="अभी ध्यान दें">
            <h2 style={{ margin: 0, fontSize: 16.5, fontWeight: 900 }}>{al.length ? `⚠️ अभी ध्यान दें (${al.length})` : '✅ अभी कुछ अटका नहीं है'}</h2>
            {shown.map((a, i) => { const [w, c, bg] = LV[a.lv]; return (
              <div key={i}>
                {(i === 0 || shown[i - 1].lv !== a.lv) && <div style={{ fontSize: 12.5, fontWeight: 900, color: c, margin: '9px 0 4px' }}>{w}</div>}
                <button type="button" onClick={() => nav(a.to)} style={{ display: 'flex', gap: 9, alignItems: 'center', width: '100%', textAlign: 'left', background: bg, border: 'none', borderLeft: `4px solid ${c}`, borderRadius: 9, padding: '9px 10px', marginBottom: 5, cursor: 'pointer', color: C.ink, font: 'inherit' }}>
                  <span style={{ fontSize: 18 }}>{a.icon}</span><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', fontSize: 14.5, lineHeight: 1.35 }}>{a.t}</b>{a.sub && <span style={{ ...small, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.sub}</span>}</span><span aria-hidden="true" style={{ color: c, fontWeight: 900 }}>›</span>
                </button>
              </div>); })}
            {al.length > 3 && <button type="button" onClick={() => setMore(!more)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginTop: 4 }}>{more ? 'कम दिखाएँ' : `और ${al.length - 3} दिखाएँ`}</button>}
            {owner && <button type="button" onClick={() => nav('/reports')} style={{ background: 'none', border: 'none', color: C.blue, fontWeight: 800, fontSize: 14, padding: '9px 0 0', cursor: 'pointer' }}>🩺 ऐप में क्या ख़राबी है और कैसे ठीक होगी →</button>}
          </section>

          {/* ── परत 4: सारे graph ── */}
          <div style={{ opacity: x.range !== range ? .55 : 1 }}><Suspense fallback={<None>📊 graph बन रहे हैं…</None>}><DashCharts x={x} open={show} /></Suspense></div>

          <section style={card}>
            <h2 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 900 }}>⚡ सीधे किसी पेज पर</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(145px,1fr))', gap: 7 }}>{PAGES.filter(p => owner || !p[2]).map(([l, to]) => <button key={to} type="button" onClick={() => nav(to)} style={{ ...btn(C.soft, C.ink, C.line), textAlign: 'left', padding: '10px 11px' }}>{l}</button>)}</div>
          </section>
          <p style={{ ...small, textAlign: 'center' }}>हर आँकड़ा वहीं से है जहाँ से उसका अपना पेज लेता है। कुछ भी सेव होते ही यहाँ भी बदल जाता है।</p>
        </>}
      </div>
    </div>
  );
}
