// ════════════════════════════════════════════════════════════════════════════
// OwnerBookPage.jsx — 💼 मेरा पूरा हिसाब (सिर्फ़ मालिक): /my-business   ?m=2026-11   ?tab=loan | link 🆕
//   हिसाब       हर महीने मुनाफ़ा या घाटा: VP Honda + MD Automobile + फ़ाइनेंस − लोन, OD का ब्याज; फिर पेंशन, घर, किस्त
//   लोन, पेंशन   components/OwnerLoans.jsx     ·     MD, फ़ाइनेंस   components/OwnerLink.jsx (दूसरे ऐप से जोड़ना, या हाथ से)
// सारा हिसाब सर्वर पर: GET /api/my-book (backend utils/ownerBook.js) · PDF: utils/ownerPdf.js
// ════════════════════════════════════════════════════════════════════════════
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { Page, Err, topBtn } from '../components/EntryKit';
import { C, btn, card, chip, GOOD, BAD, small, money, monL, Grid, Stat, Head, None, Months } from '../components/DashKit';
import { rs, rowsOf, colsOf, VIEWS, fyL } from '../utils/ownerView';
import { down, kb, shareFiles } from '../utils/fileSend';
import { useFresh } from '../utils/pollControl';

const OwnerLoans = lazy(() => import('../components/OwnerLoans')), OwnerLink = lazy(() => import('../components/OwnerLink'));
const TABS = [['', '📊 हिसाब'], ['loan', '🏦 लोन, पेंशन'], ['link', '🔗 MD, फ़ाइनेंस']], LV = { red: ['🔴', '#b91c1c', '#fef2f2', '#fecaca'], amber: ['🟡', '#b45309', '#fffbeb', '#fde68a'], info: ['ℹ️', '#1e40af', '#eff6ff', '#bfdbfe'] };
const tone = v => (v < 0 ? BAD : GOOD), word = v => (v < 0 ? 'घाटा' : 'मुनाफ़ा'), Box = ({ children, st }) => <section style={{ ...card, padding: 14, ...st }}>{children}</section>;
const th = { padding: '8px 9px', textAlign: 'right', borderBottom: `2px solid ${C.line}`, fontSize: 12.5, color: C.sub, whiteSpace: 'nowrap', fontWeight: 800, background: '#f8fafc' }, td = { padding: '8px 9px', textAlign: 'right', whiteSpace: 'nowrap', borderBottom: `1px solid ${C.line}`, fontSize: 13.5 }, first = { textAlign: 'left', position: 'sticky', left: 0, background: '#fff', fontWeight: 700 };

/** महीने का पर्चा: ऊपर धंधा, नीचे घर और किस्त */
function Sheet({ d, r, go }) {
  const L = rowsOf(r), Row = ({ x }) => <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: x.big ? '10px 0' : '8px 0', borderTop: x.big ? `2px solid ${C.ink}` : `1px dashed ${C.line}`, fontSize: x.big ? 16 : 14, fontWeight: x.big ? 900 : 600 }}><span style={{ minWidth: 0 }}>{x.l}{x.s && <div style={{ ...small, fontWeight: 500, lineHeight: 1.45, overflowWrap: 'anywhere' }}>{x.s}</div>}{x.tab && <button type="button" onClick={() => go(x.tab)} style={{ display: 'block', background: 'none', border: 0, padding: '2px 0', color: C.blue, fontWeight: 800, fontSize: 12.5, textDecoration: 'underline', cursor: 'pointer' }}>जोड़ें या हाथ से लिखें</button>}</span><span style={{ whiteSpace: 'nowrap', fontWeight: 800, color: x.v === null ? C.sub : x.big ? tone(x.v) : x.v < 0 ? BAD : C.ink }}>{x.v === null ? 'नहीं पता' : rs(x.v)}</span></div>;
  return <>{L.map((x, i) => <Row key={i} x={x} />)}{d.why[r.m]?.length > 0 && <div style={{ background: C.soft, border: `1px solid ${C.line}`, borderRadius: 11, padding: '9px 11px', marginTop: 8, fontSize: 13.5, lineHeight: 1.5 }}><b>VP Honda में सबसे बड़ा फ़र्क़:</b> {d.why[r.m].join('; ')}।</div>}</>;
}
function Table({ d, view, m, pick }) {
  const t = colsOf(view, d), k = t.cols.findIndex(c => c[2]), front = l => [l[0], l[k], ...l.filter((_, i) => i && i !== k)], cols = front(t.cols), foot = front(t.foot), rows = [...d.rows].reverse();      // फ़ोन पर मुनाफ़ा बिना सरकाए दिखे
  return <div style={{ overflowX: 'auto', border: `1px solid ${C.line}`, borderRadius: 12 }}><table style={{ borderCollapse: 'collapse', width: '100%' }}><thead><tr>{cols.map(([h], i) => <th key={h} scope="col" style={{ ...th, ...(i ? {} : { ...first, background: '#f8fafc' }) }}>{h}</th>)}</tr></thead>
    <tbody>{rows.map(r => <tr key={r.m} onClick={() => pick(r.m)} style={{ cursor: 'pointer' }}>{cols.map(([h, f, main], i) => { const v = f(r); return <td key={h} style={{ ...td, ...(i ? {} : first), background: r.m === m ? '#eef2ff' : i ? 'transparent' : '#fff', ...(main ? { fontWeight: 900 } : {}), color: typeof v === 'number' && (main || v < 0) ? tone(v) : C.ink }}>{typeof v === 'number' ? Math.round(v).toLocaleString('en-IN').replace('-', '−') : v}</td>; })}</tr>)}</tbody>
    <tfoot><tr>{foot.map((v, i) => <td key={i} style={{ ...td, ...(i ? {} : first), background: '#f8fafc', fontWeight: 900, borderBottom: 0, color: typeof v === 'number' && v < 0 ? BAD : C.ink }}>{typeof v === 'number' ? Math.round(v).toLocaleString('en-IN').replace('-', '−') : v}</td>)}</tr></tfoot></table></div>;
}
const Side = ({ t, l, sum }) => <div><Head right={rs(sum)}>{t}</Head>{l.map(x => <div key={x.l} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '6px 0', borderTop: `1px dashed ${C.line}`, fontSize: 13.5 }}><span style={{ minWidth: 0 }}>{x.l}{x.own && <span style={small}> (घर, पर्सनल)</span>}</span><b style={{ whiteSpace: 'nowrap' }}>{rs(x.v)}</b></div>)}</div>;

/** अभी क्या भरना बाक़ी है: पूरा होते ही यह डिब्बा हट जाता है */
function Todo({ d, go }) {
  const l = [[d.need.loans, 'लोन और OD भरें', 'किस्त, ब्याज दर, कितना बाक़ी', 'loan'], [d.need.pens, 'पेंशन की रक़म भरें', '', 'loan'], [d.need.md, 'MD Automobile जोड़ें', 'या मुनाफ़ा हाथ से लिखें', 'link'], [d.need.fin, 'फ़ाइनेंस ऐप जोड़ें', 'या ब्याज की कमाई हाथ से लिखें', 'link']], left = l.filter(x => !x[0]).length; if (!left) return null;
  return <Box st={{ background: '#fffbeb', borderColor: '#fcd34d' }}><b style={{ fontSize: 15 }}>पूरा हिसाब दिखने में {left} काम बाक़ी</b>{l.map(([ok, t, s, tab]) => <button key={t} type="button" disabled={ok} onClick={() => go(tab)} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left', background: 'none', border: 0, borderTop: '1px solid #fde68a', padding: '10px 0', font: 'inherit', color: C.ink, cursor: ok ? 'default' : 'pointer', marginTop: 4 }}><span style={{ fontSize: 18 }}>{ok ? '✅' : '⬜'}</span><span style={{ flex: 1, minWidth: 0, fontWeight: 800, fontSize: 14, opacity: ok ? .6 : 1 }}>{t}{s && !ok && <span style={{ display: 'block', ...small, fontWeight: 500 }}>{s}</span>}</span>{!ok && <span style={{ color: C.blue, fontWeight: 900 }}>भरें ›</span>}</button>)}</Box>;
}

function Book({ d, m, setM, view, setView, go, nav }) {
  const i = d.rows.findIndex(r => r.m === m), r = d.rows[i], V = VIEWS.find(x => x[0] === view), T = d.tot, live = d.rows.at(-1)?.live, only = d.need.md || d.need.fin ? '' : 'सिर्फ़ VP Honda', [files, setFiles] = useState(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { setFiles(null); setMsg(''); }, [d, m]);
  const make = async () => { setBusy(true); setMsg('⏳ PDF बन रही है…'); try { const f = await (await import('../utils/ownerPdf')).ownerPdf(d, m); setFiles([f]); setMsg(''); } catch (e) { console.error(e); setMsg('⚠️ PDF नहीं बनी। ऐप एक बार बंद करके खोलें और फिर बनाएँ।'); } setBusy(false); };
  const send = async () => { const x = await shareFiles(files, `पूरा हिसाब ${monL(m)}`, `${monL(m)} का पूरा हिसाब`); setMsg(x.msg); };
  const app = (k, l, v) => <Stat key={k} l={l} v={d.need[k] ? <span style={{ color: tone(v) }}>{money(v)}</span> : 'जोड़ें ›'} onClick={() => (d.need[k] ? setView(k) : go('link'))} tone={d.need[k] ? tone(v) : '#f59e0b'} />, H = d.have.reduce((s, x) => s + x.v, 0), O = d.owe.reduce((s, x) => s + x.v, 0);
  return <>
    <Todo d={d} go={go} />
    <Box st={{ background: T.biz < 0 ? 'linear-gradient(135deg,#7f1d1d,#c62828)' : 'linear-gradient(135deg,#14532d,#15803d)', color: '#fff', border: 0 }}>
      <div style={{ fontSize: 14, fontWeight: 700 }}>{fyL(d.fy)} में {live ? 'अब तक ' : ''}{only || 'धंधे'} का {word(T.biz)}</div><div style={{ fontSize: 36, fontWeight: 900, lineHeight: 1.25 }}>{rs(Math.abs(T.biz))}</div>
      <div style={{ fontSize: 14, lineHeight: 1.5 }}>{T.all ? `${T.all} पूरे महीनों में से ${T.good} फ़ायदे में।` : ''}{live ? ` ${monL(d.cur)} अभी अधूरा है।` : ''}{T.int ? ` लोन और OD का ब्याज ${rs(T.int)} घटाकर।` : ' लोन और OD का ब्याज अभी नहीं घटा।'}</div></Box>
    <Grid min={148}><Stat l="VP Honda" v={d.noVp ? '—' : <span style={{ color: tone(T.vp) }}>{money(T.vp)}</span>} onClick={() => setView('vp')} tone={d.noVp ? '' : tone(T.vp)} />{app('md', 'MD Automobile', T.md)}{app('fin', 'फ़ाइनेंस', T.fin)}<Stat l="लोन, OD का ब्याज" v={d.need.loans ? <span style={{ color: BAD }}>{money(-T.int)}</span> : 'भरें ›'} onClick={() => go('loan')} tone={d.need.loans ? BAD : '#f59e0b'} /></Grid>
    <Box><Head right={V[1]}>📈 हर महीने मुनाफ़ा या घाटा</Head><div role="group" aria-label="किसका हिसाब" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>{VIEWS.map(([k, , , s]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} style={chip(view === k)}>{s}</button>)}</div>
      {d.rows.some(x => V[2](x) !== null) ? <Months key={`${view}${m}`} data={d.rows.map(x => ({ k: x.m, v: V[2](x) || 0 }))} on={m} onPick={setM} sign h={140} series={[{ k: 'v', l: 'मुनाफ़ा', cash: true }]} /> : <None>इसका कोई महीना अभी नहीं आया। "🔗 MD, फ़ाइनेंस" में जोड़ें या हाथ से लिखें।</None>}<p style={{ ...small, margin: '8px 0 0' }}>हरा ऊपर = मुनाफ़ा, लाल नीचे = घाटा। महीने पर दबाएँ, नीचे उसका पूरा पर्चा खुलेगा।</p></Box>
    {r && <Box><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><button type="button" aria-label="पिछला महीना" disabled={i <= 0} onClick={() => setM(d.rows[i - 1].m)} style={{ ...btn('#fff', C.ink, C.line), opacity: i <= 0 ? .35 : 1 }}>◀</button><h2 style={{ flex: 1, margin: 0, textAlign: 'center', fontSize: 17, fontWeight: 900 }}>🧾 {monL(m)}{r.live && <span style={{ display: 'block', fontSize: 12, color: '#b45309' }}>अधूरा, महीना चल रहा है</span>}</h2><button type="button" aria-label="अगला महीना" disabled={i >= d.rows.length - 1} onClick={() => setM(d.rows[i + 1].m)} style={{ ...btn('#fff', C.ink, C.line), opacity: i >= d.rows.length - 1 ? .35 : 1 }}>▶</button></div><div style={{ height: 8 }} /><Sheet d={d} r={r} go={go} />
      <p style={{ ...small, margin: '10px 0 0', lineHeight: 1.5 }}>आख़िरी रक़म बैंक का बैलेंस नहीं है। मुनाफ़े का कुछ पैसा गाड़ी, parts और उधारी में फँसा रहता है।</p></Box>}
    <Box><Head right="दाईं तरफ़ सरकाएँ">📋 {fyL(d.fy)} की पूरी टेबल: {V[1]}</Head><Table d={d} view={view} m={m} pick={setM} /></Box>
    {d.be && <Box st={{ background: '#eff6ff', borderColor: '#bfdbfe' }}><b style={{ fontSize: 15 }}>🏍️ महीने में क़रीब {d.be.n} गाड़ियाँ बिकें, तब VP Honda का ख़र्च निकलता है</b><div style={{ fontSize: 13.5, lineHeight: 1.55, marginTop: 4 }}>एक गाड़ी पर औसत {rs(d.be.per)} बचते हैं (गाड़ी, RTO, बीमा)। महीने का वेतन, किराया, ख़र्च और ब्याज {rs(d.be.fixed)} है, सर्विस की कमाई घटाकर। पिछले 6 महीने में औसत {d.be.avg.toLocaleString('en-IN')} गाड़ियाँ बिकीं।</div></Box>}
    {(d.have.length > 0 || d.owe.length > 0) && <Box><details><summary style={{ cursor: 'pointer', fontWeight: 900, fontSize: 15 }}>⚖️ आज पास में क्या है, देना कितना है</summary><Side t="📦 पास में, या लेना है" l={d.have} sum={H} /><Side t="💳 देना है" l={d.owe} sum={O} /><p style={{ ...small, margin: '10px 0 0' }}>बैंक और हाथ का पैसा इसमें नहीं है।</p></details></Box>}
    {d.note.length > 0 && <Box><Head>⚠️ यह देख लें</Head>{d.note.map(n => { const [ic, c, bg, bd] = LV[n.lv]; return <div key={n.t} style={{ background: bg, border: `1px solid ${bd}`, borderRadius: 11, padding: '9px 11px', marginTop: 8 }}><b style={{ color: c, fontSize: 14 }}>{ic} {n.t}</b><div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 2 }}>{n.x}</div>{n.to && <button type="button" onClick={() => (n.to[0] === '/' ? nav(n.to) : go(n.to))} style={{ ...btn('#fff', C.ink, bd), padding: '6px 12px', fontSize: 13, marginTop: 6 }}>खोलें ›</button>}</div>; })}</Box>}
    <Box><Head>📄 {monL(m)} और पूरे साल की PDF</Head>{!files ? <button type="button" onClick={make} disabled={busy} style={{ ...btn('#0f766e'), width: '100%', padding: 14, fontSize: 16 }}>{busy ? '⏳ बन रही है…' : '📄 PDF बनाएँ'}</button> : <div style={{ display: 'flex', gap: 8 }}><button type="button" onClick={() => down(files[0])} style={{ ...btn(C.navy), flex: 1, padding: 13 }}>⬇️ उतारें ({kb(files[0].size)})</button><button type="button" onClick={send} style={{ ...btn(C.green), flex: 1, padding: 13 }}>📤 भेजें</button></div>}{msg && <div role="status" style={{ fontSize: 13.5, fontWeight: 700, marginTop: 8 }}>{msg}</div>}
      <p style={{ ...small, margin: '10px 0 0', lineHeight: 1.5 }}>यह आपका अपना हिसाब है, audited नहीं। GST और Income Tax इसमें नहीं घटे हैं। CA के लिए "📘 साल की ITR" वाली रिपोर्ट भेजें।</p></Box>
  </>;
}

export default function OwnerBookPage() {
  const nav = useNavigate(), [sp, setSp] = useSearchParams(), tab = sp.get('tab') || '', [fy, setFy] = useState(0), [d, setD] = useState(null), [err, setErr] = useState(''), [m, setM] = useState(sp.get('m') || ''), [view, setView] = useState('biz'), [sync, setSync] = useState(false), now = useRef(0), pulled = useRef(new Set());
  const put = useCallback(x => { setD(x); setErr(''); setM(o => (x.rows.some(r => r.m === o) ? o : (x.rows.filter(r => !r.live && r.biz !== null).at(-1) || x.rows.at(-1))?.m || '')); }, []);
  const load = useCallback(() => { const k = ++now.current; return apiFetch(`/api/my-book${fy ? `?fy=${fy}` : ''}`).then(x => { if (k === now.current) put(x); return x; }).catch(e => { if (k === now.current) setErr(e.status === 404 || /404/.test(e.message) ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message); }); }, [fy, put]);
  // जुड़े ऐप का हिसाब 10 मिनट से पुराना हो तो पीछे से ताज़ा करो. पन्ना पुराने आँकड़ों से तुरंत खुल जाता है
  const pull = useCallback(async x => { setSync(true); const k = now.current; try { const r = await apiPost('/api/my-book/pull', { fy: x.fy }); if (k === now.current) put(r); } catch { /* पुराने आँकड़े दिख रहे हैं */ } setSync(false); }, [put]);
  useEffect(() => { load().then(x => { if (!x || pulled.current.has(x.fy)) return; if (Object.values(x.apps).some(a => a.on && (!a.at || Date.now() - Date.parse(a.at) > 6e5))) { pulled.current.add(x.fy); pull(x); } }); }, [load, pull]);
  useFresh(load);
  const go = t => { setSp(t ? { tab: t } : {}, { replace: true }); window.scrollTo(0, 0); }, y0 = d ? (+d.cur.slice(5, 7) >= 4 ? +d.cur.slice(0, 4) : +d.cur.slice(0, 4) - 1) : 0, years = useMemo(() => [y0, y0 - 1, y0 - 2].filter(y => y >= 2024), [y0]);
  return (
    <Page icon="💼" title="मेरा पूरा हिसाब" sub="VP Honda, MD Automobile, फ़ाइनेंस, लोन और पेंशन, सब एक जगह" color="#0f5132" max={920} right={<button type="button" onClick={() => (d ? pull(d) : load())} style={topBtn}>{sync ? '⏳ ताज़ा हो रहा है…' : '🔄 ताज़ा करें'}</button>}>
      <div role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>{TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => go(k)} style={chip(tab === k)}>{l}</button>)}</div>
      <Err>{err}</Err>
      {!d && !err && <Box><None>⏳ तीनों धंधों का हिसाब जोड़ा जा रहा है…</None></Box>}
      {d && !tab && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>{years.map(y => <button key={y} type="button" aria-pressed={d.fy === y} onClick={() => { setM(''); setFy(y); }} style={chip(d.fy === y)}>{fyL(y)}</button>)}</div>}
      {d?.miss?.length > 0 && <div style={{ ...card, background: '#fffaf0', fontSize: 13.5 }}>⚠️ यह हिस्सा अभी नहीं आया: {d.miss.join(', ')}। थोड़ी देर बाद ताज़ा करें।</div>}
      {d && (tab === 'loan' || tab === 'link' ? <Suspense fallback={<Box><None>खुल रहा है…</None></Box>}>{tab === 'loan' ? <OwnerLoans d={d} put={put} /> : <OwnerLink d={d} put={put} sync={sync} pull={() => pull(d)} />}</Suspense> : <Book d={d} m={m} setM={setM} view={view} setView={setView} go={go} nav={nav} />)}
    </Page>
  );
}
