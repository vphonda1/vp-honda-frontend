// ════════════════════════════════════════════════════════════════════════════
// RemindersPage.jsx — VP Honda Reminders (v3)
// ════════════════════════════════════════════════════════════════════════════
// इस version में जो ठीक हुआ:
//
// 1. 🔁 एक ही नाम से 3-3 reminder
//    एक ग्राहक से एक साथ payment + RTO + insurance + service — चार reminder बन
//    सकते थे और चारों अलग-अलग notification जाते थे. अब list ग्राहक-वार grouped
//    है: एक कार्ड = एक ग्राहक, अंदर उसके सारे reminders. Notification भी अब
//    5 अलग-अलग *ग्राहकों* को जाती है, एक ही ग्राहक के 5 reminders को नहीं.
//
// 2. 👻 नक़ली reminders
//    "Insurance Renewal" हर उस ग्राहक के लिए बन जाता था जिसकी purchaseDate थी —
//    चाहे insurance की कोई entry हो ही नहीं (purchaseDate + 3 दिन का अंदाज़ा).
//    अब ऐसे अनुमानित reminder "⚠️ अनुमान" tag के साथ अलग दिखते हैं और
//    phone notification में जाते ही नहीं — पहले तारीख़ confirm करनी पड़ेगी.
//    इसी तरह बिना due-date वाला payment reminder भी अब notify नहीं होता.
//
// 3. 🎯 Notification पर click → वही reminder
//    पहले URL में सिर्फ़ नाम जाता था और page सिर्फ़ search box भर देता था —
//    3 reminders वाले ग्राहक में पता ही नहीं चलता था कौन सा. अब notification
//    URL में reminder की पक्की id (?rid=svc-2nd-MP04XX1234) जाती है, page सीधे
//    उसी reminder को खोलकर, highlight करके, ऊपर action bar दिखाता है.
//    (पुराना bug: card का DOM id phone के पहले 10 अंक से बनता था जबकि
//     notification आख़िरी 10 भेजता था — highlight कभी मिलता ही नहीं था.)
//
// 4. ✅ "पूरा हुआ" बटन — हर तरह के reminder पर
//    पहले सिर्फ़ service पर था. अब payment, RTO, insurance renewal — सब पर है,
//    और status **MongoDB में** सेव होता है (पहले सिर्फ़ localStorage में था,
//    इसलिए Vercel cron को पता ही नहीं चलता था और notification आती रहती थी).
//    "बाद में" (snooze 7/15/30 दिन) और "यह गलत है — बंद करो" भी है.
//
// 5. 🐞 `loadReminders is not defined`
//    "Edit Date" और "Renewed" बटन एक ऐसा function बुलाते थे जो मौजूद ही नहीं था
//    — click करते ही crash. अब ठीक है.
// ════════════════════════════════════════════════════════════════════════════

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bell, RefreshCw, Phone, PhoneCall, AlertTriangle, CheckCircle,
  MessageSquare, X, TrendingUp, Clock, Eye, ChevronDown, ChevronRight,
  Shield, Wrench, CreditCard, Car, Search, RotateCcw, Plus, Filter, User, Calendar, Trash2,
} from 'lucide-react';
import { api } from '../utils/apiConfig';
import { visibleInterval } from '../utils/pollControl';
import { showInAppToast, requestNotificationPermission } from '../utils/smartUtils';
import { normKey, isRealRegNo, consolidateServiceData, displayRegNo } from '../utils/vehicleIdentity';
import { buildReminders as buildRemindersFromData, SERVICE_KEY_MAP, PRIORITY, reminderStats, NOTIFY_LADDER } from '../utils/reminderEngine';
import ReminderPushButton from '../components/ReminderPushButton';

// ── Small helpers ────────────────────────────────────────────────────────────
const getLS = (k, fb = []) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; } };
const setLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const greet = () => { const h = new Date().getHours(); return h < 12 ? '🌅 सुप्रभात' : h < 17 ? '☀️ नमस्कार' : '🌙 शुभ संध्या'; };
const fmtDate = d => d ? new Date(d).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }) : '—';
const fmtTime = d => d ? new Date(d).toLocaleTimeString('en-IN', { hour:'2-digit', minute:'2-digit' }) : '';
const todayISO = () => new Date().toISOString().split('T')[0];
const DAY = 86400000;

const CALL_STATUS = [
  { value:'called',    label:'✅ बात हुई',        color:'#22c55e' },
  { value:'promised',  label:'🤝 कल आएँगे',       color:'#3b82f6' },
  { value:'no_answer', label:'📵 नहीं उठाया',      color:'#eab308' },
  { value:'busy',      label:'🔴 व्यस्त थे',       color:'#f97316' },
  { value:'later',     label:'⏰ बाद में',         color:'#a855f7' },
  { value:'not_int',   label:'❌ रुचि नहीं',       color:'#ef4444' },
];

const TYPE_META = {
  payment:              { icon:CreditCard, label:'💳 Payment',    color:'#22c55e' },
  insurance:            { icon:Car,        label:'🚗 RTO',        color:'#a855f7' },
  'insurance-renewal':  { icon:Shield,     label:'🛡️ Insurance',  color:'#DC0000' },
  service:              { icon:Wrench,     label:'🔧 सर्विस',      color:'#ea580c' },
};

// ── WhatsApp message ─────────────────────────────────────────────────────────
const getWAMessage = (r) => {
  const name = (r.customerName || '').replace(/^\d+\s*/, '').split(' ')[0] || 'महोदय/महोदया';
  const due  = r.dueDate instanceof Date ? fmtDate(r.dueDate) : (r.dueDate || '');

  if (r.type === 'insurance-renewal') {
    const expiry = r.insuranceExpiryDate ? fmtDate(new Date(r.insuranceExpiryDate)) : 'जल्दी';
    return encodeURIComponent(
      `नमस्ते ${name} जी! 🙏\n\n*वी.पी. होंडा* की तरफ से महत्वपूर्ण सूचना:\n\n🛡️ आपकी *${r.vehicle||'गाड़ी'}* (${r.regNo||''}) का *First Party Insurance* जल्दी Expire होने वाला है।\n\n📅 Insurance Expiry: *${expiry}*\n📋 Renewal की Last Date: *${due}*\n\nसमय पर Renewal न करने पर:\n❌ आपकी गाड़ी Uninsured हो जाएगी\n❌ दुर्घटना में Coverage नहीं मिलेगी\n\n✅ अभी Renewal करवाएं!\n\n🏍️ वी.पी. होंडा, भोपाल\n📞 9713394738`
    );
  }
  if (r.type === 'payment') {
    return encodeURIComponent(
      `नमस्ते ${name} जी! 🙏\n\n*वी.पी. होंडा* की तरफ से याद दिलाना चाहते हैं कि आपकी *${r.vehicle||'गाड़ी'}* (${r.regNo||''}) पर *₹${(r.amount||0).toLocaleString('en-IN')}* बकाया है।\n\n📅 भुगतान की तारीख़: ${due}\n\nकृपया जल्द भुगतान करें।\n\n🏍️ वी.पी. होंडा\nपरवलिया सड़क, भोपाल\n📞 9713394738`
    );
  }
  if (r.type === 'insurance') {
    return encodeURIComponent(
      `नमस्ते ${name} जी! 🙏\n\nआपकी *${r.vehicle||'गाड़ी'}* का *RTO Registration* अभी बाक़ी है।\n\n📅 Deadline: ${due}\n\nकृपया ज़रूरी कागज़ात लेकर शोरूम पधारें।\n\n🏍️ वी.पी. होंडा, भोपाल\n📞 9713394738`
    );
  }
  const svcLabel = r.serviceType ? `${r.serviceType} सर्विस` : 'सर्विस';
  return encodeURIComponent(
    `नमस्ते ${name} जी! 🙏\n\nवी.पी. होंडा की तरफ से याद दिलाना चाहते हैं कि आपकी *${r.vehicle||'गाड़ी'}* (${r.regNo}) की *${svcLabel}* की तारीख आ चुकी है।\n\n📅 सर्विस की तारीख: ${due}\n\nकृपया सर्विस कराने के लिए शोरूम पधारें।\n\n🏍️ वी.पी. होंडा\nपरवलिया सड़क, भोपाल\n📞 9713394738`
  );
};

// ── Invoice → service data ───────────────────────────────────────────────────
const detectServiceNumber = (inv) => {
  if (inv.serviceNumber && inv.serviceNumber >= 1 && inv.serviceNumber <= 7) return inv.serviceNumber;
  const txt = JSON.stringify({
    desc: inv.description || '', items: inv.items || inv.particulars || [],
    notes: inv.notes || '', type: inv.serviceType || inv.type || '',
  }).toLowerCase();
  if (/\b(1st|first|i\s*st)\s*(free\s*)?service\b/.test(txt)) return 1;
  if (/\b(2nd|second|ii\s*nd)\s*(free\s*)?service\b/.test(txt)) return 2;
  if (/\b(3rd|third|iii\s*rd)\s*(free\s*)?service\b/.test(txt)) return 3;
  if (/\b(4th|fourth|iv\s*th)\s*service\b/.test(txt)) return 4;
  if (/\b(5th|fifth|v\s*th)\s*service\b/.test(txt)) return 5;
  if (/\b(6th|sixth|vi\s*th)\s*service\b/.test(txt)) return 6;
  if (/\b(7th|seventh|vii\s*th)\s*service\b/.test(txt)) return 7;
  return null;
};

const isVehiclePurchase = (inv) => {
  if (inv.invoiceType === 'vehicle') return true;
  const txt = JSON.stringify({ desc: inv.description||'', items: inv.items||inv.particulars||[], type: inv.invoiceType||inv.type||'' }).toLowerCase();
  if (/\b(new\s*vehicle|vehicle\s*sale|chassis|engine\s*no|frame\s*no)\b/.test(txt)) return true;
  const total = parseFloat(inv.totalAmount || inv.total || inv.grandTotal || inv.totals?.totalAmount || 0);
  return total >= 50000 && !/service/i.test(txt);
};

const buildServiceData = (invoices) => {
  const sd = getLS('customerServiceData', {});
  const deletedKeys = new Set(getLS('deletedServiceKeys', []));
  invoices.forEach(inv => {
    const regNo = normKey(inv.regNo);
    if (!regNo || regNo === '—' || regNo === '-' || deletedKeys.has(regNo)) return;
    if (!sd[regNo]) sd[regNo] = {};
    const e = sd[regNo];
    if (inv.customerName)  e.customerName = inv.customerName;
    if (inv.customerPhone) e.phone = inv.customerPhone;
    if (inv.vehicle)       e.vehicle = inv.vehicle;
    e.regNo = regNo;
    const d = inv.invoiceDate || '';
    if (!d) return;
    if (isVehiclePurchase(inv) && (!e.purchaseDate || new Date(d) < new Date(e.purchaseDate))) e.purchaseDate = d;
    const sn = detectServiceNumber(inv);
    if (sn) {
      const km = {1:'firstServiceDate',2:'secondServiceDate',3:'thirdServiceDate',4:'fourthServiceDate',5:'fifthServiceDate',6:'sixthServiceDate',7:'seventhServiceDate'};
      const k = km[sn];
      if (k && (!e[k] || new Date(d) > new Date(e[k]))) {
        e[k] = d;
        if (inv.serviceKm || inv.km) e[k.replace('Date','Km')] = inv.serviceKm || inv.km;
      }
    }
  });
  setLS('customerServiceData', sd);
  return sd;
};

// ════════════════════════════════════════════════════════════════════════════
export default function RemindersPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // ⭐ Notification deep-link — अब पक्की reminder id आती है
  const focusRid   = searchParams.get('rid');
  const focusName  = searchParams.get('focus');

  const [reminders,   setReminders]   = useState([]);
  const [customers,   setCustomers]   = useState([]);
  const [filterType,  setFilterType]  = useState('all');
  const [searchTerm,  setSearchTerm]  = useState('');
  const [loading,     setLoading]     = useState(true);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [currentPage, setCurrentPage] = useState(1);
  const [followUps,   setFollowUps]   = useState(() => getLS('followUpLog', {}));
  const [openGroup,   setOpenGroup]   = useState(null);
  const [expandedLog, setExpandedLog] = useState(null);
  const [syncMsg,     setSyncMsg]     = useState('');
  const [showFU,      setShowFU]      = useState(false);
  const [showDone,    setShowDone]    = useState(false);
  const [showClosed,  setShowClosed]  = useState(false);
  const [activeR,     setActiveR]     = useState(null);
  const [fuForm,      setFuForm]      = useState({ status:'called', note:'', nextCallDate:'' });
  const [doneForm,    setDoneForm]    = useState({ km:'', date:todayISO(), amount:'', remarks:'' });
  const [notifStatus, setNotifStatus] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'default');
  const [dupInfo,     setDupInfo]     = useState([]);   // कौन-कौन से duplicate जोड़े गए
  const [cleaning,    setCleaning]    = useState(false);
  const [manual,      setManual]      = useState([]);   // हाथ से जोड़े गए reminders
  const [staff,       setStaff]       = useState([]);
  const [showAdd,     setShowAdd]     = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [view,        setView]        = useState('pending');   // pending | completed
  const [dateFrom,    setDateFrom]    = useState('');
  const [dateTo,      setDateTo]      = useState('');
  const [userFilter,  setUserFilter]  = useState('all');
  const [prioFilter,  setPrioFilter]  = useState('all');
  const [addForm,     setAddForm]     = useState({
    title:'', notes:'', dueDate:todayISO(), priority:'normal',
    customerName:'', phone:'', vehicle:'', regNo:'', assignedTo:'', type:'manual',
  });

  // logged-in user
  const me = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('vpSession') || localStorage.getItem('vpHondaUser') || '{}') || {}; }
    catch { return {}; }
  }, []);
  const intervalRef = useRef(null);
  const GROUPS_PER_PAGE = 8;

  // ══════════════════════════════════════════════════════════════════════════
  // BUILD REMINDERS
  // ══════════════════════════════════════════════════════════════════════════
  const buildReminders = useCallback(async () => {
    try {
      let custs = [];
      try { const r = await fetch(api('/api/customers')); if (r.ok) custs = await r.json(); } catch {}
      setCustomers(Array.isArray(custs) ? custs : []);

      // ⭐ अब reminder बनाने का नियम एक ही जगह है — utils/reminderEngine.js.
      // पहले यह page, notificationScheduler और Vercel cron तीनों अपने-अपने
      // अलग नियमों से reminder बनाते थे, इसलिए तीनों की गिनती अलग आती थी.
      // हाथ से जोड़े गए reminders भी साथ लाओ
      let man = [];
      try { const r = await fetch(api('/api/reminders')); if (r.ok) { const d = await r.json(); if (Array.isArray(d)) man = d; } } catch {}
      setManual(man);

      // ⭐ Showroom leads की "अगली call" भी यहीं दिखे
      let leads = [];
      try { const r = await fetch(api('/api/visitors')); if (r.ok) { const d = await r.json(); if (Array.isArray(d)) leads = d; } } catch {}

      const { reminders: built, mergeInfo } = buildRemindersFromData(
        getLS('customerServiceData', {}),
        Array.isArray(custs) ? custs : [],
        getLS('followUpLog', {}),
        man,
        leads,
      );
      setReminders(built);
      if (mergeInfo?.length) setDupInfo(mergeInfo);
      setLastRefresh(new Date());
      setLoading(false);
    } catch (e) { console.error(e); setLoading(false); }
  }, []);

  // ══════════════════════════════════════════════════════════════════════════
  // LOAD
  // ══════════════════════════════════════════════════════════════════════════
  const loadAll = useCallback(async () => {
    try {
      // 1. Invoices
      let dbInv = [];
      try { const r = await fetch(api('/api/invoices')); if (r.ok) dbInv = await r.json(); } catch {}
      const seen = new Set();
      const all = [...dbInv, ...getLS('invoices', [])].filter(inv => {
        const k = String(inv.invoiceNumber || inv._id || Math.random());
        if (seen.has(k)) return false; seen.add(k); return true;
      });

      // 2. Service data — MongoDB source of truth, localStorage में merge
      try {
        const sdRes = await fetch(api('/api/service-data'));
        if (sdRes.ok) {
          const dbSD = await sdRes.json();
          const merged = { ...getLS('customerServiceData', {}) };
          const FIELDS = ['purchaseDate','firstServiceDate','firstServiceKm','secondServiceDate','secondServiceKm',
            'thirdServiceDate','thirdServiceKm','fourthServiceDate','fourthServiceKm','fifthServiceDate','fifthServiceKm',
            'sixthServiceDate','sixthServiceKm','seventhServiceDate','seventhServiceKm','pendingAmount','paymentDueDate',
            'paymentReceivedDate','insuranceDate','rtoDoneDate','insuranceStartDate','insuranceRenewalDate','insuranceRenewed'];
          (Array.isArray(dbSD) ? dbSD : []).forEach(rec => {
            // ⚠️ यहीं वह bug था: MongoDB से आई key बिना uppercase किए इस्तेमाल
            // होती थी, जबकि invoices वाली key uppercase होती थी. इसलिए
            // "69ec60df…" और "69EC60DF…" दो अलग गाड़ियाँ बन जाती थीं.
            const reg = normKey(rec.regNo); if (!reg) return;
            if (!merged[reg]) merged[reg] = {};
            FIELDS.forEach(f => { if (rec[f] !== undefined && rec[f] !== null && rec[f] !== '') merged[reg][f] = rec[f]; });
            // ⭐ reminderState हमेशा server से — यही "बंद किया हुआ" reminder याद रखता है
            merged[reg].reminderState = rec.reminderState || {};
            if (rec.customerName) merged[reg].customerName = rec.customerName;
            if (rec.phone)        merged[reg].phone = rec.phone;
            if (rec.vehicle)      merged[reg].vehicle = rec.vehicle;
            merged[reg].regNo = reg;
          });
          setLS('customerServiceData', merged);
        }
      } catch (e) { console.log('service-data fetch failed:', e.message); }

      // 3. Invoices से बचे-खुचे fields भरें
      buildServiceData(all);

      // 3b. ⭐ डुप्लिकेट records जोड़ो — एक गाड़ी = एक record
      //     (imported-…, ObjectId और case वाले duplicates यहीं ख़त्म होते हैं)
      try {
        const { clean, merges } = consolidateServiceData(getLS('customerServiceData', {}));
        setLS('customerServiceData', clean);
        setDupInfo(merges);
      } catch (e) { console.warn('consolidate failed:', e.message); }

      // 4. वापस MongoDB में sync (reminderState छोड़कर — वह server का है)
      try {
        const sdToSync = { ...getLS('customerServiceData', {}) };
        Object.keys(sdToSync).forEach(k => { const c = { ...sdToSync[k] }; delete c.reminderState; sdToSync[k] = c; });
        if (Object.keys(sdToSync).length) {
          fetch(api('/api/service-data/sync'), {
            method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(sdToSync),
          }).catch(() => {});
        }
      } catch {}

      // 5. Follow-up logs
      try {
        const fuRes = await fetch(api('/api/follow-ups'));
        if (fuRes.ok) {
          const dbFU = await fuRes.json();
          const merged = { ...getLS('followUpLog', {}) };
          (Array.isArray(dbFU) ? dbFU : []).forEach(entry => {
            const rid = entry.reminderId; if (!rid) return;
            if (!merged[rid]) merged[rid] = [];
            if (!merged[rid].some(e => e.date === entry.date)) {
              merged[rid].push({ date:entry.date, status:entry.status, note:entry.note, nextCallDate:entry.nextCallDate, by:entry.by || 'Admin' });
            }
          });
          Object.keys(merged).forEach(k => merged[k].sort((a, b) => new Date(a.date) - new Date(b.date)));
          setFollowUps(merged); setLS('followUpLog', merged);
        }
      } catch {}

      // staff list — reminder किसे सौंपना है, इसके लिए
      try { const r = await fetch(api('/api/staff')); if (r.ok) { const d = await r.json(); if (Array.isArray(d)) setStaff(d); } } catch {}

      await buildReminders();
    } catch (e) { console.error(e); setLoading(false); }
  }, [buildReminders]);

  useEffect(() => {
    loadAll();
    window.addEventListener('storage', loadAll);
  // ⏱️ Render का कोटा: tab पीछे जाते ही polling रुक जाती है, सामने आते ही
  // एक बार तुरंत चलती है. यही सबसे बड़ी बचत है — service सो पाती है.
    intervalRef.current = visibleInterval(loadAll, 180000);   // 60s → 3 मिनट + hidden पर रुके
    return () => { window.removeEventListener('storage', loadAll); intervalRef.current?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── ⬅️ Android का Back बटन ────────────────────────────────────────────────
  // पहले modal खुला होने पर Back दबाने से पूरा app बंद हो जाता था.
  // अब Back पहले modal/filter बंद करता है, और तभी page छोड़ता है जब कुछ खुला न हो.
  const overlayOpen = showAdd || showDone || showFU || showFilters;
  useEffect(() => {
    // marker — इससे नया Service Worker बीच काम में reload नहीं करेगा
    if (overlayOpen) document.body.setAttribute('data-vp-modal-open', '1');
    else document.body.removeAttribute('data-vp-modal-open');
    if (!overlayOpen) return;
    // एक नकली history entry — Back इसी को खाएगा, page नहीं छोड़ेगा
    window.history.pushState({ vpOverlay: true }, '');
    const onPop = () => {
      setShowAdd(false); setShowDone(false); setShowFU(false); setShowFilters(false);
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      // modal बटन से बंद हुआ — तो नकली entry खुद हटा दें
      if (window.history.state?.vpOverlay) window.history.back();
    };
  }, [overlayOpen]);

  // ══════════════════════════════════════════════════════════════════════════
  // REMINDER STATE — पूरा हुआ / बाद में / बंद करो
  // ══════════════════════════════════════════════════════════════════════════
  const patchState = async (r, payload) => {
    // localStorage तुरंत (UI तेज़ लगे)
    const sd = getLS('customerServiceData', {});
    if (!sd[r.regNo]) sd[r.regNo] = {};
    if (!sd[r.regNo].reminderState) sd[r.regNo].reminderState = {};
    sd[r.regNo].reminderState[r.id] = { ...payload, updatedAt:new Date().toISOString() };
    setLS('customerServiceData', sd);
    // फिर MongoDB — ताकि दूसरे devices और Vercel cron दोनों को पता चले
    try {
      const res = await fetch(api(`/api/service-data/${encodeURIComponent(r.regNo)}/reminder-state`), {
        method:'PATCH', headers:{ 'Content-Type':'application/json' },
        body: JSON.stringify({ rid:r.id, ...payload }),
      });
      if (!res.ok) throw new Error('save failed');
      return true;
    } catch {
      setSyncMsg('⚠️ सिर्फ़ इस phone पर सेव हुआ — internet आने पर दोबारा दबाएँ');
      setTimeout(() => setSyncMsg(''), 4000);
      return false;
    }
  };

  // ── हाथ से जोड़े गए reminder MongoDB के `reminders` collection में हैं,
  //    इसलिए उनके complete/snooze का रास्ता अलग है ─────────────────────────
  const isManual = r => r?.source === 'manual';
  const isLead   = r => r?.source === 'lead';

  // ⚠️ Lead वाले reminder `visitors` collection में रहते हैं, servicedatas में
  // नहीं. इसलिए इनका "पूरा हुआ"/"बाद में" अलग रास्ते से जाना चाहिए — वरना
  // reminderState किसी गाड़ी के record में लिख जाता और कुछ असर ही न होता.
  const leadPatch = async (r, patch) => {
    try {
      const { updateOne } = await import('../utils/trackingStore');
      await updateOne('visitors', r.leadId, patch);
      return true;
    } catch { setSyncMsg('⚠️ नहीं हो पाया'); setTimeout(() => setSyncMsg(''), 3000); return false; }
  };

  const addManual = async () => {
    if (!addForm.title.trim()) { window.alert('Title लिखना ज़रूरी है'); return; }
    const st = staff.find(x => String(x._id || x.staffId || x.id) === addForm.assignedTo);
    try {
      const res = await fetch(api('/api/reminders'), {
        method:'POST', headers:{ 'Content-Type':'application/json' },
        body: JSON.stringify({
          ...addForm,
          assignedToName: st?.name || (addForm.assignedTo === (me.staffId || me.id) ? me.name : ''),
          createdBy: me.name || '',
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'सेव नहीं हुआ');
      setShowAdd(false);
      setAddForm({ title:'', notes:'', dueDate:todayISO(), priority:'normal',
        customerName:'', phone:'', vehicle:'', regNo:'', assignedTo:'', type:'manual' });
      setSyncMsg('✅ नया reminder जुड़ गया'); setTimeout(() => setSyncMsg(''), 3000);
      loadAll();
    } catch (e) { window.alert('⚠️ ' + e.message); }
  };

  const manualAction = async (r, path, body) => {
    try {
      const res = await fetch(api(`/api/reminders/${r.mongoId}/${path}`), {
        method:'PATCH', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify(body || {}),
      });
      if (!res.ok) throw new Error('नहीं हो पाया');
      return true;
    } catch { setSyncMsg('⚠️ नहीं हो पाया — internet देखें'); setTimeout(() => setSyncMsg(''), 3500); return false; }
  };

  const deleteManual = async (r) => {
    if (!window.confirm(`"${r.title}" को हमेशा के लिए मिटाएँ?`)) return;
    try { await fetch(api(`/api/reminders/${r.mongoId}`), { method:'DELETE' }); } catch {}
    setSyncMsg('🗑️ मिटा दिया'); setTimeout(() => setSyncMsg(''), 2500);
    loadAll();
  };

  const snooze = async (r, days) => {
    const until = new Date(Date.now() + days * DAY).toISOString();
    if (isLead(r)) {
      await leadPatch(r, { nextFollowUp: until.slice(0, 10) });
      setSyncMsg(`⏰ अगली call ${days} दिन बाद`); setTimeout(() => setSyncMsg(''), 3000);
      loadAll(); return;
    }
    if (isManual(r)) {
      const ok = await manualAction(r, 'snooze', { until: until.slice(0, 10) });
      if (ok) { setSyncMsg(`⏰ ${days} दिन के लिए टाल दिया`); setTimeout(() => setSyncMsg(''), 3000); }
      loadAll(); return;
    }
    const ok = await patchState(r, { snoozeUntil:until, reason:`${days} दिन के लिए टाला` });
    if (ok) { setSyncMsg(`⏰ ${days} दिन के लिए टाल दिया — तब तक notification नहीं आएगी`); setTimeout(() => setSyncMsg(''), 3500); }
    loadAll();
  };

  const snoozeCustom = async (r) => {
    const d = window.prompt('📅 किस तारीख़ तक टालें? (YYYY-MM-DD)', todayISO());
    if (!d) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { window.alert('सही format: YYYY-MM-DD'); return; }
    const days = Math.max(1, Math.ceil((new Date(d) - Date.now()) / DAY));
    snooze(r, days);
  };

  const closeReminder = async (r, reason) => {
    if (isLead(r)) {
      // call हो गई — अगली तारीख़ हटा दो, lead चालू ही रहेगा
      await leadPatch(r, { nextFollowUp: '' });
      setSyncMsg('✅ call हो गई — तारीख़ हटा दी'); setTimeout(() => setSyncMsg(''), 3000);
      loadAll(); return;
    }
    if (isManual(r)) {
      const ok = await manualAction(r, 'complete', { by: me.name || '' });
      if (ok) { setSyncMsg('✅ पूरा हुआ'); setTimeout(() => setSyncMsg(''), 3000); }
      loadAll(); return;
    }
    const ok = await patchState(r, { closedAt:new Date().toISOString(), reason: reason || 'बंद किया' });
    if (ok) { setSyncMsg('🚫 बंद कर दिया — यह reminder दोबारा नहीं आएगा'); setTimeout(() => setSyncMsg(''), 3500); }
    loadAll();
  };

  const reopenReminder = async (r) => {
    if (isManual(r)) {
      await manualAction(r, 'reopen', {});
      setSyncMsg('↩️ वापस चालू'); setTimeout(() => setSyncMsg(''), 2500);
      loadAll(); return;
    }
    const sd = getLS('customerServiceData', {});
    if (sd[r.regNo]?.reminderState) { delete sd[r.regNo].reminderState[r.id]; setLS('customerServiceData', sd); }
    try {
      await fetch(api(`/api/service-data/${encodeURIComponent(r.regNo)}/reminder-state/${encodeURIComponent(r.id)}`), { method:'DELETE' });
    } catch {}
    setSyncMsg('↩️ वापस चालू कर दिया'); setTimeout(() => setSyncMsg(''), 2500);
    loadAll();
  };

  // ── "पूरा हुआ" — हर type के लिए सही field सेट करता है ────────────────────
  const submitDone = async () => {
    if (!activeR) return;
    const r  = activeR;
    if (isLead(r)) {
      await leadPatch(r, {
        nextFollowUp: '',
        followUps: [...(r.leadFollowUps || []), {
          date:new Date().toISOString(), note: doneForm.remarks || 'call हुई',
          by: me.name || '', outcome:'contacted',
        }],
      });
      setShowDone(false); setActiveR(null);
      setSyncMsg('✅ call दर्ज हुई'); setTimeout(() => setSyncMsg(''), 3000);
      loadAll(); return;
    }
    if (isManual(r)) {
      await manualAction(r, 'complete', { by: me.name || '' });
      setShowDone(false); setActiveR(null);
      setSyncMsg('✅ पूरा हुआ'); setTimeout(() => setSyncMsg(''), 3000);
      loadAll(); return;
    }
    const sd = getLS('customerServiceData', {});
    if (!sd[r.regNo]) sd[r.regNo] = {};
    const rec = sd[r.regNo];
    let note = '';

    if (r.type === 'service') {
      const key = SERVICE_KEY_MAP[r.serviceType];
      if (key) { rec[key + 'Date'] = doneForm.date; if (doneForm.km) rec[key + 'Km'] = doneForm.km; }
      note = `सर्विस हुई. KM: ${doneForm.km || '—'}. ${doneForm.remarks || ''}`;
    } else if (r.type === 'payment') {
      rec.paymentReceivedDate = doneForm.date;
      const recvd = parseFloat(doneForm.amount || 0);
      // आंशिक भुगतान — बाक़ी रक़म बची रहेगी और reminder भी
      rec.pendingAmount = recvd > 0 ? Math.max(0, (parseFloat(rec.pendingAmount || 0) - recvd)) : 0;
      if (rec.pendingAmount > 0) delete rec.paymentReceivedDate;
      note = `भुगतान मिला ₹${(recvd || r.amount || 0).toLocaleString('en-IN')}. बाक़ी ₹${(rec.pendingAmount||0).toLocaleString('en-IN')}. ${doneForm.remarks || ''}`;
    } else if (r.type === 'insurance') {
      rec.rtoDoneDate = doneForm.date;
      note = `RTO पूरा हुआ ${fmtDate(doneForm.date)}. ${doneForm.remarks || ''}`;
    } else if (r.type === 'insurance-renewal') {
      // नया insurance शुरू — अगले साल का cycle यहीं से गिना जाएगा
      rec.insuranceStartDate = doneForm.date;
      rec.insuranceRenewed = false;
      localStorage.removeItem(`vp_ins_renewed_${r.regNo}`);
      localStorage.setItem(`vp_ins_${r.regNo}`, doneForm.date);
      note = `Insurance renew हुआ, नई start date ${fmtDate(doneForm.date)}. ${doneForm.remarks || ''}`;
    }
    if (doneForm.remarks) rec.lastRemarks = doneForm.remarks;
    setLS('customerServiceData', sd);

    // follow-up log
    const u = { ...followUps };
    if (!u[r.id]) u[r.id] = [];
    u[r.id].push({ date:new Date().toISOString(), status:'done', note, by:'Admin' });
    setFollowUps(u); setLS('followUpLog', u);

    try {
      const clean = { ...rec }; delete clean.reminderState;
      await fetch(api(`/api/service-data/${encodeURIComponent(r.regNo)}`), {
        method:'PUT', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(clean),
      });
      await patchState(r, { closedAt:new Date().toISOString(), reason:'पूरा हुआ' });
      await fetch(api('/api/follow-ups'), {
        method:'POST', headers:{ 'Content-Type':'application/json' },
        body: JSON.stringify({ reminderId:r.id, customerName:r.customerName, phone:r.customerPhone, regNo:r.regNo, date:new Date().toISOString(), status:'done', note, by:'Admin' }),
      });
      setSyncMsg('✅ सेव हुआ — सभी devices पर दिखेगा, notification बंद');
    } catch { setSyncMsg('⚠️ सिर्फ़ इस phone पर सेव हुआ'); }
    setTimeout(() => setSyncMsg(''), 4000);

    setShowDone(false); setActiveR(null);
    setDoneForm({ km:'', date:todayISO(), amount:'', remarks:'' });
    window.dispatchEvent(new Event('storage'));
    loadAll();
  };

  const submitFollowUp = async () => {
    if (!activeR) return;
    const entry = { date:new Date().toISOString(), status:fuForm.status, note:fuForm.note || '—', nextCallDate:fuForm.nextCallDate || null, by:'Admin' };
    const u = { ...followUps }; if (!u[activeR.id]) u[activeR.id] = [];
    u[activeR.id].push(entry);
    setFollowUps(u); setLS('followUpLog', u);
    try {
      await fetch(api('/api/follow-ups'), {
        method:'POST', headers:{ 'Content-Type':'application/json' },
        body:JSON.stringify({ reminderId:activeR.id, customerName:activeR.customerName, phone:activeR.customerPhone, regNo:activeR.regNo, ...entry }),
      });
    } catch {}
    // "बाद में" चुना तो अगली call तक notification रोक दें
    if (fuForm.nextCallDate) {
      await patchState(activeR, { snoozeUntil:new Date(fuForm.nextCallDate).toISOString(), reason:'अगली call की तारीख़ तय' });
    }
    setShowFU(false); setFuForm({ status:'called', note:'', nextCallDate:'' }); setActiveR(null);
    setSyncMsg('✅ Follow-up सेव हुआ'); setTimeout(() => setSyncMsg(''), 2500);
    loadAll();
  };

  // ── Insurance date ठीक करें (⚠️ पुराने code में यहाँ loadReminders() था जो
  //    मौजूद ही नहीं था — click करते ही crash होता था) ──────────────────────
  const editInsuranceDate = async (r) => {
    const newDate = window.prompt(
      `📅 Insurance की असली शुरुआत तारीख़ (YYYY-MM-DD):\n\nअभी: ${r.insuranceStartDate || 'तय नहीं'}${r.isEstimated ? '  (यह सिर्फ़ अनुमान है)' : ''}\n\nआम तौर पर गाड़ी खरीदने के 2–3 दिन बाद की तारीख़`,
      r.isEstimated ? '' : (r.insuranceStartDate || '')
    );
    if (!newDate) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate)) { window.alert('गलत format.\nसही: YYYY-MM-DD\nजैसे: 2025-04-15'); return; }
    localStorage.setItem(`vp_ins_${r.regNo}`, newDate);
    const sd = getLS('customerServiceData', {});
    if (!sd[r.regNo]) sd[r.regNo] = {};
    sd[r.regNo].insuranceStartDate = newDate;
    setLS('customerServiceData', sd);
    try {
      const clean = { ...sd[r.regNo] }; delete clean.reminderState;
      await fetch(api(`/api/service-data/${encodeURIComponent(r.regNo)}`), {
        method:'PUT', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(clean),
      });
      setSyncMsg('✅ तारीख़ सेव हुई — अब यह reminder पक्का है');
    } catch { setSyncMsg('⚠️ सिर्फ़ इस phone पर सेव हुई'); }
    setTimeout(() => setSyncMsg(''), 3500);
    loadAll();
  };

  const editPaymentDueDate = async (r) => {
    const d = window.prompt('📅 भुगतान की तारीख़ (YYYY-MM-DD):', todayISO());
    if (!d) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { window.alert('सही format: YYYY-MM-DD'); return; }
    const sd = getLS('customerServiceData', {});
    if (!sd[r.regNo]) sd[r.regNo] = {};
    sd[r.regNo].paymentDueDate = d;
    setLS('customerServiceData', sd);
    try {
      const clean = { ...sd[r.regNo] }; delete clean.reminderState;
      await fetch(api(`/api/service-data/${encodeURIComponent(r.regNo)}`), {
        method:'PUT', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(clean),
      });
      setSyncMsg('✅ तारीख़ सेव हुई');
    } catch { setSyncMsg('⚠️ सिर्फ़ इस phone पर'); }
    setTimeout(() => setSyncMsg(''), 3000);
    loadAll();
  };

  // ── MongoDB में duplicate हमेशा के लिए साफ़ करें ─────────────────────────
  const runCleanup = async () => {
    setCleaning(true);
    try {
      const pv = await fetch(api('/api/service-data/duplicates'));
      if (!pv.ok) throw new Error('preview failed');
      const d = await pv.json();
      if (!d.duplicateGroups) {
        window.alert('✅ MongoDB में कोई duplicate record नहीं मिला.');
        setCleaning(false); return;
      }
      const sample = (d.groups || []).slice(0, 6)
        .map(g => `  • ${g.customerName} → रखेंगे ${g.keep}${g.keepIsRealReg ? '' : ' (नंबर दर्ज नहीं)'}\n     हटेंगे: ${g.dropKeys.join(', ')}`)
        .join('\n');
      const okGo = window.confirm(
        `🧹 डुप्लिकेट साफ़ करें?\n\n` +
        `कुल records: ${d.totalRecords}\n` +
        `बिना असली नंबर वाले: ${d.junkKeyRecords}\n` +
        `डुप्लिकेट गाड़ियाँ: ${d.duplicateGroups}\n` +
        `हटने वाले records: ${d.recordsToRemove}\n\n` +
        `${sample}${d.duplicateGroups > 6 ? `\n  …और ${d.duplicateGroups - 6} और` : ''}\n\n` +
        `⚠️ कोई जानकारी मिटेगी नहीं — सारे records की जानकारी एक में जोड़ दी जाएगी ` +
        `और तारीख़ों में हमेशा नई तारीख़ रखी जाएगी.\n\nआगे बढ़ें?`
      );
      if (!okGo) { setCleaning(false); return; }
      const res = await fetch(api('/api/service-data/dedupe'), { method:'POST' });
      const out = await res.json();
      window.alert(out.ok ? `✅ ${out.message}` : `⚠️ ${out.error || 'नहीं हो पाया'}`);
      localStorage.removeItem('customerServiceData');
    } catch (e) {
      window.alert('⚠️ नहीं हो पाया: ' + e.message + '\n\nBackend जागा हुआ है? कुछ देर बाद फिर कोशिश करें.');
    }
    setCleaning(false);
    setLoading(true); loadAll();
  };

  // ══════════════════════════════════════════════════════════════════════════
  // FILTER + GROUP BY CUSTOMER
  // ══════════════════════════════════════════════════════════════════════════
  const active = useMemo(() => reminders.filter(r => !r.closed && !r.snoozed), [reminders]);
  const parked = useMemo(() => reminders.filter(r => r.closed || r.snoozed), [reminders]);

  const cnt = fn => active.filter(fn).length;
  const FILTERS = [
    { t:'all',  l:'सभी',          n:active.length,                               c:'#2563eb' },
    { t:'over', l:'🚨 Overdue',   n:cnt(r => r.daysRemaining !== null && r.daysRemaining < 0), c:'#dc2626' },
    { t:'pay',  l:'💳 Payment',   n:cnt(r => r.type === 'payment'),              c:'#059669' },
    { t:'ins',  l:'🚗 RTO',       n:cnt(r => r.type === 'insurance'),            c:'#7c3aed' },
    { t:'insr', l:'🛡️ Insurance', n:cnt(r => r.type === 'insurance-renewal'),    c:'#DC0000' },
    { t:'svc',  l:'🔧 सर्विस',     n:cnt(r => r.type === 'service'),              c:'#ea580c' },
    { t:'fu',   l:'📞 Follow-up',  n:cnt(r => r.type === 'followup'),             c:'#0ea5e9' },
    { t:'man',  l:'📌 अपने जोड़े',   n:cnt(r => r.source === 'manual'),             c:'#8b5cf6' },
    { t:'lead', l:'👤 Leads',       n:cnt(r => r.source === 'lead'),               c:'#14b8a6' },
    { t:'fix',  l:'⚠️ तारीख़ चाहिए', n:cnt(r => r.needsDate),                     c:'#d97706' },
  ];

  const stats = useMemo(() => reminderStats(reminders), [reminders]);

  const filtered = useMemo(() => (view === 'completed' ? parked : active).filter(r => {
    // तारीख़ की सीमा
    if (dateFrom && r.dueDate && new Date(r.dueDate) < new Date(dateFrom)) return false;
    if (dateTo   && r.dueDate && new Date(r.dueDate) > new Date(dateTo + 'T23:59:59')) return false;
    // किसे सौंपा गया
    if (userFilter === 'me'  && String(r.assignedTo || '') !== String(me.staffId || me.id || '')) return false;
    if (userFilter === 'none'&& r.assignedTo) return false;
    if (userFilter !== 'all' && userFilter !== 'me' && userFilter !== 'none'
        && String(r.assignedTo || '') !== userFilter) return false;
    // priority
    if (prioFilter !== 'all' && r.priority !== prioFilter) return false;
    if (filterType === 'over'     && !(r.daysRemaining !== null && r.daysRemaining < 0)) return false;
    if (filterType === 'today'    && r.daysRemaining !== 0) return false;
    if (filterType === 'upcoming' && !(r.daysRemaining !== null && r.daysRemaining > 0)) return false;
    if (filterType === 'pay'  && r.type !== 'payment') return false;
    if (filterType === 'ins'  && r.type !== 'insurance') return false;
    if (filterType === 'insr' && r.type !== 'insurance-renewal') return false;
    if (filterType === 'svc'  && r.type !== 'service') return false;
    if (filterType === 'fu'   && r.type !== 'followup') return false;
    if (filterType === 'man'  && r.source !== 'manual') return false;
    if (filterType === 'lead' && r.source !== 'lead') return false;
    if (filterType === 'fix'  && !r.needsDate) return false;
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      return [r.customerName, r.customerPhone, r.vehicle, r.regNo].some(v => (v || '').toLowerCase().includes(s));
    }
    return true;
  }), [active, parked, view, filterType, searchTerm, dateFrom, dateTo, userFilter, prioFilter, me]);

  const filtersOn = dateFrom || dateTo || userFilter !== 'all' || prioFilter !== 'all';
  const clearFilters = () => { setDateFrom(''); setDateTo(''); setUserFilter('all'); setPrioFilter('all'); };

  // ⭐ ग्राहक-वार grouping — एक कार्ड = एक ग्राहक (यही "3-3 reminder" का हल है)
  const groups = useMemo(() => {
    const map = new Map();
    filtered.forEach(r => {
      const key = `${(r.customerPhone || '').replace(/\D/g, '').slice(-10)}|${r.customerName}`;
      if (!map.has(key)) map.set(key, { key, name:r.customerName, phone:r.customerPhone, items:[] });
      map.get(key).items.push(r);
    });
    const arr = [...map.values()];
    arr.forEach(g => {
      g.items.sort((a, b) => {
        const aN = a.daysRemaining === null, bN = b.daysRemaining === null;
        if (aN !== bN) return aN ? 1 : -1;
        if (aN && bN) return 0;
        return a.daysRemaining - b.daysRemaining;
      });
      g.head = g.items[0];
      g.worst = Math.min(...g.items.map(i => i.daysRemaining === null ? 9999 : i.daysRemaining));
      // header में सिर्फ़ असली गाड़ी नंबर दिखाओ
      g.vehicles = [...new Set(g.items.map(i => i.regNo).filter(isRealRegNo).map(normKey))];
      g.noRegCount = g.items.filter(i => !isRealRegNo(i.regNo)).length;
    });
    return arr.sort((a, b) => a.worst - b.worst);
  }, [filtered]);

  const pages = Math.ceil(groups.length / GROUPS_PER_PAGE) || 1;
  const pageGroups = groups.slice((currentPage - 1) * GROUPS_PER_PAGE, currentPage * GROUPS_PER_PAGE);
  const ticker = active.filter(r => r.daysRemaining !== null && r.daysRemaining <= 0);

  // ══════════════════════════════════════════════════════════════════════════
  // NOTIFICATION DEEP LINK — ?rid=... से सीधे उसी reminder पर
  // ══════════════════════════════════════════════════════════════════════════
  const focusTarget = useMemo(() => {
    if (!focusRid) return null;
    return reminders.find(r => r.id === focusRid) || null;
  }, [focusRid, reminders]);

  useEffect(() => {
    if (!focusRid || !reminders.length) return;
    const target = reminders.find(r => r.id === focusRid);
    if (!target) return;
    const gkey = `${(target.customerPhone || '').replace(/\D/g, '').slice(-10)}|${target.customerName}`;
    setSearchTerm(''); setFilterType('all'); setOpenGroup(gkey);
    const idx = groups.findIndex(g => g.key === gkey);
    if (idx >= 0) setCurrentPage(Math.floor(idx / GROUPS_PER_PAGE) + 1);
    const t = setTimeout(() => {
      const el = document.getElementById(`rem-${focusRid}`);   // ⭐ अब id पक्की और अनोखी है
      if (el) {
        el.scrollIntoView({ behavior:'smooth', block:'center' });
        el.style.boxShadow = '0 0 0 3px #fbbf24, 0 0 30px rgba(251,191,36,.5)';
        setTimeout(() => { el.style.boxShadow = ''; }, 5000);
      }
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRid, reminders.length]);

  // पुराने notification (सिर्फ़ ?focus=नाम) के लिए fallback
  useEffect(() => {
    if (focusRid || !focusName) return;
    setSearchTerm(focusName); setFilterType('all'); setCurrentPage(1);
  }, [focusRid, focusName]);

  const clearFocus = () => {
    const n = new URLSearchParams(searchParams);
    n.delete('rid'); n.delete('focus'); n.delete('phone'); n.delete('type');
    setSearchParams(n, { replace:true });
  };

  // ── Styles ────────────────────────────────────────────────────────────────
  const S = {
    page:{ minHeight:'100vh', background:'linear-gradient(135deg,#050d1a 0%,#0a1628 50%,#0d1f35 100%)', fontFamily:"system-ui,'Segoe UI',sans-serif" },
    hdr:{ background:'rgba(5,13,26,.92)', backdropFilter:'blur(16px)', borderBottom:'1px solid rgba(255,255,255,.06)', padding:'13px 20px', display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:12, position:'sticky', top:0, zIndex:20 },
    card:c => ({ background:c ? 'linear-gradient(135deg,rgba(127,29,29,.2),rgba(10,16,30,.97))' : 'linear-gradient(135deg,rgba(30,41,59,.65),rgba(10,16,30,.97))', border:`1px solid ${c ? 'rgba(239,68,68,.22)' : 'rgba(255,255,255,.06)'}`, borderRadius:18, overflow:'hidden', marginBottom:11, transition:'box-shadow .3s' }),
    btn:(bg, sh) => ({ background:bg, border:'none', borderRadius:10, padding:'7px 11px', fontSize:11, fontWeight:700, color:'#fff', cursor:'pointer', display:'inline-flex', alignItems:'center', gap:5, boxShadow:sh || 'none', textDecoration:'none', whiteSpace:'nowrap' }),
    inp:{ background:'rgba(255,255,255,.04)', border:'1px solid rgba(255,255,255,.1)', borderRadius:14, padding:'10px 16px 10px 40px', color:'#fff', fontSize:13, width:'100%', outline:'none', boxSizing:'border-box' },
    modal:{ position:'fixed', inset:0, background:'rgba(0,0,0,.88)', backdropFilter:'blur(8px)', zIndex:50, display:'flex', alignItems:'center', justifyContent:'center', padding:16 },
    mbox:{ background:'linear-gradient(135deg,#1e293b,#0f172a)', border:'1px solid rgba(255,255,255,.1)', borderRadius:22, width:'100%', maxWidth:460, padding:22, maxHeight:'90vh', overflowY:'auto' },
    fld:{ background:'rgba(255,255,255,.05)', border:'1px solid rgba(255,255,255,.1)', borderRadius:11, padding:'10px 12px', color:'#fff', fontSize:13, width:'100%', outline:'none', boxSizing:'border-box' },
  };

  if (loading) return (
    <div style={{ ...S.page, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:14 }}>
      <img src="/logo.png" alt="VP Honda" width={80} height={80} style={{ width:80, height:80, objectFit:'contain', animation:'pl 1.4s ease-in-out infinite' }}/>
      <p style={{ color:'#63b3ed', fontSize:13, fontWeight:700, letterSpacing:1 }}>Reminders लोड हो रहे हैं…</p>
      <style>{`@keyframes pl{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.6;transform:scale(.93)}}`}</style>
    </div>
  );

  // ── एक reminder row ───────────────────────────────────────────────────────
  const ReminderRow = ({ r, solo }) => {
    const meta  = TYPE_META[r.type] || { color:'#64748b', label:r.type };
    const fups  = followUps[r.id] || [];
    const last  = fups[fups.length - 1];
    const isLog = expandedLog === r.id;
    const over  = r.daysRemaining !== null && r.daysRemaining < 0;
    const isFocus = focusRid === r.id;

    return (
      <div id={`rem-${r.id}`} style={{
        background: isFocus ? 'rgba(251,191,36,.07)' : 'rgba(255,255,255,.025)',
        border:`1px solid ${isFocus ? 'rgba(251,191,36,.45)' : `${meta.color}33`}`,
        borderLeft:`3px solid ${meta.color}`, borderRadius:13, padding:'11px 13px',
        marginTop: solo ? 0 : 8, transition:'box-shadow .3s',
      }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:10, flexWrap:'wrap' }}>
          <div style={{ minWidth:0, flex:1 }}>
            <div style={{ display:'flex', alignItems:'center', gap:7, flexWrap:'wrap', marginBottom:3 }}>
              <span style={{ color:'#f1f5f9', fontWeight:800, fontSize:13 }}>{r.title}</span>
              {/* ⚠️ पहले यहाँ सीधा r.regNo छपता था — इसलिए screen पर
                  "imported-1781592279008" और "69df9c0e…" जैसे कचरा दिखते थे.
                  अब असली नंबर हो तो वही, वरना गाड़ी का नाम. */}
              {isRealRegNo(r.regNo)
                ? <span style={{ color:'#94a3b8', fontSize:10, fontFamily:'monospace', letterSpacing:.4 }}>{normKey(r.regNo)}</span>
                : <span style={{ background:'rgba(148,163,184,.1)', border:'1px solid rgba(148,163,184,.25)', color:'#94a3b8', fontSize:9, fontWeight:600, padding:'1px 7px', borderRadius:20 }}>
                    ⚠️ नंबर दर्ज नहीं
                  </span>}
              {r.mergedFrom?.length > 0 && (
                <span title={`${r.mergedFrom.length} डुप्लिकेट record जोड़े गए`}
                  style={{ background:'rgba(56,189,248,.1)', border:'1px solid rgba(56,189,248,.28)', color:'#7dd3fc', fontSize:9, fontWeight:700, padding:'1px 7px', borderRadius:20 }}>
                  🔗 {r.mergedFrom.length + 1} records जुड़े
                </span>
              )}
              {r.isEstimated && <span style={{ background:'rgba(251,191,36,.12)', border:'1px solid rgba(251,191,36,.32)', color:'#fbbf24', fontSize:9, fontWeight:700, padding:'1px 7px', borderRadius:20 }}>⚠️ अनुमान — notify नहीं</span>}
              {r.needsDate && !r.isEstimated && <span style={{ background:'rgba(251,191,36,.12)', border:'1px solid rgba(251,191,36,.32)', color:'#fbbf24', fontSize:9, fontWeight:700, padding:'1px 7px', borderRadius:20 }}>⚠️ तारीख़ नहीं</span>}
              {r.callCount > 0 && <span style={{ background:'rgba(255,255,255,.05)', color:'#94a3b8', fontSize:9, fontWeight:700, padding:'1px 7px', borderRadius:20 }}>📞 {r.callCount}</span>}
              {/* 🎯 Priority — due date के हिसाब से अपने आप तय होती है */}
              {PRIORITY[r.priority] && (
                <span style={{ background:`${PRIORITY[r.priority].color}1c`, border:`1px solid ${PRIORITY[r.priority].color}55`, color:PRIORITY[r.priority].color, fontSize:9, fontWeight:800, padding:'1px 7px', borderRadius:20 }}>
                  {PRIORITY[r.priority].label}
                </span>
              )}
              {r.source === 'manual' && <span style={{ background:'rgba(139,92,246,.12)', border:'1px solid rgba(139,92,246,.35)', color:'#c4b5fd', fontSize:9, fontWeight:700, padding:'1px 7px', borderRadius:20 }}>📌 अपना</span>}
              {r.assignedToName && <span style={{ background:'rgba(34,197,94,.1)', border:'1px solid rgba(34,197,94,.28)', color:'#86efac', fontSize:9, fontWeight:700, padding:'1px 7px', borderRadius:20 }}>👤 {r.assignedToName}</span>}
            </div>
            <p style={{ color:'#64748b', fontSize:11, margin:0 }}>{r.description}</p>
            {last?.note && last.note !== '—' && (
              <p style={{ color:'#94a3b8', fontSize:10, fontStyle:'italic', margin:'5px 0 0', paddingLeft:8, borderLeft:'2px solid rgba(139,92,246,.35)' }}>
                💬 “{last.note}” <span style={{ color:'#334155' }}>— {fmtDate(last.date)}</span>
              </p>
            )}
          </div>
          <div style={{ textAlign:'right', flexShrink:0 }}>
            {r.daysRemaining === null ? (
              <span style={{ fontSize:11, fontWeight:800, color:'#fbbf24' }}>तारीख़ तय नहीं</span>
            ) : (
              <>
                <span style={{ fontSize:21, fontWeight:900, lineHeight:1, display:'block', color: over ? '#ef4444' : r.daysRemaining === 0 ? '#ef4444' : '#facc15' }}>
                  {Math.abs(r.daysRemaining)}
                </span>
                <span style={{ fontSize:8, fontWeight:700, color:'#475569', textTransform:'uppercase' }}>
                  {over ? 'दिन ऊपर' : r.daysRemaining === 0 ? 'आज!' : 'दिन बाक़ी'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* ── Actions ── */}
        <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginTop:10 }}>
          {r.customerPhone && <a href={`tel:${r.customerPhone}`} style={S.btn('linear-gradient(135deg,#16a34a,#15803d)')}><Phone size={10}/> Call</a>}
          {r.customerPhone && <a href={`https://wa.me/91${(r.customerPhone||'').replace(/\D/g,'').slice(-10)}?text=${getWAMessage(r)}`} target="_blank" rel="noreferrer" style={S.btn('linear-gradient(135deg,#059669,#047857)')}><MessageSquare size={10}/> WhatsApp</a>}

          {/* ⭐ हर type पर "पूरा हुआ" */}
          <button onClick={() => { setActiveR(r); setDoneForm({ km:'', date:todayISO(), amount: r.type === 'payment' ? String(r.amount || '') : '', remarks:'' }); setShowDone(true); }}
            style={S.btn('linear-gradient(135deg,#ea580c,#c2410c)')}>
            <CheckCircle size={10}/> पूरा हुआ
          </button>

          <button onClick={() => { setActiveR(r); setShowFU(true); }} style={S.btn('linear-gradient(135deg,#7c3aed,#6d28d9)')}>
            <PhoneCall size={10}/> Log
          </button>

          {/* ⭐ बाद में — तब तक notification बंद */}
          <div style={{ display:'inline-flex', gap:3, alignItems:'center', background:'rgba(255,255,255,.04)', border:'1px solid rgba(255,255,255,.1)', borderRadius:10, padding:'3px 6px' }}>
            <Clock size={10} color="#94a3b8"/>
            <span style={{ color:'#64748b', fontSize:10, fontWeight:700 }}>बाद में</span>
            <button onClick={() => snooze(r, 1)}  style={{ background:'rgba(255,255,255,.06)', border:'none', borderRadius:6, color:'#cbd5e1', fontSize:10, fontWeight:700, padding:'2px 7px', cursor:'pointer' }}>कल</button>
            <button onClick={() => snooze(r, 3)}  style={{ background:'rgba(255,255,255,.06)', border:'none', borderRadius:6, color:'#cbd5e1', fontSize:10, fontWeight:700, padding:'2px 7px', cursor:'pointer' }}>3 दिन</button>
            <button onClick={() => snoozeCustom(r)} style={{ background:'rgba(255,255,255,.06)', border:'none', borderRadius:6, color:'#cbd5e1', fontSize:10, fontWeight:700, padding:'2px 7px', cursor:'pointer' }}>तारीख़…</button>
          </div>

          {r.type === 'insurance-renewal' && (
            <button onClick={() => editInsuranceDate(r)} style={S.btn(r.isEstimated ? 'linear-gradient(135deg,#d97706,#b45309)' : 'linear-gradient(135deg,#0369a1,#0284c7)')}>
              ✏️ तारीख़ {r.isEstimated ? 'भरें' : 'बदलें'}
            </button>
          )}
          {r.type === 'payment' && r.needsDate && (
            <button onClick={() => editPaymentDueDate(r)} style={S.btn('linear-gradient(135deg,#d97706,#b45309)')}>✏️ तारीख़ भरें</button>
          )}

          {/* ⭐ गलत reminder — हमेशा के लिए बंद */}
          {!isManual(r) && !isLead(r) && <button onClick={() => { if (window.confirm(`“${r.title}” को हमेशा के लिए बंद करें?\n\nयह reminder और इसकी notification दोबारा नहीं आएगी.\nबाद में "बंद किए हुए" list से वापस चालू कर सकते हैं.`)) closeReminder(r, 'गलत reminder'); }}
            style={S.btn('linear-gradient(135deg,#475569,#334155)')}>
            <X size={10}/> गलत है
          </button>}

          {/* One-tap Open — ग्राहक / गाड़ी / सर्विस */}
          {r.customerId && (
            <button onClick={() => navigate(`/customer-profile/${r.customerId}`)} style={S.btn('linear-gradient(135deg,#1e293b,#0f172a)')}>
              <Eye size={10}/> ग्राहक
            </button>
          )}
          {isRealRegNo(r.regNo) && (
            <button onClick={() => navigate(`/veh-dashboard?search=${encodeURIComponent(normKey(r.regNo))}`)} style={S.btn('linear-gradient(135deg,#1e293b,#0f172a)')}>
              🏍 गाड़ी
            </button>
          )}
          {r.type === 'service' && (
            <button onClick={() => navigate(`/job-cards?search=${encodeURIComponent(r.customerName || '')}`)} style={S.btn('linear-gradient(135deg,#1e293b,#0f172a)')}>
              <Wrench size={10}/> सर्विस
            </button>
          )}
          {isManual(r) && (
            <button onClick={() => deleteManual(r)} style={S.btn('linear-gradient(135deg,#7f1d1d,#991b1b)')}>
              <Trash2 size={10}/> मिटाएँ
            </button>
          )}
          {isLead(r) && (
            <button onClick={() => navigate('/visitors')} style={S.btn('linear-gradient(135deg,#0d9488,#0f766e)')}>
              👤 Lead खोलें
            </button>
          )}

          {fups.length > 0 && (
            <button onClick={() => setExpandedLog(isLog ? null : r.id)} style={{ background:'none', border:'1px solid rgba(34,197,94,.2)', borderRadius:10, padding:'6px 10px', color:'#4ade80', fontSize:10, fontWeight:700, cursor:'pointer', display:'inline-flex', alignItems:'center', gap:4 }}>
              <TrendingUp size={10}/> {fups.length} call log {isLog ? '▲' : '▼'}
            </button>
          )}
        </div>

        {isLog && fups.length > 0 && (
          <div style={{ marginTop:10, background:'rgba(0,0,0,.3)', borderRadius:12, padding:12, border:'1px solid rgba(255,255,255,.05)' }}>
            {fups.slice().reverse().map((f, i) => (
              <div key={i} style={{ display:'flex', gap:10, padding:'6px 0', borderBottom: i < fups.length - 1 ? '1px solid rgba(255,255,255,.04)' : 'none' }}>
                <div style={{ minWidth:60, flexShrink:0 }}>
                  <div style={{ color:'#64748b', fontSize:9 }}>{fmtDate(f.date)}</div>
                  <div style={{ color:'#334155', fontSize:8 }}>{fmtTime(f.date)}</div>
                </div>
                <div style={{ flex:1 }}>
                  <span style={{ fontWeight:700, fontSize:10, color:(CALL_STATUS.find(c => c.value === f.status)?.color) || '#10b981' }}>
                    {CALL_STATUS.find(c => c.value === f.status)?.label || (f.status === 'done' ? '✅ पूरा हुआ' : f.status)}
                  </span>
                  {f.note && f.note !== '—' && <div style={{ color:'#94a3b8', fontSize:10, marginTop:2 }}>💬 {f.note}</div>}
                  {f.nextCallDate && <div style={{ color:'#fdba74', fontSize:9, marginTop:2 }}>📅 अगली: {fmtDate(f.nextCallDate)}</div>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // ══════════════════════════════════════════════════════════════════════════
  return (
    <div style={S.page}>
      <style>{`
        @keyframes tk{0%{transform:translateX(100%)}100%{transform:translateX(-100%)}}
        @keyframes fi{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
        @media (prefers-reduced-motion: reduce){*{animation:none!important}}
      `}</style>

      {/* URGENT TICKER */}
      {ticker.length > 0 && (
        <div style={{ background:'linear-gradient(90deg,#7f1d1d,#991b1b)', overflow:'hidden' }}>
          <div style={{ display:'flex', alignItems:'center', height:32 }}>
            <span style={{ background:'rgba(0,0,0,.4)', padding:'0 12px', height:'100%', display:'flex', alignItems:'center', gap:5, fontSize:10, fontWeight:900, color:'#fca5a5', flexShrink:0 }}>
              <AlertTriangle size={10}/> ज़रूरी {ticker.length}
            </span>
            <div style={{ overflow:'hidden', flex:1 }}>
              <div style={{ display:'flex', gap:26, whiteSpace:'nowrap', animation:'tk 45s linear infinite' }}>
                {ticker.map((r, i) => (
                  <span key={i} style={{ fontSize:11, color:'#fecaca', fontWeight:600 }}>
                    🚨 {r.customerName} — {r.title} — {Math.abs(r.daysRemaining)}d ऊपर •
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* HEADER */}
      <div style={S.hdr}>
        <div style={{ display:'flex', alignItems:'center', gap:11 }}>
          <img src="/logo.png" alt="VP Honda" width={36} height={36} style={{ width:36, height:36, objectFit:'contain' }}/>
          <div>
            <h1 style={{ color:'#f1f5f9', fontSize:18, fontWeight:800, margin:0 }}>Reminders</h1>
            <p style={{ color:'#475569', fontSize:11, margin:'2px 0 0' }}>{greet()} · {fmtTime(lastRefresh)} पर अपडेट</p>
          </div>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:9, flexWrap:'wrap' }}>
          {syncMsg && <span style={{ fontSize:11, fontWeight:700, color:'#4ade80', background:'rgba(74,222,128,.1)', border:'1px solid rgba(74,222,128,.2)', padding:'4px 10px', borderRadius:20 }}>{syncMsg}</span>}
          <button onClick={() => { setLoading(true); loadAll(); }} style={S.btn('linear-gradient(135deg,#3b82f6,#1d4ed8)')}><RefreshCw size={12}/> Refresh</button>
        </div>
      </div>

      <div style={{ padding:'16px 18px 50px', maxWidth:1100, margin:'0 auto' }}>

        {/* ⭐ NOTIFICATION से आया — सीधा उसी reminder पर */}
        {focusRid && (
          <div style={{ background: focusTarget ? 'linear-gradient(135deg,rgba(251,191,36,.14),rgba(251,191,36,.04))' : 'rgba(100,116,139,.12)', border:`1px solid ${focusTarget ? 'rgba(251,191,36,.4)' : 'rgba(100,116,139,.3)'}`, borderRadius:14, padding:'12px 15px', marginBottom:14, display:'flex', alignItems:'center', gap:11, flexWrap:'wrap', animation:'fi .3s ease' }}>
            <Bell size={18} color={focusTarget ? '#fbbf24' : '#94a3b8'}/>
            <div style={{ flex:1, minWidth:180 }}>
              {focusTarget ? (
                <>
                  <p style={{ color:'#fde68a', fontWeight:800, fontSize:13, margin:0 }}>
                    Notification से खुला — {focusTarget.customerName}
                  </p>
                  <p style={{ color:'#94a3b8', fontSize:11, margin:'2px 0 0' }}>
                    {focusTarget.title}
                    {focusTarget.closed && ' · यह पहले ही पूरा किया जा चुका है'}
                    {focusTarget.snoozed && ' · यह अभी टाला हुआ है'}
                  </p>
                </>
              ) : (
                <p style={{ color:'#cbd5e1', fontWeight:700, fontSize:12, margin:0 }}>
                  यह reminder अब list में नहीं है — शायद पूरा हो चुका है या तारीख़ बदल गई.
                </p>
              )}
            </div>
            <button onClick={clearFocus} style={S.btn('rgba(255,255,255,.08)')}>सब reminders दिखाएँ</button>
          </div>
        )}

        {/* ⭐ डुप्लिकेट चेतावनी + सफ़ाई */}
        {dupInfo.length > 0 && (
          <div style={{ background:'linear-gradient(135deg,rgba(56,189,248,.13),rgba(56,189,248,.04))', border:'1px solid rgba(56,189,248,.35)', borderRadius:14, padding:'12px 15px', marginBottom:14, display:'flex', alignItems:'center', gap:11, flexWrap:'wrap' }}>
            <span style={{ fontSize:20 }}>🔗</span>
            <div style={{ flex:1, minWidth:190 }}>
              <p style={{ color:'#7dd3fc', fontWeight:800, fontSize:12.5, margin:0 }}>
                {dupInfo.length} गाड़ियों के डुप्लिकेट record मिले — यहाँ जोड़ दिए
              </p>
              <p style={{ color:'#64748b', fontSize:10.5, margin:'3px 0 0' }}>
                एक ही गाड़ी के कई record थे (imported-…, ObjectId, बड़े-छोटे अक्षर). इसीलिए एक ही reminder 2-3 बार दिख रहा था.
                यह सफ़ाई अभी सिर्फ़ इस phone पर है — MongoDB में पक्का करने के लिए नीचे का बटन दबाएँ.
              </p>
            </div>
            <button onClick={runCleanup} disabled={cleaning} style={{ ...S.btn('linear-gradient(135deg,#0284c7,#0369a1)'), opacity:cleaning ? .6 : 1, padding:'9px 14px', fontSize:12 }}>
              {cleaning ? '⏳ हो रहा है…' : '🧹 MongoDB में पक्का करें'}
            </button>
          </div>
        )}

        {/* 🔔 NOTIFICATION की सेहत — "कभी आते हैं कभी नहीं" खुद जाँचने के लिए */}
        {notifStatus === 'granted' && (
          <details style={{ background:'rgba(255,255,255,.025)', border:'1px solid rgba(255,255,255,.08)', borderRadius:12, padding:'10px 14px', marginBottom:12 }}>
            <summary style={{ color:'#94a3b8', fontSize:11.5, fontWeight:700, cursor:'pointer' }}>
              🔔 Notification कैसे और कब आएँगी — जाँचें
            </summary>
            <div style={{ marginTop:10, display:'grid', gap:8, fontSize:11, color:'#64748b' }}>
              <p style={{ margin:0 }}>
                <b style={{ color:'#cbd5e1' }}>सीढ़ी:</b> हर reminder पर{' '}
                {NOTIFY_LADDER.filter(d => d > 0).map(d => `${d} दिन पहले`).join(' → ')} → due के दिन → overdue.
                हर पड़ाव पर सिर्फ़ एक notification.
              </p>
              <p style={{ margin:0 }}>
                <b style={{ color:'#cbd5e1' }}>App खुली है:</b> तुरंत in-app ·{' '}
                <b style={{ color:'#cbd5e1' }}>App बंद है:</b> server push (Vercel Cron, दिन में 6 बार)
              </p>
              <div style={{ display:'flex', gap:7, flexWrap:'wrap', marginTop:3 }}>
                <button onClick={async () => {
                  try {
                    const r = await fetch(api('/api/push/health'));
                    const d = await r.json();
                    const per = Object.entries(d.devicesPerUser || {}).map(([k, v]) => `  ${k}: ${v}`).join('\n') || '  कोई नहीं';
                    window.alert(`🔔 Push की हालत\n\nRegistered devices: ${d.devicesSubscribed}\nDatabase: ${d.db}\n\nकिस user के कितने device:\n${per}\n\n${d.devicesSubscribed === 0 ? '⚠️ एक भी device registered नहीं — इसीलिए notification नहीं आ रही.' : '✅ ठीक है'}`);
                  } catch (e) { window.alert('⚠️ Backend से जवाब नहीं मिला: ' + e.message); }
                }} style={{ ...S.btn('rgba(255,255,255,.07)'), fontSize:11 }}>
                  📡 कितने device जुड़े हैं?
                </button>
                <button onClick={async () => {
                  try {
                    const reg = await navigator.serviceWorker.ready;
                    await reg.showNotification('✅ Test — VP Honda', {
                      body:'यह दिखी तो notifications ठीक काम कर रही हैं.',
                      icon:'/logo.png', badge:'/icons/icon-96x96.png', tag:'vp-test-' + Date.now(),
                      data:{ url:'/reminders' },
                    });
                  } catch (e) { window.alert('⚠️ ' + e.message); }
                }} style={{ ...S.btn('rgba(255,255,255,.07)'), fontSize:11 }}>
                  🧪 Test notification
                </button>
              </div>
            </div>
          </details>
        )}

        {/* NOTIFICATION PERMISSION */}
        {notifStatus !== 'granted' && (
          <div style={{ background:'linear-gradient(135deg,#1e3a8a22,#1e3a8a08)', border:'1px solid #3b82f655', borderRadius:12, padding:'11px 15px', marginBottom:14, display:'flex', alignItems:'center', gap:11, flexWrap:'wrap' }}>
            <span style={{ fontSize:22 }}>🔔</span>
            <div style={{ flex:1, minWidth:180 }}>
              <p style={{ color:'#bfdbfe', fontWeight:700, fontSize:12.5, margin:0 }}>
                {notifStatus === 'denied' ? 'Phone notifications बंद हैं' : 'Phone पर reminder पाना चाहते हैं?'}
              </p>
              <p style={{ color:'#64748b', fontSize:10.5, margin:'2px 0 0' }}>
                {notifStatus === 'denied' ? 'Chrome → Settings → Site settings → Notifications से चालू करें' : 'App बंद होने पर भी reminder मिलेंगे'}
              </p>
            </div>
            {notifStatus !== 'denied' && (
              <button onClick={async () => { const ok = await requestNotificationPermission(); setNotifStatus(ok ? 'granted' : Notification.permission); }}
                style={S.btn('linear-gradient(135deg,#3b82f6,#1d4ed8)')}>चालू करें</button>
            )}
          </div>
        )}

        {/* ═══ SMART DASHBOARD — Total | Today | Upcoming | Overdue | Completed ═══ */}
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(104px,1fr))', gap:9, marginBottom:12 }}>
          {[
            { k:'all',  l:'कुल',       v:stats.total,     c:'#3b82f6', go:() => { setView('pending'); setFilterType('all'); } },
            { k:'tdy',  l:'आज',        v:stats.today,     c:'#f59e0b', go:() => { setView('pending'); setFilterType('today'); } },
            { k:'up',   l:'आने वाले',   v:stats.upcoming,  c:'#22c55e', go:() => { setView('pending'); setFilterType('upcoming'); } },
            { k:'ovr',  l:'Overdue',   v:stats.overdue,   c:'#ef4444', go:() => { setView('pending'); setFilterType('over'); } },
            { k:'done', l:'पूरे हुए',   v:stats.completed, c:'#10b981', go:() => setView('completed') },
          ].map(x => {
            const on = (x.k === 'done' && view === 'completed') ||
                       (view === 'pending' && ((x.k === 'ovr' && filterType === 'over') ||
                        (x.k === 'tdy' && filterType === 'today') || (x.k === 'up' && filterType === 'upcoming') ||
                        (x.k === 'all' && filterType === 'all')));
            return (
              <button key={x.k} onClick={x.go} style={{
                background: on ? `${x.c}30` : `linear-gradient(135deg,${x.c}18,${x.c}06)`,
                border:`1px solid ${on ? x.c : x.c + '30'}`, borderRadius:14, padding:'11px 9px',
                textAlign:'center', cursor:'pointer', color:'#fff', font:'inherit',
              }}>
                <div style={{ fontSize:21, fontWeight:900, color:x.c, lineHeight:1 }}>{x.v}</div>
                <div style={{ fontSize:10, color:'#94a3b8', fontWeight:700, marginTop:3 }}>{x.l}</div>
              </button>
            );
          })}
        </div>

        {/* क्रिया-पट्टी */}
        <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:12 }}>
          <button onClick={() => setShowAdd(true)} style={{ ...S.btn('linear-gradient(135deg,#DC0000,#991b1b)'), padding:'9px 14px', fontSize:12 }}>
            <Plus size={13}/> नया reminder
          </button>
          <button onClick={() => setShowFilters(v => !v)} style={{
            ...S.btn(filtersOn ? 'linear-gradient(135deg,#0284c7,#0369a1)' : 'rgba(255,255,255,.06)'),
            padding:'9px 14px', fontSize:12,
          }}>
            <Filter size={13}/> Filters{filtersOn ? ' •' : ''}
          </button>
          {view === 'completed' && (
            <button onClick={() => setView('pending')} style={{ ...S.btn('rgba(255,255,255,.06)'), padding:'9px 14px', fontSize:12 }}>
              ← बाक़ी reminders
            </button>
          )}
          {stats.critical > 0 && view === 'pending' && (
            <span style={{ background:'rgba(239,68,68,.14)', border:'1px solid rgba(239,68,68,.35)', color:'#fca5a5', borderRadius:10, padding:'9px 13px', fontSize:11.5, fontWeight:800 }}>
              🔴 {stats.critical} अति ज़रूरी
            </span>
          )}
        </div>

        {/* Filters panel */}
        {showFilters && (
          <div style={{ background:'rgba(255,255,255,.03)', border:`1px solid ${'rgba(255,255,255,.1)'}`, borderRadius:14, padding:14, marginBottom:12, display:'grid', gap:11, gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))' }}>
            <div>
              <label style={{ color:'#94a3b8', fontSize:10.5, fontWeight:700, display:'block', marginBottom:4 }}>📅 तारीख़ — से</label>
              <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} style={S.fld}/>
            </div>
            <div>
              <label style={{ color:'#94a3b8', fontSize:10.5, fontWeight:700, display:'block', marginBottom:4 }}>📅 तारीख़ — तक</label>
              <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} style={S.fld}/>
            </div>
            <div>
              <label style={{ color:'#94a3b8', fontSize:10.5, fontWeight:700, display:'block', marginBottom:4 }}>👤 किसे सौंपा</label>
              <select value={userFilter} onChange={e => setUserFilter(e.target.value)} style={S.fld}>
                <option value="all">सभी</option>
                <option value="me">सिर्फ़ मेरे</option>
                <option value="none">किसी को नहीं सौंपे</option>
                {staff.map(x => <option key={x._id || x.id} value={String(x._id || x.staffId || x.id)}>{x.name}</option>)}
              </select>
            </div>
            <div>
              <label style={{ color:'#94a3b8', fontSize:10.5, fontWeight:700, display:'block', marginBottom:4 }}>🎯 Priority</label>
              <select value={prioFilter} onChange={e => setPrioFilter(e.target.value)} style={S.fld}>
                <option value="all">सभी</option>
                {Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>
            {filtersOn && (
              <button onClick={clearFilters} style={{ ...S.btn('rgba(255,255,255,.06)'), alignSelf:'end', justifyContent:'center' }}>
                <X size={11}/> filters हटाएँ
              </button>
            )}
          </div>
        )}

        <div style={{ marginBottom:14 }}><ReminderPushButton reminders={active.filter(r => r.notifiable)} /></div>

        {/* FILTERS */}
        <div style={{ display:'flex', gap:7, overflowX:'auto', paddingBottom:8, marginBottom:12 }}>
          {FILTERS.map(f => {
            const on = filterType === f.t;
            return (
              <button key={f.t} onClick={() => { setFilterType(f.t); setCurrentPage(1); }} style={{
                background: on ? f.c : 'rgba(255,255,255,.04)', border:`1px solid ${on ? f.c : 'rgba(255,255,255,.1)'}`,
                color:'#fff', borderRadius:11, padding:'7px 13px', fontSize:11.5, fontWeight:700,
                cursor:'pointer', whiteSpace:'nowrap', display:'flex', alignItems:'center', gap:6, opacity: on || f.n ? 1 : .45,
              }}>
                {f.l}<span style={{ background:'rgba(0,0,0,.25)', borderRadius:10, padding:'1px 6px', fontSize:10, fontWeight:900 }}>{f.n}</span>
              </button>
            );
          })}
        </div>

        {/* SEARCH */}
        <div style={{ position:'relative', marginBottom:14 }}>
          <Search size={14} color="#475569" style={{ position:'absolute', left:14, top:'50%', transform:'translateY(-50%)', pointerEvents:'none' }}/>
          <input value={searchTerm} onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            placeholder="ग्राहक का नाम, phone, गाड़ी या नंबर खोजें…" style={S.inp}/>
        </div>

        {/* ── LIST — एक कार्ड = एक ग्राहक ── */}
        {groups.length === 0 ? (
          <div style={{ textAlign:'center', padding:'64px 20px' }}>
            <CheckCircle size={40} color="#22c55e" style={{ marginBottom:12 }}/>
            <p style={{ color:'#f1f5f9', fontWeight:800, fontSize:17, margin:'0 0 6px' }}>सब Clear! 🎉</p>
            <p style={{ color:'#475569', fontSize:13, margin:0 }}>इस filter में कोई pending reminder नहीं है।</p>
          </div>
        ) : (
          <>
            <p style={{ color:'#334155', fontSize:11, marginBottom:10, fontWeight:600 }}>
              {groups.length} ग्राहक · {filtered.length} reminders · पेज {currentPage}/{pages}
            </p>

            {pageGroups.map(g => {
              const open  = openGroup === g.key || g.items.length === 1;
              const multi = g.items.length > 1;
              const crit  = g.worst <= 0;
              return (
                <div key={g.key} style={S.card(crit)}>
                  {/* ग्राहक हेडर */}
                  <div onClick={() => multi && setOpenGroup(open && openGroup === g.key ? null : g.key)}
                    style={{ padding:'12px 15px', display:'flex', alignItems:'center', gap:11, cursor: multi ? 'pointer' : 'default', borderBottom: open ? '1px solid rgba(255,255,255,.05)' : 'none' }}>
                    <div style={{ width:34, height:34, borderRadius:'50%', background:'linear-gradient(135deg,#3b82f6,#1d4ed8)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, flexShrink:0 }}>👤</div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <p style={{ color:'#f1f5f9', fontWeight:800, fontSize:14, margin:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{g.name}</p>
                      <p style={{ color:'#64748b', fontSize:10.5, margin:'2px 0 0' }}>
                        {g.phone ? `📞 ${g.phone}` : 'phone नहीं'}
                        {g.vehicles.length > 0 && ` · ${g.vehicles.join(', ')}`}
                        {g.noRegCount > 0 && ` · ${g.noRegCount} बिना नंबर`}
                      </p>
                    </div>
                    {multi && (
                      <span style={{ background:'rgba(239,68,68,.14)', border:'1px solid rgba(239,68,68,.32)', color:'#fca5a5', fontSize:10.5, fontWeight:800, padding:'3px 9px', borderRadius:20, whiteSpace:'nowrap' }}>
                        {g.items.length} reminders
                      </span>
                    )}
                    {multi && (open ? <ChevronDown size={16} color="#64748b"/> : <ChevronRight size={16} color="#64748b"/>)}
                  </div>

                  {open ? (
                    <div style={{ padding:'10px 13px 13px' }}>
                      {g.items.map((r, i) => <ReminderRow key={r.id} r={r} solo={i === 0}/>)}
                    </div>
                  ) : (
                    <div style={{ padding:'0 15px 12px', display:'flex', gap:7, flexWrap:'wrap' }}>
                      {g.items.map(r => (
                        <span key={r.id} style={{ background:`${(TYPE_META[r.type]||{}).color}1c`, border:`1px solid ${(TYPE_META[r.type]||{}).color}44`, color:'#e2e8f0', fontSize:10.5, fontWeight:700, padding:'3px 9px', borderRadius:20 }}>
                          {r.title}
                          {isRealRegNo(r.regNo) ? ` · ${normKey(r.regNo)}` : ''}
                          {' · '}{r.daysRemaining === null ? 'तारीख़ नहीं' : r.daysRemaining < 0 ? `${Math.abs(r.daysRemaining)}d ऊपर` : `${r.daysRemaining}d`}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {pages > 1 && (
              <div style={{ display:'flex', justifyContent:'center', gap:7, marginTop:16, flexWrap:'wrap' }}>
                <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} style={{ ...S.btn('rgba(255,255,255,.06)'), opacity: currentPage === 1 ? .4 : 1 }}>← पिछला</button>
                <span style={{ color:'#64748b', fontSize:12, alignSelf:'center', fontWeight:700 }}>{currentPage} / {pages}</span>
                <button disabled={currentPage === pages} onClick={() => setCurrentPage(p => p + 1)} style={{ ...S.btn('rgba(255,255,255,.06)'), opacity: currentPage === pages ? .4 : 1 }}>अगला →</button>
              </div>
            )}
          </>
        )}

        {/* ── बंद किए / टाले हुए ── */}
        {parked.length > 0 && (
          <div style={{ marginTop:26 }}>
            <button onClick={() => setShowClosed(v => !v)} style={{ background:'rgba(255,255,255,.04)', border:'1px solid rgba(255,255,255,.1)', borderRadius:12, padding:'10px 15px', color:'#94a3b8', fontSize:12, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:8, width:'100%' }}>
              {showClosed ? <ChevronDown size={14}/> : <ChevronRight size={14}/>}
              बंद किए / टाले हुए reminders ({parked.length})
              <span style={{ color:'#475569', fontSize:10, fontWeight:600, marginLeft:'auto' }}>वापस चालू कर सकते हैं</span>
            </button>
            {showClosed && (
              <div style={{ marginTop:10, display:'grid', gap:7 }}>
                {parked.map(r => (
                  <div key={r.id} style={{ background:'rgba(255,255,255,.02)', border:'1px solid rgba(255,255,255,.06)', borderRadius:12, padding:'10px 13px', display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
                    <div style={{ flex:1, minWidth:170 }}>
                      <p style={{ color:'#cbd5e1', fontSize:12, fontWeight:700, margin:0 }}>{r.customerName} — {r.title}</p>
                      <p style={{ color:'#475569', fontSize:10, margin:'2px 0 0' }}>
                        {r.closed ? '🚫 बंद' : `⏰ ${fmtDate(r.stateInfo?.snoozeUntil)} तक टाला`}
                        {r.stateInfo?.reason ? ` · ${r.stateInfo.reason}` : ''}
                        {` · ${displayRegNo(r.regNo, r.vehicle)}`}
                      </p>
                    </div>
                    <button onClick={() => reopenReminder(r)} style={S.btn('linear-gradient(135deg,#0369a1,#0284c7)')}><RotateCcw size={10}/> वापस चालू</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ══ MODAL: पूरा हुआ ══ */}
      {showDone && activeR && (
        <div style={S.modal} onClick={() => setShowDone(false)}>
          <div style={S.mbox} onClick={e => e.stopPropagation()}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6 }}>
              <h3 style={{ color:'#f1f5f9', fontWeight:800, fontSize:16, margin:0 }}>✅ पूरा हुआ</h3>
              <button onClick={() => setShowDone(false)} style={{ background:'rgba(255,255,255,.06)', border:'none', borderRadius:'50%', width:30, height:30, color:'#94a3b8', cursor:'pointer' }}><X size={15}/></button>
            </div>
            <p style={{ color:'#64748b', fontSize:12, margin:'0 0 16px' }}>
              {activeR.customerName} — {activeR.title}
              {` · ${displayRegNo(activeR.regNo, activeR.vehicle)}`}
            </p>

            <div style={{ display:'grid', gap:11 }}>
              <div>
                <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:5 }}>
                  {activeR.type === 'insurance-renewal' ? 'नई Insurance शुरू होने की तारीख़' : activeR.type === 'payment' ? 'भुगतान मिलने की तारीख़' : activeR.type === 'insurance' ? 'RTO पूरा होने की तारीख़' : 'सर्विस की तारीख़'}
                </label>
                <input type="date" value={doneForm.date} onChange={e => setDoneForm(f => ({ ...f, date:e.target.value }))} style={S.fld}/>
              </div>

              {activeR.type === 'service' && (
                <div>
                  <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:5 }}>KM Reading</label>
                  <input type="number" value={doneForm.km} onChange={e => setDoneForm(f => ({ ...f, km:e.target.value }))} placeholder="जैसे 4200" style={S.fld}/>
                </div>
              )}

              {activeR.type === 'payment' && (
                <div>
                  <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:5 }}>
                    कितना मिला? (बकाया ₹{(activeR.amount || 0).toLocaleString('en-IN')})
                  </label>
                  <input type="number" value={doneForm.amount} onChange={e => setDoneForm(f => ({ ...f, amount:e.target.value }))} style={S.fld}/>
                  <p style={{ color:'#475569', fontSize:10, margin:'5px 0 0' }}>
                    पूरा मिल गया तो पूरी रक़म डालें. कम डालेंगे तो बाक़ी रक़म का reminder चलता रहेगा.
                  </p>
                </div>
              )}

              {activeR.type === 'insurance-renewal' && (
                <p style={{ color:'#fbbf24', fontSize:10.5, background:'rgba(251,191,36,.08)', border:'1px solid rgba(251,191,36,.2)', borderRadius:10, padding:'8px 11px', margin:0 }}>
                  ℹ️ नई तारीख़ से अगले साल का renewal reminder अपने आप बन जाएगा (11 महीने बाद).
                </p>
              )}

              <div>
                <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:5 }}>टिप्पणी (वैकल्पिक)</label>
                <textarea value={doneForm.remarks} onChange={e => setDoneForm(f => ({ ...f, remarks:e.target.value }))} placeholder="कौन से parts लगे, कोई ख़ास बात…" rows={2} style={{ ...S.fld, resize:'vertical' }}/>
              </div>
            </div>

            <p style={{ color:'#4ade80', fontSize:10.5, background:'rgba(34,197,94,.07)', border:'1px solid rgba(34,197,94,.18)', borderRadius:10, padding:'8px 11px', margin:'14px 0 0' }}>
              ✅ सेव करते ही यह reminder बंद हो जाएगा और इसकी phone notification भी दोबारा नहीं आएगी.
            </p>

            <div style={{ display:'flex', gap:9, marginTop:14 }}>
              <button onClick={() => setShowDone(false)} style={{ flex:1, background:'rgba(255,255,255,.04)', border:'1px solid rgba(255,255,255,.09)', borderRadius:13, padding:11, color:'#94a3b8', fontSize:12, fontWeight:700, cursor:'pointer' }}>रद्द करें</button>
              <button onClick={submitDone} style={{ flex:1, background:'linear-gradient(135deg,#059669,#047857)', border:'none', borderRadius:13, padding:11, color:'#fff', fontSize:12, fontWeight:800, cursor:'pointer' }}>✅ सेव करें</button>
            </div>
          </div>
        </div>
      )}

      {/* ══ MODAL: नया reminder (हाथ से) ══ */}
      {showAdd && (
        <div style={S.modal} onClick={() => setShowAdd(false)}>
          <div style={S.mbox} onClick={e => e.stopPropagation()}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6 }}>
              <h3 style={{ color:'#f1f5f9', fontWeight:800, fontSize:16, margin:0 }}>📌 नया Reminder</h3>
              <button onClick={() => setShowAdd(false)} style={{ background:'rgba(255,255,255,.06)', border:'none', borderRadius:'50%', width:30, height:30, color:'#94a3b8', cursor:'pointer' }}><X size={15}/></button>
            </div>
            <p style={{ color:'#64748b', fontSize:11.5, margin:'0 0 15px' }}>
              सर्विस, payment और insurance के reminder अपने आप बनते हैं. यह उन कामों के लिए है जो किसी data से नहीं बनते.
            </p>

            <div style={{ display:'grid', gap:11 }}>
              <div>
                <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:5 }}>क्या करना है? *</label>
                <input value={addForm.title} onChange={e => setAddForm(f => ({ ...f, title:e.target.value }))}
                  placeholder="जैसे — श्री वर्मा को नई Shine दिखानी है" style={S.fld}/>
              </div>

              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:9 }}>
                <div>
                  <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:5 }}>कब तक? *</label>
                  <input type="date" value={addForm.dueDate} onChange={e => setAddForm(f => ({ ...f, dueDate:e.target.value }))} style={S.fld}/>
                </div>
                <div>
                  <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:5 }}>Priority</label>
                  <select value={addForm.priority} onChange={e => setAddForm(f => ({ ...f, priority:e.target.value }))} style={S.fld}>
                    {Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:5 }}>
                  👤 किसे करना है? <span style={{ color:'#475569', fontWeight:600 }}>— इनके सारे phone पर notification जाएगी</span>
                </label>
                <select value={addForm.assignedTo} onChange={e => setAddForm(f => ({ ...f, assignedTo:e.target.value }))} style={S.fld}>
                  <option value="">किसी को नहीं (सबको दिखेगा)</option>
                  <option value={me.staffId || me.id || ''}>मुझे — {me.name || 'मैं'}</option>
                  {staff.filter(x => String(x._id || x.staffId || x.id) !== String(me.staffId || me.id)).map(x => (
                    <option key={x._id || x.id} value={String(x._id || x.staffId || x.id)}>{x.name}{x.position ? ` (${x.position})` : ''}</option>
                  ))}
                </select>
              </div>

              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:9 }}>
                <div>
                  <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:5 }}>ग्राहक का नाम</label>
                  <input value={addForm.customerName} onChange={e => setAddForm(f => ({ ...f, customerName:e.target.value }))} placeholder="वैकल्पिक" style={S.fld}/>
                </div>
                <div>
                  <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:5 }}>Phone</label>
                  <input value={addForm.phone} onChange={e => setAddForm(f => ({ ...f, phone:e.target.value }))} placeholder="वैकल्पिक" style={S.fld}/>
                </div>
              </div>

              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:9 }}>
                <div>
                  <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:5 }}>गाड़ी</label>
                  <input value={addForm.vehicle} onChange={e => setAddForm(f => ({ ...f, vehicle:e.target.value }))} placeholder="वैकल्पिक" style={S.fld}/>
                </div>
                <div>
                  <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:5 }}>गाड़ी नंबर</label>
                  <input value={addForm.regNo} onChange={e => setAddForm(f => ({ ...f, regNo:e.target.value.toUpperCase() }))} placeholder="वैकल्पिक" style={S.fld}/>
                </div>
              </div>

              <div>
                <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:5 }}>टिप्पणी</label>
                <textarea value={addForm.notes} onChange={e => setAddForm(f => ({ ...f, notes:e.target.value }))} rows={2} placeholder="कोई ख़ास बात…" style={{ ...S.fld, resize:'vertical' }}/>
              </div>
            </div>

            <p style={{ color:'#7dd3fc', fontSize:10.5, background:'rgba(56,189,248,.07)', border:'1px solid rgba(56,189,248,.2)', borderRadius:10, padding:'8px 11px', margin:'14px 0 0' }}>
              🔔 Notification अपने आप जाएगी: {NOTIFY_LADDER.filter(d => d > 0).map(d => `${d} दिन पहले`).join(' → ')} → due के दिन → overdue
            </p>

            <div style={{ display:'flex', gap:9, marginTop:14 }}>
              <button onClick={() => setShowAdd(false)} style={{ flex:1, background:'rgba(255,255,255,.04)', border:'1px solid rgba(255,255,255,.09)', borderRadius:13, padding:11, color:'#94a3b8', fontSize:12, fontWeight:700, cursor:'pointer' }}>रद्द करें</button>
              <button onClick={addManual} style={{ flex:1, background:'linear-gradient(135deg,#DC0000,#991b1b)', border:'none', borderRadius:13, padding:11, color:'#fff', fontSize:12, fontWeight:800, cursor:'pointer' }}>जोड़ें</button>
            </div>
          </div>
        </div>
      )}

      {/* ══ MODAL: Call log ══ */}
      {showFU && activeR && (
        <div style={S.modal} onClick={() => setShowFU(false)}>
          <div style={S.mbox} onClick={e => e.stopPropagation()}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6 }}>
              <h3 style={{ color:'#f1f5f9', fontWeight:800, fontSize:16, margin:0 }}>📞 Call Log</h3>
              <button onClick={() => setShowFU(false)} style={{ background:'rgba(255,255,255,.06)', border:'none', borderRadius:'50%', width:30, height:30, color:'#94a3b8', cursor:'pointer' }}><X size={15}/></button>
            </div>
            <p style={{ color:'#64748b', fontSize:12, margin:'0 0 16px' }}>{activeR.customerName} — {activeR.title}</p>

            <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:7 }}>क्या हुआ?</label>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(120px,1fr))', gap:7, marginBottom:13 }}>
              {CALL_STATUS.map(c => (
                <button key={c.value} onClick={() => setFuForm(f => ({ ...f, status:c.value }))} style={{
                  background: fuForm.status === c.value ? c.color : 'rgba(255,255,255,.04)',
                  border:`1px solid ${fuForm.status === c.value ? c.color : 'rgba(255,255,255,.1)'}`,
                  color:'#fff', borderRadius:11, padding:'9px 8px', fontSize:11, fontWeight:700, cursor:'pointer',
                }}>{c.label}</button>
              ))}
            </div>

            <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:5 }}>नोट</label>
            <textarea value={fuForm.note} onChange={e => setFuForm(f => ({ ...f, note:e.target.value }))} rows={2} placeholder="ग्राहक ने क्या कहा…" style={{ ...S.fld, resize:'vertical', marginBottom:11 }}/>

            <label style={{ color:'#94a3b8', fontSize:11, fontWeight:700, display:'block', marginBottom:5 }}>अगली call कब? (वैकल्पिक)</label>
            <input type="date" value={fuForm.nextCallDate} onChange={e => setFuForm(f => ({ ...f, nextCallDate:e.target.value }))} style={S.fld}/>
            <p style={{ color:'#475569', fontSize:10, margin:'5px 0 0' }}>
              तारीख़ डालेंगे तो तब तक इस reminder की notification नहीं आएगी.
            </p>

            <div style={{ display:'flex', gap:9, marginTop:14 }}>
              <button onClick={() => setShowFU(false)} style={{ flex:1, background:'rgba(255,255,255,.04)', border:'1px solid rgba(255,255,255,.09)', borderRadius:13, padding:11, color:'#94a3b8', fontSize:12, fontWeight:700, cursor:'pointer' }}>रद्द करें</button>
              <button onClick={submitFollowUp} style={{ flex:1, background:'linear-gradient(135deg,#7c3aed,#6d28d9)', border:'none', borderRadius:13, padding:11, color:'#fff', fontSize:12, fontWeight:800, cursor:'pointer' }}>सेव करें</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
