// ════════════════════════════════════════════════════════════════════════════
// CalendarView.jsx — 📅 Calendar (route: /calendar)
// ════════════════════════════════════════════════════════════════════════════
// 🆕 पहले इसमें सिर्फ़ वही दिखता था जो कोई हाथ से "➕ Add" करे, इसलिए ख़ाली पड़ा था. अब ऐप का सारा काम अपने-आप आता है:
//    होने वाले: सर्विस, बीमा, RTO, पैसे, call, काम, बुकिंग, Pickup/Drop, छुट्टी, वर्कशॉप की गाड़ी
//    हो चुके:   बिक्री, हुई सर्विस, मिला पैसा
// server: GET /api/home/calendar?m=YYYY-MM (utils/pageData.js). बुकिंग यहीं से जुड़ती है (trackingStore 'appointments').
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../utils/apiConfig';
import { isOwner } from '../utils/owner';
import { saveOne, updateOne, deleteOne } from '../utils/trackingStore';
import { Page, topBtn, Err, F, grid2, today } from '../components/EntryKit';
import { C, btn, card, chip, fmt, small, monL, tel, money, GOOD, BAD } from '../components/DashKit';
import BottomSheet from '../components/BottomSheet';

// [चिह्न, नाम, रंग, हो चुका?]
const K = { svc: ['🔧', 'सर्विस बाक़ी', '#c2410c'], ins: ['🛡️', 'बीमा ख़त्म', '#1d4ed8'], rto: ['🚗', 'RTO / बीमा कराना', '#7c3aed'], pay: ['💳', 'पैसा लेना', '#b91c1c'], call: ['📞', 'Call', '#0369a1'], task: ['📌', 'काम', '#6d28d9'], book: ['📅', 'बुकिंग', '#0f766e'], pick: ['🛵', 'Pickup / Drop', '#a16207'], job: ['🎫', 'वर्कशॉप', '#7c2d12'], leave: ['🏖️', 'छुट्टी', '#475569'], bday: ['🎂', 'जन्मदिन', '#db2777'],
  sale: ['🏍️', 'बिक्री', '#15803d', 1], svcd: ['✅', 'सर्विस हुई', '#0f766e', 1], got: ['💵', 'पैसा मिला', '#15803d', 1] };
const ORDER = Object.keys(K), DAYS = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'], LONG = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
const shift = (m, n) => { const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1)); return d.toISOString().slice(0, 7); }, dow = d => new Date(`${d}T00:00:00Z`).getUTCDay();
const FOOT = '\n\n📍 V P HONDA, नरसिंहगढ़ रोड, परवलिया सड़क, भोपाल\n📞 9713394738';

export default function CalendarView() {
  const nav = useNavigate(), [sp] = useSearchParams(), T = today(), owner = isOwner(), [m, setM] = useState(/^\d{4}-\d\d$/.test(sp.get('m') || '') ? sp.get('m') : T.slice(0, 7));
  const [d, setD] = useState(null), [err, setErr] = useState(''), [day, setDay] = useState(T), [off, setOff] = useState([]), [done, setDone] = useState(false), [add, setAdd] = useState(false), [more, setMore] = useState(false), [msg, setMsg] = useState('');
  const load = useCallback(() => apiFetch(`/api/home/calendar?m=${m}`).then(x => { setD(x); setErr(''); }).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)), [m]);
  useEffect(() => { load(); }, [load]);
  const go = n => { const x = n === 0 ? T.slice(0, 7) : shift(m, n); setM(x); setDay(x === T.slice(0, 7) ? T : `${x}-01`); setMore(false); };
  const see = e => !off.includes(e.k) && (done ? K[e.k]?.[3] : !K[e.k]?.[3]), list = useMemo(() => (d?.month === m ? d.days[day] || [] : []), [d, m, day]);
  const show = list.filter(see).sort((a, b) => (a.off || 0) - (b.off || 0) || ORDER.indexOf(a.k) - ORDER.indexOf(b.k) || String(a.time || '').localeCompare(b.time || '')), n = Number(new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate()), pad = dow(`${m}-01`), cells = [...Array(pad).fill(null), ...Array.from({ length: n }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`)];
  const kinds = ORDER.filter(k => (d?.month === m ? d.count[k] : 0) && !!K[k][3] === done), ready = d?.month === m;
  const book = async (fn, t) => { setMsg(''); try { await fn(); setMsg(t); await load(); } catch (e) { setMsg('❌ ' + e.message); } };
  const act = { ...btn('#fff', C.ink, C.line), padding: '7px 10px', fontSize: 13 };

  return (
    <Page icon="📅" title="Calendar" sub="किस दिन क्या करना है, और किस दिन क्या हुआ" color="#0f766e"
      right={<><button type="button" onClick={() => setAdd(true)} style={{ ...topBtn, background: '#16a34a' }}>➕ बुकिंग</button><button type="button" onClick={() => nav('/reminders')} style={topBtn}>🔔 रिमाइंडर</button></>}>
      <Err>{err}</Err>
      <div style={{ display: 'flex', gap: 6, marginBottom: 8, marginRight: 56 }}>{[[false, '⏭️ क्या करना है'], [true, '✅ क्या हुआ']].map(([k, l]) => <button key={l} type="button" aria-pressed={done === k} onClick={() => { setDone(k); setOff([]); }} style={{ ...chip(done === k), flex: 1 }}>{l}</button>)}</div>
      <section style={{ ...card, padding: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <button type="button" onClick={() => go(-1)} aria-label="पिछला महीना" style={act}>◀</button><b style={{ flex: 1, textAlign: 'center', fontSize: 16.5 }}>{monL(m)}{!ready && !err ? ' ⏳' : ''}</b>
          {m !== T.slice(0, 7) && <button type="button" onClick={() => go(0)} style={act}>आज</button>}<button type="button" onClick={() => go(1)} aria-label="अगला महीना" style={act}>▶</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', gap: 3 }}>
          {DAYS.map((x, i) => <div key={x} style={{ textAlign: 'center', fontSize: 11.5, fontWeight: 800, color: i ? C.sub : BAD }}>{x}</div>)}
          {cells.map((x, i) => { if (!x) return <span key={`p${i}`} />; const ev = ready ? (d.days[x] || []).filter(e => see(e) && !e.off) : [], by = {}; ev.forEach(e => { by[e.k] = (by[e.k] || 0) + 1; }); const ks = ORDER.filter(k => by[k]), on = x === day; return (
            <button key={x} type="button" aria-pressed={on} aria-label={`${fmt(x)}: ${ks.map(k => `${by[k]} ${K[k][1]}`).join(', ') || 'कुछ नहीं'}`} onClick={() => { setDay(x); setMore(false); }}
              style={{ minHeight: 58, padding: '3px 2px', borderRadius: 8, border: on ? `2px solid ${C.ink}` : x === T ? '2px solid #0f766e' : `1px solid ${C.line}`, background: x === T ? '#f0fdfa' : '#fff', cursor: 'pointer', font: 'inherit', color: C.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, minWidth: 0 }}>
              <span style={{ fontSize: 13, fontWeight: x === T || on ? 900 : 700, color: dow(x) ? C.ink : BAD }}>{+x.slice(8)}</span>
              {ks.length > 0 && <><span style={{ fontSize: 13, fontWeight: 900, lineHeight: 1 }}>{ev.length}</span><span style={{ display: 'flex', gap: 2, flexWrap: 'wrap', justifyContent: 'center' }}>{ks.slice(0, 5).map(k => <i key={k} style={{ width: 7, height: 7, borderRadius: '50%', background: K[k][2] }} />)}</span></>}
            </button>); })}
        </div>
        {kinds.length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 9 }}>{kinds.map(k => { const h = off.includes(k); return <button key={k} type="button" aria-pressed={!h} onClick={() => setOff(h ? off.filter(z => z !== k) : [...off, k])} title={h ? 'दिखाएँ' : 'छिपाएँ'} style={{ ...btn('#fff', h ? '#94a3b8' : C.ink, C.line), padding: '5px 8px', fontSize: 12.5, textDecoration: h ? 'line-through' : 'none' }}><i style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: h ? '#cbd5e1' : K[k][2], marginRight: 5 }} />{K[k][1]} {d.count[k]}</button>; })}</div>}
        {ready && !kinds.length && <div style={{ ...small, textAlign: 'center', marginTop: 8 }}>इस महीने {done ? 'कुछ दर्ज नहीं हुआ' : 'कोई काम तय नहीं'}।</div>}
      </section>
      {msg && <div role="status" style={{ fontWeight: 800, marginBottom: 8, color: msg.startsWith('❌') ? BAD : GOOD }}>{msg}</div>}

      <section style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', marginBottom: 4 }}><b style={{ fontSize: 16 }}>{day === T ? 'आज, ' : ''}{+day.slice(8)} {monL(day).split(' ')[0]}, {LONG[dow(day)]}</b><span style={{ ...small, whiteSpace: 'nowrap' }}>{show.length || 'कुछ नहीं'}</span></div>
        {ready && !show.length && <div style={{ ...small, fontSize: 13.5, padding: '8px 0' }}>{done ? 'इस दिन कुछ दर्ज नहीं हुआ।' : 'इस दिन कोई काम तय नहीं।'} {!done && <button type="button" onClick={() => setAdd(true)} style={{ ...act, marginLeft: 4 }}>➕ बुकिंग जोड़ें</button>}</div>}
        {show.slice(0, more ? 500 : 15).map((e, i) => { const p = tel(e.ph), [ic, , c] = K[e.k]; return (
          <div key={e.k + (e.id || '') + i} style={{ borderTop: `1px solid ${C.line}`, padding: '8px 0', display: 'flex', gap: 9, alignItems: 'flex-start', opacity: e.off ? .5 : 1 }}>
            <span style={{ width: 4, alignSelf: 'stretch', borderRadius: 3, background: c, flexShrink: 0 }} />
            <div role={e.to ? 'button' : undefined} tabIndex={e.to ? 0 : undefined} onClick={e.to ? () => nav(e.to) : undefined} onKeyDown={e.to ? z => z.key === 'Enter' && nav(e.to) : undefined} style={{ flex: 1, minWidth: 0, cursor: e.to ? 'pointer' : 'default' }}>
              <b style={{ fontSize: 14.5, overflowWrap: 'anywhere', textDecoration: e.off ? 'line-through' : 'none' }}>{ic} {e.t || '—'}</b>{e.amt > 0 && <b style={{ color: K[e.k][3] ? GOOD : BAD }}> · {money(e.amt)}</b>}
              <div style={small}>{e.s}{e.off ? ' · रद्द' : e.done && e.k === 'book' ? ' · हो गया ✅' : ''}</div>
              {e.k === 'book' && !e.off && !e.done && <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                <button type="button" onClick={z => { z.stopPropagation(); book(() => updateOne('appointments', e.id, { status: 'done' }), '✅ बुकिंग पूरी'); }} style={{ ...act, padding: '5px 9px' }}>✅ हो गया</button><button type="button" onClick={z => { z.stopPropagation(); if (window.confirm(`${e.t} की बुकिंग रद्द करें?`)) book(() => updateOne('appointments', e.id, { status: 'cancelled' }), 'बुकिंग रद्द हुई'); }} style={{ ...act, padding: '5px 9px' }}>✖️ रद्द</button>
                {owner && <button type="button" aria-label={`${e.t} की बुकिंग हटाएँ`} onClick={z => { z.stopPropagation(); if (window.confirm('हमेशा के लिए हटाएँ?')) book(() => deleteOne('appointments', e.id), '🗑️ हट गई'); }} style={{ ...act, padding: '5px 9px', color: BAD }}>🗑️</button>}</div>}
            </div>
            {p && <span style={{ display: 'flex', gap: 5, flexShrink: 0 }}><a href={`tel:${p}`} aria-label={`${e.t} को फ़ोन करें`} style={{ ...act, textDecoration: 'none' }}>📞</a>{e.k === 'bday' && <a href={`https://wa.me/91${p}?text=${encodeURIComponent(`🎂 जन्मदिन की बहुत-बहुत शुभकामनाएँ ${e.t} जी!\n\nV P HONDA परिवार की ओर से आपको ढेर सारी ख़ुशियाँ और सुरक्षित सफ़र की कामना 🙏${FOOT}`)}`} target="_blank" rel="noreferrer" aria-label={`${e.t} को जन्मदिन का WhatsApp`} style={{ ...act, textDecoration: 'none' }}>💬</a>}{e.k === 'book' && !e.off && <a href={`https://wa.me/91${p}?text=${encodeURIComponent(`नमस्ते ${e.t} जी 🙏\n\nV P HONDA में ${fmt(e.d)}${e.time ? `, ${e.time} बजे` : ''} आपका समय तय है।\nदेर हो या दिन बदलना हो तो बता दें।${FOOT}`)}`} target="_blank" rel="noreferrer" aria-label={`${e.t} को WhatsApp`} style={{ ...act, textDecoration: 'none' }}>💬</a>}</span>}
          </div>); })}
        {show.length > 15 && !more && <button type="button" onClick={() => setMore(true)} style={{ ...act, width: '100%', padding: 11 }}>और दिखाएँ ({show.length - 15} बाक़ी)</button>}
      </section>
      {add && <Book day={day < T ? T : day} close={() => setAdd(false)} done={async t => { setAdd(false); setMsg(t); await load(); }} />}
    </Page>
  );
}

function Book({ day, close, done }) {
  const [f, setF] = useState({ title: '', customerName: '', customerPhone: '', type: 'Service', date: day, time: '10:00', notes: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false), S = k => v => setF(x => ({ ...x, [k]: v }));
  const TY = { Service: 'सर्विस', Delivery: 'गाड़ी देनी है', 'Test Drive': 'Test Drive', 'Follow-up': 'बात करनी है', Other: 'दूसरा काम' };
  const save = async () => {
    if (!f.customerName.trim() && !f.title.trim()) return setErr('ग्राहक का नाम या काम लिखें।');
    if (f.customerPhone && f.customerPhone.replace(/\D/g, '').length !== 10) return setErr('मोबाइल 10 अंकों का भरें।');
    if (!f.date) return setErr('तारीख़ भरें।');
    setBusy(true); setErr('');
    try { const r = await saveOne('appointments', { ...f, title: f.title.trim() || TY[f.type], status: 'scheduled', createdAt: new Date().toISOString() }); if (!r.saved && !r.queued) throw new Error('सेव नहीं हुआ, फिर कोशिश करें।'); await done(r.queued ? '📶 internet आते ही बुकिंग सेव हो जाएगी।' : `✅ ${fmt(f.date)} की बुकिंग जुड़ गई।`); } catch (e) { setErr(e.message); setBusy(false); }
    return undefined;
  };
  return (
    <BottomSheet title="➕ नई बुकिंग" close={close}>
      <div style={grid2}><F l="तारीख़" need type="date" min={today()} v={f.date} set={S('date')} /><F l="समय" type="time" v={f.time} set={S('time')} /></div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>{Object.entries(TY).map(([k, l]) => <button key={k} type="button" aria-pressed={f.type === k} onClick={() => S('type')(k)} style={{ ...chip(f.type === k), padding: '7px 10px' }}>{l}</button>)}</div>
      <F l="ग्राहक का नाम" v={f.customerName} set={S('customerName')} /><F l="मोबाइल" type="tel" inputMode="numeric" maxLength={10} v={f.customerPhone} set={v => S('customerPhone')(v.replace(/\D/g, ''))} />
      <F l="काम" placeholder="जैसे तीसरी सर्विस" v={f.title} set={S('title')} /><F l="और कुछ" v={f.notes} set={S('notes')} />
      <Err>{err}</Err>
      <button type="button" onClick={save} disabled={busy} style={{ ...btn(C.green), width: '100%', padding: 13, fontSize: 16 }}>{busy ? '⏳…' : '✅ बुकिंग सेव करें'}</button>
    </BottomSheet>
  );
}
