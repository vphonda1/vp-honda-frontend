// ════════════════════════════════════════════════════════════════════════════
// components/GstCheck.jsx — 🔍 "CA ने क्या भरा": return डालो, अपने bill से मिलान देखो 🆕   (CaReportPage का दूसरा हिस्सा)
// ════════════════════════════════════════════════════════════════════════════
// file फ़ोन में पढ़ी जाती है (utils/gstFiled.js), मिलान utils/gstMatch.js करता है, server पर सिर्फ़ आँकड़े रहते हैं (models/GstFiling.js).
// एक GST नंबर, दो ऐप: वही return दोनों ऐप में डालो. MD Automobile का हिसाब उसकी "Milan" Excel से या हाथ से लिखकर.
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiDelete, apiFetch, apiPost } from '../utils/apiConfig';
import { C, Err, btn, card, chip, fld } from './EntryKit';
import { Head, small } from './DashKit';
import { SHOP, dmy, quarterOf } from '../utils/gstReport';
import { ST, askText, compare, matchPdf } from '../utils/gstMatch';
import { waLink } from '../utils/birthdayMsg';
import { down, shareFiles } from '../utils/fileSend';

const rs = n => `${n < 0 ? '−' : ''}₹${Math.abs(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`, num = v => Number(String(v ?? '').replace(/[₹,\s]/g, '')) || 0;
const KIND = { r1: ['📄', 'GSTR-1 (बिक्री)'], r3b: ['📄', 'GSTR-3B (टैक्स और ITC)'], r2b: ['📥', 'GSTR-2B (सप्लायर के bill)'], reg: ['📗', 'CA की bill सूची'], other: ['🔁', 'MD Automobile का हिसाब'] };
const TONE = { red: ['🔴', '#b91c1c', '#fef2f2', '#fecaca'], amber: ['🟡', '#b45309', '#fffbeb', '#fde68a'], green: ['✅', '#166534', '#f0fdf4', '#bbf7d0'] };


function Upload({ label, sub, color, accept, multiple, busy, onFiles }) {
  const ref = useRef(null);
  return <div style={{ marginTop: 10 }}><button type="button" disabled={busy} onClick={() => ref.current?.click()} style={{ ...btn(color), width: '100%', padding: 14, fontSize: 15.5 }}>{label}</button><input ref={ref} type="file" accept={accept} multiple={multiple} aria-label={label} style={{ display: 'none' }} onChange={e => { const l = [...e.target.files]; e.target.value = ''; if (l.length) onFiles(l); }} /><div style={{ ...small, marginTop: 5, lineHeight: 1.5 }}>{sub}</div></div>;
}

/** MD ऐप में यह सुविधा आने तक: तीन दर का जोड़ हाथ से */
function Manual({ old, busy, onSave }) {
  const R = old?.R || {}, [f, setF] = useState({ 5: R['5']?.t || '', 18: R['18']?.t || '', 0: R['0']?.t || '', n: old?.n || '' }), any = [5, 18, 0].some(p => num(f[p]) > 0);
  const save = () => { const out = {}; let v = 0; for (const p of [5, 18, 0]) { const t = num(f[p]), h = Math.round(t * p / 2) / 100; if (t) { out[p] = { t, i: 0, c: h, s: h }; v += t + 2 * h; } } onSave({ R: out, n: Math.round(num(f.n)), v: Math.round(v * 100) / 100 }); };
  return <div style={{ background: '#f8fafc', border: `1px solid ${C.line}`, borderRadius: 11, padding: 10, marginTop: 8 }}><div style={{ ...small, marginBottom: 6 }}>MD Automobile की इस तिमाही की बिक्री, <b>बिना GST वाली रक़म</b>:</div>
    {[[5, 'GST 5% (electric गाड़ी)'], [18, 'GST 18% (parts, battery, सर्विस)'], [0, 'GST 0%'], ['n', 'कुल bill कितने']].map(([k, l]) => <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 7, fontSize: 13.5, fontWeight: 700 }}><span style={{ flex: 1 }}>{l}</span><input inputMode="decimal" value={f[k]} onChange={e => setF(o => ({ ...o, [k]: e.target.value }))} style={{ ...fld, width: 132, marginTop: 0, textAlign: 'right' }} /></label>)}
    <button type="button" disabled={busy || !any} onClick={save} style={{ ...btn(C.navy), opacity: any ? 1 : .5 }}>सेव करें</button></div>;
}

const Cell = ({ l, v, tone }) => <div style={{ minWidth: 0 }}><div style={{ fontSize: 11.5, color: C.sub }}>{l}</div><div style={{ fontWeight: 800, fontSize: 14, color: tone || C.ink, whiteSpace: 'nowrap' }}>{v}</div></div>;

function Bills({ title, list, only }) {
  const [n, setN] = useState(40), l = only ? list.filter(y => !['ok', 'fit'].includes(y.st) || y.diff || y.note?.startsWith('CA ने')) : list; if (!list.length) return null;
  return <><Head right={`${list.length} में से ${list.filter(y => ['ok', 'fit'].includes(y.st)).length} चढ़े`}>{title}</Head>
    {!l.length ? <p style={{ ...small, margin: '4px 0' }}>इसका कोई bill नहीं छूटा।</p> : l.slice(0, n).map(y => { const [i, t, c] = ST[y.st]; return <div key={y.no + y.d + y.n} style={{ display: 'flex', gap: 8, padding: '7px 0', borderTop: `1px dashed ${C.line}`, fontSize: 13.5 }}><div style={{ flex: 1, minWidth: 0 }}><b>{y.no}</b> · {y.n || '—'}<div style={small}>{y.d ? dmy(y.d) : ''}{y.note ? ` · ${y.note}` : ''}</div></div><div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><b>{rs(y.v)}</b><div style={{ fontSize: 12.5, fontWeight: 800, color: y.diff ? '#b45309' : c }}>{y.diff ? '🟡 रक़म अलग' : `${i} ${t}`}</div></div></div>; })}
    {l.length > n && <button type="button" onClick={() => setN(n + 100)} style={{ ...btn('#fff', C.ink, C.line), marginTop: 6 }}>और दिखाएँ ({l.length - n})</button>}</>;
}

export default function GstCheck({ k, X, m, busy: off, onQuarter, onFiled }) {
  const [files, setFiles] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState([]), [busy, setBusy] = useState(false), [all, setAll] = useState(false), [hand, setHand] = useState(false), now = useRef(''), cur = useRef([]);
  const load = useCallback(() => { now.current = k; setFiles(null); setErr(''); apiFetch(`/api/ca-report/filed?q=${k}`).then(l => { if (now.current === k) { cur.current = l; setFiles(l); } }).catch(e => { if (now.current === k) setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message); }); }, [k]);
  useEffect(load, [load]);
  const sent = (m?.sent || []).find(s => s.q === k && s.nos), R = useMemo(() => (files && X ? compare(X, files, sent) : null), [files, X, sent]);

  // GSTR-1 की JSON और PDF दोनों आएँ तो एक ही गिनो: ब्योरा JSON का, "भरी गई" का सबूत (ARN, तारीख़) PDF का
  const join = async (o, q, name) => {
    if (o.kind !== 'r1') return [o, name]; const x = (q === now.current ? cur.current : await apiFetch(`/api/ca-report/filed?q=${q}`)).find(f => f.kind === 'r1' && (f.fp === o.fp || !f.fp || !o.fp)); if (!x || (x.data.from === 'pdf') === (o.data.from === 'pdf')) return [x && x.data.pdfT ? { ...o, fp: x.fp, data: { ...o.data, pdfT: x.data.pdfT, arn: x.data.arn, filedOn: x.data.filedOn, draft: x.data.draft } } : o, name];
    const pdf = o.data.from === 'pdf' ? o.data : x.data, full = o.data.from === 'pdf' ? x.data : o.data; return [{ ...o, fp: x.fp || '', data: { ...full, pdfT: pdf.taxed, arn: pdf.arn, filedOn: pdf.filedOn, draft: pdf.draft } }, `${x.name.split(' + ')[0]} + ${name}`];
  };
  const keep = async (o0, n0) => { const q = o0.q || k, [o, name] = await join(o0, q, n0), r = await apiPost('/api/ca-report/filed', { q, kind: o.kind, fp: o.kind === 'other' || o.kind === 'reg' ? '' : o.fp, name, data: o.data }); if (q === now.current) { cur.current = [r, ...cur.current.filter(x => x.id !== r.id)]; setFiles(cur.current); } onFiled?.(q, o.kind); return q; };
  const add = async (list, slot) => {
    setBusy(true); const out = []; const { readFiled } = await import('../utils/gstFiled');
    for (const f of list) {
      setMsg([...out, ['⏳', `${f.name} पढ़ी जा रही है…`]]);
      try {
        const o = await readFiled(f, slot); if (o.gstin && o.gstin !== SHOP.gstin) throw Object.assign(new Error(`यह दूसरे GST नंबर (${o.gstin}) की file है। आपका नंबर ${SHOP.gstin} है।`), { say: true });
        o.data = { ...o.data, draft: o.draft === true, arn: o.arn || '', filedOn: o.filedOn || '' }; const q = await keep(o, f.name), other = q !== k;
        out.push(['✅', `${f.name}: ठीक से पढ़ी गई। यह ${KIND[o.kind][1]} है${other ? `, ${quarterOf(q).hi} की। इसलिए उसी तिमाही में रखी है।` : '।'}`, other ? q : '']);
      } catch (e) { console.error(e); out.push(['⚠️', `${f.name}: ${e.say || e.status || e.code === 'nolib' ? e.message : 'यह file पढ़ी नहीं गई। portal से दोबारा उतारें या JSON डालें।'}`]); }
    }
    setMsg(out); setBusy(false);
  };
  const manual = async x => { setBusy(true); try { await keep({ kind: 'other', q: k, data: { app: 'MD Automobile', bills: [], hsn: [], manual: x } }, 'हाथ से लिखा जोड़'); setHand(false); setMsg([['✅', 'MD Automobile का जोड़ सेव हुआ।']]); } catch (e) { setMsg([['⚠️', e.message]]); } setBusy(false); };
  const drop = async f => { if (!window.confirm(`"${f.name}" हटा दें? दोबारा कभी भी डाल सकते हैं।`)) return; try { await apiDelete(`/api/ca-report/filed/${f.id}`); cur.current = cur.current.filter(x => x.id !== f.id); setFiles(cur.current); setMsg([]); } catch (e) { setMsg([['⚠️', e.message]]); } };
  const [made, setMade] = useState(null); useEffect(() => setMade(null), [R]);      // पहले बनाओ, फिर भेजो: फ़ोन share की खिड़की बटन दबाते ही खोलता है
  const pdf = async () => { setBusy(true); setMsg([['⏳', 'मिलान की PDF बन रही है…']]); try { const f = await matchPdf(R, X); setMsg([]); setMade(f); } catch (e) { console.error(e); setMsg([['⚠️', 'PDF नहीं बनी। ऐप बंद करके खोलें और फिर बनाएँ।']]); } setBusy(false); };

  if (err) return <><Err>{err}</Err><button type="button" onClick={load} style={btn('#fff', C.ink, C.line)}>🔄 फिर से देखें</button></>;
  if (!files || !X) return <div style={{ ...card, textAlign: 'center', padding: 26, color: C.sub }}>⏳ देखा जा रहा है…</div>;
  const other = files.find(f => f.kind === 'other'), V = R?.verdict && TONE[R.verdict.lv], wait = busy || off;
  return <>
    <div style={card}><b style={{ fontSize: 14.5 }}>2. {X.q.hi} की file डालें</b>
      <Upload label="📥 CA से मिली file डालें" color="#0f766e" busy={wait} multiple accept=".pdf,.json,.zip,.xlsx,.xls,.xlsm,.csv,application/pdf,application/json" onFiles={l => add(l, 'ca')} sub="GSTR-1 (JSON, Excel या PDF), GSTR-3B की PDF, GSTR-2B की Excel, या CA की अपनी bill सूची। एक साथ कई file चुन सकते हैं।" />
      <Upload label="🔁 MD Automobile की file डालें" color="#7c3aed" busy={wait} accept=".xlsx,.xls,.xlsm,.csv" onFiles={l => add(l.slice(0, 1), 'other')} sub={<>GST नंबर एक है, इसलिए return में दोनों के bill होते हैं। MD ऐप की bill सूची डालने पर पता चलता है कौन सा किसका है। <button type="button" onClick={() => setHand(!hand)} style={{ background: 'none', border: 0, padding: 0, color: C.blue, fontWeight: 800, textDecoration: 'underline', cursor: 'pointer', fontSize: 12.5 }}>या जोड़ हाथ से लिखें</button></>} />
      {hand && <Manual old={other?.data?.manual} busy={wait} onSave={manual} />}
      {msg.length > 0 && <div role="status" style={{ marginTop: 10 }}>{msg.map(([i, t, q]) => <div key={t} style={{ fontSize: 13.5, fontWeight: 700, padding: '3px 0', overflowWrap: 'anywhere' }}>{i} {t} {q && <button type="button" onClick={() => onQuarter(q)} style={{ ...btn('#fff', C.blue, C.line), padding: '4px 9px', fontSize: 12.5 }}>वह तिमाही खोलें</button>}</div>)}</div>}
      {files.length > 0 && <div style={{ marginTop: 10 }}>{files.map(f => <div key={f.id} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '7px 0', borderTop: `1px dashed ${C.line}`, fontSize: 13.5 }}><span style={{ fontSize: 19 }}>{KIND[f.kind]?.[0]}</span><div style={{ flex: 1, minWidth: 0 }}><b>{KIND[f.kind]?.[1]}</b><div style={{ ...small, overflowWrap: 'anywhere' }}>{f.name}{f.data?.filedOn ? ` · भरी ${dmy(f.data.filedOn)}` : ''}</div></div><button type="button" disabled={wait} onClick={() => drop(f)} aria-label={`${f.name} हटाएँ`} style={{ ...btn('#fff', C.ink, C.line), padding: '7px 10px' }}>🗑️</button></div>)}</div>}
      <details style={{ marginTop: 10 }}><summary style={{ fontWeight: 800, cursor: 'pointer', fontSize: 13.5, color: C.blue }}>CA से कौन सी file माँगूँ?</summary><div style={{ fontSize: 13.5, lineHeight: 1.6, marginTop: 6 }}><p><b>सबसे अच्छी:</b> GSTR-1 की JSON या Excel। इसमें bill नंबर की कतार और HSN होते हैं, इसलिए एक-एक bill का पता चलता है।</p><p><b>GSTR-1 की PDF:</b> portal की PDF में ग्राहकों के bill अलग-अलग नहीं, सिर्फ़ कुल जोड़ होता है। ऐप जोड़ से हिसाब लगाता है कि कौन सा bill छूटा।</p><p><b>GSTR-3B की PDF:</b> कितना टैक्स भरा और ख़रीद का कितना GST वापस लिया (ITC)।</p><p><b>GSTR-2B की Excel:</b> कौन से सप्लायर ने आपके नाम से bill चढ़ाया।</p><a href={waLink(m?.phone, `नमस्ते${m?.name ? ` ${m.name} जी` : ''}, V P HONDA (GSTIN ${SHOP.gstin}) की ${X.q.hi} की ये file भेज दीजिए:\n\n1. GSTR-1 की JSON या Excel, और filed PDF\n2. GSTR-3B की filed PDF\n3. GSTR-2B की Excel\n\nV P HONDA, भोपाल\n9713394738`)} target="_blank" rel="noreferrer" style={{ ...btn(C.green), display: 'inline-block', textDecoration: 'none', marginTop: 8 }}>💬 CA से ये file माँगें</a></div></details>
    </div>
    {!R.F && !R.itc && <div style={{ ...card, textAlign: 'center', padding: 20 }}><b>CA की file डालते ही यहाँ पूरा मिलान दिखेगा।</b><p style={{ ...small, margin: '6px 0 0', lineHeight: 1.5 }}>क्या चढ़ा, क्या नहीं चढ़ा, क्यों, और कौन सा bill VP Honda का है और कौन सा MD Automobile का।</p></div>}
    {R.verdict && <>
      <div style={{ ...card, background: V[2], border: `1.5px solid ${V[3]}` }}><b style={{ fontSize: 18, color: V[1] }}>{V[0]} {R.verdict.t}</b><div style={{ fontSize: 14, marginTop: 4, lineHeight: 1.5 }}>{R.verdict.x}</div></div>
      <div style={card}><b style={{ fontSize: 14.5 }}>किसका कितना</b>{R.rows.map(r => { const off = Math.abs(r.d) > r.tol; return <div key={r.l} style={{ padding: '9px 0', borderTop: `1px dashed ${C.line}`, marginTop: 7 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}><b style={{ fontSize: 13.5 }}>{r.l}{r.est && <span style={{ fontWeight: 500, fontSize: 12, color: C.sub }}> (जोड़ से निकाला)</span>}</b><span style={{ fontSize: 13, fontWeight: 800, color: !off ? '#166534' : R.hasB || r.d < 0 ? '#b91c1c' : '#b45309' }}>{!off ? '✅ बराबर' : !R.hasB && r.d > 0 ? `बाक़ी ${rs(r.d)}` : r.d < 0 ? `${rs(-r.d)} कम` : `${rs(r.d)} ज़्यादा`}</span></div><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}><Cell l={`CA ने दिखाया`} v={rs(r.f)} tone="#0f766e" /><Cell l="VP Honda" v={rs(r.x)} /><Cell l="MD Automobile" v={R.hasB ? rs(r.y) : 'file डालें'} tone={R.hasB ? '' : C.sub} /></div></div>; })}<p style={{ ...small, margin: '6px 0 0' }}>"CA ने दिखाया" {R.from} से है। VP Honda में गाड़ी के bill नहीं गिने।{R.guess ? ' इस file में दर नहीं लिखी होती, इसलिए 18% और 5% का हिस्सा कुल रक़म और कुल GST से निकाला है।' : ''}</p></div>
      {R.why.length > 0 && <div style={card}><b style={{ fontSize: 14.5 }}>क्या नहीं मिला और क्यों</b>{R.why.map((w, i) => <div key={w.t + i} style={{ borderTop: `1px dashed ${C.line}`, padding: '9px 0 3px', marginTop: 7 }}><b style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{i + 1}. {w.t}</b> <span style={{ fontSize: 11.5, fontWeight: 800, borderRadius: 8, padding: '2px 7px', background: w.lv === 'sure' ? '#fee2e2' : '#fef3c7', color: w.lv === 'sure' ? '#991b1b' : '#92400e', whiteSpace: 'nowrap' }}>{w.lv === 'sure' ? 'हिसाब से पक्का' : 'अंदाज़ा'}</span><div style={{ fontSize: 13.5, lineHeight: 1.55, marginTop: 3, overflowWrap: 'anywhere' }}>{w.x}</div></div>)}</div>}
      <div style={card}><div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}><button type="button" aria-pressed={!all} onClick={() => setAll(false)} style={chip(!all)}>जो देखने हैं</button><button type="button" aria-pressed={all} onClick={() => setAll(true)} style={chip(all)}>सारे bill</button></div>
        <Bills key={`a${all}`} title="VP Honda के bill" list={R.bills} only={!all} /><Bills key={`b${all}`} title={`${R.nameB || 'MD Automobile'} के bill`} list={R.other} only={!all} />
        {R.manual && <p style={{ ...small, margin: '10px 0 0' }}>MD Automobile का सिर्फ़ जोड़ लिखा है, इसलिए उसके bill एक-एक करके नहीं दिखते।</p>}
        {R.stray.length > 0 && <><Head right={`${R.stray.length} bill`}>{R.hasB ? 'दोनों ऐप में नहीं' : 'VP Honda में नहीं'}</Head>{R.stray.slice(0, 60).map(x => <div key={x.no + x.d + x.t} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13.5, padding: '6px 0', borderTop: `1px dashed ${C.line}` }}><span><b>{x.no}</b> · {x.d ? dmy(x.d) : ''} {x.n}</span><b>{rs(x.v || x.t)}</b></div>)}</>}
        <p style={{ ...small, margin: '10px 0 0', lineHeight: 1.5 }}><b>चढ़ा</b>: bill नंबर CA की file में मिला। <b>जोड़ से मिला</b>: file में नंबर नहीं था, पर रक़म का जोड़ मिल गया। <b>पता नहीं</b>: इस file से नहीं दिखता, JSON या bill सूची चाहिए।</p></div>
      {R.hsn.some(h => Math.abs(h.d) > 5) && <details style={card}><summary style={{ fontWeight: 800, cursor: 'pointer', fontSize: 14.5 }}>HSN का फ़र्क़, पहले 4 अंक ({R.hsn.filter(h => Math.abs(h.d) > 5).length})</summary>{R.hsn.filter(h => Math.abs(h.d) > 5).slice(0, 40).map(h => <div key={h.h} style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr 1fr 1fr', gap: 5, padding: '7px 0', borderTop: `1px dashed ${C.line}`, marginTop: 5 }}><Cell l="HSN" v={h.h} /><Cell l="CA ने" v={rs(h.f)} /><Cell l="दोनों ऐप" v={rs(h.x + h.y)} /><Cell l="फ़र्क़" v={rs(h.d)} tone="#b91c1c" /></div>)}</details>}
    </>}
    {(R.r3 || R.itc) && <div style={card}><b style={{ fontSize: 14.5 }}>📥 ख़रीद का GST (ITC)</b><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, marginTop: 8 }}><Cell l="VP Honda की ख़रीद" v={rs(X.B.gst)} /><Cell l="GSTR-2B में" v={R.itc ? rs(R.itc.g) : 'file डालें'} /><Cell l="CA ने वापस लिया" v={R.r3 ? rs(R.r3.net) : 'file डालें'} tone="#0f766e" /></div>
      {R.itc?.sup.slice(0, 25).map(g => <div key={g.gstin} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13.5, padding: '6px 0', borderTop: `1px dashed ${C.line}`, marginTop: 5 }}><span style={{ minWidth: 0, overflowWrap: 'anywhere' }}><b>{g.name || g.gstin}</b><div style={small}>{g.n} bill{g.no ? ` · ${g.no} पर छूट नहीं` : ''}{R.buy.some(b => b.as === g.name) ? ' · VP Honda में मिला' : ''}</div></span><b style={{ whiteSpace: 'nowrap' }}>{rs(g.g)}</b></div>)}<p style={{ ...small, margin: '8px 0 0', lineHeight: 1.5 }}>GSTR-2B और 3B में दोनों ऐप की ख़रीद साथ होती है, गाड़ियों की ख़रीद भी। इसलिए VP Honda की रक़म से ज़्यादा होना ठीक है।</p></div>}
    {R.verdict && <div style={card}><b style={{ fontSize: 14.5 }}>रिपोर्ट</b>{!made ? <button type="button" onClick={pdf} disabled={wait} style={{ ...btn('#0f766e'), width: '100%', padding: 13, fontSize: 15, marginTop: 10 }}>📄 मिलान की PDF बनाएँ</button> : <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}><button type="button" onClick={() => shareFiles([made], made.name, '')} style={{ ...btn('#0f766e'), padding: 13 }}>📤 PDF भेजें</button><button type="button" onClick={() => down(made)} style={{ ...btn('#fff', C.ink, C.line), padding: 13 }}>⬇️ उतारें</button></div>}<a href={waLink(m?.phone, askText(R, X, m?.name))} target="_blank" rel="noreferrer" style={{ ...btn(C.green), display: 'block', textAlign: 'center', textDecoration: 'none', padding: 13, fontSize: 15, marginTop: 8 }}>💬 {R.why.length ? 'CA से ये बातें पूछें' : 'CA को बताएँ'} (WhatsApp)</a><p style={{ ...small, margin: '8px 0 0' }}>यह मिलान मदद के लिए है। आख़िरी बात CA से पक्की करें।</p></div>}
  </>;
}
