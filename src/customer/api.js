// customer/api.js — 📱 ग्राहक ऐप की सर्वर से बातचीत 🆕
// स्टाफ़ वाले ऐप का कोई code या login यहाँ नहीं आता. पहचान अलग नाम से रखी जाती है और सिर्फ़ /api/my के पतों पर जाती है.
import { api } from '../utils/apiConfig';

const T = 'vpcToken', D = 'vpcDev', H = 'vpcHome';
const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, put = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* private mode */ } };
export const token = () => get(T);
export const setToken = v => put(T, v);
export const dev = () => { let d = get(D); if (!d) { d = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); put(D, d); } return d; };
/** पिछली बार का पन्ना: ऐप खुलते ही दिखे, ताज़ा पीछे से आए */
export const oldHome = () => { try { return JSON.parse(get(H) || 'null'); } catch { return null; } };
export const keepHome = d => put(H, d ? JSON.stringify(d) : '');
export const clearAll = () => { setToken(''); keepHome(null); };

export async function call(path, body) {
  let res; const t = token(), ctl = new AbortController(), late = setTimeout(() => ctl.abort(), 75000);
  try { res = await fetch(api(`/api/my${path}`), { method: body ? 'POST' : 'GET', signal: ctl.signal, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(t ? { Authorization: `Bearer ${t}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }); }
  catch { throw Object.assign(new Error('internet नहीं चल रहा, या सर्वर चालू हो रहा है। थोड़ी देर बाद फिर करें।'), { net: true }); } finally { clearTimeout(late); }
  const d = await res.json().catch(() => ({}));
  if (res.status === 401 && t) { clearAll(); window.dispatchEvent(new Event('vpc-out')); }
  if (!res.ok) throw Object.assign(new Error(res.status === 404 && d.path ? 'ऐप अभी तैयार हो रहा है। थोड़ी देर बाद देखें।' : d.error || 'अभी नहीं हो पाया। थोड़ी देर बाद फिर करें।'), { status: res.status, wait: d.wait || 0, call: !!d.call });
  return d;
}

// ── 🔔 सूचना ──────────────────────────────────────────────────────────────────
const KEY = 'BKwecIw_aOdebFYVONRm-ZF3au68bNWU1uHPSXkwr1LvV7dIS-b-v614SMT6UgjHbcqigskmSAhFBWHxV9a__TM';
const bytes = s => Uint8Array.from(atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const reg = () => (navigator.serviceWorker ? navigator.serviceWorker.register('/my-sw.js', { scope: '/my/' }).catch(() => null) : Promise.resolve(null));
export const canPush = () => 'Notification' in window && 'PushManager' in window && !!navigator.serviceWorker;
/** ask = true सिर्फ़ बटन दबाने पर; नहीं तो पहले से मिली इजाज़त पर चुपचाप जोड़ो */
export async function pushOn(ask) {
  if (!canPush()) return 'no'; if (Notification.permission === 'default' && ask) await Notification.requestPermission(); if (Notification.permission !== 'granted') return Notification.permission === 'denied' ? 'denied' : 'ask';
  const r = await reg(); if (!r) return 'no'; await navigator.serviceWorker.ready.catch(() => {}); const s = await r.pushManager.getSubscription() || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(KEY) }); await call('/push', { dev: dev(), sub: s.toJSON() }); return 'on';
}
export async function pushOff() { try { const s = await (await reg())?.pushManager.getSubscription(); await s?.unsubscribe(); } catch { /* */ } await call('/push', { dev: dev(), sub: null }).catch(() => {}); }
