// ════════════════════════════════════════════════════════════════════════════
// LeavePage.jsx — 🌴 छुट्टी 🆕   (route: /leave · सबके लिए)
//
// स्टाफ़:    ✍️ आवेदन पत्र (कारण, तारीख़) → 📋 मेरी छुट्टियाँ
// मैनेजर:   ⏳ पहली मंज़ूरी (सागर तोमर — ⚙️ नियम में बदल सकते हैं): मंज़ूर / बिना राय आगे भेजें / मना
// 🆕 हर आवेदन पर "🕒 कहाँ, कब पहुँचा": किसे कब सूचना गई, कब देखी, कितनी देर में फ़ैसला. याद अपने-आप जाती है (server: nudge)
// मालिक:    ⏳ अंतिम मंज़ूरी + वेतन कटेगा या नहीं · 📒 किसने कितनी, कब, क्यों · ⚙️ नियम
//
// वेतन पर असर utils/salaryLedger.js में गिना जाता है — यहाँ सिर्फ़ दिखता है.
// server: routes/leaves.js
// ════════════════════════════════════════════════════════════════════════════
import { b3, pageBg, cardLook, fldLook } from '../utils/ui3d';      // 🆕 3D बटन
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../utils/apiConfig';
import { fmtFull, fmtMonth, nextMonth, rs } from '../utils/salaryLedger';
import { esc, inr, openPrint, header } from '../utils/salaryPrint';
import { useFresh } from '../utils/pollControl';      // 🆕 🔗 कहीं और बदले तो यहाँ भी अपने-आप

const C = { ink: '#0f172a', sub: '#64748b', line: '#e2e8f0', soft: '#f8fafc', bg: '#f1f5f9', red: '#DC0000', green: '#16a34a', amber: '#b45309', blue: '#2563eb', navy: '#1e1b4b' };
const btn = (bg, fg = '#fff', bd) => ({ ...b3(bg), color: fg, border: `1px solid ${bd || bg}`, borderRadius: 10, padding: '9px 12px', fontSize: 13, fontWeight: 800, cursor: 'pointer' });
const card = { ...cardLook, padding: 12, marginBottom: 10 };
const fld = { ...fldLook, padding: '10px', fontSize: 15, color: C.ink, boxSizing: 'border-box', width: '100%', marginTop: 3, fontFamily: 'inherit' };
const lb = { fontSize: 13, fontWeight: 800, display: 'block', marginBottom: 10 };
const pill = (bg, fg) => ({ background: bg, color: fg, borderRadius: 999, padding: '3px 9px', fontSize: 12, fontWeight: 800, whiteSpace: 'nowrap', display: 'inline-block' });

// 🆕 कारण — समूह में, ताकि लंबी सूची में जल्दी मिले
const CATS = {
  'घर-परिवार': ['घर का काम', 'शादी / सगाई', 'कथा / पूजा / धार्मिक कार्यक्रम', 'जन्मदिन / सालगिरह / मुंडन', 'गाँव जाना', 'मेहमान आ रहे हैं', 'बच्चों का स्कूल / एडमिशन', 'घर बदलना / मकान का काम'],
  'सेहत': ['तबीयत ठीक नहीं', 'डॉक्टर को दिखाना / जाँच', 'परिवार में किसी को डॉक्टर को दिखाना'],
  'ज़रूरी काम': ['बैंक का काम', 'आधार / PAN / सरकारी काग़ज़', 'तहसील / ज़मीन का काम', 'कोर्ट की तारीख़', 'खेती का काम', 'परीक्षा / पढ़ाई', 'अपनी गाड़ी का काम'],
  'यात्रा और त्योहार': ['यात्रा', 'तीर्थ यात्रा', 'त्योहार', 'आराम / निजी छुट्टी'],
  'और': ['दूसरा कारण'],
};
const EMER = {
  'सेहत': ['अचानक बीमारी', 'दुर्घटना / चोट', 'परिवार में अचानक बीमारी', 'परिवार में कोई अस्पताल में भर्ती', 'बच्चे की तबीयत', 'घर में डिलीवरी'],
  'परिवार': ['परिवार में मृत्यु', 'घर में आपात स्थिति', 'आग / चोरी / नुक़सान'],
  'रास्ता': ['गाड़ी ख़राब / रास्ता बंद', 'भारी बारिश / मौसम'],
  'और': ['दूसरी आपात स्थिति'],
};
const firstOf = o => Object.values(o)[0][0];
const NOTES = {                                         // एक दबाव में लिखने के लिए
  mgr: ['उस दिन काम कम है', 'जगह पर दूसरा आदमी है', 'उस दिन काम ज़्यादा है', 'पहले से कोई छुट्टी पर है', 'तारीख़ आगे-पीछे कर लें', 'कारण साफ़ नहीं है'],
  own: ['काम पूरा करके जाएँ', 'उस दिन काम ज़्यादा है', 'पहले से कोई छुट्टी पर है', 'तारीख़ आगे-पीछे कर लें', 'आगे से पहले बताएँ'],
};
const ST = {
  pending: ['#fef9c3', '#854d0e', '⏳ मैनेजर के पास'], manager_ok: ['#dbeafe', '#1e40af', '⏳ मालिक के पास'],
  approved: ['#dcfce7', '#166534', '✅ मंज़ूर'], rejected: ['#fee2e2', '#b91c1c', '❌ मंज़ूर नहीं'], cancelled: ['#e2e8f0', '#475569', '↩️ वापस ली'],
};
const addDay = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const isSun = d => new Date(`${d}T12:00:00Z`).getUTCDay() === 0;
const countDays = (a, b, half) => { if (!a || !b || b < a) return 0; if (half) return isSun(a) ? 0 : 0.5; let n = 0; for (let d = a, i = 0; d <= b && i < 100; d = addDay(d, 1), i++) if (!isSun(d)) n++; return n; };
const prevMonth = mk => { const [y, m] = mk.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
const rangeOf = l => (l.from === l.to ? `${fmtFull(l.from)}${l.half ? ' (आधा दिन)' : ''}` : `${fmtFull(l.from)} से ${fmtFull(l.to)}`);
const dayWord = l => (l.half ? 'आधे दिन' : `${l.days} दिन`);
const atText = at => { const d = at ? new Date(at) : null; return d && !isNaN(d) ? d.toLocaleString('hi-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : ''; };
const noOf = l => (l.no ? `LV-${String(l.no).padStart(4, '0')}` : 'नया');

async function call(path, method = 'GET', body) {
  const r = await fetch(api(`/api/leaves${path}`), { method, ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) })
    .catch(() => { throw new Error('Server से connection नहीं हुआ — internet जाँचकर फिर करें।'); });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `गड़बड़ी (${r.status})`);
  return d;
}

// ── 📄 आवेदन पत्र — screen और PDF दोनों में यही शब्द ─────────────────────────────
const letterOf = (l) => ({
  subject: `${l.half ? 'आधे दिन' : `${l.days || '…'} दिन`} की ${l.kind === 'emergency' ? 'आपातकालीन ' : ''}छुट्टी के लिए आवेदन`,
  when: l.from ? (l.half ? `दिनांक ${fmtFull(l.from)} को आधे दिन की` : l.from === l.to ? `दिनांक ${fmtFull(l.from)} को एक दिन की` : `दिनांक ${fmtFull(l.from)} से ${fmtFull(l.to)} तक कुल ${l.days} दिन की`) : 'दिनांक ……… की',
  intro: `निवेदन है कि मैं ${l.staffName || '………'}${l.position ? `, ${l.position} के पद पर` : ''} VP Honda में कार्यरत हूँ।`,
  why: `${l.category ? `${l.category} — ` : ''}${l.reason ? l.reason.trim().replace(/[।.\s]+$/, '') : '………'}।`,
  hand: l.handover ? `मेरी जगह मेरा काम ${l.handover} देखेंगे।` : '',
});
const signLine = (s) => (s ? `${s.fwd ? '➡️ बिना राय आगे भेजी' : s.ok ? '✅ मंज़ूर' : '❌ मना'}${s.note ? ` — ${s.note}` : ''}` : 'बाक़ी');
const payText = (l, fine) => (l.status !== 'approved' ? '' : `${l.pay === 'paid' ? 'वेतन नहीं कटेगा' : 'उस दिन का वेतन कटेगा'}${l.penalty ? ` + ${rs(fine)} जुर्माना` : ''}`);

function Letter({ l, mgr, fine }) {
  const t = letterOf(l);
  const box = { flex: 1, border: `1px solid ${C.line}`, borderRadius: 9, padding: '7px 9px', fontSize: 12.5, minWidth: 0 };
  return (
    <div style={{ background: '#fffdf7', border: '1px solid #e7dcc3', borderRadius: 12, padding: '14px 14px 12px', fontSize: 14, lineHeight: 1.65, color: C.ink }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: C.sub }}><span>{noOf(l)}</span><span>दिनांक: {fmtFull(l.applied)}</span></div>
      <div style={{ marginTop: 4 }}>सेवा में,<br /><b>श्रीमान प्रबंधक महोदय</b><br />VP HONDA, भोपाल</div>
      <div style={{ margin: '8px 0' }}><b>विषय: {t.subject}</b></div>
      <div>महोदय,</div>
      <div style={{ textAlign: 'justify' }}>{t.intro} <b>कारण: </b>{t.why} इसलिए मुझे {t.when} छुट्टी चाहिए। {t.hand}</div>
      <div style={{ marginTop: 6 }}>कृपया मेरी छुट्टी मंज़ूर करें।</div>
      <div style={{ textAlign: 'right', marginTop: 8 }}>प्रार्थी<br /><b>{l.staffName || '………'}</b>{l.phone ? <><br />{l.phone}</> : ''}{l.filledBy ? <div style={{ fontSize: 11.5, color: C.sub }}>({l.filledBy} ने भरा)</div> : ''}</div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <div style={box}><b>1. मैनेजर{mgr ? ` — ${mgr}` : ''}</b><div>{signLine(l.manager)}</div>{l.manager?.at && <div style={{ color: C.sub }}>{atText(l.manager.at)}</div>}</div>
        <div style={box}><b>2. मालिक (अंतिम)</b><div>{signLine(l.owner)}</div>{l.owner?.at && <div style={{ color: C.sub }}>{atText(l.owner.at)}</div>}<div style={{ fontWeight: 800 }}>{payText(l, fine)}</div></div>
      </div>
    </div>
  );
}
function printLetter(l, mgr, fine) {
  const t = letterOf(l);
  openPrint(`Leave ${noOf(l)} ${l.staffName}`, `${header('छुट्टी का आवेदन पत्र')}
<div style="font-size:15px;line-height:1.8;max-width:720px">
<div style="display:flex;justify-content:space-between"><span>क्रमांक: <b>${noOf(l)}</b></span><span>दिनांक: <b>${fmtFull(l.applied)}</b></span></div>
<p>सेवा में,<br><b>श्रीमान प्रबंधक महोदय</b><br>VP HONDA, भोपाल</p>
<p><b>विषय: ${esc(t.subject)}</b></p>
<p>महोदय,<br>${esc(t.intro)} <b>कारण:</b> ${esc(t.why)} इसलिए मुझे ${esc(t.when)} छुट्टी चाहिए। ${esc(t.hand)}</p>
<p>कृपया मेरी छुट्टी मंज़ूर करें।</p>
<p style="text-align:right">प्रार्थी<br><b>${esc(l.staffName)}</b><br>${esc(l.position)}${l.phone ? `<br>${esc(l.phone)}` : ''}</p>
<table><tr><th>स्थिति</th><td colspan="3"><b>${ST[l.status][2]}</b>${payText(l, fine) ? ` · ${payText(l, fine)}` : ''}</td></tr>
<tr><th>मैनेजर${mgr ? ` (${esc(mgr)})` : ''}</th><td>${esc(signLine(l.manager))}<br>${atText(l.manager?.at)}</td><th>मालिक (अंतिम)</th><td>${esc(signLine(l.owner))}<br>${atText(l.owner?.at)}</td></tr></table></div>
<div class="sig"><div>मैनेजर के हस्ताक्षर</div><div>मालिक के हस्ताक्षर</div></div>`);
}

// ── 🆕 🕒 कहाँ, कब पहुँचा ────────────────────────────────────────────────────────
const gapText = ms => { const m = Math.max(0, Math.round(ms / 60000)); if (m < 60) return `${m} मिनट`; const h = Math.floor(m / 60); if (h < 24) return `${h} घंटे${m % 60 ? ` ${m % 60} मिनट` : ''}`; return `${Math.floor(h / 24)} दिन${h % 24 ? ` ${h % 24} घंटे` : ''}`; };
const inTime = x => (x < 60000 ? 'तुरंत' : `${gapText(x)} में`), since = x => (x < 60000 ? 'अभी-अभी से' : `${gapText(x)} से`);
const ms = d => (d ? +new Date(d) : 0);
/** अभी जिसके पास है, उसके पास कब से */
const waitSince = l => (l.status === 'pending' ? ms(l.mgrAt) || ms(l.createdAt) : l.status === 'manager_ok' ? ms(l.ownAt) || ms(l.manager?.at) || ms(l.createdAt) : 0);
const EV = {
  apply: e => ['✍️', `${e.by} ने आवेदन किया`], told: e => (e.via ? ['🔔', `${e.by} को सूचना पहुँची (${e.via})`] : ['⚠️', `${e.by} को सूचना नहीं पहुँची — फ़ोन पर notification बंद है`]),
  seen: e => ['👀', `${e.by} ने देखी`], remind: e => (e.via ? ['⏰', `${e.by} को याद दिलाई (${e.via})`] : ['⚠️', `${e.by} को याद नहीं पहुँची — फ़ोन पर notification बंद है`]), late: e => ['⌛', `${e.by} ने जवाब नहीं दिया — मालिक को बताया`],
  ok: e => ['👍', `${e.by} ने मंज़ूर करके मालिक को भेजी`], fwd: e => ['➡️', `${e.by} ने बिना राय मालिक को आगे भेजी`], no: e => ['❌', `${e.by} ने मना की`],
  back: () => ['↪️', 'मालिक ने मैनेजर के पास भेजी'], final_ok: () => ['✅', 'मालिक ने अंतिम मंज़ूरी दी'], final_no: () => ['❌', 'मालिक ने मना की'], cancel: e => ['↩️', `${e.by} ने वापस ली`],
};
function Track({ l, mgr, now }) {
  // पुराने आवेदन (जिनमें यह रिकॉर्ड नहीं था) — जितना पता है उतना
  const kept = l.log || [], has = k => kept.some(e => e.k === k), old = has('apply') ? [] : [
    { k: 'apply', by: l.filledBy || l.staffName, at: l.createdAt, note: !l.manager && (l.status === 'manager_ok' || has('back')) ? `सीधे मालिक के पास — ${l.filledBy ? 'मालिक के login से भरी गई' : 'उस समय मैनेजर तय नहीं था'}` : '' },
    ...(l.manager && !['ok', 'fwd', 'no'].some(has) ? [{ k: l.manager.fwd ? 'fwd' : l.manager.ok ? 'ok' : 'no', by: l.manager.by, at: l.manager.at, note: l.manager.note }] : []),
    ...(l.owner && !['final_ok', 'final_no'].some(has) ? [{ k: l.owner.ok ? 'final_ok' : 'final_no', by: 'मालिक', at: l.owner.at, note: l.owner.note }] : [])];
  const log = [...old, ...kept].sort((a, b) => ms(a.at) - ms(b.at));
  let from = 0;                                          // जिसके पास पहुँची, तब से समय गिनो
  const rows = log.map((e, i) => {
    const took = from && ['seen', 'ok', 'fwd', 'no', 'final_ok', 'final_no'].includes(e.k) ? ms(e.at) - from : -1;
    if (['apply', 'back', 'ok', 'fwd'].includes(e.k)) from = ms(e.at);
    const [ic, t] = (EV[e.k] || (() => ['•', e.k]))(e);
    return <li key={i} style={{ display: 'flex', gap: 8, padding: '5px 0', borderTop: i ? `1px dashed ${C.line}` : 'none' }}><span aria-hidden="true">{ic}</span><span style={{ minWidth: 0 }}><b style={{ color: ic === '⚠️' ? C.amber : C.ink }}>{t}</b>{took >= 0 && <span style={{ color: C.blue, fontWeight: 700 }}> · {inTime(took)}</span>}<span style={{ display: 'block', color: C.sub, fontSize: 12 }}>{atText(e.at)}{e.note ? ` · ${e.note}` : ''}</span></span></li>;
  });
  const w = waitSince(l), who = l.status === 'pending' ? mgr || 'मैनेजर' : 'मालिक';
  return (
    <div style={{ background: C.soft, border: `1px solid ${C.line}`, borderRadius: 11, padding: '8px 11px', fontSize: 13, margin: '6px 0 9px' }}>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{rows}</ul>
      {w > 0 && <div style={{ borderTop: `1px dashed ${C.line}`, padding: '6px 0 1px', fontWeight: 800, color: C.amber }}>⏳ {who} के फ़ैसले का इंतज़ार — {since(now - w)}</div>}
    </div>
  );
}
/** 🆕 "🔔 याद दिलाएँ" — जिसके पास रुकी है उसे अभी */
function Nudge({ l, done, to }) {
  const [busy, setBusy] = useState(false), [m, setM] = useState('');
  const go = async () => {
    setBusy(true); setM('');
    try { const r = await call(`/${l._id}/remind`, 'POST', {}); if (r.via) done(`🔔 ${r.to} को याद दिलाई (${r.via})`); else setM(`⚠️ ${r.to} तक सूचना नहीं पहुँची — उनके फ़ोन पर notification बंद है। फ़ोन करके बता दें।`); } catch (e) { setM(`⚠️ ${e.message}`); }
    setBusy(false);
  };
  return <><button onClick={go} disabled={busy} style={btn('#fff', C.blue, '#bfdbfe')}>{busy ? '⏳' : `🔔 ${to} को याद दिलाएँ`}</button>{m && <div role="status" style={{ fontSize: 13, fontWeight: 700, color: C.amber, width: '100%' }}>{m}</div>}</>;
}
const Chip = ({ s }) => <span style={pill(ST[s][0], ST[s][1])}>{ST[s][2]}</span>;
/** कितने दिन पहले बताया */
const notice = l => { const n = Math.round((Date.parse(l.from) - Date.parse(l.applied)) / 864e5); return n > 0 ? [`${n} दिन पहले बताया`, C.green] : n === 0 ? ['उसी दिन बताया', C.amber] : [`${-n} दिन बाद बताया`, C.red]; };

export default function LeavePage() {
  const navigate = useNavigate();
  const [sp] = useSearchParams(), want = sp.get('tab') || '', visit = useLocation().key;      // visit: उसी पते पर दोबारा आए (notification दबाई) तो भी बदलता है
  const [pg, setPg] = useState(null);
  const [list, setList] = useState([]);
  const [tab, setTab] = useState(sp.get('tab') || '');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, l] = await Promise.all([call('/page'), call('?full=1')]);
      setPg(p); setList(Array.isArray(l) ? l : []); setErr('');
      setTab(t => t || (p.role === 'staff' ? 'new' : 'todo'));
    } catch (e) { setErr(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useFresh(load);
  // 🆕 पन्ना खुला हो और notification दबाई → सही टैब, ताज़ा सूची
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } if (want) setTab(want); load(); }, [want, visit, load]);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(t); }, []);
  const done = useCallback((m) => { setMsg(m); setTimeout(() => setMsg(''), 5000); load(); }, [load]);

  const role = pg?.role, fine = pg?.rules?.penalty ?? 50, mgr = pg?.manager?.name || '';
  const todo = useMemo(() => list.filter(l => (role === 'owner' ? ['pending', 'manager_ok'].includes(l.status) : l.status === 'pending' && l.staffId !== pg?.me?.id))
    .sort((a, b) => (a.status === 'manager_ok' ? 0 : 1) - (b.status === 'manager_ok' ? 0 : 1) || a.from.localeCompare(b.from)), [list, role, pg]);
  const mine = role === 'owner' ? [] : list.filter(l => l.staffId === pg?.me?.id);
  const tabs = !pg ? [] : role === 'owner'
    ? [['todo', `⏳ मंज़ूरी${todo.length ? ` (${todo.length})` : ''}`], ['rec', '📒 रिकॉर्ड'], ['all', '📨 सब आवेदन'], ['new', '✍️ भरें'], ['rules', '⚙️ नियम']]
    : [...(role === 'manager' ? [['todo', `⏳ मंज़ूरी${todo.length ? ` (${todo.length})` : ''}`]] : []), ['new', '✍️ आवेदन'], ['mine', '📋 मेरी छुट्टियाँ'], ['rec', '📒 रिकॉर्ड'], ...(role === 'manager' ? [['all', '📨 सब आवेदन']] : [])];
  const P = { pg, role, fine, mgr, list, done, load, now };

  return (
    <div style={{ minHeight: '100vh', background: pageBg('#0f766e'), color: C.ink, padding: '14px 10px 110px' }}>
      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        <div style={{ background: `linear-gradient(135deg, ${C.navy}, #0f766e)`, color: '#fff', borderRadius: 16, padding: '12px 14px', marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 260px', paddingRight: 50 }}>
            <div style={{ fontSize: 19, fontWeight: 900 }}>🌴 छुट्टी</div>
            <div style={{ fontSize: 12, opacity: .9 }}>आवेदन → {mgr || 'मैनेजर'} → मालिक की अंतिम मंज़ूरी</div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <button onClick={load} aria-label="ताज़ा करें" style={btn('rgba(255,255,255,.15)', '#fff', 'rgba(255,255,255,.3)')}>🔄</button>
            {role === 'owner' && <button onClick={() => navigate('/salary-management')} style={btn('#fff', C.ink)}>💵 सैलरी</button>}
          </div>
        </div>

        {tabs.length > 0 && (
          <div style={{ display: 'flex', gap: 4, marginBottom: 10, marginRight: 52, overflowX: 'auto' }}>
            {tabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} style={{ ...btn(tab === k ? C.red : '#fff', tab === k ? '#fff' : C.ink, tab === k ? C.red : C.line), whiteSpace: 'nowrap', flex: '1 0 auto', padding: '9px 7px', fontSize: 12.5 }}>{l}</button>)}
          </div>
        )}
        {err && <div style={{ ...card, color: '#b91c1c', fontWeight: 700 }}>⚠️ {err} <button onClick={load} style={{ ...btn('#fff', C.ink, C.line), marginLeft: 6 }}>फिर करें</button></div>}
        {msg && <div role="status" style={{ ...card, background: '#f0fdf4', borderColor: '#bbf7d0', color: '#166534', fontWeight: 800 }}>{msg}</div>}
        {!pg ? (!err && <div style={{ textAlign: 'center', color: C.sub, padding: 30 }}>⏳ खुल रहा है…</div>) : (
          <>
            {role === 'owner' && !pg.manager && <Warn>पहली मंज़ूरी देने वाला मैनेजर तय नहीं है (स्टाफ़ सूची में "सागर तोमर" नहीं मिला), इसलिए आवेदन सीधे आपके पास आ रहे हैं। <button onClick={() => setTab('rules')} style={linkBtn}>मैनेजर चुनें</button></Warn>}
            {role === 'owner' && pg.manager && pg.mgrPhones === 0 && <Warn>{mgr} के फ़ोन पर notification चालू नहीं है, इसलिए छुट्टी की सूचना {pg.mgrMail ? 'उनके ईमेल पर जाएगी।' : 'उन तक नहीं पहुँचेगी।'} उनसे कहें: ऐप में login करके 🔔 रिमाइंडर पन्ने पर "इस फ़ोन पर चालू करें" दबाएँ।</Warn>}
            {pg.phones === 0 && <Warn>आपके फ़ोन पर notification चालू नहीं है, इसलिए छुट्टी की सूचना नहीं आएगी। <button onClick={() => navigate('/reminders')} style={linkBtn}>अभी चालू करें</button></Warn>}
            {role === 'owner' && !pg.rules.attendanceFrom && <Warn>हाज़िरी से कटौती अभी चालू नहीं है, इसलिए बिना बताए न आने पर न वेतन कटेगा, न {rs(fine)} जुर्माना लगेगा। Staff पेज → GPS वाले डिब्बे में "⚙️ Edit" → "Salary Rules Activation Date" भरें। <button onClick={() => navigate('/staff-management')} style={linkBtn}>Staff पेज खोलें</button></Warn>}
            {tab === 'todo' && role !== 'staff' && <Todo {...P} todo={todo} />}
            {tab === 'new' && <Apply {...P} after={() => setTab(role === 'owner' ? 'todo' : 'mine')} />}
            {tab === 'mine' && role !== 'owner' && <Mine {...P} items={mine} goNew={() => setTab('new')} />}
            {tab === 'rec' && <Record {...P} />}
            {tab === 'all' && role !== 'staff' && <All {...P} />}
            {tab === 'rules' && role === 'owner' && <Rules {...P} />}
          </>
        )}
      </div>
    </div>
  );
}
const linkBtn = { background: 'none', border: 'none', color: C.blue, fontWeight: 800, cursor: 'pointer', padding: 0, textDecoration: 'underline', fontSize: 'inherit' };
const Warn = ({ children }) => <div style={{ ...card, background: '#fffbeb', borderColor: '#fde68a', color: '#854d0e', fontSize: 13, fontWeight: 600 }}>⚠️ {children}</div>;
const Empty = ({ children }) => <div style={{ ...card, textAlign: 'center', color: C.sub, padding: 22, fontSize: 14 }}>{children}</div>;
const RuleBox = ({ fine, rules }) => (
  <div style={{ background: C.soft, border: `1px solid ${C.line}`, borderRadius: 10, padding: '8px 10px', fontSize: 12.5, lineHeight: 1.6, marginBottom: 10 }}>
    <b>नियम:</b> पहले से मंज़ूर छुट्टी पर कोई जुर्माना नहीं। बिना अंतिम मंज़ूरी न आए तो उस दिन का वेतन कटेगा और {rs(fine)} जुर्माना लगेगा ({fmtFull(rules.from)} से)। आपातकाल हो तो कारण लिखकर तुरंत आवेदन करें।
  </div>
);

// ════════════════════════════════════════════════════════════════════════════
// ✍️ आवेदन
// ════════════════════════════════════════════════════════════════════════════
function Apply({ pg, role, fine, mgr, done, after }) {
  const owner = role === 'owner', today = pg.today;
  const [f, setF] = useState({ staffId: '', kind: 'normal', category: firstOf(CATS), from: addDay(today, 1), to: addDay(today, 1), half: false, reason: '', handover: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = o => setF(x => ({ ...x, ...o }));
  const person = owner ? pg.staff.find(s => s.id === f.staffId) : pg.me;
  const to = f.half ? f.from : f.to;
  const days = countDays(f.from, to, f.half);
  const draft = { ...f, to, days, staffName: person?.name || '', position: person?.position || '', phone: person?.phone || '', applied: today, status: 'pending', filledBy: owner ? 'मालिक' : '' };
  const late = f.kind === 'normal' && f.from && f.from <= today;
  const min = addDay(today, owner ? -60 : -7), max = addDay(today, 180);
  const send = async () => {
    setErr('');
    if (owner && !f.staffId) { setErr('किस कर्मचारी की छुट्टी है, चुनें।'); return; }
    if (!days) { setErr(f.from && to >= f.from ? 'यह रविवार है — उस दिन वैसे ही छुट्टी रहती है।' : 'तारीख़ सही भरें।'); return; }
    if (f.reason.trim().length < 5) { setErr('छुट्टी का कारण लिखें।'); return; }
    setBusy(true);
    try {
      const l = await call('', 'POST', { ...f, to });
      done(l.status === 'pending' ? `✅ आवेदन ${noOf(l)} ${mgr} के पास भेज दिया` : `✅ आवेदन ${noOf(l)} मालिक की मंज़ूरी में है`); after();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  if (!owner && !pg.me) return <Empty>आपका नाम स्टाफ़ सूची में नहीं मिला — मालिक से बात करें।</Empty>;
  const seg = (on) => ({ ...btn(on ? C.ink : '#fff', on ? '#fff' : C.ink, on ? C.ink : C.line), flex: 1 });
  return (
    <>
      <div style={card}>
        <div style={{ fontWeight: 900, fontSize: 16, marginBottom: 8 }}>✍️ छुट्टी का आवेदन</div>
        <RuleBox fine={fine} rules={pg.rules} />
        {owner && <label style={lb}>कर्मचारी<select value={f.staffId} onChange={e => set({ staffId: e.target.value })} style={fld}><option value="">— चुनें —</option>{pg.staff.map(s => <option key={s.id} value={s.id}>{s.name}{s.position ? ` (${s.position})` : ''}</option>)}</select></label>}
        <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
          <button type="button" aria-pressed={f.kind === 'normal'} onClick={() => set({ kind: 'normal', category: firstOf(CATS) })} style={seg(f.kind === 'normal')}>📝 सामान्य</button>
          <button type="button" aria-pressed={f.kind === 'emergency'} onClick={() => set({ kind: 'emergency', category: firstOf(EMER), from: f.from > today ? today : f.from, to: f.from > today ? today : f.to })} style={seg(f.kind === 'emergency')}>🚨 आपातकाल</button>
        </div>
        <label style={lb}>किस कारण से<select value={f.category} onChange={e => set({ category: e.target.value })} style={fld}>{Object.entries(f.kind === 'emergency' ? EMER : CATS).map(([g, l]) => <optgroup key={g} label={g}>{l.map(c => <option key={c}>{c}</option>)}</optgroup>)}</select></label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <label style={lb}>कब से<input type="date" value={f.from} min={min} max={max} onChange={e => set({ from: e.target.value, to: !f.to || f.to < e.target.value ? e.target.value : f.to })} style={fld} /></label>
          {!f.half && <label style={lb}>कब तक<input type="date" value={f.to} min={f.from || min} max={max} onChange={e => set({ to: e.target.value })} style={fld} /></label>}
        </div>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, fontWeight: 700, margin: '0 0 10px' }}><input type="checkbox" checked={f.half} onChange={e => set({ half: e.target.checked })} style={{ width: 18, height: 18 }} /> सिर्फ़ आधा दिन</label>
        <label style={lb}>कारण विस्तार से<textarea rows={3} value={f.reason} maxLength={500} onChange={e => set({ reason: e.target.value })} placeholder="जैसे: गाँव में ज़मीन के काग़ज़ बनवाने जाना है" style={{ ...fld, resize: 'vertical' }} /></label>
        <label style={lb}>मेरी जगह काम कौन देखेगा (ज़रूरी नहीं)<input value={f.handover} maxLength={80} onChange={e => set({ handover: e.target.value })} style={fld} /></label>
        <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 6 }}>कुल: {f.half ? 'आधा दिन' : `${days} दिन`} <span style={{ fontWeight: 600, color: C.sub, fontSize: 12.5 }}>(रविवार नहीं गिने)</span></div>
        {late && <div style={{ color: C.amber, fontSize: 13, fontWeight: 700, marginBottom: 8 }}>⚠️ यह छुट्टी पहले से नहीं बताई गई — मंज़ूर होने पर भी {rs(fine)} जुर्माना लग सकता है।</div>}
      </div>
      <div style={{ fontWeight: 800, fontSize: 13, margin: '0 2px 6px', color: C.sub }}>आवेदन ऐसा जाएगा:</div>
      <Letter l={draft} mgr={mgr} fine={fine} />
      {err && <div role="alert" style={{ color: '#b91c1c', fontWeight: 800, fontSize: 14, marginTop: 10 }}>⚠️ {err}</div>}
      <button onClick={send} disabled={busy} style={{ ...btn(C.green), width: '100%', fontSize: 16, padding: '13px', marginTop: 10 }}>{busy ? '⏳ भेज रहे हैं…' : owner ? '📤 आवेदन दर्ज करें' : '📤 आवेदन भेजें'}</button>
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// ⏳ मंज़ूरी — मैनेजर (पहली) और मालिक (अंतिम)
// ════════════════════════════════════════════════════════════════════════════
function Todo({ todo, ...P }) {
  const { role, mgr, now } = P, owner = role === 'owner';
  const mine = todo.filter(l => !owner || l.status === 'manager_ok'), wait = owner ? todo.filter(l => l.status === 'pending') : [];
  // 🆕 खोलकर देख ली → समय दर्ज (एक बार)
  const fresh = mine.filter(l => !(owner ? l.ownSeen : l.mgrSeen)).map(l => l._id).join();
  useEffect(() => { if (fresh) call('/seen', 'POST', { ids: fresh.split(',') }).catch(() => {}); }, [fresh]);
  if (!todo.length) return <><Pace {...P} /><Empty>🎉 कोई आवेदन बाक़ी नहीं।</Empty></>;
  const h = { fontWeight: 900, fontSize: 14, margin: '4px 2px 8px' };
  return (
    <>
      <Pace {...P} />
      {owner && wait.length > 0 && mine.length > 0 && <div style={h}>आपके फ़ैसले का इंतज़ार ({mine.length})</div>}
      {mine.map(l => <Decide key={l._id} l={l} {...P} />)}
      {wait.length > 0 && <div style={h}>अभी {mgr} के पास ({wait.length}) <span style={{ fontWeight: 600, color: C.sub, fontSize: 12.5 }}>· सबसे पुरानी {since(now - Math.min(...wait.map(waitSince)))}</span></div>}
      {wait.map(l => <Decide key={l._id} l={l} {...P} />)}
    </>
  );
}
/** 🆕 ⏱️ मैनेजर औसत कितनी देर में देखते और फ़ैसला देते हैं (90 दिन) — सिर्फ़ मालिक को */
function Pace({ role, mgr, list, now }) {
  if (role !== 'owner' || !mgr) return null;
  const L = list.filter(l => ms(l.mgrAt) > now - 90 * 864e5 && l.manager), avg = f => { const v = L.map(f).filter(x => x > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
  if (!L.length) return null;
  const seen = avg(l => ms(l.mgrSeen) - ms(l.mgrAt)), dec = avg(l => ms(l.manager.at) - ms(l.mgrAt));
  return <div style={{ ...card, fontSize: 13, padding: '9px 12px' }}>⏱️ <b>{mgr}</b>: {seen ? <>औसत <b>{inTime(seen)}</b> देखते हैं, </> : ''}<b>{inTime(dec)}</b> फ़ैसला देते हैं <span style={{ color: C.sub }}>({L.length} आवेदन, 90 दिन)</span></div>;
}
function Decide({ l, role, fine, mgr, list, done, pg, now, onClose }) {
  const [note, setNote] = useState('');
  const [pen, setPen] = useState(l.status === 'approved' ? !!l.penalty : !!l.sudden);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [show, setShow] = useState(false);
  const owner = role === 'owner', [nt, nc] = notice(l);
  const year = l.from.slice(0, 4);
  const before = list.filter(x => x.staffId === l.staffId && x._id !== l._id && x.status === 'approved' && x.from.slice(0, 4) === year);
  // उन्हीं तारीख़ों पर और कौन छुट्टी पर (या माँग रहा) है
  const also = list.filter(x => x._id !== l._id && x.staffId !== l.staffId && ['approved', 'manager_ok', 'pending'].includes(x.status) && x.from <= l.to && x.to >= l.from);
  const canBack = owner && l.status === 'manager_ok' && !l.manager && mgr && l.staffId !== pg.manager?.id;
  const toMgr = async () => { setErr(''); setBusy(true); try { await call(`/${l._id}/to-manager`, 'POST', { note }); done(`↪️ ${mgr} के पास भेज दी — उनकी राय आते ही आपको सूचना मिलेगी`); onClose?.(); } catch (e) { setErr(e.message); } setBusy(false); };
  const act = async (body) => {
    setErr(''); setBusy(true);
    try {
      await call(`/${l._id}/${owner ? 'final' : 'manager'}`, 'POST', { ...body, note });
      done(body.act === 'fwd' ? '➡️ मालिक के पास आगे भेज दी' : body.ok ? (owner ? `✅ ${l.staffName} की छुट्टी मंज़ूर — ${body.pay === 'paid' ? 'वेतन नहीं कटेगा' : 'उस दिन का वेतन कटेगा'}${body.penalty ? ` + ${rs(fine)} जुर्माना` : ''}` : `✅ मंज़ूर — अब मालिक के पास गई`) : `❌ ${l.staffName} की छुट्टी मना कर दी`);
      onClose?.();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <div style={{ ...card, borderLeft: `4px solid ${l.kind === 'emergency' ? C.red : C.blue}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 900, fontSize: 16 }}>{l.staffName} <span style={{ fontSize: 12.5, color: C.sub, fontWeight: 600 }}>{l.position}</span></div>
          <div style={{ fontSize: 14, fontWeight: 700 }}>{rangeOf(l)} · {dayWord(l)}</div>
        </div>
        <Chip s={l.status} />
      </div>
      <div style={{ fontSize: 14, margin: '6px 0' }}>{l.kind === 'emergency' && <b style={{ color: C.red }}>🚨 आपातकाल · </b>}<b>{l.category}</b> — {l.reason}</div>
      <div style={{ fontSize: 12.5, color: C.sub }}><b style={{ color: nc }}>{nt}</b>{l.handover ? ` · जगह पर: ${l.handover}` : ''} · {year} में पहले मंज़ूर: {before.reduce((t, x) => t + x.days, 0)} दिन</div>
      {owner && l.manager && <div style={{ fontSize: 13, marginTop: 4 }}>मैनेजर {l.manager.by}: <b>{signLine(l.manager)}</b></div>}
      {owner && l.status === 'pending' && <div style={{ fontSize: 13, marginTop: 4, color: C.amber, fontWeight: 700 }}>{l.mgrSeen ? `${mgr} ने देख ली है, फ़ैसला बाक़ी है।` : `${mgr} ने अभी नहीं देखा।`} आप सीधे भी फ़ैसला दे सकते हैं।</div>}
      {also.length > 0 && <div style={{ fontSize: 12.5, marginTop: 4, color: C.amber, fontWeight: 700 }}>⚠️ इन्हीं दिनों: {also.slice(0, 4).map(x => `${x.staffName} (${x.status === 'approved' ? 'मंज़ूर' : 'माँगी है'})`).join(', ')}</div>}
      <Track l={l} mgr={mgr} now={now} />
      <button onClick={() => setShow(s => !s)} style={{ ...linkBtn, fontSize: 13, margin: '0 0 8px' }}>{show ? 'आवेदन पत्र बंद करें' : '📄 आवेदन पत्र देखें'}</button>
      {show && <div style={{ marginBottom: 8 }}><Letter l={l} mgr={mgr} fine={fine} /><button onClick={() => printLetter(l, mgr, fine)} style={{ ...btn(C.navy), marginTop: 6 }}>🖨️ PDF</button></div>}
      <input value={note} onChange={e => setNote(e.target.value)} aria-label="टिप्पणी" placeholder={owner ? 'टिप्पणी (ज़रूरी नहीं)' : 'टिप्पणी — मना करें तो कारण ज़रूरी'} style={{ ...fld, marginBottom: 6 }} />
      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 9 }}>{NOTES[owner ? 'own' : 'mgr'].map(t => <button key={t} type="button" onClick={() => setNote(note === t ? '' : t)} aria-pressed={note === t} style={{ ...btn(note === t ? C.ink : '#fff', note === t ? '#fff' : '#334155', C.line), padding: '6px 9px', fontSize: 12, fontWeight: 700 }}>{t}</button>)}</div>
      {err && <div role="alert" style={{ color: '#b91c1c', fontWeight: 700, fontSize: 13, marginBottom: 6 }}>⚠️ {err}</div>}
      {owner ? (
        <>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>
            <input type="checkbox" checked={pen} onChange={e => setPen(e.target.checked)} style={{ width: 18, height: 18 }} /> {rs(fine)} जुर्माना भी लगे (हर दिन){l.sudden ? ' — पहले से नहीं बताया था' : ''}
          </label>
          {pen && l.to < pg.rules.from && <div style={{ fontSize: 12, color: C.sub, marginBottom: 8 }}>जुर्माना {fmtFull(pg.rules.from)} से लागू है — इन तारीख़ों पर नहीं कटेगा।</div>}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button disabled={busy} onClick={() => act({ ok: true, pay: 'paid', penalty: pen })} style={btn(C.green)}>✅ मंज़ूर<br /><span style={{ fontSize: 11.5 }}>वेतन नहीं कटेगा</span></button>
            <button disabled={busy} onClick={() => act({ ok: true, pay: 'cut', penalty: pen })} style={btn(C.blue)}>✅ मंज़ूर<br /><span style={{ fontSize: 11.5 }}>उस दिन का वेतन कटेगा</span></button>
          </div>
          <button disabled={busy} onClick={() => act({ ok: false })} style={{ ...btn('#fff', '#b91c1c', '#fecaca'), width: '100%', marginTop: 6 }}>❌ मना करें — न आए तो वेतन + {rs(fine)} कटेगा</button>
          {(canBack || l.status === 'pending') && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
            {canBack && <button disabled={busy} onClick={toMgr} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>↪️ पहले {mgr} से राय लें</button>}
            {l.status === 'pending' && <Nudge l={l} done={done} to={mgr} />}
          </div>}
        </>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          <button disabled={busy} onClick={() => act({ act: 'ok', ok: true })} style={{ ...btn(C.green), gridColumn: '1 / -1', fontSize: 15, padding: '12px' }}>✅ मंज़ूर करके मालिक को भेजें</button>
          <button disabled={busy} onClick={() => act({ act: 'fwd', ok: true })} style={btn('#fff', C.blue, '#bfdbfe')}>➡️ सिर्फ़ आगे भेजें<br /><span style={{ fontSize: 11.5, fontWeight: 600 }}>फ़ैसला मालिक करें</span></button>
          <button disabled={busy} onClick={() => act({ act: 'no', ok: false })} style={btn('#fff', '#b91c1c', '#fecaca')}>❌ मना करें<br /><span style={{ fontSize: 11.5, fontWeight: 600 }}>कारण ज़रूरी</span></button>
        </div>
      )}
    </div>
  );
}

// ── एक आवेदन की पंक्ति ──────────────────────────────────────────────────────────
function Item({ l, mgr, fine, name, now, children, start = false }) {
  const [open, setOpen] = useState(start), w = waitSince(l);
  return (
    <div style={card}>
      <button onClick={() => setOpen(o => !o)} aria-expanded={open} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, width: '100%', background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', color: C.ink }}>
        <span style={{ minWidth: 0 }}>
          {name && <b style={{ fontSize: 15, display: 'block' }}>{l.staffName}</b>}
          <span style={{ fontSize: 14, fontWeight: 700 }}>{rangeOf(l)} · {dayWord(l)}</span>
          <span style={{ display: 'block', fontSize: 13, color: C.sub }}>{l.kind === 'emergency' ? '🚨 ' : ''}{l.category} — {l.reason}</span>
          {w > 0 && <span style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: C.amber }}>{l.status === 'pending' ? `${mgr} ने ${l.mgrSeen ? 'देख ली, फ़ैसला बाक़ी' : 'अभी नहीं देखी'}` : 'मालिक का फ़ैसला बाक़ी'} · {since(now - w)}</span>}
          {l.status === 'approved' && <span style={{ fontSize: 12.5, fontWeight: 800, color: l.pay === 'paid' && !l.penalty ? C.green : C.amber }}>{payText(l, fine)}</span>}
          {l.status === 'rejected' && (l.owner?.note || l.manager?.note) && <span style={{ fontSize: 12.5, color: '#b91c1c' }}>{l.owner?.note || l.manager?.note}</span>}
        </span>
        <span style={{ flexShrink: 0 }}><Chip s={l.status} /></span>
      </button>
      {open && <div style={{ marginTop: 10 }}><Track l={l} mgr={mgr} now={now} /><Letter l={l} mgr={mgr} fine={fine} />
        <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}><button onClick={() => printLetter(l, mgr, fine)} style={btn(C.navy)}>🖨️ PDF</button>{children}</div></div>}
    </div>
  );
}
async function cancelLeave(l, done) {
  if (!window.confirm(`${rangeOf(l)} की छुट्टी का आवेदन वापस लें?`)) return;
  try { await call(`/${l._id}/cancel`, 'POST', {}); done('↩️ आवेदन वापस ले लिया'); } catch (e) { window.alert(e.message); }
}
function Mine({ items, mgr, fine, done, pg, now, goNew }) {
  if (!items.length) return <Empty>अभी कोई आवेदन नहीं।<br /><button onClick={goNew} style={{ ...btn(C.green), marginTop: 10 }}>✍️ आवेदन करें</button></Empty>;
  return items.map(l => (
    <Item key={l._id} l={l} mgr={mgr} fine={fine} now={now} start={waitSince(l) > 0}>
      {waitSince(l) > 0 && <Nudge l={l} done={done} to={l.status === 'pending' ? mgr || 'मैनेजर' : 'मालिक'} />}
      {!['rejected', 'cancelled'].includes(l.status) && l.to >= pg.today && <button onClick={() => cancelLeave(l, done)} style={btn('#fff', '#b91c1c', '#fecaca')}>↩️ वापस लें</button>}
    </Item>
  ));
}
function All({ list, role, ...P }) {
  const [q, setQ] = useState('');
  const [st, setSt] = useState('');
  const [edit, setEdit] = useState('');
  const [n, setN] = useState(30);
  const rows = list.filter(l => (!st || l.status === st) && (!q || `${l.staffName} ${l.reason} ${l.category} ${noOf(l)}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <>
      <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="🔍 नाम या कारण" aria-label="खोजें" style={{ ...fld, marginTop: 0 }} />
        <select value={st} onChange={e => setSt(e.target.value)} aria-label="स्थिति" style={{ ...fld, marginTop: 0, width: 'auto' }}><option value="">सब</option>{Object.entries(ST).map(([k, v]) => <option key={k} value={k}>{v[2]}</option>)}</select>
      </div>
      {!rows.length && <Empty>कोई आवेदन नहीं मिला।</Empty>}
      {rows.slice(0, n).map(l => (edit === l._id ? <Decide key={l._id} l={l} role={role} list={list} {...P} onClose={() => setEdit('')} /> : (
        <Item key={l._id} l={l} name {...P}>
          {role === 'owner' && l.status !== 'cancelled' && <button onClick={() => setEdit(l._id)} style={btn('#fff', C.ink, C.line)}>✏️ फ़ैसला {['approved', 'rejected'].includes(l.status) ? 'बदलें' : 'दें'}</button>}
          {role === 'owner' && l.status !== 'cancelled' && <button onClick={() => cancelLeave(l, P.done)} style={btn('#fff', '#b91c1c', '#fecaca')}>↩️ रद्द करें</button>}
        </Item>
      )))}
      {rows.length > n && <button onClick={() => setN(n + 50)} style={{ ...btn('#fff', C.ink, C.line), width: '100%' }}>और दिखाएँ ({rows.length - n})</button>}
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 📒 रिकॉर्ड — किसने कितनी, कब, क्यों, कितना कटा
// ════════════════════════════════════════════════════════════════════════════
const DAY_ST = { paid: ['मंज़ूर — वेतन नहीं कटा', '#166534'], cut: ['मंज़ूर — वेतन कटा', '#1e40af'], pending: ['मंज़ूरी बाक़ी', '#854d0e'], manager_ok: ['मालिक की मंज़ूरी बाक़ी', '#854d0e'], rejected: ['मना की थी', '#b91c1c'], none: ['बिना आवेदन', '#b91c1c'] };
function Record({ pg, role, fine, list }) {
  const thisMonth = pg.today.slice(0, 7);
  const [mode, setMode] = useState('month');
  const [mk, setMk] = useState(thisMonth);
  const [yr, setYr] = useState(pg.today.slice(0, 4));
  const [r, setR] = useState(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState('');
  useEffect(() => {
    let on = true; setR(null); setErr('');
    call(`/record?${mode === 'month' ? `month=${mk}` : `year=${yr}`}`).then(d => on && setR(d)).catch(e => on && setErr(e.message));
    return () => { on = false; };
  }, [mode, mk, yr]);
  const title = mode === 'month' ? fmtMonth(mk) : `साल ${yr}`;
  const cur = mode === 'month' ? mk : yr;
  const ahead = list.filter(l => l.status === 'approved' && l.to > pg.today && l.from.slice(0, cur.length) <= cur && l.to.slice(0, cur.length) >= cur).sort((a, b) => a.from.localeCompare(b.from));
  const people = r?.people || [], money = role === 'owner';
  const sum = k => people.reduce((t, p) => t + (p[k] || 0), 0);
  const nextOff = mode === 'month' ? mk >= thisMonth : yr >= pg.today.slice(0, 4);
  const go = n => (mode === 'month' ? setMk(n > 0 ? nextMonth(mk) : prevMonth(mk)) : setYr(String(Number(yr) + n)));
  const print = () => openPrint(`Leave record ${mode === 'month' ? mk : yr}`, `${header(`छुट्टी का रिकॉर्ड — ${title}`)}
<table><tr><th>कर्मचारी</th><th class="r">कुल दिन</th><th class="r">मंज़ूर (नहीं कटा)</th><th class="r">मंज़ूर (कटा)</th><th class="r">बिना मंज़ूरी</th>${money ? '<th class="r">वेतन कटा</th><th class="r">जुर्माना</th>' : ''}</tr>
${people.map(p => `<tr><td>${esc(p.name)}</td><td class="r"><b>${p.total}</b></td><td class="r">${p.paid}</td><td class="r">${p.cut}</td><td class="r">${p.noLeave}</td>${money ? `<td class="r">${inr(p.payCut)}</td><td class="r">${inr(p.penCut)}</td>` : ''}</tr>`).join('')}
<tr class="tot"><td>कुल</td><td class="r">${sum('total')}</td><td class="r">${sum('paid')}</td><td class="r">${sum('cut')}</td><td class="r">${sum('noLeave')}</td>${money ? `<td class="r">${inr(sum('payCut'))}</td><td class="r">${inr(sum('penCut'))}</td>` : ''}</tr></table>
<table class="sm"><tr><th>कर्मचारी</th><th>तारीख़</th><th>दिन</th><th>कारण</th><th>स्थिति</th></tr>
${people.flatMap(p => p.days.map(d => `<tr><td>${esc(p.name)}</td><td>${fmtFull(d.d)}</td><td>${d.miss}</td><td>${esc([d.kind === 'emergency' ? 'आपातकाल' : '', d.category, d.reason].filter(Boolean).join(' — ') || 'कारण नहीं बताया')}</td><td>${(DAY_ST[d.st] || DAY_ST.none)[0]}${d.pen ? ' + जुर्माना' : ''}</td></tr>`)).join('')}</table>
<div class="note">रविवार नहीं गिने। दिन और रक़म सैलरी के हिसाब से।</div>`);
  const num = { textAlign: 'right', padding: '8px 6px', whiteSpace: 'nowrap' };
  return (
    <>
      <div style={card}>
        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
          {[['month', 'महीना'], ['year', 'पूरा साल']].map(([k, l]) => <button key={k} onClick={() => setMode(k)} aria-pressed={mode === k} style={{ ...btn(mode === k ? C.ink : '#fff', mode === k ? '#fff' : C.ink, mode === k ? C.ink : C.line), flex: 1 }}>{l}</button>)}
          <button onClick={print} disabled={!r} style={btn(C.navy)}>🖨️ PDF</button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button onClick={() => go(-1)} aria-label="पिछला" style={btn('#fff', C.ink, C.line)}>◀</button>
          <b style={{ fontSize: 16 }}>{title}</b>
          <button onClick={() => go(1)} disabled={nextOff} aria-label="अगला" style={{ ...btn('#fff', C.ink, C.line), opacity: nextOff ? .4 : 1 }}>▶</button>
        </div>
      </div>
      {err && <div style={{ ...card, color: '#b91c1c', fontWeight: 700 }}>⚠️ {err}</div>}
      {ahead.length > 0 && <div style={{ ...card, background: '#f0fdf4', borderColor: '#bbf7d0', fontSize: 13 }}><b>📅 आगे की मंज़ूर छुट्टियाँ</b> <span style={{ color: C.sub }}>(दिन आने पर रिकॉर्ड में जुड़ेंगी)</span>{ahead.slice(0, 8).map(l => <div key={l._id} style={{ marginTop: 3 }}><b>{l.staffName}</b> · {rangeOf(l)} · {dayWord(l)} · {l.category}</div>)}</div>}
      {!r && !err && <div style={{ textAlign: 'center', color: C.sub, padding: 20 }}>⏳</div>}
      {r && !people.length && <Empty>इस समय का कोई रिकॉर्ड नहीं।</Empty>}
      {r && people.length > 0 && (
        <div style={{ ...card, padding: 0, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ background: C.soft, fontSize: 12 }}><th style={{ textAlign: 'left', padding: '8px 10px' }}>कर्मचारी</th><th style={num}>कुल</th><th style={num}>मंज़ूर</th><th style={num}>बिना<br />मंज़ूरी</th>{money && <th style={{ ...num, paddingRight: 10 }}>कटा</th>}</tr></thead>
            {people.map(p => (
              <tbody key={p.name + p.staffId} style={{ borderTop: `1px solid ${C.line}` }}>
                <tr onClick={() => setOpen(o => (o === p.name ? '' : p.name))} style={{ cursor: 'pointer' }}>
                  <td style={{ padding: '9px 10px' }}><button aria-expanded={open === p.name} style={{ background: 'none', border: 'none', padding: 0, fontWeight: 800, fontSize: 14, color: C.ink, textAlign: 'left', cursor: 'pointer' }}>{p.days.length ? (open === p.name ? '▾ ' : '▸ ') : ''}{p.name}</button>{p.left && <div style={{ fontSize: 11, color: C.sub }}>छोड़ चुके</div>}</td>
                  <td style={{ ...num, fontWeight: 900 }}>{p.total}</td><td style={{ ...num, color: C.green }}>{p.paid + p.cut}</td><td style={{ ...num, color: p.noLeave ? C.red : C.sub, fontWeight: p.noLeave ? 800 : 400 }}>{p.noLeave}</td>
                  {money && <td style={{ ...num, paddingRight: 10 }}>{p.payCut + p.penCut ? rs(p.payCut + p.penCut) : '—'}</td>}
                </tr>
                {open === p.name && (
                  <tr><td colSpan={money ? 5 : 4} style={{ background: C.soft, padding: '6px 10px' }}>
                    {p.payCut !== undefined && (p.payCut + p.penCut > 0) && <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>वेतन कटा {rs(p.payCut)} · जुर्माना {rs(p.penCut)}{p.pen ? ` (${p.pen} दिन × ${rs(fine)})` : ''}</div>}
                    {p.edited && <div style={{ fontSize: 12, color: C.amber }}>इस समय की हाज़िरी मालिक ने हाथ से सुधारी है — रक़म उसी से है।</div>}
                    {!p.days.length && <div style={{ fontSize: 13, color: C.sub }}>कोई छुट्टी नहीं।</div>}
                    {p.days.map(d => { const [t, c] = DAY_ST[d.st] || DAY_ST.none; return (
                      <div key={d.d} style={{ padding: '6px 0', borderTop: `1px dashed ${C.line}`, fontSize: 13 }}>
                        <b>{fmtFull(d.d)}</b>{d.miss < 1 ? ' (आधा दिन)' : ''} · <b style={{ color: c }}>{t}</b>{d.pen ? <b style={{ color: C.red }}> + {rs(fine)}</b> : ''}
                        <div style={{ color: C.sub }}>{d.kind === 'emergency' ? '🚨 ' : ''}{[d.category, d.reason].filter(Boolean).join(' — ') || 'कारण नहीं बताया'}</div>
                      </div>); })}
                  </td></tr>
                )}
              </tbody>
            ))}
            {people.length > 1 && <tbody><tr style={{ borderTop: `2px solid ${C.line}`, fontWeight: 900 }}><td style={{ padding: '9px 10px' }}>कुल</td><td style={num}>{sum('total')}</td><td style={num}>{sum('paid') + sum('cut')}</td><td style={num}>{sum('noLeave')}</td>{money && <td style={{ ...num, paddingRight: 10 }}>{rs(sum('payCut') + sum('penCut'))}</td>}</tr></tbody>}
          </table>
        </div>
      )}
    </>
  );
}

// ⚙️ नियम — सिर्फ़ मालिक
function Rules({ pg, done }) {
  const [f, setF] = useState({ managerId: pg.manager?.id || '', penalty: String(pg.rules.penalty), from: pg.rules.from });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    setBusy(true); setErr('');
    try { await call('/rules', 'PUT', { managerId: f.managerId, penalty: Number(f.penalty) || 0, from: f.from }); done('✅ नियम सेव हो गए'); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <div style={card}>
      <div style={{ fontWeight: 900, fontSize: 16, marginBottom: 8 }}>⚙️ छुट्टी के नियम</div>
      <label style={lb}>पहली मंज़ूरी कौन देगा<select value={f.managerId} onChange={e => setF({ ...f, managerId: e.target.value })} style={fld}><option value="">— सागर तोमर (अपने आप) —</option>{pg.staff.map(s => <option key={s.id} value={s.id}>{s.name}{s.position ? ` (${s.position})` : ''}</option>)}</select></label>
      <label style={lb}>बिना मंज़ूरी छुट्टी पर जुर्माना (₹, हर दिन)<input type="number" inputMode="numeric" min="0" value={f.penalty} onChange={e => setF({ ...f, penalty: e.target.value })} style={fld} /></label>
      <label style={lb}>जुर्माना किस तारीख़ से<input type="date" value={f.from} onChange={e => setF({ ...f, from: e.target.value })} style={fld} /></label>
      <ul style={{ fontSize: 13, lineHeight: 1.7, paddingLeft: 18, color: '#334155', margin: '0 0 10px' }}>
        <li>पहले से मंज़ूर: जुर्माना नहीं। उस दिन का वेतन कटे या नहीं, आप मंज़ूरी देते समय चुनते हैं।</li>
        <li>आवेदन नहीं, या आपकी अंतिम मंज़ूरी नहीं: उस दिन का वेतन + जुर्माना।</li>
        <li>आपातकाल: बाद में भी आवेदन हो सकता है। आप मंज़ूर करें तो जुर्माना नहीं।</li>
        <li>मंज़ूर दिन पर कर्मचारी आ जाए तो कुछ नहीं कटता। रविवार नहीं गिनते।</li>
        <li>मैनेजर की अपनी छुट्टी सीधे आपके पास आती है।</li>
        <li>फ़ैसला न हो तो याद अपने-आप जाती है: आपातकाल में हर 30 मिनट, छुट्टी आज या कल की हो तो हर घंटे, बाक़ी में हर 3 घंटे (सुबह 9 से रात 8:30)।</li>
        <li>मैनेजर दो याद के बाद भी जवाब न दें तो आपको बता दिया जाता है।</li>
      </ul>
      {err && <div role="alert" style={{ color: '#b91c1c', fontWeight: 700, fontSize: 13, marginBottom: 6 }}>⚠️ {err}</div>}
      <button onClick={save} disabled={busy} style={{ ...btn(C.green), width: '100%', fontSize: 15 }}>{busy ? '⏳' : '💾 सेव करें'}</button>
    </div>
  );
}
