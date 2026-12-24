// ════════════════════════════════════════════════════════════════════════════
// pages/SuranaPage.jsx — 🤝 सुराना मिलान (route: /surana, सिर्फ़ मालिक) 🆕
// ════════════════════════════════════════════════════════════════════════════
// सुराना का Statement (हर वित्तीय साल की sheet) ↔ अपनी Excel की Ledger sheet, शुरू से अब तक, उसी तारीख़ से मिलाकर.
//   ?tab=bad|flt|pft|veh|parts|acc|ew|pay|date|all|price|chg|fy|fin|more
// 🆕 पोर्टल: ख़ाली tab = सब एक जगह; veh / parts / acc / ew / pay = हर चीज़ का अपना पन्ना (components/SuranaPortal.jsx, हिसाब utils/suranaPortal.js)
// हिसाब: utils/suranaMatch.js · file पढ़ना और रखना: utils/suranaStore.js · PDF / Excel / WhatsApp: utils/suranaDoc.js · हिस्से: components/SuranaViews.jsx
// Ledger इंपोर्ट केंद्र से भी आ जाता है: वहाँ Veh_Details.xlsm डालते ही यह पन्ना ताज़ा.
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiPost, apiDelete } from '../utils/apiConfig';
import { CAT, inr } from '../utils/suranaMatch';
import { open as openAll, keep, keepLinks, problems, readFile, save, extra } from '../utils/suranaStore';
import { build, fixOf, rowOf, DEPT } from '../utils/suranaPortal';
import { Row, List, EntrySheet, DateView, PriceView, ChangeView, FyView, MoreView } from '../components/SuranaViews';
import { MAIN, MORE, Home, Fix, Dept, Info, doubts } from '../components/SuranaPortal';
import { margin, faults } from '../utils/suranaMargin';
import { Margin, Faults } from '../components/SuranaMargin';
import { Page, topBtn, Err, CopyBtn } from '../components/EntryKit';
import { C, btn, card, chip, fld, small, fmt, n0, money, None, Bars, GOOD, BAD } from '../components/DashKit';
import BottomSheet from '../components/BottomSheet';

const H = { fontSize: 15.5, fontWeight: 900, margin: '0 0 8px' }, act = { ...btn('#fff', C.ink, C.line), padding: '8px 11px' }, TABS = [...MAIN, ...MORE], DEP = ['veh', 'parts', 'acc', 'ew', 'pay'], sum = (l, f) => l.reduce((t, x) => t + f(x), 0);

export default function SuranaPage() {
  const [sp, setSp] = useSearchParams(), [D, setD] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(''), [imp, setImp] = useState(false), [send, setSend] = useState(null), [pdf, setPdf] = useState(false), [X, setX] = useState(undefined), [moreOn, setMoreOn] = useState(false), [dp, setDp] = useState(''), [ent, setEnt] = useState(null), [fy, setFy] = useState(''), [cat, setCat] = useState(sp.get('cat') || ''), [kf, setKf] = useState(''), [q, setQ] = useState(''), [ids, setIds] = useState(null), [day, setDay] = useState(''), [per, setPer] = useState({ from: '', to: '' });
  const tab = TABS.some(t => t[0] === sp.get('tab')) ? sp.get('tab') : '', bar = useRef(null);
  const go = (t, o = {}) => { setSp(t ? { tab: t } : {}, { replace: true }); setCat(o.cat || ''); setKf(o.kf || ''); setIds(o.ids || null); setQ(''); setDay(o.day || ''); setMsg(''); setMoreOn(false); setDp(o.dept || ''); if (o.fy !== undefined) setFy(o.fy); requestAnimationFrame(() => bar.current?.scrollIntoView({ block: 'start' })); };
  const load = useCallback(async p => { setErr(''); try { const d = await openAll(p); setD(d); if (d.R && !d.R.custom) keep(d).then(state => setD(x => (x === d ? { ...x, state } : x))).catch(() => {}); } catch (e) { setErr(e.message); setD(x => x || { files: [], stmts: [], state: { marks: {} }, R: null }); } }, []);
  useEffect(() => { load(per); }, [load, per]);
  useEffect(() => { let on = true; extra().then(x => on && setX(x)).catch(() => on && setX(null)); return () => { on = false; }; }, []);      // पहले मिलान दिखे, फिर parts / बिक्री / स्टॉक से जुड़े
  const R = D?.R, marks = D?.state?.marks || {}, probs = useMemo(() => (R ? problems(R, marks) : []), [R, marks]), P = useMemo(() => (R ? build(R, X) : null), [R, X]), all = useMemo(() => (P ? doubts(probs, P, marks) : []), [probs, P, marks]), MG = useMemo(() => (P ? margin(P, R, X, D?.state?.cfg || {}) : null), [P, R, X, D?.state?.cfg]), FL = useMemo(() => (P && MG ? faults(R, P, X, all, MG) : null), [R, P, X, all, MG]), live = all.filter(p => p.mark?.st !== 'ok' && (!fy || p.fy === fy)), inFy = g => !fy || g.fy === fy;
  const setMark = async (key, st, note) => { try { const r = await apiPost('/api/surana/mark', { key, st, note }); setD(x => { const n = { ...x, state: { ...x.state, marks: r.marks } }; keep(n).catch(() => {}); return n; }); } catch (e) { setErr(e.message); } };
  const list = useMemo(() => {
    if (!R) return []; const t = q.trim().toLowerCase(), hit = g => !t || [g.name, g.model, g.no, g.frame, g.fin, g.ld, g.sd, fmt(g.ld), fmt(g.sd), g.lD, g.lC, g.sD, g.sC, ...g.S.map(s => `${s.narr} ${s.acct} ${s.vno}`), ...g.L.map(l => l.desc)].join(' ').toLowerCase().includes(t);
    return R.G.filter(g => inFy(g) && (!cat || g.cat === cat) && (!ids || ids.includes(g.id)) && (!kf || (kf === 'bad' ? g.kind !== 'ok' : kf === 'late' ? g.late > 0 : kf === 'ok' ? g.kind === 'ok' && !g.late : kf === 'rev' ? g.rev : g.kind === kf)) && hit(g)).reverse();
  }, [R, fy, cat, kf, q, ids]);                                                                              // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (P && X && D && !R.custom) keepLinks(D, X, P).catch(() => {}); }, [P]);              // eslint-disable-line react-hooks/exhaustive-deps      // 🆕 बाक़ी पेजों पर भी यही दिखे (components/SuranaNote.jsx)
  const items = tab === 'all' ? list.filter(g => kf || g.kind !== 'ok').map(g => all.find(p => p.g === g && p.lv === 'sure') || { cat: g.cat, g, who: 'me', lv: 'sure', key: `g${g.id}`, date: g.date, v: g.eff, t: `${g.name}${g.model ? ` · ${g.model}` : ''}`, why: g.why, fix: ' ' }) : live.filter(p => !DEP.includes(tab) || p.dept === tab || (tab === 'ew' && p.dept === 'disc')), itemT = tab === 'all' ? [cat && CAT[cat][1], kf === 'late' ? 'तारीख़ अलग' : 'गड़बड़ी', q].filter(Boolean).join(', ') : `${DEP.includes(tab) ? DEPT[tab][1] : 'सारी गड़बड़ी'}${fy ? ` ${fy}` : ''}`;
  const run = async (t, fn) => { setErr(''); setMsg(''); if (!items.length) { setMsg('✅ इस हिस्से में कोई गड़बड़ी नहीं है।'); return; } setBusy(t); try { setMsg((await fn(await import('../utils/suranaDoc'))) || ''); } catch (e) { setErr(e.message); } setBusy(''); };
  const del = async f => { if (!window.confirm(`"${f.name}" हटाएँ?\n\nयह मिलान से हट जाएगी। आपकी Excel file पर कोई असर नहीं।`)) return; try { await apiDelete(`/api/surana/file/${f.id}`); await load(per); setMsg('🗑️ file हट गई'); } catch (e) { setErr(e.message); } };
  const top = <><button type="button" onClick={() => setImp(true)} style={{ ...topBtn, background: '#16a34a' }}>📥 file डालें</button>{R && <><button type="button" onClick={() => setSend({})} style={topBtn}>💬 सुराना को भेजें</button><button type="button" disabled={!!busy} onClick={() => (tab === 'flt' || tab === 'pft' ? setMsg('👇 इस पन्ने की PDF का बटन नीचे है।') : items.length ? setPdf(true) : setMsg('✅ इस हिस्से में कोई गड़बड़ी नहीं है।'))} style={topBtn}>📄 PDF</button><button type="button" disabled={!!busy} onClick={() => run('xls', m => m.excel(R, items, P))} style={topBtn}>{busy === 'xls' ? '⏳' : '📊'} Excel</button></>}</>;
  const impS = imp && <ImportSheet close={() => setImp(false)} done={async () => { await load(per); }} D={D} />, note = <><Err>{err}</Err>{msg && <div role="status" style={{ ...card, background: '#f0fdf4', borderColor: '#bbf7d0', color: '#166534', fontWeight: 800 }}>{msg}</div>}</>;

  if (!D) return <Page icon="🤝" title="सुराना पोर्टल" color="#7c2d12"><section style={{ ...card, textAlign: 'center', padding: 28, color: C.sub }}>⏳ मिलान हो रहा है…</section></Page>;
  if (!R) return (<>
    <Page icon="🤝" title="सुराना पोर्टल" color="#7c2d12" sub="सुराना का Statement और आपकी Ledger sheet" right={top}>{note}
      <section style={card}><h2 style={H}>दो file चाहिए</h2>{[['📄 सुराना का Statement', !!D.stmts?.length, 'जो .xlsx सुराना से मिलता है, जिसमें हर साल की sheet है'], ['📒 अपनी Veh_Details.xlsm', !!D.led, 'इसकी सिर्फ़ Ledger sheet ली जाएगी']].map(([t, on, s]) => <div key={t} style={{ borderTop: `1px solid ${C.line}`, padding: '9px 0', fontSize: 15 }}><b>{on ? '✅' : '⬜'} {t}</b><div style={small}>{on ? 'आ गई' : s}</div></div>)}<button type="button" onClick={() => setImp(true)} style={{ ...btn(C.green), width: '100%', padding: 14, fontSize: 16, marginTop: 8 }}>📥 file डालें</button><div style={{ ...small, marginTop: 8 }}>पुराना और नया, दोनों Statement एक साथ भी चुन सकते हैं। तब यह भी दिखेगा कि सुराना ने बीच में क्या बदला।</div></section></Page>{impS}</>);      // खिड़की Page से बाहर: मिलान आते ही पन्ना बदले तो भी नतीजा खुला रहे

  const wide = !MORE.some(t => t[0] === tab), cur = MORE.find(t => t[0] === tab), say = p => setSend({ only: p.key });
  return (<>
    <Page icon="🤝" title="सुराना पोर्टल" color="#7c2d12" max={wide ? 1180 : 860} sub={`Statement ${fmt(R.start)} से ${fmt(R.end)} · Ledger ${fmt(D.led.z)} तक${X === null ? ' · बिक्री और stock अभी नहीं आए' : ''}`} right={top}>
      {note}
      <div ref={bar} style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6, marginBottom: 4, marginRight: 52, scrollMarginTop: 64 }}>{MAIN.map(([k, t]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => go(k)} style={{ ...chip(tab === k), whiteSpace: 'nowrap', flexShrink: 0 }}>{t}{k === 'bad' && live.length ? ` ${live.length}` : ''}</button>)}<button type="button" aria-expanded={moreOn} aria-pressed={!!cur} onClick={() => setMoreOn(!moreOn)} style={{ ...chip(!!cur), whiteSpace: 'nowrap', flexShrink: 0 }}>{cur ? cur[1] : 'और'} {moreOn ? '▴' : '▾'}</button></div>
      {moreOn && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8, marginRight: 52 }}>{MORE.map(([k, t]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => go(k)} style={chip(tab === k)}>{t}</button>)}</div>}
      {R.fys.length > 1 && !['chg', 'fy', 'more', 'price', 'fin', 'flt'].includes(tab) && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8, marginRight: 52 }}>{['', ...R.fys.map(f => f.k)].map(k => <button key={k} type="button" aria-pressed={fy === k} onClick={() => setFy(k)} style={{ ...chip(fy === k), padding: '5px 10px', fontSize: 12.5 }}>{k || 'शुरू से अब तक'}</button>)}</div>}

      {tab === '' && <Home R={R} P={P} D={D} probs={probs} fy={fy} all={all} go={go} open={setEnt} extra={X === undefined ? 'wait' : ''} />}
      {tab === 'bad' && <Fix key={dp} all={all} fy={fy} open={setEnt} setMark={setMark} say={say} sendAll={() => setSend({})} want={dp} />}
      {tab === 'pft' && <Margin M={MG} fy={fy} open={setEnt} setCfg={cfg => setD(x => ({ ...x, state: { ...x.state, cfg } }))} />}
      {tab === 'flt' && <Faults F={FL} R={R} />}
      {DEP.includes(tab) && <Dept k={tab} R={R} P={P} X={X} fy={fy} all={all} open={setEnt} setMark={setMark} say={say} go={go} />}
      {tab === 'date' && <DateView R={R} days={R.days.filter(d => !fy || (d.k >= `${fy.slice(0, 4)}-04-01` && d.k <= `${+fy.slice(0, 4) + 1}-03-31`))} open={setEnt} marks={marks} want={day} />}
      {tab === 'all' && <>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔎 चालान, नाम, रक़म, frame, तारीख़" aria-label="entry खोजें" style={{ ...fld, marginTop: 0, marginBottom: 8 }} />
        {ids && <button type="button" onClick={() => setIds(null)} style={{ ...chip(true), marginBottom: 8 }}>चुनी हुई {ids.length} entries ✕</button>}
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6 }}>{[['', 'सब'], ...Object.entries(CAT).filter(([k]) => R.G.some(g => g.cat === k)).map(([k, v]) => [k, v.join(' ')])].map(([k, t]) => <button key={k} type="button" aria-pressed={cat === k} onClick={() => setCat(k)} style={{ ...chip(cat === k), whiteSpace: 'nowrap', flexShrink: 0 }}>{t}</button>)}</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '4px 0 10px' }}>{[['', 'हर तरह की'], ['bad', '⚠️ गड़बड़ी'], ['late', '📅 तारीख़ अलग'], ['ok', '✅ मिली'], ['rev', '↩️ वापस / कम हुई']].map(([k, t]) => { const n = k ? R.G.filter(g => inFy(g) && (!cat || g.cat === cat) && (k === 'bad' ? g.kind !== 'ok' : k === 'late' ? g.late > 0 : k === 'rev' ? g.rev : g.kind === 'ok' && !g.late)).length : 0; return (!k || n > 0) && <button key={k} type="button" aria-pressed={kf === k} onClick={() => setKf(k)} style={{ ...chip(kf === k), padding: '6px 10px', fontSize: 12.5 }}>{t}{k ? ` ${n}` : ''}</button>; })}</div>
        <div style={{ ...small, marginBottom: 8 }}>{n0(list.length)} entries · सुराना ने लगाया <b>{inr(sum(list, g => g.sD))}</b>, जमा <b>{inr(sum(list, g => g.sC))}</b> · Ledger में <b>{inr(sum(list, g => g.lD))}</b>, <b>{inr(sum(list, g => g.lC))}</b></div>
        <List items={list} open={setEnt} marks={marks} /></>}
      {tab === 'price' && <PriceView R={R} open={setEnt} />}
      {tab === 'chg' && <ChangeView D={D} open={setEnt} onImport={() => setImp(true)} />}
      {tab === 'fy' && <FyView R={R} pick={k => go('bad', { fy: k })} />}
      {tab === 'fin' && <><section style={card}><h2 style={H}>🏦 Finance कंपनी से आया पैसा</h2><Bars rows={R.fin.map(f => ({ l: f.f, v: f.l, s: `${f.n} ग्राहक` }))} val={money} /></section>{R.fin.map(f => <button key={f.f} type="button" onClick={() => go('all', { ids: f.ids, fy: '' })} style={{ ...card, display: 'flex', gap: 8, width: '100%', font: 'inherit', textAlign: 'left', cursor: 'pointer', color: C.ink, alignItems: 'center' }}><span style={{ flex: 1 }}><b>{f.f}</b><span style={{ ...small, display: 'block' }}>Ledger {inr(f.l)} · सुराना में {inr(f.s)}</span></span><b style={{ color: f.bad ? BAD : GOOD }}>{f.bad ? `${f.bad} नहीं मिले` : '✅ सब मिले'} ›</b></button>)}{R.join.length > 0 && <section style={card}><h2 style={H}>🔗 शायद एक ही हैं ({R.join.length})</h2>{R.join.map(j => <div key={`${j.a}-${j.b}`}><div style={{ ...small, margin: '6px 0' }}>{j.t}</div><Row g={R.G[j.a]} onClick={() => setEnt(R.G[j.a])} plain /><Row g={R.G[j.b]} onClick={() => setEnt(R.G[j.b])} plain /></div>)}</section>}{!R.fin.length && <None>Finance की कोई entry नहीं मिली।</None>}</>}
      {tab === 'more' && <><section style={card}><h2 style={H}>📅 कुछ ही दिनों का मिलान</h2><div style={small}>ख़ाली रखें तो शुरू से अब तक पूरा।</div><div style={{ display: 'flex', gap: 8, marginTop: 4 }}><input type="date" aria-label="कब से" value={per.from} onChange={e => setPer(p => ({ ...p, from: e.target.value }))} style={fld} /><input type="date" aria-label="कब तक" value={per.to} onChange={e => setPer(p => ({ ...p, to: e.target.value }))} style={fld} /></div>{R.custom && <button type="button" onClick={() => setPer({ from: '', to: '' })} style={{ ...act, marginTop: 8 }}>↩️ पूरा मिलान</button>}</section><MoreView D={D} del={del} /></>}

      {ent && <EntrySheet g={ent} R={R} mark={marks[ent.key]} setMark={setMark} close={() => setEnt(null)} info={<Info g={ent} P={P} />} fix={probs.some(p => p.g === ent) ? fixOf({ g: ent }) : ''} goDate={d => { setEnt(null); setTimeout(() => go('date', { day: d, fy: '' }), 60); }} />}
      {pdf && <PdfSheet R={R} rows={items.map(p => rowOf(p, P))} title={itemT} close={() => setPdf(false)} go={go} />}
      {send && <SendSheet R={R} P={P} sure={probs.filter(p => p.who === 'sur' && p.mark?.st !== 'ok')} ask={live.filter(p => p.lv === 'ask' && p.who === 'sur')} only={send.only} close={() => setSend(null)} />}
    </Page>{impS}</>);
}

/** 📥 एक ही बटन: Statement (पुराना, नया) और Veh_Details, कोई भी, एक साथ. पहचान अपने-आप */
function ImportSheet({ close, done, D }) {
  const pick = useRef(null), [l, setL] = useState([]), [busy, setBusy] = useState(false), up = (i, x) => setL(o => o.map((z, j) => (j === i ? { ...z, ...x } : z)));
  const onPick = async e => {
    const fs = [...(e.target.files || [])]; e.target.value = ''; if (!fs.length) return; setBusy(true); setL(fs.map(f => ({ n: f.name, s: 'run', t: 'पढ़ी जा रही है…' }))); let any = 0; const got = [];
    for (const [i, f] of fs.entries()) { await new Promise(r => setTimeout(r, 30)); try { got.push([i, await readFile(f)]); up(i, { t: 'पढ़ ली, सेव हो रही है…' }); } catch (x) { up(i, { s: 'err', t: x.message }); } }
    for (const [i, x] of got.sort((a, b) => (a[1].z < b[1].z ? -1 : 1))) { try { const r = await save(x); any++; up(i, { s: 'ok', t: `${x.kind === 'led' ? '📒 आपका Ledger' : `📄 सुराना का Statement (${x.info.sheets.length} साल की sheet)`} · ${n0(x.n)} entries · ${fmt(x.a)} से ${fmt(x.z)}${r.same ? ' · यह पहले से डाली हुई है' : ''}` }); } catch (er) { up(i, { s: 'err', t: er.message }); } }
    if (any) await done(); setBusy(false);
  };
  return (
    <BottomSheet title="📥 file डालें" close={busy ? () => {} : close}>
      <div style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 10 }}>सुराना का <b>Statement (.xlsx)</b> और अपनी <b>Veh_Details.xlsm</b>, दोनों एक साथ चुन सकते हैं। ऐप ख़ुद पहचान लेगा कि कौन सी क्या है। Veh_Details में से सिर्फ़ Ledger sheet ली जाती है।</div>
      <button type="button" disabled={busy} onClick={() => pick.current.click()} style={{ ...btn(C.green), width: '100%', padding: 15, fontSize: 16 }}>{busy ? '⏳ रुकिए…' : '📂 Excel file चुनें'}</button><input ref={pick} type="file" multiple accept=".xlsx,.xlsm,.xls" onChange={onPick} style={{ display: 'none' }} />
      {l.map((x, i) => <div key={i} style={{ borderTop: `1px solid ${C.line}`, padding: '9px 0', fontSize: 14 }}><b style={{ overflowWrap: 'anywhere' }}>{x.s === 'ok' ? '✅' : x.s === 'err' ? '❌' : '⏳'} {x.n}</b><div style={{ ...small, color: x.s === 'err' ? BAD : C.sub }}>{x.t}</div></div>)}
      {l.some(x => x.s === 'ok') && !busy && <button type="button" onClick={close} style={{ ...btn(C.navy), width: '100%', padding: 13, marginTop: 10 }}>मिलान देखें</button>}
      {!l.length && D?.led && <div style={{ ...small, marginTop: 10 }}>अभी चल रही: 📒 {D.led.name} ({fmt(D.led.z)} तक){D.stm ? ` · 📄 ${D.stm.name} (${fmt(D.stm.z)} तक)` : ''}</div>}
    </BottomSheet>);
}
const headOf = R => ({ a: R.start, z: R.end, stmt: R.bal.stmt, ledger: R.bal.ledger, diff: R.bal.diff });
/** 📄 किसके लिए PDF: सुराना को सिर्फ़ उनके काम की जाए, अपनी Excel वाली बातें अलग */
function PdfSheet({ R, rows, title, close, go }) {
  const [ask, setAsk] = useState(true), [msg, setMsg] = useState(''), sur = rows.filter(r => r.who === 'sur' && (ask || r.lv === 'sure')), me = rows.filter(r => r.who !== 'sur'), hasAsk = rows.some(r => r.who === 'sur' && r.lv === 'ask'), make = async (l, to) => { setMsg('⏳ PDF बन रही है…'); try { setMsg(await (await import('../utils/suranaDoc')).sharePdf(headOf(R), l, title, to)); } catch (e) { setMsg(`⚠️ ${e.message}`); } }, B = ({ l, to, t, s, c }) => <button type="button" disabled={!l.length} onClick={() => make(l, to)} style={{ ...btn(c), width: '100%', padding: 14, fontSize: 15.5, marginBottom: 8, opacity: l.length ? 1 : .5 }}>{t} ({l.length})<span style={{ display: 'block', fontSize: 12.5, fontWeight: 600 }}>{s}</span></button>;
  return (
    <BottomSheet title="📄 किसके लिए PDF?" close={close}>
      <B l={sur} to="sur" c={C.green} t="🤝 सुराना को भेजने के लिए" s="हर entry के साथ bill / चालान / policy नंबर, और उन्हें क्या करना है" />
      {hasAsk && <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, margin: '0 2px 12px', cursor: 'pointer' }}><input type="checkbox" checked={ask} onChange={e => setAsk(e.target.checked)} style={{ width: 20, height: 20 }} />"जाँचकर बताएँ" वाली बातें भी जोड़ें</label>}
      <B l={me} to="me" c={C.navy} t="📒 अपने लिए" s="Ledger और Excel में आपको क्या सुधारना है" />
      {sur.length > 0 && me.length > 0 && <button type="button" onClick={() => make([...sur, ...me], '')} style={{ ...act, width: '100%', padding: 12 }}>दोनों एक ही PDF में ({sur.length + me.length})</button>}
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}><button type="button" onClick={() => { close(); setTimeout(() => go('flt'), 60); }} style={{ ...act, flex: 1 }}>📕 गलतियों का पूरा Statement ›</button><button type="button" onClick={() => { close(); setTimeout(() => go('pft'), 60); }} style={{ ...act, flex: 1 }}>💰 margin की कमाई ›</button></div>
      {msg && <div role="status" style={{ ...small, fontWeight: 800, marginTop: 8 }}>{msg}</div>}
    </BottomSheet>);
}
/** 💬 सुराना को जाने वाला संदेश: कौन-कौन सी बात जानी है चुनें; भेजने से पहले पूरा दिखता है, बदल सकते हैं */
function SendSheet({ R, P, sure, ask, only, close }) {
  const [pm, setPm] = useState(''), pdf = async () => { setPm('⏳ PDF बन रही है…'); try { setPm(await (await import('../utils/suranaDoc')).sharePdf(headOf(R), [...sure, ...ask].filter(p => on.has(p.key)).map(p => rowOf(p, P)), 'चुनी हुई entries', 'sur')); } catch (e) { setPm(`⚠️ ${e.message}`); } };
  const [on, setOn] = useState(() => new Set(only ? [only] : sure.map(p => p.key))), [t, setT] = useState(''), [ph, setPh] = useState(() => { try { return localStorage.getItem('vpSuranaPh') || ''; } catch { return ''; } }), d = ph.replace(/\D/g, '').slice(-10), flip = k => setOn(o => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  useEffect(() => { import('../utils/suranaDoc').then(m => setT(m.message(R, sure.filter(p => on.has(p.key)), ask.filter(p => on.has(p.key)).map(p => p.say || p.t)))); }, [on, R]);              // eslint-disable-line react-hooks/exhaustive-deps
  const Pick = ({ l, h }) => l.length > 0 && <><b style={{ fontSize: 13, display: 'block', margin: '6px 0 2px' }}>{h}</b>{l.map(p => <label key={p.key} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13.5, padding: '4px 0', cursor: 'pointer' }}><input type="checkbox" checked={on.has(p.key)} onChange={() => flip(p.key)} style={{ width: 18, height: 18, flexShrink: 0, margin: 0 }} /><span style={{ flex: 1, minWidth: 0 }}>{p.date ? `${fmt(p.date)} · ` : ''}{p.open ? 'Opening Balance की ग़लती' : p.lv ? p.t : p.g.lC > 0 && p.g.kind === 'onlyL' ? 'पैसा नहीं चढ़ा' : p.t}</span><b style={{ whiteSpace: 'nowrap' }}>{Math.abs(p.v) > 0 ? inr(p.v) : ''}</b></label>)}</>;
  return (
    <BottomSheet title="💬 सुराना को भेजें" close={close}>{!sure.length && !ask.length ? <None>✅ सुराना से ठीक कराने वाली कोई entry नहीं है।</None> : <>
      <details open={!only} style={{ border: `1px solid ${C.line}`, borderRadius: 11, padding: '8px 10px', marginBottom: 8 }}><summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 14 }}>क्या-क्या भेजना है ({on.size})</summary><Pick l={sure} h="❌ पक्की गड़बड़ी" /><Pick l={ask} h="🔍 पूछने वाली बातें (भेजनी हों तो चुनें)" /></details>
      <textarea value={t} onChange={e => setT(e.target.value)} rows={12} aria-label="संदेश" style={{ ...fld, fontSize: 14, lineHeight: 1.5 }} />
      <label style={{ ...small, display: 'block', margin: '8px 0' }}>सुराना का WhatsApp नंबर (ख़ाली रखें तो WhatsApp में नाम चुनें)<input value={ph} inputMode="tel" onChange={e => { setPh(e.target.value); try { localStorage.setItem('vpSuranaPh', e.target.value); } catch { /* */ } }} style={fld} /></label>
      <div style={{ display: 'flex', gap: 8 }}><a href={`https://wa.me/${d.length === 10 ? `91${d}` : ''}?text=${encodeURIComponent(t)}`} target="_blank" rel="noreferrer" style={{ ...btn(GOOD), flex: 1, textAlign: 'center', textDecoration: 'none', padding: 13 }}>💬 WhatsApp खोलें</a><CopyBtn text={t}>📋 कॉपी</CopyBtn></div><button type="button" disabled={!on.size} onClick={pdf} style={{ ...act, width: '100%', padding: 12, marginTop: 8 }}>📄 इन्हीं {on.size} की PDF भेजें (bill नंबर सहित)</button>{pm && <div role="status" style={{ ...small, fontWeight: 800, marginTop: 6 }}>{pm}</div>}</>}
    </BottomSheet>);
}
