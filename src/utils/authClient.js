// ════════════════════════════════════════════════════════════════════════════
// src/utils/authClient.js — 🆕 🔐 login की सर्वर से बातचीत (बहुत छोटी file)
// ════════════════════════════════════════════════════════════════════════════
//   authPost('/login', {...})     → सर्वर का जवाब; गड़बड़ी पर हिंदी संदेश वाला Error
//   await checkOwner(password)    → पन्नों के "Admin password" ताले — true / false (संदेश ख़ुद दिखाता है)
//   await checkSession()          → 'out' = यह login अब नहीं चलेगा, दोबारा login कराओ. 🆕 '🔐 …' = OTP के 6 घंटे पूरे (यही संदेश दिखाओ)
// ⚠️ password यहाँ या code में कहीं नहीं लिखा जाता — जाँच सिर्फ़ सर्वर करता है.
// ════════════════════════════════════════════════════════════════════════════
import { api } from './apiConfig';
import { getAssistSession, saveAssistSession, devId } from './assistantSession';
import { unlockAs, purgePrivate, otpOver, keyGone } from './apiGuard';
import { savePerms } from './perms';

const mySession = () => { try { return JSON.parse(localStorage.getItem('vpSession') || 'null'); } catch { return null; } };

export async function authPost(path, body = {}) {
  // अपनी पहचान. कर्मचारियों के login वाले दो काम मालिक की खुली पहचान से (apiGuard ख़ुद लगाता है)
  const token = /^\/staff-(list|reset)$/.test(path) ? '' : getAssistSession()?.token;
  let res;
  try {
    res = await fetch(api('/api/auth' + path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ dev: devId(), ...body }),
    });
  } catch {
    throw new Error('सर्वर से connection नहीं हुआ — internet जाँचें और थोड़ी देर बाद फिर करें।');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && data.code === 'OTP_REQUIRED' && token && !path.startsWith('/passkey/login')) otpOver(data.error, token, data.gone);      // 🆕 ⏳
    const msg = res.status === 404 && data.error === 'Route not found'
      ? 'सर्वर पर नया login अभी नहीं चढ़ा — backend की files भी डालें।' : data.error;
    throw Object.assign(new Error(msg || 'सर्वर पर गड़बड़ी — थोड़ी देर बाद फिर करें।'), { status: res.status, data });
  }
  return data;
}

/** इस फ़ोन का notification-पता — OTP सिर्फ़ ऐसे फ़ोन पर आता है जो login होकर जुड़ा हो */
export async function pushEndpoint() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    return (await reg?.pushManager?.getSubscription())?.endpoint || '';
  } catch { return ''; }
}

export async function checkOwner(password) {
  if (!password) return false;
  try {
    const d = await authPost('/owner-check', { password });
    if (mySession()?.role === 'admin') saveAssistSession(d.session); else unlockAs(d.session);
    return true;
  } catch (e) { alert(e.message); return false; }
}

export async function checkSession() {
  const u = mySession();
  if (!u?.role) { try { return localStorage.getItem('vpDev') ? 'out' : ''; } catch { return ''; } }      // 🆕 दूसरे tab में logout हो चुका → यहाँ भी (storage ही बंद हो तो नहीं)
  try {
    const d = await authPost('/me', { role: u.role, endpoint: await pushEndpoint() });
    if (d.ok && d.role === u.role) { if (d.renew) saveAssistSession(d.renew); savePerms(d.role === 'staff' ? d.perms || null : null); window.dispatchEvent(new CustomEvent('vp-me', { detail: d })); if (d.otp) window.dispatchEvent(new Event('vp-otp')); return ''; }
    if (d.closed) purgePrivate(true, true);          // काम छोड़ चुके का फ़ोन — data साफ़
    if (d.gone) keyGone();      // 🆕
    return d.code === 'OTP_REQUIRED' ? `🔐 ${d.error}` : d.ok || d.canLogin ? 'out' : '';
  } catch { return ''; }                       // internet / सर्वर बंद → काम चलता रहे
}
