// ════════════════════════════════════════════════════════════════════════════
// OwnerBookPage.jsx — 💼 मेरा पूरा हिसाब (सिर्फ़ मालिक): /my-business   ?m=2026-11   ?tab=home | month | loan | match | link 🆕
//   (पहला)      components/OwnerOne.jsx: 📊 एक पेज में सब: महीने का ख़र्च, सैलरी, किराया, किस्त, मुनाफ़ा या घाटा, लोन, स्टॉक, प्रॉपर्टी, ग्राफ़ के साथ 🆕
//   home        components/OwnerHome.jsx: हर काम का बड़ा बटन, और एक table में क्या डालना है, CA को क्या गया
//   month       components/MonthBook.jsx: हर महीने कमाई, ख़र्च, ब्याज, मुनाफ़ा या घाटा, अलग-अलग और एक साथ; नीचे चुने महीने का पूरा पर्चा
//   loan        components/OwnerAccounts.jsx: बैंक खाते, OD, लोन, पेंशन, हर एक का अपना अपलोड बटन और पूरी डिटेल
//   match       components/MatchList.jsx: bill, Excel, GST, ITR, बैंक, लोन आपस में मिलते हैं या नहीं
//   link        components/OwnerLink.jsx: MD Automobile, फ़ाइनेंस ऐप से जोड़ना, या हाथ से
// GST और ITR के अपने अलग पेज हैं: pages/GstPage.jsx, pages/ItrPage.jsx · पक्के बिल: pages/BillsPage.jsx
// सारा हिसाब सर्वर पर: GET /api/my-book (backend utils/ownerBook.js) · PDF: utils/ownerPdf.js
// ════════════════════════════════════════════════════════════════════════════
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { Page, Err, topBtn } from '../components/EntryKit';
import { C, btn, card, chip, GOOD, BAD, small, monL, Head, None } from '../components/DashKit';
import { rs, rowsOf, colsOf, VIEWS, fyL } from '../utils/ownerView';
import { down, kb, shareFiles } from '../utils/fileSend';
import { useFresh } from '../utils/pollControl';
import OwnerOne from '../components/OwnerOne';

const OwnerHome = lazy(() => import('../components/OwnerHome')), OwnerAccounts = lazy(() => import('../components/OwnerAccounts')), MonthBook = lazy(() => import('../components/MonthBook')), MatchList = lazy(() => import('../components/MatchList')), OwnerLink = lazy(() => import('../components/OwnerLink'));
const TABS = [['', '📊 एक पेज में सब'], ['home', '📥 काम, अपलोड'], ['month', '📆 मुनाफ़ा, घाटा'], ['loan', '🏦 खाते, लोन, पेंशन'], ['match', '✅ मिलान'], ['link', '🔗 MD, फ़ाइनेंस']], LV = { red: ['🔴', '#b91c1c', '#fef2f2', '#fecaca'], amber: ['🟡', '#b45309', '#fffbeb', '#fde68a'], info: ['ℹ️', '#1e40af', '#eff6ff', '#bfdbfe'] };
const tone = v => (v < 0 ? BAD : GOOD), Box = ({ children, st, id }) => <section id={id} style={{ ...card, padding: 14, scrollMarginTop: 66, ...st }}>{children}</section>;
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

/** हर महीने का स्टेटमेंट, और नीचे चुने हुए महीने की एक-एक मद */
function Book({ d, m, setM, go, nav }) {
  const i = d.rows.findIndex(r => r.m === m), r = d.rows[i], [view, setView] = useState('biz'), [files, setFiles] = useState(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false); useEffect(() => { setFiles(null); setMsg(''); }, [d, m]);
  const make = async () => { setBusy(true); setMsg('⏳ PDF बन रही है…'); try { const f = await (await import('../utils/ownerPdf')).ownerPdf(d, m); setFiles([f]); setMsg(''); } catch (e) { console.error(e); setMsg('⚠️ PDF नहीं बनी। ऐप एक बार बंद करके खोलें और फिर बनाएँ।'); } setBusy(false); };
  const send = async () => { const x = await shareFiles(files, `पूरा हिसाब ${monL(m)}`, `${monL(m)} का पूरा हिसाब`); setMsg(x.msg); }, H = d.have.reduce((s, x) => s + x.v, 0), O = d.owe.reduce((s, x) => s + x.v, 0);
  return <>
    <MonthBook d={d} m={m} setM={setM} go={go} />
    {r && <Box id="parcha"><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><button type="button" aria-label="पिछला महीना" disabled={i <= 0} onClick={() => setM(d.rows[i - 1].m)} style={{ ...btn('#fff', C.ink, C.line), opacity: i <= 0 ? .35 : 1 }}>◀</button><h2 style={{ flex: 1, margin: 0, textAlign: 'center', fontSize: 17, fontWeight: 900 }}>🧾 {monL(m)}: एक-एक मद{r.live && <span style={{ display: 'block', fontSize: 12, color: '#b45309' }}>अधूरा, महीना चल रहा है</span>}</h2><button type="button" aria-label="अगला महीना" disabled={i >= d.rows.length - 1} onClick={() => setM(d.rows[i + 1].m)} style={{ ...btn('#fff', C.ink, C.line), opacity: i >= d.rows.length - 1 ? .35 : 1 }}>▶</button></div><div style={{ height: 8 }} /><Sheet d={d} r={r} go={go} />
      <p style={{ ...small, margin: '10px 0 0', lineHeight: 1.5 }}>आख़िरी रक़म बैंक का बैलेंस नहीं है। मुनाफ़े का कुछ पैसा गाड़ी, parts और उधारी में फँसा रहता है।</p></Box>}
    <Box><details><summary style={{ cursor: 'pointer', fontWeight: 900, fontSize: 15 }}>📋 और बारीक table: गाड़ियाँ, वेतन, gift, पेंशन, किस्त</summary><div role="group" aria-label="किसकी table" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '10px 0' }}>{VIEWS.map(([k, , , s]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} style={chip(view === k)}>{s}</button>)}</div><Table d={d} view={view} m={m} pick={setM} /></details></Box>
    {d.be && <Box st={{ background: '#eff6ff', borderColor: '#bfdbfe' }}><b style={{ fontSize: 15 }}>🏍️ महीने में क़रीब {d.be.n} गाड़ियाँ बिकें, तब VP Honda का ख़र्च निकलता है</b><div style={{ fontSize: 13.5, lineHeight: 1.55, marginTop: 4 }}>एक गाड़ी पर औसत {rs(d.be.per)} बचते हैं (गाड़ी, RTO, बीमा)। महीने का वेतन, किराया, ख़र्च और ब्याज {rs(d.be.fixed)} है, सर्विस की कमाई घटाकर। पिछले 6 महीने में औसत {d.be.avg.toLocaleString('en-IN')} गाड़ियाँ बिकीं।</div></Box>}
    {(d.have.length > 0 || d.owe.length > 0) && <Box><details><summary style={{ cursor: 'pointer', fontWeight: 900, fontSize: 15 }}>⚖️ आज पास में क्या है, देना कितना है</summary><Side t="📦 पास में, या लेना है" l={d.have} sum={H} /><Side t="💳 देना है" l={d.owe} sum={O} /><p style={{ ...small, margin: '10px 0 0' }}>बैंक और हाथ का पैसा इसमें नहीं है।</p></details></Box>}
    {d.note.length > 0 && <Box><Head>⚠️ यह देख लें</Head>{d.note.map(n => { const [ic, c, bg, bd] = LV[n.lv]; return <div key={n.t} style={{ background: bg, border: `1px solid ${bd}`, borderRadius: 11, padding: '9px 11px', marginTop: 8 }}><b style={{ color: c, fontSize: 14 }}>{ic} {n.t}</b><div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 2 }}>{n.x}</div>{n.to && <button type="button" onClick={() => (n.to[0] === '/' ? nav(n.to) : go(n.to))} style={{ ...btn('#fff', C.ink, bd), padding: '6px 12px', fontSize: 13, marginTop: 6 }}>खोलें ›</button>}</div>; })}</Box>}
    <Box><Head>📄 {monL(m)} का पूरा पर्चा और साल की PDF</Head>{!files ? <button type="button" onClick={make} disabled={busy} style={{ ...btn('#0f766e'), width: '100%', padding: 14, fontSize: 16 }}>{busy ? '⏳ बन रही है…' : '📄 PDF बनाएँ'}</button> : <div style={{ display: 'flex', gap: 8 }}><button type="button" onClick={() => down(files[0])} style={{ ...btn(C.navy), flex: 1, padding: 13 }}>⬇️ उतारें ({kb(files[0].size)})</button><button type="button" onClick={send} style={{ ...btn(C.green), flex: 1, padding: 13 }}>📤 भेजें</button></div>}{msg && <div role="status" style={{ fontSize: 13.5, fontWeight: 700, marginTop: 8 }}>{msg}</div>}
      <p style={{ ...small, margin: '10px 0 0', lineHeight: 1.5 }}>यह आपका अपना हिसाब है, audited नहीं, और CA को नहीं जाता। GST और Income Tax इसमें नहीं घटे हैं।</p></Box>
  </>;
}

export default function OwnerBookPage() {
  const nav = useNavigate(), [sp, setSp] = useSearchParams(), tab = sp.get('tab') || (sp.get('m') ? 'month' : ''), [fy, setFy] = useState(0), [d, setD] = useState(null), [err, setErr] = useState(''), [m, setM] = useState(sp.get('m') || ''), [sync, setSync] = useState(false), now = useRef(0), pulled = useRef(new Set());
  const put = useCallback(x => { setD(x); setErr(''); setM(o => (x.rows.some(r => r.m === o) ? o : (x.rows.filter(r => !r.live && r.biz !== null).at(-1) || x.rows.at(-1))?.m || '')); }, []);
  const load = useCallback(() => { const k = ++now.current; return apiFetch(`/api/my-book${fy ? `?fy=${fy}` : ''}`).then(x => { if (k === now.current) put(x); return x; }).catch(e => { if (k === now.current) setErr(e.status === 404 || /404/.test(e.message) ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message); }); }, [fy, put]);
  // जुड़े ऐप का हिसाब 10 मिनट से पुराना हो तो पीछे से ताज़ा करो. पन्ना पुराने आँकड़ों से तुरंत खुल जाता है
  const pull = useCallback(async x => { setSync(true); const k = now.current; try { const r = await apiPost('/api/my-book/pull', { fy: x.fy }); if (k === now.current) put(r); } catch { /* पुराने आँकड़े दिख रहे हैं */ } setSync(false); }, [put]);
  useEffect(() => { load().then(x => { if (!x || pulled.current.has(x.fy)) return; if (Object.values(x.apps).some(a => a.on && (!a.at || Date.now() - Date.parse(a.at) > 6e5))) { pulled.current.add(x.fy); pull(x); } }); }, [load, pull]);
  useFresh(load); useEffect(() => { if (tab === 'docs') nav('/gst', { replace: true }); }, [tab, nav]); const qm = sp.get('m'); useEffect(() => { if (qm) setM(qm); }, [qm]);      // पुराना पता ?tab=docs अब GST का पेज है
  const go = t => { setSp(t ? { tab: t } : {}, { replace: true }); window.scrollTo(0, 0); }, y0 = d ? (+d.cur.slice(5, 7) >= 4 ? +d.cur.slice(0, 4) : +d.cur.slice(0, 4) - 1) : 0, years = useMemo(() => [y0, y0 - 1, y0 - 2].filter(y => y >= 2024), [y0]);
  return (
    <Page icon="💼" title="मेरा पूरा हिसाब" sub="ख़र्च, किस्त, मुनाफ़ा, लोन, स्टॉक, प्रॉपर्टी, सब एक जगह" color="#0f5132" max={920} right={<button type="button" onClick={() => (d ? pull(d) : load())} style={topBtn}>{sync ? '⏳ ताज़ा हो रहा है…' : '🔄 ताज़ा करें'}</button>}>
      <div role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>{TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => go(k)} style={chip(tab === k)}>{l}</button>)}</div>
      <Err>{err}</Err>
      {!d && !err && <Box><None>⏳ तीनों धंधों का हिसाब जोड़ा जा रहा है…</None></Box>}
      {d && tab !== 'link' && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>{years.map(y => <button key={y} type="button" aria-pressed={d.fy === y} onClick={() => { setM(''); setFy(y); }} style={chip(d.fy === y)}>{fyL(y)}</button>)}</div>}
      {d?.miss?.length > 0 && <div style={{ ...card, background: '#fffaf0', fontSize: 13.5 }}>⚠️ यह हिस्सा अभी नहीं आया: {d.miss.join(', ')}। थोड़ी देर बाद ताज़ा करें।</div>}
      {d && (!tab ? <OwnerOne key={d.fy} d={d} m={m} setM={setM} go={go} put={put} /> : <Suspense fallback={<Box><None>खुल रहा है…</None></Box>}>{tab === 'home' ? <OwnerHome key={d.fy} d={d} go={go} reload={load} put={put} setM={setM} /> : tab === 'loan' ? <OwnerAccounts key={d.fy} d={d} put={put} reload={load} /> : tab === 'match' ? <MatchList key={d.fy} d={d} /> : tab === 'link' ? <OwnerLink d={d} put={put} sync={sync} pull={() => pull(d)} /> : tab === 'month' ? <Book d={d} m={m} setM={setM} go={go} nav={nav} /> : null}</Suspense>)}
    </Page>
  );
}
