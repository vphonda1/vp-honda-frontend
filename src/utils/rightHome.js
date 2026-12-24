// ════════════════════════════════════════════════════════════════════════════
// utils/rightHome.js — 🏠 पुराने deployment link से सही ऐप पर 🆕
// ════════════════════════════════════════════════════════════════════════════
// Vercel हर upload का अपना अलग link बनाता है (vp-honda-frontend-xxxx-….vercel.app). वह link हमेशा उसी दिन का पुराना ऐप दिखाता है:
// नई चीज़ें नहीं आतीं, login अलग रहता है और notification दो-दो आती हैं. वहाँ खुला तो यहाँ से सीधे असली ऐप पर.
// main.jsx में सबसे पहले चलता है. जाने से पहले उस पुराने पते की notification भी बंद करता है.
// ════════════════════════════════════════════════════════════════════════════
export const HOME = 'https://vp-honda-frontend.vercel.app';
export const isOldLink = (h = window.location.hostname) => /^vp-honda-frontend-[a-z0-9-]+\.vercel\.app$/i.test(h);
/** इस ऐप का version = मुख्य file का नाम (हर नए upload पर बदलता है). गड़बड़ी की रिपोर्ट में जाता है */
export const appVer = () => { try { return (document.querySelector('script[type="module"][src*="/assets/"]')?.src.match(/-([\w-]{6,12})\.js/) || [])[1] || ''; } catch { return ''; } };
export function goHome() {
  if (!isOldLink()) return false;
  const to = `${HOME}${window.location.pathname}${window.location.search}${window.location.hash || '#moved'}`, go = () => window.location.replace(to), late = setTimeout(go, 2500);
  (async () => { try { const reg = await navigator.serviceWorker?.getRegistration(), sub = await reg?.pushManager?.getSubscription(); await sub?.unsubscribe(); await reg?.unregister(); } catch { /* न हो तो भी आगे */ } clearTimeout(late); go(); })();
  return true;
}
/** असली ऐप पर पहुँचे: एक बार बताओ */
export const justMoved = () => { if (window.location.hash !== '#moved') return false; window.history.replaceState(null, '', window.location.pathname + window.location.search); return true; };
