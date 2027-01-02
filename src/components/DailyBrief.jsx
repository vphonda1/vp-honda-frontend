// ════════════════════════════════════════════════════════════════════════════
// src/components/DailyBrief.jsx — 🆕 📋 ऐप खुलते ही पॉप-अप (मालिक और स्टाफ़ के लिए अलग)
// ════════════════════════════════════════════════════════════════════════════
// स्टाफ़ — चार कदम:
//   1️⃣ 🕘 आज      — GPS से check-in, और 🆕 उसके नीचे "आज आपके लिए": पद के हिसाब से ज़रूरी चीज़ें
//                      (backend utils/popup.js; मालिक Reports → ⚙️ सेटिंग्स → स्टाफ़ का popup से बदलते हैं)
//   2️⃣ 📘 SOP      — 🆕 अपने पद की ओपनिंग चेकलिस्ट (टिक → आज की SOP रिपोर्ट में) + मुख्य नियम
//   3️⃣ 📋 आज का काम — मालिक ने जो काम दिया (रिमाइंडर में "किसे करना है"), हर काम पर
//                      ✅ हो गया / ⏳ चल रहा / ⚠️ दिक़्क़त + छोटा नोट → मालिक तक
//   4️⃣ 📝 रिपोर्ट  — 🆕 SOP दैनिक रिपोर्ट (पेज /sop) + मालिक के लिए फ़ीडबैक
// मालिक — आज का हाल, कौन आया/नहीं आया, स्टाफ़ का फ़ीडबैक, स्टाफ़ के बाक़ी काम,
//         ➕ स्टाफ़ को काम दें, गाड़ी स्टॉक
//
// App.jsx का छोटा BriefGate तय करता है कब खुले (दिन में पहली बार; स्टाफ़ के लिए जब तक
// हाज़िरी न लगे). मेनू का "📋 आज का काम" (?brief=1) से कभी भी खुलता है.
// यह पूरी file lazy है — खुलने पर ही download होती है.
// ════════════════════════════════════════════════════════════════════════════
import { b3 } from '../utils/ui3d';      // 🆕 3D बटन
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../utils/apiConfig';
import { getStableLocation } from '../utils/stableGps';   // 🆕
import { getAssistSession, requestAssistSession, clearAssistSession } from '../utils/assistantSession';
import { DayStrip } from './DashKit';
import { MiniMonth, TeamLines, GateCard } from './StaffMonth';      // 🆕 🎯 टारगेट, रिज़ल्ट; 🔒 कल का काम
import { ROLES, ROLE_SOP, CHECKS, isMonday, lastSaturday } from '../utils/sopData';   // 🆕 SOP

export const BRIEF_KEY = 'vpBrief';
const C = { ink: '#0f172a', sub: '#64748b', line: '#e2e8f0', soft: '#f8fafc', red: '#DC0000', navy: '#1e1b4b', blue: '#2563eb', green: '#16a34a', amber: '#b45309' };
const btn = (bg, fg = '#fff', bd) => ({
  ...b3(bg), color: fg, border: `1px solid ${bd || bg}`, borderRadius: 10, padding: '8px 12px',
  fontSize: 13, fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, whiteSpace: 'nowrap',
});
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fmtDay = (iso) => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? iso : d.toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' }); };
const hhmm = (t) => String(t || '').slice(0, 5);

/** इस फ़ोन पर आज पॉप-अप देखा / हाज़िरी लगी — याद रखो */
function markSeen(user, att) {
  try { localStorage.setItem(BRIEF_KEY, JSON.stringify({ uid: String(user?.staffId || user?.id || ''), date: localDay(), att: !!att })); } catch {}
}

async function tFetch(path, opts = {}) {
  const s = getAssistSession();
  if (!s) { const e = new Error('unlock'); e.status = 401; throw e; }
  const res = await fetch(api(path), {
    ...opts,
    headers: { Authorization: `Bearer ${s.token}`, ...(opts.body ? { 'Content-Type': 'application/json' } : {}) },
  }).catch(() => { throw new Error('Server से connection नहीं हुआ — थोड़ी देर बाद फिर खोलें।'); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { if (res.status === 401) clearAssistSession(); const e = new Error(data.error || `गड़बड़ी (${res.status})`); e.status = res.status; throw e; }
  return data;
}

// ════════════════════════════════════════════════════════════════════════════
export default function DailyBrief({ user, onClose }) {
  const isOwner = user?.role === 'admin';
  const [brief, setBrief] = useState(null);
  const [needPin, setNeedPin] = useState(false);
  const [err, setErr] = useState('');
  const [attDone, setAttDone] = useState(false);

  const load = useCallback(async () => {
    setErr('');
    try { const b = await tFetch('/api/assistant/brief'); setBrief(b); setNeedPin(false); if (b.attendance?.in) setAttDone(true); }
    catch (e) { if (e.status === 401) setNeedPin(true); else setErr(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const close = () => { markSeen(user, isOwner || attDone); onClose?.(); };

  // Esc से बंद, पीछे scroll रुके
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div role="dialog" aria-modal="true" aria-label={isOwner ? 'आज का हाल' : 'आज की शुरुआत'}
      style={{ position: 'fixed', inset: 0, zIndex: 190, background: 'rgba(15,23,42,.55)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div style={{
        background: '#fff', width: '100%', maxWidth: 560, maxHeight: '92vh', borderRadius: '18px 18px 0 0',
        display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 -12px 40px rgba(0,0,0,.35)',
      }}>
        {/* सिर */}
        <div style={{ background: `linear-gradient(135deg, ${C.navy}, ${C.red})`, color: '#fff', padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <img src="/logo.png" alt="" width={34} height={34} style={{ width: 34, height: 34, borderRadius: '50%', background: '#fff', objectFit: 'contain' }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 900, fontSize: 16 }}>नमस्ते {isOwner ? '🙏' : (user?.name || '').split(' ')[0]}!</div>
            <div style={{ fontSize: 12, opacity: .85 }}>{new Date().toLocaleDateString('hi-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          </div>
          <button onClick={close} aria-label="बंद करें" style={{ ...btn('rgba(255,255,255,.15)', '#fff', 'rgba(255,255,255,.35)'), padding: '6px 10px' }}>✕</button>
        </div>

        <div style={{ overflowY: 'auto', padding: 14, flex: 1, overscrollBehavior: 'contain' }}>
          {err && <div style={{ background: '#fef2f2', color: '#b91c1c', borderRadius: 10, padding: '8px 10px', fontSize: 13, fontWeight: 700, marginBottom: 10 }}>⚠️ {err}</div>}
          {isOwner
            ? <OwnerBrief brief={brief} needPin={needPin} user={user} reload={load} close={close} />
            : <StaffBrief brief={brief} needPin={needPin} user={user} reload={load} close={close} attDone={attDone} setAttDone={setAttDone} />}
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 👷 स्टाफ़ — 1 हाज़िरी → 2 आज का काम → 3 फ़ीडबैक
// ════════════════════════════════════════════════════════════════════════════
function StaffBrief({ brief, needPin, user, reload, close, attDone, setAttDone }) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const nT = brief?.tasks?.length || 0, steps = [[1, '🕘 आज'], [2, '📘 SOP'], [3, `📋 काम${nT ? ` (${nT})` : ''}`], [4, '📝 रिपोर्ट']], go = to => { close(); navigate(to); };
  return (
    <>
      {brief?.notice && <div role="note" style={{ background: '#fef9c3', border: '1px solid #fde047', borderRadius: 12, padding: '10px 12px', marginBottom: 10, fontSize: 15, fontWeight: 700, lineHeight: 1.5 }}>📢 {brief.notice}</div>}
      <LeaveBox leave={brief?.leave} go={go} />
      {step === 1 && !(brief?.gate && !attDone) && <MiniMonth x={brief?.perf} go={go} />}
      <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
        {steps.map(([n, l]) => (
          <button key={n} onClick={() => setStep(n)} style={{
            flex: 1, border: 'none', borderRadius: 10, padding: '7px 4px', fontSize: 12, fontWeight: 800, cursor: 'pointer',
            background: step === n ? C.red : (n === 1 && attDone) || (n < step) ? '#dcfce7' : C.soft,
            color: step === n ? '#fff' : C.ink,
          }}>{(n === 1 && attDone && step !== 1) ? '✅ आज' : `${n}. ${l}`}</button>
        ))}
      </div>
      {step === 1 && <AttendanceStep user={user} brief={brief} done={attDone} onDone={() => { setAttDone(true); markSeen(user, true); reload(); }} reload={reload} next={() => setStep(2)}>{needPin ? <PinCard user={user} onDone={reload} /> : <ForYou cards={brief?.cards} go={go} />}</AttendanceStep>}
      {step === 2 && (needPin ? <PinCard user={user} onDone={reload} /> : <SopStep brief={brief} close={close} next={() => setStep(3)} />)}
      {step === 3 && (needPin ? <PinCard user={user} onDone={reload} /> : <TasksStep brief={brief} reload={reload} next={() => setStep(4)} close={close} />)}
      {step === 4 && (needPin ? <PinCard user={user} onDone={reload} /> : <FeedbackStep brief={brief} close={close} />)}
    </>
  );
}

// ── 🆕 🌴 छुट्टी — मालिक/मैनेजर: किस पर फ़ैसला बाक़ी; स्टाफ़: अपने आवेदन की स्थिति ─────────
const LV_ST = { pending: '⏳ मैनेजर के पास', manager_ok: '⏳ मालिक के पास', approved: '✅ मंज़ूर', rejected: '❌ मंज़ूर नहीं — न आए तो वेतन और जुर्माना कटेगा' };
function LeaveBox({ leave, owner, go }) {
  const todo = leave?.todo || [], mine = leave?.mine || [];
  if (!todo.length && !mine.length) return null;
  const when = l => (l.from === l.to ? fmtDay(l.from) : `${fmtDay(l.from)} – ${fmtDay(l.to)}`) + (l.half ? ' (आधा दिन)' : '');
  return (
    <div style={{ border: '1px solid #bbf7d0', background: '#f0fdf4', borderRadius: 12, padding: 10, marginBottom: 12, fontSize: 13 }}>
      {todo.length > 0 && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <b style={{ fontSize: 14 }}>🌴 छुट्टी की मंज़ूरी बाक़ी ({todo.length})</b>
            <button onClick={() => go('/leave?tab=todo')} style={{ ...btn(C.green), padding: '5px 10px', fontSize: 12 }}>फ़ैसला दें →</button>
          </div>
          {todo.slice(0, 4).map(l => <div key={l.id} style={{ marginTop: 4 }}>{l.kind === 'emergency' ? '🚨 ' : ''}<b>{l.name}</b> · {when(l)} · {l.category}{owner && l.status === 'pending' ? <span style={{ color: C.sub }}> ({l.seen ? 'मैनेजर ने देखी, फ़ैसला बाक़ी' : 'मैनेजर ने नहीं देखा'})</span> : l.fwd ? <span style={{ color: C.sub }}> (मैनेजर ने आगे भेजी)</span> : ''}</div>)}
          {todo.length > 4 && <div style={{ color: C.sub }}>+{todo.length - 4} और</div>}
        </>
      )}
      {mine.map(l => <button key={l.id} onClick={() => go('/leave?tab=mine')} style={{ display: 'block', background: 'none', border: 'none', padding: '3px 0', textAlign: 'left', cursor: 'pointer', fontSize: 13, color: C.ink }}>🌴 मेरी छुट्टी {when(l)}: <b>{l.status === 'pending' && l.seen ? '👀 मैनेजर ने देखी, फ़ैसला बाक़ी' : LV_ST[l.status]}</b>{l.status === 'approved' ? ` · ${l.pay === 'paid' ? 'वेतन नहीं कटेगा' : 'वेतन कटेगा'}` : ''}</button>)}
    </div>
  );
}

// ── 1️⃣ हाज़िरी ─────────────────────────────────────────────────────────────────
// ── 🆕 👋 आज आपके लिए — server पद देखकर कार्ड भेजता है: { ic, t, n, line, bad, bar, m, rows, to } ─────────
function ForYou({ cards, go }) {
  if (!cards) return <Loading />;
  if (!cards.length) return null;
  return (
    <div style={{ textAlign: 'left', marginTop: 14 }}>
      <div style={{ fontWeight: 900, fontSize: 15.5, marginBottom: 7 }}>👋 आज आपके लिए</div>
      {cards.map(c => (
        <div key={c.k} style={{ border: `1px solid ${c.bad ? '#fecaca' : C.line}`, borderLeft: `4px solid ${c.bad ? '#b91c1c' : C.navy}`, borderRadius: 11, padding: '9px 11px', marginBottom: 8 }}>
          <button type="button" onClick={() => go(c.to)} style={{ display: 'flex', gap: 8, alignItems: 'center', width: '100%', background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', color: C.ink, font: 'inherit' }}>
            <span style={{ fontSize: 19 }}>{c.ic}</span><span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14.5 }}>{c.t}</b><span style={{ display: 'block', fontSize: 13, color: c.bad ? '#b91c1c' : C.sub, fontWeight: 600 }}>{c.line}</span></span>
            {c.n !== undefined && <span style={{ fontSize: 21, fontWeight: 900, color: c.bad ? '#b91c1c' : C.ink }}>{c.n}</span>}<span aria-hidden="true" style={{ color: C.sub }}>›</span>
          </button>
          {c.bar !== null && c.bar !== undefined && <div style={{ height: 8, background: '#f1f5f9', borderRadius: 4, marginTop: 7 }}><div style={{ width: `${c.bar}%`, height: 8, borderRadius: 4, background: C.green }} /></div>}
          {c.m && <DayStrip m={c.m} />}
          {(c.rows || []).map((r, i) => <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', borderTop: `1px dashed ${C.line}`, marginTop: i ? 0 : 7, padding: '6px 0', fontSize: 13.5 }}>
            <span style={{ flex: 1, minWidth: 0 }}><b style={{ overflowWrap: 'anywhere' }}>{r.name}</b>{r.sub && <span style={{ display: 'block', fontSize: 12.5, color: C.sub, overflowWrap: 'anywhere' }}>{r.sub}</span>}</span>
            {r.right && <span style={{ fontWeight: 800, fontSize: 13, color: r.bad ? '#b91c1c' : C.ink, whiteSpace: 'nowrap' }}>{r.right}</span>}
            {r.phone && <a href={`tel:${r.phone}`} aria-label={`${r.name} को फ़ोन करें`} style={{ ...btn('#fff', C.green, '#bbf7d0'), padding: '5px 9px', textDecoration: 'none' }}>📞</a>}
          </div>)}
        </div>
      ))}
    </div>
  );
}

function AttendanceStep({ user, brief, done, onDone, next, reload, children }) {
  const [gate, setGate] = useState(null);      // 🆕 🔒 कल का काम नहीं भरा
  useEffect(() => { setGate(brief?.gate || null); }, [brief]);
  const [att, setAtt] = useState(brief?.attendance || null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [bad, setBad] = useState(false);

  // token न हो तब भी आज की हाज़िरी दिखे (Staff पन्ने वाला ही खुला रास्ता)
  useEffect(() => {
    if (brief?.attendance) { setAtt(brief.attendance); return; }
    if (!user?.staffId) return;
    fetch(api(`/api/attendance/today/${encodeURIComponent(user.staffId)}`)).then(r => (r.ok ? r.json() : null))
      .then(a => { if (a && a.checkInTime) { setAtt({ in: a.checkInTime, out: a.checkOutTime, late: !!a.isLate }); if (!done) onDone(); } })
      .catch(() => {});
  }, [brief, user]); // eslint-disable-line react-hooks/exhaustive-deps

  // 🆕 स्थिर GPS — कुछ सेकंड की readings का औसत, ±accuracy server तक जाती है
  const checkIn = async () => {
    setBusy(true); setMsg('📡 GPS पकड़ रहे हैं…'); setBad(false);
    let loc;
    try { loc = await getStableLocation({ maxMs: 12000, goodAcc: 20, minSamples: 3, onProgress: setMsg }); }
    catch (e) { setBusy(false); setBad(true); setMsg(e.message); return; }
    try {
      const res = await fetch(api('/api/attendance/check-in'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staffId: user.staffId, staffName: user.name, lat: loc.lat, lng: loc.lng, accuracy: loc.accuracy }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        // पहले से लगी हो तो वह भी "हो गया" ही है
        if (/पहले से/.test(d.error || '')) { setMsg('✅ आज की हाज़िरी पहले से लगी है।'); onDone(); }
        else { if (d.need === 'report' && d.gate) setGate(d.gate); setBad(true); setMsg(d.error || 'हाज़िरी नहीं लगी।'); }
      } else {
        setAtt({ in: d.attendance?.checkInTime, late: !!d.isLate });
        setMsg(`${d.message || '✅ हाज़िरी लग गई'} · दूरी ${d.distance ?? 0}m (±${loc.accuracy}m)`); onDone();
      }
    } catch { setBad(true); setMsg('❌ Server से connection नहीं हुआ — internet जाँचें।'); }
    setBusy(false);
  };

  const isDone = done || !!att?.in;
  if (gate && !isDone && getAssistSession()) return <GateCard gate={gate} onDone={() => { setGate(null); setBad(false); setMsg('✅ काम जमा हो गया। अब हाज़िरी लगाएँ।'); reload(); }} />;
  return (
    <div style={{ textAlign: 'center', padding: '8px 4px' }}>
      <div style={{ fontSize: 44 }}>{isDone ? '✅' : '🕘'}</div>
      {isDone ? (
        <>
          <div style={{ fontWeight: 900, fontSize: 17, marginTop: 4 }}>आज की हाज़िरी लग गई</div>
          {att?.in && <div style={{ fontSize: 14, color: C.sub, marginTop: 4 }}>आए: {hhmm(att.in)}{att.late ? ' · ⚠️ देर से' : ''}{att.out ? ` · गए: ${hhmm(att.out)}` : ''}</div>}
        </>
      ) : (
        <>
          <div style={{ fontWeight: 900, fontSize: 17, marginTop: 4 }}>पहले हाज़िरी लगाएँ</div>
          <div style={{ fontSize: 13, color: C.sub, marginTop: 4 }}>शोरूम पर रहते हुए दबाएँ — फ़ोन की location से हाज़िरी लगती है।</div>
          <button onClick={checkIn} disabled={busy} style={{ ...btn(C.green), fontSize: 16, padding: '14px 22px', marginTop: 14, width: '100%' }}>
            {busy ? '⏳ लगा रहे हैं…' : '📍 हाज़िरी लगाएँ'}
          </button>
        </>
      )}
      {msg && <div style={{ fontSize: 13, fontWeight: 700, marginTop: 10, color: bad ? '#b91c1c' : C.green }}>{msg}</div>}
      {children}
      <div style={{ marginTop: 16 }}>
        <button onClick={next} style={isDone ? { ...btn(C.blue), width: '100%' } : { ...btn('#fff', C.sub, C.line), fontSize: 12 }}>
          {isDone ? 'आगे: SOP और काम →' : 'बाद में, पहले काम देखें'}
        </button>
      </div>
    </div>
  );
}

// ── 2️⃣ आज का काम ──────────────────────────────────────────────────────────────
// ── 🆕 🚗 RTO की याद — insurance + 3 दिन से रोज़; 7वें दिन के बाद पेनल्टी ─────────
const RTO_ST = { penalty: ['#fee2e2', '#b91c1c', '🚨'], last: ['#ffedd5', '#c2410c', '⏰'], due: ['#fef9c3', '#854d0e', '🚗'], noins: ['#fee2e2', '#b91c1c', '🛡️'] };
/** 🆕 🔔 आज किन ग्राहकों को याद करना है — Reminders पेज वाली ही गिनती */
function RemindBox({ d, go, owner }) {
  if (!d) return null;
  const T = [['service', '🔧', 'सर्विस', 'service'], ['insurance', '🛡️', 'बीमा', 'insurance-renewal'], ['payment', '💳', 'पैसे', 'payment'], ['call', '📞', 'Call', 'call']].map(([k, i, l, t]) => ({ k, i, l, t, x: d[k] || {} })).filter(o => (o.x.today || 0) + (o.x.tomorrow || 0) + (o.x.week || 0) + (o.x.overdue || 0) > 0);
  const top = [...(d.service?.top || []).map(x => ({ ...x, i: '🔧' })), ...(d.insurance?.top || []).map(x => ({ ...x, i: '🛡️', what: 'बीमा' })), ...(d.payment?.top || []).map(x => ({ ...x, i: '💳', what: `₹${Number(x.amount).toLocaleString('en-IN')} बाक़ी` }))].sort((a, b) => Math.abs(a.left) - Math.abs(b.left)).slice(0, owner ? 4 : 6);
  if (!T.length && !d.parts?.length) return null;
  const when = n => (n === 0 ? 'आज' : n === 1 ? 'कल' : n > 0 ? `${n} दिन में` : `${-n} दिन निकले`);
  return (
    <div style={{ border: '1px solid #bfdbfe', background: '#eff6ff', borderRadius: 12, padding: 10, marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}><b style={{ fontSize: 14 }}>🔔 आज इन्हें याद करना है</b><button onClick={() => go('/reminders?v=day')} style={{ ...btn('#b91c1c'), padding: '5px 9px', fontSize: 12, marginLeft: 'auto' }}>📄 मेरे काम की PDF</button><button onClick={() => go('/reminders')} style={{ ...btn('#fff', C.blue, C.line), padding: '4px 9px', fontSize: 12 }}>सब देखें →</button></div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 4 }}>{T.map(o => <button key={o.k} onClick={() => go(`/reminders?type=${o.t}`)} style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 9, padding: '6px 9px', fontSize: 13, cursor: 'pointer', color: C.ink }}>{o.i} <b>{o.l}</b> · {[o.x.today ? <b key="t" style={{ color: C.red }}>आज {o.x.today}</b> : (o.x.tomorrow || 0) + (o.x.week || 0) ? `7 दिन में ${(o.x.tomorrow || 0) + (o.x.week || 0)}` : null, o.x.overdue ? <span key="o" style={{ color: C.amber }}>{o.x.overdue} निकल चुके</span> : null].filter(Boolean).flatMap((x, i) => (i ? [' · ', x] : [x]))}</button>)}</div>
      {top.map(r => <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', padding: '5px 0', borderTop: `1px dashed ${C.line}`, fontSize: 13 }}><span style={{ minWidth: 0 }}>{r.i} <b>{r.name}</b> <span style={{ color: C.sub }}>· {[r.what, r.vehicle].filter(Boolean).join(' · ')}</span></span><span style={{ whiteSpace: 'nowrap', fontWeight: 800, color: r.left <= 0 ? C.red : C.ink }}>{when(r.left)}{r.phone?.length === 10 && <a href={`tel:${r.phone}`} aria-label={`${r.name} को कॉल`} style={{ textDecoration: 'none', fontSize: 16, marginLeft: 6 }}>📞</a>}</span></div>)}
      {d.parts?.length > 0 && <button onClick={() => go('/reminders?type=parts')} style={{ width: '100%', textAlign: 'left', background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 9, padding: '7px 9px', marginTop: 6, fontSize: 13, cursor: 'pointer', color: C.ink }}>🔩 <b>आने वाली सर्विस में कम पड़ेंगे:</b> {d.parts.slice(0, 3).map(p => `${p.name} (${p.short})`).join(', ')}{d.parts.length > 3 ? ` और ${d.parts.length - 3}` : ''}</button>}
    </div>
  );
}

function RtoDue({ list, go }) {
  if (!list?.length) return null;
  const fmt = (s) => (s ? new Date(`${s}T12:00:00`).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' }) : '');
  return (
    <div style={{ border: '1px solid #fecaca', background: '#fff7ed', borderRadius: 12, padding: 10, marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <b style={{ fontSize: 14 }}>🚗 बीमा / RTO बाक़ी ({list.length})</b>
        <button onClick={go} style={{ ...btn('#fff', C.blue, C.line), padding: '4px 9px', fontSize: 12 }}>सब देखें →</button>
      </div>
      {list.slice(0, 6).map(r => {
        const [bg, fg, ic] = RTO_ST[r.stage] || RTO_ST.due;
        const ph = String(r.phone || '').replace(/\D/g, '').slice(-10);
        return (
          <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'center', padding: '5px 0', borderTop: `1px dashed ${C.line}` }}>
            <div style={{ minWidth: 0, fontSize: 13 }}>
              <b>{r.name}</b> <span style={{ color: C.sub }}>· {r.model}</span>
              <div style={{ fontSize: 11.5, color: C.sub }}>{r.stage === 'noins' ? `बीमा अभी नहीं हुआ${r.saleDate ? ` · बिकी ${fmt(r.saleDate)}` : ''}` : `आख़िरी दिन ${fmt(r.deadline)}`}{ph ? '' : ' · नंबर नहीं'}</div>
            </div>
            <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexShrink: 0 }}>
              <span style={{ background: bg, color: fg, borderRadius: 999, padding: '3px 9px', fontSize: 12, fontWeight: 900, whiteSpace: 'nowrap' }}>{ic} {r.msg}</span>
              {ph && <a href={`tel:${ph}`} aria-label={`${r.name} को कॉल`} style={{ textDecoration: 'none', fontSize: 16 }}>📞</a>}
            </div>
          </div>
        );
      })}
      {list.length > 6 && <div style={{ fontSize: 12, color: C.sub, marginTop: 3 }}>+{list.length - 6} और</div>}
    </div>
  );
}

function TasksStep({ brief, reload, next }) {
  if (!brief) return <Loading />;
  const tasks = brief.tasks || [];
  return (
    <>
      <div style={{ fontWeight: 900, fontSize: 15, marginBottom: 2 }}>📋 आज का काम ({tasks.length})</div>
      <div style={{ fontSize: 12, color: C.sub, marginBottom: 10 }}>हर काम पर बताएँ कि क्या हुआ — मालिक को उसी समय दिख जाता है।</div>
      {tasks.length === 0 && <Empty>🎉 आज आपके लिए कोई काम दर्ज नहीं है।</Empty>}
      {tasks.map(t => <TaskCard key={t.id} t={t} onSent={reload} />)}
      {brief.upcoming > 0 && <div style={{ fontSize: 12, color: C.sub, margin: '4px 0 8px' }}>📅 अगले 3 दिन में {brief.upcoming} और काम हैं।</div>}
      <button onClick={next} style={{ ...btn(C.blue), width: '100%', marginTop: 6 }}>आगे — फ़ीडबैक →</button>
    </>
  );
}

function TaskCard({ t, onSent }) {
  const [pick, setPick] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState('');
  const send = async () => {
    setBusy(true);
    try {
      await tFetch('/api/assistant/feedback', { method: 'POST', body: JSON.stringify({ taskId: t.id, status: pick, note }) });
      setSent(pick === 'done' ? '✅ पूरा दर्ज हुआ' : pick === 'problem' ? '⚠️ दिक़्क़त मालिक को बताई' : '⏳ अपडेट भेजा');
      setPick(''); setNote('');
      if (pick === 'done') setTimeout(onSent, 1200);
    } catch (e) { setSent('❌ ' + e.message); }
    setBusy(false);
  };
  const choices = [['done', '✅ हो गया', C.green], ['doing', '⏳ चल रहा', C.blue], ['problem', '⚠️ दिक़्क़त', C.amber]];
  return (
    <div style={{ border: `1px solid ${t.overdue ? '#fecaca' : C.line}`, borderLeft: `4px solid ${t.overdue ? C.red : t.mine ? C.blue : C.line}`, borderRadius: 12, padding: '9px 11px', marginBottom: 8, background: '#fff' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 900, fontSize: 14 }}>{t.title}</div>
          {t.notes && <div style={{ fontSize: 12.5, color: '#334155', marginTop: 2 }}>{t.notes}</div>}
          <div style={{ fontSize: 11.5, color: C.sub, marginTop: 2 }}>
            {[t.customerName, t.vehicle, t.due ? (t.overdue ? `⏰ ${fmtDay(t.due)} से बाक़ी` : 'आज') : '', t.mine ? (t.from ? `दिया: ${t.from}` : '') : 'सबके लिए'].filter(Boolean).join(' · ')}
          </div>
          {t.lastUpdate && <div style={{ fontSize: 11.5, color: C.blue, marginTop: 2 }}>पिछला: {t.lastUpdate.text}</div>}
        </div>
        {t.phone && <a href={`tel:+91${t.phone}`} style={{ ...btn('#eff6ff', C.blue, '#bfdbfe'), padding: '5px 9px', textDecoration: 'none' }}>📞</a>}
      </div>
      {sent ? <div style={{ fontSize: 12.5, fontWeight: 800, marginTop: 6, color: sent.startsWith('❌') ? '#b91c1c' : C.green }}>{sent}</div> : (
        <>
          <div style={{ display: 'flex', gap: 5, marginTop: 8 }}>
            {choices.map(([k, l, col]) => (
              <button key={k} onClick={() => setPick(p => (p === k ? '' : k))}
                style={{ ...btn(pick === k ? col : '#fff', pick === k ? '#fff' : col, col), flex: 1, padding: '6px 4px', fontSize: 12 }}>{l}</button>
            ))}
          </div>
          {pick && (
            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={pick === 'problem' ? 'क्या दिक़्क़त है?' : 'छोटा नोट (ज़रूरी नहीं)'}
                aria-label="नोट" style={{ flex: 1, minWidth: 0, border: `1px solid ${C.line}`, borderRadius: 9, padding: '0 10px', height: 36, fontSize: 13.5 }} />
              <button onClick={send} disabled={busy || (pick === 'problem' && !note.trim())} style={{ ...btn(C.ink), height: 36 }}>{busy ? '⏳' : 'भेजें'}</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── 3️⃣ फ़ीडबैक ───────────────────────────────────────────────────────────────
// ── 2️⃣ 📘 SOP — ओपनिंग चेकलिस्ट + मुख्य नियम ───────────────────────────────
function SopStep({ brief, close, next }) {
  const navigate = useNavigate();
  const role = brief?.sopRole || brief?.sop?.formKey || '';
  const today = brief?.today || localDay();
  const [rep, setRep] = useState(null);
  const [checks, setChecks] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!role) return;
    tFetch(`/api/sop/report?date=${today}&formKey=${role}`).then(({ report }) => { setRep(report); setChecks(report?.data?.checks || {}); }).catch(() => {});
  }, [role, today]);
  if (!brief) return <Loading />;
  const go = (to) => { close(); navigate(to); };
  if (!role) {
    return (
      <>
        <div style={{ fontWeight: 900, fontSize: 15 }}>📘 VP Honda SOP</div>
        <Empty>आपका SOP पद अभी तय नहीं — मालिक तय करेंगे। तब तक SOP पढ़ें।</Empty>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => go('/sop?tab=sop')} style={{ ...btn(C.blue), flex: 1 }}>📖 SOP पढ़ें</button>
          <button onClick={next} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>आगे →</button>
        </div>
      </>
    );
  }
  const open = CHECKS[role]?.open || [];
  const main = ROLE_SOP[role]?.[0];
  const saveChecks = async () => {
    setBusy(true); setMsg('');
    try {
      // बाक़ी रिपोर्ट (आँकड़े) जस की तस — सिर्फ़ चेकलिस्ट जुड़ती है
      const data = { items: rep?.data?.items || {}, checks: { ...(rep?.data?.checks || {}), ...checks }, extra: rep?.data?.extra || {} };
      const { report } = await tFetch('/api/sop/report', { method: 'POST', body: JSON.stringify({ date: today, formKey: role, data, submit: false }) });
      setRep(report); setMsg('✅ ओपनिंग चेकलिस्ट सेव');
      setTimeout(next, 700);
    } catch (e) { setMsg('⚠️ ' + e.message); }
    setBusy(false);
  };
  const t = today;
  const meetDay = isMonday(t), auditDay = t === lastSaturday(Number(t.slice(0, 4)), Number(t.slice(5, 7)));
  return (
    <>
      <div style={{ fontWeight: 900, fontSize: 15 }}>{ROLES[role]?.icon} आपका पद: {ROLES[role]?.full}</div>
      {main && <div style={{ fontSize: 12.5, color: C.sub, margin: '2px 0 8px' }}>{main.p}</div>}
      {meetDay && <div style={{ background: '#dbeafe', color: '#1e40af', borderRadius: 10, padding: '7px 10px', fontSize: 13, fontWeight: 800, marginBottom: 8 }}>🔵 आज सोमवार — साप्ताहिक समीक्षा बैठक (20–30 मिनट)</div>}
      {auditDay && <div style={{ background: '#ffedd5', color: '#9a3412', borderRadius: 10, padding: '7px 10px', fontSize: 13, fontWeight: 800, marginBottom: 8 }}>🟠 आज महीने का अंतिम शनिवार — फिजिकल स्टॉक मिलान</div>}
      <div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 4 }}>🌅 ओपनिंग चेकलिस्ट</div>
      {open.map(c => (
        <label key={c.k} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '6px 0', fontSize: 13.5, borderTop: `1px dashed ${C.line}`, cursor: 'pointer' }}>
          <input type="checkbox" checked={!!checks[c.k]} disabled={!!rep?.review} onChange={e => setChecks(x => ({ ...x, [c.k]: e.target.checked }))} style={{ width: 18, height: 18, flexShrink: 0, marginTop: 1 }} />
          <span style={{ color: checks[c.k] ? C.green : C.ink }}>{c.l}</span>
        </label>
      ))}
      {msg && <div style={{ fontSize: 12.5, fontWeight: 700, color: /⚠️/.test(msg) ? '#b91c1c' : C.green, marginTop: 6 }}>{msg}</div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button onClick={saveChecks} disabled={busy || !!rep?.review} style={{ ...btn(C.green), flex: 1.4 }}>{busy ? '⏳' : '✅ सेव करें, आगे →'}</button>
        <button onClick={() => go('/sop?tab=sop')} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>📖 मेरा SOP</button>
      </div>
    </>
  );
}

function FeedbackStep({ brief, close }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const quick = ['सारे काम हो गए', 'ग्राहक ने बाद में बुलाया', 'पार्ट नहीं है', 'आज कोई दिक़्क़त नहीं'];       // छुट्टी का आवेदन अब /leave पर
  const send = async () => {
    if (!text.trim()) return;
    setBusy(true); setErr('');
    try { await tFetch('/api/assistant/feedback', { method: 'POST', body: JSON.stringify({ note: text }) }); setDone(true); setText(''); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const navigate = useNavigate();
  const sop = brief?.sop;
  return (
    <>
      {/* 🆕 SOP दैनिक रिपोर्ट */}
      <div style={{ background: sop?.status === 'submitted' ? '#f0fdf4' : '#eff6ff', border: `1px solid ${sop?.status === 'submitted' ? '#bbf7d0' : '#bfdbfe'}`, borderRadius: 12, padding: 10, marginBottom: 12 }}>
        <div style={{ fontWeight: 900, fontSize: 14 }}>📊 SOP दैनिक रिपोर्ट {sop?.status === 'submitted' ? '— ✅ जमा' : sop ? '— 💾 अधूरी' : '— अभी नहीं भरी'}</div>
        <div style={{ fontSize: 12, color: C.sub, margin: '2px 0 8px' }}>आज के आंकड़े + टिप्पणी + क्लोजिंग चेकलिस्ट — दिन के अंत में भरकर मालिक को जमा करें।</div>
        <button onClick={() => { close(); navigate('/sop?tab=report'); }} style={{ ...btn(sop?.status === 'submitted' ? C.green : C.blue), width: '100%' }}>
          📋 {sop?.status === 'submitted' ? 'रिपोर्ट देखें / बदलें' : 'दैनिक रिपोर्ट भरें'}
        </button>
      </div>
      <div style={{ fontWeight: 900, fontSize: 15 }}>📝 मालिक के लिए फ़ीडबैक</div>
      <div style={{ fontSize: 12, color: C.sub, margin: '2px 0 8px' }}>आज क्या हुआ, कोई दिक़्क़त, कोई सुझाव — सीधे मालिक को जाएगा।</div>
      {(brief?.reportSent || done) && <div style={{ background: '#f0fdf4', color: C.green, borderRadius: 10, padding: '7px 10px', fontSize: 13, fontWeight: 800, marginBottom: 8 }}>✅ आज की रिपोर्ट भेज दी है{done ? '' : ' — चाहें तो और लिखें'}।</div>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
        {quick.map(q => <button key={q} onClick={() => setText(t => (t ? `${t}। ${q}` : q))} style={{ ...btn('#fff', C.ink, C.line), padding: '5px 9px', fontSize: 12, fontWeight: 700 }}>{q}</button>)}
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder="यहाँ लिखें…" aria-label="फ़ीडबैक"
        style={{ width: '100%', boxSizing: 'border-box', border: `1px solid ${C.line}`, borderRadius: 10, padding: 10, fontSize: 14, resize: 'vertical' }} />
      {err && <div style={{ fontSize: 12.5, color: '#b91c1c', marginTop: 4 }}>⚠️ {err}</div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <button onClick={send} disabled={busy || !text.trim()} style={{ ...btn(C.green), flex: 1 }}>{busy ? '⏳ भेज रहे हैं…' : '📤 मालिक को भेजें'}</button>
        <button onClick={close} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>बंद करें</button>
      </div>
      <button onClick={() => { close(); navigate('/leave?tab=new'); }} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginTop: 8 }}>🌴 छुट्टी चाहिए? आवेदन करें</button>
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 👑 मालिक
// ════════════════════════════════════════════════════════════════════════════
function OwnerBrief({ brief, needPin, user, reload, close }) {
  const navigate = useNavigate();
  const go = (link) => { close(); navigate(link); };
  if (needPin) return <PinCard user={user} onDone={reload} />;
  if (!brief) return <Loading />;
  const { tiles = [], attendance = { present: [], absent: [] }, reports = [], taskUpdates = [], staffTasks = [], stock } = brief;
  return (
    <>
      {/* आज का हाल */}
      <Section title="📊 आज का हाल">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(118px, 1fr))', gap: 6 }}>
          {tiles.map((t, i) => (
            <button key={i} onClick={() => t.link && go(t.link)} style={{ textAlign: 'left', background: C.soft, border: `1px solid ${C.line}`, borderRadius: 10, padding: '7px 9px', cursor: t.link ? 'pointer' : 'default' }}>
              <div style={{ fontSize: 11, color: C.sub, fontWeight: 700 }}>{t.label}</div>
              <div style={{ fontSize: 16, fontWeight: 900, color: C.ink }}>{t.value}</div>
            </button>
          ))}
          {stock && (
            <button onClick={() => go('/vehicle-stock')} style={{ textAlign: 'left', background: C.soft, border: `1px solid ${C.line}`, borderRadius: 10, padding: '7px 9px', cursor: 'pointer' }}>
              <div style={{ fontSize: 11, color: C.sub, fontWeight: 700 }}>🚚 गाड़ी स्टॉक</div>
              <div style={{ fontSize: 16, fontWeight: 900 }}>{stock.inStock}{stock.aged ? <span style={{ fontSize: 11, color: C.amber }}> · {stock.aged} पुरानी</span> : ''}</div>
            </button>
          )}
        </div>
      </Section>

      {/* हाज़िरी */}
      <Section title={`🕘 हाज़िरी — ${attendance.present.length} आए, ${attendance.absent.length} नहीं`} action={['पूरा देखें', () => go('/staff-management')]}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {attendance.present.map((p, i) => <span key={i} style={pill('#f0fdf4', '#166534')}>✅ {p.name} · {hhmm(p.in)}{p.late ? ' ⚠️' : ''}</span>)}
          {attendance.absent.map((p, i) => <span key={`a${i}`} style={p.leave ? pill('#fce7f3', '#9d174d') : pill('#fef2f2', '#b91c1c')}>{p.leave ? '🌴' : '❌'} {p.name}{p.leave ? ' · छुट्टी' : ''}</span>)}
          {!attendance.present.length && !attendance.absent.length && <span style={{ fontSize: 12.5, color: C.sub }}>स्टाफ़ सूची ख़ाली है।</span>}
        </div>
      </Section>

      {/* 🆕 🏆 किसका महीना कैसा चल रहा है */}
      {brief.team?.length > 0 && <Section title="🏆 स्टाफ़ का महीना: टारगेट और रिज़ल्ट" action={['पूरा देखें', () => go('/sop?tab=result')]}><TeamLines list={brief.team} go={go} /></Section>}

      {/* 🆕 🌴 छुट्टी — मंज़ूरी बाक़ी */}
      <LeaveBox leave={brief.leave} owner go={go} />

      {/* 🆕 🔔 सर्विस, बीमा, पैसे, parts */}
      <RemindBox d={brief.remind} go={go} owner />

      {/* 🆕 🚗 RTO की याद */}
      <RtoDue list={brief.rto} go={() => go('/rto')} />

      {/* 🆕 SOP — आज की दैनिक रिपोर्ट, बैठक / स्टॉक मिलान का दिन */}
      {brief.sop && (
        <Section title={`📘 SOP रिपोर्ट — ${brief.sop.submitted} / ${brief.sop.total} जमा`} action={['टीम का दिन', () => go('/sop?tab=team')]}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {isMonday(brief.today) && <button onClick={() => go('/sop?tab=meeting')} style={{ ...pill('#dbeafe', '#1e40af'), border: 'none', cursor: 'pointer' }}>🔵 आज साप्ताहिक बैठक</button>}
            {brief.today === lastSaturday(Number(brief.today.slice(0, 4)), Number(brief.today.slice(5, 7))) && <button onClick={() => go('/sop?tab=audit')} style={{ ...pill('#ffedd5', '#9a3412'), border: 'none', cursor: 'pointer' }}>🟠 आज स्टॉक मिलान</button>}
            <button onClick={() => go('/sop?tab=owner')} style={{ ...pill(C.soft, C.ink), border: `1px solid ${C.line}`, cursor: 'pointer' }}>👑 आज की मालिक मॉनिटरिंग</button>
          </div>
        </Section>
      )}

      {/* स्टाफ़ का फ़ीडबैक */}
      <Section title={`📝 स्टाफ़ का फ़ीडबैक (${reports.length + taskUpdates.length})`}>
        {reports.length + taskUpdates.length === 0 && <div style={{ fontSize: 12.5, color: C.sub }}>आज अभी कोई फ़ीडबैक नहीं आया।</div>}
        {reports.map(r => <ReportItem key={r.id} r={r} reload={reload} />)}
        {taskUpdates.map((u, i) => (
          <div key={i} style={{ fontSize: 12.5, padding: '5px 0', borderTop: `1px dashed ${C.line}` }}>
            <b>{u.by}</b> · {u.title} — <span style={{ color: /⚠️/.test(u.text) ? C.amber : /✅/.test(u.text) ? C.green : C.blue }}>{u.text}</span>
          </div>
        ))}
      </Section>

      {/* स्टाफ़ के बाक़ी काम */}
      <Section title="📋 स्टाफ़ के आज के काम" action={['रिमाइंडर', () => go('/reminders')]}>
        {staffTasks.length === 0 && <div style={{ fontSize: 12.5, color: C.sub }}>किसी स्टाफ़ का आज का काम बाक़ी नहीं।</div>}
        {staffTasks.map((p, i) => (
          <div key={i} style={{ padding: '5px 0', borderTop: i ? `1px dashed ${C.line}` : 'none' }}>
            <div style={{ fontWeight: 800, fontSize: 13 }}>👤 {p.name} — {p.count} बाक़ी{p.overdue ? <span style={{ color: C.red }}> ({p.overdue} पुराने)</span> : ''}</div>
            {p.items.map((t, j) => <div key={j} style={{ fontSize: 12, color: t.overdue ? C.red : C.sub }}>• {t.title}{t.overdue ? ` (${fmtDay(t.due)} से)` : ''}</div>)}
          </div>
        ))}
      </Section>

      {/* ➕ काम दें */}
      <AssignTask staff={brief.staff || []} user={user} reload={reload} />

      <button onClick={close} style={{ ...btn(C.ink), width: '100%', marginTop: 4 }}>ठीक है — ऐप खोलें</button>
    </>
  );
}

function ReportItem({ r, reload }) {
  const [busy, setBusy] = useState(false);
  const read = async () => {
    setBusy(true);
    try { await fetch(api(`/api/reminders/${r.id}/complete`), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ by: 'मालिक' }) }); reload(); }
    catch {}
    setBusy(false);
  };
  return (
    <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '7px 9px', marginBottom: 6 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, fontSize: 13 }}><b>{r.by}</b> <span style={{ color: C.sub, fontSize: 11.5 }}>· {fmtDay(r.at)}</span><div style={{ marginTop: 2 }}>{r.text}</div></div>
        <button onClick={read} disabled={busy} style={{ ...btn('#fff', C.green, '#bbf7d0'), padding: '4px 8px', fontSize: 11.5 }}>{busy ? '⏳' : '✓ पढ़ लिया'}</button>
      </div>
    </div>
  );
}

function AssignTask({ staff, user, reload }) {
  const [to, setTo] = useState('');
  const [title, setTitle] = useState('');
  const [due, setDue] = useState(localDay());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const save = async () => {
    const st = staff.find(s => s.id === to);
    if (!title.trim() || !st) return;
    setBusy(true); setMsg('');
    try {
      const res = await fetch(api('/api/reminders'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), notes: '', dueDate: due, priority: 'normal', type: 'manual', assignedTo: st.id, assignedToName: st.name, createdBy: user?.name || 'मालिक' }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'सेव नहीं हुआ');
      setMsg(`✅ ${st.name} को काम दे दिया — उसके पॉप-अप और रिमाइंडर में दिखेगा।`); setTitle('');
      reload();
    } catch (e) { setMsg('❌ ' + e.message); }
    setBusy(false);
  };
  return (
    <Section title="➕ स्टाफ़ को काम दें">
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <select value={to} onChange={(e) => setTo(e.target.value)} aria-label="किसे" style={{ ...fld, flex: '1 1 130px' }}>
          <option value="">किसे?</option>
          {staff.map(s => <option key={s.id} value={s.id}>{s.name}{s.position ? ` (${s.position})` : ''}</option>)}
        </select>
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="कब तक" style={{ ...fld, flex: '0 1 150px' }} />
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="क्या काम है? जैसे: शर्मा जी को सर्विस के लिए कॉल" aria-label="काम"
          style={{ ...fld, flex: 1, minWidth: 0 }} onKeyDown={(e) => { if (e.key === 'Enter') save(); }} />
        <button onClick={save} disabled={busy || !to || !title.trim()} style={btn(C.green)}>{busy ? '⏳' : 'दें'}</button>
      </div>
      {msg && <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 6, color: msg.startsWith('❌') ? '#b91c1c' : C.green }}>{msg}</div>}
    </Section>
  );
}

// ── छोटे हिस्से ─────────────────────────────────────────────────────────────────
const fld = { border: `1px solid ${C.line}`, borderRadius: 9, padding: '0 10px', height: 38, fontSize: 13.5, background: '#fff' };
const pill = (bg, fg) => ({ background: bg, color: fg, borderRadius: 999, padding: '3px 9px', fontSize: 12, fontWeight: 700 });

function Section({ title, action, children }) {
  return (
    <div style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: '9px 11px', marginBottom: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 7 }}>
        <div style={{ flex: 1, fontWeight: 900, fontSize: 14 }}>{title}</div>
        {action && <button onClick={action[1]} style={{ background: 'none', border: 'none', color: C.blue, fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>{action[0]} →</button>}
      </div>
      {children}
    </div>
  );
}
const Loading = () => <div style={{ textAlign: 'center', color: C.sub, padding: 24 }}>⏳ खुल रहा है…</div>;
const Empty = ({ children }) => <div style={{ textAlign: 'center', color: C.sub, padding: 16, background: C.soft, borderRadius: 12, marginBottom: 8 }}>{children}</div>;

/** token न हो (दूसरा फ़ोन / पुराना login) — एक बार PIN / password */
function PinCard({ user, onDone }) {
  const isAdmin = user?.role === 'admin';
  const [val, setVal] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!val) return;
    setBusy(true); setErr('');
    try { await requestAssistSession(isAdmin ? { mode: 'admin', password: val } : { mode: 'staff', staffId: user?.staffId, pin: val }); setVal(''); await onDone(); }
    catch (x) { setErr(x.message); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} style={{ background: C.soft, borderRadius: 12, padding: 12 }}>
      <div style={{ fontWeight: 900, fontSize: 14 }}>🔐 एक बार पहचान</div>
      <div style={{ fontSize: 12.5, color: C.sub, margin: '3px 0 8px' }}>{isAdmin ? 'मालिक का password डालें' : 'अपना login password (या पुराना PIN) डालें'}।</div>
      <div style={{ display: 'flex', gap: 6 }}>
        <input type="password" value={val} onChange={(e) => setVal(e.target.value)} placeholder="Password"
          aria-label="Password" autoComplete="current-password" style={{ ...fld, flex: 1, minWidth: 0 }} />
        <button type="submit" disabled={busy} style={btn(C.blue)}>{busy ? '⏳' : 'खोलें'}</button>
      </div>
      {err && <div style={{ fontSize: 12.5, color: '#b91c1c', marginTop: 5 }}>{err}</div>}
    </form>
  );
}
