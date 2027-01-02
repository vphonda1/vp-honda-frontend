// ════════════════════════════════════════════════════════════════════════════
// ReportsPage.jsx — 🩺 Reports: क्या ख़राबी है, क्यों है, कैसे ठीक होगी · ⚙️ सारी सेटिंग्स · 🧰 औज़ार 🆕
// ════════════════════════════════════════════════════════════════════════════
// इसमें मिल गए: Diagnostic पेज और Admin औज़ार. /admin और /diagnostic भी यहीं आते हैं. सिर्फ़ मालिक.
//   ?tab=tools&open=space   💾 database की जगह (components/SpaceSpeed.jsx)
//   ?tab=      (ख़ाली) जाँच · set सेटिंग्स · tools औज़ार       ?open=att|leave|goal|service|popup|stamp|notif|login   सीधे वही सेटिंग
// server: GET /api/home/health (utils/health.js) · POST /api/home/fix · GET/PUT /api/home/settings (routes/home.js)
// ════════════════════════════════════════════════════════════════════════════
import { pageBg } from '../utils/ui3d';      // 🆕 🎨
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, apiFetch, apiPost, apiPut, API_BASE } from '../utils/apiConfig';
import { mergeInvoices } from '../utils/invoiceKey';
import { getStableLocation } from '../utils/stableGps';
import { StampBox } from '../components/VehicleBill';
import { C, btn, card, chip, fld, BAD, GOOD, small, None } from '../components/DashKit';
import { Space, Speed } from '../components/SpaceSpeed';

import SendNow from '../components/ReminderPushButton';
import { appVer, HOME } from '../utils/rightHome';

const ReminderHealth = lazy(() => import('../components/ReminderHealth'));
// 🆕 ऐप की अपनी ख़राबी और दुकान के बाक़ी काम अलग-अलग: दूसरे वाले ऐप की गड़बड़ी नहीं हैं
const APP = ['app', 'here'], isApp = x => APP.includes(x.a);
const LV = { 1: ['ज़रूरी', '#b91c1c', '#fef2f2'], 2: ['ध्यान दें', '#b45309', '#fffbeb'], 3: ['सुझाव', '#1d4ed8', '#eff6ff'] };
const TABS = [['', '🩺 जाँच'], ['set', '⚙️ सेटिंग्स'], ['tools', '🧰 औज़ार']];
const clock = ms => new Date(ms).toLocaleTimeString('hi-IN', { hour: 'numeric', minute: '2-digit' });
const getLS = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } };
const lsMB = () => { let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += (k.length + (localStorage.getItem(k) || '').length) * 2; } } catch { /* */ } return n / 1048576; };

/** इस फ़ोन की अपनी जाँच (सर्वर इसे नहीं देख सकता) */
async function phoneCheck(serverAt, ms, { took = 0, up = 0 } = {}) {
  const out = [], good = [], add = (lv, ic, t, why, fix, more = {}) => out.push({ a: 'here', k: `here:${t}`, lv, ic, t, why, fix, ...more });
  const skew = Math.abs(Date.now() - serverAt) / 60000; if (skew > 6 && ms < 20000) add(2, '🕒', `इस फ़ोन की घड़ी ${Math.round(skew)} मिनट ग़लत है`, 'हाज़िरी और रिमाइंडर का समय ग़लत दिख सकता है।', ['फ़ोन की Settings → Date & time → "Automatic" चालू करें।']); else good.push({ a: 'here', t: 'फ़ोन की घड़ी सही है' });
  // 🆕 देर का असली कारण: सर्वर सोया था, जाँच ही लंबी थी, या internet धीमा है. सिर्फ़ आख़िरी वाला गड़बड़ी है
  const s = v => Math.round(v / 1000), way = ms - took;
  if (ms > 15000 && up * 1000 < ms + 15000) good.push({ a: 'here', t: `सर्वर सो रहा था, जागने और जाँच में ${s(ms)} सेकंड लगे। अब तेज़ चलेगा` });
  else if (way > 8000) add(3, '🐢', `इस फ़ोन तक जवाब आने में ${s(way)} सेकंड लगे`, 'सर्वर जागा हुआ था और अपना काम कर चुका था, इसलिए देर internet की है।', ['Wi-Fi / mobile data बदलकर 🔄 दबाएँ।']);
  else if (ms > 15000) good.push({ a: 'here', t: `पूरी जाँच में ${s(ms)} सेकंड लगे, क्योंकि सारे bill और खाते पढ़े गए। बाक़ी पेज पर इसका असर नहीं` });
  else good.push({ a: 'here', t: `सर्वर ${(ms / 1000).toFixed(1)} सेकंड में जवाब दे रहा है` });
  const p = 'Notification' in window ? Notification.permission : 'none';
  if (p === 'denied') add(1, '🔕', 'इस फ़ोन में notification बंद है', 'सर्विस, पैसे और बीमा की याद इस फ़ोन पर नहीं आएगी।', ['Browser में पता लिखने की जगह के पास 🔒 दबाएँ → Permissions → Notifications → Allow।', 'ऐप install किया हो तो फ़ोन की Settings → Apps → VP Honda → Notifications चालू करें।']);
  else if (p === 'default') add(2, '🔔', 'इस फ़ोन पर notification चालू नहीं किया', 'बिना इसके याद नहीं आएगी।', ['सेटिंग्स → "इस फ़ोन पर रिमाइंडर" में चालू करें।'], { to: '/reports?tab=set&open=notif', btn: 'चालू करें' }); else if (p === 'granted') good.push({ a: 'here', t: 'इस फ़ोन पर notification चालू है' });
  const mb = lsMB(); if (mb > 4) add(1, '💾', `फ़ोन में ऐप की जगह भर रही है (${mb.toFixed(1)} MB / 5 MB)`, 'भर गई तो ऐप फ़ोन में कुछ याद नहीं रख पाएगा।', ['औज़ार → "Cache साफ़ करें"। सर्वर का data नहीं मिटता।'], { to: '/reports?tab=tools', btn: 'औज़ार खोलें' }); else good.push({ a: 'here', t: `फ़ोन में ऐप की जगह ठीक है (${mb.toFixed(1)} MB)` });
  const mine = [...getLS('invoices', []), ...getLS('generatedInvoices', [])];
  if (mine.length) { try { const db = await apiFetch('/api/invoices?lite=1'), n = mergeInvoices(db, mine).length - mergeInvoices(db, []).length; if (n > 0) add(1, '📴', `${n} bill सिर्फ़ इस फ़ोन में अटके हैं`, 'internet न होने पर बने थे और सर्वर तक नहीं पहुँचे। दूसरे फ़ोन पर नहीं दिखेंगे।', ['Invoice पेज खोलें, bill अपने-आप सर्वर पर जाने की कोशिश करेगा।', 'न जाए तो वही bill दोबारा सेव करें।'], { to: '/invoice-management', btn: 'Invoice पेज खोलें' }); else good.push({ a: 'here', t: 'कोई bill इस फ़ोन में अटका नहीं' }); } catch { /* ऊपर वाली जाँच में दिखेगा */ } }
  return { out, good };
}

/** 🆕 स्टाफ़ को: सूचना कैसे चालू करें, link के साथ */
const waUrl = p => `https://wa.me/91${p.p}?text=${encodeURIComponent(`नमस्ते ${p.n} जी, आपके फ़ोन में VP Honda ऐप की सूचना बंद है, इसलिए ग्राहकों की याद और सुबह के काम की PDF आपको नहीं मिल रही।\n\n1. यह link Chrome में खोलें: ${HOME}/reminders?notify=1\n2. अपने login से जाएँ।\n3. ऊपर पीली पट्टी में "🔔 सूचना चालू करें" दबाएँ, फिर Allow।\n\nएक मिनट का काम है।`)}`;

// ── 🩺 जाँच ──────────────────────────────────────────────────────────────────
function Problem({ x, area, fix, busy, start }) {
  const nav = useNavigate(), [open, setOpen] = useState(start), [w, c, bg] = LV[x.lv];
  return (
    <div style={{ background: bg, borderLeft: `4px solid ${c}`, borderRadius: 10, marginBottom: 7 }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} style={{ display: 'flex', gap: 9, alignItems: 'center', width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '10px 11px', cursor: 'pointer', color: C.ink, font: 'inherit' }}>
        <span style={{ fontSize: 19 }}>{x.ic}</span><span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 15, lineHeight: 1.4, overflowWrap: 'anywhere' }}>{x.t}</b><span style={{ ...small, display: 'block' }}><b style={{ color: c }}>{w}</b> · {area}</span></span><span aria-hidden="true" style={{ color: C.sub }}>{open ? '▲' : '▼'}</span>
      </button>
      {open && <div style={{ padding: '0 12px 12px', fontSize: 14 }}>
        <div style={{ lineHeight: 1.55 }}><b>क्यों:</b> {x.why}</div>
        {x.who?.length > 0 && <div style={{ ...small, marginTop: 5, lineHeight: 1.5 }}>जैसे: {x.who.join(' · ')}</div>}
        <div style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, padding: '9px 11px', marginTop: 8 }}>
          <b>✅ कैसे ठीक होगा</b>
          {x.fix.length > 1 ? <ol style={{ margin: '5px 0 0', paddingLeft: 20, lineHeight: 1.6, listStyle: 'decimal' }}>{x.fix.map((s, i) => <li key={i}>{s}</li>)}</ol> : <div style={{ marginTop: 4, lineHeight: 1.55 }}>{x.fix[0]}</div>}
          {x.act && <button type="button" disabled={busy} onClick={() => fix(x.act)} style={{ ...btn(C.green), marginTop: 9 }}>{busy ? 'ठीक हो रहा है…' : `🔧 ${x.btn}`}</button>}
          {!x.act && x.to && <button type="button" onClick={() => nav(x.to)} style={{ ...btn(C.navy), marginTop: 9 }}>{x.btn || 'खोलें'} →</button>}
        </div>
        {x.wa?.length > 0 && <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 9 }}>{x.wa.map(p => <a key={p.p} href={waUrl(p)} target="_blank" rel="noreferrer" style={{ ...btn('#128C7E'), textDecoration: 'none' }}>💬 {String(p.n).split(' ')[0]} को WhatsApp पर भेजें</a>)}</div>}
        {x.tech && <div style={{ ...small, marginTop: 7, fontFamily: 'monospace', overflowWrap: 'anywhere' }}>{x.tech}{x.at ? ` · आख़िरी बार ${new Date(x.at).toLocaleString('hi-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : ''}</div>}
      </div>}
    </div>
  );
}
const H3 = { fontSize: 16, fontWeight: 900, margin: '14px 0 7px' };
function Check() {
  const [d, setD] = useState(null), [here, setHere] = useState({ out: [], good: [] }), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [area, setArea] = useState(''), [ok, setOk] = useState(false), [cp, setCp] = useState(false);
  const load = useCallback(async fresh => {
    setBusy(true); setErr(''); const t0 = Date.now();
    try { const r = await apiFetch(`/api/home/health?ver=${appVer()}${fresh ? '&fresh=1' : ''}`), ms = Date.now() - t0; setD(r); setHere(await phoneCheck(r.at, ms, r)); }
    catch (e) { setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। backend वाली फ़ाइलें GitHub पर डालें और Render का Deploy पूरा होने दें।' : e.message); }
    setBusy(false);
  }, []);
  useEffect(() => { load(false); }, [load]);
  const fix = async what => { setBusy(true); try { const r = await apiPost('/api/home/fix', { what }); setMsg(r.say); await load(true); } catch (e) { setMsg(`⚠️ ${e.message}`); } setBusy(false); };
  const areas = { ...(d?.areas || {}), here: '📱 यह फ़ोन' }, bad = useMemo(() => [...(d?.bad || []), ...here.out].sort((a, b) => a.lv - b.lv), [d, here]), good = [...(d?.good || []), ...here.good];
  const sick = bad.filter(isApp), work = bad.filter(x => !isApp(x)), n = lv => work.filter(x => x.lv === lv).length, sickBig = sick.filter(x => x.lv < 3).length;
  // Claude को भेजने के लिए — ग्राहकों के नाम इसमें नहीं जाते
  const copy = async () => {
    const t = [`🩺 VP Honda जाँच रिपोर्ट · ${new Date().toLocaleString('hi-IN')}`, `ऐप की गड़बड़ी ${sick.length} · दुकान के बाक़ी काम ${work.length}`, ...[['📱 ऐप की गड़बड़ी', sick], ['📋 दुकान के बाक़ी काम (Excel, bill, parts, पैसा)', work]].flatMap(([h, l]) => ['', `${h}: ${l.length || 'कुछ नहीं ✅'}`, ...l.map((x, i) => `${i + 1}. [${LV[x.lv][0]}] ${x.t}\n   क्यों: ${x.why}${x.tech ? `\n   तकनीकी: ${x.tech}` : ''}`)]), '', `version: ${appVer() || '—'}`, `फ़ोन: ${navigator.userAgent}`].join('\n');
    try { await navigator.clipboard.writeText(t); } catch { const e = document.createElement('textarea'); e.value = t; document.body.appendChild(e); e.select(); document.execCommand('copy'); e.remove(); }
    setCp(true); setTimeout(() => setCp(false), 2500);
  };
  if (err) return <div role="alert" style={{ ...card, background: '#fef2f2', borderColor: '#fecaca', color: '#991b1b', fontWeight: 700 }}>❌ जाँच नहीं हो पाई: {err}<div style={{ marginTop: 8, color: C.ink, fontWeight: 600 }}>✅ कैसे ठीक होगा: internet देखें, एक मिनट रुकें, फिर दोबारा जाँचें।</div><button type="button" onClick={() => load(true)} style={{ ...btn('#991b1b'), marginTop: 9 }}>🔄 दोबारा जाँचें</button></div>;
  if (!d) return <div style={{ ...card, textAlign: 'center', padding: 36 }}><b>🩺 पूरे ऐप की जाँच हो रही है…</b><div style={{ ...small, marginTop: 4 }}>सर्वर, data, bill, parts, पैसा, स्टाफ़ और सेटिंग्स</div></div>;
  return (
    <>
      <section style={{ ...card, marginRight: 56, borderColor: sickBig ? '#fecaca' : '#bbf7d0' }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>{sickBig ? `🔴 ऐप में ${sickBig} गड़बड़ी` : '🟢 ऐप में कोई गड़बड़ी नहीं'}</h2>
        <div style={{ fontSize: 14.5, marginTop: 4 }}>{work.length ? <>📋 दुकान के <b>{work.length}</b> काम बाक़ी हैं{n(1) ? <>, <b style={{ color: BAD }}>{n(1)} ज़रूरी</b></> : ''}</> : '📋 दुकान का कोई काम बाक़ी नहीं'}</div>
        <div style={{ ...small, fontSize: 13.5, marginTop: 3 }}>{good.length} चीज़ें ठीक मिलीं · {clock(d.at)} की जाँच</div>
        <div style={{ display: 'flex', gap: 7, marginTop: 10, flexWrap: 'wrap' }}><button type="button" disabled={busy} onClick={() => { setMsg(''); load(true); }} style={btn(C.navy)}>{busy ? 'जाँच हो रही है…' : '🔄 दोबारा जाँचें'}</button><button type="button" onClick={copy} style={btn(cp ? C.green : '#fff', cp ? '#fff' : C.ink, C.line)}>{cp ? '✅ copy हो गई' : '📋 रिपोर्ट copy करें'}</button></div>
        {msg && <div role="status" style={{ marginTop: 8, fontWeight: 800, color: msg.startsWith('⚠️') ? BAD : GOOD }}>{msg}</div>}
        {d.miss?.length > 0 && <None>इन हिस्सों की जाँच नहीं हो पाई: {d.miss.join(', ')}। थोड़ी देर बाद फिर जाँचें।</None>}
      </section>
      {sick.length > 0 && <><h3 style={H3}>📱 ऐप और फ़ोन</h3>{sick.map((x, i) => <Problem key={x.k} start={i < 1 && x.lv < 3} x={x} area={areas[x.a]} fix={fix} busy={busy} />)}</>}
      {work.length > 0 && <><h3 style={H3}>📋 दुकान के बाक़ी काम</h3><div style={{ ...small, margin: '-3px 0 7px' }}>ये ऐप की ख़राबी नहीं हैं: Excel, bill, parts या पैसे में जो अधूरा है, वह ऐप ढूँढकर बता रहा है।</div>
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6 }}>{[['', 'सब'], ...Object.entries(areas)].filter(([k]) => !k || work.some(x => x.a === k)).map(([k, l]) => <button key={k} type="button" aria-pressed={area === k} onClick={() => setArea(k)} style={{ ...chip(area === k), whiteSpace: 'nowrap', flexShrink: 0 }}>{l} {k ? work.filter(x => x.a === k).length : work.length}</button>)}</div>
        {(work.some(x => x.a === area) ? work.filter(x => x.a === area) : work).map(x => <Problem key={x.k} start={false} x={x} area={areas[x.a]} fix={fix} busy={busy} />)}</>}
      <section style={card}>
        <button type="button" aria-expanded={ok} onClick={() => setOk(!ok)} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 900, fontSize: 15, cursor: 'pointer', color: C.ink, width: '100%', textAlign: 'left' }}>✅ ये {good.length} चीज़ें ठीक हैं {ok ? '▲' : '▼'}</button>
        {ok && good.map((g, i) => <div key={i} style={{ borderTop: `1px solid ${C.line}`, padding: '7px 0', fontSize: 14, marginTop: i ? 0 : 8 }}><span style={{ color: GOOD, fontWeight: 900 }}>✓</span> {g.t} <span style={small}>· {areas[g.a]}</span></div>)}
      </section>
    </>
  );
}

// ── ⚙️ सेटिंग्स ───────────────────────────────────────────────────────────────
const F = ({ l, hint, children }) => <label style={{ display: 'block', fontSize: 13.5, fontWeight: 800, marginBottom: 10, minWidth: 0 }}>{l}{children}{hint && <span style={{ ...small, display: 'block', fontWeight: 600, marginTop: 2 }}>{hint}</span>}</label>;
const In = ({ v, set, ...p }) => <input value={v ?? ''} onChange={e => set(e.target.value)} style={fld} {...p} />;
const two = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: '0 10px' };
function useForm(part, start, saved) {
  const [f, setF] = useState(start), [m, setM] = useState(''), [busy, setBusy] = useState(false), S = k => v => { setF(x => ({ ...x, [k]: v })); setM(''); };
  const save = async (value = f) => { setBusy(true); setM(''); try { const r = await apiPut('/api/home/settings', { part, value }); saved(r); setM('✅ सेव हो गया'); } catch (e) { setM(`⚠️ ${e.message}`); } setBusy(false); };
  const Foot = <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}><button type="button" disabled={busy} onClick={() => save()} style={btn(C.green)}>{busy ? 'सेव हो रहा है…' : 'सेव करें'}</button>{m && <span role="status" style={{ fontWeight: 800, fontSize: 14, color: m.startsWith('✅') ? GOOD : BAD }}>{m}</span>}</div>;
  return { f, setF, S, save, Foot, m, setM, busy };
}
function Att({ s, saved }) {
  const { f, setF, S, Foot, setM } = useForm('att', s.att, saved), [gps, setGps] = useState('');
  const here = async () => { setGps('📡 GPS पकड़ रहे हैं, 20 सेकंड खुले में खड़े रहें…'); try { const p = await getStableLocation({ maxMs: 25000, goodAcc: 12, minSamples: 6, onProgress: setGps }); setF(x => ({ ...x, lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) })); setGps(p.accuracy > 30 ? `⚠️ जगह मिली पर ±${p.accuracy} मीटर कच्ची है। दरवाज़े पर जाकर फिर लें।` : `✅ जगह मिल गई (±${p.accuracy} मीटर)। अब नीचे सेव दबाएँ।`); setM(''); } catch (e) { setGps(`⚠️ ${e.message}`); } };
  return <>
    <div style={{ border: `1px solid ${C.line}`, borderRadius: 10, padding: 10, marginBottom: 10, background: C.soft }}><b>📍 शोरूम की जगह:</b> {f.lat ? `${f.lat}, ${f.lng}` : 'नहीं भरी'}<div style={small}>शोरूम के दरवाज़े पर खड़े होकर दबाएँ।</div><button type="button" onClick={here} style={{ ...btn(C.blue), marginTop: 7 }}>📍 यही जगह लें</button>{gps && <div style={{ ...small, marginTop: 6, fontWeight: 700 }}>{gps}</div>}</div>
    <div style={two}><F l="कितने मीटर तक हाज़िरी लगे"><In v={f.radius} set={S('radius')} inputMode="numeric" /></F><F l="देर की कटौती ₹ (एक बार)"><In v={f.latePenalty} set={S('latePenalty')} inputMode="numeric" /></F></div>
    <div style={two}><F l="खुलने का समय"><In v={f.start} set={S('start')} type="time" /></F><F l="इसके बाद देर"><In v={f.late} set={S('late')} type="time" /></F><F l="बंद होने का समय"><In v={f.end} set={S('end')} type="time" /></F></div>
    <F l="वेतन कटने के नियम कब से" hint="इससे पहले के महीनों में ग़ैरहाज़िरी या देर पर कुछ नहीं कटता। ख़ाली = नियम बंद।"><In v={f.from} set={S('from')} type="date" /></F>{Foot}</>;
}
function Leave({ s, saved }) {
  const { f, S, Foot } = useForm('leave', s.leave, saved);
  return <><F l="पहली मंज़ूरी कौन दे" hint={f.managerId ? '' : s.leave.manager ? `अभी ऐप ने पद देखकर ${s.leave.manager} को माना है।` : 'कोई मैनेजर नहीं मिला, आवेदन सीधे आपके पास आते हैं।'}><select value={f.managerId} onChange={e => S('managerId')(e.target.value)} style={fld}><option value="">पद देखकर अपने-आप</option>{s.staff.map(p => <option key={p.id} value={p.id}>{p.name}{p.position ? ` (${p.position})` : ''}</option>)}</select></F>
    <div style={two}><F l="बिना मंज़ूरी छुट्टी की कटौती ₹" hint="दिन के वेतन के ऊपर"><In v={f.penalty} set={S('penalty')} inputMode="numeric" /></F><F l="यह नियम कब से"><In v={f.from} set={S('from')} type="date" /></F></div>{Foot}</>;
}
function Goal({ s, saved }) { const { f, S, Foot } = useForm('goal', s.goal, saved); return <><div style={two}><F l="महीने में कितनी गाड़ियाँ"><In v={f.sales} set={S('sales')} inputMode="numeric" /></F><F l="कितनी रक़म की बिक्री ₹ (चाहें तो)"><In v={f.amount} set={S('amount')} inputMode="numeric" /></F></div><None>Dashboard और सेल्स के popup में इसी से रफ़्तार दिखती है।</None>{Foot}</>; }
function Service({ s, saved }) {
  const { f, S, Foot, setF, setM } = useForm('service', s.service, saved);
  return <><div style={two}><F l="पहली सर्विस, बिक्री के कितने दिन बाद"><In v={f.firstDays} set={S('firstDays')} inputMode="numeric" /></F><F l="या कितने KM पर"><In v={f.firstKm} set={S('firstKm')} inputMode="numeric" /></F><F l="उसके बाद हर कितने दिन में"><In v={f.gapDays} set={S('gapDays')} inputMode="numeric" /></F><F l="या हर कितने KM में"><In v={f.gapKm} set={S('gapKm')} inputMode="numeric" /></F></div>
    <None>दिन और KM में से जो पहले पूरा हो, याद उसी पर आती है। 120 दिन / 5000 KM आपकी पुरानी सर्विस देखकर चुने गए हैं।</None><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-start' }}>{Foot}<button type="button" onClick={() => { setF({ firstDays: 30, firstKm: 1000, gapDays: 120, gapKm: 5000 }); setM('सेव दबाने पर लगेगा'); }} style={btn('#fff', C.ink, C.line)}>पहले जैसा भरें</button></div></>;
}
function Popup({ s, saved }) {
  const P = s.popup, [role, setRole] = useState(() => (s.staff.find(p => p.role !== 'other') || s.staff[0])?.role || 'sales'), [m, setM] = useState(''), [note, setNote] = useState({ notice: P.notice, noticeTill: P.noticeTill }), now = P.now[role] || [], people = r => s.staff.filter(p => p.role === r);
  const put = async (value, say) => { setM('…'); try { saved(await apiPut('/api/home/settings', { part: 'popup', value })); setM(say); } catch (e) { setM(`⚠️ ${e.message}`); } };
  // टिक तुरंत दिखे, सेव पीछे से; न हो पाए तो वापस पहले जैसा
  const flip = async k => {
    const list = now.includes(k) ? now.filter(x => x !== k) : [...now, k]; saved({ ...s, popup: { ...P, now: { ...P.now, [role]: list } } }); setM('…');
    try { saved(await apiPut('/api/home/settings', { part: 'popup', value: { role, list } })); setM('✅ सेव हो गया'); } catch (e) { saved(s); setM(`⚠️ ${e.message}`); }
  };
  return <>
    <div style={{ fontWeight: 900, fontSize: 14.5 }}>📢 सबके लिए संदेश</div><div style={small}>popup में सबसे ऊपर दिखेगा।</div>
    <textarea value={note.notice} maxLength={300} rows={2} onChange={e => setNote({ ...note, notice: e.target.value })} aria-label="सबके लिए संदेश" placeholder="जैसे: कल सुबह 9 बजे मीटिंग है" style={{ ...fld, resize: 'vertical' }} />
    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap', margin: '8px 0 14px' }}><F l="कब तक दिखे (ख़ाली = जब तक आप न हटाएँ)"><In v={note.noticeTill} set={v => setNote({ ...note, noticeTill: v })} type="date" /></F><button type="button" onClick={() => put(note, note.notice ? '✅ संदेश लग गया' : '✅ संदेश हट गया')} style={{ ...btn(C.green), marginBottom: 10 }}>संदेश सेव करें</button></div>
    <div style={{ fontWeight: 900, fontSize: 14.5 }}>👋 किस पद को क्या दिखे</div><div style={{ ...small, marginBottom: 7 }}>हाज़िरी, आपका दिया काम, छुट्टी और SOP रिपोर्ट सबको हमेशा दिखते हैं।</div>
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{Object.entries(P.roles).map(([k, l]) => <button key={k} type="button" aria-pressed={role === k} onClick={() => { setRole(k); setM(''); }} style={chip(role === k)}>{l}{people(k).length ? ` (${people(k).length})` : ''}</button>)}</div>
    <div style={{ ...small, margin: '7px 0' }}>{people(role).length ? people(role).map(p => p.name).join(', ') : 'इस पद पर अभी कोई नहीं।'} · पद ग़लत हो तो <a href="/sop?tab=settings" style={{ color: C.blue, fontWeight: 800 }}>SOP → पद व लक्ष्य</a> में बदलें।{role === 'service' && ' छुट्टी मंज़ूर करने वाले मैनेजर को शुरू से टीम, लक्ष्य और पैसे भी दिखते हैं, जब तक आप यहाँ कुछ न बदलें।'}</div>
    {Object.entries(P.parts).map(([k, x]) => { const on = now.includes(k); return <label key={k} style={{ display: 'flex', gap: 10, alignItems: 'center', borderTop: `1px solid ${C.line}`, padding: '9px 0', cursor: 'pointer' }}><input type="checkbox" checked={on} onChange={() => flip(k)} style={{ width: 20, height: 20, flexShrink: 0 }} /><span style={{ minWidth: 0 }}><b style={{ fontSize: 14.5 }}>{x.ic} {x.t}</b><span style={{ ...small, display: 'block' }}>{x.d}</span></span></label>; })}
    <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 8 }}><button type="button" onClick={() => put({ role, list: null }, '✅ शुरू वाला लग गया')} style={btn('#fff', C.ink, C.line)}>शुरू जैसा करें</button>{m && <span role="status" style={{ fontWeight: 800, fontSize: 14, color: m.startsWith('⚠️') ? BAD : GOOD }}>{m}</span>}</div>
  </>;
}
/** 📲 एक-एक रिमाइंडर किसके फ़ोन पर; सुबह की PDF सबको */
function Remind({ s, saved }) {
  const R = s.remind || { single: [], now: [], phones: [] }, [m, setM] = useState(''), ppl = [...s.staff, { id: 'admin-1', name: 'मालिक', position: '' }], now = R.now, on = id => R.phones.includes(id);
  const put = async single => { setM('…'); try { saved(await apiPut('/api/home/settings', { part: 'remind', value: { single } })); setM('✅ सेव हो गया'); } catch (e) { setM(`⚠️ ${e.message}`); } };
  return <>
    <div style={{ fontWeight: 900, fontSize: 14.5 }}>🔔 एक-एक ग्राहक वाले रिमाइंडर इनके फ़ोन पर</div><div style={{ ...small, marginBottom: 4 }}>{R.single.length ? 'आपने चुना है।' : now.length ? 'ऐप ने अपने-आप चुना है: प्रिया, नहीं तो रिसेप्शन वाले।' : 'प्रिया या रिसेप्शन का कोई नहीं मिला, इसलिए अभी सबके फ़ोन पर जाते हैं। नीचे से चुनें।'} किसी को सौंपा हुआ काम हमेशा उसी के फ़ोन पर जाता है।</div>
    {ppl.map(p => <label key={p.id} style={{ display: 'flex', gap: 10, alignItems: 'center', borderTop: `1px solid ${C.line}`, padding: '9px 0', cursor: 'pointer' }}><input type="checkbox" checked={now.includes(p.id)} onChange={() => put(now.includes(p.id) ? now.filter(x => x !== p.id) : [...now, p.id])} style={{ width: 20, height: 20, flexShrink: 0 }} /><span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14.5 }}>{p.name}</b>{p.position && <span style={small}> · {p.position}</span>}</span><span style={{ fontSize: 12.5, fontWeight: 800, color: on(p.id) ? GOOD : BAD, whiteSpace: 'nowrap' }}>{on(p.id) ? '📲 फ़ोन जुड़ा है' : '📵 फ़ोन नहीं जुड़ा'}</span></label>)}
    {R.single.length > 0 && <button type="button" onClick={() => put([])} style={{ ...btn('#fff', C.ink, C.line), marginTop: 6 }}>अपने-आप चुनने दें</button>}{m && <div role="status" style={{ fontWeight: 800, fontSize: 14, marginTop: 6, color: m.startsWith('⚠️') ? BAD : GOOD }}>{m}</div>}
    <div style={{ fontWeight: 900, fontSize: 14.5, marginTop: 14 }}>📄 आज के काम की PDF, रोज़ सुबह सबको</div><div style={{ ...small, marginBottom: 6 }}>जिनका फ़ोन जुड़ा है उन सबको एक सूचना जाती है। दबाने पर हर एक को साझे बड़े काम और अपने काम दिखते हैं।</div><SendNow />
    <div style={{ ...small, marginTop: 8, lineHeight: 1.6 }}><b>फ़ोन जोड़ना:</b> उनके फ़ोन में vp-honda-frontend.vercel.app खोलें, उनके login से जाएँ, रिमाइंडर पेज पर "🔔 इस फ़ोन पर चालू करें" दबाएँ।</div>
  </>;
}
const Notif = () => <div style={{ background: '#0f172a', borderRadius: 12, padding: 8 }}><Suspense fallback={<None>खुल रहा है…</None>}><ReminderHealth /></Suspense></div>;
const Login = () => <><p style={{ margin: '0 0 9px', lineHeight: 1.55 }}>अपना username, password, ईमेल और फ़ोन बदलें। स्टाफ़ का login स्टाफ़ पेज से ठीक होता है।</p><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button type="button" onClick={() => window.dispatchEvent(new Event('vp-account'))} style={btn(C.navy)}>🔑 मेरा login बदलें</button><a href="/staff-management" style={{ ...btn('#fff', C.ink, C.line), textDecoration: 'none' }}>👔 स्टाफ़ का login</a></div></>;
const PermsBox = lazy(() => import('../components/PermsBox')), CustSet = lazy(() => import('../components/CustSet')), wait = <None>खुल रहा है…</None>;      // 🆕
const SETS = [
  ['perms', '🔐', 'किसको क्या दिखे', s => (s.perms ? `${s.perms.staff.length} कर्मचारी${s.perms.staff.some(x => x.own) ? ` · ${s.perms.staff.filter(x => x.own).map(x => x.name.split(' ')[0]).join(', ')} का अलग` : ' · पद के हिसाब से'}` : 'सर्वर की नई फ़ाइलें चाहिए'), ({ s, saved }) => <Suspense fallback={wait}><PermsBox s={s} saved={saved} /></Suspense>],
  ['cust', '📱', 'ग्राहक ऐप', () => 'परिचय, group link, बाक़ी पैसे पर क्या छिपे', () => <Suspense fallback={wait}><CustSet /></Suspense>],
  ['att', '🕘', 'हाज़िरी, समय और GPS', s => `${s.att.radius} मीटर · ${s.att.late} के बाद देर · ${s.att.lat ? 'जगह भरी है' : 'जगह नहीं भरी'}`, Att],
  ['leave', '🌴', 'छुट्टी के नियम', s => `${s.leave.manager || 'मैनेजर नहीं'} · बिना मंज़ूरी ₹${s.leave.penalty}`, Leave],
  ['popup', '👋', 'स्टाफ़ का popup और संदेश', s => (s.popup.notice ? `📢 ${s.popup.notice}` : 'किस पद को खुलते ही क्या दिखे'), Popup],
  ['goal', '🎯', 'बिक्री का लक्ष्य', s => (s.goal.sales ? `महीने में ${s.goal.sales} गाड़ियाँ` : 'नहीं लिखा'), Goal],
  ['service', '🔧', 'सर्विस की याद कब आए', s => `पहली ${s.service.firstDays} दिन / ${s.service.firstKm} KM · फिर ${s.service.gapDays} दिन / ${s.service.gapKm} KM`, Service],
  ['stamp', '🔏', 'bill की मुहर और हस्ताक्षर', s => (s.stamp ? 'लगी है' : 'नहीं डाली'), ({ s, saved }) => <StampBox onChange={x => saved({ ...s, stamp: !!x })} />],
  ['remind', '📲', 'रिमाइंडर किसके फ़ोन पर', s => (s.remind?.now.length ? `एक-एक: ${s.remind.now.map(id => (id === 'admin-1' ? 'मालिक' : s.staff.find(p => p.id === id)?.name || '')).filter(Boolean).join(', ')} · PDF: सबको` : 'सबके फ़ोन पर'), Remind],
  ['notif', '🔔', 'इस फ़ोन पर रिमाइंडर', () => 'चालू / बंद और असली जाँच', Notif],
  ['login', '🔑', 'login और password', s => (s.mail ? 'OTP ईमेल पर जाती है' : 'OTP ईमेल अभी चालू नहीं'), Login],
];
const MORE = [['💵 वेतन, बढ़ोतरी, किराया, PF', '/salary-management'], ['📘 SOP में पद और लक्ष्य', '/sop?tab=settings'], ['👔 स्टाफ़: जोड़ना, हटाना, पद', '/staff-management'], ['🏷️ गाड़ियों के दाम', '/price-list'], ['🔩 parts की कम-से-कम गिनती', '/parts?tab=list'], ['📨 ग्राहक के संदेश: अपने-आप, SMS, ईमेल', '/reminders?v=auto'], ['📥 Excel और PDF import', '/data-import']];
function Settings({ open, setOpen }) {
  const nav = useNavigate(), [s, setS] = useState(null), [err, setErr] = useState(''), at = useRef({});
  useEffect(() => { apiFetch('/api/home/settings').then(setS).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं।' : e.message)); }, []);
  useEffect(() => { if (s && open) { const t = setTimeout(() => at.current[open]?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 80); return () => clearTimeout(t); } return undefined; }, [!!s, open]);
  if (err) return <div role="alert" style={{ ...card, color: '#991b1b', background: '#fef2f2' }}>⚠️ {err}</div>;
  if (!s) return <div style={{ ...card, textAlign: 'center', padding: 30 }}>सेटिंग्स खुल रही हैं…</div>;
  return <>
    {SETS.map(([k, ic, t, sub, Body]) => { const on = open === k; return <section key={k} ref={el => { at.current[k] = el; }} style={{ ...card, padding: 0, scrollMarginTop: 70, borderColor: on ? C.navy : C.line }}>
      <button type="button" aria-expanded={on} onClick={() => setOpen(on ? '' : k)} style={{ display: 'flex', gap: 10, alignItems: 'center', width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '12px 13px', cursor: 'pointer', color: C.ink, font: 'inherit' }}><span style={{ fontSize: 21 }}>{ic}</span><span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 15.5 }}>{t}</b><span style={{ ...small, display: 'block', overflowWrap: 'anywhere' }}>{sub(s)}</span></span><span aria-hidden="true" style={{ color: C.sub }}>{on ? '▲' : '▼'}</span></button>
      {on && <div style={{ padding: '2px 13px 14px', fontSize: 14 }}><Body s={s} saved={setS} /></div>}
    </section>; })}
    <section style={card}><b style={{ fontSize: 15.5 }}>इनकी सेटिंग उनके अपने पेज पर है</b><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(210px,1fr))', gap: 7, marginTop: 8 }}>{MORE.map(([l, to]) => <button key={to} type="button" onClick={() => nav(to)} style={{ ...btn(C.soft, C.ink, C.line), textAlign: 'left' }}>{l} →</button>)}</div></section>
  </>;
}

// ── 🧰 औज़ार ─────────────────────────────────────────────────────────────────
const KEEP = ['vpHondaUser', 'vpSession', 'vpAdminSession', 'vpStaffSession', 'vpAssistToken', 'vpDev', 'deletedServiceKeys', 'vp_targets', 'vph_expense_overrides'];
const FP = /^vp(Passkey|OtpTrust)/;      // 🆕 👆 फिंगरप्रिंट चालू है, और OTP का बचा समय — सफ़ाई में न मिटे
const BACK = [['customers', 'ग्राहक'], ['invoices', 'bill'], ['parts', 'Parts'], ['staff', 'स्टाफ़'], ['salaries', 'वेतन दिया'], ['salary-entities', 'वेतन / किराया खाते'], ['attendance', 'हाज़िरी']];
function Tools({ user, open }) {
  const nav = useNavigate(), [m, setM] = useState(''), [busy, setBusy] = useState(''), [sv, setSv] = useState(null), black = getLS('deletedServiceKeys', []);
  const ping = async () => { setSv({ t: 'जाँच…' }); const t0 = Date.now(); try { await apiFetch('/api/pulse'); setSv({ ok: true, t: `✅ चालू, ${((Date.now() - t0) / 1000).toFixed(1)} सेकंड में जवाब` }); } catch (e) { setSv({ t: `❌ ${e.message}` }); } };
  useEffect(() => { ping(); }, []);
  const fix = async (what, l) => { setBusy(what); try { setM((await apiPost('/api/home/fix', { what })).say); } catch (e) { setM(`⚠️ ${l}: ${e.message}`); } setBusy(''); };
  const back = async (k, l) => { setBusy(k); try { const r = await fetch(api(`/api/${k}`)); if (!r.ok) throw new Error(`सर्वर ने मना किया (${r.status})`); const d = await r.json(), u = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `vphonda_${k}_${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); setM(`✅ ${l}: ${d.length ?? ''} record उतर गए`); } catch (e) { setM(`⚠️ ${l}: ${e.message}`); } setBusy(''); };
  const wipe = () => { if (!window.confirm('इस फ़ोन में रखी पुरानी copy साफ़ करें?\n\nसर्वर का data नहीं मिटता और login बना रहता है।')) return; Object.keys(localStorage).forEach(k => { if (!KEEP.includes(k) && !FP.test(k)) localStorage.removeItem(k); }); try { window.caches?.keys().then(ks => ks.forEach(k => caches.delete(k))); } catch { /* */ } setM('✅ साफ़ हो गया, ऐप दोबारा खुल रहा है…'); setTimeout(() => window.location.reload(), 900); };
  const out = () => { if (!window.confirm('इस फ़ोन से logout करें?')) return; Object.keys(localStorage).forEach(k => { if (k !== 'vpDev' && !FP.test(k)) localStorage.removeItem(k); }); window.location.href = '/login'; };
  const B = ({ k, on, children, bg = '#fff', fg = C.ink }) => <button type="button" disabled={!!busy} onClick={on} style={{ ...btn(bg, fg, bg === '#fff' ? C.line : bg), textAlign: 'left' }}>{busy === k ? '⏳ ' : ''}{children}</button>, G = ({ children }) => <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(165px,1fr))', gap: 7, marginTop: 9 }}>{children}</div>;
  return <>
    {m && <div role="status" style={{ ...card, fontWeight: 800, color: m.startsWith('⚠️') ? BAD : GOOD }}>{m}</div>}
    <section style={card}><b style={{ fontSize: 15.5 }}>🌐 सर्वर</b><div style={{ marginTop: 5 }}>{sv?.t}</div><div style={{ ...small, overflowWrap: 'anywhere' }}>{API_BASE || ''} · login: {user?.name || 'मालिक'}</div><G><B on={ping}>🔄 फिर जाँचें</B></G></section>
    <Speed /><Space auto={open === 'space'} />
    <section style={card}><b style={{ fontSize: 15.5 }}>🔧 एक बटन से मरम्मत</b><G><B k="dates" on={() => fix('dates', 'तारीख़')}>📅 bill असली तारीख़ में लाएँ</B><B k="stock" on={() => fix('stock', 'stock')}>🔩 parts का stock मिलाएँ</B><B k="errors" on={() => fix('errors', 'सूची')}>🧽 पुरानी गड़बड़ियों की सूची साफ़</B><B on={() => nav('/data-import')}>🧹 दोहरे bill</B></G></section>
    <section style={card}><b style={{ fontSize: 15.5 }}>📥 backup उतारें</b><div style={small}>Excel में ग्राहक और सारे bill एक साथ।</div><G>{BACK.map(([k, l]) => <B key={k} k={k} on={() => back(k, l)}>⬇️ {l}</B>)}<B k="xl" on={async () => { setBusy('xl'); try { setM(await (await import('../utils/exportExcel')).exportAll()); } catch (e) { setM('⚠️ ' + e.message); } setBusy(''); }}>📊 Excel (ग्राहक + bill)</B></G></section>
    <section style={card}><b style={{ fontSize: 15.5 }}>📱 यह फ़ोन</b><div style={small}>ऐप की पुरानी copy {lsMB().toFixed(1)} MB। पेज अटके या पुराना दिखे तो साफ़ करें।</div><G><B on={wipe}>🧹 Cache साफ़ करें</B>{black.length > 0 && <B on={() => { if (window.confirm(`पहले मिटाई ${black.length} सर्विस entry फिर से आ सकती हैं। आगे बढ़ें?`)) { localStorage.removeItem('deletedServiceKeys'); setM('✅ मिटाई हुई entry की सूची भूल गए'); } }}>♻️ मिटाई सर्विस ({black.length}) भूलें</B>}<B on={out} bg="#b91c1c" fg="#fff">🔒 Logout</B></G></section>
  </>;
}

export default function ReportsPage({ user }) {
  const [sp, setSp] = useSearchParams(), tab = TABS.some(t => t[0] === sp.get('tab')) ? sp.get('tab') : '', open = sp.get('open') || '';
  const go = (t, o = '') => setSp({ ...(t ? { tab: t } : {}), ...(o ? { open: o } : {}) }, { replace: true });
  return (
    <div style={{ minHeight: '100vh', background: pageBg('#7c3aed'), color: C.ink, padding: '12px 10px 110px', fontSize: 14 }}>
      <div style={{ maxWidth: 860, margin: '0 auto' }}>
        <header style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.red})`, color: '#fff', borderRadius: 16, padding: '13px 66px 13px 14px', marginBottom: 10 }}>
          <h1 style={{ margin: 0, fontSize: 18.5, fontWeight: 900 }}>🩺 Reports और सेटिंग्स</h1><div style={{ fontSize: 13, opacity: .93, marginTop: 2 }}>ऐप में क्या ख़राबी है, कैसे ठीक होगी, और हर सेटिंग एक जगह</div>
        </header>
        <div role="tablist" style={{ display: 'flex', gap: 6, marginBottom: 10, marginRight: 52 }}>{TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => go(k)} style={{ ...chip(tab === k), flex: 1, padding: '11px 6px', fontSize: 14 }}>{l}</button>)}</div>
        {tab === '' && <Check />}{tab === 'set' && <Settings open={open} setOpen={o => go('set', o)} />}{tab === 'tools' && <Tools user={user} open={open} />}
      </div>
    </div>
  );
}
