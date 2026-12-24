// ════════════════════════════════════════════════════════════════════════════
// RemindersPage.jsx — 🔔 रिमाइंडर 🆕 नया रूप      /reminders  ?type=service|insurance-renewal|insurance|payment|call|parts|old  ·  ?rid=…
//                     📨 ग्राहक संदेश 🆕          /reminders?v=send|auto|tpl|list|log   (components/MsgCenter.jsx)
// ════════════════════════════════════════════════════════════════════════════
// पूरी सूची server बनाकर देता है (GET /api/reminder-push/list) — वही हिसाब जिससे फ़ोन पर notification जाती है, इसलिए गिनती एक ही रहती है.
// पहले यह पेज 7 जगह से सारा data खींचकर फ़ोन में जोड़ता था: धीमा, और bill में गाड़ी नंबर न हो तो हो चुकी सर्विस भी "बाक़ी" दिखाता था.
//   नियम:  utils/reminderEngine.js (कब याद दिलाना है)  ·  utils/serviceBook.js (कौन-सी सर्विस, कितने KM, कौन-से parts)
//   संदेश: utils/reminderText.js
// एक कार्ड = एक ग्राहक, अंदर उसके सारे काम.
// ════════════════════════════════════════════════════════════════════════════
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, apiFetch, apiPost } from '../utils/apiConfig';
import { changedInterval } from '../utils/pollControl';
import { isRealRegNo } from '../utils/vehicleIdentity';
import { PRIORITY } from '../utils/reminderEngine';
import { waText, partsText } from '../utils/reminderText';
import { C, btn, card, chip, fld, grid2, linkBtn, topBtn, fmt, rs, today, Page, F, Err } from '../components/EntryKit';
import { reminderSets, reminderHtml, reminderPdf, WHEN as PDF_WHEN } from '../utils/reminderPdf';   // 🆕 📄 category-वार PDF
import { saveFile } from '../utils/taxInvoice';
import ReminderHealth from '../components/ReminderHealth';
import ReminderPushButton from '../components/ReminderPushButton';
import MsgTabs, { VIEWS } from '../components/MsgTabs';

const MsgCenter = lazy(() => import('../components/MsgCenter')), MsgOne = lazy(() => import('../components/MsgOne'));       // 🆕 📨

const CACHE = 'vpRemCache';
const TYPES = {
  service: { icon: '🔧', label: 'सर्विस', c: '#c2410c' }, 'insurance-renewal': { icon: '🛡️', label: 'बीमा', c: '#b91c1c' }, insurance: { icon: '🚗', label: 'RTO', c: '#7c3aed' }, payment: { icon: '💳', label: 'पैसे', c: '#15803d' },
  followup: { icon: '📞', label: 'Call', c: '#0369a1' }, booking: { icon: '📅', label: 'बुकिंग', c: '#0f766e' }, manual: { icon: '📌', label: 'काम', c: '#6d28d9' },
};
const CALL = [['called', '✅ बात हुई'], ['promised', '🤝 आने का वादा'], ['no_answer', '📵 नहीं उठाया'], ['busy', '🔴 व्यस्त थे'], ['later', '⏰ बाद में कहा'], ['not_int', '❌ रुचि नहीं'], ['whatsapp', '💬 WhatsApp भेजा'], ['done', '✅ पूरा हुआ'], ['email', '📧 ईमेल भेजा'], ['sms', '📱 SMS भेजा']];
// 🆕 Call वाले काम किस-किस तरह के: Quotation और सर्विस के बाद वाला follow-up यहीं
const CF = [['', 'सब'], ['quote', '📋 Quotation'], ['after', '⭐ सर्विस के बाद'], ['lead', '👤 Showroom'], ['work', '📌 बाक़ी काम']], cfOf = r => (r.source === 'quote' ? 'quote' : r.after ? 'after' : r.source === 'lead' ? 'lead' : 'work');
const HEAT = { Hot: ['🔥 पक्का मन है', '#b91c1c'], Warm: ['🙂 सोच रहे हैं', '#b45309'], Cold: ['❄️ अभी मन नहीं', '#0369a1'] };
const callName = k => CALL.find(c => c[0] === k)?.[1] || k;
const isCall = r => ['followup', 'booking', 'manual'].includes(r.type) || r.source === 'manual' || r.source === 'lead';
const TABS = [['all', '📋 सब'], ['service', '🔧 सर्विस'], ['insurance-renewal', '🛡️ बीमा'], ['insurance', '🚗 RTO'], ['payment', '💳 पैसे'], ['call', '📞 Call / काम'], ['parts', '🔩 Parts'], ['old', '😴 पुराने ग्राहक'], ['done', '✅ पूरे / टाले']];
const inTab = (r, t) => (t === 'done' ? r.closed || r.snoozed : r.closed || r.snoozed ? false : t === 'old' ? !!r.lapsed : r.lapsed ? false : t === 'all' ? true : t === 'call' ? isCall(r) : r.type === t && r.source !== 'manual');
const WHEN = [['now', 'अभी करने वाले'], ['0', 'आज'], ['late', 'निकल चुके'], ['week', '7 दिन में'], ['next', 'आगे'], ['any', 'सब']];
const inWhen = (d, w) => (w === 'any' ? true : d === null || d === undefined ? w === 'now' : w === 'now' ? d <= 7 : w === '0' ? d === 0 : w === 'late' ? d < 0 : w === 'week' ? d >= 0 && d <= 7 : d > 7);
const ten = p => String(p || '').replace(/\D/g, '').slice(-10);
const km = n => `${Number(n).toLocaleString('en-IN')} KM`;
const nth = n => (n ? `${n}${['st', 'nd', 'rd'][n - 1] || 'th'}` : '');
const addDays = n => new Date(Date.parse(today()) + n * 864e5).toISOString().slice(0, 10);
const small = { ...btn('#fff', C.ink, C.line), padding: '8px 11px', fontSize: 13, minHeight: 38 }, sm9 = { ...small, padding: '8px 8px' };

/** नीचे से खुलने वाली खिड़की. फ़ोन का Back पहले इसे बंद करता है, पेज नहीं */
function Sheet({ title, close, children }) {
  const out = useRef(close); out.current = close;
  useEffect(() => {
    document.body.setAttribute('data-vp-modal-open', '1'); window.history.pushState({ vpOverlay: true }, '');
    const pop = () => out.current(); window.addEventListener('popstate', pop);
    return () => { window.removeEventListener('popstate', pop); document.body.removeAttribute('data-vp-modal-open'); if (window.history.state?.vpOverlay) window.history.back(); };
  }, []);
  return (
    <div onClick={close} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.6)', zIndex: 9990, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div role="dialog" aria-label={title} onClick={e => e.stopPropagation()} style={{ background: '#fff', color: C.ink, width: '100%', maxWidth: 560, maxHeight: '88vh', overflowY: 'auto', borderRadius: '18px 18px 0 0', padding: '14px 14px 26px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}><b style={{ fontSize: 17 }}>{title}</b><button onClick={close} aria-label="बंद करें" style={{ ...small, padding: '6px 12px' }}>✕</button></div>
        {children}
      </div>
    </div>
  );
}

function Due({ d }) {
  const [bg, fg, a, b] = d === null || d === undefined ? ['#fef3c7', '#92400e', '?', 'तारीख़ नहीं'] : d < 0 ? ['#fee2e2', '#b91c1c', -d, 'दिन निकले'] : d === 0 ? ['#dc2626', '#fff', 'आज', ''] : d <= 3 ? ['#ffedd5', '#9a3412', d, 'दिन बाक़ी'] : ['#ecfdf5', '#166534', d, 'दिन बाक़ी'];
  return <span style={{ background: bg, color: fg, borderRadius: 10, padding: '5px 9px', textAlign: 'center', lineHeight: 1.1, minWidth: 58, flexShrink: 0 }}><b style={{ fontSize: 19, display: 'block' }}>{a}</b>{b && <span style={{ fontSize: 11.5, fontWeight: 700 }}>{b}</span>}</span>;
}

/** उस रिमाइंडर का पूरा हाल, साफ़ शब्दों में */
function Facts({ r, names }) {
  const L = [];
  if (r.type === 'service' && r.source === 'auto') {
    L.push(r.lastDate ? ['पिछली सर्विस', `${r.lastNo ? `${nth(r.lastNo)} · ` : ''}${fmt(r.lastDate)}${r.lastKm ? ` · ${km(r.lastKm)}` : ' · KM नहीं लिखा'}`] : ['गाड़ी बिकी', fmt(r.saleDate)]);
    L.push([r.lapsed ? 'आनी थी' : 'अगली', `${fmt(r.dueDate)}${r.dueKm ? ` या ${km(r.dueKm)} पर` : ''}`]);
    if (r.kmNow > (r.lastKm || 0)) L.push(['अभी अंदाज़न', `${km(r.kmNow)} चल चुकी`]);
    if (r.kit?.length) { const none = r.kit.filter(([c, q]) => names[c] && names[c].stock !== null && names[c].stock < q); const big = r.kit.filter(([c]) => !/WASHER|O-?RING/i.test(names[c]?.name || c)); L.push(['parts लगेंगे', (big.length ? big : r.kit).slice(0, 5).map(([c, q]) => `${names[c]?.name || c}${q > 1 ? ` ×${q}` : ''}`).join(', ')]); if (none.length) L.push(['⚠️ stock में नहीं', none.map(([c]) => names[c].name).join(', '), C.red]); }
  } else if (r.type === 'insurance-renewal') {
    L.push([r.daysRemaining < 0 ? 'ख़त्म हुआ' : 'ख़त्म होगा', `${fmt(r.dueDate)}${r.insYear > 1 ? ` (${r.insYear}वाँ साल)` : ''}`], ['शुरू हुआ था', `${fmt(r.insuranceStartDate)}${r.isEstimated ? ' (बिक्री की तारीख़ से माना)' : ''}`]);
  } else if (r.type === 'payment') { L.push(['बाक़ी', rs(r.amount), C.red]); if (r.dueDate) L.push(['देना था', fmt(r.dueDate)]); if (r.source === 'tracker' && r.description?.split(' | ')[2]) L.push(['किसका', r.description.split(' | ')[2]]); }
  else if (r.need === 'ins') L.push(['गाड़ी बिकी', fmt(r.soldOn)], ['बीमा', 'अभी नहीं हुआ', C.red], ['RTO', 'बीमा होने के बाद 7 दिन मिलेंगे']);
  else if (r.type === 'insurance' && r.dueDate) L.push(['आख़िरी दिन', `${fmt(r.dueDate)}${r.daysRemaining < 0 ? ' — पेनल्टी लग रही है' : ''}`, r.daysRemaining < 0 ? C.red : C.ink]);
  else if (r.description) L.push(['', r.description]);
  return <div style={{ fontSize: 13.5, margin: '6px 0 2px' }}>{L.map(([a, b, col], i) => <div key={i} style={{ display: 'flex', gap: 8, padding: '1.5px 0' }}>{a && <span style={{ color: C.sub, minWidth: 98, flexShrink: 0 }}>{a}</span>}<span style={{ fontWeight: 700, color: col || C.ink, minWidth: 0, overflowWrap: 'anywhere' }}>{b}</span></div>)}</div>;
}

const titleOf = r => (r.type === 'service' && r.source === 'auto' ? `${r.serviceType ? `${r.serviceType} सर्विस` : 'अगली सर्विस'}` : r.type === 'insurance-renewal' ? (r.daysRemaining < 0 ? 'बीमा ख़त्म हो गया' : 'बीमा ख़त्म होने वाला है') : r.need === 'ins' ? 'बीमा कराना है' : r.type === 'insurance' ? 'RTO बाक़ी' : r.type === 'payment' && r.source !== 'manual' ? 'पैसा बाक़ी' : String(r.title || '').replace(/^(📅|📞|👤|📌|📋|⭐)\s*/u, ''));

export default function RemindersPage(p) {
  const [sp] = useSearchParams(), v = sp.get('v');
  return v && VIEWS.some(x => x[0] === v) ? <Suspense fallback={null}><MsgCenter v={v} owner={p.user?.role === 'admin'} /></Suspense> : <Reminders {...p} />;
}
function Reminders({ user }) {
  const nav = useNavigate(), [sp, setSp] = useSearchParams(), rid = sp.get('rid'), focus = sp.get('focus');
  const owner = user?.role === 'admin', me = user?.name || '', myId = String(user?.staffId || user?.id || '');
  const tab = TABS.some(t => t[0] === sp.get('type')) ? sp.get('type') : 'all';
  const [D, setD] = useState(() => { try { const c = JSON.parse(localStorage.getItem(CACHE) || 'null'); return c?.today === today() ? c : null; } catch { return null; } });
  const [err, setErr] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState('');
  const [when, setWhen] = useState('now'), [q, setQ] = useState(rid ? '' : focus || ''), [n, setN] = useState(15), [sheet, setSheet] = useState(null), [menu, setMenu] = useState(''), [cf, setCf] = useState(sp.get('f') || '');
  const [more, setMore] = useState(false), [flt, setFlt] = useState({ from: '', to: '', who: 'all', prio: 'all' }), [staff, setStaff] = useState([]);

  const load = useCallback(async () => {
    try {
      const d = await apiFetch('/api/reminder-push/list'); setD(d); setErr('');
      try { localStorage.setItem(CACHE, JSON.stringify({ ...d, log: {}, reminders: d.reminders.filter(r => !r.lapsed && !r.closed) })); } catch { /* फ़ोन में जगह नहीं */ }
    } catch (e) { setErr(e.message); return false; }
    return true;
  }, []);
  useEffect(() => { load(); return changedInterval(load); }, [load]);
  useEffect(() => { if ((more || sheet?.kind === 'add') && !staff.length) apiFetch('/api/staff').then(l => setStaff((Array.isArray(l) ? l : []).filter(s => s.active !== false))).catch(() => {}); }, [more, sheet, staff.length]);
  const tabRef = useRef(null); useEffect(() => { const e = tabRef.current; if (e?.parentElement) e.parentElement.scrollTo({ left: e.offsetLeft - 60 }); }, [tab, !!D]); // eslint-disable-line react-hooks/exhaustive-deps
  const say = t => { setMsg(t); setTimeout(() => setMsg(''), 4500); };
  const setTab = t => { const p = new URLSearchParams(sp); ['rid', 'focus', 'phone', 'f'].forEach(k => p.delete(k)); setCf(''); if (t === 'all') p.delete('type'); else p.set('type', t); setSp(p, { replace: true }); setN(15); setMenu(''); };

  const all = D?.reminders || [], names = D?.names || {}, log = D?.log || {}, need = D?.need || { parts: [] };
  const live = useMemo(() => all.filter(r => !r.closed && !r.snoozed && !r.lapsed), [all]);
  const count = t => (t === 'parts' ? need.short || 0 : all.filter(r => inTab(r, t)).length);
  const whoSees = r => (flt.who === 'all' ? true : flt.who === 'me' ? String(r.assignedTo || '') === myId : String(r.assignedTo || '') === flt.who);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase(), base = all.filter(r => (s ? !r.closed || tab === 'done' : inTab(r, tab)));
    return base.filter(r => (s ? [r.customerName, r.customerPhone, r.vehicle, r.regNo, r.title].some(v => String(v || '').toLowerCase().includes(s)) : tab === 'old' || tab === 'done' || inWhen(r.daysRemaining, when)) && (tab !== 'call' || !cf || cfOf(r) === cf))
      .filter(r => (!flt.from || r.dueDate >= flt.from) && (!flt.to || (r.dueDate && r.dueDate <= flt.to)) && whoSees(r) && (flt.prio === 'all' || r.priority === flt.prio));
  }, [all, tab, when, q, flt, myId, cf]); // eslint-disable-line react-hooks/exhaustive-deps

  // एक कार्ड = एक ग्राहक. क्रम: आज → कल → हाल में निकले → आने वाले → पुराने
  const groups = useMemo(() => {
    const m = new Map(), k = d => (d === null || d === undefined ? 500 : d === 0 ? 0 : d === 1 ? 1 : d < 0 && d >= -15 ? 2 - d / 100 : d > 0 ? 3 + d / 100 : 10 - d / 100);
    for (const r of list) { const g = `${ten(r.customerPhone)}|${r.customerName}`; if (!m.has(g)) m.set(g, { key: g, name: r.customerName, phone: r.customerPhone, items: [] }); m.get(g).items.push(r); }
    return [...m.values()].map(g => { g.items.sort((a, b) => k(a.daysRemaining) - k(b.daysRemaining)); g.k = k(g.items[0].daysRemaining); return g; }).sort((a, b) => a.k - b.k);
  }, [list]);

  // 🔔 notification से आए → वही रिमाइंडर सबसे ऊपर
  const target = rid ? all.find(r => r.id === rid) : null;

  // ── काम ───────────────────────────────────────────────────────────────────
  const act = async (r, fn, ok) => { setBusy(r.id); setMenu(''); try { await fn(); if (ok) say(ok); await load(); } catch (e) { say('❌ ' + e.message); } setBusy(''); };
  const put = (path, body, method = 'PUT') => apiFetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const who = r => ({ customerName: r.customerName, phone: ten(r.customerPhone), vehicle: r.vehicle, customerId: r.customerId });
  const sd = r => `/api/service-data/${encodeURIComponent(r.regNo)}`;
  const state = (r, s) => put(`${sd(r)}/reminder-state`, { rid: r.id, who: who(r), ...s, ...(s.closedAt && r.stateKey ? { forKey: r.stateKey } : {}) }, 'PATCH');
  const track = async (kind, id, patch) => (await import('../utils/trackingStore')).updateOne(kind, id, patch);
  const addLog = (r, status, note, nextCallDate = null) => apiPost('/api/follow-ups', { reminderId: r.id, customerName: r.customerName, phone: r.customerPhone, regNo: r.regNo, date: new Date().toISOString(), status, note: note || '—', nextCallDate, by: me || 'Admin' });

  const later = (r, date) => act(r, async () => {
    if (r.source === 'lead') await track('visitors', r.leadId, { nextFollowUp: date });
    else if (r.source === 'quote') await apiPost('/api/msg/quote', { id: r.quoteId, next: date, later: true });
    else if (r.source === 'booking') await track('appointments', r.bookingId, { date });
    else if (r.source === 'manual') await put(`/api/reminders/${r.mongoId}/snooze`, { until: date }, 'PATCH');
    else if (r.source === 'tracker') await put(`/api/payment-tracker/${r.trackerId}`, { dueDate: date }, 'PATCH');
    else await state(r, { snoozeUntil: date, reason: `${fmt(date)} तक टाला` });
  }, `⏰ ${fmt(date)} को फिर याद आएगी`);
  const wrong = r => window.confirm(`"${titleOf(r)}" (${r.customerName}) हमेशा के लिए बंद करें?\n\nइसकी notification भी बंद हो जाएगी। "पूरे / टाले" में से वापस चालू कर सकते हैं।`) && act(r, () => state(r, { closedAt: new Date().toISOString(), reason: 'ग़लत है, बंद किया' }), '🚫 बंद कर दिया');
  const reopen = r => act(r, () => (r.source === 'manual' ? put(`/api/reminders/${r.mongoId}/reopen`, {}, 'PATCH') : apiFetch(`${sd(r)}/reminder-state/${encodeURIComponent(r.id)}`, { method: 'DELETE' })), '↩️ वापस चालू');
  const del = r => window.confirm(`"${r.title}" हमेशा के लिए मिटाएँ?`) && act(r, () => apiFetch(`/api/reminders/${r.mongoId}`, { method: 'DELETE' }), '🗑️ मिटा दिया');

  const done = (r, f) => act(r, async () => {
    let note = f.note || '';
    if (r.source === 'lead') await track('visitors', r.leadId, { nextFollowUp: '', followUps: [...(r.leadFollowUps || []), { date: new Date().toISOString(), note: note || 'call हुई', by: me, outcome: 'contacted' }] });
    else if (r.source === 'quote') { await apiPost('/api/msg/quote', { id: r.quoteId, status: 'called', note }); await addLog(r, 'called', note || 'बात हुई'); }
    else if (r.source === 'booking') await track('appointments', r.bookingId, { status: 'done' });
    else if (r.source === 'manual') await put(`/api/reminders/${r.mongoId}/complete`, { by: me }, 'PATCH');
    else if (r.type === 'service') { await apiPost(`${sd(r)}/visit`, { date: f.date, km: f.km, n: f.n, note, who: who(r) }); note = `सर्विस हुई${f.km ? ` · ${km(f.km)}` : ''}${note ? ` · ${note}` : ''}`; }
    else if (r.type === 'payment') {
      const got = Number(f.amount) || 0; if (!(got > 0)) throw new Error('कितना पैसा मिला, लिखें।');
      if (r.trackerId) await apiPost(`/api/payment-tracker/${r.trackerId}/payment`, { amount: got, date: f.date, mode: f.mode, note: note || 'रिमाइंडर पेज से', receivedBy: me });
      else { const rest = Math.max(0, (r.amount || 0) - got); await put(sd(r), { ...who(r), pendingAmount: rest, paymentReceivedDate: rest ? '' : f.date }); }
      note = `${rs(got)} मिला${note ? ` · ${note}` : ''}`;
    } else if (r.need === 'ins') { if (r.rtoId) await apiPost(`/api/rto/${r.rtoId}/insured`, { date: f.date }); else await put(sd(r), { ...who(r), insuranceStartDate: f.date }); note = `बीमा हुआ · ${fmt(f.date)}`; }
    else if (r.type === 'insurance') { if (r.rtoId) await apiPost(`/api/rto/${r.rtoId}/done`, { date: f.date, regNo: f.reg, by: me, note }); else await put(sd(r), { ...who(r), rtoDoneDate: f.date }); note = `RTO हुआ${f.reg ? ` · ${f.reg}` : ''}`; }
    else if (r.type === 'insurance-renewal') { await put(sd(r), { ...who(r), insuranceStartDate: f.date, insuranceRenewed: false }); note = `बीमा renew · ${fmt(f.date)} से`; }
    else await state(r, { closedAt: new Date().toISOString(), reason: 'पूरा हुआ' });
    if (r.source === 'auto' || r.source === 'tracker') await addLog(r, 'done', note);
    setSheet(null);
  }, '✅ दर्ज हो गया');

  const called = (r, f) => act(r, async () => {
    if (r.source === 'lead') await track('visitors', r.leadId, { nextFollowUp: f.next || '', followUps: [...(r.leadFollowUps || []), { date: new Date().toISOString(), note: `${callName(f.status)}${f.note ? ` · ${f.note}` : ''}`, by: me, outcome: f.status }] });
    else {
      await addLog(r, f.status, f.note, f.next || null);
      if (r.source === 'quote') await apiPost('/api/msg/quote', { id: r.quoteId, status: f.status, note: f.note, next: f.next });
      if (f.next && r.source === 'manual') await put(`/api/reminders/${r.mongoId}/snooze`, { until: f.next }, 'PATCH');
      else if (f.next && r.source === 'tracker') await put(`/api/payment-tracker/${r.trackerId}`, { dueDate: f.next }, 'PATCH');
      else if (f.next && r.source === 'auto') await state(r, { snoozeUntil: f.next, reason: 'अगली call की तारीख़ तय' });
    }
    setSheet(null);
  }, f.next ? `✅ दर्ज हुआ · ${fmt(f.next)} को फिर याद आएगी` : '✅ बातचीत दर्ज हुई');
  const wa = r => { window.open(`https://wa.me/91${ten(r.customerPhone)}?text=${encodeURIComponent(waText(r))}`, '_blank', 'noopener'); addLog(r, 'whatsapp', 'WhatsApp संदेश').then(load).catch(() => {}); import('../utils/msgText').then(({ msgOf }) => { const m = msgOf(r); if (m.k) apiPost('/api/msg/one', { p: ten(r.customerPhone), n: r.customerName, t: m.t, ch: 'wa', k: m.k }).catch(() => {}); }); };      // m.k: "अपने-आप" वाला वही संदेश फिर न जाए
  const letter = r => import('../utils/msgText').then(({ msgOf }) => setSheet({ kind: 'msg', r, start: msgOf(r) }));
  const fixDate = (r, date) => act(r, async () => { if (r.type === 'payment') { if (r.trackerId) await put(`/api/payment-tracker/${r.trackerId}`, { dueDate: date }, 'PATCH'); if (r.source === 'auto') await put(sd(r), { ...who(r), paymentDueDate: date }); } else await put(sd(r), { ...who(r), insuranceStartDate: date, insuranceRenewed: false }); setSheet(null); }, '✅ तारीख़ सेव हुई');
  const add = f => act({ id: 'add' }, async () => { const s = staff.find(x => String(x.staffId ?? x._id) === f.assignedTo); await apiPost('/api/reminders', { ...f, type: 'manual', assignedToName: s?.name || '', createdBy: me }); setSheet(null); }, '✅ नया रिमाइंडर जुड़ गया');
  const tidy = async () => {
    try {
      const d = await apiFetch('/api/service-data/duplicates'); if (!d.duplicateGroups) return say('✅ कोई दोहरा record नहीं मिला');
      if (!window.confirm(`${d.duplicateGroups} गाड़ियों के ${d.recordsToRemove} दोहरे record जोड़कर एक करें?\n\nकोई जानकारी मिटेगी नहीं, सब एक record में जुड़ जाएगी।`)) return;
      const o = await apiPost('/api/service-data/dedupe', {}); say(`✅ ${o.message || 'हो गया'}`); load();
    } catch (e) { say('❌ ' + e.message); }
  };

  const Row = ({ r, solo }) => {
    const T = TYPES[r.source === 'manual' ? 'manual' : r.type] || TYPES.manual, logs = log[r.id] || [], last = logs[logs.length - 1], open = menu === r.id, off = busy === r.id, isT = r.id === rid;
    return (
      <div id={`rem-${r.id}`} style={{ borderTop: solo ? 'none' : `1px dashed ${C.line}`, padding: solo ? 0 : '10px 0 2px', background: isT ? '#fffbeb' : 'transparent', borderRadius: 8, opacity: off ? .5 : 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 900, fontSize: 15.5, color: T.c }}>{T.icon} {titleOf(r)}{r.kind === 'FREE' && !r.lapsed && <span style={{ background: '#dcfce7', color: '#166534', fontSize: 12, borderRadius: 7, padding: '2px 7px', marginLeft: 6 }}>मुफ़्त</span>}</div>
            <div style={{ fontSize: 13, color: C.sub, fontWeight: 600 }}>{[r.vehicle, isRealRegNo(r.regNo) ? r.regNo : r.vehicle && r.source === 'auto' ? 'नंबर नहीं आया' : '', r.assignedToName && `👤 ${r.assignedToName}`].filter(Boolean).join(' · ')}</div>
          </div>
          {!r.closed && <Due d={r.daysRemaining} />}
        </div>
        <Facts r={r} names={names} />
        {r.source === 'quote' && HEAT[r.heat] && <div style={{ fontSize: 13, fontWeight: 800, color: HEAT[r.heat][1] }}>{HEAT[r.heat][0]}</div>}
        {last && <div style={{ fontSize: 13, background: C.soft, borderRadius: 9, padding: '6px 9px', margin: '5px 0' }}>{callName(last.status)} · {fmt(String(last.date).slice(0, 10))}{last.by ? ` · ${last.by}` : ''}{last.note && last.note !== '—' && last.status !== 'whatsapp' ? <div style={{ color: C.sub }}>“{last.note}”</div> : null}{logs.length > 1 && <button onClick={() => setSheet({ kind: 'log', r })} style={{ ...linkBtn, display: 'block', fontSize: 13 }}>पूरी बातचीत ({logs.length})</button>}</div>}
        {r.closed || r.snoozed ? (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 13, margin: '6px 0 4px' }}><b style={{ color: r.closed ? C.green : C.amber }}>{r.closed ? `✅ ${r.stateInfo?.reason || 'पूरा हुआ'}` : `⏰ ${r.stateInfo?.reason || 'टाला हुआ'}`}</b><button disabled={off} onClick={() => reopen(r)} style={small}>↩️ वापस चालू करें</button></div>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: ten(r.customerPhone).length === 10 ? '1fr 1.25fr 1.1fr' : '1fr', gap: 6, margin: '8px 0 6px' }}>
              {ten(r.customerPhone).length === 10 && <a href={`tel:${ten(r.customerPhone)}`} style={{ ...btn(C.blue), textAlign: 'center', textDecoration: 'none' }}>📞 Call</a>}
              {ten(r.customerPhone).length === 10 && <button onClick={() => wa(r)} style={btn('#128C7E')}>💬 WhatsApp</button>}
              <button disabled={off} onClick={() => setSheet({ kind: 'done', r })} style={btn(C.green)}>✅ हो गया</button>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
              <button onClick={() => setSheet({ kind: 'call', r })} style={sm9}>📝 क्या बात हुई</button>
              {ten(r.customerPhone).length === 10 && <button onClick={() => letter(r)} aria-label="ईमेल या SMS भेजें" style={sm9}>📧 ईमेल</button>}
              {!r.lapsed && <button onClick={() => setSheet({ kind: 'later', r })} style={sm9}>⏰ बाद में</button>}
              <button aria-expanded={open} onClick={() => setMenu(open ? '' : r.id)} style={sm9}>⋯ और</button>
            </div>
            {open && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', background: C.soft, borderRadius: 10, padding: 8, marginBottom: 6 }}>
              {r.type === 'service' && r.source === 'auto' && <button onClick={() => nav(`/service-form?q=${encodeURIComponent(isRealRegNo(r.regNo) ? r.regNo : ten(r.customerPhone))}`)} style={small}>🧾 सर्विस फ़ॉर्म (parts, bill)</button>}
              {owner && r.type === 'insurance-renewal' && <button onClick={() => setSheet({ kind: 'date', r })} style={small}>✏️ बीमा की तारीख़ सुधारें</button>}
              {r.type === 'payment' && r.source !== 'manual' && <button onClick={() => setSheet({ kind: 'date', r })} style={small}>✏️ देने की तारीख़</button>}
              {r.type === 'payment' && <button onClick={() => nav('/payments')} style={small}>💳 Payments पेज</button>}
              {r.type === 'insurance' && <button onClick={() => nav('/rto')} style={small}>🚗 RTO पेज</button>}
              {r.source === 'lead' && <button onClick={() => nav('/visitors')} style={small}>👤 पूछताछ खोलें</button>}
              {r.source === 'quote' && <button onClick={() => nav('/quotation')} style={small}>📋 Quotation पेज</button>}
              {r.source === 'quote' && <button onClick={() => window.confirm(`${r.customerName} को अब याद न दिलाएँ? Quotation रहेगी, बस "❄️ अभी मन नहीं" हो जाएगी।`) && act(r, () => apiPost('/api/msg/quote', { id: r.quoteId, status: 'not_int' }), '🚫 अब याद नहीं आएगी')} style={{ ...small, color: C.red }}>🚫 अब याद न दिलाएँ</button>}
              {r.source === 'booking' && <button onClick={() => nav('/calendar')} style={small}>📅 Calendar</button>}
              {r.customerId && <button onClick={() => nav(`/customer-profile/${r.customerId}`)} style={small}>👤 ग्राहक का पन्ना</button>}
              {r.source === 'auto' && <button onClick={() => wrong(r)} style={{ ...small, color: C.red }}>🚫 ग़लत है, बंद करें</button>}
              {owner && r.source === 'manual' && <button onClick={() => del(r)} style={{ ...small, color: C.red }}>🗑️ मिटाएँ</button>}
            </div>}
          </>
        )}
      </div>
    );
  };

  const tiles = [['0', 'आज', live.filter(r => r.daysRemaining === 0).length, '#dc2626'], ['late', 'निकल चुके', live.filter(r => r.daysRemaining < 0).length, '#b45309'], ['week', '7 दिन में', live.filter(r => r.daysRemaining >= 0 && r.daysRemaining <= 7).length, '#15803d'], ['any', 'कुल', live.length, C.navy]];
  const fltOn = flt.from || flt.to || flt.who !== 'all' || flt.prio !== 'all';
  const short = need.parts.filter(p => p.short > 0);

  return (
    <Page icon="🔔" title="रिमाइंडर" sub="सर्विस, बीमा, RTO, पैसे और call — आज किससे बात करनी है" color="#b91c1c"
      right={<><button onClick={() => setSheet({ kind: 'add' })} style={topBtn}>➕ नया रिमाइंडर</button><button onClick={() => setSheet({ kind: 'pdf' })} disabled={!D} style={topBtn}>📄 PDF</button><button onClick={() => { setBusy('all'); load().then(() => setBusy('')); }} style={topBtn}>{busy === 'all' ? '⏳' : '🔄'} ताज़ा करें</button></>}>
      {msg && <div role="status" style={{ position: 'fixed', left: 10, right: 10, bottom: 84, zIndex: 9995, background: msg.startsWith('❌') ? '#b91c1c' : C.ink, color: '#fff', borderRadius: 12, padding: '12px 14px', fontWeight: 800, fontSize: 14.5, textAlign: 'center', maxWidth: 560, margin: '0 auto' }}>{msg}</div>}
      {err && <Err>{D ? `ताज़ा सूची नहीं आई (${err})। नीचे पिछली बार वाली दिख रही है।` : err}</Err>}

      <MsgTabs owner={owner} />
      <div style={{ background: C.ink, borderRadius: 14, padding: '10px 10px 1px', marginBottom: 10 }}><ReminderHealth /></div>

      {rid && D && <div style={{ ...card, borderColor: '#fbbf24', background: '#fffbeb' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', marginBottom: 6 }}><b>🔔 notification से खुला</b><button onClick={() => setTab(tab)} style={small}>सब दिखाएँ</button></div>
        {target ? <><div style={{ fontWeight: 900, fontSize: 16 }}>{target.customerName}</div><Row r={target} solo /></> : <div style={{ fontSize: 14 }}>यह काम अब सूची में नहीं है। शायद पूरा हो चुका है या तारीख़ बदल गई।</div>}
      </div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 6, marginBottom: 10 }}>
        {tiles.map(([k, l, v, c]) => <button key={k} aria-pressed={when === k} onClick={() => { setWhen(k); if (['old', 'done', 'parts'].includes(tab)) setTab('all'); setN(15); }} style={{ background: when === k ? c : '#fff', color: when === k ? '#fff' : C.ink, border: `1px solid ${when === k ? c : C.line}`, borderRadius: 12, padding: '9px 4px', cursor: 'pointer' }}><b style={{ fontSize: 21, color: when === k ? '#fff' : c, display: 'block', lineHeight: 1.1 }}>{D ? v : '…'}</b><span style={{ fontSize: 12.5, fontWeight: 700 }}>{l}</span></button>)}
      </div>

      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6, marginBottom: 6 }}>
        {TABS.map(([k, l]) => <button key={k} ref={tab === k ? tabRef : null} aria-pressed={tab === k} onClick={() => setTab(k)} style={{ ...chip(tab === k), whiteSpace: 'nowrap', flexShrink: 0 }}>{l} <span style={{ opacity: .75 }}>{D ? count(k) : ''}</span></button>)}
      </div>

      {D && owner && D.records === 0 && <div style={{ ...card, background: '#eff6ff', borderColor: '#bfdbfe', fontSize: 14 }}><b>📗 KM और "कौन-सी सर्विस" अभी अधूरी है।</b><br />आपकी Excel की Record sheet में हर सर्विस का गाड़ी नंबर और KM है। एक बार इंपोर्ट कर दें, अगली सर्विस की तारीख़ उसी से सही निकलेगी। <button onClick={() => nav('/data-import')} style={linkBtn}>इंपोर्ट केंद्र खोलें</button></div>}

      {tab === 'parts' ? <Parts need={need} short={short} nav={nav} /> : <>
        {!['old', 'done'].includes(tab) && <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6 }}>{WHEN.map(([k, l]) => <button key={k} aria-pressed={when === k} onClick={() => { setWhen(k); setN(15); }} style={{ ...chip(when === k), background: when === k ? C.red : '#fff', borderColor: when === k ? C.red : C.line, whiteSpace: 'nowrap', flexShrink: 0, padding: '7px 11px' }}>{l}</button>)}</div>}
        <div style={{ display: 'flex', gap: 6, margin: '4px 0 8px' }}>
          <input value={q} onChange={e => { setQ(e.target.value); setN(15); }} placeholder="🔍 नाम, मोबाइल या गाड़ी नंबर" aria-label="रिमाइंडर खोजें" style={{ ...fld, marginTop: 0 }} />
          <button aria-expanded={more} onClick={() => setMore(!more)} style={{ ...small, whiteSpace: 'nowrap', ...(fltOn ? { background: '#dbeafe' } : {}) }}>⚙️ छाँटें</button>
        </div>
        {more && <div style={card}><div style={grid2}>
          <F l="तारीख़ से" type="date" v={flt.from} set={v => setFlt({ ...flt, from: v })} /><F l="तारीख़ तक" type="date" v={flt.to} set={v => setFlt({ ...flt, to: v })} />
          <label style={{ fontSize: 13, fontWeight: 800 }}>किसे सौंपा<select value={flt.who} onChange={e => setFlt({ ...flt, who: e.target.value })} style={fld}><option value="all">सभी</option><option value="me">मुझे</option><option value="">किसी को नहीं</option>{staff.map(s => <option key={s._id} value={String(s.staffId ?? s._id)}>{s.name}</option>)}</select></label>
          <label style={{ fontSize: 13, fontWeight: 800 }}>कितना ज़रूरी<select value={flt.prio} onChange={e => setFlt({ ...flt, prio: e.target.value })} style={fld}><option value="all">सभी</option>{Object.entries(PRIORITY).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}</select></label>
        </div>{fltOn && <button onClick={() => setFlt({ from: '', to: '', who: 'all', prio: 'all' })} style={{ ...linkBtn, marginTop: 6 }}>छँटाई हटाएँ</button>}</div>}

        {tab === 'call' && !q && D && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>{CF.map(([k, l]) => <button key={k} aria-pressed={cf === k} onClick={() => { setCf(k); setN(15); }} style={{ ...chip(cf === k), padding: '7px 11px' }}>{l} <span style={{ opacity: .75 }}>{all.filter(r => inTab(r, 'call') && (!k || cfOf(r) === k)).length}</span></button>)}</div>}
        {tab === 'call' && ['quote', 'after'].includes(cf) && <div style={{ fontSize: 13.5, color: C.sub, margin: '0 2px 8px' }}>{cf === 'quote' ? 'Quotation के 2 दिन बाद नाम यहाँ आ जाता है। बात करके "📝 क्या बात हुई" में अगली तारीख़ डालें, उस दिन फिर याद आएगी। गाड़ी ले लें तो नाम अपने-आप हट जाता है।' : 'सर्विस के 2 दिन बाद नाम यहाँ आता है: गाड़ी ठीक चल रही है या नहीं, पूछ लें। बात दर्ज करते ही हट जाता है।'}</div>}
        {tab === 'old' && <div style={{ fontSize: 13.5, color: C.sub, margin: '0 2px 8px' }}>इनकी सर्विस का समय 60 दिन से ज़्यादा पहले निकल चुका है। notification नहीं आती; ख़ाली समय में call या WhatsApp करके वापस बुलाएँ।</div>}
        {!D && !err && <div style={{ ...card, textAlign: 'center', padding: 30, color: C.sub }}>⏳ सूची बन रही है…</div>}
        {D && !groups.length && <div style={{ ...card, textAlign: 'center', padding: 26 }}><div style={{ fontSize: 30 }}>🎉</div><b>{q ? 'इस नाम या नंबर का कोई रिमाइंडर नहीं' : 'यहाँ कोई काम बाक़ी नहीं'}</b></div>}
        {D && groups.length > 0 && <div style={{ fontSize: 13, color: C.sub, margin: '0 2px 6px' }}>{groups.length} ग्राहक · {list.length} काम</div>}
        {groups.slice(0, n).map(g => (
          <div key={g.key} style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}><b style={{ fontSize: 16.5, minWidth: 0, overflowWrap: 'anywhere' }}>{g.name}</b><span style={{ color: C.sub, fontSize: 13.5, whiteSpace: 'nowrap' }}>{ten(g.phone)}{g.items.length > 1 ? ` · ${g.items.length} काम` : ''}</span></div>
            {g.items.map((r, i) => <div key={r.id}>{Row({ r, solo: i === 0 })}</div>)}
          </div>
        ))}
        {groups.length > n && <button onClick={() => setN(n + 20)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', padding: 13 }}>और दिखाएँ ({groups.length - n} ग्राहक बाक़ी)</button>}
      </>}

      {owner && D && <div style={{ ...card, marginTop: 14 }}><b style={{ fontSize: 14 }}>👑 मालिक के लिए</b><div style={{ margin: '8px 0' }}><ReminderPushButton label="सबसे ज़रूरी 5 काम सबके फ़ोन पर भेजें" reminders={live.filter(r => r.notifiable)} /></div><button onClick={tidy} style={linkBtn}>🧹 दोहरे सर्विस record जोड़ें</button></div>}

      {sheet?.kind === 'done' && <DoneSheet r={sheet.r} close={() => setSheet(null)} save={done} busy={!!busy} />}
      {sheet?.kind === 'call' && <CallSheet r={sheet.r} close={() => setSheet(null)} save={called} busy={!!busy} />}
      {sheet?.kind === 'later' && <Sheet title="⏰ कब फिर याद दिलाएँ?" close={() => setSheet(null)}><DayPick pick={d => { setSheet(null); later(sheet.r, d); }} days={[1, 2, 3, 7, 15, 30]} /></Sheet>}
      {sheet?.kind === 'date' && <Sheet title={sheet.r.type === 'payment' ? '✏️ पैसा कब देंगे?' : '✏️ बीमा किस तारीख़ से शुरू हुआ?'} close={() => setSheet(null)}><DateOnly v={sheet.r.type === 'payment' ? sheet.r.dueDate : sheet.r.insuranceStartDate} save={d => fixDate(sheet.r, d)} /></Sheet>}
      {sheet?.kind === 'log' && <Sheet title={`📝 ${sheet.r.customerName}`} close={() => setSheet(null)}>{[...(log[sheet.r.id] || [])].reverse().map((l, i) => <div key={i} style={{ borderTop: i ? `1px dashed ${C.line}` : 'none', padding: '8px 0', fontSize: 14 }}><b>{callName(l.status)}</b> <span style={{ color: C.sub }}>· {fmt(String(l.date).slice(0, 10))}{l.by ? ` · ${l.by}` : ''}</span>{l.note && l.note !== '—' && <div>{l.note}</div>}{l.nextCallDate && <div style={{ color: C.amber }}>अगली बात: {fmt(String(l.nextCallDate).slice(0, 10))}</div>}</div>)}</Sheet>}
      {sheet?.kind === 'msg' && <Suspense fallback={null}><MsgOne who={{ p: ten(sheet.r.customerPhone), n: sheet.r.customerName, veh: sheet.r.vehicle, reg: isRealRegNo(sheet.r.regNo) ? sheet.r.regNo : '' }} start={sheet.start} close={() => setSheet(null)} done={ch => addLog(sheet.r, ch === 'wa' ? 'whatsapp' : ch, 'संदेश भेजा').then(load).catch(() => {})} /></Suspense>}
      {sheet?.kind === 'pdf' && D && <PdfSheet D={D} tab={tab} close={() => setSheet(null)} />}
      {sheet?.kind === 'add' && <AddSheet staff={staff} close={() => setSheet(null)} save={add} busy={!!busy} />}
    </Page>
  );
}

const DayPick = ({ pick, days }) => { const [d, setD] = useState(''); return <><div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>{days.map(n => <button key={n} onClick={() => pick(addDays(n))} style={{ ...btn('#fff', C.ink, C.line), padding: '12px 6px' }}>{n === 1 ? 'कल' : `${n} दिन बाद`}<span style={{ display: 'block', fontSize: 12, color: C.sub, fontWeight: 600 }}>{fmt(addDays(n)).replace(/ \d{4}$/, '')}</span></button>)}</div><div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginTop: 12 }}><div style={{ flex: 1 }}><F l="या तारीख़ चुनें" type="date" min={addDays(1)} v={d} set={setD} /></div><button disabled={!d} onClick={() => pick(d)} style={{ ...btn(d ? C.green : '#94a3b8'), marginBottom: 9, padding: '12px 16px' }}>ठीक है</button></div></>; };
const DateOnly = ({ v, save }) => { const [d, setD] = useState(v || today()); return <><F l="तारीख़" type="date" v={d} set={setD} /><button disabled={!d} onClick={() => save(d)} style={{ ...btn(C.green), width: '100%', padding: 13 }}>✅ सेव करें</button></>; };

/** 📄 क्या-क्या छपे, कब तक का, किस क्रम में → PDF / WhatsApp / छापें */
function PdfSheet({ D, tab, close }) {
  const [when, setWhen] = useState('soon'), [sort, setSort] = useState('date'), [busy, setBusy] = useState(''), [msg, setMsg] = useState(''), made = useRef(null);
  const sets = useMemo(() => reminderSets(D, { when, sort }), [D, when, sort]), [off, setOff] = useState(() => new Set(['all', 'done'].includes(tab) ? ['old'] : sets.map(s => s.k).filter(k => k !== tab)));
  const on = sets.filter(s => s.rows.length && !off.has(s.k)), total = on.reduce((t, s) => t + s.rows.length, 0), key = `${when}|${sort}|${on.map(s => s.k)}`;
  const flip = k => setOff(o => { const x = new Set(o); if (x.has(k)) x.delete(k); else x.add(k); return x; });
  const run = (name, fn) => async () => { if (busy || !total) return; setBusy(name); setMsg(''); try { await new Promise(r => setTimeout(r, 30)); setMsg(await fn() || ''); } catch (e) { setMsg('❌ ' + e.message); } setBusy(''); };
  const file = async () => { if (made.current?.key !== key) made.current = { key, f: await reminderPdf(on, D, { when }) }; return made.current.f; };
  const send = run('send', async () => {
    const f = await file();
    if (!navigator.canShare?.({ files: [f] })) { saveFile(f); return 'PDF उतर गई। WhatsApp में 📎 से जोड़कर भेज दें।'; }
    try { await navigator.share({ files: [f], title: f.name }); } catch (e) { return e.name === 'AbortError' ? '' : '✅ PDF तैयार है। "WhatsApp पर भेजें" एक बार फिर दबाएँ।'; }
    return '';
  });
  const print = () => { const w = window.open('', '_blank'); if (!w) { setMsg('Popup बंद है। browser में इस app के popup चालू करें।'); return; } w.document.write(reminderHtml(on, D, { when })); w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch { /* खिड़की बंद कर दी */ } }, 450); };
  const seg = (v, set, l) => <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '5px 0 12px' }}>{l.map(([k, t]) => <button key={k} type="button" aria-pressed={v === k} onClick={() => set(k)} style={chip(v === k)}>{t}</button>)}</div>;
  return (
    <Sheet title="📄 रिमाइंडर की PDF" close={close}>
      <b style={{ fontSize: 13.5 }}>कब तक के</b>{seg(when, setWhen, PDF_WHEN)}
      <b style={{ fontSize: 13.5 }}>किस क्रम में</b>{seg(sort, setSort, [['date', 'तारीख़ से'], ['name', 'नाम से (A–Z)']])}
      <b style={{ fontSize: 13.5 }}>क्या-क्या छपे</b>
      <div style={{ margin: '4px 0 12px' }}>{sets.map(s => <label key={s.k} style={{ display: 'flex', gap: 10, alignItems: 'center', borderTop: `1px solid ${C.line}`, padding: '10px 2px', fontSize: 14.5, color: s.rows.length ? C.ink : C.sub }}><input type="checkbox" checked={s.rows.length > 0 && !off.has(s.k)} disabled={!s.rows.length} onChange={() => flip(s.k)} style={{ width: 20, height: 20 }} /><span style={{ flex: 1 }}>{s.icon} {s.t}</span><b>{s.rows.length}</b></label>)}</div>
      <button type="button" onClick={run('pdf', async () => { saveFile(await file()); return '✅ PDF उतर गई।'; })} disabled={!total || !!busy} style={{ ...btn(total ? C.green : '#94a3b8'), width: '100%', padding: 14, fontSize: 15.5 }}>{busy === 'pdf' ? '⏳ बन रही है…' : `⬇️ PDF उतारें (${total} नाम)`}</button>
      <div style={{ ...grid2, marginTop: 8 }}><button type="button" onClick={send} disabled={!total || !!busy} style={btn('#128C7E')}>{busy === 'send' ? '⏳ बन रही है…' : '📤 WhatsApp पर भेजें'}</button><button type="button" onClick={print} disabled={!total} style={btn('#fff', C.ink, C.line)}>🖨️ छापें</button></div>
      {msg && <div role="status" style={{ marginTop: 9, fontWeight: 700, fontSize: 13.5, color: msg.startsWith('❌') ? C.red : C.green }}>{msg}</div>}
    </Sheet>
  );
}

function DoneSheet({ r, close, save, busy }) {
  const auto = r.source === 'auto' || r.source === 'tracker', svc = auto && r.type === 'service', pay = auto && r.type === 'payment', insDo = auto && r.need === 'ins', rto = auto && r.type === 'insurance' && !insDo, ins = auto && r.type === 'insurance-renewal';
  const [f, setF] = useState({ date: today(), km: '', n: r.serviceNo || 0, amount: pay ? String(r.amount || '') : '', mode: 'cash', reg: '', note: '' }), set = o => setF({ ...f, ...o });
  return (
    <Sheet title={svc ? '✅ सर्विस हो गई' : pay ? '✅ पैसा मिला' : insDo ? '🛡️ बीमा हो गया' : rto ? '✅ RTO हो गया' : ins ? '✅ बीमा renew हुआ' : '✅ काम पूरा हुआ'} close={close}>
      <div style={{ fontSize: 14, color: C.sub, marginBottom: 10 }}>{r.customerName}{r.vehicle ? ` · ${r.vehicle}` : ''}</div>
      {auto && <F l={ins ? 'नया बीमा किस तारीख़ से?' : insDo ? 'बीमा किस तारीख़ को हुआ?' : 'तारीख़'} type="date" max={ins ? undefined : today()} v={f.date} set={v => set({ date: v })} />}
      {svc && <div style={grid2}><F l="गाड़ी कितने KM चली?" inputMode="numeric" placeholder={r.kmNow ? `अंदाज़न ${r.kmNow}` : ''} v={f.km} set={v => set({ km: v.replace(/\D/g, '') })} />
        <label style={{ fontSize: 13, fontWeight: 800 }}>कौन-सी सर्विस<select value={f.n} onChange={e => set({ n: Number(e.target.value) })} style={fld}><option value={0}>पता नहीं</option>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{nth(i + 1)} सर्विस</option>)}</select></label></div>}
      {pay && <div style={grid2}><F l="कितना मिला (₹)" inputMode="decimal" v={f.amount} set={v => set({ amount: v.replace(/[^\d.]/g, '') })} hint={Number(f.amount) < (r.amount || 0) && Number(f.amount) > 0 ? `${rs(r.amount - Number(f.amount))} बाक़ी रहेगा, उसकी याद आती रहेगी` : ''} />
        <label style={{ fontSize: 13, fontWeight: 800 }}>कैसे<select value={f.mode} onChange={e => set({ mode: e.target.value })} style={fld}><option value="cash">नक़द</option><option value="upi">UPI</option><option value="neft">बैंक</option><option value="cheque">चेक</option><option value="other">दूसरा</option></select></label></div>}
      {rto && <F l="गाड़ी नंबर (आ गया हो तो)" placeholder="MP04AB1234" v={f.reg} set={v => set({ reg: v.toUpperCase() })} />}
      <F l="कुछ लिखना हो तो" v={f.note} set={v => set({ note: v })} />
      {svc && <div style={{ fontSize: 13, color: C.sub, marginBottom: 10 }}>parts और bill भी चढ़ाना हो तो "⋯ और" में सर्विस फ़ॉर्म खोलें।</div>}
      <button disabled={busy} onClick={() => save(r, f)} style={{ ...btn(C.green), width: '100%', padding: 14, fontSize: 15.5 }}>{busy ? '⏳ सेव हो रहा है…' : '✅ दर्ज करें'}</button>
    </Sheet>
  );
}

function CallSheet({ r, close, save, busy }) {
  const [f, setF] = useState({ status: 'called', note: '', next: '' });
  return (
    <Sheet title="📝 क्या बात हुई?" close={close}>
      <div style={{ fontSize: 14, color: C.sub, marginBottom: 10 }}>{r.customerName} · {titleOf(r)}</div>
      <div style={{ ...grid2, marginBottom: 10 }}>{CALL.slice(0, 6).map(([k, l]) => <button key={k} aria-pressed={f.status === k} onClick={() => setF({ ...f, status: k })} style={{ ...chip(f.status === k), padding: '11px 8px' }}>{l}</button>)}</div>
      <F l="क्या कहा" placeholder="जैसे: रविवार को आएँगे" v={f.note} set={v => setF({ ...f, note: v })} />
      <F l="अगली बात कब करनी है (तब तक याद नहीं आएगी)" type="date" min={addDays(1)} v={f.next} set={v => setF({ ...f, next: v })} />
      <div style={{ display: 'flex', gap: 6, margin: '-2px 0 12px' }}>{[1, 3, 7].map(n => <button key={n} onClick={() => setF({ ...f, next: addDays(n) })} style={chip(f.next === addDays(n))}>{n === 1 ? 'कल' : `${n} दिन बाद`}</button>)}</div>
      <button disabled={busy} onClick={() => save(r, f)} style={{ ...btn(C.green), width: '100%', padding: 14, fontSize: 15.5 }}>{busy ? '⏳…' : '✅ दर्ज करें'}</button>
    </Sheet>
  );
}

function AddSheet({ staff, close, save, busy }) {
  const [f, setF] = useState({ title: '', notes: '', dueDate: today(), priority: 'normal', customerName: '', phone: '', vehicle: '', regNo: '', assignedTo: '' }), S = k => v => setF({ ...f, [k]: v }), [bad, setBad] = useState(false);
  return (
    <Sheet title="➕ नया रिमाइंडर" close={close}>
      <F l="क्या काम है?" need bad={bad && !f.title.trim()} placeholder="जैसे: शर्मा जी को RC देनी है" v={f.title} set={S('title')} />
      <div style={grid2}><F l="कब तक" type="date" v={f.dueDate} set={S('dueDate')} /><label style={{ fontSize: 13, fontWeight: 800 }}>किसे सौंपें<select value={f.assignedTo} onChange={e => S('assignedTo')(e.target.value)} style={fld}><option value="">सबके लिए</option>{staff.map(s => <option key={s._id} value={String(s.staffId ?? s._id)}>{s.name}</option>)}</select></label>
        <F l="ग्राहक का नाम" v={f.customerName} set={S('customerName')} /><F l="मोबाइल" inputMode="numeric" v={f.phone} set={v => S('phone')(v.replace(/\D/g, '').slice(0, 10))} /><F l="गाड़ी" v={f.vehicle} set={S('vehicle')} /><F l="गाड़ी नंबर" v={f.regNo} set={v => S('regNo')(v.toUpperCase())} /></div>
      <F l="और जानकारी" v={f.notes} set={S('notes')} />
      <label style={{ fontSize: 13, fontWeight: 800, display: 'block', marginBottom: 12 }}>कितना ज़रूरी<select value={f.priority} onChange={e => S('priority')(e.target.value)} style={fld}>{Object.entries(PRIORITY).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}</select></label>
      <button disabled={busy} onClick={() => (f.title.trim() ? save(f) : setBad(true))} style={{ ...btn(C.green), width: '100%', padding: 14, fontSize: 15.5 }}>{busy ? '⏳…' : '✅ जोड़ें'}</button>
    </Sheet>
  );
}

/** 🔩 आने वाली सर्विस में कौन-से parts लगेंगे, stock में कितने हैं */
function Parts({ need, short, nav }) {
  const l = need.parts || [];
  if (!l.length) return <div style={{ ...card, fontSize: 14.5 }}>अगले {need.days || 15} दिन की सर्विस के लिए parts का अंदाज़ा अभी नहीं बन पाया। इसके लिए पुराने सर्विस bill (Data_Backup) इंपोर्ट होने चाहिए। <button onClick={() => nav('/data-import')} style={linkBtn}>इंपोर्ट केंद्र</button></div>;
  return (
    <div style={card}>
      <div style={{ fontWeight: 900, fontSize: 16 }}>🔩 अगले {need.days} दिन की {need.cars} सर्विस में लगने वाले parts</div>
      <div style={{ fontSize: 13.5, color: C.sub, margin: '3px 0 8px' }}>उसी मॉडल की उसी सर्विस के आपके पुराने bill देखकर। अगर सभी ग्राहक आ जाएँ तो इतने चाहिए।</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: '0 14px', fontSize: 14 }}>
        <b style={{ color: C.sub, fontSize: 12.5 }}>Part</b><b style={{ color: C.sub, fontSize: 12.5, textAlign: 'right' }}>चाहिए</b><b style={{ color: C.sub, fontSize: 12.5, textAlign: 'right' }}>stock</b>
        {l.slice(0, 30).map(p => { const s = { borderTop: `1px dashed ${C.line}`, padding: '7px 0' }; return [<button key={`${p.code}a`} onClick={() => nav(`/parts?tab=list&q=${encodeURIComponent(p.code)}`)} style={{ ...s, border: 'none', borderTop: s.borderTop, background: 'none', textAlign: 'left', cursor: 'pointer', color: C.ink, fontSize: 14, minWidth: 0 }}><b style={{ overflowWrap: 'anywhere' }}>{p.name}</b><span style={{ display: 'block', fontSize: 12.5, color: C.sub }}>{p.code}{p.short > 0 && <b style={{ color: C.red }}> · {p.short} कम पड़ेंगे</b>}</span></button>, <b key={`${p.code}b`} style={{ ...s, textAlign: 'right' }}>{p.need}</b>, <b key={`${p.code}c`} style={{ ...s, textAlign: 'right', color: p.stock === null ? C.sub : p.short ? C.red : C.green }}>{p.stock === null ? '—' : p.stock}</b>]; })}
      </div>
      <div style={{ ...grid2, marginTop: 12 }}>
        <a href={`https://wa.me/?text=${encodeURIComponent(partsText(short.length ? short : l.slice(0, 15)))}`} target="_blank" rel="noreferrer" style={{ ...btn('#128C7E'), textAlign: 'center', textDecoration: 'none' }}>📤 {short.length ? `कम पड़ने वाले ${short.length} की` : 'यह'} सूची भेजें</a>
        <button onClick={() => nav('/parts-form')} style={btn(C.navy)}>➕ stock जोड़ें</button>
      </div>
    </div>
  );
}
