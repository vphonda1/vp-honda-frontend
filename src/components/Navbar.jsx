import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { Menu, X, LogOut, Bell, MessageCircle, Video } from 'lucide-react';
import { Button } from "@/components/ui/button";

// ✨ "कुछ भी मदद" सहायक — भारी हिस्सा सिर्फ़ बटन दबाने पर download होता है
const HelpAssistant = lazy(() => import('./HelpAssistant'));
// 🆕 🔑 मेरा login — username / password बदलना (नाम पर दबाने से; तभी download)
const AccountModal = lazy(() => import('./AccountModal'));

/** बटन का लोगो: सफ़ेद बातचीत-बुलबुला, अंदर VP Honda लोगो (पहले से cache वाला /logo.png), कोने में सुनहरा तारा */
function HelpBubbleLogo() {
  return (
    <svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true" style={{ flexShrink: 0, display: 'block' }}>
      <defs><clipPath id="vpHelpClip"><circle cx="15" cy="14" r="9.2" /></clipPath></defs>
      <path d="M15 2.5C8 2.5 2.5 7.6 2.5 14c0 3 1.2 5.7 3.2 7.8L4.4 28.5l6.3-3.1c1.4.4 2.8.6 4.3.6 7 0 12.5-5.1 12.5-11.5S22 2.5 15 2.5z" fill="#fff" />
      <image href="/logo.png" x="5.8" y="4.8" width="18.4" height="18.4" clipPath="url(#vpHelpClip)" preserveAspectRatio="xMidYMid slice" />
      <path d="M27 1.2l1.1 2.6 2.7.3-2 1.9.6 2.7L27 7.3l-2.4 1.4.6-2.7-2-1.9 2.7-.3z" fill="#facc15" stroke="#fff" strokeWidth=".6" />
    </svg>
  );
}

/** header का चमकदार बटन — "← वापस" ऐप में नहीं है, इसलिए VP Honda लोगो के बग़ल में */
function HelpButton({ open, onClick }) {
  return (
    <>
      <style>{`
        .vp-help-btn{display:inline-flex;align-items:center;gap:5px;flex-shrink:0;height:32px;padding:0 10px 0 5px;border-radius:999px;
          border:1.5px solid #fff;color:#fff;font-weight:900;font-size:12px;white-space:nowrap;cursor:pointer;
          background:linear-gradient(135deg,#f97316,#ec4899 55%,#8b5cf6);box-shadow:0 0 0 0 rgba(236,72,153,.55);
          animation:vpHelpGlow 2.4s ease-in-out infinite;-webkit-tap-highlight-color:transparent}
        .vp-help-btn.is-open{box-shadow:0 0 0 3px #facc15;animation:none}
        @keyframes vpHelpGlow{0%,100%{box-shadow:0 0 0 0 rgba(236,72,153,.5)}50%{box-shadow:0 0 0 6px rgba(236,72,153,0)}}
        @media (prefers-reduced-motion:reduce){.vp-help-btn{animation:none}}
        @media (max-width:360px){.vp-help-btn{font-size:11px;padding:0 8px 0 4px}}
      `}</style>
      <button type="button" onClick={onClick} className={`vp-help-btn${open ? ' is-open' : ''}`}
        aria-label="कुछ भी मदद — सहायक खोलें" aria-expanded={open}>
        <HelpBubbleLogo />
        <span>कुछ भी मदद</span>
      </button>
    </>
  );
}

export default function Navbar({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null); // track which dropdown is open
  // ✨ सहायक — खुला/बंद यहीं (किसी दूसरी file के event पर निर्भर नहीं)
  const [helpOpen, setHelpOpen] = useState(false);
  const [accOpen, setAccOpen] = useState(false);
  useEffect(() => {                                       // Admin पन्ने का बटन भी यही खोलता है
    const f = () => setAccOpen(true);
    window.addEventListener('vp-account', f);
    return () => window.removeEventListener('vp-account', f);
  }, []);
  // 🆕 laptop की चौड़ाई में जितने links आएँ उतने ही सीधे; बाक़ी "और" में (पहले पट्टी स्क्रीन से बाहर चली जाती थी)
  const [winW, setWinW] = useState(() => window.innerWidth);
  useEffect(() => { const f = () => setWinW(window.innerWidth); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  const navRef = useRef(null);
  const location = useLocation();
  // ⚠️ अब कुछ links में ?tab= भी है (Dashboard के tabs), इसलिए pathname + search दोनों देखें
  const isActive = (p) => (location.pathname + location.search) === p || location.pathname === p;
  const isAdmin = user?.role === 'admin';
  const isStaff = user?.role === 'admin' || user?.role === 'staff';

  // ── Main nav items (always visible in top bar) ────────────────────────────
  const mainItems = [
    { label:'Dashboard',     path:'/dashboard',          show: isStaff, icon:'🏠' },
    { label:'आज का काम',     path:'/dashboard?brief=1',  show: isStaff, icon:'📋' },
    { label:'SOP व दैनिक रिपोर्ट', path:'/sop',           show: isStaff, icon:'📘' },   // 🆕
    { label:'Profit/Loss',   path:'/dashboard?tab=profit',show: isAdmin, icon:'💹' },
    { label:'Veh Sales',     path:'/veh-dashboard',      show: isAdmin, icon:'🏍️' },
    { label:'गाड़ी स्टॉक',    path:'/vehicle-stock',      show: isStaff, icon:'🚚' },
    { label:'RTO बाक़ी',      path:'/rto',                show: isStaff, icon:'🚗' },   // 🆕
    { label:'Customers',     path:'/customers',          show: isStaff, icon:'👥' },
    { label:'Reminders',     path:'/reminders',          show: isStaff, icon:'🔔' },
    { label:'Job Cards',     path:'/job-cards',          show: isStaff, icon:'🎫' },
    { label:'Parts',         path:'/parts',              show: isStaff, icon:'📦' },
    { label:'Reports',       path:'/reports',            show: isAdmin, icon:'📊' },
  ].filter(i => i.show);

  // ── Smart Features group ──────────────────────────────────────────────────
  const smartItems = [
    { label:'Payroll & Staff', path:'/dashboard?tab=payroll', show: isAdmin, icon:'👔' },
    { label:'Insights',        path:'/dashboard?tab=insights',show: isAdmin, icon:'🧠' },
    { label:'Visitors',        path:'/visitors',             show: isStaff, icon:'👁️' },
    { label:'Pickup-Drop',     path:'/pickup-drop',          show: isStaff, icon:'🛵' },
    { label:'Customer Hub',    path:'/customer-hub',         show: isStaff, icon:'❤️' },
    { label:'Price List',      path:'/price-list',           show: isStaff, icon:'🏷️' },
    { label:'Calendar',        path:'/calendar',             show: isStaff, icon:'📅' },
    { label:'Payments',        path:'/payments',             show: isStaff, icon:'💰' },
    { label:'Receipts',        path:'/received-payments',    show: isStaff, icon:'🧾' },
    { label:'Documents',       path:'/documents',            show: isStaff, icon:'📂' },
    { label:'मदद / गाइड',      path:'/help',                 show: isStaff, icon:'❓' },
  ].filter(i => i.show);

  // ── Manage group ──────────────────────────────────────────────────────────
  const manageItems = [
    { label:'Staff Mgmt',      path:'/staff-management',    show: isStaff, icon:'👥' },
    { label:'छुट्टी',           path:'/leave',               show: isStaff, icon:'🌴' },   // 🆕 आवेदन, मंज़ूरी, रिकॉर्ड
    { label:'हाज़िरी डैशबोर्ड', path:'/attendance-dashboard', show: isAdmin, icon:'📊' },   // 🆕
    { label:'सैलरी, किराया, ख़र्च', path:'/salary-management',   show: isAdmin, icon:'💵' },   // 🆕 सरल खाता
    { label:'Invoice Mgmt',    path:'/invoice-management',  show: isAdmin, icon:'📄' },
    { label:'Quotation',       path:'/quotation',           show: isStaff, icon:'📋' },
    { label:'इंपोर्ट केंद्र',  path:'/data-import',         show: isStaff,  icon:'📥' },   // 🆕 सारे import एक जगह (staff को सिर्फ़ बिल PDF + Parts)
    { label:'Data Mgmt',       path:'/data-management',     show: isAdmin, icon:'📊' },
    { label:'Admin',           path:'/admin',               show: isAdmin, icon:'⚙️' },
    { label:'Diagnostic',      path:'/diagnostic',          show: isAdmin, icon:'🔍' },
  ].filter(i => i.show);

  // logo + मदद + दो icon + Smart/Manage/और + दाईं ओर के बटन ≈ 900px; बाक़ी जगह links के लिए
  let room = winW - 900, fit = 0;
  while (fit < mainItems.length && (room -= 40 + mainItems[fit].label.length * 6.6) >= 0) fit += 1;
  const moreItems = mainItems.slice(fit);

  // ── 🆕 ✍️ हर पेज के ऊपर दो icon — दबाते ही फ़ॉर्म (ढूँढना न पड़े) ─────────────────
  const quick = [['/sale-form', '🏍️', 'बिक्री', 'नई बिक्री का फ़ॉर्म'], ['/service-form', '🔧', 'सर्विस', 'सर्विस का फ़ॉर्म']];
  const QuickForms = () => (
    <div className="flex items-center gap-1.5 flex-shrink-0">
      {quick.map(([to, icon, label, title]) => (
        <Link key={to} to={to} title={title} aria-label={title} onClick={() => setOpen(false)}
          style={{ width: 46, height: 40, borderRadius: 11, background: isActive(to) ? '#fde68a' : '#fff', color: '#0f172a', textDecoration: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1, boxShadow: '0 2px 8px rgba(0,0,0,.25)', position: 'relative' }}>
          <span style={{ fontSize: 17 }}>{icon}</span><span style={{ fontSize: 10, fontWeight: 900, marginTop: 2 }}>{label}</span>
          <span aria-hidden="true" style={{ position: 'absolute', top: -4, right: -4, width: 15, height: 15, borderRadius: 8, background: '#16a34a', color: '#fff', fontSize: 12, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>+</span>
        </Link>
      ))}
    </div>
  );

  // ── Dropdown component with absolute positioning (no gap) ─────────────────
  const Dropdown = ({ label, icon, items, id }) => {
    const anyActive = items.some(i => isActive(i.path));
    const isOpen = activeDropdown === id;

    return (
      <div 
        className="relative"
        onMouseEnter={() => setActiveDropdown(id)}
        onMouseLeave={() => setActiveDropdown(null)}
      >
        <button
          className={`flex items-center gap-1 px-2 py-1.5 rounded text-xs font-bold whitespace-nowrap transition-all ${
            anyActive || isOpen ? 'bg-white text-red-600 shadow-sm' : 'text-white hover:bg-white/20'
          }`}
        >
          <span>{icon}</span>
          <span>{label}</span>
          <span style={{ fontSize: 9, opacity: 0.7 }}>▾</span>
        </button>

        {isOpen && (
          <div style={{
            position: 'fixed',
            top: 48,
            zIndex: 9999,
            background: '#0f172a',
            border: '1px solid #334155',
            borderRadius: 10,
            minWidth: 210,
            boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
            padding: '4px 0',
          }}>
            {items.map(item => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setActiveDropdown(null)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '10px 16px',
                  color: isActive(item.path) ? '#fff' : '#cbd5e1',
                  background: isActive(item.path) ? '#DC0000' : 'transparent',
                  fontWeight: 700, fontSize: 13,
                  textDecoration: 'none',
                  transition: 'background 0.15s',
                }}
                onMouseEnter={e => { if (!isActive(item.path)) e.currentTarget.style.background = '#1e293b'; }}
                onMouseLeave={e => { if (!isActive(item.path)) e.currentTarget.style.background = 'transparent'; }}
              >
                <span style={{ fontSize: 16 }}>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  };

  const NavLink = ({ item }) => (
    <Link
      to={item.path}
      className={`flex items-center gap-1 px-2 py-1.5 rounded text-xs font-bold whitespace-nowrap transition-all ${
        isActive(item.path)
          ? 'bg-white text-red-600 shadow-sm'
          : 'text-white hover:bg-white/20'
      }`}
    >
      <span>{item.icon}</span>
      <span>{item.label}</span>
    </Link>
  );


/**
 * 📶 Offline / sync की हालत — हमेशा दिखने वाला छोटा बिल्ला
 *
 * ⚠️ Offline queue चुपचाप काम कर रही थी. User form भरता, "सेव हो गया" मानकर
 * आगे बढ़ जाता — जबकि record असल में कतार में रुका होता और उसे पता ही नहीं
 * चलता कि internet जोड़ना है. अब साफ़ दिखता है कि कितना काम बाक़ी है.
 */
function SyncStatus() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [pending, setPending] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    const readCount = async () => {
      try {
        const { pendingCount } = await import('../utils/offlineQueue');
        const n = await pendingCount();
        if (alive) setPending(n);
      } catch {}
    };
    readCount();

    const onQueue = (e) => setPending(e.detail?.pending ?? 0);
    const goOn  = () => { setOnline(true);  readCount(); };
    const goOff = () => setOnline(false);
    const onSwMsg = (e) => { if (e.data?.type === 'QUEUE_FLUSHED') readCount(); };

    window.addEventListener('vp-queue-change', onQueue);
    window.addEventListener('online', goOn);
    window.addEventListener('offline', goOff);
    navigator.serviceWorker?.addEventListener?.('message', onSwMsg);
    const t = setInterval(readCount, 20000);

    return () => {
      alive = false;
      window.removeEventListener('vp-queue-change', onQueue);
      window.removeEventListener('online', goOn);
      window.removeEventListener('offline', goOff);
      navigator.serviceWorker?.removeEventListener?.('message', onSwMsg);
      clearInterval(t);
    };
  }, []);

  const sendNow = async () => {
    setBusy(true);
    try {
      const { flushQueue } = await import('../utils/offlineQueue');
      const out = await flushQueue();
      setPending(out.left);
    } catch {}
    setBusy(false);
  };

  // सब ठीक है और कुछ रुका नहीं — कुछ मत दिखाओ
  if (online && pending === 0) return null;

  const offlineMode = !online;
  return (
    <button
      onClick={pending > 0 && online ? sendNow : undefined}
      title={offlineMode ? 'Internet नहीं है — काम सुरक्षित रखा जा रहा है'
                         : `${pending} काम भेजना बाक़ी — दबाकर अभी भेजें`}
      style={{
        display:'flex', alignItems:'center', gap:5, flexShrink:0,
        background: offlineMode ? 'rgba(239,68,68,.22)' : 'rgba(245,158,11,.22)',
        border: `1px solid ${offlineMode ? 'rgba(252,165,165,.5)' : 'rgba(253,224,71,.5)'}`,
        color:'#fff', borderRadius:999, padding:'3px 9px',
        fontSize:10.5, fontWeight:800, whiteSpace:'nowrap',
        cursor: pending > 0 && online ? 'pointer' : 'default',
      }}
    >
      {offlineMode
        ? <>📴 Offline{pending > 0 ? ` · ${pending} रुके` : ''}</>
        : busy ? <>⏳ भेज रहे हैं…</> : <>⏳ {pending} भेजना बाक़ी</>}
    </button>
  );
}

  return (
    <nav ref={navRef} className="sticky top-0 z-50 shadow-lg" style={{ background: 'linear-gradient(135deg, #1e1b4b, #DC0000)' }}>
      <div className="max-w-full mx-auto px-3">
        <div className="flex justify-between items-center h-12">

          {/* Logo — असली VP Honda logo + ✨ "कुछ भी मदद" बटन (एक ही लाइन) */}
          <div className="flex items-center gap-2 flex-shrink-0 min-w-0">
            <Link to="/dashboard" className="flex items-center gap-2 flex-shrink-0">
              <img
                src="/logo.png"
                alt="VP Honda"
                width={32}
                height={32}
                className="h-8 w-8 rounded-full bg-white object-contain"
              />
              <span className="text-white font-black text-sm hidden sm:block">VP Honda</span>
            </Link>
            <HelpButton open={helpOpen} onClick={() => { setHelpOpen(o => !o); setOpen(false); }} />
            {isStaff && <div className="hidden lg:block"><QuickForms /></div>}
          </div>

          {/* Desktop nav */}
          <div className="hidden lg:flex items-center gap-0.5 flex-1 mx-3" style={{ overflow: "visible" }}>
            {mainItems.slice(0, fit).map(item => <NavLink key={item.path} item={item} />)}
            {moreItems.length > 0 && <Dropdown label="और" icon="☰" items={moreItems} id="more" />}
            {smartItems.length > 0 && <Dropdown label="Smart" icon="⚡" items={smartItems} id="smart" />}
            {manageItems.length > 0 && <Dropdown label="Manage" icon="⚙️" items={manageItems} id="manage" />}
          </div>

          {/* Right side: Chat, Meeting, User, Logout */}
          <div className="hidden lg:flex items-center gap-1.5 flex-shrink-0">
            <SyncStatus />
            <Link to="/chat" title="Team Chat"
              className={`p-2 rounded-lg transition-all ${isActive('/chat') ? 'bg-white text-purple-600' : 'text-white hover:bg-white/20'}`}>
              <MessageCircle size={16} />
            </Link>
            <Link to="/meeting" title="Video Meeting"
              className={`p-2 rounded-lg transition-all ${isActive('/meeting') ? 'bg-white text-purple-600' : 'text-white hover:bg-white/20'}`}>
              <Video size={16} />
            </Link>
            <button type="button" onClick={() => setAccOpen(true)} title="मेरा login — username, password" className="bg-white/15 px-2.5 py-1 rounded-lg text-xs border border-white/20">
              <span className="font-bold text-white">🔑 {user?.name?.split(' ')[0] || 'User'}</span>
              <span className="ml-1 text-white/60 uppercase text-[9px]">{user?.role}</span>
            </button>
            <Button onClick={onLogout} className="bg-red-700 hover:bg-red-800 text-white h-7 px-2.5 text-xs">
              <LogOut size={12} className="mr-1" /> Logout
            </Button>
          </div>

          {/* Mobile — offline/sync बिल्ला + hamburger */}
          <div className="lg:hidden flex items-center gap-1.5">
            <SyncStatus />
            {isStaff && <QuickForms />}
          <button onClick={() => setOpen(!open)} className="p-2 rounded hover:bg-white/20 text-white">
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          </div>
        </div>

        {/* Mobile menu (unchanged, works fine) */}
        {open && (
          <div className="lg:hidden pb-4 border-t border-white/20 mt-1 max-h-[80vh] overflow-y-auto">
            <div className="flex gap-2 p-3 border-b border-white/10">
              <Link to="/chat" onClick={() => setOpen(false)} className="flex-1 flex items-center justify-center gap-2 bg-purple-700 hover:bg-purple-600 text-white py-2 rounded-lg text-xs font-bold">
                <MessageCircle size={14}/> Chat
              </Link>
              <Link to="/meeting" onClick={() => setOpen(false)} className="flex-1 flex items-center justify-center gap-2 bg-indigo-700 hover:bg-indigo-600 text-white py-2 rounded-lg text-xs font-bold">
                <Video size={14}/> Meeting
              </Link>
              <Link to="/reminders" onClick={() => setOpen(false)} className="flex-1 flex items-center justify-center gap-2 bg-red-700 hover:bg-red-600 text-white py-2 rounded-lg text-xs font-bold">
                <Bell size={14}/> Alerts
              </Link>
            </div>
            <div className="p-3 space-y-1">
              <p className="text-white/40 text-[10px] font-bold uppercase px-2 py-1">Main</p>
              {mainItems.map(item => (
                <Link key={item.path} to={item.path} onClick={() => setOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold transition ${
                    isActive(item.path) ? 'bg-white text-red-600' : 'text-white hover:bg-white/15'
                  }`}>
                  <span>{item.icon}</span><span>{item.label}</span>
                </Link>
              ))}
              {smartItems.length > 0 && <>
                <p className="text-white/40 text-[10px] font-bold uppercase px-2 py-1 mt-3">⚡ Smart Features</p>
                {smartItems.map(item => (
                  <Link key={item.path} to={item.path} onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold transition ${
                      isActive(item.path) ? 'bg-white text-red-600' : 'text-white hover:bg-white/15'
                    }`}>
                    <span>{item.icon}</span><span>{item.label}</span>
                  </Link>
                ))}
              </>}
              {manageItems.length > 0 && <>
                <p className="text-white/40 text-[10px] font-bold uppercase px-2 py-1 mt-3">⚙️ Manage</p>
                {manageItems.map(item => (
                  <Link key={item.path} to={item.path} onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold transition ${
                      isActive(item.path) ? 'bg-white text-red-600' : 'text-white hover:bg-white/15'
                    }`}>
                    <span>{item.icon}</span><span>{item.label}</span>
                  </Link>
                ))}
              </>}
            </div>
            <div className="px-3 mt-2 border-t border-white/20 pt-3">
              <div className="bg-white/15 px-3 py-2 rounded-lg mb-2">
                <span className="font-bold text-white text-sm">{user?.name}</span>
                <span className="ml-2 text-white/60 text-xs uppercase">{user?.role}</span>
                <button type="button" onClick={() => { setAccOpen(true); setOpen(false); }} className="block w-full text-left text-white font-bold text-sm mt-2 pt-2 border-t border-white/20">🔑 मेरा login — password बदलें</button>
              </div>
              <Button onClick={() => { onLogout(); setOpen(false); }} className="w-full bg-red-700 hover:bg-red-800 text-white">
                <LogOut size={15} className="mr-2" /> Logout
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ✨ सहायक — header के अंदर ही, नीचे आधी स्क्रीन में (खुलने पर ही download) */}
      {/*    portal से body में — ताकि नीचे की पट्टियों/बटनों के ऊपर सही परत में रहे */}
      {helpOpen && createPortal(
        <Suspense fallback={null}>
          <HelpAssistant open onClose={() => setHelpOpen(false)} user={user} anchorRef={navRef} />
        </Suspense>,
        document.body
      )}
      {accOpen && createPortal(
        <Suspense fallback={null}><AccountModal onClose={() => setAccOpen(false)} /></Suspense>,
        document.body
      )}
    </nav>
  );
}