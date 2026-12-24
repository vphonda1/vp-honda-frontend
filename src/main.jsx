// ════════════════════════════════════════════════════════════════════════════
// src/main.jsx — शुरुआत: कौन सा ऐप खुलेगा, बस इतना
// ════════════════════════════════════════════════════════════════════════════
//   /my …      → 📱 ग्राहक ऐप (customer/main.jsx)
//   बाक़ी सब   → मालिक और स्टाफ़ वाला ऐप (staffMain.jsx)
// दोनों अलग-अलग download होते हैं: ग्राहक के फ़ोन पर दुकान वाला ऐप नहीं जाता, और स्टाफ़ का ऐप इससे भारी नहीं होता.
// ⚠️ file के नाम के बड़े-छोटे अक्षर ठीक यही रखें (Vercel पर App.jsx और app.jsx अलग हैं).
// ════════════════════════════════════════════════════════════════════════════
const my = /^\/my(\/|$)/.test(window.location.pathname);
if (my) {      // public/my/index.html न चले और यही पन्ना खुले, तब भी "फ़ोन में रखें" ग्राहक ऐप का ही बने
  document.querySelector('link[rel="manifest"]')?.setAttribute('href', '/my/app.webmanifest'); document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', 'VP Honda सेवा'); document.body.style.background = '#f4f5f8';
  if (window.location.pathname !== '/my/') window.history.replaceState(null, '', `/my/${window.location.search}${window.location.hash}`);
}
(my ? import('./customer/main') : import('./staffMain')).then(() => { try { sessionStorage.removeItem('vpBoot'); } catch { /* */ } }).catch(e => {
  // नया upload अभी-अभी हुआ और फ़ोन के पास पुराना पता है → एक बार अपने-आप ताज़ा
  let once = false; try { once = sessionStorage.getItem('vpBoot') === '1'; sessionStorage.setItem('vpBoot', '1'); } catch { once = true; }
  if (!once) { window.location.reload(); return; }
  console.error('[boot]', e); document.getElementById('root').innerHTML = '<p style="padding:40px 20px;text-align:center;font:600 17px system-ui;color:#64748b">ऐप नहीं खुला। internet जाँचें और पन्ना नीचे खींचकर ताज़ा करें।</p>';
});
