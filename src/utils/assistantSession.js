// ════════════════════════════════════════════════════════════════════════════
// src/utils/assistantSession.js — 🆕 सहायक की पहचान (token) — बहुत छोटी file
// ════════════════════════════════════════════════════════════════════════════
// Login के समय PIN/password सर्वर (/api/assistant/session) पर जाँचा जाता है और
// एक token मिलता है (🆕 OTP के 6 घंटे तक). सहायक हर डेटा-सवाल इसी token से पूछता है, ताकि
// कौन क्या देखे — यह सर्वर तय करे, सिर्फ़ बटन छिपाना नहीं.
//
// ⚠️ PIN/password कहीं सेव नहीं होता — सिर्फ़ token.
// ════════════════════════════════════════════════════════════════════════════
import { api } from './apiConfig';
import { savePerms } from './perms';      // 🆕 🔐

const KEY = 'vpAssistToken';

export function getAssistSession() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    return s && s.token ? s : null;
  } catch { return null; }
}

/** 🆕 ⏳ सर्वर का "कब तक" इस फ़ोन की घड़ी में (फ़ोन की घड़ी आगे-पीछे हो तो भी बचा समय सही रहे) */
export const phoneTime = d => (d?.otpUntil ? d.otpUntil - (d.now || Date.now()) + Date.now() : 0);

/** 🆕 login / password बदलने पर सर्वर से मिली पहचान सेव */
export function saveAssistSession(data) {
  const s = { token: data.token, tier: data.tier, name: data.name, allowed: data.allowed || [], at: Date.now(), otpUntil: phoneTime(data), keep: !!data.keep };      // 🆕 otpUntil: OTP के 6 घंटे कब तक
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  if (data.perms || s.tier === 'owner') savePerms(data.perms || null);
  return s;
}

/** 🆕 इस फ़ोन/ब्राउज़र की अपनी गुप्त पहचान — "जुड़ा हुआ फ़ोन" इसी से पहचाना जाता है */
export function devId() {
  try {
    let d = localStorage.getItem('vpDev');
    if (!d) {
      d = Array.from(crypto.getRandomValues(new Uint8Array(18)), b => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem('vpDev', d);
    }
    return d;
  } catch { return ''; }
}

/** 🆕 फ़ोन पर लिखी भूमिका और सर्वर की पहचान अलग-अलग? (किसी ने फ़ोन में role बदला) → दोबारा login */
export function wrongRole(role) {
  const s = getAssistSession();
  return !!s?.tier && (s.tier === 'owner') !== (role === 'admin');
}

export function clearAssistSession() {
  try { localStorage.removeItem(KEY); } catch {}
  savePerms(null);
}

/**
 * PIN/password से token लो.
 *   requestAssistSession({ mode:'staff', staffId, pin })      pin = login password (या पुराना PIN)
 *   requestAssistSession({ mode:'admin', password })
 * गड़बड़ी पर हिंदी संदेश वाला Error.
 */
export async function requestAssistSession(body) {
  let res;
  try {
    res = await fetch(api('/api/assistant/session'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dev: devId(), ...body }),
    });
  } catch {
    throw new Error('Server से connection नहीं हुआ — थोड़ी देर बाद फिर कोशिश करें।');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) throw new Error(data.error || 'पहचान नहीं हो सकी।');
  return saveAssistSession(data);
}
