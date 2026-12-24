// ════════════════════════════════════════════════════════════════════════════
// components/ContactBook.jsx — 📇 पूरे ऐप के मोबाइल और ईमेल, अलग-अलग सूची में 🆕   (रिमाइंडर → 📇 नंबर, ईमेल)
// ════════════════════════════════════════════════════════════════════════════
// server: GET /api/msg/contacts (backend utils/contacts.js). एक ग्राहक = एक कार्ड; बिल पर लिखा दूसरा नंबर उसी कार्ड के अंदर, और "किसका है" (नॉमिनी, परिवार, ख़ुद का).
// दूसरा नंबर किसी और के अपने बिल पर भी हो तो वह उसका अपना कार्ड है. संदेश एक ग्राहक को एक ही बार जाता है (मुख्य नंबर पर).
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { nice, carOf, whoSay } from '../utils/msgText';
import { C, btn, card, chip, fld, fmt, Err } from './EntryKit';
import { small, Grid, Stat, BLUE, GOOD, BAD } from './DashKit';
import MsgOne from './MsgOne';
import InviteSheet, { wa } from './InviteSheet';

export const GROUPS = [['sale', '🏍️', 'गाड़ी ली'], ['svc', '🔧', 'सर्विस कराई'], ['quote', '📋', 'Quotation ली'], ['visit', '👤', 'Showroom आए'], ['with', '👫', 'साथ में आए'], ['due', '💳', 'उधारी'], ['nom', '👪', 'नॉमिनी'], ['etc', '📁', 'बुकिंग और बाक़ी']];
const EX = [['open', '🔥', 'पूछा, पर गाड़ी नहीं ली'], ['out', '🛵', 'बाहर की गाड़ी, सर्विस हमारे यहाँ'], ['old', '😴', '6 महीने से नहीं आए'], ['app', '📱', 'ऐप जुड़ा है'], ['two', '❓', 'दूसरा नंबर किसका, पता नहीं']];
const act = { ...btn('#fff', C.ink, C.line), padding: '8px 11px', fontSize: 13.5, textDecoration: 'none' }, half = t => new Date(Date.parse(t) - 180 * 864e5).toISOString().slice(0, 10);
export const inG = (x, g, T) => (g === 'all' ? true : g === 'open' ? ('quote' in x.g || 'visit' in x.g) && !('sale' in x.g) : g === 'out' ? 'svc' in x.g && !('sale' in x.g) : g === 'app' ? !!x.app : g === 'old' ? 'svc' in x.g && x.g.svc < half(T) : g in x.g);
const last = x => Object.values(x.g).filter(Boolean).sort().at(-1) || '';

export default function ContactBook() {
  const nav = useNavigate(), [d, setD] = useState(null), [err, setErr] = useState(''), [g, setG] = useState('all'), [f, setF] = useState(''), [q, setQ] = useState(''), [n, setN] = useState(30), [one, setOne] = useState(null), [app, setApp] = useState(null), [edit, setEdit] = useState(null), [msg, setMsg] = useState('');
  const load = () => apiFetch('/api/msg/contacts').then(x => { setD(x); setErr(''); }).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message));
  useEffect(() => { load(); }, []);
  // 🆕 दूसरे नंबर उनके ग्राहक के साथ जोड़ो: सूची में ग्राहक एक ही बार
  const [L, twos] = useMemo(() => { const all = d?.list || [], has = new Set(all.map(x => x.p)), m = new Map(), l = []; for (const x of all) if (x.two && has.has(x.two)) m.set(x.two, [...(m.get(x.two) || []), x]); else l.push(x); return [l, m]; }, [d]);
  const T = d?.today || '2026-01-01', N = useMemo(() => (d?.list || []).filter(x => 'nom' in x.g), [d]), in2 = (x, k) => (k === 'two' ? (twos.get(x.p) || []).some(y => !y.who) : inG(x, k, T)), cnt = k => (k === 'nom' ? N.length : L.filter(x => in2(x, k)).length), s = q.trim().toLowerCase();
  const rows = useMemo(() => (g === 'nom' ? N : L).filter(x => in2(x, g) && (f === 'mail' ? x.e : f === 'no' ? !x.e : f === 'stop' ? x.stop : true) && (!s || `${x.n} ${x.p} ${x.e} ${x.veh} ${x.reg} ${x.of || ''} ${(twos.get(x.p) || []).map(y => `${y.p} ${y.whoN || ''}`).join(' ')}`.toLowerCase().includes(s))).sort((a, b) => (last(a) < last(b) ? 1 : -1)), [L, N, twos, g, f, s, T]);      // eslint-disable-line react-hooks/exhaustive-deps
  const patch = (p, o) => setD(z => ({ ...z, list: z.list.map(x => (x.p === p ? { ...x, ...o } : x)) }));
  const setWho = async (x, b) => { try { const r = await apiPost('/api/msg/contact', { p: x.p, ...b }); patch(x.p, { who: r.who, whoN: r.whoN, rel: r.rel, whoBy: r.whoBy }); setMsg(b.who ? '✅ लिख लिया' : '✅ हटाया'); return true; } catch (z) { setMsg(`❌ ${z.message}`); return false; } };
  const saveMail = async (x, e) => { try { await apiPost('/api/msg/contact', { p: x.p, email: e }); patch(x.p, { e: e.trim().toLowerCase() }); setEdit(null); setMsg('✅ ईमेल सेव हुआ'); } catch (z) { setMsg(`❌ ${z.message}`); } };
  const stop = async x => { const on = !x.stop; if (!window.confirm(on ? `${nice(x.n)} को अब अपने-आप कोई संदेश न जाए?` : `${nice(x.n)} को फिर से संदेश भेजें?`)) return; try { await apiPost('/api/msg/stop', { p: x.p, on }); patch(x.p, { stop: on ? 1 : 0 }); } catch (z) { setMsg(`❌ ${z.message}`); } };
  const sheet = async () => {                                                                    // ⬇️ मालिक: यही सूची Excel में
    try { const X = await import('xlsx'), w = X.utils.book_new(), row = x => ({ 'नाम': nice(x.n), 'मोबाइल': x.p, 'दूसरा नंबर': (twos.get(x.p) || []).map(y => y.p).join(', '), 'दूसरा किसका': (twos.get(x.p) || []).map(whoSay).join(', '), 'ईमेल': x.e, 'गाड़ी': x.veh, 'गाड़ी नंबर': x.reg, ...(x.of ? { 'ग्राहक': x.of } : {}), 'आख़िरी तारीख़': last(x) });
      for (const [k, , l] of GROUPS) { const r = (k === 'nom' ? N : L).filter(x => k in x.g); if (r.length) X.utils.book_append_sheet(w, X.utils.json_to_sheet(r.map(row)), l.slice(0, 28)); } X.writeFile(w, `VP_Honda_Number_Email_${T.split('-').reverse().join('-')}.xlsx`); setMsg('✅ Excel उतर गई, हर तरह के ग्राहक की अलग sheet में'); } catch (z) { setMsg(`❌ ${z.message}`); }
  };
  if (!d) return <><Err>{err}</Err>{!err && <div style={{ ...card, textAlign: 'center', padding: 30, color: C.sub }}>⏳ हर जगह से नंबर जोड़े जा रहे हैं…</div>}</>;
  const mails = L.filter(x => x.e).length, noNom = d.noNom || [];
  return <>
    {msg && <div role="status" style={{ ...card, marginRight: 56, fontWeight: 800, color: msg.startsWith('❌') ? BAD : GOOD }}>{msg}</div>}
    <div style={{ marginRight: 56 }}><Grid min={86}><Stat l="👥 लोग" v={L.length} sub={`दूसरे नंबर ${[...twos.values()].flat().length}`} tone={BLUE} onClick={() => { setG('all'); setF(''); }} /><Stat l="📧 ईमेल हैं" v={mails} sub={`${L.length - mails} के नहीं`} tone={GOOD} onClick={() => setF(f === 'mail' ? '' : 'mail')} /><Stat l="🚫 मना किया" v={L.filter(x => x.stop).length} onClick={() => setF(f === 'stop' ? '' : 'stop')} /></Grid></div>
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>{[['all', '📇', 'सब'], ...GROUPS, ...EX].map(([k, i, l]) => <button key={k} type="button" aria-pressed={g === k} onClick={() => { setG(k); setN(30); }} style={chip(g === k)}>{i} {l} <b>{k === 'all' ? L.length : cnt(k)}</b></button>)}</div>
    <input value={q} onChange={e => { setQ(e.target.value); setN(30); }} placeholder="🔍 नाम, मोबाइल, ईमेल या गाड़ी" aria-label="सूची में खोजें" style={{ ...fld, marginTop: 0, marginBottom: 8 }} />
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>{[['', 'सब'], ['mail', 'ईमेल है'], ['no', 'ईमेल नहीं']].map(([k, l]) => <button key={k} type="button" aria-pressed={f === k} onClick={() => setF(k)} style={{ ...chip(f === k), padding: '6px 10px' }}>{l}</button>)}{d.owner && <button type="button" onClick={sheet} style={{ ...act, padding: '6px 10px' }}>⬇️ Excel</button>}<span style={small}>{rows.length} लोग</span></div>

    {g === 'nom' && noNom.length > 0 && <Nominees l={noNom} done={(x, p) => { setD(z => ({ ...z, noNom: z.noNom.filter(y => y.id !== x.id) })); setMsg(`✅ ${nice(x.n)} का नंबर ${p} सेव हुआ`); load(); }} />}
    {!rows.length && g !== 'nom' && <div style={{ ...card, textAlign: 'center', padding: 24 }}><b>इसमें कोई नहीं मिला।</b></div>}
    {rows.slice(0, n).map(x => (
      <article key={x.p} style={{ ...card, marginBottom: 8, padding: '10px 12px', opacity: x.stop ? .7 : 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <button type="button" onClick={() => x.to && nav(x.to)} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', textAlign: 'left', color: C.ink, cursor: x.to ? 'pointer' : 'default', minWidth: 0 }}><b style={{ fontSize: 15.5, overflowWrap: 'anywhere' }}>{nice(x.n) || 'नाम नहीं'}</b><div style={small}>{[x.of && `${nice(x.of)} की ओर से नॉमिनी`, carOf(x.veh), x.reg].filter(Boolean).join(' · ')}</div></button>
          <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><b style={{ fontSize: 14 }}>{x.p}</b><div style={small}>{last(x) ? fmt(last(x)) : ''}</div></div>
        </div>
        <div style={{ ...small, margin: '4px 0' }}>{GROUPS.filter(([k]) => k in x.g).map(([k, i, l]) => <span key={k} style={{ marginRight: 8 }}>{i} {l}</span>)}{x.stop ? <b style={{ color: BAD }}>🚫 संदेश बंद</b> : null}</div>
        {(twos.get(x.p) || []).map(y => <Second key={y.p} x={y} main={x} save={setWho} />)}{x.also && <div style={{ ...small, marginBottom: 3 }}>यह नंबर {nice(x.also)} के बिल पर भी दूसरा नंबर है।</div>}{x.withOf && <div style={{ ...small, marginBottom: 3 }}>{nice(x.withOf)} के साथ आए थे</div>}
        {edit === x.p ? <Mail x={x} save={saveMail} close={() => setEdit(null)} /> : x.e ? <div style={{ fontSize: 13.5, overflowWrap: 'anywhere' }}>📧 {x.e}</div> : null}
        <div style={{ display: 'flex', gap: 6, marginTop: 7, flexWrap: 'wrap' }}>
          <a href={`tel:${x.p}`} aria-label={`${nice(x.n)} को फ़ोन करें`} style={{ ...act, color: GOOD }}>📞 Call</a>
          <button type="button" onClick={() => setOne({ who: x, start: { t: x.g.quote !== undefined && x.g.sale === undefined ? 'quote' : x.g.visit !== undefined && x.g.sale === undefined && x.g.svc === undefined ? 'visit' : 'after', v: { d: x.g.svc || '' } } })} style={act}>✉️ संदेश</button>
          <button type="button" onClick={() => setApp(x)} aria-label={`${nice(x.n)} को ऐप का link भेजें`} style={{ ...act, ...(x.app ? { color: GOOD } : {}) }}>📱 {x.app ? 'ऐप ✓' : 'ऐप'}</button>{edit !== x.p && (!x.e || d.owner) && <button type="button" onClick={() => setEdit(x.p)} aria-label={`${nice(x.n)} का ईमेल भरें`} style={act}>{x.e ? '✏️' : '📧 ईमेल'}</button>}
          {(!x.stop || d.owner) && <button type="button" onClick={() => stop(x)} aria-label={x.stop ? 'संदेश फिर चालू करें' : 'इन्हें संदेश न भेजें'} style={{ ...act, color: C.sub }}>{x.stop ? '✅ चालू करें' : '🚫'}</button>}
        </div>
      </article>))}
    {rows.length > n && <button type="button" onClick={() => setN(n + 60)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', padding: 13 }}>और दिखाएँ ({rows.length - n} बाक़ी)</button>}
    {d.bad.length > 0 && <details style={{ ...card, marginTop: 10 }}><summary style={{ cursor: 'pointer', fontWeight: 800 }}>⚠️ {d.bad.length} नंबर ग़लत लिखे हैं</summary><div style={{ ...small, margin: '4px 0' }}>ये मोबाइल 10 अंकों के नहीं हैं या 6 से 9 से शुरू नहीं होते, इसलिए इन पर कुछ नहीं जा सकता।</div>{d.bad.map((x, i) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, borderTop: `1px solid ${C.line}`, padding: '7px 0', fontSize: 13.5 }}><button type="button" onClick={() => x.to && nav(x.to)} style={{ background: 'none', border: 'none', padding: 0, color: x.to ? C.blue : C.ink, font: 'inherit', fontWeight: 700, textAlign: 'left' }}>{nice(x.n)}</button><span>{x.v}</span></div>)}</details>}
    {app && <InviteSheet p={app.p} n={nice(app.n)} close={() => setApp(null)} />}
    {one && <MsgOne who={one.who} start={one.start} close={() => setOne(null)} done={() => {}} />}
  </>;
}
const REL = ['पत्नी', 'पति', 'पिता', 'माँ', 'बेटा', 'बेटी', 'भाई', 'बहन', 'दोस्त'], WHO = [['self', 'ख़ुद का'], ['nom', 'नॉमिनी का'], ['fam', 'परिवार'], ['other', 'कोई और'], ['bad', 'ग़लत नंबर']];
/** 🆕 बिल पर लिखा दूसरा नंबर: किसका है, और न पता हो तो पूछने का आसान रास्ता */
function Second({ x, main, save }) {
  const [open, setOpen] = useState(false), [f, setF] = useState({ who: x.who || '', name: x.whoN || '', rel: x.rel || '' }), who = nice(main.n);
  const ask = `नमस्ते जी 🙏\n\nV P HONDA, भोपाल से। यह नंबर हमारे ग्राहक ${who} जी के बिल पर दूसरे नंबर में लिखा है।\n\nकृपया बताएँ यह नंबर किसका है और ${who} जी आपके कौन हैं, ताकि हम ग़लत आदमी को फ़ोन न करें।`;
  return <div style={{ background: C.soft, border: `1px solid ${C.line}`, borderRadius: 10, padding: '7px 10px', margin: '5px 0' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}><span style={{ fontSize: 13.5, minWidth: 0 }}>दूसरा नंबर <b>{x.p}</b><span style={{ display: 'block', fontWeight: 800, color: x.who === 'bad' ? BAD : x.who ? GOOD : '#b45309', overflowWrap: 'anywhere' }}>{x.who ? whoSay(x) : '❓ किसका है, पता नहीं'}{x.ok ? ' ✓' : ''}</span>{x.whoBy && <span style={small}>{x.whoBy}</span>}</span><span style={{ display: 'flex', gap: 5, flexShrink: 0 }}><a href={`tel:${x.p}`} aria-label={`दूसरे नंबर ${x.p} पर फ़ोन करें`} style={{ ...act, padding: '7px 10px', color: GOOD }}>📞</a><button type="button" aria-expanded={open} onClick={() => setOpen(!open)} style={{ ...act, padding: '7px 10px' }}>{x.who ? '✏️' : 'किसका है?'}</button></span></div>
    {open && <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 7, paddingTop: 7 }}><a href={wa(x.p, ask)} target="_blank" rel="noreferrer" style={{ ...act, display: 'inline-block', color: '#128C7E', marginBottom: 8 }}>💬 WhatsApp पर पूछें</a><div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>{WHO.map(([k, l]) => <button key={k} type="button" aria-pressed={f.who === k} onClick={() => setF({ ...f, who: k })} style={{ ...chip(f.who === k), padding: '7px 10px' }}>{l}</button>)}</div>
      {['fam', 'other'].includes(f.who) && <><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="उनका नाम" aria-label="उनका नाम" style={{ ...fld, marginTop: 7 }} />{f.who === 'fam' && <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 6 }}>{REL.map(r => <button key={r} type="button" aria-pressed={f.rel === r} onClick={() => setF({ ...f, rel: f.rel === r ? '' : r })} style={{ ...chip(f.rel === r), padding: '6px 9px', fontSize: 12.5 }}>{r}</button>)}</div>}</>}{f.who === 'nom' && <div style={{ ...small, marginTop: 6 }}>नॉमिनी का नाम बिक्री के record से अपने-आप आएगा, और उनके मोबाइल में यही नंबर भर जाएगा।</div>}
      <button type="button" disabled={!f.who} onClick={async () => { if (await save(x, f)) setOpen(false); }} style={{ ...btn(f.who ? C.green : '#94a3b8'), marginTop: 8 }}>सेव करें</button></div>}
  </div>;
}
function Mail({ x, save, close }) {
  const [v, setV] = useState(x.e || '');
  return <div style={{ display: 'flex', gap: 6, marginTop: 4 }}><input type="email" inputMode="email" autoCapitalize="none" autoFocus value={v} onChange={e => setV(e.target.value.trim())} aria-label={`${nice(x.n)} का ईमेल`} placeholder="ram@gmail.com" style={{ ...fld, marginTop: 0, flex: 1, minWidth: 0 }} /><button type="button" disabled={!v && !x.e} onClick={() => save(x, v)} style={btn(C.green)}>✅</button><button type="button" onClick={close} aria-label="रहने दें" style={act}>✕</button></div>;
}
/** नॉमिनी जिनका मोबाइल नहीं भरा */
function Nominees({ l, done }) {
  const [n, setN] = useState(8), [v, setV] = useState({}), [err, setErr] = useState('');
  const save = async x => { setErr(''); try { const r = await apiPost('/api/msg/contact', { id: x.id, nomPhone: v[x.id] }); done(x, r.nomPhone); } catch (e) { setErr(e.message); } };
  return <section style={card}><b style={{ fontSize: 15 }}>👪 {l.length} नॉमिनी का मोबाइल नहीं है</b><div style={{ ...small, marginBottom: 6 }}>नंबर भरते ही जन्मदिन की बधाई सीधे उन्हीं को जाएगी। नई बिक्री के फ़ॉर्म में भी अब यह खाना है।</div><Err>{err}</Err>
    {l.slice(0, n).map(x => <div key={x.id} style={{ borderTop: `1px solid ${C.line}`, padding: '8px 0', display: 'flex', gap: 8, alignItems: 'center' }}><div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{nice(x.n)}</b><div style={small}>{[x.rel, nice(x.of)].filter(Boolean).join(' · ')}</div></div><input type="tel" inputMode="numeric" maxLength={10} value={v[x.id] || ''} onChange={e => setV({ ...v, [x.id]: e.target.value.replace(/\D/g, '') })} aria-label={`${nice(x.n)} का मोबाइल`} placeholder="मोबाइल" style={{ ...fld, marginTop: 0, width: 126 }} /><button type="button" disabled={(v[x.id] || '').length !== 10} onClick={() => save(x)} aria-label={`${nice(x.n)} का नंबर सेव करें`} style={btn((v[x.id] || '').length === 10 ? C.green : '#94a3b8')}>✅</button></div>)}
    {l.length > n && <button type="button" onClick={() => setN(n + 20)} style={{ ...act, width: '100%', marginTop: 6 }}>और दिखाएँ ({l.length - n})</button>}</section>;
}
