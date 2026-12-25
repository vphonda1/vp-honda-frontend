// ════════════════════════════════════════════════════════════════════════════
// PaymentTracker.jsx — 💳 किससे कितना लेना (route: /payments   ?q=फ़ोन या नाम)
// ════════════════════════════════════════════════════════════════════════════
// ऊपर chart: कितने दिन से बाक़ी, हर महीने कितना आया, कैसे आया. नीचे हर ग्राहक: call, WhatsApp, "पैसा मिला", तारीख़.
// 🆕 "पैसा मिला" → खाते में जमा + रसीद उसी समय (WhatsApp / PDF / छापें). पहले से जमा पैसे की रसीद: "खाता" या "आख़िर में कौन दे गया" से.
// 🆕 बाक़ी दो जगह से आता है और दोनों यहाँ दिखते हैं: खाता (PaymentTracker: बिक्री / सर्विस फ़ॉर्म, EMI, उधारी) और Excel का सर्विस data.
//    जो रक़म Dashboard और रिमाइंडर में है, वही यहाँ: GET /api/home/payments (utils/pageData.js)
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, apiPost, apiPut, apiPatch } from '../utils/apiConfig';
import { isOwner } from '../utils/owner';
import { waText } from '../utils/reminderText';
import { Page, topBtn, Err, F, Money, Seg, grid2, num, today, newId } from '../components/EntryKit';
import ReceiptSheet from '../components/ReceiptSheet';
import { C, btn, card, chip, fld, fmt, small, n0, money, Months, None, tel, GOOD, BAD, BLUE, ORANGE } from '../components/DashKit';
import { Box, Wall, Donut, Legend, SLOT } from '../components/DashCharts';
import BottomSheet from '../components/BottomSheet';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप

const rs = v => `₹${Math.round(v || 0).toLocaleString('en-IN')}`, AMBER = '#b45309', act = { ...btn('#fff', C.ink, C.line), padding: '9px 11px', fontSize: 13 };
const AGE = [['old', '90 दिन से ज़्यादा', BAD], ['m3', '31 से 90 दिन', '#ea580c'], ['m1', '30 दिन तक', '#d97706'], ['today', 'आज देना है', BLUE], ['next', 'अभी समय है', GOOD], ['none', 'तारीख़ तय नहीं', '#64748b']];
const TYPE = { balance: 'बाक़ी', udhaari: 'उधारी', emi: 'EMI' }, MODES = [['cash', 'नक़द'], ['upi', 'UPI'], ['neft', 'बैंक'], ['cheque', 'चेक']], modeName = m => (MODES.find(x => x[0] === m) || [0, 'दूसरा'])[1];
const lateText = r => (r.late === null ? 'तारीख़ तय नहीं' : r.late > 0 ? `${r.late} दिन निकले` : r.late === 0 ? 'आज देना है' : `${-r.late} दिन बाद`);
const me = () => { try { return JSON.parse(localStorage.getItem('vpSession') || '{}').name || ''; } catch { return ''; } };

export default function PaymentTracker() {
  const nav = useNavigate(), [sp, setSp] = useSearchParams(), owner = isOwner();
  const [d, setD] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [q, setQ] = useState(sp.get('q') || ''), [show, setShow] = useState('live'), [n, setN] = useState(20), [sheet, setSheet] = useState(null);
  const load = useCallback(() => apiFetch('/api/home/payments').then(x => { setD(x); setErr(''); }).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)), []);
  useEffect(() => { load(); }, [load]);
  useFresh(load);
  useEffect(() => { setN(20); }, [q, show]);
  // 🆕 "कुछ भी मदद" और खोज से: ?pay=<खाता>&amt=5000 → जमा करने की खिड़की, ?new=1 → नया बाक़ी. पता पहले साफ़, फिर खिड़की (Back पर दोबारा न खुले)
  const payId = sp.get('pay'), wantNew = sp.get('new') !== null, qIn = sp.get('q');
  useEffect(() => { if (qIn !== null) setQ(qIn); }, [qIn]);
  useEffect(() => {
    if (wantNew) { setSp({}, { replace: true }); setSheet({ k: 'new' }); return; }
    if (!payId || !d) return;
    const r = d.rows.find(x => x.id === payId), amt = Math.round(Number(sp.get('amt')) || 0); setSp({}, { replace: true });
    if (!r) setMsg('यह खाता अब नहीं मिला। नीचे नाम से खोजें।'); else if (r.left > 0) setSheet({ k: 'pay', r, amt }); else { setMsg(`✅ ${r.name} का कुछ बाक़ी नहीं, पूरा हिसाब चुक गया है।`); setShow('paid'); setQ(r.ph || r.name); }
  }, [payId, wantNew, d, sp, setSp]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase(), k = t.replace(/\D/g, '');
    return (d?.rows || []).filter(r => (show === 'live' ? r.left > 0 : show === 'paid' ? !(r.left > 0) : r.left > 0 && r.b === show) && (!t || `${r.name} ${r.veh}`.toLowerCase().includes(t) || (k.length > 3 && r.ph.includes(k))));
  }, [d, q, show]);
  const saved = async (t, rc) => { setSheet(rc ? { k: 'rc', rc, note: t } : null); setMsg(t); await load(); };
  const top = d ? d.rows.filter(r => r.left > 0).slice(0, 5) : [], overdue = d ? ['old', 'm3', 'm1'].reduce((s, k) => s + (d.age[k]?.v || 0), 0) : 0, maxA = d ? Math.max(1, ...Object.values(d.age).map(a => a.v)) : 1, modes = (d?.modes || []).map((m, i) => ({ ...m, c: SLOT[i] }));

  return (
    <Page icon="💳" title="किससे कितना लेना" sub="बाक़ी, उधारी और EMI, एक जगह" color="#15803d"
      right={<><button type="button" onClick={() => setSheet({ k: 'new' })} style={{ ...topBtn, background: '#16a34a' }}>➕ नया बाक़ी / EMI</button><button type="button" onClick={() => nav('/received-payments')} style={topBtn}>🧾 रसीदें</button></>}>
      <Err>{err}</Err>
      {!d && !err && <section style={{ ...card, textAlign: 'center', padding: 28, color: C.sub }}>⏳ हिसाब आ रहा है…</section>}
      {msg && <div role="status" style={{ ...card, background: '#f0fdf4', borderColor: '#bbf7d0', color: '#166534', fontWeight: 800 }}>{msg}</div>}
      {d && <>
        <section style={{ ...card, marginRight: 56 }}>
          <div style={small}>कुल लेना है</div><div style={{ fontSize: 30, fontWeight: 900, lineHeight: 1.15, color: d.left ? BAD : GOOD }}>{rs(d.left)}</div>
          <div style={{ fontSize: 13.5, marginTop: 2 }}>{d.n ? <>{d.n} ग्राहकों से{overdue > 0 && <>, इसमें <b style={{ color: BAD }}>{rs(overdue)}</b> का समय निकल चुका</>}।</> : 'किसी से कुछ बाक़ी नहीं।'}{d.week > 0 && <> अगले 7 दिन में <b>{rs(d.week)}</b> आना है।</>}</div>
        </section>
        <Wall>
          <Box t="⏳ कितने दिन से बाक़ी" r={d.n ? 'दबाकर सूची देखें' : ''} wide>
            {d.n ? AGE.filter(([k]) => d.age[k]).map(([k, l, c]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => { setShow(show === k ? 'live' : k); document.getElementById('vp-pay-list')?.scrollIntoView({ behavior: 'smooth' }); }} style={{ display: 'block', width: '100%', background: 'none', border: 'none', padding: '5px 0', cursor: 'pointer', font: 'inherit', color: C.ink, textAlign: 'left' }}><span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13.5 }}><span style={{ fontWeight: 700 }}>{l} <span style={small}>· {d.age[k].n} ग्राहक</span></span><b>{rs(d.age[k].v)}</b></span><span style={{ display: 'block', height: 10, background: C.bg, borderRadius: 5, marginTop: 3 }}><span style={{ display: 'block', height: 10, borderRadius: 5, background: c, width: `${Math.max(2, d.age[k].v / maxA * 100)}%` }} /></span></button>) : <None>कुछ बाक़ी नहीं।</None>}
          </Box>
          <Box t="📈 हर महीने कितना पैसा आया" r={d.got.month ? `इस महीने ${rs(d.got.month)}` : ''} wide><Months data={d.months} series={[{ k: 'v', l: 'आया', c: BLUE, cash: true }]} /><div style={{ ...small, marginTop: 4 }}>रसीद और खाते में जमा, दोनों मिलाकर (एक ही पैसा दो बार नहीं)।</div></Box>
          <Box t="👛 कैसे आया" r="अब तक">{modes.length ? <><Donut rows={modes} mid={money(modes.reduce((s, m) => s + m.v, 0))} sub="कुल" /><Legend rows={modes} val={money} /></> : <None>अभी कोई पैसा दर्ज नहीं।</None>}</Box>
          <Box t="🔝 सबसे ज़्यादा किससे" r="">{top.length ? top.map(r => <button key={r.src + r.id} type="button" onClick={() => { setShow('live'); setQ(r.ph || r.name); document.getElementById('vp-pay-list')?.scrollIntoView({ behavior: 'smooth' }); }} style={{ display: 'block', width: '100%', background: 'none', border: 'none', borderTop: `1px solid ${C.line}`, padding: '6px 0', cursor: 'pointer', font: 'inherit', color: C.ink, textAlign: 'left', fontSize: 13 }}><b style={{ display: 'block', overflowWrap: 'anywhere' }}>{r.name}</b><b style={{ color: BAD }}>{rs(r.left)}</b> <span style={{ ...small, color: r.late > 0 ? BAD : C.sub }}>{lateText(r)}</span></button>) : <None>कोई नहीं।</None>}</Box>
          <Box t="🕘 आख़िर में कौन दे गया" wide>{d.last.length ? d.last.map((g, i) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, borderTop: i ? `1px solid ${C.line}` : 'none', padding: '6px 0', fontSize: 13.5 }}><span style={{ minWidth: 0 }}><b>{g.name || '—'}</b> <span style={small}>{fmt(g.d)} · {g.m}</span><br /><b style={{ color: GOOD }}>{rs(g.a)}</b></span>{(g.rc || g.e) && <button type="button" onClick={() => setSheet({ k: 'rc', ...(g.rc ? { id: g.rc } : { entry: { trackerId: g.t, entryId: g.e } }) })} aria-label={`${g.name} की रसीद`} style={{ ...act, padding: '7px 10px', whiteSpace: 'nowrap' }}>🧾 {g.rc ? 'रसीद' : 'रसीद बनाएँ'}</button>}</div>) : <None>अभी कोई पैसा दर्ज नहीं हुआ। नीचे "💵 पैसा मिला" दबाकर या रसीद काटकर दर्ज करें।</None>}</Box>
        </Wall>

        <div id="vp-pay-list" style={{ scrollMarginTop: 70 }}>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 नाम, फ़ोन या गाड़ी" aria-label="ग्राहक खोजें" style={{ ...fld, marginTop: 0, marginBottom: 8, width: 'calc(100% - 56px)' }} />
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6, marginBottom: 4 }}>{[['live', `सब बाक़ी ${d.n}`], ...AGE.filter(([k]) => d.age[k]).map(([k, l]) => [k, `${l} ${d.age[k].n}`]), ['paid', `✅ चुक गए ${d.closed}`]].map(([k, l]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)} style={{ ...chip(show === k), whiteSpace: 'nowrap', flexShrink: 0 }}>{l}</button>)}</div>
          {!list.length && <section style={{ ...card, textAlign: 'center', padding: 22 }}><b>{q ? `"${q}" का कुछ बाक़ी नहीं मिला।` : show === 'paid' ? 'अभी कोई खाता पूरा नहीं हुआ।' : 'कुछ बाक़ी नहीं।'}</b>{q && <div style={{ marginTop: 8 }}><button type="button" onClick={() => setQ('')} style={act}>सब दिखाएँ</button></div>}</section>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,330px),1fr))', gap: 8 }}>
            {list.slice(0, n).map(r => { const p = tel(r.ph), live = r.left > 0, c = (AGE.find(a => a[0] === r.b) || [0, 0, GOOD])[2]; return (
              <article key={r.src + r.id} style={{ ...card, margin: 0, borderLeft: `5px solid ${live ? c : GOOD}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ minWidth: 0 }}>{r.cid ? <button type="button" onClick={() => nav(`/customer-profile/${r.cid}`)} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 900, fontSize: 15.5, color: C.ink, cursor: 'pointer', textAlign: 'left', overflowWrap: 'anywhere' }}>{r.name} <span style={{ color: C.blue }}>›</span></button> : <b style={{ fontSize: 15.5 }}>{r.name}</b>}<div style={small}>{[TYPE[r.type] || r.type, r.veh, r.st === 'defaulted' ? '🚩 डिफ़ॉल्टर' : ''].filter(Boolean).join(' · ')}</div></div>
                  <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><b style={{ fontSize: 18, color: live ? BAD : GOOD }}>{live ? rs(r.left) : '✅ पूरा'}</b>{live && <div style={{ fontSize: 12.5, fontWeight: 800, color: r.late > 0 ? BAD : r.late === null ? AMBER : C.sub }}>{lateText(r)}</div>}</div>
                </div>
                {(r.paid > 0 || !live) && <div style={{ margin: '6px 0 2px' }}><div style={{ height: 7, borderRadius: 4, background: C.bg }}><div style={{ height: 7, borderRadius: 4, background: GOOD, width: `${Math.min(100, r.total ? r.paid / r.total * 100 : 100)}%` }} /></div><div style={small}>{rs(r.total)} में से {rs(r.paid)} मिले{r.emi ? ` · ${r.emi.paid}/${r.emi.n} किस्त` : ''}</div></div>}
                <div style={{ fontSize: 13, margin: '4px 0 8px' }}>{r.emi ? `किस्त ${rs(r.emi.a)}${r.emi.bank ? ` · ${r.emi.bank}` : ''} · ` : ''}{live ? (r.due ? `${r.emi ? 'अगली किस्त' : 'देना है'} ${fmt(r.due)}` : 'कब देगा, तय नहीं') : r.entries[0] ? `आख़िरी ${fmt(r.entries[0].d)}` : ''}{r.note ? <span style={{ color: C.sub }}> · {r.note}</span> : ''}</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {live && <button type="button" onClick={() => setSheet({ k: 'pay', r })} style={{ ...btn('#15803d'), padding: '9px 11px', fontSize: 13 }}>💵 पैसा मिला</button>}
                  {p && live && <><a href={`tel:${p}`} aria-label={`${r.name} को फ़ोन करें`} style={{ ...act, textDecoration: 'none' }}>📞</a><a href={`https://wa.me/91${p}?text=${encodeURIComponent(waText({ type: 'payment', customerName: r.name, vehicle: r.veh, amount: r.left, dueDate: r.due }))}`} target="_blank" rel="noreferrer" aria-label={`${r.name} को WhatsApp`} style={{ ...act, textDecoration: 'none' }}>💬</a></>}
                  {live && !r.emi && <button type="button" onClick={() => setSheet({ k: 'date', r })} style={act}>📅 तारीख़</button>}
                  {r.src === 'pt' && (owner || r.entries.length > 0) && <button type="button" onClick={() => setSheet({ k: 'more', r })} style={act}>{owner ? '✏️ खाता' : '🕘 जमा'}</button>}
                </div>
              </article>); })}
          </div>
          {list.length > n && <button type="button" onClick={() => setN(n + 40)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', padding: 13, marginTop: 8 }}>और दिखाएँ ({list.length - n} बाक़ी)</button>}
        </div>
      </>}
      {sheet?.k === 'pay' && <Pay r={sheet.r} amt={sheet.amt} close={() => setSheet(null)} saved={saved} />}
      {sheet?.k === 'date' && <Due r={sheet.r} close={() => setSheet(null)} saved={saved} />}
      {sheet?.k === 'more' && <Book r={sheet.r} owner={owner} close={() => setSheet(null)} saved={saved} bill={x => setSheet({ k: 'rc', ...x })} />}
      {sheet?.k === 'rc' && <ReceiptSheet r={sheet.rc} id={sheet.id} entry={sheet.entry} note={sheet.note} made={load} close={() => setSheet(null)} />}
      {sheet?.k === 'new' && <Fresh close={() => setSheet(null)} saved={saved} />}
    </Page>
  );
}

const useRun = () => { const [err, setErr] = useState(''), [busy, setBusy] = useState(false); return { err, setErr, busy, run: async fn => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr(e.message); setBusy(false); } } }; };
const Save = ({ busy, onClick, children }) => <button type="button" onClick={onClick} disabled={busy} style={{ ...btn(C.green), width: '100%', padding: 13, fontSize: 16 }}>{busy ? '⏳ सेव हो रहा है…' : children}</button>;
const who = r => ({ customerName: r.name, phone: r.ph, ...(r.cid ? { customerId: r.cid } : {}) }), sd = r => `/api/service-data/${encodeURIComponent(r.id)}`;

function Pay({ r, amt = 0, close, saved }) {
  const [formId] = useState(newId), [f, setF] = useState({ amount: String(amt > 0 ? amt : r.emi ? Math.min(r.emi.a, r.left) : r.left), date: today(), mode: 'cash', note: '', type: r.emi ? 'emi' : /down/i.test(r.note || '') ? 'downpayment' : 'other' }), S = k => v => setF(x => ({ ...x, [k]: v })), { err, setErr, busy, run } = useRun(), got = num(f.amount), rest = Math.max(0, r.left - got);
  const go = () => {
    if (!(got > 0)) return setErr('कितना पैसा मिला, लिखें।');
    if (got > r.left) return setErr(`${rs(r.left)} ही बाक़ी है, इससे ज़्यादा नहीं लिख सकते।`);
    return run(async () => {
      const [veh, reg] = String(r.veh || '').split(' · ');      // एक ही बार में: खाते में जमा + रसीद
      const rc = await apiPost('/api/payment-receipts', { formId, link: true, ...(r.src === 'pt' ? { trackerId: r.id } : { sdKey: r.id }), customerId: r.cid || '', customerName: r.name, customerPhone: r.ph, vehicleModel: veh || '', regNo: reg || '', paymentType: f.type, amount: got, paymentMethod: f.mode, receiptDate: f.date, notes: f.note, ...(r.emi ? { installmentLabel: `${r.emi.paid + 1}/${r.emi.n}`, emiAmount: r.emi.a, financer: r.emi.bank } : {}) });
      if (r.src !== 'pt') { await apiPost('/api/follow-ups', { reminderId: `pay-${r.id}`, customerName: r.name, phone: r.ph, regNo: r.id, date: new Date().toISOString(), status: 'done', note: `${rs(got)} मिला (${modeName(f.mode)})${f.note ? ` · ${f.note}` : ''}`, by: me() || 'Admin' }).catch(() => {}); }
      await saved(`✅ ${r.name}: ${rs(got)} जमा${rest ? `, अभी ${rs(rest)} बाक़ी` : ', पूरा हिसाब चुक गया'}। रसीद बन गई।`, rc);
    });
  };
  return (
    <BottomSheet title={`💵 ${r.name}`} close={close}>
      <div style={{ ...small, marginBottom: 8 }}>अभी बाक़ी <b style={{ color: BAD }}>{rs(r.left)}</b></div>
      <Money l="कितना मिला (₹)" need v={f.amount} set={S('amount')} /><Seg v={f.mode} set={S('mode')} options={MODES} />
      {!r.emi && <><div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>रसीद में क्या लिखें</div><Seg v={f.type} set={S('type')} options={[['downpayment', 'डाउन पेमेंट'], ['other', 'बाक़ी पैसा']]} /></>}
      <div style={grid2}><F l="तारीख़" type="date" max={today()} v={f.date} set={S('date')} /><F l="कुछ लिखना हो" v={f.note} set={S('note')} maxLength={120} /></div>
      {got > 0 && got <= r.left && <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 10, color: rest ? AMBER : GOOD }}>{rest ? `इसके बाद ${rs(rest)} बाक़ी रहेगा` : 'पूरा हिसाब चुक जाएगा ✅'}</div>}
      <Err>{err}</Err><Save busy={busy} onClick={go}>✅ जमा करें और रसीद बनाएँ</Save>
    </BottomSheet>
  );
}
function Due({ r, close, saved }) {
  const [v, setV] = useState(r.due && r.due >= today() ? r.due : ''), { err, setErr, busy, run } = useRun();
  const go = () => (!v ? setErr('तारीख़ चुनें।') : run(async () => { if (r.src === 'pt') await apiPatch(`/api/payment-tracker/${r.id}`, { dueDate: v }); else await apiPut(sd(r), { ...who(r), paymentDueDate: v }); await saved(`📅 ${r.name}: ${fmt(v)} तय हुई। उस दिन याद आएगी।`); }));
  return <BottomSheet title={`📅 ${r.name} कब देगा?`} close={close}><F l="नई तारीख़" type="date" min={today()} v={v} set={setV} /><Err>{err}</Err><Save busy={busy} onClick={go}>✅ सेव करें</Save></BottomSheet>;
}
/** खाता: जमा की पूरी सूची. बदलना और हटाना सिर्फ़ मालिक */
function Book({ r, owner, close, saved, bill }) {
  const [f, setF] = useState({ name: r.name, ph: r.ph, total: String(r.total), note: r.note }), S = k => v => setF(x => ({ ...x, [k]: v })), { err, busy, run } = useRun(), url = `/api/payment-tracker/${r.id}`;
  const edit = () => run(async () => { const t = num(f.total); await apiPatch(url, { customerName: f.name.trim() || r.name, customerPhone: f.ph, notes: f.note, ...(r.emi ? {} : { pendingAmount: t, status: t <= r.paid ? 'completed' : r.st === 'defaulted' ? 'defaulted' : 'active' }) }); await saved('✅ खाता बदल गया'); });
  return (
    <BottomSheet title={`📒 ${r.name}`} close={close}>
      <b style={{ fontSize: 14 }}>अब तक जमा {rs(r.paid)}</b>
      {!r.entries.length && <None>अभी कुछ जमा नहीं हुआ।</None>}
      {r.entries.map((e, i) => <div key={e.id || i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', borderTop: `1px solid ${C.line}`, padding: '7px 0', fontSize: 14 }}><span><b style={{ color: GOOD }}>{rs(e.a)}</b> · {fmt(e.d)} · {modeName(e.m)}<div style={small}>{[e.note, e.by].filter(Boolean).join(' · ')}</div></span>{e.id && <button type="button" onClick={() => bill(e.rc ? { id: e.rc } : { entry: { trackerId: r.id, entryId: e.id } })} aria-label={`${rs(e.a)} की रसीद`} style={{ ...act, marginLeft: 'auto', padding: '7px 10px', whiteSpace: 'nowrap' }}>🧾 {e.rc ? 'रसीद' : 'रसीद बनाएँ'}</button>}{owner && e.id && <button type="button" disabled={busy} aria-label={`${rs(e.a)} की entry हटाएँ`} onClick={() => window.confirm(`${rs(e.a)} की यह entry हटाएँ?${e.rc ? `\n\nइसकी रसीद ${e.no} भी हटेगी।` : ''}`) && run(async () => { await apiFetch(`${url}/payment/${e.id}`, { method: 'DELETE' }); await saved('entry हट गई, बाक़ी फिर बढ़ गया'); })} style={{ ...act, color: BAD, padding: '5px 9px' }}>🗑️</button>}</div>)}
      {owner && <div style={{ borderTop: `2px solid ${C.line}`, marginTop: 8, paddingTop: 10 }}>
        <div style={grid2}><F l="नाम" v={f.name} set={S('name')} /><F l="मोबाइल" type="tel" v={f.ph} set={S('ph')} /></div>{!r.emi && <Money l="कुल कितना लेना था (₹)" v={f.total} set={S('total')} />}<F l="नोट" v={f.note} set={S('note')} />
        <Err>{err}</Err><Save busy={busy} onClick={edit}>✅ बदलाव सेव करें</Save>
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>{r.left > 0 && <button type="button" disabled={busy} onClick={() => run(async () => { await apiPatch(url, { status: r.st === 'defaulted' ? 'active' : 'defaulted' }); await saved(r.st === 'defaulted' ? 'डिफ़ॉल्टर का निशान हटा' : '🚩 डिफ़ॉल्टर में डाला'); })} style={{ ...act, flex: 1 }}>{r.st === 'defaulted' ? '🚩 निशान हटाएँ' : '🚩 डिफ़ॉल्टर'}</button>}<button type="button" disabled={busy} onClick={() => window.confirm(`${r.name} का पूरा खाता हमेशा के लिए हटाएँ? जमा की सूची भी हट जाएगी।`) && run(async () => { await apiFetch(url, { method: 'DELETE' }); await saved('🗑️ खाता हट गया'); })} style={{ ...act, flex: 1, color: BAD }}>🗑️ खाता हटाएँ</button></div>
      </div>}
      {!owner && <Err>{err}</Err>}
    </BottomSheet>
  );
}
function Fresh({ close, saved }) {
  const [f, setF] = useState({ type: 'balance', customerId: '', customerName: '', customerPhone: '', vehicleModel: '', regNo: '', pendingAmount: '', dueDate: '', emiAmount: '', totalEmis: '', startDate: today(), financer: '', notes: '' }), S = k => v => setF(x => ({ ...x, [k]: v })), [q, setQ] = useState(''), [hits, setHits] = useState([]), { err, setErr, busy, run } = useRun();
  useEffect(() => { const k = q.trim(); if (k.length < 3) { setHits([]); return undefined; } let on = true; const t = setTimeout(() => apiFetch(`/api/entry/service/find?q=${encodeURIComponent(k)}`).then(r => on && setHits((Array.isArray(r) ? r : []).slice(0, 6))).catch(() => {}), 350); return () => { on = false; clearTimeout(t); }; }, [q]);
  const emi = f.type === 'emi';
  const go = () => {
    if (!f.customerName.trim()) return setErr('ग्राहक का नाम भरें।');
    if (String(f.customerPhone).replace(/\D/g, '').length < 10) return setErr('मोबाइल 10 अंकों का भरें।');
    if (emi ? !(num(f.emiAmount) > 0 && num(f.totalEmis) > 0 && f.startDate) : !(num(f.pendingAmount) > 0)) return setErr(emi ? 'किस्त, कितनी किस्त और पहली तारीख़ भरें।' : 'कितना बाक़ी है, भरें।');
    if (!emi && !f.dueDate) return setErr('कब देगा, तारीख़ भरें, तभी याद आएगी।');
    return run(async () => { const { startDate, ...b } = f; await apiPost('/api/payment-tracker', { ...b, customerName: f.customerName.trim(), pendingAmount: emi ? 0 : num(f.pendingAmount), emiAmount: emi ? num(f.emiAmount) : 0, totalEmis: emi ? num(f.totalEmis) : 0, ...(emi ? { startDate, dueDate: '' } : {}), status: 'active' }); await saved(`✅ ${f.customerName}: ${emi ? 'EMI' : rs(num(f.pendingAmount))} जुड़ गया।`); });
  };
  return (
    <BottomSheet title="➕ नया बाक़ी / EMI" close={close}>
      <Seg v={f.type} set={S('type')} options={[['balance', '💳 बाक़ी'], ['udhaari', '📒 उधारी'], ['emi', '🔄 EMI']]} />
      {!f.customerName && <><input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 पुराना ग्राहक: नाम, फ़ोन या गाड़ी" aria-label="पुराना ग्राहक खोजें" style={{ ...fld, marginTop: 0, marginBottom: 6 }} />{hits.map((h, i) => <button key={i} type="button" onClick={() => { setF(x => ({ ...x, customerId: h.customerId || '', customerName: h.name, customerPhone: h.phone || '', vehicleModel: h.model || '', regNo: h.regNo || '' })); setQ(''); }} style={{ ...act, display: 'block', width: '100%', textAlign: 'left', marginBottom: 5 }}>{h.name}<div style={small}>{[h.model, h.regNo, h.phone].filter(Boolean).join(' · ')}</div></button>)}</>}
      <div style={grid2}><F l="नाम" need v={f.customerName} set={S('customerName')} /><F l="मोबाइल" need type="tel" inputMode="numeric" maxLength={14} v={f.customerPhone} set={S('customerPhone')} /></div>
      {f.vehicleModel && <div style={{ ...small, marginBottom: 8 }}>🏍️ {[f.vehicleModel, f.regNo].filter(Boolean).join(' · ')}</div>}
      {emi ? <><div style={grid2}><Money l="एक किस्त (₹)" need v={f.emiAmount} set={S('emiAmount')} /><F l="कितनी किस्त" need inputMode="numeric" v={f.totalEmis} set={v => S('totalEmis')(v.replace(/\D/g, ''))} /></div><div style={grid2}><F l="पहली किस्त कब" need type="date" v={f.startDate} set={S('startDate')} /><F l="फ़ाइनेंस कंपनी" v={f.financer} set={S('financer')} /></div></>
        : <div style={grid2}><Money l="कितना बाक़ी (₹)" need v={f.pendingAmount} set={S('pendingAmount')} /><F l="कब देगा" need type="date" min={today()} v={f.dueDate} set={S('dueDate')} /></div>}
      <F l="नोट" placeholder="किस बात का पैसा" v={f.notes} set={S('notes')} />
      <Err>{err}</Err><Save busy={busy} onClick={go}>✅ सेव करें</Save>
    </BottomSheet>
  );
}
