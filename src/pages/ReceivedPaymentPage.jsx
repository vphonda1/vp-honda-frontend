// ════════════════════════════════════════════════════════════════════════════
// ReceivedPaymentPage.jsx — 🧾 रसीदें (route: /received-payments   ?new=फ़ोन या नाम)
// ════════════════════════════════════════════════════════════════════════════
// रसीद काटो → नंबर सर्वर देता है, पैसा उसी समय ग्राहक के खाते में जमा होता है, PDF / WhatsApp / छापना यहीं.
// server: routes/paymentReceipts.js · रसीद का रूप: utils/receiptDoc.js · खाते: Payments पेज
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { isOwner } from '../utils/owner';
import { saveFile } from '../utils/taxInvoice';
import { receiptBody, receiptPdf, printReceipt, howText, inr, rday, forText } from '../utils/receiptDoc';
import { Page, topBtn, Err, F, Money, Seg, grid2, num, today, newId } from '../components/EntryKit';
import { C, btn, card, chip, fld, small, fmt, money, Months, Stat, None, tel, monL, GOOD, BAD, BLUE } from '../components/DashKit';
import BottomSheet from '../components/BottomSheet';

const act = { ...btn('#fff', C.ink, C.line), padding: '9px 11px', fontSize: 13 }, MODES = [['cash', 'नक़द'], ['upi', 'UPI'], ['bank-transfer', 'बैंक'], ['cheque', 'चेक']];
const ist = d => { const t = new Date(d); return Number.isNaN(+t) ? '' : new Date(+t + 330 * 60000).toISOString().slice(0, 10); }, sum = l => l.reduce((s, r) => s + (Number(r.amount) || 0), 0);

export default function ReceivedPaymentPage() {
  const nav = useNavigate(), [sp, setSp] = useSearchParams(), owner = isOwner(), T = today();
  const [all, setAll] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [q, setQ] = useState(''), [mon, setMon] = useState(''), [n, setN] = useState(20), [show, setShow] = useState(null), [add, setAdd] = useState(null);
  const load = useCallback(() => apiFetch('/api/payment-receipts').then(l => { setAll((Array.isArray(l) ? l : []).map(r => ({ ...r, _d: ist(r.receiptDate) }))); setErr(''); }).catch(e => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const w = sp.get('new'); if (w === null) return; setSp({}, { replace: true }); setAdd({ q: w }); }, [sp, setSp]);
  const months = useMemo(() => { const m = new Map(); let y = +T.slice(0, 4), k = +T.slice(5, 7); for (let i = 0; i < 12; i++) { m.set(`${y}-${String(k).padStart(2, '0')}`, 0); if (--k === 0) { k = 12; y--; } } (all || []).forEach(r => { const x = r._d.slice(0, 7); if (m.has(x)) m.set(x, m.get(x) + (Number(r.amount) || 0)); }); return [...m].reverse().map(([a, v]) => ({ k: a, v })); }, [all, T]);
  const list = useMemo(() => { const t = q.trim().toLowerCase(); return (all || []).filter(r => (!mon || r._d.startsWith(mon)) && (!t || [r.receiptNumber, r.customerName, r.customerPhone, r.vehicleModel, r.regNo].some(x => String(x || '').toLowerCase().includes(t)))); }, [all, q, mon]);
  const cur = (all || []).filter(r => r._d.startsWith(T.slice(0, 7))), day = (all || []).filter(r => r._d === T);
  const del = async r => { if (!window.confirm(`रसीद ${r.receiptNumber} (${inr(r.amount)}) हटाएँ?${r.entryId || r.sdKey ? '\n\nग्राहक के खाते में यह पैसा फिर बाक़ी हो जाएगा।' : ''}`)) return; try { await apiFetch(`/api/payment-receipts/${r._id}`, { method: 'DELETE' }); setShow(null); setMsg('🗑️ रसीद हट गई'); load(); } catch (e) { setMsg('❌ ' + e.message); } };
  return (
    <Page icon="🧾" title="रसीदें" sub="पैसा मिला → रसीद → WhatsApp, और खाते में अपने-आप जमा" color="#b91c1c"
      right={<><button type="button" onClick={() => setAdd({ q: '' })} style={{ ...topBtn, background: '#16a34a' }}>➕ नई रसीद</button><button type="button" onClick={() => nav('/payments')} style={topBtn}>💳 किससे कितना लेना</button></>}>
      <Err>{err}</Err>
      {msg && <div role="status" style={{ fontWeight: 800, marginBottom: 8, color: msg.startsWith('❌') ? BAD : GOOD }}>{msg}</div>}
      {!all && !err && <section style={{ ...card, textAlign: 'center', padding: 28, color: C.sub }}>⏳ रसीदें आ रही हैं…</section>}
      {all && <>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10, marginRight: 56 }}><Stat l="आज मिला" v={money(sum(day))} sub={`${day.length} रसीद`} /><Stat l="इस महीने" v={money(sum(cur))} sub={`${cur.length} रसीद`} /></div>
        {all.length > 0 && <section style={card}><b style={{ fontSize: 14.5 }}>📈 हर महीने की रसीदें</b><Months data={months} series={[{ k: 'v', l: 'रसीद', c: BLUE, cash: true }]} onPick={k => setMon(mon === k ? '' : k)} /></section>}
        {all.length > 0 && <input value={q} onChange={e => { setQ(e.target.value); setN(20); }} placeholder="🔎 नाम, फ़ोन या रसीद नंबर" aria-label="रसीद खोजें" style={{ ...fld, marginTop: 0, marginBottom: 8 }} />}
        {mon && <button type="button" onClick={() => setMon('')} style={{ ...chip(true), marginBottom: 8 }}>{monL(mon)} ✕</button>}
        {!all.length && <section style={{ ...card, textAlign: 'center', padding: 24 }}><b>अभी कोई रसीद नहीं कटी।</b><div style={{ marginTop: 10 }}><button type="button" onClick={() => setAdd({ q: '' })} style={btn(C.green)}>➕ पहली रसीद काटें</button></div></section>}
        {all.length > 0 && <div style={{ ...small, marginBottom: 6 }}>{list.length} रसीद · {inr(sum(list))}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,320px),1fr))', gap: 8 }}>
          {list.slice(0, n).map(r => (
            <button key={r._id} type="button" onClick={() => setShow(r)} style={{ ...card, margin: 0, textAlign: 'left', cursor: 'pointer', font: 'inherit', color: C.ink, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ minWidth: 0 }}><b style={{ fontSize: 15, overflowWrap: 'anywhere' }}>{r.customerName}</b><span style={{ ...small, display: 'block' }}>{rday(r.receiptDate)} · {howText(r.paymentMethod)} · {r.receiptNumber}</span><span style={{ ...small, display: 'block' }}>{[r.vehicleModel, forText(r)].filter(Boolean).join(' · ')}</span></span>
              <b style={{ color: GOOD, fontSize: 17, whiteSpace: 'nowrap' }}>{inr(r.amount)}</b></button>))}
        </div>
        {list.length > n && <button type="button" onClick={() => setN(n + 40)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', padding: 13, marginTop: 8 }}>और दिखाएँ ({list.length - n} बाक़ी)</button>}
      </>}
      {show && <View r={show} owner={owner} close={() => setShow(null)} del={() => del(show)} />}
      {add && <Fresh q0={add.q} close={() => setAdd(null)} done={r => { setAdd(null); setMsg(''); setShow({ ...r, _d: ist(r.receiptDate) }); load(); }} />}
    </Page>
  );
}

function View({ r, owner, close, del }) {
  const [busy, setBusy] = useState(''), [m, setM] = useState(''), p = tel(String(r.customerPhone || '').match(/\d{10}/)?.[0]);
  const run = (k, fn) => async () => { setBusy(k); setM(''); try { setM(await fn() || ''); } catch (e) { setM('❌ ' + e.message); } setBusy(''); };
  const share = run('wa', async () => {
    const f = await receiptPdf(r), text = `नमस्ते ${r.customerName} जी 🙏\n\nआपका ${inr(r.amount)} मिल गया है।\nरसीद नंबर: ${r.receiptNumber}\nतारीख़: ${rday(r.receiptDate)}\n\nधन्यवाद\nV P HONDA, भोपाल · 9713394738`;
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: f.name, text }); return ''; } catch (e) { return e.name === 'AbortError' ? '' : '✅ PDF तैयार है, एक बार फिर दबाएँ।'; } }
    saveFile(f); if (p) window.open(`https://wa.me/91${p}?text=${encodeURIComponent(text)}`, '_blank', 'noopener'); return 'PDF डाउनलोड हो गई, WhatsApp में 📎 से जोड़ दें।';
  });
  return (
    <BottomSheet title={`🧾 ${r.receiptNumber}`} close={close}>
      <div dangerouslySetInnerHTML={{ __html: receiptBody(r) }} />
      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 12 }}>
        <button type="button" disabled={!!busy} onClick={share} style={{ ...btn('#128C7E'), flex: '1 1 140px' }}>{busy === 'wa' ? '⏳…' : '📤 WhatsApp पर भेजें'}</button>
        <button type="button" disabled={!!busy} onClick={run('pdf', async () => { saveFile(await receiptPdf(r)); return '✅ PDF डाउनलोड हो गई।'; })} style={{ ...btn('#15803d'), flex: '1 1 90px' }}>{busy === 'pdf' ? '⏳…' : '⬇️ PDF'}</button>
        <button type="button" disabled={!!busy} onClick={run('print', async () => { printReceipt(r); })} style={{ ...btn('#c2410c'), flex: '1 1 90px' }}>🖨️ छापें</button>
        {owner && <button type="button" onClick={del} aria-label="रसीद हटाएँ" style={{ ...act, color: BAD }}>🗑️</button>}
      </div>
      {m && <div role="status" style={{ marginTop: 8, fontWeight: 700, color: m.startsWith('❌') ? BAD : GOOD }}>{m}</div>}
    </BottomSheet>
  );
}

function Fresh({ q0, close, done }) {
  const [formId] = useState(newId), [q, setQ] = useState(q0), [dues, setDues] = useState(null), [hits, setHits] = useState([]), [who, setWho] = useState(null), [due, setDue] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [f, setF] = useState({ name: '', phone: '', veh: '', amount: '', date: today(), mode: 'cash', type: 'other', notes: '' }), S = k => v => setF(x => ({ ...x, [k]: v }));
  useEffect(() => { apiFetch('/api/home/payments').then(d => setDues(d.rows.filter(r => r.left > 0))).catch(() => setDues([])); }, []);
  useEffect(() => { const k = q.trim(); if (who || k.length < 3) { setHits([]); return undefined; } let on = true; const t = setTimeout(() => apiFetch(`/api/entry/service/find?q=${encodeURIComponent(k)}`).then(r => on && setHits((Array.isArray(r) ? r : []).slice(0, 8))).catch(e => on && setErr(e.message)), 350); return () => { on = false; clearTimeout(t); }; }, [q, who]);
  const pick = h => { setWho(h); setF(x => ({ ...x, name: h.name || '', phone: h.phone || '', veh: [h.model, h.regNo].filter(Boolean).join(' ') })); const m = (dues || []).filter(r => h.phone && r.ph === h.phone); if (m.length) choose(m[0]); };
  const choose = r => { setDue(r); if (r) setF(x => ({ ...x, amount: String(r.emi ? Math.min(r.emi.a, r.left) : r.left), type: r.emi ? 'emi' : 'other' })); };
  const mine = who ? (dues || []).filter(r => who.phone && r.ph === who.phone) : [], near = !who && q.trim().length < 3 ? (dues || []).slice(0, 5) : [];
  const save = async () => {
    if (!f.name.trim()) return setErr('ग्राहक का नाम भरें।');
    if (!(num(f.amount) > 0)) return setErr('कितना पैसा मिला, भरें।');
    if (due && num(f.amount) > due.left) return setErr(`${inr(due.left)} ही बाक़ी है, इससे ज़्यादा नहीं लिख सकते।`);
    setBusy(true); setErr('');
    try {
      done(await apiPost('/api/payment-receipts', { formId, customerId: who?.customerId || due?.cid || '', customerName: f.name.trim(), customerPhone: f.phone, vehicleModel: who?.model || f.veh, regNo: who?.regNo || '', paymentType: f.type, amount: num(f.amount), paymentMethod: f.mode, receiptDate: f.date, notes: f.notes,
        ...(due ? { link: true, ...(due.src === 'pt' ? { trackerId: due.id } : { sdKey: due.id }), ...(due.emi ? { installmentLabel: `${due.emi.paid + 1}/${due.emi.n}`, emiAmount: due.emi.a, financer: due.emi.bank } : {}) } : {}) }));
    } catch (e) { setErr(e.message); setBusy(false); }
    return undefined;
  };
  const row = (h, on, right) => <button key={(h.id || '') + h.name + (h.regNo || h.veh || '')} type="button" onClick={on} style={{ ...card, display: 'flex', justifyContent: 'space-between', gap: 8, width: '100%', textAlign: 'left', margin: '6px 0 0', cursor: 'pointer', font: 'inherit', color: C.ink }}><span><b>{h.name}</b><span style={{ ...small, display: 'block' }}>{[h.model || h.veh, h.regNo, h.phone || h.ph].filter(Boolean).join(' · ')}</span></span>{right}</button>;
  return (
    <BottomSheet title="➕ नई रसीद" close={close}>
      {!who ? <>
        <input value={q} onChange={e => setQ(e.target.value)} autoFocus placeholder="🔎 ग्राहक का नाम, मोबाइल या गाड़ी नंबर" aria-label="ग्राहक खोजें" style={{ ...fld, marginTop: 0, fontSize: 17 }} />
        {hits.map(h => row(h, () => pick(h), null))}
        {near.length > 0 && <div style={{ marginTop: 10 }}><b style={{ fontSize: 13 }}>जिनसे लेना है:</b>{near.map(r => row(r, () => { setWho({ name: r.name, phone: r.ph, model: r.veh, customerId: r.cid }); setF(x => ({ ...x, name: r.name, phone: r.ph, veh: r.veh })); choose(r); }, <b style={{ color: BAD, whiteSpace: 'nowrap' }}>{inr(r.left)}</b>))}</div>}
        <button type="button" onClick={() => { const d = q.replace(/\D/g, ''); pick({ name: /\d{4}/.test(q) ? '' : q.trim(), phone: d.length === 10 ? d : '' }); }} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginTop: 10 }}>✍️ नाम हाथ से लिखें</button>
      </> : <>
        <div style={grid2}><F l="ग्राहक का नाम" need v={f.name} set={S('name')} /><F l="मोबाइल" type="tel" inputMode="numeric" v={f.phone} set={S('phone')} /></div>
        {mine.length > 0 && <div style={{ marginBottom: 10 }}><b style={{ fontSize: 13 }}>किस बाक़ी का पैसा है?</b>{mine.map(r => <button key={r.src + r.id} type="button" aria-pressed={due?.id === r.id} onClick={() => choose(r)} style={{ ...chip(due?.id === r.id), display: 'block', width: '100%', textAlign: 'left', marginTop: 5 }}>{r.emi ? `🔄 EMI ${inr(r.emi.a)}, किस्त ${r.emi.paid + 1}/${r.emi.n}` : `💳 बाक़ी ${inr(r.left)}`}{r.due ? ` · ${fmt(r.due)}` : ''}{r.note ? ` · ${r.note}` : ''}</button>)}<button type="button" aria-pressed={!due} onClick={() => choose(null)} style={{ ...chip(!due), display: 'block', width: '100%', textAlign: 'left', marginTop: 5 }}>दूसरा पैसा (बाक़ी में नहीं जोड़ना)</button></div>}
        {!due && <Seg v={f.type} set={S('type')} options={[['downpayment', 'डाउन पेमेंट'], ['other', 'दूसरा']]} />}
        <Money l="कितना मिला (₹)" need v={f.amount} set={S('amount')} /><Seg v={f.mode} set={S('mode')} options={MODES} />
        <div style={grid2}><F l="तारीख़" type="date" max={today()} v={f.date} set={S('date')} /><F l="किस बात का" placeholder="जैसे एक्सेसरीज" v={f.notes} set={S('notes')} maxLength={120} /></div>
        {due && num(f.amount) > 0 && num(f.amount) <= due.left && <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 10, color: GOOD }}>खाते में जमा होगा, फिर बाक़ी {inr(due.left - num(f.amount))}</div>}
        <Err>{err}</Err>
        <button type="button" onClick={save} disabled={busy} style={{ ...btn(C.green), width: '100%', padding: 14, fontSize: 16.5 }}>{busy ? '⏳ बन रही है…' : '🧾 रसीद बनाएँ'}</button>
        <button type="button" onClick={() => { setWho(null); setDue(null); }} style={{ ...act, width: '100%', marginTop: 8 }}>← दूसरा ग्राहक</button>
      </>}
      {!who && <Err>{err}</Err>}
    </BottomSheet>
  );
}
