// ════════════════════════════════════════════════════════════════════════════
// src/utils/assistantSession.js — 🆕 सहायक की पहचान (token) — बहुत छोटी file
// ════════════════════════════════════════════════════════════════════════════
// Login के समय PIN/password सर्वर (/api/assistant/session) पर जाँचा जाता है और
// एक token मिलता है (30 दिन). सहायक हर डेटा-सवाल इसी token से पूछता है, ताकि
// कौन क्या देखे — यह सर्वर तय करे, सिर्फ़ बटन छिपाना नहीं.
//
// ⚠️ PIN/password कहीं सेव नहीं होता — सिर्फ़ token.
// ════════════════════════════════════════════════════════════════════════════
import { api } from './apiConfig';

const KEY = 'vpAssistToken';

export function getAssistSession() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    return s && s.token ? s : null;
  } catch { return null; }
}

export function clearAssistSession() {
  try { localStorage.removeItem(KEY); } catch {}
}

/**
 * PIN/password से token लो.
 *   requestAssistSession({ mode:'staff', staffId, pin })
 *   requestAssistSession({ mode:'admin', password })
 * गड़बड़ी पर हिंदी संदेश वाला Error.
 */
export async function requestAssistSession(body) {
  let res;
  try {
    res = await fetch(api('/api/assistant/session'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    });
  } catch {
    throw new Error('Server से connection नहीं हुआ — थोड़ी देर बाद फिर कोशिश करें।');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) throw new Error(data.error || 'पहचान नहीं हो सकी।');
  const s = { token: data.token, tier: data.tier, name: data.name, allowed: data.allowed || [], at: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  return s;
}
