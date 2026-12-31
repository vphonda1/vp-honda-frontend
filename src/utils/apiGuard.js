// ════════════════════════════════════════════════════════════════════════════
// src/utils/apiGuard.js — 🆕 🔒 सर्वर को हर बार login की पहचान (token) भेजना
// ════════════════════════════════════════════════════════════════════════════
// सर्वर अब बिना login कोई data नहीं देता. 40 से ज़्यादा files अपना-अपना fetch() करती हैं —
// हर एक को छेड़ने की जगह यहाँ एक ही बार fetch के आगे token जोड़ देते हैं.
//   • token सिर्फ़ हमारे सर्वर को जाता है, किसी और website को कभी नहीं
//   • जिस fetch ने ख़ुद Authorization भेजा हो, उसे नहीं छूते
//   • सर्वर 401 कहे → 'vp-401' event → App.jsx पक्का करके login पन्ना दिखाता है. 🆕 OTP के 6 घंटे पूरे (OTP_REQUIRED) → 'vp-otp-over' → सीधे login पन्ना, वजह के साथ
// main.jsx में यह सबसे पहला import है — बाक़ी code चलने से पहले लगना ज़रूरी है.
// ════════════════════════════════════════════════════════════════════════════
import { API_BASE } from './apiConfig';
import { getAssistSession } from './assistantSession';

const HOSTS = [...new Set([API_BASE, 'https://vp-honda-backend.onrender.com'])].map(h => `${h}/api/`);

// स्टाफ़ के फ़ोन पर मालिक ने password डाला (या किसी और ने अपनी हाज़िरी के लिए) → उसी पन्ने पर,
// 30 मिनट तक उनकी पहचान. फ़ोन पर सेव नहीं होती; पन्ना बदलते ही ख़त्म.
// इस बीच आया मालिक वाला data (सबका वेतन/आधार) ख़त्म होते ही फ़ोन से मिट जाता है.
let tmp = null;
export function unlockAs(session) {
  if (session?.token) {
    tmp = { token: session.token, path: window.location.pathname, till: Date.now() + 30 * 60000 };
    try { localStorage.setItem('vpPurge', '0'); } catch { /* storage बंद */ }     // ऐप बीच में बंद हो जाए तो अगली बार खुलते ही साफ़
  } else if (tmp) { tmp = null; purgePrivate(); clearApiCache(); }
}
function tokenNow() {
  if (tmp) {
    if (tmp.path === window.location.pathname && Date.now() < tmp.till) return tmp.token;
    unlockAs(null);
  }
  return getAssistSession()?.token || '';
}

/** 🆕 ⏳ OTP के 6 घंटे पूरे. used = जिस token पर सर्वर ने मना किया (इस बीच नया login हो चुका हो तो उसे मत छेड़ो) */
/** 🆕 👆 इस फ़ोन की चाबी किसी और फ़ोन से हटा दी गई → यहाँ के निशान भी मिटें, बेकार बटन न दिखे */
export function keyGone() { try { const u = JSON.parse(localStorage.getItem('vpPasskeyLast') || 'null')?.uid; if (u) ['vpPasskey:', 'vpOtpTrust:'].forEach(k => localStorage.removeItem(k + u)); } catch { /* storage बंद */ } }
export function otpOver(msg, used, gone) {
  const now = getAssistSession()?.token;
  if (gone && now === used) keyGone();
  if (!now || !used || now === used) window.dispatchEvent(new CustomEvent('vp-otp-over', { detail: msg }));
}
const realFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
  const url = typeof input === 'string' ? input : (input?.url || String(input));
  if (!HOSTS.some(h => url.startsWith(h))) return realFetch(input, init);
  const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
  if (!headers.has('Authorization')) {
    const token = tokenNow();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }
  return realFetch(input, { ...init, headers }).then(res => {
    if (res.status === 401 && !url.includes('/api/auth/')) {
      const used = (headers.get('Authorization') || '').slice(7);
      res.clone().json().catch(() => ({})).then(d => (d?.code === 'OTP_REQUIRED' ? otpOver(d.error, used, d.gone) : window.dispatchEvent(new Event('vp-401'))));
    }
    // 🆕 कुछ भी सेव हुआ (फ़ॉर्म, import, रसीद, हाज़िरी…) → खुला हुआ Dashboard तुरंत ताज़ा
    if (res.ok && !/^(GET|HEAD)$/i.test(init?.method || input?.method || 'GET') && !/\/api\/(assistant|auth|push|messages|reminder-push|home)/.test(url)) window.dispatchEvent(new Event('vp-saved'));
    return res;
  });
};

/** logout: सर्वर से आया data जो browser के cache में पड़ा है, मिटा दो */
export function clearApiCache() {
  try { window.caches?.keys().then(ks => ks.filter(k => k.includes('-api-')).forEach(k => caches.delete(k))).catch(() => {}); } catch { /* cache नहीं */ }
}

/** स्टाफ़ के फ़ोन पर पहले सबका वेतन/आधार रखा रह जाता था — एक बार साफ़ (पन्ना खुलते ही सही data फिर आ जाता है) */
export function purgePrivate(force, all) {
  try {
    const role = JSON.parse(localStorage.getItem('vpSession') || '{}')?.role;
    if (!force && (role === 'admin' || localStorage.getItem('vpPurge') === '1')) return;
    ['staffPayments', 'staffIncentives', 'staffAttendance', 'staffData'].forEach(k => localStorage.removeItem(k));
    if (all) ['sharedCustomerData', 'invoices', 'partsInventory', 'customerServiceData', 'followUpLog', 'vpCustomers', 'vp_customers'].forEach(k => localStorage.removeItem(k));
    if (force) Object.keys(localStorage).filter(k => k.startsWith('vp_home_')).forEach(k => localStorage.removeItem(k));      // Dashboard का याद रखा हिसाब
    localStorage.setItem('vpPurge', '1');
  } catch { /* storage बंद */ }
}
purgePrivate();
