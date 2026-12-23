// ════════════════════════════════════════════════════════════════════════════
// PickupDropTracker.jsx — 🛵 Pickup / Drop (route: /pickup-drop)
// ════════════════════════════════════════════════════════════════════════════
// ग्राहक के घर से गाड़ी लानी या पहुँचानी → निकले → हो गया. हर फ़ोन पर वही सूची (server: routes/tracking.js), Calendar और Dashboard में भी.
// 🆕 "नक़्शा" अब ग्राहक के पते से खुलता है (पहले उस फ़ोन की जगह सेव होती थी जिससे entry हुई, यानी शोरूम). अगली तारीख़ और समय भी लिख सकते हैं.
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from 'react';
import { loadAll, saveOne, updateOne, deleteOne } from '../utils/trackingStore';
import { changedInterval } from '../utils/pollControl';
import { apiFetch } from '../utils/apiConfig';
import { isOwner } from '../utils/owner';
import { Page, topBtn, Err, F, Seg, grid2, today } from '../components/EntryKit';
import { C, btn, card, chip, fld, small, fmt, tel, GOOD, BAD } from '../components/DashKit';
import BottomSheet from '../components/BottomSheet';

const ST = { scheduled: ['⏰ तय है', '#b45309'], 'in-transit': ['🛵 रास्ते में', '#1d4ed8'], completed: ['✅ हो गया', '#15803d'], cancelled: ['✖️ रद्द', '#475569'] }, act = { ...btn('#fff', C.ink, C.line), padding: '9px 11px', fontSize: 13 };
const ist = d => { const t = new Date(d); return Number.isNaN(+t) ? '' : new Date(+t + 330 * 60000).toISOString().slice(0, 16); }, FOOT = '\n\n📍 V P HONDA, नरसिंहगढ़ रोड, परवलिया सड़क, भोपाल\n📞 9713394738';
const when = p => { const s = ist(p.scheduled || p.pickupTime || p.createdAt); return s ? `${s.slice(0, 10) === today() ? 'आज' : fmt(s.slice(0, 10))}, ${s.slice(11, 16)}` : ''; };
const waOf = p => { const g = [p.vehicleModel, p.vehicleRegNo].filter(Boolean).join(' ') || 'गाड़ी', up = p.type === 'pickup'; return `नमस्ते ${p.customerName} जी 🙏\n\n${p.status === 'completed' ? `आपकी *${g}* ${up ? 'शोरूम पहुँच गई है' : 'आपके पते पर पहुँचा दी गई है'} ✅` : p.status === 'in-transit' ? `हमारा कर्मचारी ${up ? `आपकी *${g}* लेने निकल चुका है` : `आपकी *${g}* लेकर निकल चुका है`} 🛵` : `आपकी *${g}* ${up ? 'लेने' : 'पहुँचाने'} का समय तय है: ${when(p)}`}।${FOOT}`; };

export default function PickupDropTracker() {
  const owner = isOwner(), [all, setAll] = useState(null), [show, setShow] = useState('live'), [add, setAdd] = useState(false), [msg, setMsg] = useState(''), [n, setN] = useState(20);
  const load = useCallback(() => loadAll('pickupDrops').then(l => { setAll(Array.isArray(l) ? l : []); return true; }).catch(() => { setAll(a => a || []); return false; }), []);
  useEffect(() => { load(); return changedInterval(load); }, [load]);
  const live = p => ['scheduled', 'in-transit'].includes(p.status), l = all || [], list = l.filter(p => (show === 'live' ? live(p) : p.status === show)).sort((a, b) => (show === 'live' ? 1 : -1) * ist(a.scheduled).localeCompare(ist(b.scheduled)));
  const set = async (p, patch, ok) => { setMsg(''); const r = await updateOne('pickupDrops', p.id, patch); setMsg(r.saved ? ok : r.queued ? '📶 internet आते ही सेव हो जाएगा' : '❌ सेव नहीं हुआ, फिर दबाएँ'); load(); };
  return (
    <Page icon="🛵" title="Pickup / Drop" sub="ग्राहक के घर से गाड़ी लाना और पहुँचाना" color="#a16207" right={<button type="button" onClick={() => setAdd(true)} style={{ ...topBtn, background: '#16a34a' }}>➕ नया</button>}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10, marginRight: 56 }}>{[['live', 'चालू', l.filter(live).length], ['completed', 'हो गए', l.filter(p => p.status === 'completed').length], ['cancelled', 'रद्द', l.filter(p => p.status === 'cancelled').length]].map(([k, t, c]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => { setShow(k); setN(20); }} style={chip(show === k)}>{t} {c}</button>)}</div>
      {msg && <div role="status" style={{ fontWeight: 800, marginBottom: 8, color: msg.startsWith('❌') ? BAD : GOOD }}>{msg}</div>}
      {!all && <section style={{ ...card, textAlign: 'center', padding: 24, color: C.sub }}>⏳ आ रहा है…</section>}
      {all && !list.length && <section style={{ ...card, textAlign: 'center', padding: 24 }}><b>{show === 'live' ? 'अभी कोई गाड़ी लानी या पहुँचानी नहीं है।' : 'इसमें कुछ नहीं।'}</b>{show === 'live' && <div style={{ marginTop: 10 }}><button type="button" onClick={() => setAdd(true)} style={btn(C.green)}>➕ नया जोड़ें</button></div>}</section>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,320px),1fr))', gap: 8 }}>
        {list.slice(0, n).map(p => { const ph = tel(p.customerPhone), [t, c] = ST[p.status] || ST.scheduled, where = p.pickupAddress || p.dropAddress || ''; return (
          <article key={p.id} style={{ ...card, margin: 0, borderLeft: `5px solid ${c}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ fontSize: 15.5, overflowWrap: 'anywhere' }}>{p.type === 'drop' ? '🏠 पहुँचानी' : '🛵 लानी'}: {p.customerName || '—'}</b><b style={{ fontSize: 12.5, color: c, whiteSpace: 'nowrap' }}>{t}</b></div>
            <div style={small}>{[p.vehicleModel, p.vehicleRegNo].filter(Boolean).join(' · ')}</div>
            <div style={{ fontSize: 13.5, lineHeight: 1.55, margin: '5px 0 8px' }}>⏰ {when(p)}{p.handledBy ? ` · 👤 ${p.handledBy}` : ''}{where && <div>📍 {where}</div>}{p.notes && <div style={{ color: C.sub }}>{p.notes}</div>}</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {p.status === 'scheduled' && <button type="button" onClick={() => set(p, { status: 'in-transit', transitStartTime: new Date().toISOString() }, '🛵 निकल गए। 💬 से ग्राहक को बता दें।')} style={{ ...btn('#1d4ed8'), padding: '9px 11px', fontSize: 13 }}>🛵 निकल गए</button>}
              {p.status === 'in-transit' && <button type="button" onClick={() => set(p, { status: 'completed', completedTime: new Date().toISOString() }, '✅ काम पूरा')} style={{ ...btn('#15803d'), padding: '9px 11px', fontSize: 13 }}>✅ हो गया</button>}
              {ph && <><a href={`tel:${ph}`} aria-label={`${p.customerName} को फ़ोन करें`} style={{ ...act, textDecoration: 'none' }}>📞</a><a href={`https://wa.me/91${ph}?text=${encodeURIComponent(waOf(p))}`} target="_blank" rel="noreferrer" aria-label={`${p.customerName} को WhatsApp`} style={{ ...act, textDecoration: 'none' }}>💬</a></>}
              {live(p) && where && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${where}, भोपाल`)}`} target="_blank" rel="noreferrer" style={{ ...act, textDecoration: 'none' }}>🗺️ नक़्शा</a>}
              {live(p) && <button type="button" onClick={() => window.confirm(`${p.customerName} का काम रद्द करें?`) && set(p, { status: 'cancelled' }, 'रद्द हुआ')} aria-label="रद्द करें" style={{ ...act, color: BAD }}>✖️</button>}
              {owner && !live(p) && <button type="button" onClick={async () => { if (!window.confirm('हमेशा के लिए हटाएँ?')) return; await deleteOne('pickupDrops', p.id); load(); }} aria-label="हटाएँ" style={{ ...act, color: BAD }}>🗑️</button>}
            </div>
          </article>); })}
      </div>
      {list.length > n && <button type="button" onClick={() => setN(n + 40)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', padding: 13, marginTop: 8 }}>और दिखाएँ ({list.length - n} बाक़ी)</button>}
      {add && <Fresh close={() => setAdd(false)} done={t => { setAdd(false); setMsg(t); setShow('live'); load(); }} />}
    </Page>
  );
}

function Fresh({ close, done }) {
  const [f, setF] = useState({ type: 'pickup', customerName: '', customerPhone: '', vehicleModel: '', vehicleRegNo: '', pickupAddress: '', at: `${today()}T${new Date(Date.now() + 390 * 60000).toISOString().slice(11, 13)}:00`, handledBy: '', notes: '' }), S = k => v => setF(x => ({ ...x, [k]: v }));
  const [q, setQ] = useState(''), [hits, setHits] = useState([]), [staff, setStaff] = useState([]), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { apiFetch('/api/staff').then(r => setStaff((Array.isArray(r) ? r : []).filter(s => s.active !== false).map(s => s.name).filter(Boolean))).catch(() => {}); }, []);
  useEffect(() => { const k = q.trim(); if (k.length < 3) { setHits([]); return undefined; } let on = true; const t = setTimeout(() => apiFetch(`/api/entry/service/find?q=${encodeURIComponent(k)}`).then(r => on && setHits((Array.isArray(r) ? r : []).slice(0, 6))).catch(() => {}), 350); return () => { on = false; clearTimeout(t); }; }, [q]);
  const save = async () => {
    if (!f.customerName.trim()) return setErr('ग्राहक का नाम भरें।');
    if (!f.pickupAddress.trim()) return setErr('पता भरें।');
    setBusy(true); setErr('');
    const { at, ...b } = f, t = new Date(`${at}:00+05:30`), r = await saveOne('pickupDrops', { ...b, customerName: b.customerName.trim().toUpperCase(), scheduled: (Number.isNaN(+t) ? new Date() : t).toISOString(), status: 'scheduled' }).catch(e => ({ e }));
    if (r.saved || r.queued) return done(r.saved ? '✅ जुड़ गया' : '📶 internet आते ही सेव हो जाएगा');
    setErr(r.e?.message || 'सेव नहीं हुआ, फिर कोशिश करें।'); setBusy(false); return undefined;
  };
  return (
    <BottomSheet title="➕ गाड़ी लानी या पहुँचानी" close={close}>
      <Seg v={f.type} set={S('type')} options={[['pickup', '🛵 घर से लानी'], ['drop', '🏠 घर पहुँचानी']]} />
      {!f.customerName && <><input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 पुराना ग्राहक: नाम, फ़ोन या गाड़ी" aria-label="पुराना ग्राहक खोजें" style={{ ...fld, marginTop: 0, marginBottom: 6 }} />{hits.map((h, i) => <button key={i} type="button" onClick={() => { setF(x => ({ ...x, customerName: h.name, customerPhone: h.phone || '', vehicleModel: h.model || '', vehicleRegNo: h.regNo || '' })); setQ(''); }} style={{ ...act, display: 'block', width: '100%', textAlign: 'left', marginBottom: 5 }}>{h.name}<div style={small}>{[h.model, h.regNo, h.phone].filter(Boolean).join(' · ')}</div></button>)}</>}
      <div style={grid2}><F l="ग्राहक का नाम" need v={f.customerName} set={S('customerName')} /><F l="मोबाइल" type="tel" inputMode="numeric" maxLength={10} v={f.customerPhone} set={v => S('customerPhone')(v.replace(/\D/g, ''))} /></div>
      <div style={grid2}><F l="गाड़ी" v={f.vehicleModel} set={S('vehicleModel')} /><F l="गाड़ी नंबर" v={f.vehicleRegNo} set={v => S('vehicleRegNo')(v.toUpperCase())} /></div>
      <F l="पता" need placeholder="मकान, गली, पास की पहचान" v={f.pickupAddress} set={S('pickupAddress')} />
      <div style={grid2}><F l="कब" type="datetime-local" v={f.at} set={S('at')} /><F l="कौन जाएगा" v={f.handledBy} set={S('handledBy')} list="vp-pd-staff" /></div><datalist id="vp-pd-staff">{staff.map(s => <option key={s} value={s} />)}</datalist>
      <F l="और कुछ" v={f.notes} set={S('notes')} />
      <Err>{err}</Err><button type="button" onClick={save} disabled={busy} style={{ ...btn(C.green), width: '100%', padding: 13, fontSize: 16 }}>{busy ? '⏳…' : '✅ सेव करें'}</button>
    </BottomSheet>
  );
}
