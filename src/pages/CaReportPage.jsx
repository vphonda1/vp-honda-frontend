// ════════════════════════════════════════════════════════════════════════════
// CaReportPage.jsx — 🧾 CA को तिमाही की GST रिपोर्ट 🆕      (route: /ca-report · सिर्फ़ मालिक)
// ════════════════════════════════════════════════════════════════════════════
// सिर्फ़ parts / accessories / सर्विस के Tax Invoice. गाड़ी के bill जान-बूझकर नहीं (routes/caReport.js भेजता ही नहीं).
// तीन हिस्से: 📤 CA को भेजें · 🔍 CA ने क्या भरा (components/GstCheck.jsx, ?tab=check) · 📘 साल की ITR (components/ItrYear.jsx, ?tab=itr)
// 1 तिमाही चुनो → 2 जोड़ और "देख लें" → 3 तीन file बनाओ → 4 WhatsApp / ईमेल.  हिसाब और file: utils/gstReport.js
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiDelete, apiFetch, apiPost, apiPut } from '../utils/apiConfig';
import { b64, down, kb, shareFiles } from '../utils/fileSend';
import { C, Err, F, Page, btn, card, chip, useFormQuery } from '../components/EntryKit';
import { Bars, GOOD, Grid, Head, Stat, small } from '../components/DashKit';
import { build, dmy, firstKey, hisaabXlsx, invoicesPdf, letter, milanXlsx, nosText, quarterOf, reportPdf } from '../utils/gstReport';
import GstCheck from '../components/GstCheck';
import ItrYear from '../components/ItrYear';

const rs = n => `₹${(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`, RED = '#b91c1c', AMB = '#b45309';
const TONE = { red: ['🔴', RED, '#fef2f2', '#fecaca'], amber: ['🟡', AMB, '#fffbeb', '#fde68a'], info: ['ℹ️', '#1e40af', '#eff6ff', '#bfdbfe'] };
const FILES = [['reportPdf', '📄', 'GST Report (PDF)', 'दर, महीना, HSN और सारे bill की सूची'], ['hisaabXlsx', '📗', 'हिसाब (Excel)', 'bill-वार, HSN-वार और एक-एक part, जोड़ formula से'], ['invoicesPdf', '🧾', 'सारे Tax Invoice (PDF)', 'आपके ही format में, हर bill अपने पन्ने पर']];

export default function CaReportPage() {
  const nav = useNavigate(), qs = useFormQuery(), [tab, setTab] = useState(() => (['check', 'itr'].includes(qs.get('tab')) ? qs.get('tab') : 'send')), [costs, setCosts] = useState(false), [m, setM] = useState(null), [k, setK] = useState(firstKey), [X, setX] = useState(null), [err, setErr] = useState(''), [files, setFiles] = useState(null), [step, setStep] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), now = useRef('');
  useEffect(() => { apiFetch('/api/ca-report').then(setM).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)); }, []);
  const load = useCallback(() => { const q = quarterOf(k); now.current = k; setX(null); setFiles(null); setMsg(''); setErr('');
    apiFetch(`/api/ca-report/bills?from=${q.from}&to=${q.to}`).then(d => { if (now.current === k) setX(build(d, q)); }).catch(e => { if (now.current === k) setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message); }); }, [k]);
  const year = tab === 'itr'; useEffect(() => { if (!year) load(); }, [load, year]);
  // बीच का bill नंबर रद्द हुआ था: CA की file में "cancelled"
  const cancelNo = async (no, id) => { setBusy(true); try { if (id) await apiDelete(`/api/ca-report/void/${id}`); else await apiPost('/api/ca-report/void', { no: String(no) }); load(); } catch (e) { setMsg(`⚠️ ${e.message}`); } setBusy(false); };

  const make = async () => {
    setBusy(true); setMsg(''); setErr(''); const out = [];
    try { for (const [fn, , t] of FILES) { setStep(`⏳ ${t} बन रही है…`); out.push(await { reportPdf, hisaabXlsx, invoicesPdf }[fn](X, fn === 'hisaabXlsx' ? { costs } : n => setStep(`⏳ Tax Invoice ${n} / ${X.T.n}`))); } setFiles(out); } catch (e) { console.error(e); setErr('file नहीं बन पाई। ऐप एक बार बंद करके खोलें और फिर बनाएँ।'); }
    setStep(''); setBusy(false);
  };
  const info = { q: k, n: X?.T.n, total: X?.T.total, nos: X ? nosText(X) : '' };
  const share = async () => { setMsg(''); const r = await shareFiles(files, `GST Report ${X.q.en}`, letter(X, m?.name)); setMsg(r.msg); if (r.sent) apiPost('/api/ca-report/sent', info).then(r => setM(o => ({ ...o, ...r }))).catch(() => {}); };
  const mail = async () => {
    if (!window.confirm(`${X.q.hi} की तीनों file ${m.email} पर भेज दें?`)) return; setBusy(true); setMsg('⏳ ईमेल जा रहा है…');
    try { const r = await apiPost('/api/ca-report/mail', { ...info, subject: `V P HONDA: GST Report ${X.q.en} (Parts & Service)`, text: letter(X, m.name), files: await Promise.all(files.map(async f => ({ name: f.name, content: await b64(f) }))) }); setM(o => ({ ...o, ...r })); setMsg(`✅ ${r.to} पर चला गया।`); } catch (e) { setMsg(`⚠️ ${e.message}`); }
    setBusy(false);
  };

  const milan = async () => { setBusy(true); try { const f = await milanXlsx(X); down(f); setMsg(`✅ ${f.name} उतर गई। इसे MD Automobile ऐप में डालें।`); } catch (e) { console.error(e); setMsg('⚠️ file नहीं बनी। दोबारा करें।'); } setBusy(false); };
  const done = new Set((m?.filed || []).filter(f => f.kind !== 'other').map(f => f.q)), have = new Map((m?.quarters || []).map(q => [q.k, q])), first = firstKey(), keys = [...new Set([first, ...(m?.quarters || []).filter(q => q.n).map(q => q.k)])].sort().reverse().slice(0, 9), T = X?.T, red = X?.notes.filter(n => n.lv === 'red') || [];
  return <Page icon="🧾" title="CA को GST रिपोर्ट" sub="तिमाही का GST, CA ने क्या भरा, और साल की ITR" color="#0f766e">
    <div role="tablist" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 7, marginBottom: 10 }}>{[['send', '📤 CA को भेजें'], ['check', '🔍 CA ने क्या भरा'], ['itr', '📘 साल की ITR']].map(([t, l]) => <button key={t} type="button" role="tab" aria-selected={tab === t} disabled={busy} onClick={() => { setTab(t); setMsg(''); }} style={{ ...btn(tab === t ? '#0f766e' : '#fff', tab === t ? '#fff' : C.ink, tab === t ? '#0f766e' : '#cbd5e1'), padding: '11px 4px', fontSize: 14, lineHeight: 1.3 }}>{l}</button>)}</div>
    {year && <ItrYear m={m} onSent={r => setM(o => ({ ...o, ...r }))} />}
    {!year && <><div style={card}><b style={{ fontSize: 14.5 }}>1. कौन सी तिमाही?</b><div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 8 }}>{keys.map(x => { const q = quarterOf(x); return <button key={x} type="button" aria-pressed={x === k} onClick={() => setK(x)} disabled={busy} style={{ ...chip(x === k), textAlign: 'left' }}>{q.hi}<div style={{ fontSize: 11.5, fontWeight: 600, opacity: .85 }}>{q.fq}{have.get(x) ? ` · ${have.get(x).n} bill` : ''}{done.has(x) ? ' · 🔍' : ''}</div></button>; })}</div></div>
    <Err>{err}</Err>{err && <button type="button" onClick={load} style={{ ...btn('#fff', C.ink, C.line), marginBottom: 10 }}>🔄 फिर से देखें</button>}
    {!X && !err && <div style={{ ...card, textAlign: 'center', padding: 26, color: C.sub }}>⏳ bill जोड़े जा रहे हैं…</div>}
    {X && tab === 'check' && <GstCheck k={k} X={X} m={m} busy={busy} onQuarter={setK} onFiled={(q, kind) => setM(o => ({ ...o, filed: [...(o?.filed || []), { q, kind }] }))} />}
    {X && tab === 'send' && !T.n && <div style={{ ...card, textAlign: 'center', padding: 22 }}><b>{X.q.hi} का कोई parts या सर्विस bill ऐप में नहीं है।</b><p style={{ ...small, margin: '6px 0 10px' }}>नई Veh_Details Excel इंपोर्ट केंद्र में डालें, bill अपने-आप आ जाएँगे।</p><button type="button" onClick={() => nav('/data-import')} style={btn(C.blue)}>📥 इंपोर्ट केंद्र</button></div>}
    {X && tab === 'send' && T.n > 0 && <>
      <div style={card}><b style={{ fontSize: 14.5 }}>2. {X.q.hi} का जोड़</b><div style={{ height: 8 }} />
        <Grid min={138}><Stat l="Tax Invoice" v={T.n} sub={X.lo ? `नंबर ${X.lo} से ${X.hi}` : ''} tone="#0f766e" /><Stat l="बिना GST की रक़म" v={rs(T.taxable)} sub="Taxable value" /><Stat l="GST" v={rs(T.cgst + T.sgst)} sub={`CGST ${rs(T.cgst)} + SGST ${rs(T.sgst)}`} tone={AMB} /><Stat l="कुल bill" v={rs(T.total)} sub={`आख़िरी bill ${dmy(X.last)}`} tone={GOOD} /></Grid>
        <Head right="बिना GST की रक़म">क्या बिका</Head><Bars rows={X.kinds.map(x => ({ l: x.n === 'Parts & Accessories' ? 'Parts, accessories' : /Oil/.test(x.n) ? 'Engine oil, lube' : 'सर्विस, लेबर, धुलाई', v: x.taxable }))} color="#0f766e" val={rs} />
        <Head>महीने से</Head><div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}><thead><tr>{['महीना', 'bill', 'बिना GST', 'GST', 'कुल'].map((h, i) => <th key={h} style={{ textAlign: i ? 'right' : 'left', padding: '5px 6px', borderBottom: `2px solid ${C.line}`, fontSize: 12.5, color: C.sub }}>{h}</th>)}</tr></thead><tbody>{X.months.map(x => <tr key={x.m}>{[x.m, x.n, rs(x.taxable), rs(x.cgst + x.sgst), rs(x.total)].map((v, i) => <td key={i} style={{ textAlign: i ? 'right' : 'left', padding: '6px', borderBottom: `1px solid ${C.line}`, fontWeight: i === 4 ? 800 : 500, whiteSpace: 'nowrap' }}>{i ? v : MON[+x.m.slice(5) - 1]}</td>)}</tr>)}</tbody></table></div></div>
      <div style={card}><b style={{ fontSize: 14.5 }}>3. भेजने से पहले देख लें</b>{X.notes.map(n => { const [i, c, bg, bd] = TONE[n.lv]; return <div key={n.t} style={{ background: bg, border: `1px solid ${bd}`, borderRadius: 11, padding: '9px 11px', marginTop: 8 }}><b style={{ color: c, fontSize: 14 }}>{i} {n.t}</b><div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 2, overflowWrap: 'anywhere' }}>{n.x}</div>{n.act === 'gap' && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7 }}>{X.gap.slice(0, 24).map(no => <button key={no} type="button" disabled={busy} onClick={() => cancelNo(no)} style={{ ...btn('#fff', C.ink, bd), padding: '6px 9px', fontSize: 12.5 }}>{no} रद्द था</button>)}</div>}</div>; })}{X.cut.length > 0 && <p style={{ ...small, margin: '8px 0 0' }}>रद्द लिखे नंबर: {X.cut.map(v => <button key={v.id} type="button" disabled={busy} onClick={() => cancelNo(v.no, v.id)} style={{ background: 'none', border: 0, padding: '2px 6px 2px 0', color: C.blue, fontWeight: 800, textDecoration: 'underline', cursor: 'pointer', fontSize: 12.5 }}>{v.no} (हटाएँ)</button>)}</p>}<p style={{ ...small, margin: '8px 0 0' }}>🟡 और ℹ️ वाली ज़्यादातर बातें CA की रिपोर्ट में भी लिखी जाती हैं।</p></div>
      <div style={card}><b style={{ fontSize: 14.5 }}>4. ख़रीद और ख़र्च</b>
        {X.B.list.length ? <><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}><Stat l="Parts, accessories की ख़रीद" v={rs(X.B.total)} sub={`${X.B.sup.length} सप्लायर`} /><Stat l="उस पर दिया GST" v={rs(X.B.gst)} sub="इसकी छूट (ITC) मिलती है" tone={GOOD} /></div>{X.B.sup.map(s => <div key={s.sup + s.kind} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13.5, padding: '5px 0', borderTop: `1px dashed ${C.line}`, marginTop: 5 }}><span>{s.sup}{s.kind === 'acc' ? ' (accessories)' : ''}</span><span><b>{rs(s.total)}</b> <span style={small}>{s.gst ? `GST ${rs(s.gst)}` : 'GST नहीं लिखा'}</span></span></div>)}<p style={{ ...small, margin: '8px 0 0' }}>यह सूची PDF और Excel दोनों में अपने-आप जाती है।</p></> : <p style={{ ...small, margin: '6px 0 0' }}>इस तिमाही की ख़रीद ऐप में नहीं है। Parts और accessories की ख़रीद की Excel डालने पर यहाँ आएगी।</p>}
        {X.costs.length > 0 && <label style={{ display: 'flex', gap: 9, alignItems: 'flex-start', marginTop: 11, fontSize: 14, fontWeight: 700 }}><input type="checkbox" checked={costs} disabled={busy} onChange={e => { setCosts(e.target.checked); setFiles(null); }} style={{ width: 20, height: 20, flex: 'none' }} /><span>दुकान के ख़र्च की सूची भी Excel में जोड़ें<div style={{ ...small, fontWeight: 500, lineHeight: 1.5 }}>{X.costs.length} ख़र्च, {rs(X.costs.reduce((s, x) => s + Number(x.a || 0), 0))}। वेतन और घर का ख़र्च कभी नहीं जाता।</div></span></label>}
        <details style={{ marginTop: 11 }}><summary style={{ fontWeight: 800, cursor: 'pointer', fontSize: 13.5, color: C.blue }}>GST में क्या-क्या जुड़ता है?</summary><div style={{ fontSize: 13.5, lineHeight: 1.6, marginTop: 6 }}>{[['📤 GSTR-1 में', 'सिर्फ़ बिक्री: VP Honda के parts, सर्विस bill और MD Automobile की गाड़ी, parts, सर्विस। ख़र्च यहाँ नहीं जाता।'], ['📥 GSTR-3B में', 'बिक्री पर बना GST, और उसमें से ख़रीद पर दिया GST घटता है (ITC)।'], ['✅ छूट मिल सकती है', 'Parts, accessories, गाड़ी की ख़रीद, और दुकान के वे ख़र्च जिनका GST वाला पक्का bill V P HONDA के GSTIN पर हो: औज़ार, computer, मोबाइल और internet, विज्ञापन, छपाई, मरम्मत, CA की फ़ीस।'], ['❌ छूट नहीं मिलती', 'वेतन, बिजली, petrol, चाय-नाश्ता, gift, घर का ख़र्च, और बिना GST वाला कच्चा bill।'], ['⚠️ CA से पूछें', 'दुकान का किराया: मकान मालिक का GST नंबर न हो तो भी किराये पर GST आपको भरना पड़ सकता है (RCM), फिर उसकी छूट मिलती है।']].map(([a, b]) => <p key={a} style={{ margin: '0 0 6px' }}><b>{a}:</b> {b}</p>)}</div></details></div>
      <div style={card}><b style={{ fontSize: 14.5 }}>5. file बनाएँ और भेजें</b>
        {!files ? <><button type="button" onClick={make} disabled={busy} style={{ ...btn('#0f766e'), width: '100%', padding: 14, fontSize: 16, marginTop: 10 }}>{step || '📁 तीनों file बनाएँ'}</button>{red.length > 0 && !busy && <p style={{ ...small, color: RED, fontWeight: 700, margin: '8px 0 0' }}>ऊपर 🔴 वाली बात ठीक होने पर ही CA को आख़िरी रिपोर्ट भेजें।</p>}</>
          : <>{FILES.map(([fn, i, t, x], n) => <div key={fn} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: `1px dashed ${C.line}` }}><span style={{ fontSize: 24 }}>{i}</span><div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14 }}>{t}</b><div style={small}>{x} · {kb(files[n].size)}</div></div><button type="button" onClick={() => down(files[n])} aria-label={`${t} उतारें`} style={btn('#fff', C.ink, C.line)}>⬇️</button></div>)}
            <button type="button" onClick={share} disabled={busy} style={{ ...btn(C.green), width: '100%', padding: 14, fontSize: 16, marginTop: 12 }}>📤 CA को भेजें (WhatsApp)</button>
            {m?.email ? <button type="button" onClick={mail} disabled={busy} style={{ ...btn(C.blue), width: '100%', padding: 13, fontSize: 15, marginTop: 8 }}>📧 ईमेल करें: {m.email}</button> : <p style={{ ...small, margin: '8px 0 0' }}>सीधे ईमेल के लिए नीचे CA का ईमेल भरें।</p>}</>}
        {msg && <div role="status" style={{ fontWeight: 700, fontSize: 14, marginTop: 10, overflowWrap: 'anywhere' }}>{msg}</div>}
        <div style={{ borderTop: `1px dashed ${C.line}`, marginTop: 12, paddingTop: 10 }}><button type="button" onClick={milan} disabled={busy} style={{ ...btn('#fff', '#6d28d9', '#c4b5fd'), width: '100%' }}>🔁 MD Automobile ऐप के लिए file</button><div style={{ ...small, marginTop: 5 }}>यह CA के लिए नहीं है। MD ऐप में डालने पर वह CA की return में से VP Honda के bill अलग पहचान लेता है।</div></div></div>
    </>}
    </>}
    {m && <CaBox m={m} done={r => setM(o => ({ ...o, ...r }))} />}
    {m?.sent?.length > 0 && <div style={card}><b style={{ fontSize: 14.5 }}>📬 पहले भेजी हुई</b>{m.sent.map(s => <div key={s.at} style={{ fontSize: 13.5, padding: '7px 0', borderTop: `1px dashed ${C.line}`, marginTop: 6 }}><b>{/^FY/.test(s.q) ? `साल ${s.q.slice(2)}-${String(+s.q.slice(4) + 1).padStart(2, '0')} की ITR` : s.q ? quarterOf(s.q).hi : ''}</b> · {s.n} bill, {/^FY/.test(s.q) ? 'मुनाफ़ा ' : ''}{rs(s.total)}<div style={small}>{new Date(s.at).toLocaleString('hi-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })} · {s.how === 'mail' ? `ईमेल ${s.to}` : 'फ़ोन से भेजी'}</div></div>)}</div>}
  </Page>;
}
const MON = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];

function CaBox({ m, done }) {
  const [f, setF] = useState({ name: m.name, email: m.email, phone: m.phone }), [msg, setMsg] = useState(''), S = k => v => setF(o => ({ ...o, [k]: v }));
  const save = async () => { setMsg('⏳'); try { done(await apiPut('/api/ca-report/set', f)); setMsg('✅ सेव हुआ'); } catch (e) { setMsg(`⚠️ ${e.message}`); } };
  return <details style={card} open={!m.email && !m.name}><summary style={{ fontWeight: 800, cursor: 'pointer', fontSize: 14.5 }}>👤 CA का नाम और ईमेल {m.name && `: ${m.name}`}</summary>
    <F l="CA का नाम" v={f.name} set={S('name')} maxLength={60} /><F l="ईमेल" type="email" inputMode="email" v={f.email} set={v => S('email')(v.trim())} hint="भर दें तो ऐप से सीधे ईमेल जाएगा" /><F l="मोबाइल" type="tel" inputMode="numeric" maxLength={10} v={f.phone} set={v => S('phone')(v.replace(/\D/g, ''))} />
    <button type="button" onClick={save} style={{ ...btn(C.navy), marginTop: 10 }}>सेव करें</button>{msg && <span role="status" style={{ marginLeft: 10, fontWeight: 700, fontSize: 13.5 }}>{msg}</span>}</details>;
}
