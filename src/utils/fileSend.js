// ════════════════════════════════════════════════════════════════════════════
// utils/fileSend.js — 📤 तैयार file उतारना, फ़ोन की share खिड़की से भेजना, ईमेल के लिए बदलना 🆕   (CA वाले तीनों हिस्से यही इस्तेमाल करते हैं)
// ════════════════════════════════════════════════════════════════════════════
export const kb = n => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`);
export const down = f => { const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); };
export const b64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split('base64,')[1] || ''); r.onerror = no; r.readAsDataURL(f); });
/** फ़ोन का WhatsApp PDF लेता है. Chrome Excel सीधे नहीं भेजने देता, तब Excel share के बाद अलग से उतरती है (पहले उतारें तो कुछ फ़ोन share की खिड़की नहीं खोलते) */
export async function shareFiles(files, title, text) {
  const can = l => { try { return !!l.length && !!navigator.canShare?.({ files: l }); } catch { return false; } }, go = can(files) ? files : files.filter(f => can([f])), rest = files.filter(f => !go.includes(f)), all = l => l.forEach((f, i) => setTimeout(() => down(f), i * 700));
  if (!can(go)) { all(files); return { sent: false, msg: `✅ ${files.length} file उतर गईं। WhatsApp या ईमेल में 📎 से जोड़ें।` }; }
  try { await navigator.share({ files: go, title, text }); all(rest); return { sent: true, msg: rest.length ? '✅ PDF चली गई। Excel फ़ोन में उतर गई है, उसे उसी chat में 📎 से जोड़ दें।' : '✅ भेज दिया।' }; }
  catch (e) { if (e.name === 'AbortError') return { sent: false, msg: '' }; all(files); return { sent: false, msg: 'फ़ोन ने सीधे नहीं भेजा, इसलिए file उतार दी हैं। WhatsApp में 📎 से जोड़ें।' }; }
}
