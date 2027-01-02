// utils/appShare.js — 📤 ग्राहक ऐप का link और QR: भेजना, फ़ोटो बनाना, छापना 🆕
// स्टाफ़ और ग्राहक दोनों के ऐप इसे इस्तेमाल करते हैं (components/ShareApp.jsx). QR ख़ुद यहीं बनता है (utils/qr.js), बाहर की किसी website से नहीं.
// link में किसी ग्राहक का नंबर या पहचान नहीं होती: जो खोलेगा वह अपने मोबाइल के code से ही अंदर आएगा.
import { qrMatrix } from './qr';

export const LINK = 'https://vp-honda-frontend.vercel.app/my/?i=1';      // i=1 → खुलते ही "फ़ोन में रखें" वाला डिब्बा सबसे ऊपर
export const TEXT = `V P HONDA, भोपाल का ऐप 📱\n\n• सर्विस बुक करें, तारीख़ की याद पाएँ\n• अपनी गाड़ी की पूरी जानकारी देखें\n• सीधे हमसे बात करें\n\nयह link खोलें और "फ़ोन में रखें" दबाएँ:\n${LINK}`;
const enc = encodeURIComponent, ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
export const waUrl = (p = '') => `https://wa.me/${p ? `91${p}` : ''}?text=${enc(TEXT)}`;
export const smsUrl = (p = '') => `sms:${p ? `+91${p}` : ''}${ios() ? '&' : '?'}body=${enc(`V P HONDA का ऐप: ${LINK}`)}`;
export const mailUrl = () => `mailto:?subject=${enc('V P HONDA का ऐप')}&body=${enc(TEXT)}`;
export async function copyLink() { try { await navigator.clipboard.writeText(LINK); return true; } catch { const t = document.createElement('textarea'); t.value = LINK; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* नहीं हुआ */ } t.remove(); return ok; } }

/** पूरा poster: A4 के नाप में, दीवार या काउंटर पर लगाने लायक. → canvas */
export async function poster() {
  const W = 1240, H = 1754, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), F = '"Noto Sans Devanagari","Nirmala UI",Mangal,system-ui,sans-serif', say = (t, y, s, col, w = 700) => { g.font = `${w} ${s}px ${F}`; g.fillStyle = col; g.textAlign = 'center'; g.fillText(t, W / 2, y, W - 120); };
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); const r = g.createLinearGradient(0, 0, W, 430); r.addColorStop(0, '#e0122f'); r.addColorStop(1, '#7d0a1e'); g.fillStyle = r; g.fillRect(0, 0, W, 430);
  const logo = await new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = '/logo.png'; }); if (logo) { g.save(); g.beginPath(); g.arc(W / 2, 112, 72, 0, 7); g.fillStyle = '#fff'; g.fill(); g.clip(); const k = Math.min(128 / logo.width, 128 / logo.height); g.drawImage(logo, W / 2 - logo.width * k / 2, 112 - logo.height * k / 2, logo.width * k, logo.height * k); g.restore(); }
  say('V P HONDA', 268, 76, '#fff', 800); say('आपकी गाड़ी का ऐप, आपके फ़ोन में', 352, 46, '#ffe3e7'); 
  const m = qrMatrix(LINK), n = m.length, px = Math.floor(660 / (n + 8)), S = px * (n + 8), x0 = Math.round((W - S) / 2), y0 = 480; g.fillStyle = '#c8102e'; g.fillRect(x0 - 14, y0 - 14, S + 28, S + 28); g.fillStyle = '#fff'; g.fillRect(x0, y0, S, S); g.fillStyle = '#000'; m.forEach((l, y) => l.forEach((on, x) => { if (on) g.fillRect(x0 + (x + 4) * px, y0 + (y + 4) * px, px, px); }));
  const y1 = y0 + S + 92; say('फ़ोन के कैमरे से scan करें', y1, 58, '#c8102e', 800);
  ['1. कैमरा QR पर रखें, ऊपर आया link दबाएँ', '2. "फ़ोन में रखें" दबाएँ', '3. मोबाइल नंबर डालें, code भरें'].forEach((t, i) => say(t, y1 + 84 + i * 62, 40, '#17202e', 600));
  say('सर्विस बुकिंग · सर्विस की याद · गाड़ी की पूरी जानकारी', H - 120, 36, '#5c6675', 600); say('नरसिंहगढ़ रोड, परवलिया सड़क, भोपाल · 97133 94738', H - 62, 34, '#5c6675', 600); return c;
}
const blobOf = async () => { const c = await poster(); return new Promise(ok => c.toBlob(ok, 'image/png')); };
/** QR वाली फ़ोटो दूसरे ऐप में भेजो (Instagram, group…) → 'sent' | 'saved' */
export async function sharePic() { const f = new File([await blobOf()], 'VP_Honda_App_QR.png', { type: 'image/png' }); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], text: TEXT }); return 'sent'; } catch (e) { if (e?.name === 'AbortError') return 'no'; } } return savePic(); }
export async function savePic() { const u = URL.createObjectURL(await blobOf()), a = document.createElement('a'); a.href = u; a.download = 'VP_Honda_App_QR.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return 'saved'; }
/** A4 पर छापो. खिड़की पहले खुले, वरना फ़ोन उसे popup मानकर रोक देता है */
export async function printPoster() { const w = window.open('', '_blank'); if (!w) throw new Error('Popup बंद है। browser में इस ऐप के popup चालू करें।'); const u = (await poster()).toDataURL('image/png'); w.document.write(`<!DOCTYPE html><html><head><title>VP Honda App QR</title><style>@page{size:A4;margin:0}body{margin:0}img{display:block;width:100%;max-width:210mm;margin:0 auto}</style></head><body><img src="${u}" onload="setTimeout(function(){print()},250)"></body></html>`); w.document.close(); }
