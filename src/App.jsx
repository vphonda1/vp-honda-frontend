// ════════════════════════════════════════════════════════════════════════════
// src/App.jsx — VP Honda Dealership app का मुख्य Router
// ════════════════════════════════════════════════════════════════════════════
// ⚠️ यह file पहले गलती से **Vishesh Finance ERP** वाली आ गई थी (56 ऐसे पन्ने
// माँगती थी जो इस app में हैं ही नहीं — ApplicationFormPage, VideoKycPage…).
// साथ ही main.jsx `./app.jsx` (छोटा a) माँगता था जो repo में था ही नहीं.
// नतीजा: Vercel पर हर नया build fail हो रहा था — इसीलिए नया Update /
// Install वाला संदेश आना बंद था और reminder/notification का नया code
// कभी live ही नहीं हुआ.
//
// अब यह VP Honda की अपनी router file है. सारे पन्ने वही हैं जो
// src/pages में मौजूद हैं — कोई नया पन्ना नहीं जोड़ा, कोई पुराना नहीं हटाया.
//
// यहाँ क्या-क्या होता है:
//   • Login — LoginPage खुद पुराना session जाँचकर onLogin बुलाता है
//   • हर पन्ना lazy-load (पहली बार app जल्दी खुले)
//   • एक पन्ना crash हो तो सिर्फ़ वही रुके (ErrorBoundary)
//   • Notification पर click → बिना reload सही पन्ना (NotificationNavigator)
//   • Login के बाद यह device push-notification के लिए दर्ज (ensurePushSubscription)
// ════════════════════════════════════════════════════════════════════════════

import { useState, useEffect, useCallback, lazy as reactLazy, Suspense } from 'react';

// 🆕 नए deploy के बाद पुराना खुला app पुरानी file (chunk) माँगता है → "Failed to fetch dynamically
//    imported module" crash. ऐसा होने पर एक बार अपने-आप page reload (नया version आ जाता है).
//    20 सेकंड में दोबारा हो तो reload नहीं — असली गड़बड़ी (internet बंद) error screen पर दिखे.
const CHUNK_ERR = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk|Unable to preload CSS/i;
let going = false;                                    // reload लग चुका है, बस पन्ना बदलने वाला है
function reloadOnceForNewVersion() {
  if (going) return true;
  try {
    const last = Number(sessionStorage.getItem('vpChunkReload') || 0);
    if (Date.now() - last < 20000) return false;
    sessionStorage.setItem('vpChunkReload', String(Date.now()));
  } catch { /* storage बंद हो तब भी एक बार reload */ }
  going = true; setTimeout(() => { going = false; }, 12000);
  // फ़ोन के cache में ख़राब (पुरानी/HTML) file बैठी हो सकती है — उसे मिटाकर ताज़ा लाओ
  const go = () => window.location.reload();
  try {
    if (window.caches?.keys) {
      caches.keys().then(ks => Promise.all(ks.filter(k => k.includes('static')).map(k => caches.delete(k)))).then(go, go);
      setTimeout(go, 2500);                         // cache धीमा हो तब भी reload हो
      return true;
    }
  } catch { /* नीचे सीधा reload */ }
  go();
  return true;
}
// 🆕 नया version आते समय Vite की preload वाली गड़बड़ी हम रोक देते हैं (नीचे preloadError), तब पन्ने की जगह 'कुछ नहीं' मिलता था और
//    React "reading 'default'" कहकर टूट जाता था. अब reload होने तक चुपचाप रुकता है.
const lazy = (factory) => reactLazy(() => factory().then(m => m || new Promise(() => {})).catch((err) => {
  if (CHUNK_ERR.test(String(err?.message || err)) && reloadOnceForNewVersion()) return new Promise(() => {});   // reload होने तक रुको
  throw err;
}));
if (typeof window !== 'undefined') {
  // 🆕 पहले यहाँ गड़बड़ी दबा दी जाती थी, तब अधूरा पन्ना "reading 'default'" कहकर टूटता था. अब import साफ़ मना करता है और ऊपर वाला रुककर reload होने देता है
  window.addEventListener('vite:preloadError', () => { reloadOnceForNewVersion(); });
}
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';

import Navbar from './components/Navbar';
import SmartFAB from './components/SmartFAB';
import UniversalSearch from './components/UniversalSearch';
import SideDock from './components/SideDock';   // 🆕
import NotifyAsk from './components/NotifyAsk';   // 🆕 🔔 फ़ोन में सूचना बंद हो तो ऊपर पट्टी
import AppLock from './components/AppLock';     // 🆕 🔒 फिंगरप्रिंट का ताला, OTP के 6 घंटे
import BottomNav from './components/BottomNav';
import ErrorBoundary from './components/ErrorBoundary';
import LoginPage, { doLogout } from './pages/LoginPage';
import Dashboard from './pages/Dashboard';

import { ensurePushSubscription } from './utils/pushSubscribe';
import { scheduleRemindersNow } from './registerSW';
import { checkSession } from './utils/authClient';   // 🆕 🔐
import { wrongRole, getAssistSession } from './utils/assistantSession';
import { usePerms } from './utils/perms';         // 🆕 🔐 किसको क्या दिखे
import { justMoved } from './utils/rightHome';      // 🆕 🏠

// ── बाक़ी सारे पन्ने — सिर्फ़ खोलने पर download होते हैं ─────────────────────
const VehDashboard               = lazy(() => import('./pages/VehDashboard'));
const CustomerManagement         = lazy(() => import('./pages/CustomerManagement'));
const CustomerServiceProfile     = lazy(() => import('./pages/CustomerServiceProfile'));
const RemindersPage              = lazy(() => import('./pages/RemindersPage'));
const JobCardPage                = lazy(() => import('./pages/JobCardPage'));
const PartsManagement            = lazy(() => import('./pages/PartsManagement'));
const PickupDropTracker          = lazy(() => import('./pages/PickupDropTracker'));
const CalendarView               = lazy(() => import('./pages/CalendarView'));
const VisitorCounter             = lazy(() => import('./pages/VisitorCounter'));
const PaymentTracker             = lazy(() => import('./pages/PaymentTracker'));
const ReceivedPaymentPage        = lazy(() => import('./pages/ReceivedPaymentPage'));
const InvoiceManagementDashboard = lazy(() => import('./pages/InvoiceManagementDashboard'));
const InvoiceDetailsPage         = lazy(() => import('./pages/InvoiceDetailsPage'));
const QuotationPage              = lazy(() => import('./pages/QuotationPage'));
const PriceListPage              = lazy(() => import('./pages/PriceListPage'));
const DocumentVault              = lazy(() => import('./pages/DocumentVault'));
const StaffManagementPage        = lazy(() => import('./pages/StaffManagementPage'));
const SalaryKhataPage            = lazy(() => import('./pages/SalaryKhataPage'));        // 🆕 सरल सैलरी खाता
const AttendanceDashboardPage    = lazy(() => import('./pages/AttendanceDashboardPage')); // 🆕 हाज़िरी डैशबोर्ड
const RtoPage                    = lazy(() => import('./pages/RtoPage'));                // 🆕 🚗 RTO बाक़ी
const TeamChat                   = lazy(() => import('./pages/TeamChat'));
const MeetingRoom                = lazy(() => import('./pages/MeetingRoom'));            // 🆕 🎥
const BirthdayPage               = lazy(() => import('./pages/BirthdayPage'));           // 🆕 🎂
const EwPage                     = lazy(() => import('./pages/EwPage'));                   // 🆕 🛡️ EW: कौन सी policy किसकी
const GstPage                    = lazy(() => import('./pages/GstPage'));                  // 🆕 🧾 GST, हर 3 महीने
const ItrPage                    = lazy(() => import('./pages/ItrPage'));                  // 🆕 📘 ITR, साल में एक बार
const BillsPage                  = lazy(() => import('./pages/BillsPage'));                // 🆕 📸 ख़रीद और ख़र्च के पक्के बिल
const CaReportPage               = lazy(() => import('./pages/CaReportPage'));             // पुराना पता → GST या ITR का पेज
const SuranaPage                 = lazy(() => import('./pages/SuranaPage'));               // 🆕 🤝 सुराना का Statement ↔ अपना Ledger
const DataImportCenter           = lazy(() => import('./pages/DataImportCenter'));   // 🆕 एक जगह से सारे Excel import
const ReportsPage                = lazy(() => import('./pages/ReportsPage'));   // 🆕 🩺 क्या ख़राबी है + ⚙️ सारी सेटिंग्स + 🧰 औज़ार
// ❓ मदद पन्ना — गाइड और सवाल-जवाब (helpKnowledge.js भी इसी chunk में)
const HelpSupportPage            = lazy(() => import('./pages/HelpSupportPage'));
const GatePassPage               = lazy(() => import('./pages/GatePassPage'));      // 🆕 🚪
const ProfitPage = lazy(() => import('./pages/ProfitPage'));      // 🆕 💹 असली मुनाफ़ा
const OwnerBookPage = lazy(() => import('./pages/OwnerBookPage'));      // 🆕 💼 तीनों धंधे, लोन, पेंशन
const DayFormPage                = lazy(() => import('./pages/DayFormPage'));      // 🆕 📋 आज का काम, ख़ाली फ़ॉर्म
const SaleFormPage               = lazy(() => import('./pages/SaleFormPage'));      // 🆕 🏍️ नई बिक्री का फ़ॉर्म
const StockFormPage              = lazy(() => import('./pages/StockFormPage'));     // 🆕 🔩 Parts / 🎁 Accessories का फ़ॉर्म
const ServiceFormPage            = lazy(() => import('./pages/ServiceFormPage'));   // 🆕 🔧 सर्विस का फ़ॉर्म
const PdfImportPill              = lazy(() => import('./components/PdfImportPill'));   // 🆕 🧾 PDF import की पट्टी (सिर्फ़ import चलने पर load)
const CustAppPage                = lazy(() => import('./pages/CustAppPage'));   // 🆕 📱 ग्राहक ऐप के संदेश
const DemandFormPage             = lazy(() => import('./pages/DemandFormPage'));  // 🆕 📝 ग्राहक को कौन सा part चाहिए
const VisitFormPage              = lazy(() => import('./pages/VisitFormPage'));   // 🆕 👁️ showroom में आए लोग
const LeavePage                  = lazy(() => import('./pages/LeavePage'));   // 🆕 🌴 छुट्टी
const AttGate                    = lazy(() => import('./components/StaffMonth').then(m => ({ default: m.AttGate })));   // 🆕 🔒 कल का काम भरे बिना हाज़िरी का पेज नहीं
const SopPage                    = lazy(() => import('./pages/SopPage'));   // 🆕 SOP व दैनिक रिपोर्ट
// 🏍️ नई गाड़ियों का स्टॉक — Challan Excel से; बिकी गाड़ी अपने-आप हटती है
const VehicleStockPage           = lazy(() => import('./pages/VehicleStockPage'));
// 📋 ऐप खुलते ही पॉप-अप — स्टाफ़: हाज़िरी → आज का काम → फ़ीडबैक · मालिक: आज का हाल
const DailyBrief                 = lazy(() => import('./components/DailyBrief'));

// ── session पढ़ना (LoginPage वाले ही नियम) ──────────────────────────────────
// पहले ही पढ़ लेते हैं ताकि app खुलते ही एक झलक login पन्ने की न दिखे.
function readSavedUser() {
  try {
    const raw = localStorage.getItem('vpSession');
    if (!raw) return null;
    const u = JSON.parse(raw);
    if (!u || !u.role || wrongRole(u.role)) return null;
    const till = getAssistSession()?.otpUntil;      // 🆕 ⏳ OTP के 6 घंटे ऐप बंद रहते पूरे हो गए → सीधे login पन्ना, अंदर की झलक नहीं
    if (till && till <= Date.now()) { sessionStorage.setItem('vpLoginMsg', '🔐 सुरक्षा के लिए दोबारा OTP से लॉगिन करें — पिछले OTP का समय पूरा हो गया'); doLogout(); return null; }
    if (u.role === 'admin') return u;
    if (u.role === 'staff') {
      // staff तभी, जब वह staff list में अब भी मौजूद हो (LoginPage भी यही जाँचता है)
      const list = JSON.parse(localStorage.getItem('staffData') || '[]');
      if (!Array.isArray(list) || !list.length) return u;   // list अभी आई ही नहीं — LoginPage फिर जाँच लेगा
      return list.some(s => String(s.id) === String(u.staffId)) ? u : null;
    }
    return null;
  } catch { return null; }
}

// ── पन्ना लोड होते समय छोटा सा इंतज़ार ───────────────────────────────────────
function PageLoader() {
  return (
    <div style={{
      minHeight: '60vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', gap: 14,
    }}>
      <img src="/logo.png" alt="VP Honda" width={60} height={60}
        style={{ width: 60, height: 60, objectFit: 'contain', animation: 'vpLoad 1.3s ease-in-out infinite' }} />
      <span style={{ color: '#64748b', fontSize: 12, fontWeight: 700 }}>खुल रहा है…</span>
      <style>{`@keyframes vpLoad{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.55;transform:scale(.92)}}`}</style>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// 📋 रोज़ का पॉप-अप कब खुले — यहाँ सिर्फ़ localStorage देखते हैं (कोई network नहीं),
// पॉप-अप का भारी हिस्सा (DailyBrief) तभी download होता है जब सच में खुलना हो.
//   • मालिक: दिन में पहली बार ऐप खुलने पर
//   • स्टाफ़: दिन में पहली बार, और जब तक हाज़िरी न लगे — हर बार ऐप खोलने पर
//   • मेनू का "📋 आज का काम" (?brief=1) — कभी भी
// ════════════════════════════════════════════════════════════════════════════
function briefDue(user) {
  try {
    const s = JSON.parse(localStorage.getItem('vpBrief') || 'null');
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const uid = String(user?.staffId || user?.id || '');
    if (!s || s.uid !== uid || s.date !== today) return true;
    return user?.role === 'staff' && !s.att;
  } catch { return true; }
}

function BriefGate({ user }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const asked = new URLSearchParams(location.search).get('brief') === '1';

  useEffect(() => { if (asked) setOpen(true); }, [asked]);
  useEffect(() => {
    // पहले पन्ना खुल जाए, फिर पॉप-अप (ऐप धीमा न लगे)
    const t = setTimeout(() => { if (briefDue(user)) setOpen(true); }, 1500);
    return () => clearTimeout(t);
  }, [user]);

  if (!open) return null;
  const close = () => {
    setOpen(false);
    if (asked) navigate(location.pathname, { replace: true });   // ?brief=1 हटाओ
  };
  return (
    <Suspense fallback={null}>
      <DailyBrief user={user} onClose={close} />
    </Suspense>
  );
}

// ── सिर्फ़ admin के पन्ने ────────────────────────────────────────────────────
function AdminOnly({ user, children }) {
  if (user?.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return children;
}

// ── 🆕 🔐 जो हिस्सा मालिक ने नहीं दिया, वह पन्ना नहीं खुलता (data का असली ताला सर्वर पर है) ──
function PermGate({ children }) {
  const loc = useLocation(), ok = usePerms(), nav = useNavigate();
  if (ok(loc.pathname + loc.search)) return children;
  return (
    <div style={{ minHeight: '70vh', display: 'grid', placeItems: 'center', padding: 20, background: '#f1f5f9' }}>
      <section style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 24, textAlign: 'center', maxWidth: 420, color: '#0f172a' }}>
        <div style={{ fontSize: 40 }}>🔒</div><b style={{ fontSize: 18 }}>यह पेज आपके काम में नहीं है</b>
        <p style={{ color: '#64748b', margin: '8px 0 14px', lineHeight: 1.5 }}>चाहिए तो मालिक से कहें। वे सेटिंग्स → "किसको क्या दिखे" में चालू कर सकते हैं।</p>
        <button type="button" onClick={() => nav('/dashboard')} style={{ background: '#0f172a', color: '#fff', border: 0, borderRadius: 10, padding: '12px 18px', fontWeight: 800, cursor: 'pointer' }}>🏠 होम पर जाएँ</button>
      </section>
    </div>
  );
}

// ── पन्ना बदलते ही ErrorBoundary नया — एक पन्ने का crash दूसरे पर न दिखे ────
function PageBoundary({ children }) {
  const location = useLocation();
  return <ErrorBoundary key={location.pathname}>{children}</ErrorBoundary>;
}

// ════════════════════════════════════════════════════════════════════════════
// 🔔 Notification click → सही पन्ना, बिना reload
// ════════════════════════════════════════════════════════════════════════════
// दो रास्ते हैं, दोनों यहीं संभलते हैं:
//   1. App खुला हो → Service Worker `postMessage({type:'NAVIGATE', url})` भेजता है
//   2. App बंद हो  → SW "/#nav=/reminders?rid=…" खोलता है, registerSW उसे
//      पढ़कर 'vp-navigate' event भेजता है (और sessionStorage में भी रख देता है,
//      ताकि login होने तक इंतज़ार करना पड़े तो भी जगह याद रहे)
// यह Router के **अंदर** होना ज़रूरी है, तभी useNavigate काम करता है.
// 🆕 OTP वाली notification ("…?otp=1") पन्ना नहीं बदलती — ऊपर OTP का डिब्बा खुलता है
const OtpPeek = lazy(() => import('./components/OtpPeek'));

function NotificationNavigator() {
  const navigate = useNavigate();
  const [otp, setOtp] = useState(0);

  useEffect(() => {
    const go = (url) => {
      if (typeof url !== 'string' || !url.startsWith('/')) return;
      try { sessionStorage.removeItem('vp_pending_nav'); } catch {}
      if (/[?&]otp=1\b/.test(url)) { setOtp(Date.now()); return; }
      navigate(url);
    };

    // login से पहले notification से app खुला था — वह जगह अब खोलो
    try {
      const pending = sessionStorage.getItem('vp_pending_nav');
      if (pending) setTimeout(() => go(pending), 0);
    } catch {}

    const onNav = (e) => go(e.detail);
    const onSwMsg = (e) => {
      if (e.data?.type === 'NAVIGATE') go(e.data.url);
    };

    const onOtp = () => setOtp(x => x || Date.now());        // ऐप खुलते समय स्टाफ़ का OTP रुका मिला
    window.addEventListener('vp-otp', onOtp);
    window.addEventListener('vp-navigate', onNav);
    navigator.serviceWorker?.addEventListener?.('message', onSwMsg);
    return () => {
      window.removeEventListener('vp-otp', onOtp);
      window.removeEventListener('vp-navigate', onNav);
      navigator.serviceWorker?.removeEventListener?.('message', onSwMsg);
    };
  }, [navigate]);

  return otp ? <Suspense fallback={null}><OtpPeek key={otp} onClose={() => setOtp(0)} onStaff={() => { setOtp(0); navigate('/staff-management'); }} /></Suspense> : null;
}

// ════════════════════════════════════════════════════════════════════════════

/** 🆕 पुराने link से यहाँ लाए गए: क्या करना है */
const Moved = ({ close }) => <div role="status" style={{ background: '#fffbeb', borderBottom: '2px solid #f59e0b', color: '#0f172a', padding: '12px 14px', fontSize: 14.5, lineHeight: 1.55 }}><b>✅ अब आप सही ऐप पर हैं।</b> पहले आप एक पुराने link पर थे, जहाँ नई चीज़ें नहीं आतीं। एक बार login करें, रिमाइंडर पेज पर 🔔 चालू करें, और फ़ोन के पुराने VP Honda icon को हटाकर Chrome के ⋮ से "Add to Home screen" करें। <button type="button" onClick={close} style={{ background: '#0f172a', color: '#fff', border: 'none', borderRadius: 8, padding: '6px 12px', fontWeight: 800, marginLeft: 6 }}>ठीक है</button></div>;

export default function App() {
  const [user, setUser] = useState(readSavedUser);
  const [moved, setMoved] = useState(justMoved);        // 🆕 पुराने link से आए

  const handleLogin = useCallback((userObj) => {
    if (!userObj) return;
    setUser(userObj);
  }, []);

  const handleLogout = useCallback(() => {
    try { doLogout(); } catch {}
    setUser(null);
  }, []);

  // ── login होते ही: यह device push-notification के लिए दर्ज करो ──────────
  // permission पहले से मिली हो तो चुपचाप दर्ज होता है, नहीं मिली हो तो कुछ
  // नहीं पूछता (permission का बटन Reminders पन्ने पर है). यह न हो तो
  // नया phone / नया install कभी server पर दर्ज नहीं होता और उस पर
  // app बंद होने पर एक भी reminder notification नहीं आती.
  useEffect(() => {
    if (!user) return;
    let on = true, asking = false, last = 0;
    // 🆕 🔐 यह login अब भी ठीक है? (password बदला / कर्मचारी निकला / पुराना login)
    const verify = async () => {
      if (!on || asking || Date.now() - last < 15000) return;
      asking = true; last = Date.now();
      const out = await checkSession();
      asking = false;
      if (out && on) {
        try { sessionStorage.setItem('vpLoginMsg', out !== 'out' ? out : 'सुरक्षा के लिए दोबारा login करें। स्टाफ़ पहली बार: username में अपना मोबाइल नंबर और password में पुराना PIN लिखें।'); } catch {}
        handleLogout();
      }
    };
    const t = setTimeout(async () => {                       // ऐप खुलने पर एक बार
      let r = await ensurePushSubscription(false).catch(() => ({ ok: false }));
      if (!r.ok && window.Notification?.permission === 'granted') { await new Promise(z => setTimeout(z, 20000)); if (on) r = await ensurePushSubscription(false).catch(() => ({ ok: false })); }      // 🆕 सर्वर जाग रहा हो तो एक बार और
      if (on) window.dispatchEvent(new CustomEvent('vp-push', { detail: r }));
    }, 2500);
    const t2 = setTimeout(verify, 2600);                     // 🆕 ऊपर वाले का इंतज़ार किए बिना
    window.addEventListener('vp-401', verify);               // सर्वर ने कहा "पहले login करें"
    const over = e => {                                      // 🆕 ⏳ OTP के 6 घंटे पूरे → login पन्ना, वजह के साथ
      if (!on) return;
      try { sessionStorage.setItem('vpLoginMsg', `🔐 ${e.detail || 'OTP का समय पूरा हो गया'}`); } catch {}
      handleLogout();
    };
    window.addEventListener('vp-otp-over', over);
    return () => { on = false; clearTimeout(t); clearTimeout(t2); window.removeEventListener('vp-401', verify); window.removeEventListener('vp-otp-over', over); };
  }, [user, handleLogout]);

  // 🆕 🧾 PDF import शुरू हुआ → हर पेज पर छोटी पट्टी (पहले से load नहीं — app हल्का रहे)
  const [pdfJob, setPdfJob] = useState(false);
  useEffect(() => { const f = () => setPdfJob(true); window.addEventListener('vp-pdf-job', f); return () => window.removeEventListener('vp-pdf-job', f); }, []);

  // ── login होते ही reminder scheduling (registerSW खुद 4 घंटे की रोक रखता है) ─
  useEffect(() => {
    if (!user) return;
    const t = setTimeout(() => { scheduleRemindersNow().catch(() => {}); }, 6000);
    return () => clearTimeout(t);
  }, [user]);

  // ── login नहीं है → सिर्फ़ login पन्ना (URL जस का तस रहता है, ताकि login के
  //    बाद notification वाला पन्ना ही खुले) ─────────────────────────────────
  if (!user) {
    return (
      <ErrorBoundary>
        {moved && <Moved close={() => setMoved(false)} />}
        <LoginPage onLogin={handleLogin} />
      </ErrorBoundary>
    );
  }

  return (
    <BrowserRouter>
      <AppLock user={user} onLogout={handleLogout} />      {/* 🆕 🔒 सबसे पहले, ताकि ताले के नीचे कुछ न झलके */}
      <NotificationNavigator />
      <div className="min-h-screen bg-gray-50">
        <Navbar user={user} onLogout={handleLogout} />
        {moved && <Moved close={() => setMoved(false)} />}
        <NotifyAsk user={user} />
        <UniversalSearch />
        <SideDock user={user} />      {/* 🆕 दाईं तरफ़: 📝 फ़ॉर्म + ✨ कुछ भी मदद — हर पेज पर */}

        <PageBoundary>
          <Suspense fallback={<PageLoader />}><PermGate>
            <Routes>
              {/* घर */}
              <Route path="/"              element={<Navigate to="/dashboard" replace />} />
              <Route path="/login"         element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard"     element={<Dashboard user={user} />} />
              <Route path="/veh-dashboard" element={<VehDashboard />} />
              <Route path="/vehicle-stock" element={<VehicleStockPage user={user} />} />

              {/* पुराने dashboard के पते — अब सब एक ही Dashboard में हैं */}
              <Route path="/vph-dashboard"          element={<Navigate to="/dashboard" replace />} />
              <Route path="/comprehensivedashboard" element={<Navigate to="/dashboard" replace />} />
              <Route path="/business-intelligence"  element={<Navigate to="/dashboard?open=sales" replace />} />
              <Route path="/manager"                element={<Navigate to="/dashboard" replace />} />

              {/* ग्राहक */}
              <Route path="/customers"                    element={<CustomerManagement user={user} />} />
              <Route path="/customer-hub" element={<Navigate to="/customers" replace />} />      {/* 🆕 रिमाइंडर, जन्मदिन और इतिहास अब Reminders, Calendar और ग्राहक के पन्ने में */}
              <Route path="/new-customers" element={<Navigate to="/customers?tab=outside" replace />} />      {/* 🆕 ये तीनों एक हो गए: ग्राहक → "बाहर की गाड़ियाँ" */}
              <Route path="/service-customers" element={<Navigate to="/customers?tab=outside" replace />} />
              <Route path="/add-service-customer" element={<Navigate to="/customers?tab=outside" replace />} />
              <Route path="/customer-data-manager" element={<Navigate to="/customers?tab=customers" replace />} />      {/* 🆕 सर्विस की तारीख़ें अब ग्राहक के पन्ने पर */}
              <Route path="/customer-profile/:customerId" element={<CustomerServiceProfile />} />
              <Route path="/customer-service-profile/:customerId" element={<CustomerServiceProfile />} />
              <Route path="/customer-dashboard" element={<Navigate to="/dashboard" replace />} />

              {/* रिमाइंडर व अलर्ट */}
              <Route path="/reminders" element={<RemindersPage user={user} />} />

              {/* सेवा व वर्कशॉप */}
              <Route path="/job-cards"   element={<JobCardPage />} />
              <Route path="/parts"       element={<PartsManagement user={user} />} />
              <Route path="/pickup-drop" element={<PickupDropTracker />} />
              <Route path="/calendar"    element={<CalendarView />} />
              <Route path="/visitors"    element={<VisitorCounter />} />

              {/* पैसा */}
              <Route path="/payments"           element={<PaymentTracker />} />
              <Route path="/received-payments"  element={<ReceivedPaymentPage />} />
              <Route path="/invoice-management" element={<InvoiceManagementDashboard />} />
              <Route path="/invoice/:invoiceNo" element={<InvoiceDetailsPage user={user} />} />
              <Route path="/invoice-entry" element={<Navigate to="/service-form" replace />} />
              <Route path="/quotation"          element={<QuotationPage user={user} />} />
              {/* 🏷️ Honda Price List — Excel की Rate List sheet से import */}
              <Route path="/price-list"         element={<PriceListPage user={user} />} />
              <Route path="/rate-list"          element={<Navigate to="/price-list" replace />} />

              {/* दस्तावेज़ */}
              <Route path="/documents"  element={<DocumentVault />} />
              <Route path="/pdf-import" element={<Navigate to="/data-import" replace />} />

              {/* स्टाफ़ */}
              <Route path="/staff-management"  element={<AttGate on={user?.role === 'staff'}><StaffManagementPage /></AttGate>} />
              <Route path="/profit" element={<AdminOnly user={user}><ProfitPage /></AdminOnly>} />   {/* 🆕 💹 */}
              <Route path="/my-business" element={<AdminOnly user={user}><OwnerBookPage /></AdminOnly>} />   {/* 🆕 💼 */}
              <Route path="/salary-management" element={<AdminOnly user={user}><SalaryKhataPage /></AdminOnly>} />   {/* 🆕 सरल खाता */}
              <Route path="/attendance-dashboard" element={<AdminOnly user={user}><AttendanceDashboardPage /></AdminOnly>} />   {/* 🆕 हाज़िरी डैशबोर्ड */}
              <Route path="/salary-management/old" element={<Navigate to="/salary-management" replace />} />   {/* 🆕 एक ही सैलरी पेज */}
              <Route path="/rto" element={<RtoPage user={user} />} />   {/* 🆕 🚗 RTO बाक़ी */}

              {/* बातचीत */}
              <Route path="/chat"    element={<TeamChat />} />
              <Route path="/meeting" element={<MeetingRoom />} />
              <Route path="/birthdays" element={<BirthdayPage />} />
              <Route path="/cust-app"  element={<CustAppPage user={user} />} />   {/* 🆕 📱 ग्राहक ऐप: बातें, code, कौन जुड़ा, सूचना, सेटिंग */}
              <Route path="/visit-form" element={<VisitFormPage user={user} />} />   {/* 🆕 👁️ showroom में आए लोग */}
              <Route path="/ew"        element={<EwPage />} />   {/* 🆕 🛡️ Extended Warranty */}

              {/* रिपोर्ट व प्रबंधन — सिर्फ़ admin */}
              <Route path="/gst"             element={<AdminOnly user={user}><GstPage /></AdminOnly>} />   {/* 🆕 🧾 GST */}
              <Route path="/itr"             element={<AdminOnly user={user}><ItrPage /></AdminOnly>} />   {/* 🆕 📘 ITR */}
              <Route path="/bills"           element={<AdminOnly user={user}><BillsPage /></AdminOnly>} />   {/* 🆕 📸 पक्के बिल */}
              <Route path="/ca-report"       element={<AdminOnly user={user}><CaReportPage /></AdminOnly>} />   {/* पुराना पता */}
              <Route path="/surana"          element={<AdminOnly user={user}><SuranaPage /></AdminOnly>} />   {/* 🆕 🤝 सुराना मिलान */}
              <Route path="/reports"         element={<AdminOnly user={user}><ReportsPage user={user} /></AdminOnly>} />
              <Route path="/settings"        element={<Navigate to="/reports?tab=set" replace />} />
              <Route path="/data-management" element={<Navigate to="/reports?tab=tools" replace />} />
              <Route path="/data-import"     element={<DataImportCenter user={user} />} />   {/* मालिक: सब; staff: बिल PDF + Parts */}
              <Route path="/admin"           element={<Navigate to="/reports?tab=tools" replace />} />
              <Route path="/admin-panel"     element={<Navigate to="/reports?tab=tools" replace />} />
              <Route path="/diagnostic"      element={<Navigate to="/reports" replace />} />

              {/* ❓ मदद और गाइड — सबके लिए */}
              <Route path="/help" element={<HelpSupportPage user={user} />} />
              <Route path="/sale-form"    element={<SaleFormPage user={user} />} />      {/* दाईं तरफ़ के 📝 बटन से भी */}
              <Route path="/day-form"     element={<DayFormPage key="day" user={user} />} />   {/* 🆕 📋 आज का काम */}
              <Route path="/gate-pass"    element={<GatePassPage />} />
              <Route path="/blank-forms"  element={<DayFormPage key="blank" user={user} kind="blank" />} />
              <Route path="/service-form" element={<ServiceFormPage user={user} />} />
              <Route path="/demand-form"    element={<DemandFormPage user={user} />} />   {/* 🆕 📝 Part की डिमांड */}
              <Route path="/parts-form"     element={<StockFormPage key="parts" user={user} kind="parts" />} />
              <Route path="/accessory-form" element={<StockFormPage key="acc" user={user} kind="acc" />} />
              <Route path="/leave" element={<LeavePage user={user} />} />   {/* 🆕 🌴 छुट्टी — आवेदन, मंज़ूरी, रिकॉर्ड */}
              <Route path="/sop" element={<SopPage user={user} />} />   {/* 🆕 SOP v1.2 — staff: रिपोर्ट; मालिक: टीम का लेखा-जोखा */}

              {/* ग़लत पता → dashboard */}
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </PermGate></Suspense>
        </PageBoundary>

        <SmartFAB user={user} />
        {pdfJob && <Suspense fallback={null}><PdfImportPill /></Suspense>}
        {/* 📋 रोज़ का पॉप-अप (हाज़िरी / आज का काम / फ़ीडबैक — मालिक के लिए आज का हाल) */}
        <BriefGate user={user} />
        {/* 📱 mobile पर नीचे की पट्टी — होम, ग्राहक, Price List, रिमाइंडर, जॉब कार्ड */}
        <BottomNav />
      </div>
    </BrowserRouter>
  );
}
