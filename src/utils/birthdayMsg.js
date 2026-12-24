// ════════════════════════════════════════════════════════════════════════════
// utils/birthdayMsg.js — 🎂 🆕 जन्मदिन का संदेश और नाम वाला card
// संदेश के शब्द सर्वर से आते हैं (backend utils/birthday.js); मालिक जन्मदिन पेज से बदलते हैं.
// ════════════════════════════════════════════════════════════════════════════
const HI = /[\u0900-\u097F]/;
/** "RAMESH KUMAR" → "Ramesh Kumar" */
export const nice = s => (HI.test(s || '') ? String(s).trim() : String(s || '').trim().toLowerCase().replace(/(^|[\s.])([a-z])/g, (_, a, b) => a + b.toUpperCase()));
export const wishText = (r, m, kind) => {
  const t = kind === 'jan1' ? m.jan1 : r.of && !r.own ? m.nom : m.cust;                                   // 🆕 r.own: नॉमिनी का अपना नंबर है, संदेश सीधे उन्हें
  return `${t.replace(/\{नाम\}/g, nice(r.name)).replace(/\{ग्राहक\}/g, nice((!r.own && r.of) || r.name)).replace(/\{रिश्ता\}/g, r.say || 'आपके परिवार से')}${m.offer ? `\n\n🎁 ${m.offer}` : ''}${m.foot || ''}`;
};
export const waLink = (ph, text) => `https://wa.me/${ph ? `91${ph}` : ''}?text=${encodeURIComponent(text)}`;

/** 🖼️ 1080×1080 card, फ़ोन पर ही बनता है. लौटाता है File */
export async function wishCard(r) {
  const S = 1080, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), F = "'Noto Sans Devanagari','Mangal','Nirmala UI',system-ui,sans-serif";
  const g = x.createLinearGradient(0, 0, S, S); g.addColorStop(0, '#1e1b4b'); g.addColorStop(.55, '#9f1239'); g.addColorStop(1, '#DC0000'); x.fillStyle = g; x.fillRect(0, 0, S, S);
  let seed = [...String(r.k || r.name)].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) >>> 0, 7); const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) % 1000) / 1000, CO = ['#facc15', '#38bdf8', '#4ade80', '#f472b6', '#ffffff'];
  for (let i = 0; i < 130; i++) { const px = rnd() * S, py = rnd() * S; if (px > 150 && px < 930 && py > 300 && py < 880) continue; x.save(); x.translate(px, py); x.rotate(rnd() * 6.3); x.globalAlpha = .85; x.fillStyle = CO[Math.floor(rnd() * 5)]; if (i % 3) x.fillRect(-9, -4, 18, 8); else { x.beginPath(); x.arc(0, 0, 7, 0, 7); x.fill(); } x.restore(); }
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = `150px ${F}`; x.fillText('🎂', S / 2, 270);
  x.fillStyle = '#fde68a'; x.font = `800 84px ${F}`; x.fillText('जन्मदिन मुबारक हो', S / 2, 440);
  const name = nice(r.name); let fs = 104; do { x.font = `900 ${fs}px ${F}`; fs -= 6; } while (x.measureText(name).width > 900 && fs > 40); x.fillStyle = '#fff'; x.fillText(name, S / 2, 590);
  x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(S / 2 - 140, 640, 280, 4);
  x.fillStyle = '#fff'; x.font = `500 44px ${F}`; x.fillText('आपका हर दिन ख़ुशियों से भरा हो,', S / 2, 725); x.fillText('और हर सफ़र सुरक्षित रहे।', S / 2, 790);
  x.fillStyle = '#fff'; x.fillRect(0, 900, S, 180); x.fillStyle = '#DC0000'; x.textAlign = 'left';
  await new Promise(ok => { const im = new Image(); im.onload = () => { x.drawImage(im, 60, 925, 130, 130); ok(); }; im.onerror = ok; im.src = '/logo.png'; setTimeout(ok, 3000); });
  x.font = `900 58px ${F}`; x.fillText('VP HONDA परिवार', 215, 985); x.fillStyle = '#334155'; x.font = `600 33px ${F}`; x.fillText('परवलिया सड़क, भोपाल · 📞 9713394738', 215, 1037);
  const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .88)); if (!b) throw new Error('card नहीं बना'); return new File([b], `Birthday_${name.replace(/[^\w\u0900-\u097F]+/g, '_')}.jpg`, { type: 'image/jpeg' });
}
