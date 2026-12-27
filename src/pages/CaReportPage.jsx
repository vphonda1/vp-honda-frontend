// ════════════════════════════════════════════════════════════════════════════
// CaReportPage.jsx — 🧾 CA को तिमाही की GST रिपोर्ट 🆕      (route: /ca-report · सिर्फ़ मालिक)
// ════════════════════════════════════════════════════════════════════════════
// सिर्फ़ parts / accessories / सर्विस के Tax Invoice. गाड़ी के bill जान-बूझकर नहीं (routes/caReport.js भेजता ही नहीं).
// 1 तिमाही चुनो → 2 जोड़ और "देख लें" → 3 तीन file बनाओ → 4 WhatsApp / ईमेल.  हिसाब और file: utils/gstReport.js
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch, apiPost, apiPut } from '../utils/apiConfig';
import { C, Err, F, Page, btn, card, chip } from '../components/EntryKit';
import { Bars, GOOD, Grid, Head, Stat, small } from '../components/DashKit';
import { build, dmy, firstKey, hisaabXlsx, invoicesPdf, letter, quarterOf, reportPdf } from '../utils/gstReport';

const rs = n => `₹${(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`, RED = '#b91c1c', AMB = '#b45309';
const TONE = { red: ['🔴', RED, '#fef2f2', '#fecaca'], amber: ['🟡', AMB, '#fffbeb', '#fde68a'], info: ['ℹ️', '#1e40af', '#eff6ff', '#bfdbfe'] };
const FILES = [['reportPdf', '📄', 'GST Report (PDF)', 'दर, महीना, HSN और सारे bill की सूची'], ['hisaabXlsx', '📗', 'हिसाब (Excel)', 'bill-वार, HSN-वार और एक-एक part, जोड़ formula से'], ['invoicesPdf', '🧾', 'सारे Tax Invoice (PDF)', 'आपके ही format में, हर bill अपने पन्ने पर']];
const kb = n => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`);
const down = f => { const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); };
const b64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(f); });

export default function CaReportPage() {
  const nav = useNavigate(), [m, setM] = useState(null), [k, setK] = useState(firstKey), [X, setX] = useState(null), [err, setErr] = useState(''), [files, setFiles] = useState(null), [step, setStep] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), now = useRef('');
  useEffect(() => { apiFetch('/api/ca-report').then(setM).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)); }, []);
  const load = useCallback(() => { const q = quarterOf(k); now.current = k; setX(null); setFiles(null); setMsg(''); setErr('');
    apiFetch(`/api/ca-report/bills?from=${q.from}&to=${q.to}`).then(d => { if (now.current === k) setX(build(d, q)); }).catch(e => { if (now.current === k) setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message); }); }, [k]);
  useEffect(load, [load]);

  const make = async () => {
    setBusy(true); setMsg(''); setErr(''); const out = [];
    try { for (const [fn, , t] of FILES) { setStep(`⏳ ${t} बन रही है…`); out.push(await { reportPdf, hisaabXlsx, invoicesPdf }[fn](X, n => setStep(`⏳ Tax Invoice ${n} / ${X.T.n}`))); } setFiles(out); } catch (e) { console.error(e); setErr('file नहीं बन पाई। ऐप एक बार बंद करके खोलें और फिर बनाएँ।'); }
    setStep(''); setBusy(false);
  };
  const info = { q: k, n: X?.T.n, total: X?.T.total };
  // फ़ोन का WhatsApp PDF लेता है. Chrome Excel सीधे नहीं भेजने देता, तब Excel अलग से उतरती है
  const share = async () => {
    setMsg(''); const can = l => { try { return !!navigator.canShare?.({ files: l }); } catch { return false; } }, go = can(files) ? files : files.filter(f => can([f])), rest = files.filter(f => !go.includes(f)), text = letter(X, m?.name);
    if (!go.length || !can(go)) { files.forEach((f, i) => setTimeout(() => down(f), i * 700)); setMsg('✅ तीनों file उतर गईं। WhatsApp या ईमेल में 📎 से जोड़ें।'); return; }
    rest.forEach(down);
    try { await navigator.share({ files: go, title: `GST Report ${X.q.en}`, text }); setMsg(rest.length ? '✅ PDF चली गईं। Excel फ़ोन में उतर गई है, उसे उसी chat में 📎 से जोड़ दें।' : '✅ भेज दिया।'); apiPost('/api/ca-report/sent', info).then(r => setM(o => ({ ...o, ...r }))).catch(() => {}); }
    catch (e) { if (e.name !== 'AbortError') { files.filter(f => !rest.includes(f)).forEach((f, i) => setTimeout(() => down(f), i * 700)); setMsg('फ़ोन ने सीधे नहीं भेजा, इसलिए file उतार दी हैं। WhatsApp में 📎 से जोड़ें।'); } }
  };
  const mail = async () => {
    if (!window.confirm(`${X.q.hi} की तीनों file ${m.email} पर भेज दें?`)) return; setBusy(true); setMsg('⏳ ईमेल जा रहा है…');
    try { const r = await apiPost('/api/ca-report/mail', { ...info, subject: `V P HONDA: GST Report ${X.q.en} (Parts & Service)`, text: letter(X, m.name), files: await Promise.all(files.map(async f => ({ name: f.name, content: await b64(f) }))) }); setM(o => ({ ...o, ...r })); setMsg(`✅ ${r.to} पर चला गया।`); } catch (e) { setMsg(`⚠️ ${e.message}`); }
    setBusy(false);
  };

  const have = new Map((m?.quarters || []).map(q => [q.k, q])), first = firstKey(), keys = [...new Set([first, ...(m?.quarters || []).filter(q => q.n).map(q => q.k)])].sort().reverse().slice(0, 9), T = X?.T, red = X?.notes.filter(n => n.lv === 'red') || [];
  return <Page icon="🧾" title="CA को GST रिपोर्ट" sub="हर तिमाही, सिर्फ़ parts, accessories और सर्विस के bill" color="#0f766e">
    <div style={card}><b style={{ fontSize: 14.5 }}>1. कौन सी तिमाही?</b><div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 8 }}>{keys.map(x => { const q = quarterOf(x); return <button key={x} type="button" aria-pressed={x === k} onClick={() => setK(x)} disabled={busy} style={{ ...chip(x === k), textAlign: 'left' }}>{q.hi}<div style={{ fontSize: 11.5, fontWeight: 600, opacity: .85 }}>{q.fq}{have.get(x) ? ` · ${have.get(x).n} bill` : ''}</div></button>; })}</div></div>
    <Err>{err}</Err>{err && <button type="button" onClick={load} style={{ ...btn('#fff', C.ink, C.line), marginBottom: 10 }}>🔄 फिर से देखें</button>}
    {!X && !err && <div style={{ ...card, textAlign: 'center', padding: 26, color: C.sub }}>⏳ bill जोड़े जा रहे हैं…</div>}
    {X && !T.n && <div style={{ ...card, textAlign: 'center', padding: 22 }}><b>{X.q.hi} का कोई parts या सर्विस bill ऐप में नहीं है।</b><p style={{ ...small, margin: '6px 0 10px' }}>नई Veh_Details Excel इंपोर्ट केंद्र में डालें, bill अपने-आप आ जाएँगे।</p><button type="button" onClick={() => nav('/data-import')} style={btn(C.blue)}>📥 इंपोर्ट केंद्र</button></div>}
    {X && T.n > 0 && <>
      <div style={card}><b style={{ fontSize: 14.5 }}>2. {X.q.hi} का जोड़</b><div style={{ height: 8 }} />
        <Grid min={138}><Stat l="Tax Invoice" v={T.n} sub={X.lo ? `नंबर ${X.lo} से ${X.hi}` : ''} tone="#0f766e" /><Stat l="बिना GST की रक़म" v={rs(T.taxable)} sub="Taxable value" /><Stat l="GST" v={rs(T.cgst + T.sgst)} sub={`CGST ${rs(T.cgst)} + SGST ${rs(T.sgst)}`} tone={AMB} /><Stat l="कुल bill" v={rs(T.total)} sub={`आख़िरी bill ${dmy(X.last)}`} tone={GOOD} /></Grid>
        <Head right="बिना GST की रक़म">क्या बिका</Head><Bars rows={X.kinds.map(x => ({ l: x.n === 'Parts & Accessories' ? 'Parts, accessories' : /Oil/.test(x.n) ? 'Engine oil, lube' : 'सर्विस, लेबर, धुलाई', v: x.taxable }))} color="#0f766e" val={rs} />
        <Head>महीने से</Head><div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}><thead><tr>{['महीना', 'bill', 'बिना GST', 'GST', 'कुल'].map((h, i) => <th key={h} style={{ textAlign: i ? 'right' : 'left', padding: '5px 6px', borderBottom: `2px solid ${C.line}`, fontSize: 12.5, color: C.sub }}>{h}</th>)}</tr></thead><tbody>{X.months.map(x => <tr key={x.m}>{[x.m, x.n, rs(x.taxable), rs(x.cgst + x.sgst), rs(x.total)].map((v, i) => <td key={i} style={{ textAlign: i ? 'right' : 'left', padding: '6px', borderBottom: `1px solid ${C.line}`, fontWeight: i === 4 ? 800 : 500, whiteSpace: 'nowrap' }}>{i ? v : MON[+x.m.slice(5) - 1]}</td>)}</tr>)}</tbody></table></div></div>
      <div style={card}><b style={{ fontSize: 14.5 }}>3. भेजने से पहले देख लें</b>{X.notes.map(n => { const [i, c, bg, bd] = TONE[n.lv]; return <div key={n.t} style={{ background: bg, border: `1px solid ${bd}`, borderRadius: 11, padding: '9px 11px', marginTop: 8 }}><b style={{ color: c, fontSize: 14 }}>{i} {n.t}</b><div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 2, overflowWrap: 'anywhere' }}>{n.x}</div></div>; })}<p style={{ ...small, margin: '8px 0 0' }}>🟡 और ℹ️ वाली ज़्यादातर बातें CA की रिपोर्ट में भी लिखी जाती हैं।</p></div>
      <div style={card}><b style={{ fontSize: 14.5 }}>4. file बनाएँ और भेजें</b>
        {!files ? <><button type="button" onClick={make} disabled={busy} style={{ ...btn('#0f766e'), width: '100%', padding: 14, fontSize: 16, marginTop: 10 }}>{step || '📁 तीनों file बनाएँ'}</button>{red.length > 0 && !busy && <p style={{ ...small, color: RED, fontWeight: 700, margin: '8px 0 0' }}>ऊपर 🔴 वाली बात ठीक होने पर ही CA को आख़िरी रिपोर्ट भेजें।</p>}</>
          : <>{FILES.map(([fn, i, t, x], n) => <div key={fn} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: `1px dashed ${C.line}` }}><span style={{ fontSize: 24 }}>{i}</span><div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14 }}>{t}</b><div style={small}>{x} · {kb(files[n].size)}</div></div><button type="button" onClick={() => down(files[n])} aria-label={`${t} उतारें`} style={btn('#fff', C.ink, C.line)}>⬇️</button></div>)}
            <button type="button" onClick={share} disabled={busy} style={{ ...btn(C.green), width: '100%', padding: 14, fontSize: 16, marginTop: 12 }}>📤 CA को भेजें (WhatsApp)</button>
            {m?.email ? <button type="button" onClick={mail} disabled={busy} style={{ ...btn(C.blue), width: '100%', padding: 13, fontSize: 15, marginTop: 8 }}>📧 ईमेल करें: {m.email}</button> : <p style={{ ...small, margin: '8px 0 0' }}>सीधे ईमेल के लिए नीचे CA का ईमेल भरें।</p>}</>}
        {msg && <div role="status" style={{ fontWeight: 700, fontSize: 14, marginTop: 10 }}>{msg}</div>}</div>
    </>}
    {m && <CaBox m={m} done={r => setM(o => ({ ...o, ...r }))} />}
    {m?.sent?.length > 0 && <div style={card}><b style={{ fontSize: 14.5 }}>📬 पहले भेजी हुई</b>{m.sent.map(s => <div key={s.at} style={{ fontSize: 13.5, padding: '7px 0', borderTop: `1px dashed ${C.line}`, marginTop: 6 }}><b>{s.q ? quarterOf(s.q).hi : ''}</b> · {s.n} bill, {rs(s.total)}<div style={small}>{new Date(s.at).toLocaleString('hi-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })} · {s.how === 'mail' ? `ईमेल ${s.to}` : 'फ़ोन से भेजी'}</div></div>)}</div>}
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
