// ════════════════════════════════════════════════════════════════════════════
// CustomerBook.jsx — 🆕 👥 ग्राहक पेज के हिस्से (pages/CustomerManagement.jsx)
//   CustSummary  📊 सारांश: KPI, graph, और किसकी कौन-सी जानकारी अधूरी
//   CustList     सूची: फ़ोन पर एक ग्राहक = एक डिब्बा (बिक्री, सर्विस, बाक़ी पैसा, फ़ोन, WhatsApp), चौड़ी screen पर दो-तीन साथ
//   CustForm     देखें / सुधारें: हर खाने का नाम लिखा हुआ
// सर्विस, बक़ाया, बीमा, RTO, काग़ज़ के आँकड़े GET /api/home से — वही जो Dashboard पर हैं.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../utils/apiConfig';
import { C, btn, card, chip, fld, fmt, small, n0, money, Grid, Stat, Head, Months, Bars, Line, None, GOOD, BAD, BLUE, ORANGE } from './DashKit';
import { Box, Wall, Donut, Legend, top5 } from './DashCharts';

export const isFin = c => { const f = String(c.financerName || '').trim(); return !!f && !/^(0|na|n\/a|cash|-)$/i.test(f); };
export const phonesOf = c => [...new Set((String(c.phone || '').match(/\d[\d\s-]{8,}\d/g) || []).map(x => x.replace(/\D/g, '').slice(-10)).filter(x => x.length === 10))];
const day = c => { const d = String(c.linkedVehicle?.purchaseDate || ''); return /^\d{4}-\d\d-\d\d/.test(d) ? d.slice(0, 10) : ''; };
const car = c => { const v = String(c.linkedVehicle?.name || '').trim(); return /^(n\/?a|0)?$/i.test(v) ? '' : v; };
const reg = c => { const r = String(c.linkedVehicle?.regNo || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^[A-Z]{2}\d/.test(r) ? r : ''; };
const model = c => car(c).toUpperCase().replace(/[-\s]*OBD\s*2B?/i, '').replace(/\s+/g, ' ').trim();
/** अधूरी जानकारी — सूची इसी से छँटती है */
export const NEED = {
  phone: ['📵 फ़ोन नंबर नहीं', c => !phonesOf(c).length, 'याद नहीं दिला सकते'], car: ['🏍️ गाड़ी या तारीख़ नहीं', c => !car(c) || !day(c), 'बिक्री में नहीं गिने जाते'],
  reg: ['🔖 गाड़ी नंबर नहीं', c => !!car(c) && !reg(c), 'RTO बाक़ी, या नंबर भरा नहीं'], addr: ['📍 पता नहीं', c => !String(c.address || '').trim() && !String(c.district || '').trim(), ''],
};
const count = (l, f) => [...l.reduce((m, x) => { const k = f(x); return k ? m.set(k, (m.get(k) || 0) + 1) : m; }, new Map())].map(([l2, v]) => ({ l: l2, v })).sort((a, b) => b.v - a.v);
const lastMonths = n => { const t = new Date(Date.now() + 330 * 60000); return Array.from({ length: n }, (_, i) => new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - n + 1 + i, 1)).toISOString().slice(0, 7)); };

export function CustSummary({ customers, owner, pick }) {
  const nav = useNavigate(), [H, setH] = useState(null);
  useEffect(() => { let on = true; const f = () => apiFetch('/api/home?range=month').then(d => on && setH(d.s || {})).catch(() => {}); f(); window.addEventListener('vp-saved', f); return () => { on = false; window.removeEventListener('vp-saved', f); }; }, []);
  const d = useMemo(() => {
    const mon = lastMonths(12), sold = customers.filter(day), per = count(sold, c => day(c).slice(0, 7)), at = k => per.find(p => p.l === k)?.v || 0, fin = customers.filter(isFin), places = count(customers, c => String(c.district || '').trim().toUpperCase());
    return { months: mon.map(k => ({ k, n: at(k) })), now: at(mon[11]), years: count(sold, c => day(c).slice(0, 4)).sort((a, b) => a.l.localeCompare(b.l)), fin: fin.length, cash: customers.length - fin.length, models: top5(count(customers, model)), firms: count(fin, c => String(c.financerName).trim().toUpperCase().replace(/\s+/g, ' ')), places, noPlace: customers.length - places.reduce((s, p) => s + p.v, 0),
      worth: customers.reduce((s, c) => s + (Number(c.vehiclePrice || c.linkedVehicle?.price) || 0), 0), need: Object.entries(NEED).map(([k, [l, f, why]]) => ({ k, l, why, v: customers.filter(f).length })).filter(x => x.v), last: sold.slice(0, 6) };
  }, [customers]);
  if (!customers.length) return <section style={{ ...card, textAlign: 'center', padding: 26 }}><b>अभी कोई ग्राहक नहीं।</b><div style={{ marginTop: 10 }}><button type="button" onClick={() => nav('/data-import')} style={btn(C.green)}>📥 Excel से लाएँ</button></div></section>;
  const cu = H?.cust, le = H?.legal, du = H?.money, two = [{ l: 'फ़ाइनेंस', v: d.fin, c: BLUE }, { l: 'कैश', v: d.cash, c: ORANGE }];
  return (
    <>
      <Grid min={140}>
        <Stat l="कुल ग्राहक" v={n0(customers.length)} sub={`इस महीने ${d.now} नए`} onClick={() => pick('customers')} />
        {cu ? <Stat l="6 महीने में सर्विस पर आए" v={n0(cu.six)} sub={cu.cars ? `${n0(cu.cars)} गाड़ियों का ${Math.round(cu.six / cu.cars * 100)}%` : ''} tone={GOOD} to="/veh-dashboard" /> : <Stat l="6 महीने में सर्विस पर आए" v={H ? '—' : '…'} />}
        {cu && <Stat l="बहुत दिन से नहीं आए" v={n0(cu.lapsed)} sub="फ़ोन करें तो लौट सकते हैं" tone="#b45309" to="/reminders?type=old" />}
        {du && <Stat l="ग्राहकों से लेना" v={money(du.due.amt)} sub={`${du.due.n} ग्राहक`} tone={du.due.amt ? BAD : ''} to="/payments" />}
        {le?.ins && <Stat l="बीमा ख़त्म" v={n0(le.ins.overdue)} sub={`7 दिन में ${le.ins.week} और`} tone={le.ins.overdue ? BAD : ''} to="/reminders?type=insurance-renewal" />}
        {le?.rto?.has && <Stat l="RTO बाक़ी" v={n0(le.rto.n)} sub={le.rto.penalty ? `${le.rto.penalty} पर पेनल्टी` : 'कोई पेनल्टी नहीं'} tone={le.rto.penalty ? BAD : ''} to="/rto" />}
        {le?.docs && <Stat l="काग़ज़ अधूरे" v={n0(le.docs.bad)} sub={`${n0(le.docs.folders)} ग्राहकों के folder में`} to="/documents" />}
        {owner && d.worth > 0 && <Stat l="बिकी गाड़ियों की क़ीमत" v={money(d.worth)} sub="यह बिक्री है, मुनाफ़ा नहीं" to="/dashboard?open=profit" />}
      </Grid>
      <Wall>
        <Box t="📈 हर महीने कितने नए ग्राहक" r={d.years.map(y => `${y.l}: ${y.v}`).join(' · ')} wide><Months data={d.months} series={[{ k: 'n', l: 'ग्राहक', u: 'ग्राहक', c: BLUE }]} h={118} /></Box>
        <Box t="🏦 फ़ाइनेंस / कैश" open={() => pick('finance')}><Donut rows={two} mid={`${Math.round(d.fin / customers.length * 100)}%`} sub="फ़ाइनेंस" /><Legend rows={two} share={false} /></Box>
        {d.models.length > 0 && <Box t="🏍️ कौन-सी गाड़ी"><Donut rows={d.models} mid={n0(d.models.reduce((s, r) => s + r.v, 0))} sub="गाड़ियाँ" /><Legend rows={d.models} share={false} /></Box>}
        {d.firms.length > 0 && <Box t="🏦 किस फ़ाइनेंस कंपनी से" r={d.firms.length > 6 ? `कुल ${d.firms.length}` : ''} wide><Bars rows={d.firms.slice(0, 6)} /></Box>}
        {d.places.length > 0 && <Box t="📍 कहाँ के ग्राहक" r={d.noPlace ? `${n0(d.noPlace)} का ज़िला नहीं लिखा` : ''} wide><Bars rows={d.places.slice(0, 6)} /></Box>}
        {d.need.length > 0 && <Box t="📝 किसकी जानकारी अधूरी है" r="दबाएँ, नाम दिखेंगे" wide>{d.need.map(x => <button key={x.k} type="button" onClick={() => pick('customers', x.k)} style={{ display: 'flex', width: '100%', gap: 8, alignItems: 'center', background: 'none', border: 'none', borderTop: `1px solid ${C.line}`, padding: '9px 0', color: C.ink, textAlign: 'left', cursor: 'pointer', font: 'inherit' }}><span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 13.5 }}>{x.l}</b>{x.why && <span style={{ ...small, display: 'block' }}>{x.why}</span>}</span><b style={{ color: '#b45309', fontSize: 17 }}>{n0(x.v)}</b><span aria-hidden="true" style={{ color: C.blue, fontWeight: 900 }}>›</span></button>)}</Box>}
        <Box t="🆕 सबसे नए ग्राहक" wide open={() => pick('customers')}>{d.last.map(c => <Line key={c._id} name={c.name} sub={[car(c), c.linkedVehicle?.color].filter(Boolean).join(' · ')} right={fmt(day(c))} phone={phonesOf(c)[0]} to={`/customer-profile/${c._id}`} />)}{!d.last.length && <None>किसी की बिक्री की तारीख़ नहीं लिखी।</None>}</Box>
      </Wall>
    </>
  );
}

/** एक बार में 20 ग्राहक. खोज: नाम, फ़ोन, गाड़ी नंबर, चेसिस, S No */
export function CustList({ list, svc, need, setNeed, on, canEdit, q, setQ }) {
  const [n, setN] = useState(20), [due, setDue] = useState({}), nav = useNavigate();
  useEffect(() => { setN(20); }, [q, need, list.length]);
  useEffect(() => { apiFetch('/api/home/list?type=pending&range=all').then(d => { const m = {}; (d.rows || []).forEach(r => phonesOf({ phone: r.phone }).forEach(p => { m[p] = r.right; })); setDue(m); }).catch(() => {}); }, []);
  const shown = useMemo(() => { const t = q.trim().toLowerCase(), k = t.replace(/[^a-z0-9]/g, ''); return list.filter(c => (!need || NEED[need][1](c)) && (!t || String(c.name || '').toLowerCase().includes(t) || (k.length > 2 && [c.phone, c.linkedVehicle?.regNo, c.linkedVehicle?.frameNo, c.linkedVehicle?.engineNo].some(v => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '').includes(k))) || (k && String(c.sNo || '') === k))); }, [list, q, need]);
  const act = { ...btn('#fff', C.ink, C.line), padding: '8px 10px', fontSize: 13 };
  return (
    <>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 नाम, फ़ोन, गाड़ी नंबर या चेसिस" aria-label="ग्राहक खोजें" style={{ ...fld, marginTop: 0 }} />
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', margin: '8px 2px' }}><span style={small}>{n0(shown.length)} ग्राहक · नए ऊपर</span>{need && <button type="button" onClick={() => setNeed('')} style={{ ...chip(true), padding: '5px 10px' }}>{NEED[need][0]} ✕</button>}</div>
      {!shown.length && <section style={{ ...card, textAlign: 'center', padding: 24 }}><b>{q ? `"${q}" से कोई ग्राहक नहीं मिला` : 'यहाँ कोई ग्राहक नहीं'}</b></section>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,310px),1fr))', gap: 8 }}>
        {shown.slice(0, n).map(c => {
          const v = c.linkedVehicle || {}, ph = phonesOf(c), s = svc[c._id] || svc[reg(c)] || null, owe = ph.map(p => due[p]).find(Boolean), last = s?.lastVisit?.date, next = s?.nextServiceDate;
          return (
            <article key={c._id} style={{ ...card, margin: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <button type="button" onClick={() => nav(`/customer-profile/${c._id}`)} style={{ flex: 1, minWidth: 0, background: 'none', border: 'none', padding: 0, textAlign: 'left', color: C.ink, cursor: 'pointer', font: 'inherit' }}><b style={{ fontSize: 16, overflowWrap: 'anywhere' }}>{c.name || '—'}</b>{c.fatherName && <span style={{ ...small, display: 'block' }}>पिता: {c.fatherName}</span>}</button>
                <span style={{ background: isFin(c) ? '#dbeafe' : '#dcfce7', color: isFin(c) ? '#1e40af' : '#166534', borderRadius: 99, padding: '3px 9px', fontSize: 12, fontWeight: 800, maxWidth: 130, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{isFin(c) ? c.financerName : 'कैश'}</span>
              </div>
              <div style={{ fontSize: 13.5, marginTop: 5 }}><b>{car(c) || 'गाड़ी नहीं लिखी'}</b>{v.color && <span> · {v.color}</span>}{reg(c) && <span style={{ fontFamily: 'monospace', fontWeight: 700 }}> · {reg(c)}</span>}</div>
              <div style={{ ...small, marginTop: 3, lineHeight: 1.5 }}>{day(c) ? `बिकी ${fmt(day(c))}` : 'बिक्री की तारीख़ नहीं'}{c.district ? ` · ${c.district}` : ''}<br />{last ? <>🔧 आख़िरी सर्विस {fmt(last)}{s.lastVisit.km ? `, ${n0(s.lastVisit.km)} KM` : ''}</> : '🔧 अभी कोई सर्विस दर्ज नहीं'}{next && <> · अगली {fmt(next)}</>}</div>
              {owe && <button type="button" onClick={() => nav(`/payments?q=${ph[0] || encodeURIComponent(c.name || '')}`)} style={{ background: '#fef2f2', color: '#991b1b', border: 'none', borderRadius: 8, padding: '6px 9px', marginTop: 6, fontWeight: 800, fontSize: 13, textAlign: 'left', cursor: 'pointer' }}>💳 {owe} बाक़ी</button>}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto', paddingTop: 9 }}>
                {ph[0] ? <><a href={`tel:${ph[0]}`} style={{ ...act, textDecoration: 'none', color: GOOD }}>📞 {ph[0]}</a><a href={`https://wa.me/91${ph[0]}`} target="_blank" rel="noreferrer" aria-label={`${c.name} को WhatsApp`} style={{ ...act, textDecoration: 'none' }}>💬</a></> : <span style={{ ...act, color: C.sub }}>📵 नंबर नहीं</span>}
                <button type="button" onClick={() => on.view(c)} style={act}>👁️ देखें</button>
                {canEdit && <><button type="button" onClick={() => on.edit(c)} aria-label={`${c.name} सुधारें`} style={act}>✏️</button><button type="button" onClick={() => on.bill(c)} aria-label={`${c.name} का Tax Invoice`} title="गाड़ी का Tax Invoice" style={act}>🧾</button></>}
              </div>
            </article>);
        })}
      </div>
      {shown.length > n && <button type="button" onClick={() => setN(n + 40)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', padding: 13, marginTop: 8 }}>और दिखाएँ ({n0(shown.length - n)} बाक़ी)</button>}
    </>
  );
}

const PERSON = [['name', 'नाम *'], ['fatherName', 'पिता का नाम'], ['phone', 'फ़ोन *'], ['aadhar', 'आधार'], ['pan', 'PAN'], ['address', 'पता'], ['district', 'ज़िला'], ['pinCode', 'पिन कोड'], ['financerName', 'फ़ाइनेंस कंपनी']];
const CAR = [['name', 'गाड़ी'], ['regNo', 'गाड़ी नंबर'], ['frameNo', 'चेसिस नंबर'], ['engineNo', 'इंजन नंबर'], ['color', 'रंग'], ['model', 'Variant'], ['keyNo', 'चाबी नंबर'], ['purchaseDate', 'बिक्री की तारीख़', 'date']];
export function CustForm({ f, set, view, save, close, edit, del }) {
  const v = f.linkedVehicle || {}, row = (l, x) => <div key={l} style={{ display: 'flex', gap: 10, borderTop: `1px solid ${C.line}`, padding: '8px 0', fontSize: 14 }}><span style={{ color: C.sub, minWidth: 110 }}>{l.replace(' *', '')}</span><b style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{x || '—'}</b></div>;
  const inp = (l, val, put, type = 'text') => <label key={l} style={{ fontSize: 13, fontWeight: 800, minWidth: 0 }}>{l}<input type={type} value={val || ''} onChange={e => put(e.target.value)} style={fld} /></label>, two = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 8 };
  return (
    <div onClick={close} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.6)', zIndex: 170, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div role="dialog" aria-label={view ? 'ग्राहक की जानकारी' : 'ग्राहक सुधारें'} onClick={e => e.stopPropagation()} style={{ background: '#fff', color: C.ink, width: '100%', maxWidth: 620, maxHeight: '90vh', overflowY: 'auto', borderRadius: '18px 18px 0 0', padding: '14px 14px 28px' }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}><b style={{ flex: 1, fontSize: 17 }}>{view ? `👁️ ${f.name}` : '✏️ ग्राहक सुधारें'}</b><button type="button" onClick={close} aria-label="बंद करें" style={{ ...btn('#fff', C.ink, C.line), padding: '6px 12px' }}>✕</button></div>
        <Head>👤 ग्राहक</Head>{view ? PERSON.map(([k, l]) => row(l, f[k])) : <div style={two}>{PERSON.map(([k, l]) => inp(l, f[k], x => set({ ...f, [k]: x })))}</div>}
        <Head>🏍️ गाड़ी</Head>{view ? CAR.map(([k, l, t]) => row(l, t ? (v[k] ? fmt(v[k]) : '') : v[k])) : <div style={two}>{CAR.map(([k, l, t]) => inp(l, t ? String(v[k] || '').slice(0, 10) : v[k], x => set({ ...f, linkedVehicle: { ...v, [k]: x } }), t))}</div>}
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>{view ? edit && <button type="button" onClick={edit} style={{ ...btn(C.ink), flex: 1, padding: 12 }}>✏️ सुधारें</button> : <button type="button" onClick={save} style={{ ...btn(C.green), flex: 1, padding: 12 }}>✅ सेव करें</button>}<button type="button" onClick={close} style={{ ...btn('#fff', C.ink, C.line), flex: 1, padding: 12 }}>बंद करें</button></div>
        {view && del && <button type="button" onClick={del} style={{ background: 'none', border: 'none', color: C.red, fontWeight: 800, fontSize: 13.5, width: '100%', padding: '14px 0 0', cursor: 'pointer' }}>🗑️ यह ग्राहक हटाएँ</button>}
      </div>
    </div>
  );
}

/** 🚲 Exchange में आई पुरानी गाड़ियाँ */
export function OldBikes({ list, edit, del, add, canDel }) {
  const nav = useNavigate(), num = v => parseFloat(v) || 0, sold = list.filter(b => b.status === 'Sold'), sum = (l, k) => l.reduce((s, b) => s + num(b[k]), 0), pl = sum(sold.filter(b => num(b.slPrice)), 'slPrice') - sum(sold.filter(b => num(b.slPrice)), 'psPrice'), [q, setQ] = useState(''), [n, setN] = useState(20);
  const rows = list.map((b, i) => ({ b, i })).filter(({ b }) => !q || [b.exchangeCustName, b.custName, b.veh, b.regNo, b.buyerName, b.exchangeCustMob, b.buyerMob].some(x => String(x || '').toLowerCase().includes(q.toLowerCase())));
  return (
    <>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}><button type="button" onClick={add} style={{ ...btn(C.green), flex: '1 1 150px' }}>➕ पुरानी गाड़ी जोड़ें</button><button type="button" onClick={() => nav('/data-import')} style={{ ...btn('#fff', C.ink, C.line), flex: '1 1 150px' }}>📥 Excel से लाएँ</button></div>
      <Grid min={140}><Stat l="कुल गाड़ियाँ" v={list.length} sub={`${list.length - sold.length} खड़ी · ${sold.length} बिकीं`} /><Stat l="इतने में लीं" v={money(sum(list, 'psPrice'))} /><Stat l="इतने में बेचीं" v={money(sum(list, 'slPrice'))} /><Stat l="बिकी गाड़ियों पर" v={money(pl)} sub={pl < 0 ? 'घाटा' : 'फ़ायदा'} tone={pl < 0 ? BAD : GOOD} /></Grid>
      {list.length > 6 && <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 नाम, गाड़ी या नंबर" aria-label="पुरानी गाड़ी खोजें" style={{ ...fld, margin: '0 0 8px' }} />}
      {!list.length && <section style={{ ...card, textAlign: 'center', padding: 24 }}><b>अभी कोई पुरानी गाड़ी दर्ज नहीं।</b></section>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,310px),1fr))', gap: 8 }}>
        {rows.slice(0, n).map(({ b, i }) => { const p = num(b.slPrice) - num(b.psPrice), done = b.status === 'Sold', side = (t, who, ph, x) => <div style={{ minWidth: 0 }}><div style={{ ...small, fontWeight: 700 }}>{t}</div><b style={{ overflowWrap: 'anywhere' }}>{who || '—'}</b>{ph && <div><a href={`tel:${ph}`} style={{ color: GOOD, fontWeight: 700, fontSize: 13 }}>{ph}</a></div>}<div style={{ fontWeight: 800 }}>{num(x) ? money(num(x)) : '—'}</div></div>; return (
          <article key={i} style={{ ...card, margin: 0, fontSize: 13.5 }}>
            <div style={{ display: 'flex', gap: 8 }}><b style={{ flex: 1, minWidth: 0, fontSize: 15.5, overflowWrap: 'anywhere' }}>{b.veh} {b.mdl}</b><span style={{ background: done ? '#e2e8f0' : '#dcfce7', color: done ? '#334155' : '#166534', borderRadius: 99, padding: '3px 9px', fontSize: 12, fontWeight: 800, alignSelf: 'flex-start' }}>{done ? 'बिक गई' : 'खड़ी है'}</span></div>
            <div style={small}>{[b.regNo, b.color, b.year, (b.regOwnerName || '') && `RC: ${b.regOwnerName}`].filter(Boolean).join(' · ')}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 8 }}>{side('किससे ली', b.exchangeCustName || b.custName, b.exchangeCustMob || b.custMob, b.psPrice)}{side('किसे बेची', b.buyerName, b.buyerMob, b.slPrice)}</div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 9 }}>{num(b.slPrice) > 0 && <b style={{ color: p < 0 ? BAD : GOOD }}>{p < 0 ? '▼' : '▲'} {money(Math.abs(p))} {p < 0 ? 'घाटा' : 'फ़ायदा'}</b>}{canDel && <button type="button" onClick={() => edit(i)} style={{ ...btn('#fff', C.ink, C.line), padding: '7px 10px', marginLeft: 'auto' }}>✏️ खोलें</button>}{canDel && <button type="button" onClick={() => del(i)} aria-label="हटाएँ" style={{ ...btn('#fff', C.red, C.line), padding: '7px 10px' }}>🗑️</button>}</div>
          </article>); })}
      </div>
      {rows.length > n && <button type="button" onClick={() => setN(n + 40)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', padding: 13, marginTop: 8 }}>और दिखाएँ ({rows.length - n} बाक़ी)</button>}
    </>
  );
}
