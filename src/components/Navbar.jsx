import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { Menu, X, LogOut, MessageCircle, Search, ChevronDown, KeyRound, Home } from 'lucide-react';
import { apiFetch } from '../utils/apiConfig';
import { usePerms } from '../utils/perms';      // 🆕 🔐
import { menuFor, whereAt } from '../utils/menu';      // 🆕 🧭 सारे पन्ने 6 हिस्सों में

// 🆕 🔑 मेरा login — username / password बदलना (नाम पर दबाने से; तभी download)
const AccountModal = lazy(() => import('./AccountModal'));

/** 💬 कितने नए संदेश: ऐप खुलने पर, सूचना आने पर, और ऐप पर लौटने पर (3 मिनट में एक बार से ज़्यादा नहीं) */
function useChatCount(user) {
  const [n, setN] = useState(0), on = !!user;
  useEffect(() => {
    if (!on) return undefined;
    let last = 0, live = true;
    const ask = (gap = 180000) => { if (document.hidden || Date.now() - last < gap) return; last = Date.now(); apiFetch('/api/messages/unread').then(x => live && setN(Number(x?.n) || 0)).catch(() => {}); };
    const t = setTimeout(() => ask(0), 5000), v = () => ask(), set = e => { last = Date.now(); setN(Number(e.detail) || 0); }, sw = e => { if (e.data?.type === 'PUSH' && e.data.chat) ask(3000); };
    document.addEventListener('visibilitychange', v); window.addEventListener('vp-chat-n', set); navigator.serviceWorker?.addEventListener?.('message', sw);
    return () => { live = false; clearTimeout(t); document.removeEventListener('visibilitychange', v); window.removeEventListener('vp-chat-n', set); navigator.serviceWorker?.removeEventListener?.('message', sw); };
  }, [on]);
  return n;
}
const ChatDot = ({ n }) => (n > 0 ? <span style={{ position: 'absolute', top: 0, right: 0, minWidth: 17, height: 17, borderRadius: 9, background: '#facc15', color: '#0f172a', fontSize: 10.5, fontWeight: 900, display: 'grid', placeItems: 'center', padding: '0 4px' }}>{n > 99 ? '99+' : n}</span> : null);

const HEAD = 'linear-gradient(120deg, #15133a 0%, #3b1250 45%, #c30010 100%)';
const NO_TABS = ['/dashboard', '/profit', '/my-business', '/chat', '/meeting'];      // यहाँ पन्ने के अपने हिस्से हैं या पूरी ऊँचाई चाहिए

/** मेनू की एक पंक्ति: रंगीन खाने में चिह्न, नाम, और एक लाइन में काम */
function Item({ i, g, on, go, dark }) {
  return (
    <Link to={i.path} onClick={go} aria-current={on ? 'page' : undefined} className="vp-mi" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 12, textDecoration: 'none', minWidth: 0, color: on ? '#fff' : '#0f172a', background: on ? g.color : dark ? '#fff' : 'transparent' }}>
      <span aria-hidden="true" style={{ width: 36, height: 36, flexShrink: 0, display: 'grid', placeItems: 'center', fontSize: 18, borderRadius: 11, background: on ? 'rgba(255,255,255,.22)' : `${g.color}17`, boxShadow: 'inset 0 -2px 0 rgba(15,23,42,.08)' }}>{i.icon}</span>
      <span style={{ minWidth: 0 }}><b style={{ display: 'block', fontSize: 14, lineHeight: 1.25 }}>{i.label}</b><span style={{ display: 'block', fontSize: 11.5, lineHeight: 1.3, color: on ? 'rgba(255,255,255,.88)' : '#64748b' }}>{i.sub}</span></span>
    </Link>
  );
}

/** computer पर एक हिस्सा: ऊपर ले जाएँ या दबाएँ, नीचे उसके सारे पन्ने */
function Group({ g, at, open, setOpen, end }) {
  const on = at?.g.id === g.id, is = open === g.id, wide = g.items.length > 4;
  if (g.items.length === 1) return <Link to={g.items[0].path} className={`vp-gb${on ? ' on' : ''}`}><span className="vp-gi">{g.icon}</span>{g.items[0].label}</Link>;
  return (
    <div style={{ position: 'relative' }} onMouseEnter={() => setOpen(g.id)} onMouseLeave={() => setOpen(null)}>
      <button type="button" aria-haspopup="true" aria-expanded={is} onClick={() => setOpen(g.id)} className={`vp-gb${on ? ' on' : ''}${is ? ' is' : ''}`}><span className="vp-gi">{g.icon}</span>{g.label}<ChevronDown size={13} className="vp-ch" style={{ transform: is ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} /></button>
      {is && <div style={{ position: 'absolute', top: '100%', [end ? 'right' : 'left']: 0, paddingTop: 9, zIndex: 9999 }}>
        <div style={{ background: '#fff', borderRadius: 18, border: '1px solid #e2e8f0', boxShadow: '0 24px 60px rgba(15,23,42,.34)', padding: 10, width: wide ? 500 : 268 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '2px 8px 8px', fontWeight: 900, fontSize: 13, color: g.color }}><span style={{ width: 22, height: 4, borderRadius: 4, background: g.color }} />{g.label}</div>
          <div style={{ display: 'grid', gridTemplateColumns: wide ? '1fr 1fr' : '1fr', gap: 3 }}>{g.items.map(i => <Item key={i.path} i={i} g={g} on={at?.i.path === i.path} go={() => setOpen(null)} />)}</div>
        </div></div>}
    </div>
  );
}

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

export default function Navbar({ user, onLogout }) {
  const [open, setOpen] = useState(false), [drop, setDrop] = useState(null), [accOpen, setAccOpen] = useState(false), [q, setQ] = useState(''), [fold, setFold] = useState(null);
  useEffect(() => {                                       // Admin पन्ने का बटन भी यही खोलता है
    const f = () => setAccOpen(true);
    window.addEventListener('vp-account', f);
    return () => window.removeEventListener('vp-account', f);
  }, []);
  const chatN = useChatCount(user), location = useLocation(), ok = usePerms(), strip = useRef(null);
  const groups = menuFor(user, ok), at = whereAt(groups, location), here = location.pathname + location.search;
  useEffect(() => { setDrop(null); setOpen(false); }, [here]);
  useEffect(() => { const f = e => { if (e.key === 'Escape') { setDrop(null); setOpen(false); } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  useEffect(() => { if (!open) return undefined; setQ(''); setFold(at?.g.id || null); const was = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = was; }; }, [open]);      // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const b = strip.current, a = b?.querySelector('[aria-current]'); if (a) b.scrollLeft = a.offsetLeft - (b.clientWidth - a.offsetWidth) / 2; }, [here]);
  const home = location.pathname === '/dashboard' && !at, find = q.trim().toLowerCase(), hits = find ? groups.flatMap(g => g.items.filter(i => `${i.label} ${i.sub} ${g.label} ${i.path}`.toLowerCase().includes(find)).map(i => ({ g, i }))) : [];
  const tabs = at && at.g.items.length > 1 && !NO_TABS.includes(location.pathname) ? at.g : null, shut = () => setOpen(false);

  return (
    <>
      <style>{`.vp-gb{display:flex;align-items:center;gap:5px;padding:7px 11px;border-radius:11px;font-size:13px;font-weight:800;white-space:nowrap;color:#fff;text-decoration:none;background:transparent;border:0;cursor:pointer;transition:background .15s}.vp-gb:hover,.vp-gb.is{background:rgba(255,255,255,.17)}.vp-gb.on{background:#fff;color:#b3000f;box-shadow:inset 0 -2px 0 rgba(15,23,42,.14),0 3px 10px rgba(0,0,0,.25)}.vp-mi:not([aria-current]):hover{background:#f1f5f9!important}.vp-strip{scrollbar-width:none}.vp-strip::-webkit-scrollbar{display:none}@media print{.vp-strip{display:none!important}}@media(max-width:1479px){.vp-gb{padding:7px 9px}.vp-gi{display:none}}@media(max-width:1239px){.vp-gb{padding:7px 7px;font-size:12.5px}.vp-ch{display:none}}`}</style>
      <nav className="sticky top-0 z-50" style={{ background: HEAD, boxShadow: '0 4px 18px rgba(15,23,42,.35)' }}>
        <div className="max-w-full mx-auto px-3">
          <div className="flex justify-between items-center h-12">
            <Link to="/dashboard" className="flex items-center gap-2 flex-shrink-0">
              <img src="/logo.png" alt="VP Honda" width={32} height={32} className="h-8 w-8 rounded-full bg-white object-contain" />
              <span className="text-white font-black text-sm">VP Honda</span>
            </Link>

            {/* computer: होम + 9 हिस्से. कम चौड़ी स्क्रीन पर चिह्न और तीर हट जाते हैं (नीचे की style) */}
            <div className="hidden lg:flex items-center gap-1 flex-1 mx-4">
              {groups.length > 0 && <Link to="/dashboard" className={`vp-gb${home ? ' on' : ''}`}><Home size={15} />होम</Link>}
              {groups.map((g, n) => <Group key={g.id} g={g} at={at} open={drop} setOpen={setDrop} end={n > 4} />)}
            </div>
            <div className="hidden lg:flex items-center gap-1.5 flex-shrink-0">
              <SyncStatus />
              <Link to="/chat" title="Team Chat" className="p-2 rounded-lg transition-all relative text-white hover:bg-white/20"><MessageCircle size={17} /><ChatDot n={chatN} /></Link>
              <button type="button" onClick={() => setAccOpen(true)} title="मेरा login: username, password" className="vp-gb" style={{ background: 'rgba(255,255,255,.14)' }}><KeyRound size={13} />{user?.name?.split(' ')[0] || 'User'}</button>
              <button type="button" onClick={onLogout} title="Logout" aria-label="Logout" className="vp-gb"><LogOut size={15} /></button>
            </div>

            {/* फ़ोन */}
            <div className="lg:hidden flex items-center gap-1.5">
              <SyncStatus />
              <Link to="/chat" aria-label={chatN ? `Team Chat, ${chatN} नए संदेश` : 'Team Chat'} className="p-2 rounded hover:bg-white/20 text-white relative"><MessageCircle size={20} /><ChatDot n={chatN} /></Link>
              <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'मेनू बंद करें' : 'मेनू खोलें'} style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#fff', background: 'rgba(255,255,255,.16)', border: '1px solid rgba(255,255,255,.28)', borderRadius: 11, padding: '6px 10px', fontWeight: 800, fontSize: 13 }}>{open ? <X size={18} /> : <Menu size={18} />}मेनू</button>
            </div>
          </div>
        </div>

        {open && (
          <div className="lg:hidden" role="dialog" aria-label="मेनू" style={{ position: 'absolute', top: '100%', left: 0, right: 0, height: 'calc(100vh - 48px)', maxHeight: 'calc(100dvh - 48px)', overflowY: 'auto', overscrollBehavior: 'contain', background: '#eef2f9', color: '#0f172a', padding: '12px 12px 110px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', border: '1.5px solid #c7d2e5', borderRadius: 14, padding: '0 12px', marginBottom: 10 }}><Search size={18} color="#64748b" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="कौन सा पन्ना चाहिए? जैसे छुट्टी" aria-label="पन्ना खोजें" style={{ flex: 1, minWidth: 0, border: 0, outline: 'none', background: 'none', fontSize: 16, padding: '11px 0' }} /></label>
            {find ? <div style={{ display: 'grid', gap: 6 }}>{hits.map(({ g, i }) => <Item key={i.path} i={i} g={g} on={at?.i.path === i.path} go={shut} dark />)}{!hits.length && <p style={{ color: '#64748b', padding: 10 }}>इस नाम का कोई पन्ना नहीं मिला।</p>}</div> : <>
              <Link to="/dashboard" onClick={shut} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 16, marginBottom: 8, textDecoration: 'none', color: '#fff', fontWeight: 900, fontSize: 16, background: HEAD, boxShadow: 'inset 0 -3px 0 rgba(0,0,0,.25), 0 4px 12px rgba(15,23,42,.2)' }}><Home size={20} />होम</Link>
              {groups.map(g => { const is = fold === g.id; return (
                <section key={g.id} style={{ background: '#fff', borderRadius: 16, border: '1px solid #dbe3ef', marginBottom: 8, overflow: 'hidden', boxShadow: '0 3px 10px rgba(30,27,75,.06)' }}>
                  <button type="button" aria-expanded={is} onClick={() => setFold(is ? null : g.id)} style={{ display: 'flex', alignItems: 'center', gap: 11, width: '100%', textAlign: 'left', padding: '10px 12px', border: 0, background: is ? `${g.color}14` : '#fff', color: '#0f172a', cursor: 'pointer' }}>
                    <span aria-hidden="true" style={{ width: 42, height: 42, flexShrink: 0, borderRadius: 13, display: 'grid', placeItems: 'center', fontSize: 21, background: `linear-gradient(180deg, rgba(255,255,255,.28), rgba(255,255,255,0) 55%), ${g.color}`, boxShadow: 'inset 0 -3px 0 rgba(0,0,0,.2), 0 3px 7px rgba(15,23,42,.2)' }}>{g.icon}</span>
                    <span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 16 }}>{g.label}</b><span style={{ display: 'block', fontSize: 12, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{g.items.map(i => i.label).join(', ')}</span></span>
                    <ChevronDown size={19} color="#64748b" style={{ flexShrink: 0, transform: is ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />
                  </button>
                  {is && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(158px, 1fr))', gap: 4, padding: '6px 6px 8px' }}>{g.items.map(i => <Item key={i.path} i={i} g={g} on={at?.i.path === i.path} go={shut} />)}</div>}
                </section>); })}
              <button type="button" onClick={() => { shut(); window.dispatchEvent(new Event('vp-passkey-open')); }} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, width: '100%', marginTop: 12, background: '#ecfdf5', border: '1px solid #86d7ae', borderRadius: 13, padding: '12px 8px', fontWeight: 800, fontSize: 14.5, color: '#14532d' }}>👆 {/Android/i.test(navigator.userAgent) ? 'फिंगरप्रिंट' : 'फिंगरप्रिंट / चेहरे'} से खोलना</button>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <button type="button" onClick={() => { setAccOpen(true); shut(); }} style={{ flex: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, background: '#fff', border: '1px solid #c7d2e5', borderRadius: 13, padding: '12px 8px', fontWeight: 800, fontSize: 14, color: '#0f172a' }}><KeyRound size={16} />{user?.name?.split(' ')[0] || 'मेरा'}: login, password</button>
                <button type="button" onClick={() => { onLogout(); shut(); }} style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, background: '#b3000f', border: 0, borderRadius: 13, padding: '12px 8px', fontWeight: 800, fontSize: 14, color: '#fff' }}><LogOut size={16} />Logout</button>
              </div></>}
          </div>
        )}

        {accOpen && createPortal(
          <Suspense fallback={null}><AccountModal onClose={() => setAccOpen(false)} /></Suspense>,
          document.body
        )}
      </nav>

      {/* 🆕 इसी काम के बाक़ी पन्ने, एक दबाव पर */}
      {tabs && <div ref={strip} role="navigation" aria-label={`${tabs.label} के पन्ने`} className="vp-strip" style={{ position: 'relative', display: 'flex', gap: 6, overflowX: 'auto', background: '#fff', borderBottom: '1px solid #dbe3ef', padding: '7px 10px' }}>
        {tabs.items.map(i => { const on = at.i.path === i.path; return <Link key={i.path} to={i.path} aria-current={on ? 'page' : undefined} style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 5, padding: '6px 11px', borderRadius: 999, fontSize: 13, fontWeight: 800, textDecoration: 'none', color: on ? '#fff' : '#334155', background: on ? tabs.color : '#f1f5f9', boxShadow: on ? 'inset 0 -2px 0 rgba(0,0,0,.2)' : 'none' }}><span aria-hidden="true">{i.icon}</span>{i.label}</Link>; })}
      </div>}
    </>
  );
}
