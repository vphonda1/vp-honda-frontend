// ════════════════════════════════════════════════════════════════════════════
// ServiceFormPage.jsx — 🔧 गाड़ी सर्विस का फ़ॉर्म 🆕   (route: /service-form · ?q=… = सीधे खोज · ?job=… = जॉब कार्ड से, सब भरा हुआ)
//
// गाड़ी नंबर / मोबाइल / नाम से गाड़ी चुनें → कौन सी सर्विस है, अपने-आप. सेव होते ही: ग्राहक का
// सर्विस record, अगली सर्विस की याद, पार्ट्स का stock, bill (APP-…) और बाक़ी पैसा.
// Excel वाला असली Tax Invoice (PDF) बाद में import करें तो यही bill उससे बदल जाता है.
// server: routes/entry.js
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, apiPost } from '../utils/apiConfig';
import BillActions from '../components/BillActions';
import InviteSheet from '../components/InviteSheet';      // 🆕 📱
import { WORK, NTH } from '../utils/serviceWork';
import { C, btn, card, fld, grid2, chip, rs, num, today, fmt, daysAgo, Page, topBtn, Section, F, Money, Seg, Err, linkBtn, goField, goTop, useFormNav, useFormQuery, draft, newId } from '../components/EntryKit';

const D = draft('vpServiceDraft');
const empty = () => ({ formId: newId(), veh: null, name: '', phone: '', email: '', model: '', regNo: '', chassisNo: '', saleDate: '', date: today(), km: '', n: 1, type: 'FREE', work: [], note: '', mechanic: '', parts: [], labour: '', mode: 'CASH', due: '', dueDate: '', job: null });
const up = s => String(s || '').toUpperCase();
// पार्ट का हिसाब — जॉब कार्ड वाला ही (दाम − 5% छूट + GST)
const lineTotal = p => p.unitPrice * p.quantity * (1 - p.discount / 100) * (1 + p.gstRate / 100);

export default function ServiceFormPage({ user }) {
  const navigate = useFormNav();
  const sp = useFormQuery();
  const [f, setF] = useState(() => D.get() || empty());
  const [q, setQ] = useState(sp.get('q') || '');
  const [hits, setHits] = useState(null);
  const [searching, setSearching] = useState(false);
  const [err, setErr] = useState('');
  const [bad, setBad] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null), [inv, setInv] = useState(false);
  const [staff, setStaff] = useState([]);
  const [recent, setRecent] = useState([]);
  const set = o => { setF(x => ({ ...x, ...o })); if (bad && bad in o) { setBad(''); setErr(''); } };
  const S = k => v => set({ [k]: v });

  const loadRecent = useCallback(() => apiFetch('/api/entry/service/recent').then(r => setRecent(Array.isArray(r) ? r : [])).catch(() => {}), []);
  useEffect(() => { loadRecent(); apiFetch('/api/staff').then(r => setStaff((Array.isArray(r) ? r : []).map(s => s.name).filter(Boolean))).catch(() => {}); }, [loadRecent]);
  useEffect(() => { if (f.veh && !done) D.set(f); }, [f, done]);
  useEffect(() => {
    const k = q.trim(); if (k.replace(/\s/g, '').length < 3) { setHits(null); setSearching(false); return undefined; }
    let on = true; setSearching(true);
    const t = setTimeout(() => apiFetch(`/api/entry/service/find?q=${encodeURIComponent(k)}`).then(r => { if (on) { setHits(r); setErr(''); } }).catch(e => on && setErr(e.message)).finally(() => on && setSearching(false)), 350);
    return () => { on = false; clearTimeout(t); };
  }, [q]);

  // 🆕 🎫 जॉब कार्ड से आए: गाड़ी, KM, काम, मैकेनिक पहले से भरे हुए; सेव होते ही कार्ड पूरा
  const jobId = sp.get('job') || '';
  useEffect(() => {
    if (!jobId || f.job?.id === jobId) return;
    (async () => {
      try {
        const j = await apiFetch(`/api/jobs/${jobId}`);
        if (['done', 'cancel'].includes(j.status)) { setErr(`जॉब कार्ड JC-${j.no} पहले ही ${j.status === 'done' ? `पूरा हो चुका है${j.billNo ? ` (bill ${j.billNo})` : ''}` : 'रद्द है'}।`); return; }
        const l = await apiFetch(`/api/entry/service/find?q=${encodeURIComponent(j.regNo || j.phone)}`).catch(() => []), hit = (Array.isArray(l) ? l : []).find(x => (j.regNo && x.regNo === j.regNo) || (j.customerId && x.customerId === j.customerId) || (!j.regNo && x.phone === j.phone && up(x.name) === up(j.name)));
        setF({ ...empty(), veh: hit || { isNew: true, done: [], next: j.n || 1 }, name: j.name, phone: j.phone, model: hit?.model || j.model, regNo: hit?.regNo || j.regNo, chassisNo: hit?.chassisNo || j.chassisNo, saleDate: hit?.saleDate || j.saleDate, km: j.km ? String(j.km) : '', n: j.n, type: j.type, work: j.work, note: j.note, mechanic: j.mechanic, job: { id: j.id, no: j.no } });
        setDone(null); setErr('');
      } catch (e) { setErr(e.message); }
    })();
  }, [jobId]);      // eslint-disable-line react-hooks/exhaustive-deps

  const pick = v => { const n = v.next > 7 ? 0 : v.next; setErr(''); setBad(''); set({ veh: v, name: v.name, phone: v.phone, email: v.email || '', model: v.model, regNo: v.regNo, chassisNo: v.chassisNo, saleDate: v.saleDate, n, type: n >= 1 && n <= 3 ? 'FREE' : 'PAID' }); setQ(''); };
  const fresh = () => { D.clear(); setF(empty()); setDone(null); setErr(''); setBad(''); setQ(''); setHits(null); loadRecent(); goTop(); };

  const v = f.veh, partsSum = f.parts.reduce((s, p) => s + lineTotal(p), 0), total = Math.round((partsSum + num(f.labour)) * 100) / 100;
  const low = v?.last?.km && num(f.km) > 0 && num(f.km) < v.last.km, already = v?.done?.find(d => d.n === f.n);

  const save = async () => {
    setErr(''); setBad('');
    const stop = (k, m) => { setErr(m); setBad(k); goField(k); };
    if (!f.name.trim()) return stop('name', 'ग्राहक का नाम भरें।');
    if (!/\d{10}$/.test(String(f.phone).replace(/\D/g, ''))) return stop('phone', 'मोबाइल नंबर 10 अंकों का भरें।');
    if (!f.model.trim()) return stop('model', 'गाड़ी का मॉडल भरें।');
    if (f.email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.email)) return stop('email', 'ईमेल पता सही लिखें, या ख़ाली छोड़ें।');
    if (!(num(f.km) > 0)) return stop('km', 'गाड़ी कितने KM चली है, भरें।');
    if (num(f.due) > total) return stop('due', `बाक़ी, कुल ${rs(total)} से ज़्यादा नहीं हो सकता।`);
    if (num(f.due) > 0 && !f.dueDate) return stop('dueDate', 'बाक़ी पैसा कब देगा, तारीख़ भरें।');
    if (already && !window.confirm(`${NTH[f.n - 1]} सर्विस ${fmt(String(already.date).slice(0, 10))} को पहले से दर्ज है। इसे बदल दें?`)) return;
    setBusy(true);
    try {
      const { veh, job, ...b } = f;
      const r = await apiPost('/api/entry/service', { ...b, customerId: veh?.customerId || '', serviceCustomerId: veh?.serviceCustomerId || '', jobId: job?.id || '' });
      D.clear(); setDone({ ...r, phone: f.phone, due: num(f.due) }); goTop();
    } catch (e) { setErr(e.message); if (e.data?.field) { setBad(e.data.field); goField(e.data.field); } }
    setBusy(false);
  };
  const undo = async (x) => {
    if (!window.confirm(`${x.name} की ${fmt(x.date)} वाली सर्विस हटाएँ?${x.billNo ? `\nbill ${x.billNo} भी हटेगा और पार्ट्स stock में वापस आएँगे।` : ''}`)) return;
    try { await apiPost('/api/entry/service/undo', { key: x.key, id: x.id }); loadRecent(); } catch (e) { window.alert(e.message); }
  };

  const head = { icon: '🔧', title: 'गाड़ी सर्विस', color: '#0f766e', sub: 'सर्विस record, अगली याद, पार्ट्स और bill — एक ही जगह से', right: <><button onClick={() => navigate('/sale-form')} style={topBtn}>🏍️ नई बिक्री</button><button onClick={() => navigate('/job-cards')} style={topBtn}>🎫 जॉब कार्ड</button></> };
  const list = recent.length > 0 && (
    <details style={card}><summary style={{ fontWeight: 900, fontSize: 14.5, cursor: 'pointer' }}>🕘 हाल की सर्विस ({recent.length})</summary>
      {recent.map(x => (
        <div key={x.key + x.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, borderTop: `1px dashed ${C.line}`, padding: '8px 0', fontSize: 13.5 }}>
          <span><b>{x.name}</b> · {x.model}<div style={{ color: C.sub, fontSize: 12.5 }}>{fmt(x.date)} · {x.n ? `${NTH[x.n - 1]} सर्विस` : 'दूसरा काम'} · {Number(x.km).toLocaleString('en-IN')} KM{x.regNo ? ` · ${x.regNo}` : ''}{x.total ? ` · ${rs(x.total)} (${x.billNo})` : ''} · {x.by}</div></span>
          {user?.role === 'admin' && <button onClick={() => undo(x)} aria-label="हटाएँ" style={{ ...btn('#fff', '#b91c1c', '#fecaca'), padding: '4px 9px', fontSize: 12, alignSelf: 'center' }}>↩️ हटाएँ</button>}
        </div>
      ))}
    </details>
  );

  if (done) {
    const e = done.entry, msg = `नमस्ते ${e.name} जी 🙏\nआपकी ${e.model}${e.regNo ? ` (${e.regNo})` : ''} की ${e.n ? `${NTH[e.n - 1]} सर्विस` : 'सर्विस'} ${fmt(e.date)} को पूरी हुई (${e.km} KM)।${done.nextDue ? `\nअगली सर्विस ${fmt(done.nextDue)} ${done.nextKm ? `या ${Number(done.nextKm).toLocaleString('en-IN')} KM पर, जो पहले हो` : 'के आसपास'} कराएँ।` : ''}\nधन्यवाद — V P HONDA, भोपाल`;
    return (
      <Page {...head}>
        <div style={{ ...card, borderColor: '#bbf7d0' }}>
          <div style={{ fontSize: 18, fontWeight: 900, color: '#166534' }}>✅ {done.again ? 'यह सर्विस पहले ही सेव हो चुकी है' : 'सर्विस दर्ज हो गई'}</div>
          <div style={{ fontSize: 14.5, fontWeight: 700, margin: '2px 0 8px' }}>{e.name} · {e.model}{e.regNo ? ` · ${e.regNo}` : ''}</div>
          {[[`${e.n ? `${NTH[e.n - 1]} सर्विस` : 'सर्विस'} · ${Number(e.km).toLocaleString('en-IN')} KM`, 'ग्राहक के सर्विस record में'], done.nextDue && e.n ? [`अगली सर्विस ${fmt(done.nextDue)}${done.nextKm ? ` या ${Number(done.nextKm).toLocaleString('en-IN')} KM` : ''}`, 'रिमाइंडर अपने-आप आएगा'] : null, e.billNo ? [`bill ${e.billNo} · ${rs(e.total)}`, 'पार्ट्स stock से घट गए'] : null, done.due > 0 ? [`बाक़ी ${rs(done.due)}`, 'Payments और रिमाइंडर में'] : null].filter(Boolean)
            .map(([a, b]) => <div key={a} style={{ borderTop: `1px dashed ${C.line}`, padding: '7px 0', fontSize: 14 }}>✅ <b>{a}</b><div style={{ fontSize: 12.5, color: C.sub, paddingLeft: 24 }}>{b}</div></div>)}
          {done.billId && <div style={{ marginTop: 10 }}><BillActions bill={done.billId} /></div>}
          {inv && <InviteSheet p={String(done.phone).replace(/\D/g, '').slice(-10)} n={e.name} close={() => setInv(false)} />}
          <div style={{ ...grid2, marginTop: 10 }}>
            <button onClick={fresh} style={btn(C.green)}>➕ एक और सर्विस</button>
            <button onClick={() => setInv(true)} style={btn('#c8102e')}>📱 ऐप का link भेजें</button>
            <a href={`https://wa.me/91${String(done.phone).replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" style={{ ...btn('#25D366'), textAlign: 'center', textDecoration: 'none' }}>💬 सर्विस का संदेश</a>
            {done.billId && <button onClick={() => navigate(`/invoice/${done.billId}`)} style={btn(C.navy)}>🧾 bill देखें</button>}
          </div>
        </div>
        {list}
      </Page>
    );
  }

  return (
    <Page {...head}>
      {f.job && <div style={{ ...card, background: '#fff7ed', borderColor: '#fed7aa', fontSize: 14 }}>🎫 <b>JC-{f.job.no}</b> का bill। सेव करते ही जॉब कार्ड अपने-आप पूरा हो जाएगा।</div>}
      <Section n="1" title="गाड़ी">
        {!v ? (
          <>
            <input value={q} onChange={e => setQ(e.target.value)} autoFocus placeholder="🔍 गाड़ी नंबर, मोबाइल या नाम" aria-label="गाड़ी खोजें" style={{ ...fld, marginTop: 0, fontSize: 17 }} />
            {searching && <div style={{ color: C.sub, fontSize: 13, marginTop: 6 }}>⏳ ढूँढ रहे हैं…</div>}
            {(hits || []).map((h, i) => (
              <button key={i} type="button" onClick={() => pick(h)} style={{ display: 'block', width: '100%', textAlign: 'left', background: '#fff', border: `1px solid ${C.line}`, borderRadius: 11, padding: '10px 11px', marginTop: 6, cursor: 'pointer', color: C.ink }}>
                <b style={{ fontSize: 15 }}>{h.name}</b> <span style={{ fontSize: 12.5, color: h.ours ? C.green : C.sub, fontWeight: 700 }}>{h.ours ? 'हमारी बेची' : ''}</span>
                <div style={{ fontSize: 13, color: C.sub }}>{[h.model, h.regNo || 'नंबर नहीं', h.phone].filter(Boolean).join(' · ')}</div>
                <div style={{ fontSize: 12.5 }}>{h.last ? `पिछली सर्विस ${fmt(h.last.date)}${h.last.km ? ` · ${h.last.km} KM` : ''}` : 'अभी कोई सर्विस दर्ज नहीं'}{h.next <= 7 ? ` · अब ${NTH[h.next - 1]}` : ''}</div>
              </button>
            ))}
            {hits && !hits.length && !searching && <div style={{ color: C.sub, fontSize: 13.5, marginTop: 8 }}>"{q}" की कोई गाड़ी नहीं मिली।</div>}
            <button type="button" onClick={() => { const d = q.replace(/\D/g, ''); set({ veh: { isNew: true, done: [], next: 1 }, phone: d.length === 10 ? d : '', regNo: /^[a-z]{2}\s?\d/i.test(q) ? up(q).replace(/[\s-]/g, '') : '', name: /^[^\d]{3,}$/.test(q) ? q : '' }); setQ(''); }} style={{ ...linkBtn, marginTop: 8 }}>नई गाड़ी — सूची में नहीं है</button>
          </>
        ) : (
          <>
            {!v.isNew && (
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 11, padding: '9px 11px', marginBottom: 10, display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                <div style={{ fontSize: 13.5 }}><b style={{ fontSize: 15 }}>{v.name}</b><div>{[v.model, v.color, v.regNo].filter(Boolean).join(' · ')}</div>
                  <div style={{ color: C.sub, fontSize: 12.5 }}>{v.saleDate ? `ख़रीदी ${fmt(String(v.saleDate).slice(0, 10))}` : ''}{v.last ? ` · पिछली सर्विस ${fmt(v.last.date)} (${daysAgo(v.last.date)} दिन पहले)${v.last.km ? ` · ${v.last.km} KM` : ''}` : ''}</div>
                  {v.due > 0 && <div style={{ color: '#b91c1c', fontWeight: 800 }}>⚠️ पुराना बाक़ी {rs(v.due)}</div>}</div>
                <button onClick={() => set({ veh: null, job: null })} style={{ ...btn('#fff', C.ink, C.line), padding: '7px 10px' }}>बदलें</button>
              </div>
            )}
            {v.isNew && <><button onClick={() => set({ veh: null, job: null })} style={{ ...linkBtn, marginBottom: 6 }}>← सूची में ढूँढें</button>
              <F name="name" l="ग्राहक का नाम" need v={f.name} set={S('name')} bad={bad === 'name'} />
              <F name="model" l="गाड़ी का मॉडल" need placeholder="जैसे SP 125" v={f.model} set={S('model')} bad={bad === 'model'} /></>}
            <div style={grid2}>
              <F name="phone" l="मोबाइल" need type="tel" inputMode="numeric" maxLength={14} v={f.phone} set={S('phone')} bad={bad === 'phone'} />
              {(!v.regNo || v.isNew) && <F name="regNo" l="गाड़ी नंबर" need={v.isNew} placeholder="MP04AB1234" v={f.regNo} set={x => set({ regNo: up(x) })} bad={bad === 'regNo'} hint={v.isNew ? '' : 'नंबर आ गया हो तो भरें — RTO और ग्राहक में भी जुड़ेगा'} />}
            </div>
            <F name="email" l="ईमेल" type="email" inputMode="email" autoCapitalize="none" placeholder={v.email ? '' : 'हो तो भरें, सर्विस की याद इसी पर जाएगी'} v={f.email} set={x => set({ email: x.trim() })} bad={bad === 'email'} />
            {v.isNew && <div style={grid2}><F l="चेसिस (नंबर न हो तो)" placeholder="आख़िरी 6 अंक" v={f.chassisNo} set={x => set({ chassisNo: up(x) })} /><F l="कब ख़रीदी" type="date" max={today()} v={f.saleDate} set={S('saleDate')} /></div>}
          </>
        )}
      </Section>

      {v && (
        <>
          <Section n="2" title="सर्विस">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {NTH.map((w, i) => { const was = v.done.some(d => d.n === i + 1); return <button key={w} type="button" aria-pressed={f.n === i + 1} onClick={() => set({ n: i + 1, type: i < 3 ? 'FREE' : 'PAID' })} style={{ ...chip(f.n === i + 1), ...(was && f.n !== i + 1 ? { background: '#dcfce7', borderColor: '#bbf7d0' } : {}) }}>{was ? '✓ ' : ''}{w}</button>; })}
              <button type="button" aria-pressed={f.n === 0} onClick={() => set({ n: 0, type: 'PAID' })} style={chip(f.n === 0)}>दूसरा काम</button>
            </div>
            <Seg v={f.type} set={S('type')} options={[['FREE', '🎁 फ़्री'], ['PAID', '💵 पेड']]} />
            <div style={grid2}>
              <F name="date" l="तारीख़" need type="date" max={today()} v={f.date} set={S('date')} bad={bad === 'date'} />
              <F name="km" l="कितने KM चली" need inputMode="numeric" v={f.km} set={S('km')} bad={bad === 'km'} hint={low ? `⚠️ पिछली बार ${v.last.km} KM थी — जाँच लें` : ''} />
            </div>
            <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 5 }}>क्या काम हुआ</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>{WORK.map(w => { const on = f.work.includes(w); return <button key={w} type="button" aria-pressed={on} onClick={() => set({ work: on ? f.work.filter(x => x !== w) : [...f.work, w] })} style={chip(on)}>{w}</button>; })}</div>
            <F l="और कुछ" v={f.note} set={S('note')} maxLength={300} />
            <F l="मैकेनिक" v={f.mechanic} set={S('mechanic')} list="vp-staff" /><datalist id="vp-staff">{staff.map(s => <option key={s} value={s} />)}</datalist>
          </Section>

          <Section n="3" title="पार्ट्स और पैसा">
            <Parts parts={f.parts} set={S('parts')} />
            <div style={grid2}>
              <Money l="लेबर (₹)" v={f.labour} set={S('labour')} />
              <label style={{ fontSize: 13, fontWeight: 800 }}>कैसे दिया<select value={f.mode} onChange={e => set({ mode: e.target.value })} style={fld}><option value="CASH">नकद</option><option value="UPI">UPI</option><option value="BANK">बैंक</option></select></label>
            </div>
            <div style={{ background: C.soft, borderRadius: 9, padding: '9px 10px', fontSize: 14, marginBottom: 10 }}>कुल: <b style={{ fontSize: 19 }}>{rs(total)}</b>{total > 0 ? <span style={{ color: C.sub, fontSize: 12.5 }}> · bill भी बनेगा</span> : <span style={{ color: C.sub, fontSize: 12.5 }}> · bill नहीं बनेगा</span>}</div>
            {total > 0 && <div style={grid2}><Money name="due" l="इसमें से बाक़ी" v={f.due} set={S('due')} bad={bad === 'due'} />{num(f.due) > 0 && <F name="dueDate" l="कब देगा" need type="date" min={today()} v={f.dueDate} set={S('dueDate')} bad={bad === 'dueDate'} />}</div>}
          </Section>
          <Err>{err}</Err>
          <button onClick={save} disabled={busy} style={{ ...btn(C.green), width: '100%', fontSize: 17, padding: 14, marginBottom: 12 }}>{busy ? '⏳ सेव हो रहा है…' : '✅ सर्विस सेव करें'}</button>
        </>
      )}
      {!v && <Err>{err}</Err>}
      {list}
    </Page>
  );
}

// ── 🔩 पार्ट्स — सूची तभी आती है जब "जोड़ें" दबाएँ ─────────────────────────────────────
function Parts({ parts, set }) {
  const [all, setAll] = useState(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const start = () => { setOpen(true); if (!all) apiFetch('/api/parts').then(r => setAll(Array.isArray(r) ? r : [])).catch(e => setErr(e.message)); };
  const k = q.toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/g, '');
  const no = p => p.partNo || p.partNumber || '', nm = p => p.description || p.partName || '', st = p => Number(p.stock ?? p.quantity ?? 0) || 0;
  const list = k.length < 2 ? [] : (all || []).filter(p => `${no(p)}${nm(p)}`.toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/g, '').includes(k)).sort((a, b) => (st(b) > 0) - (st(a) > 0)).slice(0, 12);
  const add = p => {
    const hsn = p.hsnCode || 'NA';
    if (!parts.some(x => x.partId === p._id)) set([...parts, { partId: p._id, partNo: no(p), description: nm(p), hsnCode: hsn, mrp: Number(p.mrp) || 0, unitPrice: Number(p.unitPrice || p.price || p.salePrice) || 0, quantity: 1, discount: 5, gstRate: hsn === 'NA' ? 0 : p.gstRate !== undefined ? Number(p.gstRate) : 18, stock: st(p) }]);
    setQ('');
  };
  const qty = (i, d) => set(parts.map((p, j) => (j === i ? { ...p, quantity: Math.max(1, p.quantity + d) } : p)));
  const sq = { ...btn('#fff', C.ink, C.line), padding: '4px 11px', fontSize: 16 };
  return (
    <div style={{ marginBottom: 10 }}>
      {parts.map((p, i) => (
        <div key={p.partId} style={{ display: 'flex', alignItems: 'center', gap: 7, borderBottom: `1px dashed ${C.line}`, padding: '7px 0', fontSize: 13.5 }}>
          <span style={{ flex: 1, minWidth: 0 }}><b>{p.description || p.partNo}</b><div style={{ fontSize: 12, color: p.quantity > p.stock ? '#b91c1c' : C.sub }}>{p.partNo} · stock {p.stock}{p.quantity > p.stock ? ' — कम है' : ''}</div></span>
          <button type="button" aria-label="कम करें" onClick={() => qty(i, -1)} style={sq}>−</button><b>{p.quantity}</b><button type="button" aria-label="बढ़ाएँ" onClick={() => qty(i, 1)} style={sq}>+</button>
          <b style={{ minWidth: 58, textAlign: 'right' }}>{rs(lineTotal(p))}</b><button type="button" aria-label="हटाएँ" onClick={() => set(parts.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', color: C.sub, cursor: 'pointer', padding: 6 }}>✕</button>
        </div>
      ))}
      {!open ? <button type="button" onClick={start} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginTop: 6 }}>🔩 पार्ट जोड़ें</button> : (
        <div style={{ marginTop: 6 }}>
          <input value={q} onChange={e => setQ(e.target.value)} autoFocus placeholder={all ? '🔍 पार्ट का नाम या नंबर' : '⏳ पार्ट्स की सूची आ रही है…'} aria-label="पार्ट खोजें" style={{ ...fld, marginTop: 0 }} />
          {err && <div style={{ color: '#b91c1c', fontSize: 13 }}>⚠️ {err}</div>}
          {list.map(p => <button key={p._id} type="button" onClick={() => add(p)} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, width: '100%', textAlign: 'left', background: '#fff', border: `1px solid ${C.line}`, borderRadius: 9, padding: '8px 10px', marginTop: 5, cursor: 'pointer', color: C.ink, fontSize: 13.5 }}><span><b>{nm(p)}</b> <span style={{ color: C.sub }}>{no(p)}</span></span><span style={{ whiteSpace: 'nowrap', color: st(p) > 0 ? C.green : '#b91c1c', fontWeight: 700 }}>stock {st(p)}</span></button>)}
          {all && k.length >= 2 && !list.length && <div style={{ fontSize: 13, color: C.sub, marginTop: 5 }}>यह पार्ट सूची में नहीं है।</div>}
        </div>
      )}
    </div>
  );
}
