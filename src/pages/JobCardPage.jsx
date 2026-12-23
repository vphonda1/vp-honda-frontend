// ════════════════════════════════════════════════════════════════════════════
// JobCardPage.jsx — 🎫 जॉब कार्ड: वर्कशॉप का चालू हाल (route: /job-cards   ?new=गाड़ी नंबर/फ़ोन)
// ════════════════════════════════════════════════════════════════════════════
//   ➕ गाड़ी आई → 🔧 काम चल रहा → ✅ तैयार → 🧾 bill (सर्विस फ़ॉर्म खुलता है, सब भरा हुआ) → पूरी
// 🆕 पहले यह पेज सिर्फ़ bill बनाता था, और वही काम सर्विस फ़ॉर्म भी करता है — दो जगह से bill बनने पर हिसाब दोहरा होता था.
//    अब bill एक ही जगह (सर्विस फ़ॉर्म) से बनता है; यह पेज बताता है कि गाड़ी कौन-सी खड़ी है, किसके पास है, कब तक देनी है.
// server: routes/jobs.js
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, apiPost, apiPatch } from '../utils/apiConfig';
import { isOwner } from '../utils/owner';
import { changedInterval } from '../utils/pollControl';
import { WORK, NTH, nthName } from '../utils/serviceWork';
import { jobSlip } from '../utils/jobSlip';
import { Page, topBtn, Err, F, grid2, linkBtn, today } from '../components/EntryKit';
import { C, btn, card, chip, fld, fmt, small, n0, money, Stat, Bars, None, FullList, Acts, tel, GOOD, BAD } from '../components/DashKit';
import BottomSheet from '../components/BottomSheet';

const ST = { open: ['🆕 आई है', '#b45309'], working: ['🔧 काम चल रहा', '#1d4ed8'], ready: ['✅ तैयार', '#15803d'], done: ['🧾 पूरी', '#475569'], cancel: ['✖️ रद्द', '#475569'] };
const act = { ...btn('#fff', C.ink, C.line), padding: '9px 11px', fontSize: 13 }, FOOT = '\n\n📍 V P HONDA, नरसिंहगढ़ रोड, परवलिया सड़क, भोपाल\n📞 9713394738';
const nowIst = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 16);
const clock = s => { const h = Number(s.slice(11, 13)), m = s.slice(14, 16); return `${h < 4 ? 'रात' : h < 12 ? 'सुबह' : h < 16 ? 'दोपहर' : h < 19 ? 'शाम' : 'रात'} ${h % 12 || 12}${m === '00' ? ' बजे' : `:${m}`}`; };
const when = s => (!s ? '' : `${s.slice(0, 10) === today() ? 'आज' : fmt(s.slice(0, 10))}, ${clock(s)}`), ist = at => (at ? new Date(+new Date(at) + 330 * 60000).toISOString().slice(0, 16) : '');
const first = n => { const w = String(n || '').trim().split(/\s+/)[0] || ''; return w.charAt(0) + w.slice(1).toLowerCase(); };
const carOf = j => [j.model, j.regNo].filter(Boolean).join(' ');
const waOf = j => `नमस्ते ${first(j.name)} जी 🙏\n\n${j.status === 'ready' ? `आपकी *${carOf(j)}* तैयार है ✅ आप कभी भी आकर ले जा सकते हैं।` : `आपकी *${carOf(j)}* सर्विस के लिए जमा हो गई है।\n🎫 जॉब कार्ड: JC-${j.no}${j.work.length ? `\n🔧 काम: ${j.work.join(', ')}` : ''}${j.est ? `\n💰 अंदाज़न ख़र्च: ₹${n0(j.est)}` : ''}${j.promise ? `\n⏰ तैयार होगी: ${when(j.promise)}` : ''}`}${FOOT}`;

export default function JobCardPage() {
  const nav = useNavigate(), [sp, setSp] = useSearchParams(), owner = isOwner();
  const [d, setD] = useState(null), [err, setErr] = useState(''), [show, setShow] = useState(''), [sheet, setSheet] = useState(null), [busy, setBusy] = useState(''), [msg, setMsg] = useState('');
  const load = useCallback(() => apiFetch('/api/jobs').then(x => { setD(x); setErr(''); return true; }).catch(e => { setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message); return false; }), []);
  useEffect(() => { load(); return changedInterval(load, 60000); }, [load]);
  useEffect(() => { const q = sp.get('new'); if (q === null) return; setSp({}, { replace: true }); setSheet({ q }); }, [sp, setSp]);      // पता पहले साफ़, फिर खिड़की — Back दबाने पर दोबारा न खुले
  const close = () => setSheet(null);
  const set = async (j, body, ok) => { setBusy(j.id); setMsg(''); try { await apiPatch(`/api/jobs/${j.id}`, body); if (ok) setMsg(ok); await load(); } catch (e) { setMsg('❌ ' + e.message); } setBusy(''); };
  const now = nowIst(), late = j => j.status !== 'ready' && j.promise && j.promise < now, k = d?.counts;
  const list = (d?.open || []).filter(j => !show || (show === 'late' ? late(j) : j.status === show)).sort((a, b) => (a.promise || '9').localeCompare(b.promise || '9') || a.no - b.no);

  return (
    <Page icon="🎫" title="जॉब कार्ड" sub="वर्कशॉप में कौन-सी गाड़ी खड़ी है, किसके पास है, कब देनी है" color="#7c2d12"
      right={<><button type="button" onClick={() => setSheet({ q: '' })} style={{ ...topBtn, background: '#16a34a' }}>➕ गाड़ी आई</button><button type="button" onClick={() => nav('/invoice-management')} style={topBtn}>🧾 पुराने bill</button></>}>
      <Err>{err}</Err>
      {!d && !err && <section style={{ ...card, textAlign: 'center', padding: 28, color: C.sub }}>⏳ जॉब कार्ड आ रहे हैं…</section>}
      {d && <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 7, marginBottom: 10, marginRight: 56 }}>
          {[['open', 'नई आईं', k.open, ''], ['working', 'काम चल रहा', k.working, ''], ['ready', 'तैयार', k.ready, GOOD]].map(([x, l, v, t]) => <button key={x} type="button" aria-pressed={show === x} onClick={() => setShow(show === x ? '' : x)} style={{ ...card, margin: 0, padding: '8px 4px', textAlign: 'center', cursor: 'pointer', color: C.ink, font: 'inherit', ...(show === x ? { border: `2px solid ${C.ink}` } : {}) }}><b style={{ fontSize: 24, display: 'block', color: v ? t || C.ink : C.sub }}>{v}</b><span style={{ fontSize: 12.5, fontWeight: 700 }}>{l}</span></button>)}
        </div>
        {k.late > 0 && <button type="button" onClick={() => setShow(show === 'late' ? '' : 'late')} style={{ ...btn('#fef2f2', BAD, '#fecaca'), width: '100%', marginBottom: 10, textAlign: 'left' }}>⏰ {k.late} गाड़ी का बताया समय निकल गया{show === 'late' ? ' · सब दिखाएँ' : ' · देखें'}</button>}
        {msg && <div role="status" style={{ fontWeight: 800, marginBottom: 8, color: msg.startsWith('❌') ? BAD : GOOD }}>{msg}</div>}
        {!d.open.length && <section style={{ ...card, textAlign: 'center', padding: '22px 16px' }}><b style={{ fontSize: 16 }}>अभी कोई गाड़ी वर्कशॉप में नहीं है।</b><p style={{ ...small, margin: '6px 0 12px', fontSize: 13.5 }}>गाड़ी आते ही यहाँ कार्ड बनाएँ। तैयार होने पर इसी कार्ड से bill बन जाएगा, दोबारा कुछ नहीं भरना होगा।</p><button type="button" onClick={() => setSheet({ q: '' })} style={btn(C.green)}>➕ गाड़ी आई</button></section>}
        {d.open.length > 0 && !list.length && <section style={{ ...card, textAlign: 'center' }}>इसमें अभी कोई गाड़ी नहीं।</section>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,330px),1fr))', gap: 8, marginBottom: 12 }}>
          {list.map(j => { const p = tel(j.phone), wait = busy === j.id; return (
            <article key={j.id} style={{ ...card, margin: 0, borderLeft: `5px solid ${late(j) ? BAD : ST[j.status][1]}`, opacity: wait ? .6 : 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}><b style={{ fontSize: 13, color: C.sub }}>JC-{j.no}</b><span><b style={{ fontSize: 12.5, color: ST[j.status][1] }}>{ST[j.status][0]}</b><button type="button" onClick={() => setSheet({ edit: j })} aria-label={`JC-${j.no} बदलें`} style={{ ...act, padding: '4px 9px', marginLeft: 8 }}>✏️</button></span></div>
              <b style={{ fontSize: 16, overflowWrap: 'anywhere' }}>{j.name}</b><div style={small}>{[j.model, j.color, j.regNo || 'नंबर नहीं', j.km ? `${n0(j.km)} KM` : ''].filter(Boolean).join(' · ')}</div>
              <div style={{ fontSize: 13.5, lineHeight: 1.55, margin: '6px 0' }}>
                <b>{j.n ? `${nthName(j.n)} सर्विस${j.type === 'FREE' ? ' (मुफ़्त)' : ''}` : 'दूसरा काम'}</b>{j.work.length > 0 && <> · {j.work.join(', ')}</>}{j.note && <div style={{ background: '#fffbeb', borderRadius: 7, padding: '4px 8px', margin: '4px 0' }}>🗣️ {j.note}</div>}
                <div>आई {when(ist(j.at)) || fmt(j.date)}{j.mechanic ? <> · 👨‍🔧 {j.mechanic}</> : ''}{j.est ? ` · अंदाज़ा ₹${n0(j.est)}` : ''}</div>
                {j.promise && <div style={{ fontWeight: 800, color: late(j) ? BAD : C.ink }}>⏰ देनी है: {when(j.promise)}{late(j) ? ' (समय निकल गया)' : ''}</div>}
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {j.status === 'open' && <button type="button" disabled={wait} onClick={() => set(j, { status: 'working' })} style={{ ...btn('#1d4ed8'), padding: '9px 11px', fontSize: 13 }}>▶️ शुरू करें</button>}
                {j.status === 'working' && <button type="button" disabled={wait} onClick={() => set(j, { status: 'ready' }, `✅ ${j.name} की गाड़ी तैयार। 💬 से ग्राहक को बता दें।`)} style={{ ...btn('#15803d'), padding: '9px 11px', fontSize: 13 }}>✅ तैयार</button>}
                <button type="button" onClick={() => nav(`/service-form?job=${j.id}`)} style={{ ...btn(j.status === 'ready' ? '#0f766e' : '#fff', j.status === 'ready' ? '#fff' : C.ink, j.status === 'ready' ? '#0f766e' : C.line), padding: '9px 11px', fontSize: 13 }}>🧾 bill बनाएँ</button>
                {p && <><a href={`tel:${p}`} aria-label={`${j.name} को फ़ोन करें`} style={{ ...act, textDecoration: 'none' }}>📞</a><a href={`https://wa.me/91${p}?text=${encodeURIComponent(waOf(j))}`} target="_blank" rel="noreferrer" aria-label={`${j.name} को WhatsApp`} style={{ ...act, textDecoration: 'none' }}>💬</a></>}
                <button type="button" onClick={() => { try { jobSlip(j); } catch (e) { setMsg('❌ ' + e.message); } }} aria-label="पर्ची छापें" style={act}>🖨️</button>
              </div>
            </article>); })}
        </div>
        {d.done.length > 0 && <section style={card}><h2 style={{ fontSize: 15, fontWeight: 900, margin: '0 0 4px' }}>🧾 आज और कल पूरी हुईं ({d.done.length})</h2>{d.done.map(j => <div key={j.id} style={{ borderTop: `1px solid ${C.line}`, padding: '7px 0', display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', fontSize: 14 }}><span style={{ minWidth: 0 }}><b>{j.name}</b><div style={small}>JC-{j.no} · {carOf(j)} · {j.doneDate === d.today ? 'आज' : 'कल'}</div></span>{j.billId ? <button type="button" onClick={() => nav(`/invoice/${j.billId}`)} style={{ ...act, padding: '6px 9px', whiteSpace: 'nowrap' }}>🧾 {j.total ? `₹${n0(j.total)}` : j.billNo}</button> : <span style={small}>मुफ़्त</span>}</div>)}</section>}
        <section style={card}>
          <h2 style={{ fontSize: 15, fontWeight: 900, margin: '0 0 6px' }}>📊 इस महीने</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}><Stat l="आज पूरी हुईं" v={k.today} /><Stat l="इस महीने पूरी" v={k.month} /></div>
          {d.mech.length > 0 ? <><b style={{ fontSize: 13.5 }}>👨‍🔧 किसने कितनी गाड़ियाँ पूरी कीं (30 दिन)</b><Bars rows={d.mech.map(m => ({ l: m.name, s: [m.open ? `${m.open} अभी पास में` : '', owner && m.amt ? money(m.amt) : ''].filter(Boolean).join(' · '), v: m.done }))} val={v => `${v} गाड़ी`} /></> : <None>कार्ड में मैकेनिक का नाम लिखेंगे तो यहाँ दिखेगा कि किसने कितनी गाड़ियाँ कीं।</None>}
          <Acts><FullList type="jobcard" range="month" label="🧾 इस महीने के सर्विस bill" /></Acts>
        </section>
      </>}
      {sheet && (sheet.edit ? <EditJob j={sheet.edit} owner={owner} close={close} done={t => { close(); setMsg(t); load(); }} /> : <NewJob q0={sheet.q || ''} close={close} done={j => { close(); setMsg(j.again ? `यह गाड़ी पहले से जमा है: JC-${j.no}` : `✅ JC-${j.no} बन गया। 🖨️ से पर्ची छापें या 💬 से ग्राहक को भेजें।`); setShow(''); load(); }} />)}
    </Page>
  );
}

// ── कार्ड के खाने (नया और बदलना, दोनों में) ────────────────────────────────────────
function Fields({ f, set, staff }) {
  const pick = (d, h) => set({ promise: `${d}T${h}` }), tm = new Date(Date.now() + 330 * 60000 + 864e5).toISOString().slice(0, 10);
  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 9 }}>{NTH.map((w, i) => <button key={w} type="button" aria-pressed={f.n === i + 1} onClick={() => set({ n: i + 1, type: i < 3 ? 'FREE' : 'PAID' })} style={{ ...chip(f.n === i + 1), padding: '7px 10px' }}>{w}</button>)}<button type="button" aria-pressed={f.n === 0} onClick={() => set({ n: 0, type: 'PAID' })} style={{ ...chip(f.n === 0), padding: '7px 10px' }}>दूसरा काम</button></div>
      <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 5 }}>क्या करना है</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 9 }}>{WORK.map(w => { const on = f.work.includes(w); return <button key={w} type="button" aria-pressed={on} onClick={() => set({ work: on ? f.work.filter(x => x !== w) : [...f.work, w] })} style={{ ...chip(on), padding: '7px 10px', fontSize: 12.5 }}>{on ? '✓ ' : ''}{w}</button>; })}</div>
      <F l="ग्राहक ने क्या कहा" placeholder="जैसे: ब्रेक से आवाज़ आ रही है" v={f.note} set={v => set({ note: v })} maxLength={400} />
      <div style={grid2}><F l="कितने KM चली" inputMode="numeric" v={f.km || ''} set={v => set({ km: v.replace(/\D/g, '') })} /><F l="अंदाज़न ख़र्च (₹)" inputMode="numeric" v={f.est || ''} set={v => set({ est: v.replace(/\D/g, '') })} /></div>
      <F l="मैकेनिक" v={f.mechanic} set={v => set({ mechanic: v })} list="vp-job-staff" /><datalist id="vp-job-staff">{staff.map(s => <option key={s} value={s} />)}</datalist>
      <F l="कब तक देनी है" type="datetime-local" v={f.promise} set={v => set({ promise: v })} />
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '-3px 0 10px' }}>{[['आज 5 बजे', today(), '17:00'], ['आज 7 बजे', today(), '19:00'], ['कल 12 बजे', tm, '12:00'], ['कल 6 बजे', tm, '18:00']].map(([l, a, h]) => <button key={l} type="button" onClick={() => pick(a, h)} style={{ ...chip(f.promise === `${a}T${h}`), padding: '6px 9px', fontSize: 12.5 }}>{l}</button>)}</div>
    </>
  );
}
const useStaff = () => { const [l, setL] = useState([]); useEffect(() => { apiFetch('/api/staff').then(r => setL((Array.isArray(r) ? r : []).filter(s => s.active !== false).map(s => s.name).filter(Boolean))).catch(() => {}); }, []); return l; };

function NewJob({ q0, close, done }) {
  const staff = useStaff(), [q, setQ] = useState(q0), [hits, setHits] = useState(null), [wait, setWait] = useState(false), [v, setV] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [f, setF] = useState({ name: '', phone: '', model: '', regNo: '', km: '', n: 1, type: 'FREE', work: [], note: '', mechanic: '', est: '', promise: '' }), set = o => setF(x => ({ ...x, ...o }));
  useEffect(() => {
    const k = q.trim(); if (v || k.replace(/\s/g, '').length < 3) { setHits(null); setWait(false); return undefined; }
    let on = true; setWait(true);
    const t = setTimeout(() => apiFetch(`/api/entry/service/find?q=${encodeURIComponent(k)}`).then(r => { if (on) { setHits(r); setErr(''); } }).catch(e => on && setErr(e.message)).finally(() => on && setWait(false)), 350);
    return () => { on = false; clearTimeout(t); };
  }, [q, v]);
  const pick = h => { const n = h.next > 7 ? 0 : h.next; setV(h); set({ name: h.name, phone: h.phone, model: h.model, regNo: h.regNo || '', n, type: n >= 1 && n <= 3 ? 'FREE' : 'PAID' }); };
  const fresh = () => { const d = q.replace(/\D/g, ''); setV({ isNew: true }); set({ phone: d.length === 10 ? d : '', regNo: /^[a-z]{2}\s?\d/i.test(q) ? q.toUpperCase().replace(/[\s-]/g, '') : '', name: /^[^\d]{3,}$/.test(q) ? q : '' }); };
  const save = async () => { setBusy(true); setErr(''); try { done(await apiPost('/api/jobs', { ...f, customerId: v.customerId || '', chassisNo: v.chassisNo || '', color: v.color || '', saleDate: v.saleDate || '' })); } catch (e) { setErr(e.message); setBusy(false); } };
  return (
    <BottomSheet title="➕ गाड़ी आई: नया जॉब कार्ड" close={close}>
      {!v ? <>
        <input value={q} onChange={e => setQ(e.target.value)} autoFocus placeholder="🔍 गाड़ी नंबर, मोबाइल या नाम" aria-label="गाड़ी खोजें" style={{ ...fld, marginTop: 0, fontSize: 17 }} />
        {wait && <div style={{ ...small, marginTop: 6 }}>⏳ ढूँढ रहे हैं…</div>}
        {(hits || []).map((h, i) => <button key={i} type="button" onClick={() => pick(h)} style={{ ...card, display: 'block', width: '100%', textAlign: 'left', margin: '6px 0 0', cursor: 'pointer', color: C.ink, font: 'inherit' }}><b style={{ fontSize: 15 }}>{h.name}</b>{h.ours && <span style={{ color: GOOD, fontSize: 12.5, fontWeight: 700 }}> हमारी बेची</span>}<div style={small}>{[h.model, h.regNo || 'नंबर नहीं', h.phone].filter(Boolean).join(' · ')}</div><div style={{ fontSize: 12.5 }}>{h.last ? `पिछली सर्विस ${fmt(h.last.date)}` : 'अभी कोई सर्विस दर्ज नहीं'}{h.next <= 7 ? ` · अब ${nthName(h.next)}` : ''}</div></button>)}
        {hits && !hits.length && !wait && <div style={{ ...small, marginTop: 8 }}>"{q}" की कोई गाड़ी नहीं मिली।</div>}
        <button type="button" onClick={fresh} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginTop: 10 }}>➕ नई गाड़ी, हाथ से भरें</button>
      </> : <>
        {v.isNew ? <><button type="button" onClick={() => setV(null)} style={{ ...linkBtn, marginBottom: 6 }}>← सूची में ढूँढें</button>
          <F l="ग्राहक का नाम" need v={f.name} set={x => set({ name: x })} /><div style={grid2}><F l="मोबाइल" need type="tel" inputMode="numeric" maxLength={14} v={f.phone} set={x => set({ phone: x })} /><F l="गाड़ी नंबर" placeholder="MP04AB1234" v={f.regNo} set={x => set({ regNo: x.toUpperCase() })} /></div><F l="मॉडल" need placeholder="जैसे SP 125" v={f.model} set={x => set({ model: x })} /></>
          : <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 11, padding: '9px 11px', marginBottom: 10, display: 'flex', justifyContent: 'space-between', gap: 8 }}><div><b>{v.name}</b><div style={{ fontSize: 13 }}>{[v.model, v.color, v.regNo].filter(Boolean).join(' · ')}</div>{v.last && <div style={small}>पिछली सर्विस {fmt(v.last.date)}{v.last.km ? ` · ${n0(v.last.km)} KM` : ''}</div>}{v.due > 0 && <div style={{ color: BAD, fontWeight: 800, fontSize: 13 }}>⚠️ पुराना बाक़ी ₹{n0(v.due)}</div>}</div><button type="button" onClick={() => setV(null)} style={{ ...act, alignSelf: 'center' }}>बदलें</button></div>}
        {!v.isNew && !f.phone && <F l="मोबाइल" need type="tel" inputMode="numeric" maxLength={14} v={f.phone} set={x => set({ phone: x })} />}
        <Fields f={f} set={set} staff={staff} />
      </>}
      <Err>{err}</Err>
      {v && <button type="button" onClick={save} disabled={busy} style={{ ...btn(C.green), width: '100%', padding: 14, fontSize: 16.5 }}>{busy ? '⏳ बन रहा है…' : '🎫 जॉब कार्ड बनाएँ'}</button>}
    </BottomSheet>
  );
}

function EditJob({ j, owner, close, done }) {
  const staff = useStaff(), [f, setF] = useState({ n: j.n, type: j.type, work: j.work, note: j.note, km: j.km || '', est: j.est || '', mechanic: j.mechanic, promise: j.promise }), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const run = async (fn, ok) => { setBusy(true); setErr(''); try { await fn(); done(ok); } catch (e) { setErr(e.message); setBusy(false); } };
  return (
    <BottomSheet title={`✏️ JC-${j.no} · ${j.name}`} close={close}>
      <Fields f={f} set={o => setF(x => ({ ...x, ...o }))} staff={staff} />
      {j.log.length > 0 && <div style={{ ...small, marginBottom: 10 }}>{j.log.map(l => `${(ST[l.st] || [l.st])[0]} ${when(ist(l.at))}${l.by ? ` (${l.by})` : ''}`).join(' → ')}</div>}
      <Err>{err}</Err>
      <button type="button" disabled={busy} onClick={() => run(() => apiPatch(`/api/jobs/${j.id}`, f), `✅ JC-${j.no} बदल गया`)} style={{ ...btn(C.green), width: '100%', padding: 13, fontSize: 16 }}>{busy ? '⏳…' : '✅ सेव करें'}</button>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        {j.status !== 'open' && <button type="button" disabled={busy} onClick={() => run(() => apiPatch(`/api/jobs/${j.id}`, { status: j.status === 'ready' ? 'working' : 'open' }), '↩️ एक क़दम पीछे किया')} style={{ ...act, flex: 1 }}>↩️ एक क़दम पीछे</button>}
        <button type="button" disabled={busy} onClick={() => window.confirm(`JC-${j.no} रद्द करें? गाड़ी बिना काम के वापस गई हो तभी।`) && run(() => apiPatch(`/api/jobs/${j.id}`, { status: 'cancel' }), `JC-${j.no} रद्द हुआ`)} style={{ ...act, flex: 1, color: BAD }}>✖️ रद्द करें</button>
        {owner && <button type="button" disabled={busy} onClick={() => window.confirm(`JC-${j.no} हमेशा के लिए हटाएँ?`) && run(() => apiFetch(`/api/jobs/${j.id}`, { method: 'DELETE' }), '🗑️ हट गया')} style={{ ...act, color: BAD }}>🗑️</button>}
      </div>
    </BottomSheet>
  );
}
