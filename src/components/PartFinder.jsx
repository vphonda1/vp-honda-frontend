// ════════════════════════════════════════════════════════════════════════════
// components/PartFinder.jsx — 🏍️ गाड़ी की तस्वीर पर दबाओ, part code मिले 🆕      (Parts इन्वेंटरी → 🏍️ तस्वीर से code, /parts?tab=photo   &model= &ch= &q=)
// ════════════════════════════════════════════════════════════════════════════
// 1) गाड़ी: मॉडल चुनो, या नाम / मोबाइल / गाड़ी नंबर डालो. chassis के अक्षर (JK15, JK36) से पुरानी और नई Activa अलग-अलग.
// 2) तस्वीर पर हिस्सा दबाओ → उस हिस्से के parts, जो इसी गाड़ी में लग चुके हैं वे ऊपर. जो दूसरी गाड़ी के हैं वे अलग, लाल चेतावनी के साथ.
// 3) जो यहाँ नहीं है उसे एक बार बाहर से ढूँढकर "Part No जोड़ें": अगली बार यहीं मिलेगा.
// 4) 📷 अपनी फ़ोटो: गाड़ी की असली फ़ोटो पर निशान लगाओ, निशान दबाते ही code.
// ⚠️ Honda की catalogue की तस्वीरें इसमें नहीं हैं: वे Honda की हैं और बिना इजाज़त कहीं और नहीं डाल सकते. बाहर वाले link नीचे दिए हैं.
// जानकारी: आपके अपने bill और stock से (backend utils/partFit.js).
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiFetch, apiPost, apiDelete } from '../utils/apiConfig';
import { openForm } from '../utils/formDock';
import { can } from '../utils/perms';
import { nice } from '../utils/msgText';
import { C, btn, card, chip, fld, rs, Err, F, CopyBtn, linkBtn } from './EntryKit';
import { small, GOOD, BAD } from './DashKit';
import BikeArt from './BikeArt';
import BottomSheet from './BottomSheet';
import ItemPick from './ItemPick';

const ORDER = ['handle', 'light', 'front', 'fork', 'fwheel', 'wire', 'seat', 'air', 'spark', 'engine', 'oil', 'drive', 'step', 'exhaust', 'rwheel', 'tail'], act = { ...btn('#fff', C.ink, C.line), padding: '7px 11px', fontSize: 13.5, textDecoration: 'none' };
const EN = { handle: 'handle lever cable mirror', light: 'headlight speedometer', front: 'front body cover', fork: 'front fork', fwheel: 'front brake wheel', wire: 'battery wiring harness lock set', seat: 'seat side cover', air: 'air filter element', spark: 'spark plug fuel injector', engine: 'engine gasket piston', oil: 'oil filter', drive: 'clutch', step: 'side stand foot rest', exhaust: 'silencer muffler', rwheel: 'rear brake shoe wheel', tail: 'tail light rear fender', other: 'accessories' };
const LV = { sure: ['✔ पक्का', GOOD, '#dcfce7'], ok: ['✔ लगता है', GOOD, '#dcfce7'], old: ['⚠ मिला लें', '#92400e', '#fef3c7'], one: ['◐ एक बार लगा', '#92400e', '#fef3c7'], code: ['≈ code से अंदाज़ा', '#1e40af', '#dbeafe'], no: ['✖ इसका नहीं लगता', BAD, '#fee2e2'] };
const yr = d => String(d || '').slice(0, 4), span = t => { const a = yr(t.from), b = yr(t.to); return !a ? '' : a === b ? a : `${a}–${b.slice(2)}`; };
const famGuess = (models, text) => { const t = String(text || '').replace(/एक्टिवा/g, 'ACTIVA').replace(/एसपी/g, 'SP').replace(/शाइन/g, 'SHINE').replace(/लिवो/g, 'LIVO').replace(/डियो/g, 'DIO').replace(/यूनिकॉर्न/g, 'UNICORN').replace(/हॉर्नेट/g, 'HORNET').toUpperCase().replace(/[^A-Z0-9]/g, ''); return !t ? '' : models.find(m => t.includes(m.n.toUpperCase().replace(/[^A-Z0-9]/g, '')))?.f || (/^ACT/.test(t) ? (t.includes('125') ? 'act125' : 'act110') : /^SP/.test(t) ? (t.includes('160') ? 'sp160' : 'sp125') : /^SH/.test(t) ? (t.includes('100') ? 'shine100' : 'shine125') : ''); };
const typeOf = ch => (/^ME?4?([A-Z]{2}\d{2})/.exec(String(ch || '').toUpperCase()) || [])[1] || '';

export default function PartFinder({ owner }) {
  const [sp, setSp] = useSearchParams(), [base, setBase] = useState(null), [f, setF] = useState(''), [t, setT] = useState(''), [d, setD] = useState(null), [z, setZ] = useState(''), [car, setCar] = useState(null), [q, setQ] = useState(''), [err, setErr] = useState(''), [all, setAll] = useState(false), [add, setAdd] = useState(false), list = useRef(null), teach = owner || can('parts', 'service');
  useEffect(() => { apiFetch('/api/inventory/fit').then(x => { setBase(x); const m = sp.get('model'), g = famGuess(x.models, m); if (g) { setF(g); setT(typeOf(sp.get('ch'))); } if (sp.get('q')) setQ(sp.get('q')); if (m || sp.get('ch') || sp.get('q')) setSp({ tab: 'photo' }, { replace: true }); }).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)); }, []);      // eslint-disable-line react-hooks/exhaustive-deps
  const load = useCallback(() => (f ? apiFetch(`/api/inventory/fit?f=${f}&t=${t}`).then(x => { setD(x); setErr(''); }).catch(e => setErr(e.message)) : Promise.resolve()), [f, t]);
  useEffect(() => { load(); window.addEventListener('vp-stock', load); return () => window.removeEventListener('vp-stock', load); }, [load]);
  const choose = (fam, type = '', who = null) => { if (fam !== f) { setD(null); setZ(''); } setF(fam); setT(type); setCar(who); setQ(''); }, pick = k => { setQ(''); setAdd(false); setZ(k); setTimeout(() => list.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60); };
  const parts = d?.f === f ? d.parts : null, at = (p, k) => p.z === k || p.z2 === k, n = useMemo(() => Object.fromEntries([...ORDER, 'other'].map(k => [k, (parts || []).filter(p => at(p, k) && p.lv !== 'no').length])), [parts]);
  if (!base) return <><Err>{err}</Err>{!err && <p style={small}>⏳ आ रहा है…</p>}</>;
  const m = base.models.find(x => x.f === f), s = q.trim().toLowerCase(), flat = x => String(x || '').toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/g, ''), hits = !parts ? [] : s.length > 1 ? parts.filter(p => flat(`${p.code}${p.name}${p.hi}`).includes(flat(s)) || s.split(/\s+/).every(w => flat(`${p.name}${p.hi}${p.code}`).includes(flat(w)))) : z ? parts.filter(p => at(p, z)) : [], good = hits.filter(p => p.lv !== 'no'), wrong = hits.filter(p => p.lv === 'no');
  const demand = p => openForm('demand', new URLSearchParams({ ...(p.id ? { partId: p.id } : {}), code: p.code, name: p.name, model: car?.model || m?.n || '', ...(car ? { cid: car.cid || '', n: car.n, p: car.p, reg: car.reg, ch: car.ch } : {}) }).toString());
  const google = `https://www.google.com/search?q=${encodeURIComponent(`Honda ${m?.n || ''}${t ? ` ${t}` : ''} ${s || EN[z] || ''} part number`)}`, num = k => ORDER.indexOf(k) + 1;
  return <>
    <Err>{err}</Err>
    <section style={card}><b style={{ fontSize: 16 }}>1. कौन सी गाड़ी?</b>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '8px 0' }}>{base.models.slice(0, all ? 99 : 6).map(x => <button key={x.f} type="button" aria-pressed={f === x.f} onClick={() => choose(x.f)} style={{ ...chip(f === x.f), padding: '9px 12px', fontSize: 14 }}>{x.n}</button>)}{base.models.length > 6 && !all && <button type="button" onClick={() => setAll(true)} style={{ ...chip(false), padding: '9px 12px' }}>और…</button>}</div>
      <CarFind pick={x => { const g = x.f || famGuess(base.models, x.model); if (!g) return setErr(`"${x.model || 'यह गाड़ी'}" का मॉडल नहीं पहचाना, ऊपर से चुनें।`); setErr(''); return choose(g, x.t || '', x); }} />
      {car && <div role="status" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: '8px 11px', fontSize: 14, marginTop: 8 }}><b>{nice(car.n)}</b> की {car.model}{car.reg && ` · ${car.reg}`}{car.t ? <> · chassis में <b>{car.t}</b></> : ' · chassis दर्ज नहीं, इसलिए नीचे से चुनें'}</div>}
      {m?.types.length > 1 && <><div style={{ fontSize: 13, fontWeight: 800, margin: '10px 0 5px' }}>पुरानी या नई? <span style={{ ...small, fontWeight: 500 }}>chassis नंबर में ME4 के बाद के 4 अक्षर देखें</span></div><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button type="button" aria-pressed={!t} onClick={() => choose(f, '', null)} style={chip(!t)}>सब</button>{m.types.map(x => <button key={x.t} type="button" aria-pressed={t === x.t} onClick={() => choose(f, x.t, car?.t === x.t ? car : null)} style={{ ...chip(t === x.t), textAlign: 'left' }}><b>{x.t}</b> <span style={{ fontWeight: 500 }}>{[span(x), x.obd].filter(Boolean).join(' · ')}</span></button>)}</div></>}
    </section>
    {!f && <p style={{ ...small, textAlign: 'center' }}>ऊपर गाड़ी चुनें, तस्वीर खुल जाएगी।</p>}
    {f && !parts && !err && <p style={small}>⏳ {m?.n} के parts आ रहे हैं…</p>}
    {parts && <>
      <section style={{ ...card, padding: '12px 8px 8px' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '0 6px' }}><b style={{ fontSize: 16 }}>2. हिस्से पर दबाएँ</b><span style={small}>{d.name}{d.t && ` · ${d.t}`}</span></div>
        <div style={{ maxWidth: 520, margin: '0 auto' }}><BikeArt kind={d.kind} zones={ORDER} n={n} on={s.length > 1 ? '' : z} pick={pick} names={d.zones} /></div>
        <p style={{ ...small, margin: '2px 6px 8px' }}>🔴 जिसके parts हमारे पास दर्ज हैं · ⚪ जिसके अभी नहीं</p>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder={`🔎 या लिखें: belt, शीशा, 17210…`} aria-label={`${d.name} में part खोजें`} style={{ ...fld, marginTop: 0 }} />
        <details style={{ padding: '8px 6px 0' }}><summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 13.5 }}>हिस्सों के नाम</summary><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 4, marginTop: 6 }}>{[...ORDER, 'other'].map(k => <button key={k} type="button" onClick={() => pick(k)} style={{ background: z === k ? C.ink : 'none', color: z === k ? '#fff' : C.ink, border: `1px solid ${C.line}`, borderRadius: 8, padding: '8px 9px', textAlign: 'left', fontSize: 13.5, cursor: 'pointer' }}>{num(k) ? <b>{num(k)}. </b> : ''}{d.zones[k]} <span style={{ opacity: .7 }}>({n[k]})</span></button>)}</div></details></section>

      <div ref={list} style={{ scrollMarginTop: 70 }}>{(z || s.length > 1) && <section style={card}>
        <b style={{ fontSize: 17 }}>{s.length > 1 ? `"${q.trim()}"` : `${num(z) ? `${num(z)}. ` : ''}${d.zones[z]}`}</b>
        {!good.length && <p style={{ fontSize: 14, lineHeight: 1.5 }}>{s.length > 1 ? 'इस गाड़ी में यह part अभी हमारे पास दर्ज नहीं।' : 'इस हिस्से का कोई part अभी हमारे bill या stock में नहीं आया।'} नीचे Google से ढूँढकर एक बार जोड़ दें, अगली बार यहीं मिलेगा।</p>}
        {good.map(p => <Part key={p.id || p.code} p={p} t={d.t} fam={d} teach={teach} demand={demand} load={load} zone={z} />)}
        {wrong.length > 0 && <details style={{ marginTop: 8 }}><summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 13.5, color: BAD }}>✖ दूसरी गाड़ी के ({wrong.length}), ग़लती से न मँगा लें</summary>{wrong.map(p => <Part key={p.id || p.code} p={p} t={d.t} fam={d} teach={teach} demand={demand} load={load} zone={z} />)}</details>}
        <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 10, paddingTop: 10, display: 'flex', gap: 6, flexWrap: 'wrap' }}>{teach && <button type="button" onClick={() => setAdd(!add)} style={{ ...btn(C.navy), padding: '9px 12px' }}>➕ Part No जोड़ें</button>}<a href={google} target="_blank" rel="noreferrer" style={{ ...act, padding: '9px 12px' }}>🔎 Google पर खोजें</a></div>
        {add && <AddPart f={f} z={z || 'other'} name={d.name} done={() => { setAdd(false); load(); }} />}
      </section>}</div>
      <Photos f={f} name={d.name} teach={teach} owner={owner} demand={demand} parts={parts} />
      <Outside f={f} />
    </>}
  </>;
}

function CarFind({ pick }) {
  const [q, setQ] = useState(''), [l, setL] = useState([]), [wait, setWait] = useState(false), k = q.trim();
  useEffect(() => { if (k.length < 3) { setL([]); return undefined; } let live = true; setWait(true); const t = setTimeout(() => apiFetch(`/api/demand/who?q=${encodeURIComponent(k)}`).then(x => live && setL(x)).catch(() => live && setL([])).finally(() => live && setWait(false)), 300); return () => { live = false; clearTimeout(t); }; }, [k]);
  return <><input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 या ग्राहक का नाम, मोबाइल, गाड़ी नंबर" aria-label="गाड़ी खोजें" style={{ ...fld, marginTop: 0 }} />{l.slice(0, 6).map((x, i) => <button key={x.cid || i} type="button" onClick={() => { setQ(''); setL([]); pick(x); }} style={{ display: 'block', width: '100%', textAlign: 'left', background: '#fff', border: `1px solid ${C.line}`, borderRadius: 9, padding: '9px 11px', marginTop: 5, cursor: 'pointer', color: C.ink, font: 'inherit' }}><b>{nice(x.n)}</b><span style={{ ...small, display: 'block' }}>{[x.model, x.reg, x.t && `chassis ${x.t}`].filter(Boolean).join(' · ')}</span></button>)}{k.length >= 3 && !wait && !l.length && <p style={small}>नहीं मिला। ऊपर से मॉडल चुन लें।</p>}</>;
}
function Part({ p, t, fam, teach, demand, load, zone }) {
  const [more, setMore] = useState(false), [err, setErr] = useState(''), [l, c, bg] = LV[p.lv], mark = async ok => { setErr(''); try { await apiPost('/api/inventory/fit', { f: fam.f, z: zone && zone !== p.z2 ? zone : p.z, partId: p.id, code: p.code, name: p.name, ok }); await load(); setMore(false); } catch (e) { setErr(e.message); } };
  const say = p.lv === 'ok' || p.lv === 'sure' ? (p.n ? `${t && p.nt ? `${t} वाली में ${p.nt} बार, ` : ''}${fam.name} में कुल ${p.n} बार लगा` : p.why) : p.why;
  return <div style={{ borderTop: `1px solid ${C.line}`, padding: '11px 0' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}><b style={{ fontSize: 15.5 }}>{p.hi || p.name}</b><span style={{ background: bg, color: c, borderRadius: 99, padding: '2px 9px', fontSize: 12, fontWeight: 800, whiteSpace: 'nowrap' }}>{l}</span></div>
    <div style={{ fontFamily: 'monospace', fontSize: 18, fontWeight: 800, letterSpacing: .3, margin: '3px 0' }}>{p.code || 'code नहीं है'}</div>
    <div style={{ ...small, lineHeight: 1.5 }}>{p.hi && p.name && p.name !== p.hi && `${p.name} · `}{p.stock === null ? 'stock में कभी नहीं आया' : <b style={{ color: p.stock > 0 ? GOOD : BAD }}>{p.stock > 0 ? `दुकान में ${p.stock}` : 'ख़त्म'}</b>}{p.mrp > 0 && ` · MRP ${rs(p.mrp)}`}<br />{say}</div><Err>{err}</Err>
    <div style={{ display: 'flex', gap: 6, marginTop: 7, flexWrap: 'wrap' }}>{p.code && <span style={{ display: 'flex', flex: '0 1 120px' }}><CopyBtn text={p.code}>📋 code</CopyBtn></span>}<button type="button" onClick={() => demand(p)} style={{ ...btn('#c8102e'), flex: '1 1 130px' }}>📝 डिमांड में डालें</button>{teach && <button type="button" aria-expanded={more} aria-label="सही या ग़लत बताएँ" onClick={() => setMore(!more)} style={act}>⋯</button>}</div>
    {more && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7, alignItems: 'center' }}><span style={small}>{fam.name} में:</span><button type="button" onClick={() => mark(true)} style={{ ...act, color: GOOD }}>✔ यही लगता है</button><button type="button" onClick={() => mark(false)} style={{ ...act, color: BAD }}>✖ इसका नहीं</button>{p.hand && <button type="button" onClick={() => mark(null)} style={act}>↩️ निशान हटाएँ</button>}</div>}
  </div>;
}
function AddPart({ f, z, name, done }) {
  const [items, setItems] = useState(null), [hand, setHand] = useState(null), [err, setErr] = useState(''); useEffect(() => { apiFetch('/api/entry/stock/options?kind=parts').then(o => setItems(o.items)).catch(() => setItems([])); }, []);
  const save = async x => { try { await apiPost('/api/inventory/fit', { f, z, ok: true, ...x }); done(); } catch (e) { setErr(e.message); } };
  return <div style={{ background: C.soft, borderRadius: 10, padding: 10, marginTop: 8 }}><b style={{ fontSize: 14 }}>{name} के इस हिस्से में कौन सा part?</b><Err>{err}</Err>{hand ? <><F l="Part No" need v={hand.code} set={v => setHand({ ...hand, code: v.toUpperCase().trim() })} placeholder="जैसे 33701-K0P-D01" /><F l="नाम" need v={hand.name} set={v => setHand({ ...hand, name: v })} /><button type="button" disabled={hand.code.length < 5 || hand.name.trim().length < 2} onClick={() => save(hand)} style={btn(GOOD)}>✅ जोड़ें</button></> : <div style={{ marginTop: 6 }}><ItemPick items={items} pick={i => save({ partId: i.id, code: i.code, name: i.name })} onNew={q => setHand({ code: /\d{3}/.test(q) ? q.toUpperCase() : '', name: /\d{3}/.test(q) ? '' : q })} /><button type="button" onClick={() => setHand({ code: '', name: '' })} style={linkBtn}>✍️ सूची में नहीं है, code लिखें</button></div>}</div>;
}

// ── 📷 अपनी फ़ोटो ───────────────────────────────────────────────────────────────────
function Photos({ f, name, teach, owner, demand, parts }) {
  const [l, setL] = useState([]), [open, setOpen] = useState(null), [busy, setBusy] = useState(''), [err, setErr] = useState(''), file = useRef(null), load = useCallback(() => apiFetch(`/api/inventory/photos?f=${f}`).then(setL).catch(() => {}), [f]); useEffect(() => { setL([]); load(); }, [load]);
  const up = async e => {
    const x = e.target.files?.[0]; e.target.value = ''; if (!x) return; setErr(''); setBusy('फ़ोटो छोटी हो रही है…');
    try { const { compressImageRobust, uploadToCloudinary } = await import('../utils/docFiles'), s = await compressImageRobust(x, 1400, 0.72), b = await createImageBitmap(s.blob), w = b.width, h = b.height; b.close?.(); setBusy('चढ़ रही है…'); const url = await uploadToCloudinary(s.blob, `gaadi-${f}.jpg`), p = await apiPost('/api/inventory/photo', { f, title: '', url, w, h }); await load(); setOpen(p.id); } catch (z) { setErr(z.message); } setBusy('');
  };
  if (!l.length && !teach) return null; const cur = l.find(p => p.id === open);
  return <section style={card}><b style={{ fontSize: 16 }}>📷 {name} की अपनी फ़ोटो</b><p style={{ ...small, margin: '2px 0 8px', lineHeight: 1.5 }}>गाड़ी या खुले हुए हिस्से की फ़ोटो लें और उस पर निशान लगा दें। अगली बार निशान दबाते ही code मिलेगा।</p><Err>{err}</Err>
    {l.length > 0 && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(130px,1fr))', gap: 8, marginBottom: 8 }}>{l.map(p => <button key={p.id} type="button" onClick={() => setOpen(p.id)} style={{ border: `1px solid ${C.line}`, borderRadius: 10, padding: 0, overflow: 'hidden', background: '#fff', cursor: 'pointer', textAlign: 'left', color: C.ink }}><img src={p.url.replace('/upload/', '/upload/w_300,q_auto/')} alt={p.title || name} loading="lazy" style={{ width: '100%', height: 92, objectFit: 'cover', display: 'block' }} /><span style={{ display: 'block', padding: '6px 8px', fontSize: 13, fontWeight: 700 }}>{p.title || 'फ़ोटो'}<span style={{ ...small, display: 'block', fontWeight: 500 }}>{p.pins.length} निशान</span></span></button>)}</div>}
    {teach && <><input ref={file} type="file" accept="image/*" onChange={up} hidden /><button type="button" disabled={!!busy} onClick={() => file.current.click()} style={{ ...act, padding: '10px 13px' }}>{busy ? `⏳ ${busy}` : '➕ फ़ोटो जोड़ें'}</button></>}
    {cur && <PhotoSheet p={cur} teach={teach} owner={owner} close={() => setOpen(null)} load={load} demand={demand} parts={parts} />}</section>;
}
function PhotoSheet({ p, teach, owner, close, load, demand, parts }) {
  const [on, setOn] = useState(-1), [mark, setMark] = useState(false), [at, setAt] = useState(null), [items, setItems] = useState(null), [hand, setHand] = useState(null), [err, setErr] = useState(''), [title, setTitle] = useState(p.title);
  useEffect(() => { if (mark && !items) apiFetch('/api/entry/stock/options?kind=parts').then(o => setItems(o.items)).catch(() => setItems([])); }, [mark, items]);
  const save = async (pins, t = title) => { setErr(''); try { await apiPost(`/api/inventory/photo/${p.id}/pins`, { pins, title: t }); await load(); return true; } catch (e) { setErr(e.message); return false; } }, tap = e => { if (!mark) return; const b = e.currentTarget.getBoundingClientRect(); setAt({ x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height }); setHand(null); }, put = async x => { if (await save([...p.pins, { ...at, partId: x.partId || '', code: x.code, name: x.name }])) { setOn(p.pins.length); setAt(null); setHand(null); } };
  const cur = p.pins[on], live = cur && parts.find(x => (cur.partId ? x.id === cur.partId : x.code === cur.code)), dot = (x, y, t, sel, go) => <button key={t} type="button" onClick={e => { e.stopPropagation(); go?.(); }} aria-label={`निशान ${t}`} style={{ position: 'absolute', left: `${x * 100}%`, top: `${y * 100}%`, transform: 'translate(-50%,-50%)', width: 34, height: 34, border: 0, background: 'none', padding: 0, cursor: 'pointer' }}><span style={{ display: 'grid', placeItems: 'center', width: 26, height: 26, margin: 4, borderRadius: 99, background: sel ? '#0f172a' : '#c8102e', color: '#fff', border: '2px solid #fff', fontWeight: 800, fontSize: 13, boxShadow: '0 1px 5px rgba(0,0,0,.5)' }}>{t}</span></button>;
  return <BottomSheet wide title={p.title || 'गाड़ी की फ़ोटो'} close={close}><Err>{err}</Err>
    <div onClick={tap} style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#e2e8f0', cursor: mark ? 'crosshair' : 'default' }}><img src={p.url} alt={p.title || 'गाड़ी'} style={{ width: '100%', display: 'block' }} />{p.pins.map((x, i) => dot(x.x, x.y, i + 1, i === on, () => { setOn(i); setAt(null); }))}{at && dot(at.x, at.y, '＋', true)}</div>
    {cur && !at && <div style={{ ...card, marginTop: 10 }}><b style={{ fontSize: 15.5 }}>{live?.hi || cur.name}</b><div style={{ fontFamily: 'monospace', fontSize: 18, fontWeight: 800 }}>{cur.code}</div>{live && <div style={small}>{live.stock > 0 ? `दुकान में ${live.stock}` : 'ख़त्म'}{live.mrp > 0 && ` · MRP ${rs(live.mrp)}`}</div>}<div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}><span style={{ display: 'flex', flex: '0 1 120px' }}><CopyBtn text={cur.code}>📋 code</CopyBtn></span><button type="button" onClick={() => { close(); demand({ id: cur.partId, code: cur.code, name: cur.name }); }} style={{ ...btn('#c8102e'), flex: '1 1 130px' }}>📝 डिमांड में डालें</button>{owner && <button type="button" onClick={async () => { if (await save(p.pins.filter((_, i) => i !== on))) setOn(-1); }} style={{ ...act, color: BAD }}>🗑️ निशान</button>}</div></div>}
    {!cur && !mark && <p style={{ ...small, marginTop: 8 }}>{p.pins.length ? 'निशान दबाएँ, code नीचे आएगा।' : 'अभी कोई निशान नहीं।'}</p>}
    {teach && <>{mark ? <div style={{ ...card, marginTop: 10, background: '#fffbeb', borderColor: '#fde68a' }}>{!at ? <b>👆 फ़ोटो में part की जगह दबाएँ</b> : hand ? <><F l="Part No" v={hand.code} set={v => setHand({ ...hand, code: v.toUpperCase() })} /><F l="नाम" v={hand.name} set={v => setHand({ ...hand, name: v })} /><button type="button" disabled={!hand.code.trim()} onClick={() => put({ code: hand.code.trim(), name: hand.name.trim() || hand.code.trim() })} style={btn(GOOD)}>✅ निशान लगाएँ</button></> : <><b style={{ display: 'block', marginBottom: 6 }}>यह कौन सा part है?</b><ItemPick items={items} pick={i => put({ partId: i.id, code: i.code, name: i.name })} onNew={q => setHand({ code: /\d{3}/.test(q) ? q.toUpperCase() : '', name: /\d{3}/.test(q) ? '' : q })} /></>}</div> : null}
      <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}><button type="button" onClick={() => { setMark(!mark); setAt(null); setOn(-1); }} style={{ ...btn(mark ? C.ink : C.navy) }}>{mark ? 'निशान लगाना बंद' : '📍 निशान लगाएँ'}</button><input value={title} maxLength={60} onChange={e => setTitle(e.target.value)} onBlur={() => title !== p.title && save(p.pins, title)} placeholder="फ़ोटो का नाम, जैसे दाईं तरफ़" aria-label="फ़ोटो का नाम" style={{ ...fld, marginTop: 0, flex: '1 1 160px', width: 'auto' }} />{owner && <button type="button" onClick={async () => { if (!window.confirm('यह फ़ोटो और इसके सारे निशान हटाएँ?')) return; try { await apiDelete(`/api/inventory/photo/${p.id}`); await load(); close(); } catch (e) { setErr(e.message); } }} style={{ ...act, color: BAD }}>🗑️ फ़ोटो</button>}</div></>}
  </BottomSheet>;
}
const OUT = { act110: [['Activa 110, 2009 से 2018 (खुली हुई तस्वीरें)', 'https://www.bike-parts-honda.com/honda-motorcycle/110-SCOOTER/ACTIVA']] };
const Outside = ({ f }) => <details style={card}><summary style={{ cursor: 'pointer', fontWeight: 800 }}>🔗 Honda की catalogue कहाँ देखें</summary><div style={{ fontSize: 14, lineHeight: 1.6, marginTop: 8 }}>
  <a href="https://www.hondamotopub.com/HMSI" target="_blank" rel="noreferrer" style={{ fontWeight: 800, color: C.blue }}>Honda Motopub, India</a>: Honda की अपनी साइट। दिसंबर 2026 में यहाँ India के लिए सिर्फ़ Activa e: दिख रही थी, बाक़ी मॉडल जुड़ते रहें तो यहीं मिलेंगे।
  {(OUT[f] || []).map(([t, u]) => <div key={u} style={{ marginTop: 6 }}><a href={u} target="_blank" rel="noreferrer" style={{ fontWeight: 800, color: C.blue }}>{t}</a>: एक विदेशी parts दुकान की साइट। code देखकर यहाँ "Part No जोड़ें" से डाल दें।</div>)}
  <p style={{ ...small, margin: '8px 0 0' }}>Honda की तस्वीरें इस ऐप में नहीं डाली हैं, क्योंकि बिना उनकी इजाज़त कॉपी नहीं कर सकते।</p></div></details>;
