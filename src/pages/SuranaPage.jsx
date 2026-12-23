// ════════════════════════════════════════════════════════════════════════════
// pages/SuranaPage.jsx — 🤝 सुराना मिलान (route: /surana, सिर्फ़ मालिक) 🆕
// ════════════════════════════════════════════════════════════════════════════
// सुराना का Statement (हर वित्तीय साल की sheet) ↔ अपनी Excel की Ledger sheet, शुरू से अब तक, उसी तारीख़ से मिलाकर.
//   ?tab=bad|date|all|price|chg|fy|fin|more     ?cat=VEH|OTC|PAY|EW|DISC|TDS
// हिसाब: utils/suranaMatch.js · file पढ़ना और रखना: utils/suranaStore.js · PDF / Excel / WhatsApp: utils/suranaDoc.js · हिस्से: components/SuranaViews.jsx
// Ledger इंपोर्ट केंद्र से भी आ जाता है: वहाँ Veh_Details.xlsm डालते ही यह पन्ना ताज़ा.
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiPost, apiDelete } from '../utils/apiConfig';
import { CAT, inr } from '../utils/suranaMatch';
import { open as openAll, keep, problems, readFile, save } from '../utils/suranaStore';
import { Row, List, EntrySheet, Lines, DateView, PriceView, ChangeView, FyView, MoreView, owe } from '../components/SuranaViews';
import { Page, topBtn, Err, CopyBtn } from '../components/EntryKit';
import { C, btn, card, chip, fld, small, fmt, n0, money, Stat, None, Months, Bars, GOOD, BAD, BLUE, ORANGE } from '../components/DashKit';
import { Donut, Legend, top5 } from '../components/DashCharts';
import BottomSheet from '../components/BottomSheet';

const H = { fontSize: 15.5, fontWeight: 900, margin: '0 0 8px' }, act = { ...btn('#fff', C.ink, C.line), padding: '8px 11px' }, AMBER = '#b45309', TABS = [['', '📊 एक नज़र'], ['bad', '⚠️ गड़बड़ी'], ['date', '📅 तारीख़-वार'], ['all', '📋 हर entry'], ['price', '🏷️ दाम'], ['chg', '🔄 क्या बदला'], ['fy', '📆 साल-वार'], ['fin', '🏦 Finance'], ['more', '🔢 क्रम, files']];
const PAYM = g => (g.cat === 'DISC' ? 'EW छूट' : g.cat === 'VEH' ? 'गाड़ी वापस / कम किया' : g.fin || (/CASH/i.test(g.S[0]?.acct) ? 'नक़द' : /BANK|ICICI|SBI|HDFC/i.test(g.S[0]?.acct) ? 'Bank' : 'दूसरे खाते से'));

/** 12 से ज़्यादा महीने: graph चौड़ा, उँगली से सरकता है; शुरू में सबसे नया महीना दिखे */
function Wide({ n, children }) { const r = useRef(null); useEffect(() => { if (r.current) r.current.scrollLeft = 9999; }, [n]); return n > 13 ? <div ref={r} style={{ overflowX: 'auto' }}><div style={{ minWidth: n * 25 }}>{children}</div></div> : children; }

export default function SuranaPage() {
  const [sp, setSp] = useSearchParams(), [D, setD] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(''), [imp, setImp] = useState(false), [send, setSend] = useState(false), [ent, setEnt] = useState(null), [fy, setFy] = useState(''), [cat, setCat] = useState(sp.get('cat') || ''), [kf, setKf] = useState(''), [q, setQ] = useState(''), [ids, setIds] = useState(null), [day, setDay] = useState(''), [per, setPer] = useState({ from: '', to: '' });
  const tab = TABS.some(t => t[0] === sp.get('tab')) ? sp.get('tab') : '', bar = useRef(null);
  const go = (t, o = {}) => { setSp(t ? { tab: t } : {}, { replace: true }); setCat(o.cat || ''); setKf(o.kf || ''); setIds(o.ids || null); setQ(''); setDay(o.day || ''); setMsg(''); if (o.fy !== undefined) setFy(o.fy); requestAnimationFrame(() => bar.current?.scrollIntoView({ block: 'start' })); };
  const load = useCallback(async p => { setErr(''); try { const d = await openAll(p); setD(d); if (d.R && !d.R.custom) keep(d).then(state => setD(x => (x === d ? { ...x, state } : x))).catch(() => {}); } catch (e) { setErr(e.message); setD(x => x || { files: [], stmts: [], state: { marks: {} }, R: null }); } }, []);
  useEffect(() => { load(per); }, [load, per]);
  const R = D?.R, marks = D?.state?.marks || {}, all = useMemo(() => (R ? problems(R, marks) : []), [R, marks]), live = all.filter(p => p.mark?.st !== 'ok' && (!fy || (p.g || p.open).fy === fy)), inFy = g => !fy || g.fy === fy;
  const setMark = async (key, st, note) => { try { const r = await apiPost('/api/surana/mark', { key, st, note }); setD(x => { const n = { ...x, state: { ...x.state, marks: r.marks } }; keep(n).catch(() => {}); return n; }); } catch (e) { setErr(e.message); } };
  const list = useMemo(() => {
    if (!R) return []; const t = q.trim().toLowerCase(), hit = g => !t || [g.name, g.model, g.no, g.frame, g.fin, g.ld, g.sd, fmt(g.ld), fmt(g.sd), g.lD, g.lC, g.sD, g.sC, ...g.S.map(s => `${s.narr} ${s.acct} ${s.vno}`), ...g.L.map(l => l.desc)].join(' ').toLowerCase().includes(t);
    return R.G.filter(g => inFy(g) && (!cat || g.cat === cat) && (!ids || ids.includes(g.id)) && (!kf || (kf === 'bad' ? g.kind !== 'ok' : kf === 'late' ? g.late > 0 : kf === 'ok' ? g.kind === 'ok' && !g.late : kf === 'rev' ? g.rev : g.kind === kf)) && hit(g)).reverse();
  }, [R, fy, cat, kf, q, ids]);                                                                              // eslint-disable-line react-hooks/exhaustive-deps
  const items = tab === 'all' ? list.filter(g => kf || g.kind !== 'ok').map(g => all.find(p => p.g === g) || { cat: g.cat, g, date: g.date, v: g.eff, t: `${g.name}${g.model ? ` · ${g.model}` : ''}`, why: g.why }) : live, itemT = tab === 'all' ? [cat && CAT[cat][1], kf === 'late' ? 'तारीख़ अलग' : 'गड़बड़ी', q].filter(Boolean).join(', ') : `सारी गड़बड़ी${fy ? ` ${fy}` : ''}`;
  const run = async (t, fn) => { setErr(''); setMsg(''); if (!items.length) { setMsg('✅ इस हिस्से में कोई गड़बड़ी नहीं है।'); return; } setBusy(t); try { setMsg((await fn(await import('../utils/suranaDoc'))) || ''); } catch (e) { setErr(e.message); } setBusy(''); };
  const del = async f => { if (!window.confirm(`"${f.name}" हटाएँ?\n\nयह मिलान से हट जाएगी। आपकी Excel file पर कोई असर नहीं।`)) return; try { await apiDelete(`/api/surana/file/${f.id}`); await load(per); setMsg('🗑️ file हट गई'); } catch (e) { setErr(e.message); } };
  const top = <><button type="button" onClick={() => setImp(true)} style={{ ...topBtn, background: '#16a34a' }}>📥 file डालें</button>{R && <><button type="button" onClick={() => setSend(true)} style={topBtn}>💬 सुराना को भेजें</button><button type="button" disabled={!!busy} onClick={() => run('pdf', m => m.sharePdf(R, items, itemT))} style={topBtn}>{busy === 'pdf' ? '⏳' : '📄'} PDF</button><button type="button" disabled={!!busy} onClick={() => run('xls', m => m.excel(R, items))} style={topBtn}>{busy === 'xls' ? '⏳' : '📊'} Excel</button></>}</>;
  const impS = imp && <ImportSheet close={() => setImp(false)} done={async () => { await load(per); }} D={D} />, note = <><Err>{err}</Err>{msg && <div role="status" style={{ ...card, background: '#f0fdf4', borderColor: '#bbf7d0', color: '#166534', fontWeight: 800 }}>{msg}</div>}</>;

  if (!D) return <Page icon="🤝" title="सुराना मिलान" color="#7c2d12"><section style={{ ...card, textAlign: 'center', padding: 28, color: C.sub }}>⏳ मिलान हो रहा है…</section></Page>;
  if (!R) return (<>
    <Page icon="🤝" title="सुराना मिलान" color="#7c2d12" sub="सुराना का Statement और आपकी Ledger sheet" right={top}>{note}
      <section style={card}><h2 style={H}>दो file चाहिए</h2>{[['📄 सुराना का Statement', !!D.stmts?.length, 'जो .xlsx सुराना से मिलता है, जिसमें हर साल की sheet है'], ['📒 अपनी Veh_Details.xlsm', !!D.led, 'इसकी सिर्फ़ Ledger sheet ली जाएगी']].map(([t, on, s]) => <div key={t} style={{ borderTop: `1px solid ${C.line}`, padding: '9px 0', fontSize: 15 }}><b>{on ? '✅' : '⬜'} {t}</b><div style={small}>{on ? 'आ गई' : s}</div></div>)}<button type="button" onClick={() => setImp(true)} style={{ ...btn(C.green), width: '100%', padding: 14, fontSize: 16, marginTop: 8 }}>📥 file डालें</button><div style={{ ...small, marginTop: 8 }}>पुराना और नया, दोनों Statement एक साथ भी चुन सकते हैं। तब यह भी दिखेगा कि सुराना ने बीच में क्या बदला।</div></section></Page>{impS}</>);      // खिड़की Page से बाहर: मिलान आते ही पन्ना बदले तो भी नतीजा खुला रहे

  // ── आँकड़े ──
  const B = R.bal, pick = f => { const l = R.G.filter(g => inFy(g) && g.kind !== 'ok' && f(g) > 2); return { v: l.reduce((t, g) => t + f(g), 0), ids: l.map(g => g.id) }; }, np = pick(g => g.dCr), ov = pick(g => -g.dDr), prev = D.state.prev, now = new Set(all.map(p => p.key)), was = new Set((prev?.probs || []).map(p => p.k)), fixed = (prev?.probs || []).filter(p => !now.has(p.k)), fresh = prev?.probs ? all.filter(p => !was.has(p.key)) : [], sur = live.filter(p => p.who === 'sur'), me = live.filter(p => p.who === 'me'), off = all.filter(p => p.mark?.st === 'ok');
  const mon = R.months.filter(m => !fy || (m.k >= `${fy.slice(0, 4)}-04` && m.k <= `${+fy.slice(0, 4) + 1}-03`)), G = R.G.filter(inFy), byCat = Object.keys(CAT).map(k => ({ k, l: G.filter(g => g.cat === k) })).filter(x => x.l.length), sum = (l, f) => l.reduce((t, x) => t + f(x), 0), agg = (l, key, v) => { const m = {}; l.forEach(g => { const x = v(g); if (x > 0) m[key(g)] = (m[key(g)] || 0) + x; }); return Object.entries(m).map(([a, b]) => ({ l: a, v: b })).sort((a, b) => b.v - a.v); };
  const buy = top5(agg(G, g => CAT[g.cat][1], g => g.sD), 5), paid = top5(agg(G, PAYM, g => g.sC), 5), age = Math.round((Date.now() + 198e5 - Date.parse(R.end)) / 864e5);
  const Prob = ({ p }) => (p.g ? <Row g={p.g} mark={p.mark} onClick={() => setEnt(p.g)} /> : <div style={{ ...card, borderLeft: `4px solid ${BAD}`, marginBottom: 8 }}><b style={{ fontSize: 14.5 }}>📊 {p.t}</b><div style={{ fontSize: 13.5, marginTop: 3 }}>{p.why.join(' ')}</div>{p.mark && <div style={{ fontSize: 12.5, fontWeight: 800, color: BLUE, marginTop: 3 }}>{p.mark.st === 'told' ? `☎️ सुराना को बताया, ${fmt(p.mark.at)}` : '✓ छोड़ दिया'}</div>}<div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7 }}><button type="button" onClick={() => setMark(p.key, p.mark ? '' : 'told', '')} style={{ ...act, padding: '6px 10px', fontSize: 13 }}>{p.mark ? '↩️ निशान हटाएँ' : '☎️ बता दिया'}</button><button type="button" onClick={() => go('fy')} style={{ ...act, padding: '6px 10px', fontSize: 13 }}>📆 साल-वार देखें</button></div></div>);

  return (<>
    <Page icon="🤝" title="सुराना मिलान" color="#7c2d12" sub={`Statement ${fmt(R.start)} से ${fmt(R.end)} · Ledger ${fmt(D.led.z)} तक`} right={top}>
      {note}
      <div ref={bar} style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6, marginBottom: 6, marginRight: 52, scrollMarginTop: 64 }}>{TABS.map(([k, t]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => go(k)} style={{ ...chip(tab === k), whiteSpace: 'nowrap', flexShrink: 0 }}>{t}{k === 'bad' && live.length ? ` ${live.length}` : ''}</button>)}</div>
      {R.fys.length > 1 && !['chg', 'fy', 'more', 'price', 'fin'].includes(tab) && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8, marginRight: 52 }}>{['', ...R.fys.map(f => f.k)].map(k => <button key={k} type="button" aria-pressed={fy === k} onClick={() => setFy(k)} style={{ ...chip(fy === k), padding: '5px 10px', fontSize: 12.5 }}>{k || 'शुरू से अब तक'}</button>)}</div>}

      {tab === '' && <>
        {fy ? <FyView R={{ ...R, fys: R.fys.filter(f => f.k === fy) }} pick={k => go('bad', { fy: k })} /> : <>
        <section style={{ ...card, borderLeft: `5px solid ${Math.abs(B.diff) > 2 ? ORANGE : GOOD}` }}><div style={small}>{fmt(R.end)} तक का हिसाब</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, margin: '6px 0' }}>{[['सुराना के Statement से', B.stmt, BLUE], ['आपके Ledger से', B.ledger, ORANGE]].map(([l, v, c]) => <div key={l}><div style={{ ...small, fontWeight: 700 }}><i style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 3, background: c, marginRight: 5 }} />{l}</div><div style={{ fontSize: 21, fontWeight: 900, lineHeight: 1.25 }}>{inr(v)}</div><div style={{ fontSize: 13, fontWeight: 800, color: v > 0 ? BAD : GOOD }}>{owe(v)}</div></div>)}</div>
          <div style={{ fontSize: 14.5, fontWeight: 800, color: Math.abs(B.diff) > 2 ? AMBER : GOOD }}>{Math.abs(B.diff) > 2 ? `फ़र्क़ ${inr(B.diff)}: सुराना ${B.diff > 0 ? 'ज़्यादा' : 'कम'} दिखा रहा है` : '✅ दोनों बराबर'}</div>
          {R.later.length > 0 && <button type="button" onClick={() => go('more')} style={{ background: 'none', border: 'none', padding: '5px 0 0', font: 'inherit', fontSize: 13, color: C.blue, cursor: 'pointer', textAlign: 'left' }}>इसके बाद की {R.later.length} Ledger entries जोड़ें तो आज {inr(B.now)} {owe(B.now)} ›</button>}</section>
        {R.opens.map(o => <section key={o.key} style={{ ...card, background: '#fef2f2', borderColor: '#fecaca' }}><b style={{ color: '#991b1b', fontSize: 15 }}>❌ {o.name} की sheet में Opening ग़लत है</b><div style={{ fontSize: 14, marginTop: 4, lineHeight: 1.55 }}>पिछले साल का Closing <b>{inr(o.want)} {owe(o.want)}</b> था, पर Opening में <b>{o.wrote ? `${inr(o.wrote)} ${owe(o.wrote)}` : 'कुछ नहीं'}</b> लिखा है। इसी वजह से उनके काग़ज़ पर आख़िर में <b>{inr(B.written)} {owe(B.written)}</b> दिखता है, सही जोड़ <b>{inr(B.stmt)} {owe(B.stmt)}</b> है।</div></section>)}
        {age > 40 && <div style={{ ...card, background: '#fffbeb', borderColor: '#fde68a', fontSize: 14 }}>📅 Statement {age} दिन पुराना है। सुराना से नया मँगाकर डालें।</div>}
        </>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8, marginBottom: 10 }}>
          <Stat l="⚠️ गड़बड़ी" v={live.length} sub={`सुराना से ${sur.length} · Ledger में ${me.length}`} tone={live.length ? BAD : GOOD} onClick={() => go('bad')} /><Stat l="💳 पैसा नहीं चढ़ा" v={inr(np.v)} sub={`${np.ids.length} बार आपने दिया`} tone={np.v ? BAD : GOOD} onClick={() => go('all', { ids: np.ids })} />
          <Stat l="📈 ज़्यादा लगाया" v={inr(ov.v)} sub={`${ov.ids.length} entries`} tone={ov.v ? BAD : GOOD} onClick={() => go('all', { ids: ov.ids })} /><Stat l="📅 तारीख़ अलग" v={G.filter(g => g.late).length} sub="रक़म मिली, दिन अलग" tone={ORANGE} onClick={() => go('all', { kf: 'late' })} /></div>
        {!fy && prev?.probs?.length > 0 && (fixed.length > 0 || fresh.length > 0) && <section style={card}><h2 style={H}>🔁 पिछली बार से</h2>{fixed.length > 0 && <details><summary style={{ cursor: 'pointer', fontWeight: 800, color: GOOD }}>✅ {fixed.length} ठीक हो गई</summary>{fixed.map(p => <div key={p.k} style={{ ...small, padding: '3px 0' }}>{p.t} · {inr(p.v)}</div>)}</details>}{fresh.length > 0 && <div style={{ fontWeight: 800, color: BAD, marginTop: 4 }}>🆕 {fresh.length} नई गड़बड़ी</div>}</section>}
        {!fy && Math.abs(B.diff) > 2 && <section style={card}><h2 style={H}>🧮 फ़र्क़ {inr(B.diff)} कहाँ से बना</h2><div style={small}>सब जोड़कर पूरा फ़र्क़ बनता है। दबाकर entries देखें।</div>{R.why.filter(x => Math.abs(x.v) >= .01).map(x => <button key={x.k} type="button" onClick={() => x.ids.length && go('all', { ids: x.ids, fy: '' })} style={{ display: 'block', width: '100%', background: 'none', border: 'none', borderTop: `1px solid ${C.line}`, padding: '8px 0', font: 'inherit', textAlign: 'left', cursor: 'pointer', color: C.ink }}><span style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 14 }}><span>{x.t}{x.ids.length > 0 && <span style={small}> · {x.ids.length} entries</span>}</span><b style={{ whiteSpace: 'nowrap', color: x.v > 0 ? BAD : GOOD }}>{x.v > 0 ? '+' : '−'}{inr(x.v)}</b></span><span style={{ display: 'block', height: 8, background: C.bg, borderRadius: 4, marginTop: 4 }}><span style={{ display: 'block', height: 8, borderRadius: 4, background: x.v > 0 ? BAD : GOOD, width: `${Math.max(1, Math.abs(x.v) / Math.max(...R.why.map(z => Math.abs(z.v))) * 100)}%` }} /></span></button>)}</section>}
        <section style={card}><h2 style={H}>✅ कितना मिल गया</h2>{byCat.map(({ k, l }) => { const ok = l.filter(g => g.kind === 'ok').length, a = sum(l, g => g.sD), c = sum(l, g => g.sC); return <button key={k} type="button" onClick={() => go('all', { cat: k, fy })} style={{ display: 'block', width: '100%', background: 'none', border: 'none', borderTop: `1px solid ${C.line}`, padding: '7px 0', font: 'inherit', textAlign: 'left', cursor: 'pointer', color: C.ink }}><span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 14 }}><span><b>{CAT[k][0]} {CAT[k][1]}</b> <span style={small}>{[a && `लगा ${money(a)}`, c && `जमा ${money(c)}`].filter(Boolean).join(' · ')}</span></span><b style={{ color: ok === l.length ? GOOD : BAD, whiteSpace: 'nowrap' }}>{ok}/{l.length} {ok === l.length ? '✓' : '›'}</b></span><span style={{ display: 'flex', gap: 2, height: 7, marginTop: 4 }}><span style={{ flex: `${ok} 0 0`, background: GOOD, borderRadius: 3 }} />{ok < l.length && <span style={{ flex: `${l.length - ok} 0 0`, minWidth: 6, background: BAD, borderRadius: 3 }} />}</span></button>; })}</section>
        <section style={card}><h2 style={H}>📈 बाक़ी कैसे बदला</h2><Lines key={fy} data={mon} /></section>
        <section style={card}><h2 style={H}>📊 महीने-वार: लगाया और जमा</h2><Wide n={mon.length}><Months key={fy} data={mon} series={[{ k: 'sD', l: 'सुराना ने लगाया', c: BLUE, cash: true }, { k: 'sC', l: 'जमा हुआ', c: ORANGE, cash: true }]} note={m => (m.bad ? ` · ⚠️ ${m.bad} गड़बड़ी` : '')} h={120} /></Wide></section>
        <section style={card}><h2 style={H}>🚗 महीने-वार गाड़ियाँ आईं</h2><Wide n={mon.length}><Months key={fy} data={mon} series={[{ k: 'veh', l: 'गाड़ियाँ', u: 'गाड़ियाँ', c: BLUE }]} h={90} /></Wide></section>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: '0 10px' }}>{[['🧾 सुराना ने किस चीज़ के लगाए', buy], ['💰 पैसा कैसे गया', paid]].map(([t, l]) => l.length > 0 && <section key={t} style={card}><h2 style={H}>{t}</h2><Donut rows={l} mid={money(sum(l, x => x.v))} sub="कुल" size={132} /><Legend rows={l} val={money} /></section>)}</div>
      </>}

      {tab === 'bad' && <>
        <div style={{ ...small, marginBottom: 8 }}>हर entry दबाकर पूरी देखें। बात हो जाए तो "बता दिया", और सही लगे तो "छोड़ दें" दबाएँ।</div>
        <h2 style={H}>☎️ सुराना से ठीक कराना ({sur.length})</h2>{[...sur].sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).map(p => <Prob key={p.key} p={p} />)}{!sur.length && <None>✅ कुछ बाक़ी नहीं।</None>}
        <h2 style={{ ...H, marginTop: 14 }}>📒 अपने Ledger में देखना ({me.length})</h2>{me.map(p => <Prob key={p.key} p={p} />)}{!me.length && <None>✅ कुछ बाक़ी नहीं।</None>}
        {off.length > 0 && <details style={{ marginTop: 14 }}><summary style={{ cursor: 'pointer', fontWeight: 900, fontSize: 15 }}>✓ छोड़ी हुई ({off.length})</summary><div style={{ marginTop: 8 }}>{off.map(p => <Prob key={p.key} p={p} />)}</div></details>}</>}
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

      {ent && <EntrySheet g={ent} R={R} mark={marks[ent.key]} setMark={setMark} close={() => setEnt(null)} goDate={d => { setEnt(null); setTimeout(() => go('date', { day: d, fy: '' }), 60); }} />}
      {send && <SendSheet R={R} items={sur} close={() => setSend(false)} />}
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
/** 💬 सुराना को जाने वाला संदेश: भेजने से पहले पूरा दिखता है, बदल सकते हैं */
function SendSheet({ R, items, close }) {
  const [op, setOp] = useState(true), [t, setT] = useState(''), [ph, setPh] = useState(() => { try { return localStorage.getItem('vpSuranaPh') || ''; } catch { return ''; } }), l = items.filter(p => op || !p.open), has = items.some(p => p.open), d = ph.replace(/\D/g, '').slice(-10);
  useEffect(() => { import('../utils/suranaDoc').then(m => setT(m.message(R, l))); }, [op, R]);              // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <BottomSheet title="💬 सुराना को भेजें" close={close}>{!items.length ? <None>✅ सुराना से ठीक कराने वाली कोई entry नहीं है।</None> : <>
      {has && <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, fontWeight: 700, marginBottom: 8 }}><input type="checkbox" checked={op} onChange={e => setOp(e.target.checked)} style={{ width: 18, height: 18 }} />Opening Balance की ग़लती भी लिखें</label>}
      <textarea value={t} onChange={e => setT(e.target.value)} rows={13} aria-label="संदेश" style={{ ...fld, fontSize: 14, lineHeight: 1.5 }} />
      <label style={{ ...small, display: 'block', margin: '8px 0' }}>सुराना का WhatsApp नंबर (ख़ाली रखें तो WhatsApp में नाम चुनें)<input value={ph} inputMode="tel" onChange={e => { setPh(e.target.value); try { localStorage.setItem('vpSuranaPh', e.target.value); } catch { /* */ } }} style={fld} /></label>
      <div style={{ display: 'flex', gap: 8 }}><a href={`https://wa.me/${d.length === 10 ? `91${d}` : ''}?text=${encodeURIComponent(t)}`} target="_blank" rel="noreferrer" style={{ ...btn(GOOD), flex: 1, textAlign: 'center', textDecoration: 'none', padding: 13 }}>💬 WhatsApp खोलें</a><CopyBtn text={t}>📋 कॉपी</CopyBtn></div></>}
    </BottomSheet>);
}
