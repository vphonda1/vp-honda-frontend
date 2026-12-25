// ════════════════════════════════════════════════════════════════════════════
// CustomerServiceProfile.jsx — 👤 एक ग्राहक का पूरा पन्ना (route: /customer-profile/:customerId)
// ════════════════════════════════════════════════════════════════════════════
// गाड़ी · बीमा · RTO · हर सर्विस (KM, काम, parts, bill) · बाक़ी पैसा · काग़ज़ · बातचीत — एक जगह, और यहीं से दर्ज.
// 🆕 पहले यहाँ सर्विस की 7 तारीख़ें हाथ से भरनी पड़ती थीं और फ़ोन की पुरानी copy दिखती थी. अब सब सर्वर के उसी हिसाब से आता है
//    जिससे Dashboard, रिमाइंडर और RTO पेज चलते हैं: GET /api/home/customer/:id (utils/pageData.js)
// ════════════════════════════════════════════════════════════════════════════
import { ST } from '../utils/demandDoc';      // 🆕 📝
import { openForm } from '../utils/formDock';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiFetch, apiPost, apiPut } from '../utils/apiConfig';
import { isOwner } from '../utils/owner';
import { whoSay } from '../utils/msgText';
import { NTH, nthName } from '../utils/serviceWork';
import { Page, topBtn, Err, F, today } from '../components/EntryKit';
import { C, btn, card, fmt, small, n0, Grid, Stat, None, leftText, tel, GOOD, BAD } from '../components/DashKit';
import BottomSheet from '../components/BottomSheet';
import VehicleBill from '../components/VehicleBill';
import GatePass from '../components/GatePass';      // 🆕 🚪
import { can } from '../utils/perms';
import SalePaper from '../components/SalePaper';      // 🆕 📄
import DobSheet from '../components/DobSheet';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप

const InviteSheet = lazy(() => import('../components/InviteSheet'));      // 🆕 📱
const MsgOne = lazy(() => import('../components/MsgOne'));       // 🆕 ✉️

const AMBER = '#b45309';
const nth = n => (n ? `${nthName(n)} सर्विस` : 'सर्विस'), rs = v => `₹${Math.round(v || 0).toLocaleString('en-IN')}`;
const FOOT = '\n\n📍 V P HONDA, नरसिंहगढ़ रोड, परवलिया सड़क, भोपाल\n📞 9713394738';
const TALK = { called: 'बात हुई', promised: 'आने का वादा', no_answer: 'फ़ोन नहीं उठाया', busy: 'व्यस्त थे', later: 'बाद में कहा', not_int: 'रुचि नहीं', whatsapp: 'WhatsApp भेजा', email: 'ईमेल भेजा', sms: 'SMS भेजा', done: 'काम पूरा हुआ' };
const act = { ...btn('#fff', C.ink, C.line), padding: '9px 11px', fontSize: 13 };
const first = n => { const w = String(n || '').trim().split(/\s+/)[0] || ''; return w.charAt(0) + w.slice(1).toLowerCase(); };
const waOf = d => {
  const car = [d.car.model, d.car.reg && `(${d.car.reg})`].filter(Boolean).join(' '), l = [];
  if (d.ins.left !== null && d.ins.left <= 30) l.push(d.ins.left < 0 ? `🛡️ बीमा ${fmt(d.ins.end)} को ख़त्म हो चुका है।` : `🛡️ बीमा ${fmt(d.ins.end)} को ख़त्म हो रहा है।`);
  if (d.svc.next) l.push(`🔧 ${nth(d.svc.next.n)}: ${fmt(d.svc.next.d)}${d.svc.next.km ? ` या ${n0(d.svc.next.km)} KM` : ''}, जो पहले हो।`);
  return `नमस्ते ${first(d.name)} जी 🙏\n\nआपकी *${car || 'गाड़ी'}* के बारे में:\n${l.join('\n') || 'कोई मदद चाहिए तो बताएँ।'}${FOOT}`;
};

const Top = ({ children, right }) => <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}><h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 900 }}>{children}</h2>{right}</div>;

export default function CustomerServiceProfile() {
  const { customerId } = useParams(), nav = useNavigate(), owner = isOwner();
  const [d, setD] = useState(null), [err, setErr] = useState(''), [sheet, setSheet] = useState(''), [msg, setMsg] = useState(''), [open, setOpen] = useState(6);
  const load = useCallback(() => apiFetch(`/api/home/customer/${encodeURIComponent(customerId)}`).then(x => { setD(x); setErr(''); }).catch(e => setErr(e.status === 404 ? 'यह ग्राहक नहीं मिला। हो सकता है record हटा दिया गया हो।' : e.message)), [customerId]);
  useEffect(() => { setD(null); load(); }, [load]);
  useFresh(load);
  const saved = async t => { setSheet(''); setMsg(t); await load(); };

  if (!d) return <Page icon="👤" title="ग्राहक" color="#0369a1"><Err>{err}</Err>{!err && <section style={{ ...card, textAlign: 'center', padding: 28, color: C.sub }}>⏳ ग्राहक का हिसाब आ रहा है…</section>}{err && <button type="button" onClick={() => nav('/customers')} style={btn(C.ink)}>👥 सब ग्राहक</button>}</Page>;

  const own2 = owner && d.kind === 'service' && /^[0-9a-f]{24}$/i.test(d.id);
  const undo = async x => { if (!window.confirm(`${fmt(x.d)} की सर्विस हटाएँ?${x.no ? `\nbill ${x.no} भी हटेगा और parts stock में वापस आएँगे।` : ''}`)) return; try { await apiPost('/api/entry/service/undo', { key: d.sdKey, id: x.id }); await saved('🗑️ सर्विस हट गई'); } catch (e) { setErr(e.message); } };
  const c = d.car, s = d.svc, p = tel(d.phones[0]), key = d.sdKey || c.reg || (c.chassis.replace(/\D/g, '').length >= 6 ? `TEMP-${c.chassis.replace(/\D/g, '').slice(-6)}` : '');
  const nomin = d.kind === 'sale' && /^[0-9a-f]{24}$/i.test(d.id) ? (d.nominee ? { name: String(d.nominee).replace(/\s*[(\d].*$/, '') } : null) : null;
  const owe = d.dues.reduce((t, x) => t + x.left, 0) + (d.sdDue?.left || 0), find = c.reg || p || d.name, out = d.kind === 'service', noIns = !out && !d.ins.done && !d.ins.start && (!d.rto || d.rto.stage === 'noins');
  const insT = noIns ? ['अभी नहीं हुआ', BAD] : d.ins.left === null ? (out ? ['पता नहीं', ''] : ['तारीख़ नहीं भरी', AMBER]) : d.ins.left < 0 ? [`${-d.ins.left} दिन पहले ख़त्म`, BAD] : d.ins.left <= 30 ? [`${d.ins.left} दिन बाक़ी`, AMBER] : ['चालू', GOOD];
  const rtoT = !d.rto ? null : d.rto.done ? ['हो गया', GOOD] : d.rto.stage === 'noins' ? ['बीमे के बाद होगा', AMBER] : d.rto.left !== null && d.rto.left < 0 ? [`${-d.rto.left} दिन से पेनल्टी`, BAD] : ['बाक़ी', AMBER];
  // 🆕 🛡️ Extended Warranty: आ गई / आनी है / नहीं ली (pages/EwPage.jsx वाला ही हिसाब)
  const E = d.ew, e0 = E?.list[0], ewT = !E ? null : e0 ? [e0.st === 'sug' ? 'शायद आ गई' : E.list.length > 1 ? `${E.list.length} policy` : e0.plan === 3 ? '3 साल वाली' : '1 साल वाली', e0.st === 'sug' ? AMBER : GOOD, e0.st === 'sug' ? 'नंबर पक्का करना है' : `${e0.no}${e0.till ? `, क़रीब ${fmt(e0.till)} तक` : ''}`, `/ew?q=${encodeURIComponent(e0.no)}`] : ['policy आनी है', E.days > 10 ? BAD : AMBER, `${E.days} दिन हुए${E.amt ? `, ${rs(E.amt)} ले चुके` : ''}`, '/ew?tab=wait'];
  const facts = [['सुराना का चालान', d.sura ? [d.sura.no && `${d.sura.no}`, d.sura.d && fmt(d.sura.d), d.sura.amt && `${rs(d.sura.amt)} में आई`, d.sura.vno].filter(Boolean).join(' · ') : ''], ['इस गाड़ी पर बचा', d.sura?.mg ? `margin ${rs(d.sura.mg)}${d.sura.ew ? ` − EW ${rs(d.sura.ew)}` : ''}${d.sura.acc ? ` − accessories ${rs(d.sura.acc)}` : ''} = ${rs(d.sura.pft)}` : ''], ['EW policy', E?.list.filter(x => x.st !== 'sug').map(x => x.no).join(', ')], ['पिता / पति', d.father], ['पता', d.address], ['जन्म', /^\d{4}-/.test(d.dob) ? fmt(d.dob) : d.dob], ['आधार', d.aadhar], ['PAN', d.pan], ['नॉमिनी', d.nominee], ['बिक्री नंबर', d.sNo], ['चेसिस', c.chassis], ['इंजन', c.engine], ['चाबी', c.key], ['बैटरी', c.battery], ['फ़ाइनेंस', c.fin], ['दाम', c.price ? rs(c.price) : '']].filter(x => String(x[1] || '').trim());

  return (
    <Page icon="👤" title={d.name} sub={[c.model, c.variant && !c.model.includes(c.variant) ? c.variant : '', c.color, c.reg || 'नंबर अभी नहीं'].filter(Boolean).join(' · ')} color="#0369a1"
      right={<>{p && <><a href={`tel:${p}`} style={{ ...topBtn, textDecoration: 'none' }}>📞 {p}</a><a href={`https://wa.me/91${p}?text=${encodeURIComponent(waOf(d))}`} target="_blank" rel="noreferrer" style={{ ...topBtn, textDecoration: 'none' }}>💬 WhatsApp</a></>}{owner && d.kind === 'sale' && <button type="button" onClick={() => nav(`/sale-form?id=${d.id}`)} style={topBtn}>✏️ सुधारें</button>}{own2 && <button type="button" onClick={() => setSheet('edit')} style={topBtn}>✏️ सुधारें</button>}</>}>
      <Err>{err}</Err>
      {msg && <div role="status" style={{ ...card, borderColor: '#bbf7d0', background: '#f0fdf4', fontWeight: 800, color: '#166534' }}>{msg}</div>}
      {d.phones.length > 1 && <div style={{ fontSize: 13.5, marginBottom: 8 }}>दूसरा नंबर: {d.phones.slice(1).map(x => <a key={x} href={`tel:${x}`} style={{ color: C.blue, fontWeight: 800, marginRight: 10 }}>📞 {x}{(() => { const w = (d.two || []).find(z => z.p === x); return w?.who ? ` (${whoSay({ who: w.who, whoN: w.n, rel: w.rel })})` : ''; })()}</a>)}</div>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10, marginRight: 56 }}>
        <button type="button" onClick={() => nav(`/service-form?q=${encodeURIComponent(find)}`)} style={{ ...btn('#0f766e'), flex: '1 1 130px' }}>🔧 सर्विस करें</button>
        <button type="button" onClick={() => nav(`/job-cards?new=${encodeURIComponent(find)}`)} style={{ ...btn('#fff', C.ink, C.line), flex: '1 1 130px' }}>🎫 गाड़ी जमा करें</button>
        <button type="button" onClick={() => openForm('demand', new URLSearchParams({ ...(d.kind === 'sale' ? { cid: d.id } : {}), n: d.name, p: p || '', model: c.model || '', reg: c.reg || '', ch: c.chassis || '' }).toString())} style={{ ...btn('#fff', C.ink, C.line), flex: '1 1 130px' }}>🔩 Part चाहिए</button>
        {p && <button type="button" onClick={() => setSheet('msg')} style={{ ...btn('#fff', C.ink, C.line), flex: '1 1 130px' }}>✉️ संदेश भेजें</button>}{p && <button type="button" onClick={() => setSheet('app')} style={{ ...btn('#fff', C.ink, C.line), flex: '1 1 130px' }}>📱 {d.app ? 'ऐप जुड़ा है ✓' : 'ऐप का link'}</button>}{d.kind === 'sale' && can('sale') && <button type="button" onClick={() => setSheet('gate')} style={{ ...btn('#fff', C.ink, C.line), flex: '1 1 130px' }}>🚪 गेट पास</button>}{d.kind === 'sale' && <SalePaper kind="intim" id={d.id} name={d.name} style={{ ...btn('#1d4ed8'), flex: '1 1 130px' }} />}{d.kind === 'sale' && <SalePaper id={d.id} name={d.name} style={{ ...btn('#fff', C.ink, C.line), flex: '1 1 130px' }} />}
      </div>

      <Grid min={128}>
        <Stat l="🛡️ बीमा" v={<span style={{ fontSize: 17 }}>{insT[0]}</span>} tone={insT[1]} sub={d.ins.end && !noIns ? `${fmt(d.ins.end)} तक` : c.sold ? `बिकी ${fmt(c.sold)}` : out ? 'बाहर की गाड़ी' : ''} />
        {rtoT && <Stat l="🚗 RTO" v={<span style={{ fontSize: 17 }}>{rtoT[0]}</span>} tone={rtoT[1]} sub={d.rto.done ? (d.rto.date ? fmt(d.rto.date) : c.reg) : d.rto.deadline ? `आख़िरी दिन ${fmt(d.rto.deadline)}` : ''} />}
        {!out && ewT && <Stat l="🛡️ EW" v={<span style={{ fontSize: 17 }}>{ewT[0]}</span>} tone={ewT[1]} sub={ewT[2]} onClick={() => nav(ewT[3])} />}
        <Stat l="🔧 सर्विस" v={`${s.n} बार`} tone={!s.n && c.sold && s.next && s.next.d < d.today ? BAD : ''} sub={s.last ? `आख़िरी ${fmt(s.last.date)}` : 'अभी एक भी नहीं'} />
        {d.seeDue && <Stat l="💳 बाक़ी पैसा" v={rs(owe)} tone={owe ? BAD : GOOD} sub={owe ? 'लेना है' : 'कुछ बाक़ी नहीं'} />}
      </Grid>
      {(noIns || (d.rto && !d.rto.done && d.rto.stage !== 'noins') || (d.ins.left !== null && d.ins.left <= 45)) && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {noIns && (d.rto?.id || key) && <button type="button" onClick={() => setSheet('ins')} style={{ ...btn('#1d4ed8'), flex: '1 1 150px' }}>🛡️ बीमा हो गया</button>}
        {!noIns && d.ins.left !== null && d.ins.left <= 45 && key && <button type="button" onClick={() => setSheet('renew')} style={{ ...btn('#1d4ed8'), flex: '1 1 150px' }}>🛡️ बीमा renew हुआ</button>}
        {d.rto && !d.rto.done && d.rto.stage !== 'noins' && <button type="button" onClick={() => setSheet('rto')} style={{ ...btn('#7c3aed'), flex: '1 1 150px' }}>🚗 RTO हो गया</button>}
      </div>}

      {d.dem?.length > 0 && <section style={card}><Top right={<button type="button" onClick={() => nav('/parts?tab=demand')} style={{ ...act, padding: '6px 10px' }}>डिमांड सूची</button>}>🔩 इनके माँगे parts</Top>{d.dem.map(x => <div key={x.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, borderTop: `1px solid ${C.line}`, padding: '7px 0', fontSize: 14 }}><span style={{ minWidth: 0 }}><b>{x.t}</b>{x.q > 1 ? ` × ${x.q}` : ''}<span style={{ ...small, display: 'block' }}>{[x.code, fmt(x.d)].filter(Boolean).join(' · ')}</span></span><b style={{ color: ST[x.st]?.[1], whiteSpace: 'nowrap' }}>{ST[x.st]?.[0]}</b></div>)}</section>}

      {s.next && <section style={{ ...card, borderLeft: `5px solid ${s.next.d < d.today ? BAD : '#0f766e'}` }}>
        <b style={{ fontSize: 15 }}>⏭️ अगली: {nth(s.next.n)}{s.next.kind === 'FREE' ? ' (मुफ़्त)' : ''}</b>
        <div style={{ fontSize: 14, marginTop: 2 }}>{fmt(s.next.d)} <b style={{ color: s.next.d < d.today ? BAD : C.sub }}>({leftText(Math.round((Date.parse(s.next.d) - Date.parse(d.today)) / 864e5))})</b>{s.next.km ? ` या ${n0(s.next.km)} KM, जो पहले हो` : ''}</div>
        {s.next.kmNow > 0 && <div style={small}>अब तक क़रीब {n0(s.next.kmNow)} KM चल चुकी होगी (पुरानी चाल से अंदाज़ा)</div>}
        {s.next.kit.length > 0 && <details style={{ marginTop: 6 }}><summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 13 }}>इसमें लगने वाले parts ({s.next.kit.length}){s.next.kit.some(x => x.s < x.q) ? ' ⚠️ stock कम' : ''}</summary>{s.next.kit.map(x => <div key={x.t} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, borderTop: `1px solid ${C.line}`, padding: '5px 0' }}><span>{x.t} × {x.q}</span><b style={{ color: x.s < x.q ? BAD : GOOD, whiteSpace: 'nowrap' }}>stock {n0(x.s)}</b></div>)}</details>}
      </section>}

      <section style={card}>
        <Top right={key ? <button type="button" onClick={() => setSheet('old')} style={{ ...act, padding: '6px 10px' }}>➕ पुरानी सर्विस</button> : null}>🔧 अब तक की सर्विस</Top>
        {s.spent > 0 && <div style={{ ...small, marginBottom: 4 }}>सर्विस पर अब तक {rs(s.spent)} के bill</div>}
        {!s.list.length && <None>अभी कोई सर्विस दर्ज नहीं। कहीं और कराई हो तो "➕ पुरानी सर्विस" से जोड़ दें, अगली तारीख़ उसी से गिनेगी।</None>}
        {s.list.slice(0, open).map((x, i) => (
          <div key={x.d + i} style={{ borderLeft: `3px solid ${x.n ? '#0f766e' : C.line}`, padding: '2px 0 12px 12px', marginLeft: 4, position: 'relative' }}>
            <i style={{ position: 'absolute', left: -7, top: 6, width: 10, height: 10, borderRadius: '50%', background: x.n ? '#0f766e' : '#94a3b8', border: '1px solid #fff' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ fontSize: 14.5 }}>{x.n ? nth(x.n) : x.bill ? 'दूसरा काम / bill' : 'सर्विस'}{x.t && x.n ? <span style={{ ...small, fontWeight: 700 }}> · {x.t === 'FREE' ? 'मुफ़्त' : x.t === 'PAID' ? 'पेड' : x.t}</span> : ''}</b>{x.amt > 0 && <b style={{ whiteSpace: 'nowrap' }}>{rs(x.amt)}</b>}</div>
            <div style={small}>{fmt(x.d)}{x.km ? ` · ${n0(x.km)} KM` : ''}{x.by ? ` · ${x.by}` : ''}</div>
            {(x.work.length > 0 || x.note) && <div style={{ fontSize: 13, marginTop: 2 }}>{[...x.work, x.note].filter(Boolean).join(', ')}</div>}
            {x.items?.length > 0 && <details style={{ marginTop: 3 }}><summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 700, color: C.blue }}>🔩 {x.items.length} parts और काम</summary><div style={{ fontSize: 13, lineHeight: 1.6 }}>{x.items.map((t, j) => <div key={j}>{t.t}{t.q > 1 ? ` × ${n0(t.q)}` : ''}</div>)}</div></details>}
            <div style={{ display: 'flex', gap: 6 }}>{x.bill && <button type="button" onClick={() => nav(`/invoice/${x.bill}`)} style={{ ...act, padding: '5px 9px', marginTop: 5 }}>🧾 bill {x.no}</button>}{owner && x.id && d.sdKey && <button type="button" onClick={() => undo(x)} aria-label={`${fmt(x.d)} की सर्विस हटाएँ`} style={{ ...act, padding: '5px 9px', marginTop: 5, color: BAD }}>🗑️</button>}</div>
          </div>))}
        {s.list.length > open && <button type="button" onClick={() => setOpen(99)} style={{ ...act, width: '100%' }}>और दिखाएँ ({s.list.length - open} बाक़ी)</button>}
      </section>

      {(d.seeDue || d.bill || (d.kind === 'sale' && owner)) && <section style={card}>
        <Top>{d.seeDue ? '💰 पैसा और bill' : '🧾 bill'}</Top>
        {d.dues.filter(x => x.left > 0).map(x => <div key={x.id} style={{ borderTop: `1px solid ${C.line}`, padding: '8px 0', fontSize: 14 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ color: BAD }}>{rs(x.left)} बाक़ी</b><span>{x.due ? <>देना था <b style={{ color: x.due < d.today ? BAD : C.ink }}>{fmt(x.due)}</b></> : 'तारीख़ तय नहीं'}</span></div><div style={small}>{x.paid > 0 ? `${rs(x.paid)} दे चुके` : 'अभी कुछ नहीं दिया'}{x.note ? ` · ${x.note}` : ''}</div></div>)}
        {d.sdDue && <div style={{ borderTop: `1px solid ${C.line}`, padding: '8px 0', fontSize: 14 }}><b style={{ color: BAD }}>{rs(d.sdDue.left)} बाक़ी</b>{d.sdDue.due ? ` · ${fmt(d.sdDue.due)} तक` : ''}</div>}
        {owe > 0 ? <button type="button" onClick={() => nav(`/payments?q=${encodeURIComponent(p || d.name)}`)} style={{ ...btn('#15803d'), width: '100%', margin: '4px 0 8px' }}>💵 पैसा मिला, दर्ज करें</button> : d.seeDue && <None>कुछ बाक़ी नहीं।</None>}
        {d.bill ? <button type="button" onClick={() => nav(`/invoice/${d.bill.id}`)} style={act}>🧾 गाड़ी का Tax Invoice {d.bill.no}{d.bill.amt ? ` · ${rs(d.bill.amt)}` : ''}</button>
          : d.kind === 'sale' && owner && <button type="button" onClick={() => setSheet('bill')} style={act}>🧾 गाड़ी का Tax Invoice बनाएँ</button>}
      </section>}

      {d.docs && (!out || d.docs.n > 0) && <section style={card}>
        <Top right={<button type="button" onClick={() => nav(`/documents?q=${encodeURIComponent(p || d.name)}`)} style={{ ...act, padding: '6px 10px' }}>📂 खोलें</button>}>📁 काग़ज़</Top>
        <div style={{ fontSize: 13.5 }}>{d.docs.n ? `${d.docs.n} काग़ज़ रखे हैं।` : 'अभी कोई काग़ज़ नहीं रखा।'}{!out && d.docs.miss.length > 0 && <> बाक़ी: <b style={{ color: AMBER }}>{d.docs.miss.join(', ')}</b></>}</div>
      </section>}

      {/* 🆕 📇 ईमेल और नॉमिनी का मोबाइल */}
      {(p || nomin) && d.email !== undefined && <section style={card}><Top>📇 संपर्क</Top>
        {p && <Reach icon="📧" l="ईमेल" v={d.email} type="email" edit={!d.email || owner} save={v => apiPost('/api/msg/contact', { p, email: v })} done={saved} />}
        {nomin && <Reach icon="👪" l={`नॉमिनी ${nomin.name}`} v={d.nomPhone} type="tel" edit={!d.nomPhone || owner} save={v => apiPost('/api/msg/contact', { id: d.id, nomPhone: v })} done={saved} />}
        {d.stop ? <div style={{ ...small, color: BAD, fontWeight: 800, marginTop: 4 }}>🚫 इन्होंने संदेश के लिए मना किया है। अपने-आप कुछ नहीं जाएगा।</div> : null}</section>}

      {/* 🎂 ग्राहक और नॉमिनी का जन्मदिन */}
      {d.bday?.length > 0 && <section style={card}><Top right={d.bday.some(b => b.md && !b.jan1) ? <button type="button" onClick={() => nav('/birthdays')} style={{ ...act, padding: '6px 10px' }}>💬 बधाई</button> : null}>🎂 जन्मदिन</Top>
        {d.bday.map(b => <div key={b.w} style={{ display: 'flex', gap: 8, alignItems: 'center', borderTop: `1px solid ${C.line}`, padding: '7px 0', fontSize: 14 }}><span style={{ flex: 1, minWidth: 0 }}><b style={{ overflowWrap: 'anywhere' }}>{b.name}</b><span style={small}> · {b.w === 'n' ? b.rel || 'नॉमिनी' : 'ग्राहक'}</span><div style={{ ...small, color: b.md && !b.jan1 && b.n >= 0 && b.n <= 7 ? '#be185d' : C.sub, fontWeight: 700 }}>{!b.md ? 'तारीख़ नहीं भरी' : b.jan1 ? '1 जनवरी (आधार वाली, असली अलग हो सकती है)' : `${fmt(b.d).replace(/ \d{4}$/, '')}${b.n >= -15 && b.n <= 60 ? ` · ${b.n < 0 ? `${-b.n} दिन पहले था` : leftText(b.n)}` : ''}`}</div></span>
          {(!b.md || b.jan1 || owner) && /^[0-9a-f]{24}$/i.test(d.id) && <button type="button" onClick={() => setSheet(`dob-${b.w}`)} aria-label={`${b.name} का जन्मदिन भरें`} style={{ ...act, padding: '5px 9px' }}>✏️</button>}</div>)}</section>}

      {d.talk.length > 0 && <section style={card}><Top>💬 पिछली बातचीत</Top>{d.talk.map((t, i) => <div key={i} style={{ borderTop: `1px solid ${C.line}`, padding: '6px 0', fontSize: 13.5 }}><b>{fmt(t.d)}</b> · {TALK[t.st] || 'बात हुई'}{t.note ? ` · ${t.note}` : ''}{t.by ? <span style={small}> · {t.by}</span> : ''}</div>)}</section>}

      {d.sura?.bad.length > 0 && <section style={{ ...card, borderLeft: `4px solid ${AMBER}` }}><Top right={<button type="button" onClick={() => nav('/surana?tab=veh')} style={{ ...act, padding: '6px 10px' }}>🤝 पोर्टल</button>}>🤝 सुराना से मिलान</Top>{d.sura.bad.map((b, i) => <div key={i} style={{ borderTop: `1px solid ${C.line}`, padding: '7px 0', fontSize: 13.5, lineHeight: 1.5 }}><b>{b.t}</b><div>{b.why}</div><div style={small}>👉 {b.todo}</div></div>)}</section>}

      <details style={card}><summary style={{ cursor: 'pointer', fontWeight: 900, fontSize: 15 }}>📇 पूरी जानकारी</summary><div style={{ marginTop: 6 }}>{facts.map(([a, b]) => <div key={a} style={{ display: 'grid', gridTemplateColumns: '92px 1fr', gap: 8, borderTop: `1px solid ${C.line}`, padding: '6px 0', fontSize: 13.5 }}><span style={{ color: C.sub }}>{a}</span><b style={{ overflowWrap: 'anywhere' }}>{b}</b></div>)}{!facts.length && <None>और कुछ दर्ज नहीं।</None>}{owner && key && !noIns && <button type="button" onClick={() => setSheet('fixins')} style={{ ...act, marginTop: 10 }}>✏️ बीमे की तारीख़ सुधारें</button>}</div></details>

      {sheet === 'gate' && <BottomSheet title="🚪 गेट पास" close={() => setSheet('')}><GatePass saleId={d.id} /></BottomSheet>}
      {sheet === 'bill' && <BottomSheet title="🧾 गाड़ी का Tax Invoice" wide close={() => { setSheet(''); load(); }}><VehicleBill saleId={d.id} /></BottomSheet>}
      {sheet === 'app' && <Suspense fallback={null}><InviteSheet p={p} n={d.name} close={() => setSheet('')} /></Suspense>}
      {sheet === 'msg' && <Suspense fallback={null}><MsgOne who={{ p, n: d.name, e: d.email, veh: c.model, reg: c.reg, stop: d.stop }} start={{ t: s.last ? 'after' : 'thanks', v: { d: s.last?.date || s.next?.d || '' } }} close={() => setSheet('')} done={() => {}} /></Suspense>}
      {/^dob-/.test(sheet) && <DobSheet x={{ id: d.id, w: sheet.slice(4), name: d.bday.find(b => b.w === sheet.slice(4))?.name || d.name, of: sheet === 'dob-n' ? d.name : '' }} close={() => setSheet('')} done={saved} />}
      {sheet === 'edit' && <EditPerson d={d} close={() => setSheet('')} saved={saved} gone={() => nav('/customers?tab=outside')} />}
      {['ins', 'fixins', 'renew', 'rto', 'old'].includes(sheet) && <Mark kind={sheet} d={d} sdKey={key} close={() => setSheet('')} saved={saved} />}
    </Page>
  );
}

/** 📧 / 👪 एक पंक्ति: दिखे, न हो तो यहीं भर दें */
function Reach({ icon, l, v, type, edit, save, done }) {
  const [on, setOn] = useState(false), [x, setX] = useState(v || ''), [err, setErr] = useState(''), tele = type === 'tel', ok = tele ? /^[6-9]\d{9}$/.test(x) : /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(x);
  const go = async () => { setErr(''); try { await save(x); setOn(false); await done('✅ सेव हुआ'); } catch (e) { setErr(e.message); } };
  return <div style={{ borderTop: `1px solid ${C.line}`, padding: '7px 0', fontSize: 14 }}><div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}><span style={small}>{icon} {l}</span><br />{v ? (tele ? <a href={`tel:${v}`} style={{ color: C.blue, fontWeight: 800 }}>{v}</a> : <b>{v}</b>) : <span style={{ color: AMBER, fontWeight: 700 }}>नहीं भरा</span>}</span>{edit && !on && <button type="button" onClick={() => { setX(v || ''); setOn(true); }} aria-label={`${l} भरें`} style={{ ...act, padding: '6px 10px' }}>{v ? '✏️' : '➕ भरें'}</button>}</div>
    {on && <><div style={{ display: 'flex', gap: 6, marginTop: 5 }}><input autoFocus type={type} inputMode={tele ? 'numeric' : 'email'} autoCapitalize="none" maxLength={tele ? 10 : 80} value={x} onChange={e => setX(tele ? e.target.value.replace(/\D/g, '') : e.target.value.trim())} aria-label={l} placeholder={tele ? '10 अंक' : 'ram@gmail.com'} style={{ flex: 1, minWidth: 0, padding: 10, fontSize: 16, border: `1px solid ${C.line}`, borderRadius: 9, background: '#fff', color: C.ink }} /><button type="button" disabled={!ok} onClick={go} aria-label="सेव करें" style={btn(ok ? C.green : '#94a3b8')}>✅</button><button type="button" onClick={() => setOn(false)} aria-label="रहने दें" style={act}>✕</button></div><Err>{err}</Err></>}</div>;
}

/** एक छोटा फ़ॉर्म: बीमा हुआ / renew · RTO हुआ · पुरानी सर्विस */
function Mark({ kind, d, sdKey, close, saved }) {
  const T = { ins: '🛡️ बीमा किस दिन हुआ?', fixins: '✏️ बीमा असल में किस दिन हुआ?', renew: '🛡️ नया बीमा किस दिन से?', rto: '🚗 RTO किस दिन हुआ?', old: '➕ पुरानी सर्विस दर्ज करें' }[kind];
  const [f, setF] = useState({ date: kind === 'old' ? '' : kind === 'fixins' ? d.ins.start : today(), n: Math.min(7, (d.svc.last?.n || 0) + 1), km: '', note: '', reg: d.car.reg }), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const who = { customerName: d.name, phone: d.phones[0] || '', vehicle: d.car.model, customerId: d.id }, sd = `/api/service-data/${encodeURIComponent(sdKey)}`;
  const go = async () => {
    if (!f.date) return setErr('तारीख़ भरें।');
    setBusy(true); setErr('');
    try {
      if (kind === 'ins' || kind === 'fixins') { if (d.rto?.id) await apiPost(`/api/rto/${d.rto.id}/insured`, { date: f.date }); else await apiPut(sd, { ...who, insuranceStartDate: f.date }); }
      else if (kind === 'renew') await apiPut(sd, { ...who, insuranceStartDate: f.date, insuranceRenewed: false });
      else if (kind === 'rto') await apiPost(`/api/rto/${d.rto.id}/done`, { date: f.date, regNo: f.reg });
      else await apiPost(`${sd}/visit`, { date: f.date, km: f.km, n: f.n, note: f.note, who });
      await saved({ fixins: '✅ बीमे की तारीख़ बदल गई।', ins: '✅ बीमा दर्ज हुआ, अब RTO के 7 दिन इसी तारीख़ से गिने जाएँगे।', renew: '✅ नया बीमा दर्ज हुआ।', rto: '✅ RTO दर्ज हुआ।', old: '✅ सर्विस जुड़ गई, अगली तारीख़ बदल गई।' }[kind]);
    } catch (e) { setErr(e.message); setBusy(false); }
    return undefined;
  };
  return (
    <BottomSheet title={T} close={close}>
      <F l="तारीख़" need type="date" max={kind === 'renew' ? undefined : today()} min={kind === 'old' ? undefined : d.car.sold || undefined} v={f.date} set={v => setF({ ...f, date: v })} />
      {kind === 'rto' && <F l="गाड़ी नंबर (आ गया हो तो)" placeholder="MP04AB1234" v={f.reg} set={v => setF({ ...f, reg: v.toUpperCase() })} />}
      {kind === 'old' && <>
        <label style={{ fontSize: 13, fontWeight: 800, display: 'block', marginBottom: 9 }}>कौन-सी सर्विस<select value={f.n} onChange={e => setF({ ...f, n: Number(e.target.value) })} style={{ width: '100%', padding: 10, fontSize: 16, border: `1px solid ${C.line}`, borderRadius: 9, marginTop: 3, background: '#fff', color: C.ink }}>{NTH.map((x, i) => <option key={x} value={i + 1}>{x}</option>)}<option value={0}>दूसरा काम</option></select></label>
        <F l="कितने KM पर" inputMode="numeric" v={f.km} set={v => setF({ ...f, km: v.replace(/\D/g, '') })} /><F l="कुछ लिखना हो (जैसे दूसरी एजेंसी पर कराई)" v={f.note} set={v => setF({ ...f, note: v })} maxLength={200} /></>}
      <Err>{err}</Err>
      <button type="button" onClick={go} disabled={busy} style={{ ...btn(C.green), width: '100%', padding: 13, fontSize: 16 }}>{busy ? '⏳ सेव हो रहा है…' : '✅ सेव करें'}</button>
    </BottomSheet>
  );
}

/** बाहर की गाड़ी का ग्राहक सुधारना (मालिक). हमारी बेची गाड़ी का सुधार बिक्री फ़ॉर्म में है */
function EditPerson({ d, close, saved, gone }) {
  const [f, setF] = useState({ customerName: d.name, phone: d.phones.join(' / '), vehicleModel: d.car.model, registrationNo: d.car.reg, address: d.address }), S = k => v => setF(x => ({ ...x, [k]: v })), [err, setErr] = useState(''), [busy, setBusy] = useState(false), url = `/api/serviceCustomers/${d.id}`;
  const run = async (fn, t) => { setBusy(true); setErr(''); try { await fn(); await t(); } catch (e) { setErr(e.message); setBusy(false); } };
  return (
    <BottomSheet title="✏️ ग्राहक सुधारें" close={close}>
      <F l="नाम" need v={f.customerName} set={S('customerName')} /><F l="मोबाइल" need type="tel" v={f.phone} set={S('phone')} /><F l="गाड़ी" v={f.vehicleModel} set={S('vehicleModel')} /><F l="गाड़ी नंबर" v={f.registrationNo} set={v => S('registrationNo')(v.toUpperCase().replace(/[\s-]/g, ''))} /><F l="पता" v={f.address} set={S('address')} />
      <Err>{err}</Err>
      <button type="button" disabled={busy} onClick={() => (f.customerName.trim() ? run(() => apiPut(url, f), () => saved('✅ बदलाव सेव हुए')) : setErr('नाम भरें।'))} style={{ ...btn(C.green), width: '100%', padding: 13, fontSize: 16 }}>{busy ? '⏳…' : '✅ सेव करें'}</button>
      <button type="button" disabled={busy} onClick={() => window.confirm(`${d.name} का record हटाएँ? हुई सर्विस और bill नहीं हटेंगे।`) && run(() => apiFetch(url, { method: 'DELETE' }), gone)} style={{ ...act, width: '100%', marginTop: 8, color: BAD }}>🗑️ हटाएँ</button>
    </BottomSheet>
  );
}
