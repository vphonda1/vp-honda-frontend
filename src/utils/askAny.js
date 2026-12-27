// ════════════════════════════════════════════════════════════════════════════
// utils/askAny.js — ✨ "कुछ भी पूछो": सवाल से जवाब तक का पूरा रास्ता 🆕   (components/HelpAssistant.jsx से)
// ════════════════════════════════════════════════════════════════════════════
// क्रम:  आवाज़ की ग़लतियाँ सुधारो → नमस्ते / तारीख़ / जोड़-घटाव → "… खोलो" → किसी ग्राहक का नाम या नंबर →
//        ज़्यादा तरह के हिसाब (दाम, महीना, रंग, Quotation …) → पेज का नाम → पुराने नियम (helpKnowledge) → गाइड → मिलता-जुलता सब
// कोई भी सवाल ख़ाली नहीं लौटता: ठीक जवाब न हो तो सबसे नज़दीकी ग्राहक, पेज, पार्ट और गाइड दिखते हैं.
// आँकड़े हमेशा सर्वर से; कौन क्या देखे, सर्वर तय करता है. यहाँ कोई AI नहीं.
// ════════════════════════════════════════════════════════════════════════════
import { normalize, routeQuestion, parseReportQuestion, parseDataQuestion, searchHelp, GUIDE_BY_KEY, MODEL_NAMES, PART_NAMES, HELP_PHONE, bestMore, moreAnswer, topMore, alike } from './helpKnowledge';
import { pageOf, findPages, PAGES } from './askPages';
import { bestPage, pageAnswer, pageNamed } from './helpPages';      // 🆕 📄 हर पेज के हर तरह के सवाल

// ── 1) mic जो अक्सर ग़लत लिखता है ───────────────────────────────────────────────
const FIX = [[/\b(?:battery|बैटरी)\s*(?:number|no|नंबर)(?=\s|$)|(^|\s)बैटरी\s*(?:number|no|नंबर)(?=\s|$)/gi, ' बैटरी नंबर '], [/\bआर\s*टी\s*ओ\b|(^|\s)आर टी ओ(?=\s|$)|\br\s*t\s*o\b/gi, ' rto '], [/(^|\s)(ई|इ)\s*(डब्ल्यू|डब्लू|डबल्यू)(?=\s|$)|\be w\b/gi, ' ew '], [/(^|\s)ई\s*एम\s*आई(?=\s|$)/g, ' emi '], [/(^|\s)पी\s*डी\s*एफ(?=\s|$)/g, ' pdf '], [/(^|\s)एस\s*ओ\s*पी(?=\s|$)/g, ' sop '], [/(^|\s)जी\s*पी\s*एस(?=\s|$)/g, ' gps '],
  [/डाउन\s*(पेमेंट|पेमेन्ट|पैमेंट)|down\s*-?\s*payment/gi, ' डाउन पेमेंट '], [/(पेमेन्ट|पैमेंट|पैमेन्ट|पेयमेंट|pement|paymant|paymnt)/gi, 'पेमेंट'], [/(रिसेप्टर|रिसिप्ट|रिसेप्ट|रिसीट|रिसिट|रिसीव्ड|रीसिप्ट|reciept|recipt)/gi, 'रसीद'], [/(बेलेंस|बैलेन्स|बेलेन्स|बैलंस|ballance|balence)/gi, 'बैलेंस'], [/(इन्शुरन्स|इंश्योरेन्स|इंसुरेंस|इन्सुरेंस|इंशोरेंस|इन्शुरेंस|insurence|insurense|insurans)/gi, 'insurance'], [/(सेलरी|सैलेरी|सेलेरी|sallary|sallery|sailary)/gi, 'सैलरी'], [/(अटेंडेंस|अटेंडेन्स|अटेन्डेंस|attendence)/gi, 'attendance'], [/(इस्टॉक|स्टोक|सटॉक|स्टाक)/g, 'स्टॉक'], [/(कोटेसन|कोटेशन|क्वोटेशन|qoutation|quatation|kotation)/gi, 'कोटेशन'], [/(सर्विश|सर्विसे|सरविस|servis|servise)(?=\s|$)/gi, 'सर्विस'], [/(डेशबोर्ड|डैसबोर्ड|देशबोर्ड|dashbord)/gi, 'डैशबोर्ड'], [/(कलेंडर|केलेंडर|calender)/gi, 'कैलेंडर'], [/(कस्टमार|कस्टूमर|costumer|custmer)/gi, 'ग्राहक'], [/(स्टेटमेन्ट)/g, 'स्टेटमेंट'], [/(मुनाफ़ा|मुनाफा|प्राफिट|प्रोफिट|प्रॉफिट|प्रॉफ़िट)/g, 'मुनाफ़ा'],
  [/आज तक/g, 'अब तक'], [/(^|\s)टोटल(?=\s|$)/g, '$1कुल'], [/(शाइन|साइन|shine) (सौ|हंड्रेड|हन्ड्रेड|hundred)(?=\s|$)/gi, '$1 100'], [/(एक सौ पच्चीस|सवा सौ|वन ट्वेंटी फाइव)/g, '125'],
  [/(^|\s)पेट (कर|करना|करने|कर दिया|हुआ|हो)/g, '$1पे $2'], [/(^|\s)(सन|son) (ऑफ|आफ|of) /gi, ' '], [/\s(s|w|d)\s*\/\s*o\s/gi, ' '], [/(^|\s)(पुत्र|वल्द|putra) (?=\S)/gi, ' '], [/(^|\s)(पिता|father) (?!का|की|के|को|नाम|कौन|ka|ki|name|naam)(?=\S)/gi, ' ']];
export const tidy = s => FIX.reduce((t, [a, b]) => t.replace(a, b), ` ${String(s || '').normalize('NFC')} `).replace(/\s+/g, ' ').trim();

// ── 2) कब का? "नवंबर में", "2025", "इस साल", "15 दिसंबर" ───────────────────────────
const MON = [['जनवरी', 'jan', 'january'], ['फरवरी', 'feb', 'february'], ['मार्च', 'march'], ['अप्रैल', 'april', 'apr'], ['मई', 'may'], ['जून', 'june', 'jun'], ['जुलाई', 'july', 'jul'], ['अगस्त', 'august', 'aug'], ['सितंबर', 'सितम्बर', 'september', 'sep', 'sept'], ['अक्टूबर', 'अक्तूबर', 'october', 'oct'], ['नवंबर', 'नवम्बर', 'november', 'nov'], ['दिसंबर', 'दिसम्बर', 'december', 'dec']].map(l => l.map(normalize));
const ist = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), p2 = n => String(n).padStart(2, '0');
/** → { range:'2026-11', text: बाक़ी सवाल } या null */
export function whenOf(text) {
  const T = ist(), Y = +T.slice(0, 4), M = +T.slice(5, 7), ws = normalize(text).split(' '); let m = 0, y = 0, d = 0; const out = [];
  ws.forEach((w, i) => { const k = MON.findIndex(l => l.includes(w)); if (k >= 0 && !m) { m = k + 1; if (/^\d{1,2}$/.test(ws[i - 1] || '') && +ws[i - 1] <= 31) { d = +ws[i - 1]; out.pop(); } return; } if (/^20[2-3]\d$/.test(w) && !y) { y = +w; return; } out.push(w); });
  const t = ` ${out.join(' ')} `, thisY = /( इस साल | इस वर्ष | this year | चालू साल )/.test(t), lastY = /( पिछले साल | पिछला साल | last year | बीते साल )/.test(t);
  if (!m && !y && / (अगले|अगला|next|आने वाले) (महीने|महीना|माह|month) /.test(t)) { m = M === 12 ? 1 : M + 1; y = M === 12 ? Y + 1 : Y; return { range: `${y}-${p2(m)}`, text: t.replace(/ (अगले|अगला|next|आने वाले) (महीने|महीना|माह|month) /g, ' ').trim() }; }
  if (thisY || lastY) { if (!y) y = lastY ? Y - 1 : Y; } if (!m && !y) return null;
  const guess = m && !y; if (guess) y = m > M ? Y - 1 : Y;
  return { guess, m, range: m ? `${y}-${p2(m)}${d ? `-${p2(d)}` : ''}` : String(y), text: t.replace(/ (इस|पिछले|पिछला|चालू|बीते|this|last) (साल|वर्ष|year) /g, ' ').replace(/ (साल|year) /g, ' ').trim() };
}

// ── 3) कितना पैसा: "5000 दिए", "5 हज़ार जमा", "₹2,500" ─────────────────────────────
const NUM = Object.fromEntries('एक:1 दो:2 तीन:3 चार:4 पांच:5 पाँच:5 छह:6 छः:6 सात:7 आठ:8 नौ:9 दस:10 ग्यारह:11 बारह:12 पंद्रह:15 बीस:20 पच्चीस:25 तीस:30 चालीस:40 पचास:50 डेढ़:1.5 ढाई:2.5'.split(' ').map(x => { const [a, b] = x.split(':'); return [normalize(a), +b]; }));
const PAID = '(जमा|पे|pay|paid|पेड|दिए|दिये|दिया|दी|दे|मिले|मिला|मिल|चुकाए|चुकाया|चुका|लौटाए|भेजे|भेजा|आए|आया|diye|diya|jama)';
export function moneyOf(text) {
  let t = ` ${String(text).replace(/(\d),(?=\d)/g, '$1')} `, a = 0; const cut = (m, v) => { a = Math.round(v); t = t.replace(m, ' '); };
  let m = t.match(/(?:₹|rs\.?|रु\.?)\s*(\d+(?:\.\d+)?)\s*(हज़ार|हजार|हज़ार|hazar|hajar|k)?(?=\s)/i) || t.match(/\s(\d+(?:\.\d+)?)\s*(हज़ार|हजार|हज़ार|hazar|hajar|k)(?=\s)(?:\s*(?:रुपये|रुपए|रुपया|rupees?|rs))?/i);
  if (m) cut(m[0], +m[1] * (m[2] ? 1000 : 1)); else if ((m = t.match(/\s(\d+)\s*(?:रुपये|रुपए|रुपया|रूपये|रूपए|rupaye|rupees?|rs\.?|\/-)(?=\s)/i))) cut(m[0], +m[1]);
  else if ((m = t.match(/\s(\S+)\s+(हज़ार|हजार|हज़ार|hazar|hajar)(?=\s)/i)) && NUM[normalize(m[1])]) cut(m[0], NUM[normalize(m[1])] * 1000);
  else if ((m = t.match(new RegExp(`\\s(\\d{3,6})\\s+(?:का |की |के )?${PAID}(?=\\s)`, 'i'))) && !new RegExp(`${m[1]}\\s+(का|की|के)\\s`).test(t)) { a = +m[1]; t = t.replace(` ${m[1]} `, ' '); }
  else if ((m = t.match(new RegExp(`${PAID}\\s+(?:कर दो |करो |किए |करना है )?(\\d{3,6})(?=\\s)`, 'i')))) { a = +m[2]; t = t.replace(` ${m[2]} `, ' '); }
  return { amt: a, text: t.replace(/\s+/g, ' ').trim() };
}

// ── 4) छोटी बातें: सर्वर की ज़रूरत नहीं ─────────────────────────────────────────────
const DAYS = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'], MN = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'], inr = n => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
/** सिर्फ़ अंक और + − × ÷ ( ) % — अपना छोटा गणक, eval नहीं */
export function calc(s) {
  const t = String(s).replace(/[,₹=?\s]/g, '').replace(/[x×X]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-'); if (!/^[\d.+\-*/()%]+$/.test(t) || !/\d[+\-*/%]/.test(t) || !/\d/.test(t.slice(1)) || /^\d{2,5}-\d+-/.test(t)) return null;
  let i = 0; const num = () => { if (t[i] === '(') { i++; const v = sum(); if (t[i++] !== ')') throw 0; return v; } if (t[i] === '-') { i++; return -num(); } const m = /^\d+(\.\d+)?|^\.\d+/.exec(t.slice(i)); if (!m) throw 0; i += m[0].length; let v = +m[0]; while (t[i] === '%' && !/[\d(]/.test(t[i + 1] || '')) { i++; v /= 100; } return v; };
  const mul = () => { let v = num(); while ('*/%'.includes(t[i]) && t[i]) { const o = t[i++], w = num(); v = o === '*' ? v * w : o === '/' ? v / w : v % w; } return v; }; const sum = () => { let v = mul(); while ((t[i] === '+' || t[i] === '-')) { const o = t[i++], st = i, w = mul(), pc = t[i - 1] === '%' && t.slice(st, i - 1).match(/^\d+(\.\d+)?$/); const x = pc ? v * w : w; v = o === '+' ? v + x : v - x; } return v; };
  try { const v = sum(); return i === t.length && Number.isFinite(v) ? v : null; } catch { return null; }
}
function small(text, x) {
  const t = ` ${normalize(text)} `, say = s => ({ role: 'bot', kind: 'text', text: s, say: s });
  const p1 = String(text).replace(/,/g, '').match(/^\s*(\d+(?:\.\d+)?)\s*(?:%|प्रतिशत|परसेंट|percent)\s*(?:of|का|ka)?\s*₹?\s*(\d+(?:\.\d+)?)\s*$/i); if (p1) return say(`${inr(+p1[2])} का ${p1[1]}% = ${inr(p1[1] * p1[2] / 100)}।`);
  const pc = String(text).replace(/,/g, '').match(/^\s*₹?(\d+(?:\.\d+)?)\s*(?:का|ka|of|पर|par)?\s*(\d+(?:\.\d+)?)\s*(?:%|प्रतिशत|परसेंट|percent)\s*(?:कितना)?.*$/i); if (pc) return say(`${inr(+pc[1])} का ${pc[2]}% = ${inr(pc[1] * pc[2] / 100)}। जोड़कर ${inr(+pc[1] + pc[1] * pc[2] / 100)}, घटाकर ${inr(pc[1] - pc[1] * pc[2] / 100)}।`);
  const v = calc(text); if (v !== null) return say(`${String(text).trim()} = ${inr(v)}`);
  if (/ (kya haal|क्या हाल|कैसे हो|कैसे हैं|kaise ho|sab theek|सब ठीक|kaisa hai) /.test(t) && t.split(' ').length < 7) return say('सब ठीक है! "आज का हाल" लिखें तो दुकान का पूरा हाल बता दूँ।');
  if (/ (मेरा नाम|mera naam) (क्या|kya) /.test(t)) return say(x.acc?.name ? `आप ${x.acc.name} के login से हैं${x.acc.tierLabel ? ` (${x.acc.tierLabel})` : ''}।` : 'पहले login करें।');
  if (/^ (logout|log out|लॉगआउट|लॉग आउट) /.test(t)) return say('फ़ोन पर ऊपर दाईं तरफ़ ☰ दबाएँ, सबसे नीचे "Logout" है। कंप्यूटर पर ऊपर दाईं तरफ़ ही दिखता है।');
  if (/ (upi|यूपीआई) (id|आईडी|नंबर|number)? ?/.test(t) && t.split(' ').length < 6 && !/ (आया|आए|मिला|कितना|से) /.test(t)) return say('हमारी UPI id: 43679689022@sbi (V P HONDA)।');
  if (/ (दुकान|शोरूम|showroom|वीपी होंडा|vp honda) (का|की|ka|ki) (पता|address|फोन|नंबर|मोबाइल|number|phone|लोकेशन|location) /.test(t)) return say(`V P HONDA, नरसिंहगढ़ रोड, परवलिया सड़क, भोपाल। फ़ोन ${HELP_PHONE}।`);
  if (/^ (hello|hi|hey|hii|helo|नमस्ते|नमस्कार|राम राम|जय हिंद|जय हिन्द|good morning|गुड मॉर्निंग|हेलो|हैलो) ?(जी |ji |सर |sir )?$/.test(t)) return say(`नमस्ते${x.acc?.name ? ` ${x.acc.name}` : ''}! ग्राहक का नाम, मोबाइल के आख़िरी 4 अंक, किसी पेज का नाम या कोई भी सवाल लिखें या बोलें।`);
  if (/^ (धन्यवाद|शुक्रिया|thanks|thank you|thankyou|ok|ओके|ठीक है|अच्छा|बढ़िया|बढिया) $/.test(t)) return say('ठीक है! और कुछ देखना हो तो लिखें या बोलें।');
  if (/ (क्या क्या पूछ|क्या पूछ सकता|क्या पूछूं|kya pooch|तुम कौन|आप कौन|who are you|क्या कर सकते|kya kar sakte) /.test(t) || /^ (मदद|help|madad) $/.test(t)) return { role: 'bot', kind: 'topics', say: 'ये सब पूछ सकते हैं।' };
  if (/ (तारीख|दिन|date|वार) /.test(t) && / (आज|aaj|today) /.test(t) && / (क्या|कौन|कौनसा|kya|what) /.test(t) && t.split(' ').length < 9) { const d = new Date(`${ist()}T12:00:00Z`); return say(`आज ${DAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MN[d.getUTCMonth()]} ${d.getUTCFullYear()} है।`); }
  if (/ (समय|टाइम|time|बजे) /.test(t) && / (क्या|कितने|kya|kitne) /.test(t) && / (हुआ|हो|है|ho|hai|hua|hue) /.test(t) && t.split(' ').length < 7) return say(`अभी ${new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })} बजे हैं।`);
  return null;
}

// ── 4½) आम बोलचाल के शब्द: ये किसी का नाम नहीं (जो सच में नाम होते हैं — लाल, कमल, राज, दया, लक्ष्मी — वे यहाँ नहीं)
const COMMON = new Set(normalize(`खत्म ख़त्म होगा होगी होंगे करूं करूँ उठा बदल लिखें लिखूं लिखूँ डालूं डालूँ निकाले कमीशन सुबह शाम ली लिया लीं ले लो लेकर लूं लेता लेते लेगा लगा लगी लगे लगाओ लगाना लगानी लगाने लगवाना लगवानी लगाई लगती रखना रखनी रखा रखी रखे रखो दिलाना दिलाओ दिलानी दिलवाना होना होनी होने हुआ हुई करवाना करवानी कराना करानी करा कराओ करवाओ किसी कोई बड़ा बड़ी छोटा छोटी कर्जदार कर्ज लक्ष्य target टारगेट goal फंसा फसा फंसे अटका मार्केट market बाजार collection total टोटल काम kaam kam task टास्क बुकिंग booking मीटिंग meeting चेक check इन in आउट out रहता रहती रहा रही आएगा आएगी आएंगे जाएगा जाएगी मिलेगा मिलेगी देगा देगी देंगे किधर kidhar kahan value वैल्यू petrol पेट्रोल घाटा loss view show all sab please info नकद नगद cash कैश online ऑनलाइन upload अपलोड download डाउनलोड black white blue grey silver green yellow red काला काली सफेद नीला नीली ग्रे ऑन रोड road on खडी खडे पडी पडा छोडने छोडना छोडनी वाले वालों वालो walon waalon होनी सकता सकते renew रिन्यू karwana karana karna krna karni kare karo kro lena leni dena deni lagana lagani khatam khatm ho hua hue hui gaya gayi gaye tha thi the hai hain he kya kyu kab kaun kon kitna kitne kitni ka ki ke ko se me mein par pe wala wali wale ek do ne aur bhi to haal theek thik app ऐप एप dikkat दिक्कत खराबी खराब गडबड गडबडी problem प्रॉब्लम समस्या time टाइम समय मेहनत जरूरी जरूरत अर्जेंट urgent जल्दी नाम naam हिसाब hisab खाता khata इधर उधर यहां वहां सामने बाहर अंदर ऊपर नीचे बीच साथ बिना लिए तरफ तक बाद पहले फिर दोबारा बार दिन हफ्ता महीना साल सुबह शाम रात दोपहर बताना पूछना समझ समझना पता चलता चलती खोज खोजो ढूंढो ढूंढ ढूंढना search find dhundo dhundho kholkar दिखाना दिखाई गिनती लिखा लिखी लिखे भेज भेजा भेजी लौटा वापस return मिलान सही गलत ठीक पक्का अलग एक्स्ट्रा extra सिर्फ बस केवल बहुत थोडा ज्यादा कम सारा पूरा आधा हाफ half full फुल दिख दिखता दिखती दिखना चाहिए लिखा लिखना कैसा कैसी कैसे kaisa रहा रही रहे था थी थे दिन जा जाता जाती जाते जाएं बनाया बनाई बनाए बिकती बिकता बिकते टेस्ट ड्राइव test drive पास बचत जो सो गाडियों गाडियां bike bikes ग्राहकों लोगों लोग log आदमी वाहन`).split(' '));
const PART_MORE = new Set(normalize('leg लेग matty मैटी spark स्पार्क बुश bush spring स्प्रिंग engine इंजन rear front आगे पीछे पिछला अगला set सेट').split(' '));

// ── 5) और तरह के हिसाब ─────────────────────────────────────────────────────────
const BANKS = [['bajaj', 'बजाज'], ['hdfc', 'एचडीएफसी'], ['shriram', 'shri ram', 'श्रीराम'], ['idfc', 'आईडीएफसी'], ['chola', 'चोला'], ['muthoot', 'मुथूट'], ['jana', 'जना'], ['l t', 'lnt', 'एलएंडटी'], ['tata', 'टाटा'], ['kotak', 'कोटक'], ['icici'], ['vishesh', 'विशेष'], ['tvs', 'टीवीएस'], ['indusind', 'इंडसइंड'], ['au', 'एयू']];
/** ये नियम पुराने नियमों से पहले देखे जाते हैं; न लगे तो null. name = सवाल में बचा नाम */
const saleQ = t => / (बिकी|बिका|बेची|बिक्री|सेल|biki) /.test(t);
export function moreReport(text, name) {
  const t = ` ${normalize(text)} `, has = l => l.split('|').some(w => t.includes(` ${normalize(w)} `)), R = (type, o = {}) => ({ type, range: '', status: '', model: null, color: null, part: '', no: '', force: true, ask: [], ...o });
  if (has('कैसे|kaise|kese|how|क्यों|kyon|kyu|why')) return null;
  const base = parseReportQuestion(text), when = base.explicitRange ? base.range : '', veh = has('गाड़ियों|गाड़ी|गाड़ियाँ|गाड़ियां|गाडियां|गाडी|बाइक|स्कूटर|मॉडल|gadi|gaadi|gadiya|gadiyan|bike|scooty|scooter|model|vehicle'), ws = t.trim().split(' '), money = has('पैसा|पैसे|paisa|paise|रकम|payment|पेमेंट|भुगतान'), owe = has('उधार|उधारी|बाक़ी|बाकी|बकाया|बैलेंस|balance|pending|udhar|udhari|baki|baaki|due|dues|लेना|कर्जदार|कर्ज़दार|कर्ज़|फंसा|फँसा|अटका|मार्केट में'), sura = has('सुराना|surana'), svc = has('सर्विस|service|सर्विसिंग'), most = has('सबसे|sabse|top|most') || has('ज़्यादा|ज्यादा|zyada|jyada');
  // मॉडल + उसका नंबर: "shine 125", "sp 125", "activa 6g"
  let model = null; ws.forEach((w, i) => { if (model || !MODEL_NAMES[w]) return; const n = [ws[i + 1], ws[i + 2]].filter(z => /^(\d{3}|[2-7]g|dlx|std|disc|disk|drum)$/.test(z || '')); model = [/\d/.test(MODEL_NAMES[w]) ? MODEL_NAMES[w] : MODEL_NAMES[w], ...n.filter(z => !MODEL_NAMES[w].includes(z))].join(' '); if (/^sp$/i.test(MODEL_NAMES[w])) model = 'SP'; });
  const left = ws.filter(w => !MODEL_NAMES[w] && !/^(\d{3}|[2-7]g|dlx|std|disc|disk|drum|honda|होंडा)$/.test(w)), part = ws.some(w => PART_NAMES.has(w)), priceW = has('दाम|कीमत|क़ीमत|रेट|भाव|price|prise|rate|daam|dam|keemat|kimat|onroad|ऑनरोड|पड़ेगी|पड़ेगा') || t.includes(' on road ') || t.includes(' ऑन रोड ') || (model && !has('बिकी|बिका|बेची|सेल|बिक्री') && / (कितने|kitne) (की|का|में|ki|ka|me) ?$/.test(t)) || / (कितने|कितनी|kitne|kitni) (की|का|में|मे|ki|ka|me|mein) (है|हैं|hai|आती|आएगी|मिलेगी|पड़ती|aati|milegi)/.test(t);
  // 🔩 सिर्फ़ पार्ट का नाम या नंबर
  if (/^\s*\d{5}[\s-]?[a-z0-9]{2,5}([\s-]?[a-z0-9]{2,6})*\s*$/i.test(text) && /[a-z]/i.test(text)) return R('parts', { no: text.trim().toUpperCase().replace(/\s+/g, '-'), range: 'month' });
  if (sura) return null;                                               // सुराना के सवाल पुराने नियम ठीक सँभालते हैं
  const isEngOil = t.includes(' engine oil ') || t.includes(' इंजन ऑयल ') || t.includes(' इंजन आयल '), pn = ws.filter((w, i) => PART_NAMES.has(w) || (isEngOil && /^(engine|इंजन)$/.test(w)) || (PART_MORE.has(w) && !/^(engine|इंजन|पिछला|अगला|आगे|पीछे)$/.test(w) && (part || /^(leg|लेग|matty|मैटी|spark|स्पार्क)$/.test(w))) || (part && /^(plate|प्लेट)$/.test(w))), only = pn.length > 0 && ws.every(w => pn.includes(w) || COMMON.has(w) || /^(कितने|कितना|कितनी|है|हैं|क्या|का|की|के|में|स्टॉक|stock|बचा|बचे|बची|दाम|कीमत|रेट|price|rate|दिखाओ|बताओ|गया|गए|हो|ख़त्म|खत्म)$/.test(w));
  if (only && !svc && !most && !has('कब|kab|बदलते|बदलना')) return R('parts', { part: pn.join(' ').replace(/^(engine|इंजन) (ऑयल|आयल|oil)$/, 'engine oil'), range: 'month' });
  if (part && !name && !veh && !has('सिंह|singh') && (ws.every(w => pn.includes(w)) || priceW || has('कितने|कितना|कितनी|kitna|kitne|बचा|बचे|है क्या|स्टॉक|stock')) && !most && !svc && !has('कब|kab|बदलते|बदलना')) return R('parts', { part: pn.join(' ').replace(/^(engine|इंजन) (ऑयल|आयल|oil)$/, 'engine oil'), range: 'month' });
  if (has('पार्ट|पार्ट्स|part|parts|माल|सामान') && has('मंगाने|मंगाना|मँगाने|मँगाना|मंगवाने|मंगवाना|order|ऑर्डर|कम|ख़त्म|खत्म') && !name) return R('parts', { status: has('ख़त्म|खत्म') ? 'out' : 'low', range: 'month' });
  if (!name && has('माल|सामान|maal|saman|पार्ट|पार्ट्स|parts') && has('खरीदा|ख़रीदा|खरीदे|आया|आए|मंगाया|मँगाया|kharida|aaya|aya') && !has('ज़्यादा|ज्यादा') && !/ (से) (कितना|कितने|क्या) /.test(t)) return R('parts', { status: 'bought', range: when || (has('कितना|कितने|kitna') ? 'month' : 'month') });
  if (!name && has('स्टॉक|stock|पार्ट|पार्ट्स|parts|माल') && has('वैल्यू|value|कुल कीमत|कुल क़ीमत|कीमत')) return R('parts', { range: 'month' });
  if (!name && has('फॉलोअप|फ़ॉलोअप|followup|फॉलो|follow') && !has('कहां|कहाँ')) return R('enquiry', { status: 'followup', range: 'today' });
  if (!name && has('आधार|aadhar|adhar|pan|पैन|कागज|काग़ज़|कागज़|दस्तावेज') && has('किसका|किसके|किसकी|किस|kiska')) return R('docs', { status: 'incomplete', range: 'all' });
  if (!name && has('टारगेट|target|लक्ष्य|goal') && !has('बदलना|लिखना|भरना|सेट')) return R('sales', { status: 'goal', range: 'month' });
  // 🏷️ दाम
  if (!name && has('सबसे') && has('महंगा|महँगा|महंगे|महंगी') && has('पार्ट|पार्ट्स|part|parts|सामान')) return R('parts', { status: 'dear', range: 'month' });
  if (!name && !part && (has('सस्ती|सस्ता|सस्ते|sasti|cheapest') || has('महंगी|महँगी|महंगा|mehngi|mahangi')) && (veh || model || has('सबसे'))) return R('price', { status: has('सस्ती|सस्ता|सस्ते|sasti|cheapest') ? 'cheap' : 'dear', model });
  if (!part && ((model && priceW) || (priceW && veh && !has('पुरानी|old') && !name && !has('बिकी|बेची|बिका')))) return R('price', { model });
  if (model && left.every(w => /^(की|का|के|ki|ka|गाड़ी|गाडी|bike|दिखाओ|बताओ)$/.test(w))) return R('price', { model });
  if (model && has('स्टॉक|stock|है क्या|hai kya|उपलब्ध|available|रखी|खड़ी|खडी')) return R('stock', { model, color: base.color, range: 'all' });
  if (!name && veh && ((has('सबसे') && has('पुरानी|पुराना|old')) || (/ \d{2,3} (दिन|din|days) /.test(t) && has('खड़ी|खडी|रखी|हो गए|पड़ी|स्टॉक|stock'))) && !saleQ(t)) return R('stock', { status: 'old', range: 'all' });
  // ♻️ 🛵 📋 📨 💾
  if (!name && ((has('पुरानी|पुराने|old|exchange|एक्सचेंज|सेकंड|second') && (veh || has('exchange|एक्सचेंज'))))) return R('oldbike');
  if (!name && (has('pickup|पिकअप|pick|ड्रॉप') || / (गाडी|गाड़ी) (लेने|छोडने|छोड़ने) /.test(t))) return R('pickup', { range: when });
  if (!name && has('कोटेशन|quotation|quotations|quote|quotes|एस्टिमेट') && !has('बनाओ|बनाना|बनानी|बनाने|बनाएं|नया|नई')) { if (ws.length > 1) return R('quote', has('फोन|फ़ोन|कॉल|call|phone|followup|फॉलोअप|बात') ? { status: 'followup' } : { range: when || 'all' }); }
  if (!name && has('संदेश|मैसेज|sms|एसएमएस|message|messages|ईमेल|email') && has('कितने|कितना|गए|गया|भेजे|गये|kitne|gaye|sent')) return R('msgs', { range: when || 'today' });
  if (!name && has('संदेश|मैसेज|messages|sms') && (when || has('आज|कल')) && !has('भेजना|भेजो|भेजने|कैसे')) return R('msgs', { range: when || 'today' });
  if (!name && has('जगह|storage|स्टोरेज|space|मेमोरी|database|डेटाबेस') && has('कितनी|कितना|बची|भरी|ख़ाली|खाली|full|kitni|बचा|भर')) return R('space');
  // 🏘️ गाँव
  if (!name && has('गांव|गाँव|गांवों|village|इलाका|इलाके|शहर|area|एरिया')) return R('area');
  if (name && base.type === 'customers' && !has('नाम|naam|है क्या|नहीं|गलत|दिया|दी|आया|आई|मांगा|चाहिए|रखूं|मंगवानी|करवाई|कार्ड|कागज|फोटो|घर') && name.split(' ').length < 3 && !BANKS.some(l => l.some(b => t.includes(` ${normalize(b)} `)))) return R('area', { part: name });
  // 🏍️ आख़िरी, पहली, रंग, कैश, फ़ाइनेंस
  if (!name && has('सबसे कम|sabse kam') && has('बिकी|बिका|बिक्री|सेल|biki')) return R('sales', { status: 'least', range: when || 'all' });
  if (!name && veh && has('किसने|kisne|कौन') && has('ली|लिया|लीं|ख़रीदी|खरीदी|li|kharidi')) return R('sales', { range: when || 'month', model });
  if (new Set(ws.map(w => MODEL_NAMES[w]).filter(Boolean)).size > 1 && !priceW && !has('स्टॉक|stock')) return R('sales', { range: when || 'all' });      // "एक्टिवा ज़्यादा बिकती है या शाइन"
  if ((!name || base.color) && model && has('कितनी|कितने|kitni') && / (है|हैं|hai) $/.test(t) && !saleQ(t)) return R('stock', { model, color: base.color, range: 'all' });
  const saleW = has('बिकी|बिका|बिके|बिकीं|बेची|बेचा|बेचीं|बिक्री|सेल|sale|sales|बिकती|biki|bika|बेचे|sold|sell');
  if (!name && has('आखिरी|आख़िरी|अंतिम|last|latest|लास्ट|हाल ही') && (saleW || (veh && has('किसको|किसे|किसने|kisko')))) return R('sales', { status: 'last', range: 'all', model });
  if (!name && has('पहली|पहला|first|सबसे पहले') && (saleW || (veh && has('किसको|किसे|किसने|kisko')))) return R('sales', { status: 'first', range: 'all', model });
  if (!name && has('रंग|कलर|color|colour|rang') && base.color && saleW) return R('sales', { color: base.color, model, range: when || 'all' });
  if (!name && has('रंग|कलर|color|colour|rang') && (saleW || most || has('कितने|कितना|कितनी'))) return has('स्टॉक|stock') ? R('stock', { range: 'all', model }) : R('sales', { status: 'color', range: when || 'all', model });
  const bank = BANKS.find(l => l.some(b => t.includes(` ${normalize(b)} `))), fin = has('फाइनेंस|फ़ाइनेंस|finance|फाइनेन्स|फाइनेंसर|loan|लोन|financer');
  if ((bank && (fin || veh || has('वाले|कितनी|कितने'))) || (fin && !name && !has('किस्त|emi|कंपनी का') && (veh || has('वाले|वाली|कितने|कितनी|लिस्ट|list|कौन|से|ग्राहक')))) return R('sales', { status: 'fin', range: when || 'all', part: bank ? bank[0] : '', model });
  if (!name && has('कैश|cash|नकद|नक़द|नगद') && (veh || saleW || has('ग्राहक|customer|वाले'))) return R('sales', { status: 'cash', range: when || 'all', model });
  if (!name && has('कैश|cash|नकद|नक़द|नगद|upi|यूपीआई|ऑनलाइन|online') && (money || has('आया|आए|मिला|मिले|कितना|jama|जमा'))) return R('payments', { status: has('upi|यूपीआई|ऑनलाइन|online') ? 'upi' : 'cash', range: when || 'today' });
  if (!name && has('रसीद|receipt|रसीदें') && has('आखिरी|आख़िरी|last|latest|ताज़ा')) return R('payments', { range: 'all' });
  if (!name && has('फोन|फ़ोन|phone|notification|नोटिफिकेशन|मोबाइल') && has('जुड़े|जुडे|जुड़ा|जुडा|जुड़ें|connected')) return R('reminders', { status: 'health', range: 'today' });
  // 💳 बाक़ी
  const days = / (\d{1,3}) (दिन|din|days|day) /.exec(t), months = / (\d|एक|दो|तीन|छह) (महीने|महीना|month|months) /.exec(t);
  if (!name && owe && !svc && (days || months) && has('ज़्यादा|ज्यादा|ऊपर|पुराना|पुरानी|पुराने|से|zyada|old')) return R('pending', { status: 'old', no: String(days ? days[1] : (+months[1] || NUM[months[1]] || 1) * 30) });
  if (!name && has('डाउन|down|dp|डीपी')) return R('pending', { status: 'dp' });
  if (!name && owe && most && !svc && !has('rto|बीमा|insurance|सेल')) return R('pending', { range: 'all' });
  if (!name && !svc && has('फंसा|फँसा|अटका|कर्जदार|कर्ज़दार') && (money || most || has('कौन|कितना|बड़ा'))) return R('pending', { range: 'all' });
  if (!name && money && has('मार्केट|market|बाजार|बाज़ार')) return R('pending', { range: 'all' });
  if (!name && money && has('किसका|किसकी|किनका|kiska') && has('आएगा|आना|आने|मिलेगा|कब')) return R('pending', { range: 'all' });
  if (!name && money && most && has('दिया|दिए|diya')) return R('payments', { range: when || 'all' });
  if (!name && money && has('कहां|कहाँ|kahan') && has('जा|जाता|गया|ja')) return R('expense', { range: when || 'month' });
  if (!name && !part && !veh && has('महीना|महीने|साल|month') && (has('कैसा|कैसी|kaisa') || (has('बचा|बचत|bacha') && !has('जगह|पार्ट|स्टॉक')))) return R('profit', { range: when || 'month', alt: 'sales' });
  if (!name && has('नंबर|number') && has('नहीं|nahi') && has('आया|आई|मिला|aaya') && !has('फोन|फ़ोन|मोबाइल|phone')) return R('rto', { range: 'all' });
  if (!name && has('स्टाफ|स्टाफ़|कर्मचारी|staff') && has('कितने|कितना|kitne') && !has('पेनल्टी|इंसेंटिव|वेतन|सैलरी|छुट्टी')) return R('staff', { range: 'today' });
  const take = has('लेना|लेने|लेनी|लेनदारी|वसूलना|वसूली|lena|lene|माँगना|मांगना') || (has('नहीं|nahi|nahin') && has('दिए|दिये|दिया|दे|चुकाया|diye|diya'));
  if (!name && take && (money || has('किससे|किनसे|कितना|kisse|kitna|kisne|किसने')) && !has('छुट्टी|chutti|वसूली')) return R('pending', { range: has('कल|tomorrow') ? 'tomorrow' : 'all' });
  if (!name && has('किसको|किसे|किन्हें|kisko|kise|हमें|मुझे|कितना') && has('देना|देने|देनी|dena|dene|देंगे') && (money || has('किसको|kisko')) && !owe && !has('सुराना|surana|ग्राहक')) return R('salary', { range: 'month' });
  if (has('एडवांस|advance')) return name ? { ...R('salary', { range: when || 'month' }), who: name } : R('salary', { status: 'staff', range: when || 'month' });
  // 🔧 "आज किसकी सर्विस है" = जिनकी आनी है; "हुई" हो तो जो हो चुकी
  if (!name && svc && has('किसकी|किसका|किनकी|किस किस|kiski|kiska|किसे|किसको') && !has('हुई|हुआ|कराई|कराया|bill|बिल|hui|karai|सबसे|मुनाफ़ा')) return R('servicedue', { range: { yesterday: 'tomorrow' }[when] || when || 'week' });
  if (!name && svc && has('लगी है|खड़ी|खडी|चल रही|में लगी|वर्कशॉप')) return R('jobcard', { status: 'open', range: 'today' });
  if (!name && svc && !has('हुई|हुआ|हो गई|कितनी|कितने|bill|बिल|हुए|kitni|पैसा|पैसे') && (['today', 'tomorrow', 'week', 'nextweek'].includes(when) || when === 'yesterday' && !has('हुई'))) return R('servicedue', { range: when === 'yesterday' ? 'tomorrow' : when });
  if (!name && has('बीमा|insurance|इंश्योरेंस') && has('हो गया|हो चुका|निकल गया|निकल चुका|expire|expired|ho gaya')) return R('insurance', { status: 'overdue', range: 'all' });
  if (svc && !name && has('कमाया|कमाई|कमाए|kamaya|kamai')) return R('profit', { status: 'service', range: when || 'month' });
  if (!name && has('फोन|फ़ोन|कॉल|call|phone') && has('करना|करने|करनी|karna|किसको|किसे|किसका|किसकी|बाकी|बाक़ी')) return R('reminders', { range: when || 'today' });
  if (!name && has('तैयार|ready|रेडी') && (veh || svc || has('कौन|कितनी'))) return R('jobcard', { status: 'open', range: 'today' });
  if (!name && veh && has('खड़ी|खडी|रखी|khadi|पड़ी|पडी|शोरूम') && !has('वर्कशॉप|workshop|सर्विस')) return R('stock', { range: 'all', model });
  if (!name && has('अच्छा|बेस्ट|best|बढ़िया') && has('काम|स्टाफ|स्टाफ़|staff|कौन|कर्मचारी')) return R('staff', { status: 'leaderboard', range: 'month' });
  if (!name && has('बीमा|insurance|इंश्योरेंस') && has('नहीं|नही|nahi|बिना') && !has('क्लेम')) return R('rto', { status: 'noins', range: 'all' });
  if (!name && !svc && !money && !veh && ((/ (क्या|kya|कौन कौन से|कौन से) /.test(t) && has('करना|karna|काम|kaam|करूं|करूँ')) || has('मेरा काम|मेरे काम|आज का काम|आज के काम'))) return R('reminders', { range: when || 'today', page: '/reminders?v=day' });
  if (!name && (/ (आज|aaj) (क्या|kya) (हुआ|हुवा|hua|हो रहा|चल रहा) /.test(t) || / (सब कैसा|कैसा चल|kaisa chal|दिन कैसा) /.test(t))) return R('summary', { range: 'today' });
  return null;
}

// ── 6) पूछो ───────────────────────────────────────────────────────────────────
const enc = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
const INTENTS = ['vehicle', 'info', 'phone', 'due', 'payment', 'service', 'insurance', 'rto', 'docs', 'photo', 'signature', 'salary', 'attendance'];
const locked = say => ({ role: 'bot', kind: 'locked', say: say || '🔒 यह जानकारी आपकी भूमिका में नहीं है।' });

/** 📝 🆕 "ग्राहक को शीशा चाहिए, कहाँ लिखूँ", "parts लेने जा रहा हूँ, क्या लाना है", "किसका part आ गया", "activa के air filter का part number" */
const DEM = '/parts?tab=demand', PHOTO = '/parts?tab=photo', BIKE = /^(activa|एक्टिवा|sp|एसपी|shine|शाइन|livo|लिवो|dio|डियो|unicorn|यूनिकॉर्न|hornet|हॉर्नेट)$/;
function demandAsk(text) {
  const t = ` ${normalize(text)} `, has = l => l.split('|').some(w => t.includes(` ${normalize(w)} `)), w = t.trim().split(' '), named = w.some(x => PART_NAMES.has(x)), part = named || has('part|parts|पार्ट|पार्ट्स|पार्टस|सामान|spare');
  if (has('पैसा|पैसे|रुपये|payment|छुट्टी|वेतन|बीमा')) return null; const old = has('लेखा|जोखा|हिसाब|रिकॉर्ड|record|history|अब तक'), write = has('लिखो|लिखनी|लिखना|लिखूं|लिखूँ|लिखें|लिखे|नई|नया|नयी|new|add|जोड़ो|जोड़नी|डालो|डालनी|डालना');
  if (has('डिमांड|डिमान्ड|demand|डिमाण्ड')) return old ? [`${DEM}&v=book`] : write ? ['/demand-form', 1] : has('मँगाना|मँगाने|मँगानी|मंगवाना|लाना|लाने') ? [`${DEM}&v=buy`] : [DEM];
  if (!part) return null;
  if (has('मँगाना|मँगाने|मँगानी|मंगवाना|मंगवाने|मंगवानी|मँगवाना|मँगवाने|लाना|लाने|लाऊं|लाऊँ|ऑर्डर|आर्डर|order|mangana|mangane|lana') && !has('कैसे') && (!named || has('कौन|कौन कौन|क्या|सूची|लिस्ट|list|parts|पार्ट्स'))) return [`${DEM}&v=buy`];
  if (has('आ गया|आ गए|आ गये|आया|आए') && has('किसका|किसके|किस किस|किन|kiska|kiske')) return [DEM];
  if (has('चाहिए|चाहिये|मांगा|माँगा|मांगे|माँगे|मांग|माँग|मांगता|chahiye|manga') && (has('ग्राहक|ग्राहकों|customer|कस्टमर') || write || has('दुकान में नहीं'))) return ['/demand-form', 1];
  const code = has('code|कोड|नंबर|नम्बर|number|no|catalogue|catalog|कैटलॉग'), pic = has('तस्वीर|फोटो|फ़ोटो|photo|चित्र|diagram'), bike = w.find(x => BIKE.test(x));
  if (!/\d{4}/.test(t) && ((code && (pic || bike || has('कैसे|कौन सा|कौनसा|कौन|क्या|पता'))) || (pic && has('part|parts|पार्ट|पार्ट्स')) || (has('पुरानी|पुराने|purani') && has('नई|नए|नयी|nayi')))) {
    const n = w[w.indexOf(bike) + 1], q = named ? w.filter(x => PART_NAMES.has(x) || PART_MORE.has(x) || (/^[a-z]{3,}$/.test(x) && !BIKE.test(x) && !COMMON.has(x) && !/^(part|parts|code|number|spare|honda|the|photo|catalogue|catalog)$/.test(x))).join(' ') : ''; return [`${PHOTO}${bike ? `&model=${encodeURIComponent(`${bike}${/^\d{3}$/.test(n || '') ? ` ${n}` : ''}`)}` : ''}${q ? `&q=${encodeURIComponent(q)}` : ''}`];
  }
  return null;
}
async function demandCard(hit, x) {
  const [link, open] = hit, base = link.startsWith(PHOTO) ? PHOTO : link.endsWith('v=book') ? DEM : link, p = PAGES.find(y => y.link === base) || PAGES.find(y => y.link === DEM), page = { ...p, link, ...(link.endsWith('v=book') ? { name: 'डिमांड का लेखा-जोखा', icon: '📒' } : {}) }; let say = open ? `${p.name} खोल दिया।` : p.name;
  if (!open && base !== PHOTO && !link.endsWith('v=book')) { const d = await x.get('/api/demand').catch(e => { if (e.name === 'AbortError' || e.status === 401) throw e; return null; }); if (d?.k) say = link.endsWith('v=buy') ? (d.k.buy ? `${d.k.buy} तरह के parts मँगाने हैं: ${d.buy.slice(0, 4).map(b => `${b.name || b.code} (${b.q})`).join(', ')}${d.k.buy > 4 ? '…' : ''}` : 'अभी कुछ मँगाना नहीं है ✅') : d.k.call + d.k.wait ? [d.k.call && `${d.k.call} का part आ गया, बताना है: ${d.rows.filter(r => r.who === 'cust' && (r.st === 'came' || r.ready) && !r.told).slice(0, 3).map(r => r.n).join(', ')}`, d.k.wait && `${d.k.wait} ग्राहक इंतज़ार में हैं`].filter(Boolean).join('। ') : 'अभी किसी ग्राहक की माँग बाक़ी नहीं।'; }
  return { role: 'bot', kind: 'page', page, say, ...(open || base === PHOTO ? { go: link } : {}) };
}

// 🆕 💼 मालिक के अपने लोन, तीनों धंधे वाले जवाब कब नहीं देने: ग्राहक की किस्त, सिर्फ़ इसी दुकान का मुनाफ़ा, या पूछने वाला स्टाफ़ हो
const notMine = (t, owner) => !owner || / (ग्राहक|ग्राहकों|customer|किसकी|किसका|किनकी|किसने|किस किस) /.test(t)
  || (/ (किस्त|किश्त|kist|emi|ईएमआई) /.test(t) && !/ (लोन|loan|od|ओडी|होम|home|टर्म|term|पर्सनल|personal|मेरी|मेरा|मेरे|अपनी|अपना|अपने|meri|mera|mere|apni|apna|apne|खर्च|ख़र्च|खर्चा|kharcha|kharch) /.test(t))
  || (/ (दुकान|दुकानों|dukan|shop) /.test(t) && !/ (दोनों|तीनों|सब|मिलाकर|जोडकर|जोड़कर|साथ|md|एमडी|dono|sab|milakar) /.test(t));

const qty0 = t => / (कितना|कितने|कितनी|kitna|kitne|kitni|कुल|किसका|किसकी|किसके|किससे|किसने|kiska|kiski|kisne) /.test(t);
/** x = { path, acc, owner, get(path), ai?(q), guideOk(key), last: पिछला खुला ग्राहक 'cust:…' }  → एक संदेश (HelpAssistant दिखाता है). go हो तो पन्ना भी खुलता है */
export async function askAny(raw, x) {
  let o = await askCore(raw, x);
  if (o.kind === 'card' && / (पासवर्ड|password|लॉगिन|login) /i.test(` ${raw} `)) o = await askCore('स्टाफ का पासवर्ड कैसे बदलें', x);      // "पासवर्ड भूल गया सागर": आदमी का पन्ना नहीं, password का तरीक़ा
  if (o.kind !== 'miss' || x.pick) return o;
  const asks = topMore(String(raw || ''), 4, e => !e.own || x.owner); return asks.length ? { role: 'bot', kind: 'mix', asks, people: [], parts: [], bills: [], pages: [], guides: [], say: o.say } : o;      // नाम न मिले तो भी पास के सवाल
}
async function askCore(raw, x) {
  const addModel = r => { if (r.model && ['sales', 'stock'].includes(r.type)) { const w = normalize(raw).split(' '), i = w.findIndex(z => MODEL_NAMES[z] === r.model), n = i >= 0 && /^\d{3}$/.test(w[i + 1] || '') ? w[i + 1] : ''; if (n && !r.model.includes(n)) r.model = `${r.model} ${n}`; } return r; };
  const report = async rep0 => { const rep = addModel(rep0); if (!x.acc) return { role: 'bot', kind: 'unlock' }; if (!x.acc.allowed?.includes(rep.type) && rep.alt) { rep.type = rep.alt; rep.status = ''; } if (!x.acc.allowed?.includes(rep.type)) return locked(); const d = await x.get(`/api/assistant/report?${enc({ type: rep.type, range: rep.range, status: rep.status, model: rep.model, color: rep.color, q: rep.part, no: rep.no, from: rep.from })}`); return { role: 'bot', kind: 'report', data: d, say: d.say }; };
  const lookup = async (d, o = {}) => {
    if (!x.acc) return { role: 'bot', kind: 'unlock' }; const intents = [...new Set(d.intents || [])].filter(i => INTENTS.includes(i));
    const r = await x.get(`/api/assistant/lookup?${enc({ q: d.name, digits: d.digits, reg: d.regNo, sno: d.sno, intents: intents.join(','), pick: d.pick, range: d.range, soft: o.soft ? 1 : '', staff: d.staff, give: d.give })}`), keep = { intents, amt: d.amt || 0, act: d.act || '' };
    if (r.status === 'one') { const c = r.card; if (d.amt > 0) c.buttons = (c.buttons || []).map(b => (b.main && b.link.startsWith('/payments?pay=') ? { ...b, link: `${b.link}&amt=${d.amt}`, label: `💵 ₹${inr(d.amt)} जमा करें` } : b)); const pays = (c.buttons || []).filter(b => b.main), go = d.act === 'pay' && pays.length === 1 && !c.guess && (!c.others?.length || c.why) ? pays[0].link : d.act === 'open' && !c.guess && (r.exact || d.pick) ? c.page || c.buttons?.[0]?.link || '' : ''; return { role: 'bot', kind: 'card', data: c, say: r.say, pick: d.pick || '', ...keep, ...(go ? { go } : {}) }; }
    if (r.status === 'many') return { role: 'bot', kind: 'choose', options: r.options, say: r.say, ...keep };
    if (r.status === 'report') return { role: 'bot', kind: 'report', data: r.report, say: r.report.say };
    if (r.status === 'locked') return locked(r.say); return { role: 'bot', kind: 'miss', say: r.say };
  };
  if (x.pick) return lookup({ pick: x.pick, intents: x.intents, amt: x.amt, act: x.act });
  const text = tidy(raw), done = small(text, x); if (done) return done;
  // "… खोलो"
  const pg = pageOf(text, x.owner);
  if (pg?.locked) return locked('🔒 यह पेज सिर्फ़ मालिक के लिए है।');
  if (pg?.open) return { role: 'bot', kind: 'page', page: pg.p, go: pg.p.link, say: `${pg.p.name} खोल दिया।` };

  // 🆕 ❓ रोज़ का लिखा हुआ सवाल (utils/helpMore.js) → सीधा जवाब. "कितना / आज / किसका" जैसे आँकड़े वाले सवाल नीचे अपने रास्ते जाते हैं
  const mo = (m => (m?.e.guide === 'owner-book' && notMine(` ${normalize(text)} `, x.owner) ? null : m))(bestMore(text)), T0 = ` ${normalize(text)} `, why = / (कैसे|कैसी|कैसा|क्यों|kaise|kese|kyon|kyu|kyun|how|why|कहां|kahan|kaha|तरीका) /.test(T0) || / (करना|करनी|करने|लिखना|लिखनी|लिखें|लिखूं|डालना|डालनी|डालूं|बनाना|बनानी|बदलना|बदलनी|जोड़ना|जोड़नी|जोडना|जोडनी|भेजना|भेजनी|भेजें|दिलानी|हटाना|हटानी|निकालना|निकालनी|काटनी|देना|चाहिए|रखें|कट|करूं) /.test(T0) || / (गलत|बदल गया|बदल गई|दो बार|दोबारा|डबल|failed|error|नया|सफेद) /.test(T0) || / (नहीं|नही|nahi) (हो|आ|आई|आया|खुल|चल|लग|दिख|बन|मिल|कर|है|उठा|पहुंचा|ho|aa|aaya|khul|chal) /.test(T0) || / (क्या|kya) (है|होता|होती|हैं|करें|करूं|करना|hai|hota|hoti|kare) /.test(T0) || / (है|hai) (क्या|kya) /.test(T0), mine = e => (e.own && !x.owner ? locked('🔒 यह काम सिर्फ़ मालिक कर सकते हैं। उनसे कहें।') : { role: 'bot', kind: 'guide', answers: [moreAnswer(e), ...searchHelp(text, x.path).filter(a => (!a.guide || x.guideOk(a.guide)) && a.guide !== e.guide && (a.cover ?? 1) >= 0.8).slice(0, 1)], say: e.a });
  const nm0 = mo && parseDataQuestion(text), who0 = nm0 && nm0.name && !nm0.name.split(' ').every(w => COMMON.has(w)) && new RegExp(` ${nm0.name} (का|की|के|को|ने|ka|ki|ke|ko|ne) `).test(T0);      // "महेश का बीमा कब…" = उसी ग्राहक का
  const qty = / (कितना|कितने|कितनी|kitna|kitne|kitni|कुल) /.test(T0) && !/ (कैसे|क्यों|कहां|कब|मिलती|मिलता|होती|होता|कटता|लगता|बजे|साल|km|kaise|kahan|hoti|hota) /.test(T0);      // "कितने हैं" = आँकड़ा चाहिए, तरीक़ा नहीं
  // 🆕 📄 घुमाकर पूछा: कौन सा पेज + क्या (कहाँ, कैसे, हटाना, PDF…). किसी ग्राहक का नाम, नंबर या "कितने" हो तो नहीं
  const bp = bestPage(text), pn = bp && parseDataQuestion(text), pw0 = pn?.name ? pn.name.split(' ')[0] : '';
  const whoP = pn && (pn.digits || pn.regNo || (pw0 && !COMMON.has(pw0) && !` ${bp.w} `.includes(` ${pw0} `) && new RegExp(` ${pw0} (सिंह )?(का|की|के|को|ने|ka|ki|ke|ko|ne) `).test(T0) && !/^(ग्राहक|स्टाफ|किसी|दुकान|आज|कल|नए|नई|सब|ऐप|पेज)/.test(pw0)));
  const strong = bp && (why || ['who', 'del', 'pdf', 'no', 'edit', 'is'].includes(bp.a) || / (किधर|कहां|kahan|kaha|kidhar|भेजना|भेजूं|कैसे) /.test(T0)), pageOk = bp && strong && !qty0(T0) && !whoP && !(/ (आज|कल|परसों|पिछले|aaj|kal) /.test(T0.replace(` ${bp.w} `, ' ')) && !why);
  const asPage = () => (bp.p.o && !x.owner ? locked('🔒 यह हिस्सा सिर्फ़ मालिक का है। उनसे कहें।') : { role: 'bot', kind: 'guide', answers: [pageAnswer(bp.p, bp.a), ...(mo && mo.s >= 0.5 && pageNamed(mo.e.q) === bp.p && (!mo.e.own || x.owner) ? [moreAnswer(mo.e)] : [])], say: pageAnswer(bp.p, bp.a).text });
  const moOk = mo && (!qty || mo.s >= 0.97) && ((mo.s >= 0.9 && mo.n > 1) || (why && mo.s >= 0.62 && !who0));
  // लिखा हुआ जवाब पहले, पर तभी जब वह उसी पेज और उसी काम का हो
  if (moOk && (!pageOk || mo.s >= 0.86 || (pageNamed(mo.e.q) === bp.p && (mo.s >= 0.78 || bestPage(mo.e.q)?.a === bp.a)) || !mo.e.ask.some(a => pageNamed(a)))) return mine(mo.e);
  if (pageOk) return asPage();
  // 🆕 💼 "MD का मुनाफ़ा", "सब मिलाकर कितना बचा": सिर्फ़ VP Honda की रिपोर्ट नहीं, तीनों धंधों वाला पेज
  if (x.owner && / (मुनाफा|मुनाफे|profit|प्रॉफिट|प्रोफिट|घाटा|loss|लॉस|कमाई|कमाया|नुकसान|बचा|बचत|munafa|ghata|kamai|nuksan) /.test(T0)) {
    const to = / (md|एमडी|automobile|ऑटोमोबाइल|yakuza|याकूजा|metro|मेट्रो|तीनों|दोनों|मिलाकर|जोडकर|milakar) /.test(T0) ? ['/my-business', 'VP Honda, MD Automobile और फ़ाइनेंस का मुनाफ़ा, अलग-अलग और मिलाकर, इस पेज पर है।'] : / (vp|वीपी) /.test(T0) && !whenOf(text) ? ['/profit', 'VP Honda का महीने-वार असली मुनाफ़ा इस पेज पर है।'] : null;
    if (to) return { role: 'bot', kind: 'page', page: PAGES.find(p => p.link === to[0]), say: to[1] };
    if (/ (vp|वीपी) /.test(T0)) return askAny(text.replace(/(^|\s)(vp|वीपी)(\s+(honda|होंडा|हौंडा))?(\s+(का|की|के|में|ka|ki|ke|me|mein))?(?=\s|$)/i, ' '), x);      // "VP Honda का नवंबर का मुनाफ़ा" = नवंबर का मुनाफ़ा
  }

  const dm = demandAsk(text); if (dm && x.acc) return demandCard(dm, x);      // 🆕 📝

  // ग्राहक / आदमी वाला सवाल?
  const smh = text.match(/^\s*(?:smh|एसएमएच)[\s/-]*(?:\d{2}\s*-\s*\d{2}[\s/]*)?0*(\d{1,4})\s*$/i) || text.match(/^\s*(?:नंबर\s*)?(0\d{2}|\d{1,3})\s*(?:नंबर)?\s*$/); if (smh) { const o = await lookup({ sno: smh[1] }); if (o.kind !== 'miss') return o; const b = await report({ type: 'bills', no: String(+smh[1]), range: 'all' }).catch(() => null); if (b?.data?.total) return b; }
  const t = ` ${normalize(text)} `, when = whenOf(text), { amt, text: noAmt } = moneyOf(text), body = when ? whenOf(noAmt)?.text || noAmt : noAmt, d = parseDataQuestion(body), nm = d.howto ? '' : d.name.split(' ').filter(w => w && !COMMON.has(w)).join(' '), name = nm && nm.split(' ').every(w => PART_NAMES.has(w)) ? '' : nm, hasId = !!(d.digits || d.regNo);
  if (name && !d.intents.length && / (फाइनेंस|फ़ाइनेंस|finance|financer|लोन|loan|कैश|कीमत|दाम|रंग) /.test(t)) d.intents = ['vehicle'];
  if (d.intents.includes('salary') && !/ (वेतन|सैलरी|salary|तनख्वाह|पगार|स्लिप|slip|पर्ची|किराया|किराए|किराये|rent|kiraya|एडवांस|advance) /.test(t)) d.intents = d.intents.map(i => (i === 'salary' ? 'due' : i));
  if (name && !d.intents.length && / (दिया|दिए|दिये|हिसाब|खाता|khata|hisab|diya|diye) /.test(t)) d.intents = ['due'];
  const slip = d.intents.some(i => i === 'salary' || i === 'attendance'), wantPay = !slip && !/ (कितना|कितने|कितनी|कब|क्या|kitna|kitne|kab|kya|नहीं|nahi) /.test(t) && (/ (जमा|पे|pay|paid|पेड|चुका|चुकाया|चुकता) /.test(t) || (amt > 0 && new RegExp(` ${PAID} `).test(t)) || (/ (पैसे|पैसा|payment|पेमेंट) /.test(t) && / (दिए|दिये|दिया|दे|मिला|मिले|मिल|आया|आ|diye|diya) /.test(t))), wantOpen = /(^| )(खोलो|खोल|खोलें|खोलना|open|kholo|पन्ना|पेज|page|प्रोफाइल|profile) /.test(t);
  // "उसका नंबर?" → अभी जो खुला था
  if (!name && !hasId && x.last && / (उसने|इसने|उन्होंने|usne|isne|उसका|उसकी|उसके|उसको|उसे|इसका|इसकी|इसके|इसको|उनका|उनकी|uska|uski|iska|iski) /.test(t) && (d.intents.length || wantPay || wantOpen)) return lookup({ pick: x.last, intents: wantPay ? ['due'] : d.intents, amt, act: wantPay ? 'pay' : wantOpen ? 'open' : '' });
  // "उसने पैसे दे दिए" पर पहले कोई खुला नहीं था: जिनका बाक़ी है, उनमें से चुनें
  if (!name && !hasId && !x.last && wantPay && / (उसने|इसने|उन्होंने|usne|isne|उसका|उसको|उसे) /.test(t) && x.acc?.allowed?.includes('pending')) { const o = await report({ type: 'pending', range: 'all' }); o.data = { ...o.data, title: '💵 किसने दिया?', say: 'नाम लिखें, जैसे "दीपक ने 5000 दिए", या नीचे से चुनें।' }; o.say = o.data.say; return o; }
  const fix = r => { if (r && when && !['stock'].includes(r.type)) { r.range = when.guess && ['insurance', 'servicedue', 'birthday', 'reminders'].includes(r.type) && when.range.slice(0, 7) < ist().slice(0, 7) ? `${+when.range.slice(0, 4) + 1}${when.range.slice(4)}` : when.range; r.force = true; r.explicitRange = true; } return r; };
  if ((name || hasId) && !d.howto && (wantPay || (wantOpen && !d.intents.length))) { const o = await lookup({ ...d, name, intents: wantPay ? ['due'] : [], amt, act: wantPay ? 'pay' : 'open' }, { soft: !hasId && !wantPay }); if (o.kind !== 'miss') return o; }

  const showPage = async p => { const r = { role: 'bot', kind: 'page', page: p, say: p.name }; if (p.rep && x.acc?.allowed?.includes(p.rep)) { try { r.data = (await report({ type: p.rep, range: p.range || '', status: p.status || '' })).data; r.say = r.data?.say || p.name; } catch (e) { if (e.name === 'AbortError' || e.status === 401) throw e; } } return r; };
  // "कितने दिन लगते हैं", "कब होती है", "कितने बजे के बाद" = समझाने वाला सवाल, आँकड़ा नहीं
  const guide = (min = 4) => searchHelp(text, x.path, min).filter(a => !a.guide || x.guideOk(a.guide)), asGuide = l => ({ role: 'bot', kind: 'guide', answers: l, say: l[0].text });
  if (!name && !hasId && (/ (कितने|कितनी|कितना|कब|kitne|kitna|kitni|kab) .*(लगते|लगता|लगती|होते|होता|होती|lagta|lagti|lagte|hota|hoti) (है|हैं|hai|hain) /.test(t) || / बजे के बाद /.test(t) || (/ (सर्विस|service) /.test(t) && / (किलोमीटर|km|kilometer) /.test(t)))) { const g = guide(); if (g.length && (g[0].cover ?? 1) >= 0.6) return asGuide(g); }
  if (when && !name && !hasId && / (कैसा|कैसी|kaisa) /.test(t) && !/ (मौसम|काम) /.test(t)) return report(when.range === 'today' ? { type: 'summary', range: 'today' } : fix({ type: 'profit', alt: 'sales', range: '' }));
  const more = moreReport(when ? when.text : text, name); if (more) { if (more.who) return lookup({ name: more.who, intents: ['salary'], range: more.range }); if (more.page && !when && ['', 'today'].includes(more.range)) return showPage(PAGES.find(p => p.link === more.page)); const ro = await report(fix(more)); if (!(more.type === 'area' && !ro.data?.total)) return ro; }      // उस गाँव में कोई नहीं = गाँव का सवाल था ही नहीं
  for (const [re, l] of [[/ (एक्सेसरीज|accessories|accessory|accessries) /, / /, '/parts?tab=acc'], [/ (ऐप|एप|app|एप्लीकेशन) /, / (खराबी|खराब|दिक्कत|dikkat|problem|प्रॉब्लम|गडबड|गडबडी|error|एरर|समस्या) /, '/reports'], [/ (बुकिंग|booking|appointment|अपॉइंटमेंट|टेस्ट ड्राइव|test drive) /, / /, '/calendar'], [/ (कल|परसों|kal) (क्या|kya) (है|hai) |^ (\d{1,2} \S+ को )?(क्या|kya) (है|hai) $/, / /, '/calendar'], [/ (शिकायत|शिकायतें|शिकायतों|complaint|complaints) /, / /, '/cust-app'], [/ (स्टाफ|staff|कर्मचारी) /, / (दिखे|दिखना|दिखाना|दिखाई|हक) /, '/perms'], [/ (चैट|chat) /, / /, '/chat'], [/ (मीटिंग|meeting) /, / (आज|कल|कब|है|aaj) /, '/meeting']].map(([a, b, l]) => [a.test(t) && b.test(t) && !d.howto && !name, l])) if (re && !pg) { const q = pageOf({ '/parts?tab=acc': 'accessories', '/reports': 'reports', '/calendar': 'calendar', '/chat': 'chat', '/meeting': 'meeting', '/cust-app': 'customer app', '/perms': 'permission' }[l], x.owner); if (q && !q.locked) return { role: 'bot', kind: 'page', page: q.p, say: q.p.name }; }
  if (pg) return showPage(pg.p);

  if (when && !name && !hasId && !d.howto) { const rp = parseReportQuestion(when.text); if (rp.type) return report(fix(rp)); }      // "दिसंबर का मुनाफ़ा"
  const r = routeQuestion(when ? when.text : text, x.path), onDuty = / (आया|आई|आए|कहां|कहाँ|ड्यूटी|duty|aaya|काम|kaam|task|इंसेंटिव|incentive|पेनल्टी|penalty) /.test(t) ? 1 : '';
  if (r.route === 'report') return report(fix(r.report));
  let miss = null;
  if (r.route === 'lookup' && !name && !hasId && r.report?.type) return report(fix(r.report));
  if (r.route === 'lookup' && (name || hasId || r.data.mine || r.data.intents.some(i => i === 'salary' || i === 'attendance'))) { const o = await lookup({ ...r.data, name, intents: d.intents.length && !r.data.intents.some(i => i === 'attendance') ? d.intents : r.data.intents, range: when ? when.range : r.data.range, amt, staff: onDuty, give: / (देना|देने|देनी|dena|dene) /.test(t) ? 1 : '' }); if (o.kind !== 'miss') return o; miss = o; }
  else if ((name || hasId) && !d.howto) { const o = await lookup({ ...d, name, amt, staff: onDuty }, { soft: true }); if (o.kind !== 'miss') return o; }      // "कुलदीप का पता": पहले आदमी, फिर गाइड
  // "clutch plate", "seat cover": पार्ट का नाम हो तो पार्ट
  const pw = normalize(text).split(' ').filter(w => w.length > 1 && !COMMON.has(w)); if (!d.howto && pw.some(w => PART_NAMES.has(w)) && x.acc?.allowed?.includes('parts')) { const o = await report({ type: 'parts', part: pw.filter(w => PART_NAMES.has(w) || PART_MORE.has(w) || /^[a-z]{3,}$/.test(w) || w === 'प्लेट').join(' '), range: 'month' }); if (o.data?.total) return o; }
  if (mo && mo.s >= 0.55) return mine(mo.e);      // 🆕
  // पक्का मिलता हो तभी सीधा जवाब; नहीं तो नीचे "क्या आप यह पूछ रहे हैं?"
  const l = guide(), sureL = l.length && !(miss && l[0].score < 7) && (l[0].cover ?? 1) >= 0.5 && (alike(text, l[0].title) >= 0.42 || ((l[0].cover ?? 0) >= 0.95 && alike(text, `${l[0].title} ${l[0].guideTitle || ''}`) >= 0.3)); if (sureL) return asGuide(l);
  if (x.ai && x.acc?.ai) {
    const u = (await x.ai(text))?.result; if (u?.action === 'report' && u.type) return report({ type: u.type, range: u.range, part: u.type === 'parts' ? u.name : '' }); if (u?.action === 'lookup' && u.name) { const o = await lookup({ name: u.name, intents: u.intents }); if (o.kind !== 'miss') return o; }
    if (u?.guide && GUIDE_BY_KEY[u.guide] && x.guideOk(u.guide)) { const g = GUIDE_BY_KEY[u.guide]; return asGuide([{ kind: 'guide', icon: g.icon, guide: g.key, title: g.title, text: g.intro, steps: g.steps.map(s => s.t), link: g.link }]); }
  }
  // ठीक वही नहीं मिला: पास-पास का सब दिखाओ
  const near = l.length ? l : guide(2), s = x.acc && (name || hasId || text.length < 24) && !d.howto ? await x.get(`/api/assistant/suggest?${enc({ q: name || text, more: 1 })}`).catch(e => { if (e.name === 'AbortError') throw e; return null; }) : null, pages = findPages(text, x.owner, 5);
  return { role: 'bot', kind: 'mix', asks: topMore(text, 4, e => !e.own || x.owner), people: s?.people || [], parts: s?.parts || [], bills: s?.bills || [], pages, guides: near.slice(0, 3), say: (name && miss?.say) || (s?.people?.length || s?.parts?.length || pages.length || near.length ? 'ठीक यही नहीं मिला, इनमें से देखें।' : 'यह नहीं मिला। दूसरे शब्दों में लिखें, या नीचे से चुनें।') };
}
