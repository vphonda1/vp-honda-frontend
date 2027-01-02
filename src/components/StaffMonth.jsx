// ════════════════════════════════════════════════════════════════════════════
// components/StaffMonth.jsx — 🎯 मेरा महीना: टारगेट, 100 में से अंक, चेतावनी, इनाम 🆕
// ════════════════════════════════════════════════════════════════════════════
//   MonthView   पूरा महीना स्क्रीन पर: अंक, टारगेट, हर दिन, महीने का काम, पिछले 6 महीने; फिर PDF (स्टाफ़ और मालिक दोनों)
//   TargetForm  टारगेट लिखना: फ़ॉर्म के काम गिनती में, बाक़ी अपने शब्दों में (हाँ / ठीक-ठाक / नहीं)
//   MyMonth     /sop?tab=month (स्टाफ़)     MiniMonth  login वाले popup में     TeamLines  मालिक के popup और Dashboard में
//   GateCard    🔒 कल का काम नहीं भरा: यहीं भरो, फिर हाज़िरी
// data: GET /api/sop/score…, नियम backend utils/staffScore.js
// ════════════════════════════════════════════════════════════════════════════
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ROLES, FORMS, YN, money, todayIST, fmtDay, MONTHS_HI, monthLabel } from '../utils/sopData';
import { C, btn, fld, card, pill, tFetch, post, Msg, Loading, Band, Tap3, Stars, ReportForm } from './SopCommon';
import { toneBox, TONES } from '../utils/ui3d';
const PaperSheet = lazy(() => import('./PaperSheet'));

export const GC = { best: ['#15803d', '#dcfce7'], good: ['#1d4ed8', '#dbeafe'], ok: ['#b45309', '#fef3c7'], poor: ['#b91c1c', '#fee2e2'] };
const NONE = ['#475569', '#f1f5f9'];
const PART = { target: ['🎯', 'टारगेट'], report: ['📝', 'रोज़ का फ़ॉर्म समय पर'], att: ['🕘', 'हाज़िरी और समय'], beh: ['🤝', 'व्यवहार (मालिक की राय)'], task: ['📋', 'दिए हुए काम पूरे'] };
export const monT = m => `${MONTHS_HI[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;
const itemOf = (role, k) => { const i = FORMS[role]?.items.find(y => y.k === k); return i ? { ...i, l: monthLabel(i.l) } : { l: k, t: 'num' }; };
const MS = ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'];
const show = (role, k, n) => (itemOf(role, k).t === 'money' ? money(n) : Number(n || 0).toLocaleString('en-IN'));
const barC = p => (p >= 100 ? '#15803d' : p >= 60 ? '#2a78d6' : '#d97706');
const nextMon = m => { const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 1)); return d.toISOString().slice(0, 7); };

export const Bar = ({ p, c, h = 10 }) => <div aria-hidden="true" style={{ height: h, background: '#e2e8f0', borderRadius: h / 2, overflow: 'hidden' }}><div style={{ width: `${Math.max(0, Math.min(100, p))}%`, height: h, borderRadius: h / 2, background: c || barC(p) }} /></div>;
export function Ring({ v, c, size = 92 }) {
  const r = 40, L = 2 * Math.PI * r;
  return <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={v === null ? 'अंक अभी नहीं बने' : `100 में से ${v} अंक`} style={{ flexShrink: 0 }}><circle cx="50" cy="50" r={r} fill="none" stroke="#e2e8f0" strokeWidth="11" />{v > 0 && <circle cx="50" cy="50" r={r} fill="none" stroke={c} strokeWidth="11" strokeLinecap="round" strokeDasharray={`${v / 100 * L} ${L}`} transform="rotate(-90 50 50)" />}<text x="50" y="53" textAnchor="middle" fontSize="27" fontWeight="900" fill="#0f172a">{v === null ? '–' : v}</text><text x="50" y="69" textAnchor="middle" fontSize="12" fill="#475569">/100</text></svg>;
}
export const GradePill = ({ x }) => { const [fg, bg] = x.careless ? GC.poor : x.grade ? GC[x.grade.k] : NONE; return <span style={{ ...pill(bg, fg), fontSize: 12.5 }}>{x.careless ? '🚨 लापरवाह' : x.grade ? `${x.grade.ic} ${x.grade.t}` : 'अभी नहीं बना'}</span>; };
const say = x => (x.target.full ? '🎉 शुभकामनाएँ! टारगेट पूरा हो गया।' : x.careless ? `${x.warn.n} चेतावनी से ${x.minus} अंक कटे हैं। रोज़ फ़ॉर्म भरने से रिज़ल्ट सुधरेगा।` : x.score === null ? 'हाज़िरी और रोज़ के फ़ॉर्म से अंक बनने शुरू होंगे।' : x.live && x.n.here < 5 ? 'महीने की शुरुआत है। 5 दिन काम होने पर रिज़ल्ट साफ़ दिखेगा।' : x.score >= 85 ? 'बहुत बढ़िया काम, इसी तरह बनाए रखें।' : x.score >= 70 ? 'अच्छा काम चल रहा है। थोड़ा और, तो एक्सीलेंट।' : 'रोज़ फ़ॉर्म भरें, समय पर आएँ और टारगेट पर ध्यान दें।');

// ── हर दिन ────────────────────────────────────────────────────────────────────
const DA = { in: ['आए', '#dcfce7'], late: ['देर से आए', '#fed7aa'], no: ['नहीं आए', '#fecaca'], leave: ['छुट्टी', '#fbcfe8'], sun: ['रविवार', '#f1f5f9'] };
const DR = { ok: ['✔', 'फ़ॉर्म भरा', '#15803d'], late: ['◐', 'फ़ॉर्म देर से', '#b45309'], miss: ['✘', 'फ़ॉर्म नहीं भरा', '#b91c1c'], half: ['…', 'फ़ॉर्म अधूरा', '#475569'] };
function Days({ x }) {
  const pad = (new Date(`${x.m}-01T12:00:00`).getDay() + 6) % 7;
  return (<>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', gap: 4, textAlign: 'center' }}>
      {['सो', 'मं', 'बु', 'गु', 'शु', 'श', 'र'].map(d => <div key={d} style={{ fontSize: 12, color: C.sub, fontWeight: 800 }}>{d}</div>)}
      {Array.from({ length: pad }, (_, i) => <div key={`p${i}`} />)}
      {x.days.map(d => <div key={d.d} title={[fmtDay(d.d), DA[d.a]?.[0], DR[d.r]?.[1]].filter(Boolean).join(', ')} style={{ background: DA[d.a]?.[1] || '#fff', border: `1px solid ${C.line}`, borderRadius: 8, padding: '4px 0', minHeight: 40, lineHeight: 1.25 }}><div style={{ fontSize: 13, fontWeight: 800 }}>{+d.d.slice(8)}</div><div style={{ fontSize: 14, fontWeight: 900, color: DR[d.r]?.[2] }}>{DR[d.r]?.[0] || ''}</div></div>)}
    </div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 10px', marginTop: 8, fontSize: 12.5 }}>{Object.values(DA).map(([t, bg]) => <span key={t}><i style={{ display: 'inline-block', width: 12, height: 12, borderRadius: 3, background: bg, border: '1px solid #cbd5e1', marginRight: 4, verticalAlign: -2 }} />{t}</span>)}{Object.values(DR).map(([s, t, c]) => <span key={t}><b style={{ color: c }}>{s}</b> {t}</span>)}</div>
  </>);
}
function Hist({ l }) {
  return <div style={{ display: 'grid', gridTemplateColumns: `repeat(${l.length},minmax(0,1fr))`, gap: 8, alignItems: 'end' }}>{l.map(h => <div key={h.m} style={{ textAlign: 'center' }}><div style={{ fontSize: 13, fontWeight: 900 }}>{h.s === null ? '–' : h.s}</div><div aria-hidden="true" style={{ height: 70, display: 'flex', alignItems: 'end', justifyContent: 'center' }}><div style={{ width: 24, height: Math.max(2, (h.s || 0) * .7), borderRadius: '4px 4px 0 0', background: h.s === null ? '#cbd5e1' : '#2a78d6' }} /></div><div style={{ fontSize: 12, color: C.sub, borderTop: `1px solid ${C.line}`, paddingTop: 3 }}>{MS[+h.m.slice(5) - 1]}</div></div>)}</div>;
}

// ── पूरा महीना ────────────────────────────────────────────────────────────────
export function MonthView({ x, owner, edit, onFree, tools = {} }) {
  const [pdf, setPdf] = useState(null), make = useCallback(fs => pdf(x, fs), [pdf, x]), c = x.careless ? GC.poor[0] : x.grade ? GC[x.grade.k][0] : NONE[0], T = x.target;
  const sums = Object.entries(x.sums || {}).filter(([k, n]) => n && ['num', 'money'].includes(itemOf(x.role, k).t)), top = Math.max(1, ...sums.filter(([k]) => itemOf(x.role, k).t === 'num').map(s => s[1]));
  return (<>
    <section style={{ ...card, borderLeft: `6px solid ${c}` }} aria-label="रिज़ल्ट">
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <Ring v={x.score} c={c} />
        <div style={{ minWidth: 0 }}><div style={{ fontSize: 13, color: C.sub, fontWeight: 700 }}>{monT(x.m)}{x.live ? ', अब तक' : ' का रिज़ल्ट'}</div><div style={{ margin: '4px 0 6px' }}><GradePill x={x} /></div><div style={{ fontSize: 14, lineHeight: 1.45 }}>{say(x)}</div></div>
      </div>
      <button type="button" onClick={() => import('../utils/paperForms').then(k => setPdf(() => k.monthPaper))} style={{ ...btn('#fff', C.blue, C.line), width: '100%', marginTop: 10 }}>📄 महीने की रिपोर्ट: PDF देखें, भेजें</button>
      {pdf && <Suspense fallback={null}><PaperSheet title={`📄 ${x.name}, ${monT(x.m)}`} name={`VP_Honda_${String(x.name).replace(/[^A-Za-z0-9]+/g, '_') || 'Staff'}_${x.m}`} make={make} close={() => setPdf(null)} /></Suspense>}
    </section>

    <section style={{ ...card, ...toneBox(TONES[0]) }}>
      <Band t={0}>🎯 {monT(x.m)} का टारगेट{T.p !== null ? `: ${T.p}%` : ''}</Band>
      {!T.rows.length && !T.free.length && <p style={{ fontSize: 14, margin: '2px 0 8px' }}>{T.need ? (x.parts.target === 0 ? <b style={{ color: '#b91c1c' }}>टारगेट नहीं लिखा, इसलिए इसके 35 में से 0 अंक हैं।</b> : `अभी टारगेट नहीं लिखा। ${fmtDay(T.by)} से पहले लिखें, नहीं तो इसके अंक 0 रहेंगे।`) : 'इस महीने का टारगेट नहीं लिखा गया।'}</p>}
      {T.rows.map(r => <div key={r.k} style={{ padding: '7px 0' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 14, marginBottom: 4 }}><b>{itemOf(x.role, r.k).l}</b><span style={{ whiteSpace: 'nowrap' }}><b>{show(x.role, r.k, r.done)}</b> / {show(x.role, r.k, r.n)} · <b style={{ color: r.p >= 100 ? '#15803d' : C.ink }}>{r.p}%</b></span></div><Bar p={r.p} c={barC(r.p >= 100 ? 100 : r.p / Math.max(1, T.pace) * 99)} />{tools.app?.[r.k] !== undefined && <div style={{ fontSize: 12.5, color: tools.app[r.k] < r.done ? '#b45309' : C.sub, marginTop: 3 }}>📲 पूरे showroom का ऐप में दर्ज: {show(x.role, r.k, tools.app[r.k])}{tools.app[r.k] < r.done ? ' (फ़ॉर्म में इससे ज़्यादा लिखा है, पूछ लें)' : ''}</div>}</div>)}
      {T.free.map((r, i) => <div key={i} style={{ padding: '8px 0', borderTop: `1px dashed ${C.line}`, display: 'flex', flexWrap: 'wrap', gap: '5px 8px', justifyContent: 'space-between', alignItems: 'center' }}><b style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{r.l}</b>{onFree ? <Tap3 label={r.l} v={r.st} onChange={v => onFree(i, v)} /> : <span style={{ fontWeight: 800, color: r.st ? YN[r.st][2] : C.sub }}>{r.st ? `${YN[r.st][0]} ${YN[r.st][1]}` : '⏳ बाक़ी'}</span>}</div>)}
      {x.live && T.rows.length > 0 && <div style={{ fontSize: 13, color: C.sub, marginTop: 3 }}>🏃 बीते दिनों के हिसाब से अब तक {T.pace}% होना चाहिए। अंक इसी रफ़्तार से बनते हैं।</div>}
      {T.note && <div style={{ fontSize: 13.5, marginTop: 4 }}>📝 {T.note}</div>}
      {(T.rows.length > 0 || T.free.length > 0) && <div style={{ fontSize: 12.5, color: T.ok ? '#15803d' : '#b45309', fontWeight: 700, marginTop: 5 }}>{T.ok ? '✅ मालिक ने पक्का किया' : '⏳ मालिक को देखना बाक़ी'}</div>}
      {edit}
    </section>

    <section style={{ ...card, ...toneBox(TONES[1]) }}>
      <Band t={1}>📊 अंक कहाँ से बने</Band>
      {Object.entries(PART).map(([k, [ic, l]]) => <div key={k} style={{ padding: '6px 0' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 14, marginBottom: 3 }}><span>{ic} {l}</span><b style={{ whiteSpace: 'nowrap' }}>{x.parts[k] === null ? 'अभी गिना नहीं' : `${x.parts[k]} / ${x.max[k]}`}</b></div><Bar p={(x.parts[k] || 0) / x.max[k] * 100} c="#2a78d6" /></div>)}
      <div style={{ fontSize: 14, fontWeight: 800, color: x.minus ? '#b91c1c' : C.sub, marginTop: 5 }}>⚠️ चेतावनी {x.warn.n}{x.minus ? `, ${x.minus} अंक कटे` : x.warn.n ? `, ${3 - x.warn.n} और हुईं तो 10 अंक कटेंगे` : ', कोई अंक नहीं कटा'}</div>
      <div style={{ fontSize: 12.5, color: C.sub, marginTop: 4 }}>जो हिस्सा अभी गिना नहीं गया, उसे छोड़कर बाक़ी को 100 माना है।</div>
    </section>

    {(x.warn.list.length > 0) && <section style={{ ...card, borderColor: '#fecaca', background: '#fff7f7' }}>
      <b style={{ fontSize: 15 }}>⚠️ चेतावनी के दिन</b>
      {x.warn.list.map(w => <div key={w.d} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, borderTop: `1px dashed ${C.line}`, padding: '7px 0', fontSize: 14 }}><span><b>{fmtDay(w.d)}</b> {w.k === 'miss' ? 'फ़ॉर्म नहीं भरा' : 'फ़ॉर्म अगले दिन भरा'}{w.off ? <b style={{ color: '#15803d' }}> · माफ़</b> : ''}</span>{tools.waive && <button type="button" onClick={() => tools.waive(w.d, !w.off)} style={{ ...btn('#fff', w.off ? '#b91c1c' : '#15803d', C.line), padding: '6px 10px' }}>{w.off ? 'माफ़ी हटाएँ' : '🙏 माफ़ करें'}</button>}</div>)}
    </section>}

    <section style={card}>
      <b style={{ fontSize: 15 }}>🗓️ हर दिन</b>
      <div style={{ fontSize: 13.5, margin: '2px 0 8px' }}><b>{x.n.here}</b> दिन आए ({x.n.work} काम के दिन) · देर <b>{x.n.late}</b> · फ़ॉर्म समय पर <b>{x.n.good}</b>{x.n.tasks > 0 && <> · दिए काम <b>{x.n.tasksDone}/{x.n.tasks}</b></>}</div>
      <Days x={x} />
    </section>

    <section style={{ ...card, ...toneBox(TONES[2]) }}>
      <Band t={2}>🧮 महीने भर में किया काम</Band>
      {!sums.length && <p style={{ fontSize: 14, margin: 0 }}>रोज़ के फ़ॉर्म जमा होंगे तो यहाँ जोड़ दिखेगा।</p>}
      {sums.map(([k, n]) => { const it = itemOf(x.role, k); return <div key={k} style={{ padding: '5px 0' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 14, marginBottom: it.t === 'num' ? 3 : 0 }}><span>{it.l}</span><b>{show(x.role, k, n)}</b></div>{it.t === 'num' && <Bar p={n / top * 100} c="#2a78d6" h={7} />}</div>; })}
    </section>

    {x.hist && <section style={card}><b style={{ fontSize: 15, display: 'block', marginBottom: 6 }}>📈 पिछले 6 महीने के अंक</b><Hist l={x.hist} /></section>}

    {tools.pay || <section style={{ ...card, background: '#f0fdf4', borderColor: '#bbf7d0' }}><b style={{ fontSize: 15 }}>🎁 इनाम</b>
      {x.pay.given.map(g => <div key={g.id} style={{ fontSize: 15, fontWeight: 900, color: '#15803d', marginTop: 4 }}>🎉 {g.type === 'bonus' ? 'बोनस' : 'इंसेंटिव'} {money(g.v)} मिला{g.note ? <span style={{ fontWeight: 600, color: C.sub, fontSize: 13 }}> · {g.note}</span> : ''}</div>)}
      {[['टारगेट पूरा होने पर', x.pay.rule.t], ['टारगेट 120% या ज़्यादा', x.pay.rule.x], ['एक्सीलेंट (85 अंक) पर', x.pay.rule.e]].filter(r => r[1]).map(([l, v]) => <div key={l} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginTop: 4 }}><span>{l}</span><b>{money(v)}</b></div>)}
      {x.pay.sum > 0 && !x.pay.given.length && <div style={{ fontSize: 14, fontWeight: 800, marginTop: 6 }}>अब तक के काम से {money(x.pay.sum)} बनता है। मालिक मंज़ूर करेंगे तब सैलरी में जुड़ेगा।</div>}
      {!x.pay.given.length && !x.pay.rule.t && !x.pay.rule.x && !x.pay.rule.e && <div style={{ fontSize: 14, marginTop: 4 }}>इनाम की रक़म मालिक तय करेंगे।</div>}
    </section>}
    {!owner && (x.beh.v > 0 || x.beh.note) && <section style={card}><b style={{ fontSize: 15 }}>👑 मालिक की राय</b><div>{x.beh.v > 0 && <Stars value={x.beh.v} size={22} />}</div>{x.beh.note && <div style={{ fontSize: 14 }}>{x.beh.note}</div>}</section>}
  </>);
}

// ── ✍️ टारगेट लिखना ───────────────────────────────────────────────────────────
export function TargetForm({ x, owner, onSaved, close }) {
  const ready = [...new Set([...(x.goals || []), ...x.target.rows.map(r => r.k)])];
  const [rows, setRows] = useState(() => Object.fromEntries(x.target.rows.map(r => [r.k, String(r.n)]))), [free, setFree] = useState(() => (x.target.free.length ? x.target.free.map(({ l, st }) => ({ l, st })) : [{ l: '', st: '' }])), [note, setNote] = useState(x.target.note || ''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  const save = async () => {
    setBusy(true); setMsg('');
    try { onSaved(await post('/api/sop/score/target', { staffId: x.id, month: x.m, rows: Object.entries(rows).map(([k, n]) => ({ k, n })), free, note })); }
    catch (e) { setMsg(`⚠️ ${e.message}`); setBusy(false); }
  };
  return (
    <div style={{ borderTop: `1px solid ${C.line}`, marginTop: 8, paddingTop: 8 }}>
      <b style={{ fontSize: 14.5 }}>{monT(x.m)} में कितना करना है</b>
      <div style={{ fontSize: 13, color: C.sub, marginBottom: 4 }}>जो लागू हो वही भरें। कितना हुआ, यह रोज़ के फ़ॉर्म से अपने-आप जुड़ेगा।</div>
      {!ready.length && <div style={{ fontSize: 13.5, margin: '4px 0' }}>पद तय नहीं है, इसलिए नीचे अपने शब्दों में लिखें।</div>}
      {ready.map(k => { const it = itemOf(x.role, k); return <label key={k} style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between', padding: '5px 0', fontSize: 14 }}><span style={{ fontWeight: 700 }}>{it.l}{x.last?.[k] > 0 && <span style={{ display: 'block', fontSize: 12.5, color: C.sub, fontWeight: 600 }}>पिछले महीने {show(x.role, k, x.last[k])}</span>}</span><input type="number" min="0" inputMode="decimal" value={rows[k] ?? ''} placeholder={it.t === 'money' ? '₹' : 'कितने'} aria-label={`${it.l} का टारगेट`} onChange={e => setRows(r => ({ ...r, [k]: e.target.value }))} style={{ ...fld, width: 118, flexShrink: 0 }} /></label>; })}
      <b style={{ fontSize: 14, display: 'block', marginTop: 8 }}>➕ और कोई टारगेट, अपने शब्दों में</b>
      {free.map((f, i) => <div key={i} style={{ padding: '5px 0' }}><div style={{ display: 'flex', gap: 6 }}><input value={f.l} maxLength={120} placeholder="जैसे: सारे पुराने फ़ॉलो-अप पूरे करूँगा" aria-label={`अपना टारगेट ${i + 1}`} onChange={e => setFree(l => l.map((y, j) => (j === i ? { ...y, l: e.target.value } : y)))} style={{ ...fld, flex: 1 }} /><button type="button" aria-label={`टारगेट ${i + 1} हटाएँ`} onClick={() => setFree(l => l.filter((_, j) => j !== i))} style={{ ...btn('#fff', '#b91c1c', C.line), padding: '6px 10px' }}>✕</button></div></div>)}
      {free.length < 12 && <button type="button" onClick={() => setFree(l => [...l, { l: '', st: '' }])} style={{ ...btn('#fff', C.ink, '#94a3b8'), width: '100%', marginTop: 3 }}>➕ एक और जोड़ें</button>}
      <textarea rows={2} value={note} maxLength={400} onChange={e => setNote(e.target.value)} placeholder="कोई बात लिखनी हो तो" aria-label="टारगेट की टिप्पणी" style={{ ...fld, width: '100%', marginTop: 8, resize: 'vertical' }} />
      <Msg m={msg} />
      <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>{close && <button type="button" onClick={close} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>रहने दें</button>}<button type="button" disabled={busy} onClick={save} style={{ ...btn(C.green), flex: 2, padding: 12 }}>{busy ? '⏳ सेव हो रहा है…' : owner ? '✅ टारगेट पक्का करें' : '✅ मेरा टारगेट भेजें'}</button></div>
    </div>
  );
}

// ── 👷 स्टाफ़ का अपना पन्ना ────────────────────────────────────────────────────
export function MyMonth() {
  const [sp] = useSearchParams(), cur = todayIST().slice(0, 7), [m, setM] = useState(/^\d{4}-\d\d$/.test(sp.get('m') || '') ? sp.get('m') : cur), [x, setX] = useState(null), [err, setErr] = useState(''), [form, setForm] = useState(false);
  useEffect(() => { let on = true; setX(null); setErr(''); setForm(false); tFetch(`/api/sop/score?month=${m}`).then(v => { if (on) setX(v); }).catch(e => { if (on) setErr(e.message); }); return () => { on = false; }; }, [m]);
  const free = async (i, st) => { const was = x; setX({ ...x, target: { ...x.target, free: x.target.free.map((f, j) => (j === i ? { ...f, st } : f)) } }); try { setX(await post('/api/sop/score/target', { month: m, rows: was.target.rows.map(({ k, n }) => ({ k, n })), free: was.target.free.map((f, j) => ({ l: f.l, st: j === i ? st : f.st })), note: was.target.note })); } catch (e) { setX(was); setErr(e.message); } };
  const can = x && !x.target.ok && m >= cur, none = x && !x.target.rows?.length && !x.target.free?.length;
  return (<>
    <div style={{ ...card, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><b style={{ fontSize: 15, flex: 1 }}>🎯 मेरा महीना</b><input type="month" value={m} max={nextMon(cur)} onChange={e => e.target.value && setM(e.target.value)} style={fld} aria-label="महीना" />{m === cur && <button type="button" onClick={() => setM(nextMon(cur))} style={{ ...btn('#fff', C.blue, C.line), padding: '7px 10px' }}>अगला महीना</button>}</div>
    <Msg m={err && `⚠️ ${err}`} />
    {!x ? !err && <Loading /> : !x.id ? <div style={card}>आपका नाम स्टाफ़ सूची में नहीं मिला। मालिक से कहें।</div>
      : <MonthView x={x} onFree={m === cur ? free : null} edit={can && (form || none ? <TargetForm x={x} onSaved={v => { setX(v); setForm(false); }} close={none ? null : () => setForm(false)} /> : <button type="button" onClick={() => setForm(true)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginTop: 8 }}>✏️ टारगेट बदलें</button>)} />}
  </>);
}

// ── login वाले popup में ───────────────────────────────────────────────────────
export function MiniMonth({ x, go }) {
  if (!x) return null;
  const c = x.careless ? GC.poor[0] : x.grade ? GC[x.grade.k][0] : NONE[0], T = x.target, none = !T.rows.length && !T.free.length;
  return (
    <section aria-label="मेरा महीना" style={{ border: `2px solid ${c}`, borderRadius: 14, padding: 11, marginBottom: 12, background: '#fff' }}>
      {T.full && <div style={{ background: '#dcfce7', color: '#166534', borderRadius: 10, padding: '9px 11px', fontWeight: 900, fontSize: 15, marginBottom: 9 }}>🎉 शुभकामनाएँ! आपने महीने का टारगेट पूरा कर लिया।</div>}
      {x.pay.given.length > 0 && <div style={{ background: '#dcfce7', color: '#166534', borderRadius: 10, padding: '8px 11px', fontWeight: 800, fontSize: 14, marginBottom: 9 }}>🎁 इस महीने {x.pay.given.map(g => `${g.type === 'bonus' ? 'बोनस' : 'इंसेंटिव'} ${money(g.v)}`).join(', ')} मिला</div>}
      <div style={{ display: 'flex', gap: 11, alignItems: 'center' }}>
        <Ring v={x.score} c={c} size={74} />
        <div style={{ flex: 1, minWidth: 0 }}><div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}><b style={{ fontSize: 15 }}>{monT(x.m)}</b><GradePill x={x} /></div>
          {none ? <div style={{ fontSize: 13.5, color: '#b45309', fontWeight: 700, marginTop: 5 }}>इस महीने का टारगेट अभी नहीं लिखा।</div> : <div style={{ marginTop: 6 }}><div style={{ fontSize: 13.5, marginBottom: 3 }}>🎯 टारगेट <b>{T.p}%</b> पूरा</div><Bar p={T.p} c={barC(T.p >= 100 ? 100 : T.p / Math.max(1, T.pace) * 99)} /></div>}
          {x.warn.n > 0 && <div style={{ fontSize: 13.5, color: '#b91c1c', fontWeight: 800, marginTop: 5 }}>⚠️ {x.warn.n} चेतावनी{x.minus ? `, ${x.minus} अंक कटे` : ' (3 पर अंक कटेंगे)'}</div>}
        </div>
      </div>
      {!none && T.rows.slice(0, 3).map(r => <div key={r.k} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13.5, borderTop: `1px dashed ${C.line}`, padding: '5px 0', marginTop: 3 }}><span>{itemOf(x.role, r.k).l}</span><b style={{ whiteSpace: 'nowrap' }}>{show(x.role, r.k, r.done)} / {show(x.role, r.k, r.n)}</b></div>)}
      <button type="button" onClick={() => go('/sop?tab=month')} style={{ ...btn(none ? C.green : '#fff', none ? '#fff' : C.blue, none ? C.green : C.line), width: '100%', marginTop: 8 }}>{none ? '🎯 महीने का टारगेट लिखें' : 'मेरा पूरा महीना देखें →'}</button>
    </section>
  );
}

// ── 👑 मालिक: हर स्टाफ़ एक पंक्ति में ───────────────────────────────────────────
export function TeamLines({ list, go }) {
  if (!list?.length) return <div style={{ fontSize: 13.5, color: C.sub }}>स्टाफ़ सूची ख़ाली है।</div>;
  return list.map((x, i) => { const c = x.careless ? GC.poor[0] : x.grade ? GC[x.grade.k][0] : NONE[0], none = !x.target.rows.length && !x.target.free.length; return (
    <button key={x.id} type="button" onClick={() => go(`/sop?tab=result&staff=${encodeURIComponent(x.id)}&m=${x.m}`)} style={{ display: 'flex', gap: 10, alignItems: 'center', width: '100%', background: 'none', border: 'none', borderTop: i ? `1px solid ${C.line}` : 'none', padding: '9px 0', textAlign: 'left', cursor: 'pointer', color: C.ink, font: 'inherit' }}>
      <span style={{ width: 42, height: 42, borderRadius: '50%', background: x.careless ? GC.poor[1] : x.grade ? GC[x.grade.k][1] : NONE[1], color: c, fontWeight: 900, fontSize: 16, display: 'grid', placeItems: 'center', flexShrink: 0 }}>{x.score ?? '–'}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'flex', flexWrap: 'wrap', gap: '3px 7px', alignItems: 'center' }}><b style={{ fontSize: 14.5 }}>{x.name}</b><GradePill x={x} /></span>
        <span style={{ display: 'block', fontSize: 13, margin: '4px 0 3px' }}>{none ? <span style={{ color: '#b45309', fontWeight: 700 }}>🎯 टारगेट नहीं लिखा</span> : <>🎯 टारगेट <b>{x.target.p}%</b>{x.target.ok ? '' : ' · पक्का करना बाक़ी'}</>} · 📝 {x.n.good}/{x.n.here} दिन{x.warn.n > 0 && <b style={{ color: '#b91c1c', whiteSpace: 'nowrap' }}> · ⚠️ {x.warn.n}</b>}{x.beh.avg > 0 ? ` · 🤝 ${x.beh.avg}/5` : ''}</span>
        {!none && <Bar p={x.target.p} c={barC(x.target.p >= 100 ? 100 : x.target.p / Math.max(1, x.target.pace) * 99)} h={7} />}
      </span><span aria-hidden="true" style={{ color: C.sub, fontSize: 20 }}>›</span>
    </button>); });
}

/** Dashboard: मालिक को पूरी टीम, कर्मचारी को अपना महीना. पहले पिछला याद रखा, फिर नया */
export function HomeTeam({ owner, ready }) {
  const KEY = owner ? 'vp_home_team' : 'vp_home_mine', nav = useNavigate(), cur = todayIST().slice(0, 7), [b, setB] = useState(() => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v?.m === cur ? v : null; } catch { return null; } });
  useEffect(() => { if (!ready) return undefined; let on = true; tFetch('/api/sop/score').then(v => { if (!on || !v?.m) return; const s = owner ? v : { ...v, days: [], hist: undefined }; setB(s); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* जगह न हो */ } }).catch(() => {}); return () => { on = false; }; }, [ready, owner, KEY]);
  if (!b) return null;
  if (!owner) return b.id ? <MiniMonth x={b} go={nav} /> : null;
  const L = b.staff || [], bad = L.filter(x => x.careless).length;
  return <section style={{ ...card, padding: '11px 13px' }} aria-label="स्टाफ़ का महीना"><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 2 }}><b style={{ fontSize: 16 }}>🏆 स्टाफ़ का महीना</b><button type="button" onClick={() => nav('/sop?tab=result')} style={{ ...btn('#fff', C.blue, C.line), padding: '6px 10px' }}>पूरा रिज़ल्ट →</button></div>{bad > 0 && <div style={{ fontSize: 13.5, color: '#b91c1c', fontWeight: 800 }}>🚨 {bad} लापरवाह: रोज़ का काम नहीं भर रहे</div>}<TeamLines list={L} go={nav} /></section>;
}

// ── 🔒 कल का काम पहले ─────────────────────────────────────────────────────────
export function GateCard({ gate, onDone, side }) {
  const [me, setMe] = useState(null), [err, setErr] = useState(''), [pick, setPick] = useState(''), nav = useNavigate(), key = me?.role || pick;
  useEffect(() => { tFetch('/api/sop/me').then(setMe).catch(e => setErr(e.message)); }, []);
  return (
    <section aria-label="कल का काम भरें" style={{ textAlign: 'left' }}>
      <div role="alert" style={{ background: '#fef2f2', border: '2px solid #dc2626', borderRadius: 14, padding: side ? '12px 78px 12px 12px' : 12, marginBottom: 10, color: '#7f1d1d', lineHeight: 1.5 }}>
        <div style={{ fontWeight: 900, fontSize: 17 }}>🔒 हाज़िरी अभी बंद है</div>
        <div style={{ fontSize: 15, fontWeight: 700 }}>पहले {gate.yest ? 'कल' : ''} ({fmtDay(gate.date)}) का काम भरें: उस दिन आपने क्या-क्या किया। जमा करते ही हाज़िरी खुल जाएगी।</div>
        <div style={{ fontSize: 14, marginTop: 5 }}>⚠️ इस महीने की चेतावनी <b>{gate.n}</b>{gate.n >= 3 ? <>: आपके <b>{gate.cut} अंक कट चुके हैं</b> और मालिक को "लापरवाह" दिख रहा है।</> : <>. तीसरी चेतावनी पर 10 अंक कटेंगे और मालिक को सूचना जाएगी।</>}</div>
      </div>
      <Msg m={err && `⚠️ ${err}`} />
      {!me ? !err && <Loading /> : !key ? <div style={card}><b>आपका पद तय नहीं है। अपना फ़ॉर्म चुनें:</b><div style={{ display: 'grid', gap: 6, marginTop: 8 }}>{Object.entries(ROLES).map(([k, r]) => <button key={k} type="button" onClick={() => setPick(k)} style={{ ...btn('#fff', C.ink, C.line), justifyContent: 'flex-start' }}>{r.icon} {r.full}</button>)}</div></div>
        : <ReportForm formKey={key} me={me} date={gate.date} targets={me.targets} compact onSaved={r => { if (r?.status === 'submitted') onDone(); }} />}
      <button type="button" onClick={() => nav('/leave?tab=mine')} style={{ background: 'none', border: 'none', color: C.blue, fontWeight: 700, fontSize: 13.5, padding: '8px 0', cursor: 'pointer' }}>उस दिन छुट्टी थी या कोई दिक़्क़त है? मालिक से माफ़ करवाएँ →</button>
    </section>
  );
}
/** पन्ने के लिए: बंद हो तो सिर्फ़ GateCard, वरना पन्ना */
export function AttGate({ on, children }) {
  const [g, setG] = useState(null);
  useEffect(() => { if (!on) return undefined; let ok = true; tFetch('/api/sop/gate').then(r => { if (ok) setG(r.gate); }).catch(() => {}); return () => { ok = false; }; }, [on]);
  if (!g) return children;
  return <div style={{ maxWidth: 720, margin: '0 auto', padding: '14px 12px 110px', background: '#fff', minHeight: '80vh' }}><GateCard side gate={g} onDone={() => setG(null)} /></div>;
}
