// ════════════════════════════════════════════════════════════════════════════
// utils/reminderText.js — 🆕 💬 हर रिमाइंडर का WhatsApp संदेश (Reminders पेज)
// ════════════════════════════════════════════════════════════════════════════
// भेजने से पहले WhatsApp में संदेश बदला जा सकता है. शब्द बदलने हों तो यहीं बदलें.
// ════════════════════════════════════════════════════════════════════════════
const MON = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
export const longDay = s => (/^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? `${Number(s.slice(8, 10))} ${MON[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}` : '');
const km = n => `${Number(n).toLocaleString('en-IN')} KM`;
const HI = ['', 'पहली', 'दूसरी', 'तीसरी', 'चौथी', 'पाँचवीं', 'छठी', 'सातवीं'];
export const nthHindi = n => HI[n] || (n ? `${n}वीं` : 'अगली');
const FOOT = '\n\n📍 *V P HONDA*\nनरसिंहगढ़ रोड, परवलिया सड़क, भोपाल\n📞 9713394738';

export function waText(r) {
  const name = String(r.customerName || '').replace(/^\d+\s*/, '').trim().split(/\s+/)[0] || '', hi = `नमस्ते ${name ? name.charAt(0) + name.slice(1).toLowerCase() : ''} जी 🙏\n\n`;
  const car = [r.vehicle, /^[A-Z]{2}\d/.test(r.regNo || '') ? `(${r.regNo})` : ''].filter(Boolean).join(' ') || 'गाड़ी', d = r.daysRemaining, due = longDay(r.dueDate);
  if (r.type === 'service') {
    const which = `${nthHindi(r.serviceNo)}${r.kind === 'FREE' ? ' (मुफ़्त)' : ''} सर्विस`;
    if (r.lapsed) return `${hi}आपकी *${car}* की पिछली सर्विस ${r.lastDate ? longDay(r.lastDate) : 'काफ़ी समय पहले'} को हुई थी। अब उसकी सर्विस काफ़ी समय से बाक़ी है।\n\nसमय पर सर्विस से माइलेज और इंजन दोनों ठीक रहते हैं। कब लाना चाहेंगे, बता दें, हम समय रख देंगे।${FOOT}`;
    return `${hi}आपकी *${car}* की *${which}* ${d < 0 ? 'का समय निकल चुका है' : d === 0 ? 'का समय आज है' : 'का समय आ रहा है'}।\n\n📅 तारीख़: ${due}${r.dueKm ? `\n🏍️ या ${km(r.dueKm)} पूरे होने पर, जो पहले हो` : ''}${r.lastDate ? `\n🔧 पिछली सर्विस: ${longDay(r.lastDate)}${r.lastKm ? `, ${km(r.lastKm)}` : ''}` : ''}\n\nकब लाना चाहेंगे, बता दें, हम आपके लिए समय रख देंगे।${FOOT}`;
  }
  if (r.type === 'insurance-renewal') return `${hi}आपकी *${car}* का *बीमा* ${d < 0 ? `*${due} को ख़त्म हो चुका है*` : d === 0 ? '*आज ख़त्म हो रहा है*' : `*${due} को ख़त्म हो रहा है*`}।\n\n${d < 0 ? 'बिना बीमा गाड़ी चलाने पर चालान कटता है और दुर्घटना में कोई मदद नहीं मिलती।' : 'समय पर renew कराने से No Claim Bonus भी बना रहता है।'} हमारे यहाँ renewal उसी समय हो जाता है, बस RC की फ़ोटो भेज दें।${FOOT}`;
  if (r.need === 'ins') return `${hi}आपकी *${car}* का *बीमा* अभी बाक़ी है। बीमा होने के बाद ही RTO (नंबर) का काम शुरू होगा।\n\nजो काग़ज़ बाक़ी हों (आधार, PAN, नॉमिनी का नाम और जन्म तारीख़), कृपया आज ही भेज दें।${FOOT}`;
  if (r.type === 'insurance') return `${hi}आपकी *${car}* का *RTO रजिस्ट्रेशन* अभी बाक़ी है।\n\n📅 आख़िरी दिन: ${due}${d < 0 ? '\n⚠️ इसके बाद से पेनल्टी लग रही है।' : ''}\n\nजो काग़ज़ बाक़ी हों (आधार, फ़ोटो, पते का प्रमाण), कृपया जल्दी भेज दें।${FOOT}`;
  if (r.type === 'payment') return `${hi}आपकी *${car}* का *₹${Number(r.amount || 0).toLocaleString('en-IN')}* भुगतान बाक़ी है।${due ? `\n\n📅 तय तारीख़: ${due}` : ''}\n\n💳 UPI: 43679689022@sbi (V P HONDA)\nभुगतान के बाद उसका स्क्रीनशॉट यहीं भेज दें। अगर कर चुके हैं तो बता दें, हम हिसाब मिला लेंगे।${FOOT}`;
  if (r.type === 'booking') return `${hi}${d === 0 ? 'आज' : d === 1 ? 'कल' : due} आपकी ${r.title.replace(/^📅\s*/, '')} तय है।\n\nआने में देर हो या दिन बदलना हो तो बता दें।${FOOT}`;
  if (r.source === 'lead') return `${hi}आपने हमारे यहाँ ${r.vehicle ? `*${r.vehicle}*` : 'गाड़ी'} की जानकारी ली थी। दाम, रंग और फ़ाइनेंस की पूरी जानकारी के लिए बताएँ, कब बात करना ठीक रहेगा?${FOOT}`;
  return `${hi}V P HONDA की तरफ़ से ${r.title ? `"${String(r.title).replace(/^[^\p{L}\p{N}]+/u, '')}" के बारे में ` : ''}आपसे बात करनी थी। कब call करना ठीक रहेगा?${FOOT}`;
}
/** 🔩 कम पड़ने वाले parts की सूची — supplier को भेजने के लिए */
export const partsText = l => `*V P HONDA* — ये parts चाहिए:\n\n${l.map((p, i) => `${i + 1}. ${p.name} (${p.code}) × ${p.short || p.need}`).join('\n')}\n\nकब तक मिल जाएँगे?`;
