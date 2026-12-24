// ════════════════════════════════════════════════════════════════════════════
// components/DemandBook.jsx — 📝 Parts की डिमांड 🆕      (Parts इन्वेंटरी → 📝 डिमांड, /parts?tab=demand   &v= ख़ाली | buy | book)
// ════════════════════════════════════════════════════════════════════════════
//   👤 ग्राहकों की माँग   किसे क्या चाहिए, कब से, आ गया तो एक बटन में WhatsApp
//   🛒 मँगाने की सूची     ग्राहकों की माँग + जो ख़त्म या कम है + आने वाली सर्विस में जो कम पड़ेगा; किससे लेना है उस हिसाब से अलग-अलग
//   📒 लेखा-जोखा         अब तक की हर माँग, महीने-वार, कितने दिन में मिला, क्या सबसे ज़्यादा माँगा गया
// माल stock में चढ़ते ही और bill बनते ही माँग अपने-आप आगे बढ़ती है (backend utils/demand.js).
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, apiPost, apiDelete } from '../utils/apiConfig';
import { openForm } from '../utils/formDock';
import { can } from '../utils/perms';
import { nice, waUrl } from '../utils/msgText';
import { saveFile } from '../utils/taxInvoice';
import { ST, supName, whyOf, askText, partName, cameText, buyHtml, bookHtml, demandPdf } from '../utils/demandDoc';
import { C, btn, card, chip, fld, fmt, rs, newId, today, Err, F } from './EntryKit';
import { small, Grid, Stat, Months, Bars, None, GOOD, BAD, BLUE } from './DashKit';
import BottomSheet from './BottomSheet';
import ItemPick, { Qty } from './ItemPick';

const act = { ...btn('#fff', C.ink, C.line), padding: '8px 11px', fontSize: 13.5, textDecoration: 'none' }, OFF = ['ग्राहक ने मना किया', 'कहीं और से ले लिया', 'part मिल नहीं रहा', 'ग़लत लिखा था'];

/** चालू माँग और मँगाने की सूची. कहीं से भी stock या माँग बदले → अपने-आप ताज़ा */
export function useDemand(on = true) {
  const [d, setD] = useState(null), [err, setErr] = useState(''), load = useCallback(() => apiFetch('/api/demand').then(x => { setD(x); setErr(''); }).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)), []);
  useEffect(() => { if (!on) return undefined; load(); window.addEventListener('vp-stock', load); window.addEventListener('vp-demand', load); return () => { window.removeEventListener('vp-stock', load); window.removeEventListener('vp-demand', load); }; }, [load, on]);
  return { d, err, load };
}

export default function DemandBook({ d, err, load }) {
  const [sp, setSp] = useSearchParams(), v = ['buy', 'book'].includes(sp.get('v')) ? sp.get('v') : '', go = x => setSp({ tab: 'demand', ...(x ? { v: x } : {}) }, { replace: true });
  if (!d) return <><Err>{err}</Err>{!err && <p style={small}>⏳ आ रहा है…</p>}</>;
  return <>
    <Err>{err}</Err>
    <Grid min={92}><Stat l="आ गया, बताना है" v={d.k.call} sub={d.k.got > d.k.call ? `${d.k.got - d.k.call} को बता दिया` : 'ग्राहक'} tone={d.k.call ? GOOD : ''} onClick={() => go('')} /><Stat l="इंतज़ार में" v={d.k.wait} sub={d.k.late ? `${d.k.late} की तारीख़ निकली` : 'ग्राहक'} tone={d.k.late ? BAD : d.k.wait ? '#b45309' : ''} onClick={() => go('')} /><Stat l="मँगाने हैं" v={d.k.buy} sub={`${d.k.out} ख़त्म हो चुके`} tone={d.k.buy ? BLUE : ''} onClick={() => go('buy')} /></Grid>
    <button type="button" onClick={() => openForm('demand')} style={{ ...btn('#c8102e'), width: '100%', padding: 13, fontSize: 16, marginBottom: 10 }}>➕ नई डिमांड लिखें</button>
    <div role="tablist" aria-label="डिमांड के हिस्से" style={{ display: 'flex', gap: 6, marginBottom: 10 }}>{[['', `👤 ग्राहक (${d.k.wait + d.k.got})`], ['buy', `🛒 मँगाना है (${d.k.buy})`], ['book', '📒 लेखा-जोखा']].map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={v === k} onClick={() => go(k)} style={{ ...chip(v === k), flex: 1, padding: '10px 4px' }}>{t}</button>)}</div>
    {v === 'buy' ? <Buy d={d} load={load} /> : v === 'book' ? <Book /> : <People d={d} load={load} />}
  </>;
}

// ── 👤 ग्राहक ────────────────────────────────────────────────────────────────────
function People({ d, load }) {
  const [q, setQ] = useState(''), t = q.trim().toLowerCase(), l = d.rows.filter(x => x.who === 'cust' && (!t || `${x.n} ${x.p} ${x.reg} ${x.part.code} ${x.part.name} ${x.part.hi}`.toLowerCase().includes(t))), got = x => x.st === 'came' || x.ready;
  const rank = x => (got(x) ? (x.told ? 3 : 0) : x.late ? 1 : 2), s = [...l].sort((a, b) => rank(a) - rank(b) || b.days - a.days);
  if (!d.rows.some(x => x.who === 'cust')) return <section style={{ ...card, textAlign: 'center', padding: 22 }}><b style={{ fontSize: 15.5 }}>अभी किसी ग्राहक की माँग नहीं लिखी।</b><p style={{ ...small, lineHeight: 1.6, margin: '6px 0 0' }}>ग्राहक जो part माँगे और दुकान में न हो, ऊपर "नई डिमांड" में लिख लें। माल चढ़ते ही यहाँ "आ गया" दिखेगा और एक बटन में उन्हें WhatsApp जाएगा।</p></section>;
  return <>{d.rows.length > 6 && <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 नाम, मोबाइल, गाड़ी नंबर या part" aria-label="माँग खोजें" style={{ ...fld, marginTop: 0, marginBottom: 8 }} />}{!s.length && <None>इसमें कोई नहीं।</None>}{s.map(x => <One key={x.id} x={x} load={load} owner={d.owner} />)}</>;
}
function One({ x, load, owner }) {
  const nav = useNavigate(), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [more, setMore] = useState(false), [pick, setPick] = useState(false), got = x.st === 'came' || x.ready, [st, tone] = x.ready && x.st !== 'came' ? ['दुकान में है', GOOD] : ST[x.st];
  const run = async fn => { setBusy(true); setErr(''); try { await fn(); await load(); } catch (e) { setErr(e.message); } setBusy(false); }, set = (s, o) => run(() => apiPost(`/api/demand/${x.id}/st`, { st: s, ...o })), P = x.part;
  return <section style={{ ...card, borderLeft: `5px solid ${x.late && !got ? BAD : tone}` }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}><button type="button" disabled={!x.cid} onClick={() => nav(`/customer-profile/${x.cid}`)} style={{ background: 'none', border: 0, padding: 0, font: 'inherit', fontWeight: 900, fontSize: 16, color: C.ink, textAlign: 'left', cursor: x.cid ? 'pointer' : 'default' }}>{nice(x.n)}{x.app && <span style={{ ...small, fontWeight: 700 }}> · 📱 ऐप से</span>}</button><b style={{ color: tone, whiteSpace: 'nowrap', fontSize: 14 }}>{got ? '✅ ' : ''}{st}</b></div>
    <div style={small}>{[x.model, x.reg || (x.ch && `chassis …${x.ch}`), x.p].filter(Boolean).join(' · ')}</div>
    <div style={{ background: C.soft, borderRadius: 10, padding: '8px 10px', margin: '8px 0' }}><b style={{ fontSize: 15 }}>{partName(P)}{x.qty > 1 ? ` × ${x.qty}` : ''}</b><div style={{ ...small, fontFamily: 'monospace', fontWeight: 700 }}>{P.code || 'Part No अभी नहीं पता'}</div><div style={small}>{[P.hi && P.name !== P.hi ? P.name : '', P.stock !== null && `stock ${P.stock}`, P.mrp > 0 && `MRP ${rs(P.mrp)}`].filter(Boolean).join(' · ')}</div></div>
    <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>{x.days ? `${x.days} दिन पहले लिखा` : 'आज लिखा'}{x.need && <> · <b style={{ color: x.late && !got ? BAD : C.ink }}>{fmt(x.need)} तक चाहिए{x.late && !got ? ' (निकल गई)' : ''}</b></>}{x.st === 'asked' && ` · ${fmt(x.at.asked)} को ${x.sup ? `${supName(x.sup)} से ` : ''}मँगाया`}{x.told && <span style={{ color: GOOD, fontWeight: 700 }}> · {fmt(x.told)} को बता दिया</span>}{x.note && <div style={{ color: C.sub }}>📝 {x.note}</div>}</div>
    <Err>{err}</Err>
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
      {got && <><a href={waUrl(x.p, cameText(x))} target="_blank" rel="noreferrer" onClick={() => run(() => apiPost(`/api/demand/${x.id}/told`, {}))} style={{ ...btn('#128C7E'), textDecoration: 'none', flex: '1 1 110px', textAlign: 'center' }}>💬 {x.told ? 'दोबारा बताएँ' : 'बताएँ: आ गया'}</a><button type="button" disabled={busy} onClick={() => set('given')} style={{ ...btn(GOOD), flex: '1 1 88px' }}>✅ दे दिया</button></>}
      {!got && !P.code && <button type="button" onClick={() => setPick(true)} style={{ ...btn('#c8102e'), flex: '1 1 150px' }}>🔎 Part No चुनें</button>}
      {!got && x.st === 'new' && P.code && <button type="button" disabled={busy} onClick={() => set('asked')} style={{ ...btn(BLUE), flex: '1 1 130px' }}>🛒 मँगा लिया</button>}
      {!got && x.st === 'asked' && can('parts', 'bills') && <button type="button" onClick={() => openForm('parts', `code=${encodeURIComponent(P.code)}&name=${encodeURIComponent(P.name)}&qty=${x.qty}&sup=${x.sup}`)} style={{ ...btn(GOOD), flex: '1 1 150px' }}>📦 माल आया, stock में चढ़ाएँ</button>}
      <a href={`tel:${x.p}`} aria-label={`${nice(x.n)} को फ़ोन`} style={act}>📞</a><button type="button" aria-expanded={more} aria-label="और विकल्प" onClick={() => setMore(!more)} style={act}>⋯</button>
    </div>
    {more && <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 10, paddingTop: 10 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{['new', 'asked'].includes(x.st) && <button type="button" onClick={() => setPick(true)} style={act}>✏️ part या मात्रा बदलें</button>}{x.st !== 'came' && <button type="button" disabled={busy} onClick={() => set('came')} style={act}>आ गया (बिना stock चढ़ाए)</button>}{x.st !== 'new' && <button type="button" disabled={busy} onClick={() => set('new')} style={act}>↩️ वापस "मँगाना है"</button>}{x.thread && can('capp') && <button type="button" onClick={() => nav(`/cust-app?id=${x.thread}`)} style={act}>📱 बातचीत</button>}{owner && <button type="button" disabled={busy} onClick={() => window.confirm('यह माँग पूरी तरह हटाएँ? लेखा-जोखा में भी नहीं रहेगी।') && run(() => apiDelete(`/api/demand/${x.id}`))} style={{ ...act, color: BAD }}>🗑️ हटाएँ</button>}</div>
      <div style={{ fontSize: 13, fontWeight: 800, margin: '10px 0 5px' }}>बंद करनी है? वजह:</div><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{OFF.map(w => <button key={w} type="button" disabled={busy} onClick={() => set('off', { why: w })} style={{ ...act, fontSize: 13 }}>{w}</button>)}</div>
    </div>}
    {pick && <PickPart x={x} close={() => setPick(false)} done={() => { setPick(false); load(); }} />}
  </section>;
}
function PickPart({ x, close, done }) {
  const [items, setItems] = useState(null), [p, setP] = useState(x.part.code ? { partId: x.part.id, code: x.part.code, name: x.part.name } : null), [q, setQ] = useState(x.qty), [err, setErr] = useState(''), [why, setWhy] = useState(''), [hand, setHand] = useState(false), nav = useNavigate();
  useEffect(() => { apiFetch('/api/entry/stock/options?kind=parts').then(o => setItems(o.items)).catch(e => setErr(e.message)); }, []);
  useEffect(() => { setWhy(''); if (p?.partId) apiFetch(`/api/demand/warn?part=${p.partId}&model=${encodeURIComponent(x.model)}`).then(r => setWhy(r.why)).catch(() => {}); }, [p, x.model]);
  const save = async () => { if (!p?.code && !p?.name) return setErr('part चुनें।'); try { await apiPost(`/api/demand/${x.id}/part`, { ...p, qty: q }); done(); } catch (e) { setErr(e.message); } return undefined; };
  return <BottomSheet title={`${nice(x.n)} के लिए part`} close={close}><Err>{err}</Err>{!x.part.code && <p style={{ ...card, background: '#fffbeb', borderColor: '#fde68a', fontSize: 14 }}>ग्राहक ने लिखा: <b>{x.part.name}</b></p>}
    {p ? <section style={{ ...card, background: '#f0fdf4', borderColor: '#bbf7d0' }}><b>{p.name}</b><div style={{ fontFamily: 'monospace', fontWeight: 800 }}>{p.code}</div>{why && <div role="status" style={{ color: BAD, fontWeight: 800, fontSize: 13.5, marginTop: 4 }}>⚠️ {why}</div>}<div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}><Qty v={q} set={setQ} /><button type="button" onClick={() => { setP(null); setHand(false); }} style={{ ...act, marginLeft: 'auto' }}>बदलें</button></div></section>
      : hand ? <Hand put={setP} /> : <><ItemPick items={items} pick={i => setP({ partId: i.id, code: i.code, name: i.name })} onNew={() => setHand(true)} /><button type="button" onClick={() => nav(`/parts?tab=photo&model=${encodeURIComponent(x.model)}`)} style={{ ...act, width: '100%', marginTop: 8 }}>🏍️ गाड़ी की तस्वीर से ढूँढें</button></>}
    <button type="button" disabled={!p} onClick={save} style={{ ...btn(p ? GOOD : '#94a3b8'), width: '100%', padding: 13, fontSize: 15.5, marginTop: 10 }}>✅ सेव करें</button></BottomSheet>;
}
const Hand = ({ put }) => { const [c, setC] = useState(''), [n, setN] = useState(''); return <><F l="Part No" v={c} set={x => setC(x.toUpperCase())} placeholder="जैसे 33701-K0P-D01" /><F l="नाम" v={n} set={setN} /><button type="button" disabled={!c.trim() && n.trim().length < 2} onClick={() => put({ partId: '', code: c.trim(), name: n.trim() || c.trim() })} style={btn(C.ink)}>यही लें</button></>; };

// ── 🛒 मँगाने की सूची ─────────────────────────────────────────────────────────────
const keyOf = x => x.id || `${x.code}|${x.name}`;
function Buy({ d, load }) {
  const [off, setOff] = useState({}), [qty, setQty] = useState({}), [ask, setAsk] = useState(null), [msg, setMsg] = useState(''), q = x => qty[keyOf(x)] ?? x.q;
  const groups = useMemo(() => { const m = new Map(); d.buy.forEach(x => m.set(x.sup || '', [...(m.get(x.sup || '') || []), x])); return [...m].sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1) || b[1].length - a[1].length); }, [d.buy]);
  const picked = l => l.filter(x => !off[keyOf(x)]).map(x => ({ ...x, q: q(x) })), wait = d.rows.filter(x => x.st === 'asked');
  const pdf = async g => { setMsg('⏳ PDF बन रही है…'); try { const f = await demandPdf(buyHtml(g, d.today), `Parts_List_${d.today}`); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: f.name }); setMsg(''); return; } catch (e) { if (e.name === 'AbortError') return setMsg(''); } } saveFile(f); setMsg('✅ PDF उतर गई'); } catch (e) { setMsg(`❌ ${e.message}`); } return undefined; };
  return <>
    {msg && <div role="status" style={{ ...card, fontWeight: 800, fontSize: 14 }}>{msg}</div>}
    {!groups.length && <section style={{ ...card, textAlign: 'center', padding: 22 }}><b>✅ अभी कुछ मँगाना नहीं है।</b><p style={{ ...small, margin: '6px 0 0' }}>जो parts चलते हैं वे सब हैं, और किसी ग्राहक की माँग बाक़ी नहीं।</p></section>}
    {groups.length > 1 && <button type="button" onClick={() => pdf(groups.map(([s, l]) => [s, picked(l)]).filter(g => g[1].length))} style={{ ...act, width: '100%', marginBottom: 10, padding: 11 }}>📄 पूरी सूची एक PDF में (साथ ले जाने के लिए)</button>}
    {groups.map(([s, l]) => { const p = picked(l), amt = p.reduce((t, x) => t + (x.cost || x.mrp) * x.q, 0); return <section key={s || '-'} style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}><b style={{ fontSize: 17 }}>🏪 {supName(s)}</b><span style={small}>{p.length} चुने{amt > 0 && ` · क़रीब ${rs(amt)}${d.owner ? '' : ' (MRP)'}`}</span></div>
      {l.map(x => { const k = keyOf(x), on = !off[k]; return <div key={k} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', borderTop: `1px solid ${C.line}`, padding: '10px 0', opacity: on ? 1 : .5 }}>
        <input type="checkbox" checked={on} onChange={() => setOff({ ...off, [k]: on })} aria-label={`${x.name || x.code} मँगाना है`} style={{ width: 24, height: 24, marginTop: 2, flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14.5 }}>{partName(x)}</b><div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 13.5, color: x.code ? C.ink : BAD }}>{x.code || 'Part No नहीं पता'}</div><div style={{ ...small, lineHeight: 1.45 }}>{x.names.length > 0 && <b style={{ color: '#b45309' }}>👤 {x.names.map(nice).slice(0, 3).join(', ')}{x.names.length > 3 ? ` और ${x.names.length - 3}` : ''}{whyOf({ ...x, names: [] }) ? ' · ' : ''}</b>}{whyOf({ ...x, names: [] })}{x.coming > 0 && ` · ${x.coming} पहले से मँगाए हैं`}</div></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Qty v={q(x)} set={v => setQty({ ...qty, [k]: v })} /></div></div>; })}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}><a href={`https://wa.me/?text=${encodeURIComponent(askText(p))}`} target="_blank" rel="noreferrer" aria-disabled={!p.length} style={{ ...btn('#128C7E'), textDecoration: 'none', flex: '1 1 120px', textAlign: 'center' }}>💬 सूची भेजें</a><button type="button" disabled={!p.length} onClick={() => pdf([[s, p]])} style={{ ...act, flex: '0 1 84px', whiteSpace: 'nowrap' }}>📄 PDF</button><button type="button" disabled={!p.length} onClick={() => setAsk({ s, l: p })} style={{ ...btn(p.length ? C.navy : '#94a3b8'), flex: '1 1 140px' }}>✅ {p.length} मँगा लिए</button></div>
    </section>; })}
    {wait.length > 0 && <section style={card}><b style={{ fontSize: 16 }}>🚚 मँगाए हुए, आना बाक़ी ({wait.length})</b><p style={{ ...small, margin: '2px 0 4px' }}>stock में चढ़ाते ही यहाँ से अपने-आप हट जाएँगे।</p>{wait.map(x => <Coming key={x.id} x={x} load={load} />)}</section>}
    {ask && <Asked a={ask} close={() => setAsk(null)} done={n => { setAsk(null); setMsg(`✅ ${n} parts "मँगा लिए" में गए। माल आने पर stock में चढ़ा दें।`); load(); }} />}
  </>;
}
function Coming({ x, load }) {
  const [err, setErr] = useState(''), close = async () => { if (!window.confirm(`${partName(x.part)}: अब नहीं आएगा?`)) return; try { await apiPost(`/api/demand/${x.id}/st`, x.who === 'cust' ? { st: 'new' } : { st: 'off', why: 'माल नहीं आया' }); load(); } catch (e) { setErr(e.message); } }, late = Math.round((Date.parse(today()) - Date.parse(x.at.asked || x.d)) / 864e5);
  return <div style={{ borderTop: `1px solid ${C.line}`, padding: '9px 0' }}><div style={{ display: 'flex', gap: 8, justifyContent: 'space-between' }}><div style={{ minWidth: 0 }}><b style={{ fontSize: 14.5 }}>{partName(x.part)} × {x.qty}</b><div style={small}><span style={{ fontFamily: 'monospace', fontWeight: 700 }}>{x.part.code}</span> · {x.who === 'cust' ? `👤 ${nice(x.n)}` : 'दुकान के लिए'}{x.sup && ` · ${supName(x.sup)}`}</div></div><b style={{ fontSize: 13, whiteSpace: 'nowrap', color: late > 7 ? BAD : C.sub }}>{late ? `${late} दिन हुए` : 'आज मँगाया'}</b></div><Err>{err}</Err>
    <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>{can('parts', 'bills') && <button type="button" onClick={() => openForm('parts', `code=${encodeURIComponent(x.part.code)}&name=${encodeURIComponent(x.part.name)}&qty=${x.qty}&sup=${x.sup}`)} style={{ ...btn(GOOD), padding: '8px 12px' }}>📦 आ गया, stock में चढ़ाएँ</button>}<button type="button" onClick={close} style={act}>नहीं मिला</button></div></div>;
}
function Asked({ a, close, done }) {
  const [sup, setSup] = useState(a.s), [err, setErr] = useState(''), [busy, setBusy] = useState(false), id = useMemo(newId, []);
  const go = async () => { if (!sup) return setErr('किससे मँगाया, चुनें।'); setBusy(true); try { const r = await apiPost('/api/demand/ask', { formId: `ask-${id}`, sup, lines: a.l.map(x => ({ id: x.id, code: x.code, name: x.name, q: x.q, ids: x.ids, shop: x.shop })) }); done(r.n ?? a.l.length); } catch (e) { setErr(e.message); setBusy(false); } return undefined; };
  return <BottomSheet title={`${a.l.length} parts मँगा लिए`} close={close}><Err>{err}</Err><b style={{ fontSize: 14 }}>किससे मँगाए?</b><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '6px 0 12px' }}>{[...new Set(['SURANA', 'RAJ', 'AKASH', ...(a.s ? [a.s] : [])])].map(s => <button key={s} type="button" aria-pressed={sup === s} onClick={() => { setErr(''); setSup(s); }} style={{ ...chip(sup === s), padding: '11px 14px', fontSize: 15 }}>{supName(s)}</button>)}</div>
    <p style={{ ...small, lineHeight: 1.5 }}>ये सूची से हटकर "मँगाए हुए, आना बाक़ी" में चले जाएँगे, ताकि दोबारा न मँगा लें।</p><button type="button" disabled={busy} onClick={go} style={{ ...btn(GOOD), width: '100%', padding: 14, fontSize: 16 }}>{busy ? '⏳…' : '✅ हाँ, मँगा लिए'}</button></BottomSheet>;
}

// ── 📒 लेखा-जोखा ──────────────────────────────────────────────────────────────────
function Book() {
  const [q, setQ] = useState(''), [st, setSt] = useState(''), [page, setPage] = useState(1), [d, setD] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState(''), url = p => `/api/demand/book?${new URLSearchParams({ q: q.trim(), st, page: p })}`;
  useEffect(() => { let live = true; const t = setTimeout(() => apiFetch(url(page)).then(x => { if (live) { setD(x); setErr(''); } }).catch(e => live && setErr(e.message)), 250); return () => { live = false; clearTimeout(t); }; }, [q, st, page]);      // eslint-disable-line react-hooks/exhaustive-deps
  const pdf = async () => { setMsg('⏳ PDF बन रही है…'); try { let l = []; for (let p = 1; p <= Math.min(8, d.pages); p++) l = l.concat((await apiFetch(url(p))).rows); saveFile(await demandPdf(bookHtml(l, today(), st ? ST[st][0] : 'सब'), `Demand_${today()}`)); setMsg('✅ PDF उतर गई'); } catch (e) { setMsg(`❌ ${e.message}`); } };
  if (!d) return <><Err>{err}</Err>{!err && <p style={small}>⏳ आ रहा है…</p>}</>;
  return <><Err>{err}</Err>
    <Grid min={92}><Stat l="कुल माँग" v={d.all} sub="अब तक" /><Stat l="पूरी हुई" v={d.given} sub={d.all ? `${Math.round(d.given / d.all * 100)}%` : ''} tone={GOOD} /><Stat l="आने में औसत" v={d.avg === null ? '—' : `${d.avg} दिन`} sub={d.off ? `${d.off} बंद हुईं` : ''} /></Grid>
    {d.months.length > 1 && <section style={card}><b>📈 महीने-वार माँग</b><Months data={d.months.map(m => ({ k: m.m, n: m.n, ok: m.ok }))} series={[{ k: 'n', l: 'माँगी', c: BLUE }, { k: 'ok', l: 'पूरी', c: GOOD }]} /></section>}
    {d.top.length > 0 && <section style={card}><b>🔁 जो बार-बार माँगा गया</b><p style={{ ...small, margin: '2px 0 8px' }}>इन्हें दुकान में रखना ठीक रहेगा।</p><Bars rows={d.top.map(t => ({ l: t.name || t.code, v: t.n }))} /></section>}
    <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}><input value={q} onChange={e => { setQ(e.target.value); setPage(1); }} placeholder="🔎 नाम, मोबाइल, गाड़ी, part" aria-label="लेखा-जोखा में खोजें" style={{ ...fld, marginTop: 0, flex: 1 }} /><button type="button" disabled={!d.total} onClick={pdf} style={act}>📄 PDF</button></div>{msg && <div role="status" style={{ ...small, fontWeight: 800, marginBottom: 8 }}>{msg}</div>}
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>{[['', 'सब'], ...Object.entries(ST).map(([k, v]) => [k, v[0]])].map(([k, t]) => <button key={k} type="button" aria-pressed={st === k} onClick={() => { setSt(k); setPage(1); }} style={{ ...chip(st === k), padding: '7px 10px' }}>{t}</button>)}</div>
    {!d.rows.length && <None>इसमें कोई नहीं।</None>}
    {d.rows.length > 0 && <section style={{ ...card, padding: '2px 12px' }}>{d.rows.map((x, i) => <div key={x.id} style={{ display: 'flex', gap: 10, justifyContent: 'space-between', borderTop: i ? `1px solid ${C.line}` : 0, padding: '9px 0' }}><div style={{ minWidth: 0 }}><b style={{ fontSize: 14.5 }}>{partName(x.part)}{x.qty > 1 ? ` × ${x.qty}` : ''}</b><div style={{ ...small, fontFamily: 'monospace' }}>{x.part.code}</div><div style={small}>{x.who === 'cust' ? [nice(x.n), x.reg || x.model].filter(Boolean).join(' · ') : 'दुकान के लिए'}{x.why && ` · ${x.why}`}{x.bill && ` · bill ${x.bill}`}</div></div><div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><b style={{ color: ST[x.st][1], fontSize: 13.5 }}>{ST[x.st][0]}</b><div style={small}>{fmt(x.at?.[x.st] || x.d)}</div></div></div>)}</section>}
    {d.pages > 1 && <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center' }}><button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} style={act}>◀ पिछला</button><span style={small}>{page} / {d.pages}</span><button type="button" disabled={page >= d.pages} onClick={() => setPage(page + 1)} style={act}>अगला ▶</button></div>}
  </>;
}
