// ════════════════════════════════════════════════════════════════════════════
// customer/App.jsx — 📱 ग्राहक ऐप (पता: /my/) 🆕
// ════════════════════════════════════════════════════════════════════════════
// यहाँ वही दिखता है जो ग्राहक और मालिक के बीच का है: उसकी गाड़ी, सर्विस, बात, शिकायत, showroom का परिचय.
// सारा data /api/my से, अपनी अलग पहचान से (customer/api.js). दुकान के किसी पन्ने का code इस हिस्से में नहीं आता.
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from 'react';
import { call, clearAll, dev, pushOff, setToken, token, oldHome, keepHome, pushOn, reg } from './api';
import { CSS, Err, Wait, nice } from './ui';
import Login from './Login';
import { Home, Car, Services, Me } from './Pages';
import Shop from './Shop';      // 🆕
import { Ask, Talks, Talk } from './Talk';
import MyForm from './MyForm';      // 🆕 📝
import Install from './Install';      // 🆕 📲
import ShareApp from '../components/ShareApp';      // 🆕 📤
import { useLock, LockScreen, clearMark } from './lock';      // 🆕 👆

const at = () => decodeURIComponent(window.location.hash.replace(/^#\/?/, '')) || 'home', go = h => { window.location.hash = `/${h}`; window.scrollTo(0, 0); };
/** ?go= से सीधे कहाँ (सूचना दबाने पर). सिर्फ़ ये जगहें 🆕 */
const GO = /^(car|talk|form|ask\/(service|feedback))$/, goOf = u => { const g = decodeURIComponent(/[?&]go=([^&]+)/.exec(u || '')?.[1] || ''); return GO.test(g) ? g : ''; };
/** link से आई बातें (?k= ?t= ?news=) एक बार पढ़कर पते से हटा दो: गुप्त शब्द पते में पड़ा न रहे */
const start = (() => { const q = new URLSearchParams(window.location.search), o = { k: q.get('k') || '', t: q.get('t') || '', news: q.get('news') || '', i: q.get('i') || '', go: goOf(window.location.search) }; if (o.k || o.t || o.news || o.i || o.go) window.history.replaceState(null, '', `/my/${o.t && /^[0-9a-f]{24}$/.test(o.t) ? `#/talk/${o.t}` : o.go ? `#/${o.go}` : window.location.hash}`); return o; })();

export default function App() {
  const [inn, setIn] = useState(() => !!token()), [d, setD] = useState(() => (token() ? oldHome() : null)), [shop, setShop] = useState(null), [err, setErr] = useState(''), [h, setH] = useState(at), [k, setK] = useState(start.k), [later, setLater] = useState(() => { try { return sessionStorage.getItem('vpcLater') === '1'; } catch { return false; } });
  const [locked, unlock] = useLock(inn);
  const load = useCallback(() => call('/home').then(x => { if (x.token) { setToken(x.token); delete x.token; } setD(x); keepHome(x); setErr(''); }).catch(e => setErr(e.message)), []);
  useEffect(() => { reg(); const f = () => setH(at()), o = () => { clearMark(); setIn(false); setD(null); }, m = e => { if (e.data?.type === 'GO') { const t = /[?&]t=([0-9a-f]{24})/.exec(e.data.url || '')?.[1]; go(t ? `talk/${t}` : goOf(e.data.url) || 'home'); load(); } else if (e.data?.type === 'PUSH') { load(); window.dispatchEvent(new CustomEvent('vpc-push', { detail: e.data.url || '' })); } };
    window.addEventListener('hashchange', f); window.addEventListener('vpc-out', o); navigator.serviceWorker?.addEventListener?.('message', m); return () => { window.removeEventListener('hashchange', f); window.removeEventListener('vpc-out', o); navigator.serviceWorker?.removeEventListener?.('message', m); }; }, [load]);
  useEffect(() => { if (!inn) { call('/shop').then(setShop).catch(() => {}); return undefined; } load(); pushOn(false).catch(() => {}); const v = () => { if (!document.hidden) load(); }; document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v); }, [inn, load]);
  const [page, arg, arg2] = h.split('/'), tab = ['home', 'car', 'do', 'talk', 'shop'].includes(page) ? page : page === 'ask' ? 'do' : page === 'form' ? 'car' : 'home';

  const Top = <header className="top"><div className="in" style={{ display: 'flex', alignItems: 'center', gap: 10 }}><img src="/logo.png" alt="" width="40" height="40" style={{ borderRadius: '50%', background: '#fff' }} /><div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 18, letterSpacing: '.02em' }}>V P HONDA</b><div style={{ fontSize: 12.5, opacity: .92 }}>भोपाल · ग्राहक सेवा</div></div>{inn && <button type="button" onClick={() => go('me')} aria-label="मेरी जानकारी" style={{ border: '1px solid rgba(255,255,255,.55)', background: 'none', color: '#fff', borderRadius: 999, width: 42, height: 42, fontSize: 18, cursor: 'pointer' }}>👤</button>}</div></header>;
  if (!inn) return <div className="vc"><style>{CSS}</style>{Top}<main className="in"><Install big={!!start.i} /><Login shop={shop} link={k} done={() => { setK(''); setIn(true); go('home'); }} />{shop ? <Shop s={shop} out /> : null}</main></div>;
  const props = { d, go, load }, skip = () => { setLater(true); try { sessionStorage.setItem('vpcLater', '1'); } catch { /* */ } go('home'); }, first = d?.ask && !later && page === 'home';      // 🆕 नया ग्राहक: पहले एक बार अपनी गाड़ी की जानकारी
  return <div className="vc"><style>{CSS}</style>{locked && <LockScreen open={unlock} out={async () => { await pushOff(); await call('/out', { dev: dev() }).catch(() => {}); clearAll(); clearMark(); setIn(false); setD(null); go('home'); }} />}<div inert={locked}>{Top}
    <main className="in"><Err>{err && !d ? err : ''}</Err>{!d ? !err && <Wait t="आपकी जानकारी आ रही है… पहली बार आधा मिनट लग सकता है।" /> : first || page === 'form' ? <MyForm {...props} skip={d.ask ? skip : () => go(d.cars.length ? 'car' : 'home')} /> : page === 'share' ? <section style={{ marginTop: 14 }}><h1 style={{ marginBottom: 10 }}>अपनों को यह ऐप भेजें</h1><ShareApp /></section> : page === 'car' ? <Car {...props} n={Number(arg) || 0} /> : page === 'do' ? <Services {...props} /> : page === 'ask' ? <Ask {...props} kind={arg} star={Number(arg2) || 0} key={arg} /> : page === 'talk' ? (arg ? <Talk id={arg} {...props} key={arg} /> : <Talks {...props} />) : page === 'shop' ? <Shop s={d.shop} name={nice(d.name).split(' ')[0]} go={go} /> : page === 'me' ? <Me {...props} out={() => { setIn(false); setD(null); go('home'); }} /> : <Home {...props} />}
      {err && d && <p className="s" style={{ textAlign: 'center' }}>अभी internet नहीं है, पिछली बार की जानकारी दिख रही है।</p>}</main>
    <nav className="nav" aria-label="नीचे की पट्टी">{[['home', '🏠', 'होम'], ['car', '🏍️', d?.cars?.length ? 'मेरी गाड़ी' : 'गाड़ियाँ'], ['do', '🛠️', 'सेवा'], ['talk', '💬', 'बातचीत'], ['shop', '🏬', 'Showroom']].map(([p, i, l]) => <button key={p} type="button" aria-current={tab === p ? 'page' : undefined} onClick={() => go(p)}><i>{i}</i>{l}{p === 'talk' && d?.unread > 0 && <span className="dot">{d.unread}</span>}</button>)}</nav></div>
  </div>;
}
