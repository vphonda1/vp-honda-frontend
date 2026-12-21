// ════════════════════════════════════════════════════════════════════════════
// src/utils/helpKnowledge.js — 🆕 "कुछ भी मदद" का ज्ञान-भंडार
// ════════════════════════════════════════════════════════════════════════════
// मदद पन्ना (HelpSupportPage) और सहायक (HelpAssistant) दोनों यहीं से पढ़ते हैं.
// यह file सिर्फ़ उन्हीं दो के chunk में जाती है (lazy) — main bundle नहीं बढ़ता.
//
// इसमें:
//   • GUIDES      — हर काम की कदम-दर-कदम गाइड
//   • FAQS        — छोटे सवाल-जवाब
//   • searchHelp(q, path)        → गाइड/FAQ में से सबसे सही 1–3 जवाब
//   • parseDataQuestion(q)       → "रमेश की गाड़ी" जैसे एक-ग्राहक वाले सवाल
//   • parseReportQuestion(q)     → "आज की सेल", "किसका पैसा बाक़ी" जैसे रिपोर्ट सवाल
//   • helpContext(path)          → खुले पन्ने के हिसाब से सुझाए सवाल + गाइड
//
// ⚠️ कोई API call नहीं, कोई side-effect नहीं — सब शुद्ध functions.
// नई गाइड जोड़नी हो तो सिर्फ़ GUIDES में एक object जोड़ें — खोज अपने-आप पकड़ेगी.
// ════════════════════════════════════════════════════════════════════════════

export const HELP_PHONE = '9713394738';          // 📞 / 💬 WhatsApp — बदलना हो तो सिर्फ़ यहाँ
export const HELP_NAME  = 'VP Honda कार्यालय';

// ════════════════════════════════════════════════════════════════════════════
// 1) शब्द साफ़ करना
// ════════════════════════════════════════════════════════════════════════════
const NUKTA_RE = /\u093C/g;                         // क़ → क, ज़ → ज …
export function normalize(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/p\s*&\s*l\b/g, 'pnl')                 // P&L → pnl
    .replace(NUKTA_RE, '')
    .replace(/\u0901/g, '\u0902')                   // चन्द्रबिन्दु → अनुस्वार (कहाँ = कहां)
    .replace(/[^\p{L}\p{N}\p{M}\s]/gu, ' ')         // विराम-चिह्न हटाओ, मात्राएँ रखो
    .replace(/\s+/g, ' ')
    .trim();
}

const STOPWORDS = new Set(normalize(`
  का की के को में से पर है हैं था थी थे हो होता होती होते और या भी तो ही एक कोई कुछ यह वह ये वो इस उस
  इसे उसे मुझे मेरा मेरी मेरे हमें हमारा आप आपका अपना अपनी अपने कर करें करना करो करे करते करता
  जी बताओ बताइए बताएं बताएँ बता दो दे दें दीजिए चाहिए सकते सकता सकती क्या कब किधर कहां कहाँ
  please plz pls the a an is are was of to in on for and or me my i we you how what where can do
  ka ki ke ko me mein se par hai hain tha aur ya bhi to hi ek koi kuch yeh ye woh wo kya kab
  batao bataiye karna karo kare krna kro mujhe mera meri apna
`).split(' '));

export function tokenize(s) {
  return normalize(s).split(' ').filter(w => w && !STOPWORDS.has(w));
}

// ════════════════════════════════════════════════════════════════════════════
// 2) समानार्थी शब्द — हर समूह का कोई भी शब्द पूरे समूह से मिलता है
// ════════════════════════════════════════════════════════════════════════════
const SYNONYM_GROUPS = [
  ['ग्राहक', 'कस्टमर', 'customer', 'grahak', 'graahak', 'kastamar', 'खरीदार'],
  ['गाड़ी', 'गाडी', 'वाहन', 'बाइक', 'स्कूटर', 'gadi', 'gaadi', 'vehicle', 'bike', 'scooter', 'मोटरसाइकिल'],
  ['जोड़ना', 'जोड़ें', 'जोड़े', 'जोड़', 'नया', 'नई', 'नए', 'बनाना', 'बनाएं', 'बनाएँ', 'बनाये', 'add', 'new', 'create', 'jodna', 'jode', 'naya', 'nayi', 'banana', 'banaye', 'entry', 'एंट्री', 'दर्ज'],
  ['जॉब', 'जोब', 'जॉबकार्ड', 'jobcard', 'job', 'jab', 'सर्विस', 'service', 'servis', 'सर्विसिंग', 'servicing', 'मरम्मत', 'रिपेयर', 'repair', 'वर्कशॉप', 'workshop'],
  ['बिल', 'इनवॉइस', 'इनवाइस', 'invoice', 'bill', 'टैक्स', 'tax', 'चालान'],
  ['रसीद', 'receipt', 'raseed', 'rasid', 'रिसीप्ट', 'पावती'],
  ['पैसा', 'पैसे', 'भुगतान', 'पेमेंट', 'payment', 'paisa', 'paise', 'रकम', 'राशि', 'amount', 'जमा', 'वसूली', 'collection', 'कलेक्शन'],
  ['बकाया', 'बाकी', 'बाक़ी', 'उधार', 'उधारी', 'pending', 'baki', 'baaki', 'bakaya', 'due', 'देय', 'udhaar', 'udhari', 'balance'],
  ['किस्त', 'किश्त', 'emi', 'kist', 'kisht', 'installment', 'इंस्टॉलमेंट', 'लोन', 'loan', 'फाइनेंस', 'finance', 'फ़ाइनेंस'],
  ['रिमाइंडर', 'reminder', 'याद', 'yaad', 'अलर्ट', 'alert', 'नोटिफिकेशन', 'notification', 'सूचना'],
  ['दस्तावेज', 'दस्तावेज़', 'डॉक्यूमेंट', 'document', 'documents', 'doc', 'docs', 'कागज', 'कागज़', 'kagaj', 'dastavej', 'फाइल', 'file', 'वॉल्ट', 'vault'],
  ['फोटो', 'फ़ोटो', 'photo', 'तस्वीर', 'image', 'pic', 'स्कैन', 'scan'],
  ['स्टाफ', 'स्टाफ़', 'staff', 'कर्मचारी', 'employee', 'karmchari', 'मैकेनिक', 'mechanic'],
  ['वेतन', 'सैलरी', 'salary', 'तनख्वाह', 'तनख़्वाह', 'pagar', 'पगार', 'स्लिप', 'slip', 'payslip'],
  ['हाजिरी', 'हाज़िरी', 'attendance', 'हाजरी', 'hajiri', 'उपस्थिति', 'checkin', 'चेकइन', 'check'],
  ['इंसेंटिव', 'incentive', 'बोनस', 'bonus', 'प्रोत्साहन'],
  ['पेनल्टी', 'penalty', 'जुर्माना', 'फाइन', 'fine', 'कटौती'],
  ['मुनाफा', 'मुनाफ़ा', 'फायदा', 'लाभ', 'profit', 'munafa', 'pnl', 'pl', 'नुकसान', 'loss'],
  ['बीमा', 'इंश्योरेंस', 'insurance', 'bima', 'policy', 'पॉलिसी'],
  ['आरटीओ', 'rto', 'आरसी', 'rc', 'नंबर', 'प्लेट', 'plate', 'रजिस्ट्रेशन', 'registration', 'पंजीकरण'],
  ['इंक्वायरी', 'enquiry', 'inquiry', 'पूछताछ', 'लीड', 'lead', 'विजिटर', 'visitor', 'फॉलोअप', 'followup', 'follow'],
  ['कोटेशन', 'quotation', 'quote', 'कोट', 'अनुमान', 'estimate'],
  ['दाम', 'कीमत', 'रेट', 'rate', 'price', 'प्राइस', 'daam', 'keemat', 'onroad', 'ऑनरोड'],
  ['पार्ट', 'पार्ट्स', 'part', 'parts', 'स्पेयर', 'spare', 'सामान'],
  ['स्टॉक', 'stock', 'चालान', 'challan', 'चलान', 'इन्वेंटरी', 'inventory', 'उपलब्ध'],
  ['चैट', 'chat', 'संदेश', 'मैसेज', 'message', 'msg', 'बातचीत'],
  ['मीटिंग', 'meeting', 'वीडियो', 'video', 'कॉल', 'call'],
  ['पिकअप', 'pickup', 'ड्रॉप', 'drop', 'लाना', 'छोड़ना'],
  ['ढूंढना', 'ढूंढें', 'खोज', 'खोजें', 'खोजना', 'search', 'find', 'dhundh', 'dhundhna', 'khoj'],
  ['बदलना', 'बदलें', 'सुधार', 'edit', 'एडिट', 'change', 'update', 'अपडेट', 'badalna', 'badle', 'badlo', 'बदले', 'बदलो'],
  ['हटाना', 'हटाएं', 'मिटाना', 'delete', 'डिलीट', 'remove'],
  ['पिन', 'pin', 'पासवर्ड', 'password', 'लॉगिन', 'login'],
  ['एक्सेल', 'excel', 'इंपोर्ट', 'import', 'xlsx', 'शीट', 'sheet'],
  ['पीडीएफ', 'pdf', 'प्रिंट', 'print', 'डाउनलोड', 'download'],
  ['पता', 'address', 'pata', 'लोकेशन', 'location', 'एड्रेस'],
  ['व्हाट्सएप', 'whatsapp', 'वॉट्सऐप', 'भेजना', 'भेजें', 'share', 'शेयर', 'send'],
];

/** "किस्तें" ↔ "किस्त" — prefix तभी जब फ़र्क़ सिर्फ़ 1 अक्षर का हो ("कामता" ≠ "काम") */
const near = (w, base) => base.length >= 3 && w.length >= 3 && w.startsWith(base) && w.length - base.length <= 1;

const GROUP_OF = new Map();                       // शब्द → समूह index
SYNONYM_GROUPS.forEach((g, i) => g.forEach(w => GROUP_OF.set(normalize(w), i)));

/** एक शब्द को उसके पूरे समूह में फैलाओ (शब्द ख़ुद भी शामिल) */
function expand(word) {
  const i = GROUP_OF.get(word);
  if (i === undefined) {
    // prefix से भी पकड़ो: "किस्तें" → "किस्त"
    for (const [w, gi] of GROUP_OF) {
      if (near(word, w) || near(w, word)) {
        return [word, ...SYNONYM_GROUPS[gi].map(normalize)];
      }
    }
    return [word];
  }
  return SYNONYM_GROUPS[i].map(normalize);
}

// ════════════════════════════════════════════════════════════════════════════
// 3) गाइड — हर काम की कदम-दर-कदम विधि
//    key · icon · title · intro · before[] · steps[{t, d[]}] · tips[] · link
//    admin: true = वह पन्ना सिर्फ़ मालिक को दिखता है (staff को यह गाइड नहीं दिखती)
// ════════════════════════════════════════════════════════════════════════════
export const GUIDES = [
  {
    key: 'new-sale', admin: true, icon: '🏍️', title: 'नई गाड़ी की बिक्री (ग्राहक) दर्ज करना',
    intro: 'नई गाड़ी बेचने पर ग्राहक और गाड़ी का पूरा ब्योरा Vehicle Dashboard में भरा जाता है।',
    before: ['ग्राहक का आधार/पैन', 'चेसिस नंबर, इंजन नंबर, Key नंबर', 'Ex-Showroom दाम और फ़ाइनेंस हो तो फ़ाइनेंसर का नाम'],
    steps: [
      { t: 'Vehicle Dashboard खोलें', d: ['ऊपर के मेनू से "🏍️ Veh Sales" दबाएँ (यह सिर्फ़ admin को दिखता है)।'] },
      { t: 'ग्राहक का ब्योरा भरें', d: ['Customer Name, Father Name (C/O), Mobile, Address, District भरें — * वाले ज़रूरी हैं।'] },
      { t: 'गाड़ी का ब्योरा भरें', d: ['Variant, Color, Chassis No, Engine No, Key No, Battery No और Invoice Date भरें।'] },
      { t: 'दाम और फ़ाइनेंस भरें', d: ['Ex-Showroom Price भरें। लोन हो तो Financer Name लिखें, कैश हो तो ख़ाली छोड़ें।'] },
      { t: 'सेव करें', d: ['सेव होते ही ग्राहक "ग्राहक" सूची में दिखने लगेगा और सर्विस/बीमा रिमाइंडर अपने-आप बनेंगे।'] },
    ],
    tips: ['चेसिस नंबर दोबारा जाँच लें — इसी से गाड़ी पहचानी जाती है।', 'बाक़ी पैसा हो तो उसी समय "भुगतान" में भी entry कर दें।'],
    link: '/veh-dashboard',
  },
  {
    key: 'vehicle-stock', icon: '🚚', title: 'गाड़ी स्टॉक — Challan Excel से import',
    intro: 'Veh Details Excel की "Challan_(2)" sheet की हर गाड़ी स्टॉक में आती है; Vehicle Sales में उसी चेसिस/इंजन (आख़िरी अंक) का ग्राहक जुड़ते ही वह अपने-आप स्टॉक से हट जाती है।',
    before: ['Veh Details वाली Excel फ़ाइल (.xlsm/.xlsx) जिसमें "Challan_(2)" sheet हो'],
    steps: [
      { t: 'गाड़ी स्टॉक पन्ना खोलें', d: ['ऊपर मेनू में "🚚 गाड़ी स्टॉक" दबाएँ।'] },
      { t: 'Excel चुनें', d: ['मेनू → "📥 इंपोर्ट केंद्र" में फ़ाइल चुनें — "Challan_(2)" sheet अपने-आप पहचानी जाती है (सिर्फ़ मालिक)। कॉलम ख़ुद बदलने हों तो "🔍 कॉलम ख़ुद मिलाएँ"।'] },
      { t: 'कॉलम जाँचें', d: ['VEHICLE, VARIANT, COLOUR, CHASIS NO, ENGINE NO, KEY NO, COST NAME अपने-आप पहचाने जाते हैं; ग़लत हो तो बदलें — यह चुनाव याद रहता है।'] },
      { t: 'स्टॉक में डालें', d: ['"✅ स्टॉक में डालें" दबाएँ — वही file दोबारा डालें तो कोई गाड़ी दोहराई नहीं जाती; नई जुड़ती हैं, बाक़ी अपडेट।'] },
      { t: 'बिकी / वापस गाड़ियाँ', d: ['Vehicle Sales में ग्राहक जुड़ते ही गाड़ी "बिक गईं" में जाती है; COST NAME में Return/Refund/EXCG हो तो "वापस गईं" में।'] },
    ],
    tips: ['चेसिस/इंजन के आख़िरी 6 अंक मिलाए जाते हैं — W-314469 = ME4JK…W314469।', 'सहायक से पूछें — "SP 125 काला स्टॉक में है?"'],
    link: '/vehicle-stock',
  },
  {
    key: 'sop', icon: '📘', title: 'SOP और दैनिक रिपोर्ट — रोज़ online भरना',
    intro: 'VP Honda SOP v1.2 अब ऐप में है: हर कर्मचारी अपने पद का दैनिक रिपोर्ट फॉर्म (Excel वाला ही) रोज़ भरता है; मालिक को हर कर्मचारी का पूरा दिन एक जगह दिखता है।',
    before: ['Login का PIN (पहली बार एक बार माँगा जाता है)'],
    steps: [
      { t: 'सुबह — पॉप-अप', d: ['ऐप खुलते ही: हाज़िरी → 📘 SOP (ओपनिंग चेकलिस्ट टिक करें) → आज का काम।'] },
      { t: 'शाम — दैनिक रिपोर्ट', d: ['मेनू → "📘 SOP व दैनिक रिपोर्ट" → "📋 आज की रिपोर्ट": हर खाने में आज का आंकड़ा और टिप्पणी/कारण, फिर क्लोजिंग चेकलिस्ट।', '"✅ मालिक को जमा करें" दबाएँ। आज या कल की रिपोर्ट बदल सकते हैं, जब तक मालिक ने जाँची न हो।'] },
      { t: 'मालिक — टीम का दिन', d: ['"👥 टीम का दिन": हर कर्मचारी की हाज़िरी, रिपोर्ट, लक्ष्य %, चेकलिस्ट, काम, फ़ीडबैक; ★ देकर समीक्षा।', '"📅 लेखा-जोखा": एक कर्मचारी का पूरा महीना, दिन-ब-दिन।'] },
      { t: 'बैठक और स्टॉक मिलान', d: ['हर सोमवार "🗓️ साप्ताहिक बैठक" — एजेंडा, मिनट्स, एक्शन आइटम (जिम्मेदार के रिमाइंडर में काम बनता है)।', 'हर महीने का अंतिम शनिवार "📦 स्टॉक मिलान" — बुक स्टॉक Parts से अपने-आप।'] },
    ],
    tips: ['मालिक "⚙️ पद व लक्ष्य" में हर कर्मचारी का फॉर्म और दिन का लक्ष्य तय करें।', 'मैकेनिक की रिपोर्ट सर्विस मैनेजर "🛠️ मैकेनिक रिपोर्ट" में जाँचते हैं।'],
    link: '/sop',
  },
  {
    key: 'customers', icon: '👥', title: 'ग्राहक ढूँढना और उसका ब्योरा देखना',
    intro: 'किसी भी ग्राहक को नाम, मोबाइल या गाड़ी नंबर से ढूँढा जा सकता है।',
    before: [],
    steps: [
      { t: 'ग्राहक पन्ना खोलें', d: ['नीचे की पट्टी में "ग्राहक" या ऊपर मेनू में "👥 Customers" दबाएँ।'] },
      { t: 'खोज में लिखें', d: ['नाम, मोबाइल के आख़िरी अंक या गाड़ी नंबर लिखें — सूची उसी समय छोटी होगी।'] },
      { t: 'ग्राहक पर टैप करें', d: ['उसकी गाड़ी, सर्विस, बीमा और भुगतान का ब्योरा खुल जाएगा।'] },
    ],
    tips: ['जल्दी हो तो ऊपर "कुछ भी मदद" में बोलें — "रमेश की गाड़ी"।'],
    link: '/customers',
  },
  {
    key: 'jobcard', icon: '🎫', title: 'जॉब कार्ड / सर्विस बिल बनाना',
    intro: 'सर्विस के लिए आई गाड़ी का बिल (Tax Invoice) जॉब कार्ड पन्ने से बनता है।',
    before: ['गाड़ी नंबर या ग्राहक का नाम', 'लगे हुए पार्ट्स', 'लेबर चार्ज और Service KM'],
    steps: [
      { t: 'जॉब कार्ड पन्ना खोलें', d: ['नीचे की पट्टी में "जॉब कार्ड" दबाएँ।'] },
      { t: 'ग्राहक चुनें', d: ['"⭐ SELECT CUSTOMER" में पुराना ग्राहक (existing) चुनें या नया (new) भरें — गाड़ी का ब्योरा अपने-आप भर जाएगा।'] },
      { t: 'सर्विस का ब्योरा भरें', d: ['Service Type, Service KM, Labour Charges (₹) और Payment Mode भरें।'] },
      { t: 'पार्ट्स जोड़ें', d: ['"Select Parts" से पार्ट चुनकर "+ Add" दबाएँ; गलत हो तो "Remove"।'] },
      { t: 'बिल बनाएँ', d: ['"Create Tax Invoice" दबाएँ — बिल सेव होगा और पार्ट्स का स्टॉक अपने-आप घटेगा।'] },
    ],
    tips: ['पुराने बिल "🔍 Filter Invoices" से तारीख़ या नाम से ढूँढें।'],
    link: '/job-cards',
  },
  {
    key: 'payment-tracker', icon: '💰', title: 'बाक़ी पैसा / EMI का हिसाब (Payment Tracker)',
    intro: 'जिस ग्राहक का पैसा बाक़ी है या जो किस्त में दे रहा है, उसका पूरा हिसाब यहाँ रहता है।',
    before: ['ग्राहक का नाम, मोबाइल, गाड़ी', 'कुल दाम, डाउन पेमेंट, बाक़ी रक़म या EMI'],
    steps: [
      { t: 'Payments पन्ना खोलें', d: ['मेनू में ⚡ Smart → "💰 Payments" दबाएँ।'] },
      { t: 'नई entry बनाएँ', d: ['Customer Name, Phone, Vehicle Model, Reg No भरें।'] },
      { t: 'Payment Type चुनें', d: ['EMI हो तो EMI Amount, Total EMIs, EMI Start Date भरें; सिर्फ़ बाक़ी हो तो Pending Amount भरें।'] },
      { t: 'पैसा आने पर जोड़ें', d: ['उस ग्राहक पर "💸 Payment Add करें" दबाकर रक़म, तारीख़ और तरीका (कैश/UPI) भरें।'] },
      { t: 'हिसाब देखें', d: ['"⚠️ Pending Payments" में बाक़ी वाले, "📈 Monthly Collection" में महीने की वसूली दिखती है।'] },
    ],
    tips: ['हर ग्राहक की लाइन में WhatsApp बटन से याद-दिलाने का संदेश भेजें।'],
    link: '/payments',
  },
  {
    key: 'receipt', icon: '🧾', title: 'पैसे की रसीद बनाना',
    intro: 'ग्राहक से पैसा मिलने पर उसकी रसीद Receipts पन्ने से बनती है।',
    before: ['ग्राहक का नाम', 'रक़म और भुगतान का तरीका'],
    steps: [
      { t: 'Receipts पन्ना खोलें', d: ['मेनू में ⚡ Smart → "🧾 Receipts" दबाएँ।'] },
      { t: 'नई रसीद शुरू करें', d: ['"💰 नई Payment Receipt" दबाएँ।'] },
      { t: 'ग्राहक चुनें', d: ['"👤 Customer Search" में नाम या मोबाइल लिखकर ग्राहक चुनें।'] },
      { t: 'रक़म भरकर सेव करें', d: ['रक़म, तरीका (कैश/UPI/बैंक) और नोट भरें — रसीद नंबर अपने-आप बनता है।'] },
    ],
    tips: ['EMI की रसीद हो तो Payment Type में EMI चुनें, ताकि किस्त भी जुड़ जाए।'],
    link: '/received-payments',
  },
  {
    key: 'documents', icon: '📂', title: 'दस्तावेज़ रखना और भेजना (DocumentVault)',
    intro: 'ग्राहक के आधार, पैन, बीमा, RC जैसे काग़ज़ यहाँ सुरक्षित रहते हैं और WhatsApp पर भेजे जा सकते हैं।',
    before: ['काग़ज़ की फ़ोटो या PDF'],
    steps: [
      { t: 'Documents पन्ना खोलें', d: ['मेनू में ⚡ Smart → "📂 Documents" दबाएँ।'] },
      { t: 'नया दस्तावेज़ जोड़ें', d: ['जोड़ने का बटन दबाएँ, Customer Name और Document Type चुनें।'] },
      { t: 'फ़ोटो/PDF लगाएँ', d: ['फ़ाइल चुनें — फ़ोटो अपने-आप छोटी होकर Cloudinary पर जाती है, जगह कम लगती है।'] },
      { t: 'भेजें', d: ['ग्राहक के folder में बीमा, RTO या SU Tax वाले बटन से सही काग़ज़ एक साथ भेजें।'] },
    ],
    tips: ['एक ग्राहक के सारे काग़ज़ उसके नाम वाले folder में मिलते हैं।'],
    link: '/documents',
  },
  {
    key: 'reminders', icon: '🔔', title: 'रिमाइंडर देखना और नया रिमाइंडर बनाना',
    intro: 'सर्विस, बीमा, बाक़ी पैसा और RTO के रिमाइंडर अपने-आप बनते हैं; बाक़ी काम के लिए हाथ से भी बना सकते हैं।',
    before: [],
    steps: [
      { t: 'रिमाइंडर पन्ना खोलें', d: ['नीचे की पट्टी में "रिमाइंडर" दबाएँ।'] },
      { t: 'नया रिमाइंडर', d: ['"📌 नया Reminder" दबाएँ, काम लिखें, तारीख़ चुनें और किसे करना है वह चुनें, फिर "सेव करें"।'] },
      { t: 'काम पूरा होने पर', d: ['उस रिमाइंडर पर "✅ पूरा हुआ" दबाएँ।'] },
      { t: 'ग्राहक को याद दिलाएँ', d: ['WhatsApp बटन से तैयार संदेश भेजें।'] },
    ],
    tips: ['फ़ोन पर notification के लिए रिमाइंडर पन्ने का "चालू करें" बटन एक बार दबाएँ।'],
    link: '/reminders',
  },
  {
    key: 'enquiry', icon: '👁️', title: 'इंक्वायरी / लीड और फ़ॉलो-अप',
    intro: 'शोरूम में आए हर व्यक्ति का रिकॉर्ड Visitors पन्ने पर रखें, ताकि फ़ॉलो-अप न छूटे।',
    before: ['नाम, मोबाइल, किस मॉडल में रुचि'],
    steps: [
      { t: 'Visitors पन्ना खोलें', d: ['मेनू में ⚡ Smart → "👁️ Visitors" दबाएँ।'] },
      { t: 'नया lead जोड़ें', d: ['ऊपर से नया lead जोड़ें — नाम, मोबाइल, मकसद और पसंदीदा मॉडल भरें।'] },
      { t: 'फ़ॉलो-अप दर्ज करें', d: ['lead पर फ़ॉलो-अप की तारीख़ और नोट लिखें; WhatsApp बटन से संदेश भेजें।'] },
      { t: 'हालत बदलें', d: ['बात आगे बढ़े तो stage बदलें; गाड़ी बिक जाए तो won करें।'] },
    ],
    tips: ['"open" छँटाई से सिर्फ़ चल रहे lead दिखते हैं।'],
    link: '/visitors',
  },
  {
    key: 'quotation', icon: '📋', title: 'कोटेशन (दाम का अनुमान) बनाना',
    intro: 'ग्राहक को on-road दाम का कोटेशन बनाकर WhatsApp पर भेज सकते हैं।',
    before: ['मॉडल और variant'],
    steps: [
      { t: 'Quotation पन्ना खोलें', d: ['मेनू में ⚙️ Manage → "📋 Quotation" दबाएँ।'] },
      { t: 'नया कोटेशन', d: ['"नया" दबाएँ, ग्राहक का नाम/मोबाइल और मॉडल चुनें।'] },
      { t: 'सेव और भेजें', d: ['"Save" करें और WhatsApp बटन से भेजें; "Follow-up Date" भी भर दें।'] },
    ],
    tips: ['दाम Price List से आते हैं — पहले नई Price List import कर लें।'],
    link: '/quotation',
  },
  {
    key: 'price-list', icon: '🏷️', title: 'Honda Price List देखना और नई import करना',
    intro: 'हर मॉडल का on-road दाम Price List पन्ने पर रहता है।',
    before: ['नई Rate List की Excel फ़ाइल (import के लिए)'],
    steps: [
      { t: 'Price List खोलें', d: ['नीचे की पट्टी में "Price List" दबाएँ।'] },
      { t: 'नई list import करें', d: ['"📥 Excel से Import" दबाकर फ़ाइल चुनें, जाँच कर सेव करें।'] },
      { t: 'प्रिंट करें', d: ['"🖨️ Print" से काग़ज़ पर निकालें।'] },
    ],
    tips: ['पुरानी 12 list तक याद रहती हैं — दाम कितना बदला, दिख जाता है।'],
    link: '/price-list',
  },
  {
    key: 'attendance', icon: '🕘', title: 'हाज़िरी लगाना',
    intro: 'स्टाफ़ अपनी हाज़िरी Staff पन्ने से फ़ोन की लोकेशन के साथ लगाता है।',
    before: ['फ़ोन में लोकेशन (GPS) चालू'],
    steps: [
      { t: 'Staff पन्ना खोलें', d: ['मेनू में ⚙️ Manage → "👥 Staff Mgmt" दबाएँ।'] },
      { t: 'अपने नाम से login', d: ['अपना नाम चुनें और PIN डालें।'] },
      { t: 'हाज़िरी लगाएँ', d: ['Attendance में आने पर check-in और जाते समय check-out दबाएँ — दुकान से दूर हों तो हाज़िरी मान्य नहीं होगी।'] },
    ],
    tips: ['देर से आने का नियम और दुकान की लोकेशन मालिक Staff पन्ने की settings में तय करते हैं।'],
    link: '/staff-management',
  },
  {
    key: 'incentive-penalty', icon: '🏆', title: 'इंसेंटिव और पेनल्टी जोड़ना',
    intro: 'स्टाफ़ का इंसेंटिव और पेनल्टी Staff पन्ने में दर्ज होते हैं और वेतन में जुड़ते/कटते हैं।',
    before: [],
    steps: [
      { t: 'Staff पन्ना खोलें', d: ['मेनू में ⚙️ Manage → "👥 Staff Mgmt" (admin login से)।'] },
      { t: 'स्टाफ़ चुनें', d: ['जिस व्यक्ति का इंसेंटिव/पेनल्टी है, उसका नाम चुनें।'] },
      { t: 'रक़म और कारण भरें', d: ['category (जैसे retail, late_coming) चुनें, रक़म और विवरण लिखकर सेव करें।'] },
    ],
    tips: ['Leaderboard में देखें इस महीने किसकी सेल सबसे ज़्यादा है।'],
    link: '/staff-management',
  },
  {
    key: 'salary', admin: true, icon: '💵', title: 'वेतन देना और सैलरी स्लिप बनाना',
    intro: 'वेतन, एडवांस और किराए का हिसाब Salary पन्ने पर है (सिर्फ़ मालिक)।',
    before: [],
    steps: [
      { t: 'Salary पन्ना खोलें', d: ['मेनू में ⚙️ Manage → "💵 Salary & Rent" दबाएँ।'] },
      { t: 'व्यक्ति चुनें', d: ['ऊपर के टैब से स्टाफ़ या किराया चुनें।'] },
      { t: 'भुगतान जोड़ें', d: ['"💰 Add Payment" दबाकर वेतन/एडवांस, महीना और तरीका भरें।'] },
      { t: 'स्लिप बनाएँ', d: ['उस भुगतान पर "Salary Slip PDF" बटन दबाएँ।'] },
    ],
    tips: ['स्टाफ़ अपनी स्लिप Staff पन्ने में अपने login से देख सकता है।'],
    link: '/salary-management',
  },
  {
    key: 'pnl', admin: true, icon: '💹', title: 'मुनाफ़ा / P&L देखना और Excel से भरना',
    intro: 'महीने-दर-महीने कमाई, ख़र्च और शुद्ध मुनाफ़ा Dashboard के Profit टैब में है (सिर्फ़ मालिक)।',
    before: ['P&L की Excel फ़ाइल (नया महीना जोड़ने के लिए)'],
    steps: [
      { t: 'Profit टैब खोलें', d: ['ऊपर मेनू में "💹 Profit/Loss" दबाएँ।'] },
      { t: 'नया महीना जोड़ें', d: ['Excel import से Summary sheet चुनें — वही महीना दोबारा आए तो अपडेट हो जाता है।'] },
      { t: 'तुलना देखें', d: ['इस महीने और पिछले महीने का मुनाफ़ा साथ दिखता है।'] },
    ],
    tips: ['P&L में "Access/Accs" = गाड़ी बिक्री का मुनाफ़ा (कमाई) है, accessories नहीं।', 'पक्का हिसाब CA से मिलाएँ।'],
    link: '/dashboard?tab=profit',
  },
  {
    key: 'chat', icon: '💬', title: 'Team Chat और मीटिंग',
    intro: 'टीम आपस में संदेश, फ़ोटो भेज सकती है और वीडियो मीटिंग कर सकती है।',
    before: [],
    steps: [
      { t: 'Chat खोलें', d: ['ऊपर 💬 बटन या मोबाइल मेनू में "Chat" दबाएँ।'] },
      { t: 'संदेश भेजें', d: ['नीचे लिखें और "✓ Send" दबाएँ; 📎 से फ़ोटो/फ़ाइल लगाएँ।'] },
      { t: 'मीटिंग', d: ['🎥 बटन या "Meeting" से वीडियो मीटिंग खोलें।'] },
    ],
    tips: ['ग़लत संदेश पर दबाकर "सबके लिए delete" कर सकते हैं।'],
    link: '/chat',
  },
  {
    key: 'parts', icon: '📦', title: 'पार्ट्स का स्टॉक देखना',
    intro: 'वर्कशॉप के स्पेयर पार्ट्स का स्टॉक Parts पन्ने पर है; बिल बनने पर अपने-आप घटता है।',
    before: [],
    steps: [
      { t: 'Parts खोलें', d: ['ऊपर मेनू में "📦 Parts" दबाएँ।'] },
      { t: 'पार्ट ढूँढें', d: ['नाम या पार्ट नंबर से खोजें — कम स्टॉक वाले अलग दिखते हैं।'] },
      { t: 'नया पार्ट / स्टॉक जोड़ें', d: ['नया पार्ट जोड़ें या मौजूदा पार्ट की मात्रा बदलकर सेव करें।'] },
    ],
    tips: [],
    link: '/parts',
  },
  {
    key: 'pickup', icon: '🛵', title: 'पिकअप-ड्रॉप का हिसाब',
    intro: 'सर्विस के लिए गाड़ी लाने-छोड़ने का काम Pickup-Drop पन्ने पर दर्ज होता है।',
    before: [],
    steps: [
      { t: 'Pickup-Drop खोलें', d: ['मेनू में ⚡ Smart → "🛵 Pickup-Drop" दबाएँ।'] },
      { t: 'नया काम जोड़ें', d: ['ग्राहक, पता, समय और किसे जाना है भरकर सेव करें।'] },
      { t: 'हालत बदलें', d: ['गाड़ी आने/छूटने पर उसकी स्थिति बदल दें।'] },
    ],
    tips: [],
    link: '/pickup-drop',
  },
  {
    key: 'login-pin', icon: '🔑', title: 'Login और PIN बदलना',
    intro: 'स्टाफ़ अपने नाम और PIN से login करता है; मालिक email-password से।',
    before: [],
    steps: [
      { t: 'Login पन्ना', d: ['Logout करने पर login पन्ना खुलता है।'] },
      { t: 'PIN बदलें', d: ['Staff login में PIN बदलने वाला विकल्प खोलें — नाम, पुराना PIN और नया PIN (4–6 अंक) भरें।'] },
      { t: 'PIN भूल गए', d: ['मालिक Staff पन्ने से आपका PIN reset कर सकते हैं।'] },
    ],
    tips: ['अपना PIN किसी को न बताएँ।'],
    link: '/dashboard',
  },
  {
    key: 'offline', icon: '📴', title: 'Internet न हो तो क्या करें',
    intro: 'Internet जाने पर भी ऐप काम सुरक्षित रखता है और बाद में अपने-आप भेज देता है।',
    before: [],
    steps: [
      { t: 'ऊपर का बिल्ला देखें', d: ['"📴 Offline" या "⏳ भेजना बाक़ी" दिखे तो काम कतार में रुका है।'] },
      { t: 'Internet आने पर', d: ['बिल्ले को दबाएँ — रुका हुआ काम उसी समय भेज दिया जाएगा।'] },
      { t: 'सर्वर धीमा हो', d: ['सुबह पहली बार ऐप खुलने में 30–50 सेकंड लग सकते हैं (सर्वर जाग रहा होता है)।'] },
    ],
    tips: [],
    link: '/dashboard',
  },
];

export const GUIDE_BY_KEY = Object.fromEntries(GUIDES.map(g => [g.key, g]));

// ════════════════════════════════════════════════════════════════════════════
// 4) छोटे सवाल-जवाब
// ════════════════════════════════════════════════════════════════════════════
export const FAQS = [
  { q: 'ऐप धीरे क्यों खुल रहा है?', a: 'सुबह पहली बार सर्वर जागने में 30–50 सेकंड लगते हैं। उसके बाद ऐप तेज़ चलता है।', guide: 'offline', link: null },
  { q: 'Notification नहीं आ रही?', a: 'रिमाइंडर पन्ने पर "चालू करें" एक बार दबाएँ और फ़ोन की settings में VP Honda के notification चालू रखें।', guide: 'reminders', link: '/reminders' },
  { q: 'Access का मतलब क्या है (P&L में)?', a: 'P&L में "Access/Accs" का मतलब गाड़ी बिक्री का मुनाफ़ा है — यह कमाई है, accessories का ख़र्च नहीं।', guide: 'pnl', link: '/dashboard?tab=profit' },
  { q: 'कोई पन्ना मुझे क्यों नहीं दिखता?', a: 'मुनाफ़ा, वेतन, रिपोर्ट और Admin जैसे पन्ने सिर्फ़ मालिक के login में दिखते हैं।', guide: null, link: null },
  { q: 'गलत entry हो गई तो?', a: 'उसी पन्ने पर उस entry को खोलकर Edit करें। हटाने का अधिकार ज़्यादातर मालिक के पास है।', guide: null, link: null },
  { q: 'शोरूम का पता और खुलने का समय?', a: 'VP Honda, नरसिंहगढ़ रोड, परवलिया सड़क, भोपाल (म.प्र.) — शोरूम रोज़ लगभग 11 घंटे खुला रहता है।', guide: null, link: null },
  { q: 'फ़ोटो अपलोड नहीं हो रही?', a: 'Internet जाँचें। बहुत बड़ी फ़ोटो अपने-आप छोटी होती है — थोड़ा रुककर फिर कोशिश करें।', guide: 'documents', link: '/documents' },
];

// ════════════════════════════════════════════════════════════════════════════
// 5) खोज-इकाइयाँ — हर गाइड का परिचय + हर कदम एक unit, हर FAQ एक unit
// ════════════════════════════════════════════════════════════════════════════
const tokSet = (s) => new Set(tokenize(s));

const UNITS = [];
GUIDES.forEach(g => {
  UNITS.push({
    kind: 'guide', guide: g.key, step: -1,
    heading: `${g.title}`, body: `${g.intro} ${g.before.join(' ')} ${g.tips.join(' ')}`,
  });
  g.steps.forEach((s, i) => {
    const next = g.steps[i + 1];
    UNITS.push({
      kind: 'step', guide: g.key, step: i,
      heading: s.t, title: g.title, body: s.d.join(' '),
      next: next ? next.t : null,
    });
  });
});
FAQS.forEach((f, i) => UNITS.push({ kind: 'faq', faq: i, guide: f.guide, heading: f.q, body: f.a }));
UNITS.forEach(u => { u.h = tokSet(u.heading); u.t = tokSet(u.title || ''); u.b = tokSet(u.body); });

function hasAny(set, words) {
  for (const w of words) {
    if (set.has(w)) return true;
    for (const t of set) if (near(t, w) || near(w, t)) return true;
  }
  return false;
}

/** किस रास्ते (path) पर कौन सी गाइड "अपनी" है */
const PATH_GUIDES = [
  ['/veh-dashboard', ['new-sale', 'vehicle-stock']], ['/vehicle-stock', ['vehicle-stock']],
  ['/customer', ['customers']], ['/new-customers', ['customers', 'new-sale']], ['/service-customers', ['customers']],
  ['/job-cards', ['jobcard', 'parts']], ['/parts', ['parts', 'jobcard']],
  ['/payments', ['payment-tracker', 'receipt']], ['/received-payments', ['receipt', 'payment-tracker']],
  ['/documents', ['documents']], ['/reminders', ['reminders']], ['/visitors', ['enquiry']],
  ['/quotation', ['quotation', 'price-list']], ['/price-list', ['price-list', 'quotation']],
  ['/staff-management', ['attendance', 'incentive-penalty', 'salary']], ['/salary-management', ['salary']],
  ['/chat', ['chat']], ['/meeting', ['chat']], ['/pickup-drop', ['pickup']],
  ['/dashboard', ['pnl', 'offline']],
];
function guidesForPath(path) {
  const p = String(path || '');
  for (const [pre, keys] of PATH_GUIDES) if (p.startsWith(pre)) return keys;
  return [];
}

/**
 * गाइड/FAQ में खोज. लौटाता है अधिकतम 3 मिलान (top और उसके 60% से ऊपर वाले).
 * score 4 से कम हो तो [] — तब "समझ नहीं आया" दिखाएँ.
 *
 *   searchHelp('जॉब कार्ड कैसे बनाएँ', '/dashboard')
 *     → [{ kind:'step', guide:'jobcard', step:0, score, title, text, next, link, guideTitle, icon }, …]
 */
export function searchHelp(q, path = '') {
  const words = [...new Set(tokenize(q))].filter(w => !/^\d+$/.test(w) && !['कैसे', 'kaise', 'kese', 'kaisa', 'how'].includes(w));
  if (!words.length) return [];
  const groups = words.map(expand);
  const own = new Set(guidesForPath(path));

  const scored = UNITS.map(u => {
    let s = 0, m = 0;
    for (const g of groups) {
      if (hasAny(u.h, g)) { s += 3; m++; }
      else if (hasAny(u.t, g)) { s += 2; m++; }    // कदम में गाइड का नाम
      else if (hasAny(u.b, g)) { s += 1; m++; }
    }
    if (m === 0) return null;
    s += m * m;                                       // ज़्यादा शब्द मिले = बड़ा bonus
    if (u.guide && own.has(u.guide)) s += 1.5;
    if (u.kind === 'guide') s -= 0.5;                 // बराबरी पर सीधा कदम पहले
    if (u.kind === 'faq') s += 1;                     // सीधा सवाल-जवाब मिले तो वही पहले
    return { u, s, m };
  }).filter(Boolean).sort((a, b) => b.s - a.s);

  if (!scored.length || scored[0].s < 4) return [];
  const top = scored[0].s, topM = scored[0].m;
  const usedGuides = new Set();
  const out = [];
  for (const { u, s, m } of scored) {
    if (s < top * 0.6 || out.length >= 3) break;
    if (m < topM) continue;                           // जितना पूछा उतना ही — कम शब्द मिले वाले नहीं
    if (u.guide && usedGuides.has(u.guide)) continue; // एक गाइड से एक ही जवाब
    if (u.guide) usedGuides.add(u.guide);
    out.push(toAnswer(u, s));
  }
  return out;
}

function toAnswer(u, score) {
  if (u.kind === 'faq') {
    const f = FAQS[u.faq];
    const g = f.guide ? GUIDE_BY_KEY[f.guide] : null;
    return { kind: 'faq', score, icon: '❓', title: f.q, text: f.a, guide: f.guide, guideTitle: g?.title || '', link: f.link, next: null };
  }
  const g = GUIDE_BY_KEY[u.guide];
  if (u.step === -1) {
    return {
      kind: 'guide', score, icon: g.icon, guide: g.key, step: -1, guideTitle: g.title,
      title: g.title, text: g.intro, steps: g.steps.map(s => s.t), link: g.link, next: g.steps[0]?.t || null,
    };
  }
  const st = g.steps[u.step];
  return {
    kind: 'step', score, icon: g.icon, guide: g.key, step: u.step, guideTitle: g.title,
    title: `कदम ${u.step + 1}: ${st.t}`, text: st.d.join(' '), link: g.link, next: u.next,
  };
}

// ════════════════════════════════════════════════════════════════════════════
// 6) डेटा वाले सवाल — शब्दावली
// ════════════════════════════════════════════════════════════════════════════
/** एक ग्राहक के बारे में क्या पूछा — intent → शब्द */
export const INTENT_WORDS = {
  vehicle:   ['गाड़ी', 'गाडी', 'वाहन', 'बाइक', 'स्कूटर', 'मॉडल', 'चेसिस', 'इंजन', 'gadi', 'gaadi', 'vehicle', 'bike', 'model', 'chassis', 'engine', 'रंग', 'color', 'colour'],
  photo:     ['फोटो', 'फ़ोटो', 'photo', 'तस्वीर', 'pic', 'image'],
  signature: ['साइन', 'sign', 'signature', 'हस्ताक्षर', 'दस्तखत'],
  service:   ['सर्विस', 'service', 'servis', 'जॉब', 'job', 'jobcard', 'जॉबकार्ड', 'मैकेनिक', 'mechanic', 'सर्विसिंग'],
  due:       ['बकाया', 'बाकी', 'बाक़ी', 'उधार', 'उधारी', 'pending', 'baki', 'baaki', 'due', 'बैलेंस', 'balance', 'देना'],
  payment:   ['पैसा', 'पैसे', 'भुगतान', 'पेमेंट', 'payment', 'रसीद', 'receipt', 'किस्त', 'किश्त', 'emi', 'kist', 'जमा', 'बिक्री', 'सेल', 'sale', 'sales'],
  insurance: ['बीमा', 'इंश्योरेंस', 'insurance', 'bima', 'policy', 'पॉलिसी'],
  rto:       ['rto', 'आरटीओ', 'rc', 'आरसी', 'प्लेट', 'plate', 'रजिस्ट्रेशन', 'registration'],
  docs:      ['दस्तावेज', 'दस्तावेज़', 'document', 'documents', 'doc', 'docs', 'कागज', 'कागज़', 'आधार', 'पैन'],
  phone:     ['मोबाइल', 'फोन', 'फ़ोन', 'नंबर', 'mobile', 'phone', 'number', 'contact'],
  stock:     ['स्टॉक', 'stock', 'उपलब्ध', 'available'],
  salary:    ['वेतन', 'सैलरी', 'salary', 'स्लिप', 'slip', 'तनख्वाह'],
  attendance:['हाजिरी', 'हाज़िरी', 'attendance', 'हाजरी'],
  incentive: ['इंसेंटिव', 'incentive', 'पेनल्टी', 'penalty', 'बोनस'],
  reminder:  ['रिमाइंडर', 'reminder', 'काम', 'याद'],
  profit:    ['मुनाफा', 'मुनाफ़ा', 'profit', 'pnl', 'फायदा', 'लाभ'],
  enquiry:   ['इंक्वायरी', 'enquiry', 'inquiry', 'लीड', 'lead', 'फॉलो', 'फ़ॉलो', 'followup'],
};

/** मॉडल के नाम — ये किसी ग्राहक का नाम नहीं, model filter हैं */
export const MODEL_NAMES = {
  'activa': 'Activa', 'एक्टिवा': 'Activa', 'एक्टिव': 'Activa',
  'shine': 'Shine', 'शाइन': 'Shine', 'साइन100': 'Shine 100',
  'sp': 'SP 125', 'sp125': 'SP 125', 'एसपी': 'SP 125',
  'unicorn': 'Unicorn', 'यूनिकॉर्न': 'Unicorn', 'यूनिकोर्न': 'Unicorn',
  'dio': 'Dio', 'डियो': 'Dio',
  'hornet': 'Hornet', 'हॉर्नेट': 'Hornet', 'हॉरनेट': 'Hornet',
  'livo': 'Livo', 'लिवो': 'Livo',
  'cd110': 'CD 110', 'dream': 'CD 110', 'ड्रीम': 'CD 110',
  'grazia': 'Grazia', 'ग्राजिया': 'Grazia', 'ग्राज़िया': 'Grazia',
  'sp160': 'SP 160', 'shine100': 'Shine 100', 'cb350': 'CB350', 'hness': "H'ness",
};

const COLOR_WORDS = {
  'लाल': 'red', 'red': 'red', 'काला': 'black', 'काली': 'black', 'black': 'black',
  'सफेद': 'white', 'सफ़ेद': 'white', 'white': 'white', 'नीला': 'blue', 'नीली': 'blue', 'blue': 'blue',
  'ग्रे': 'grey', 'grey': 'grey', 'gray': 'grey', 'सिल्वर': 'silver', 'silver': 'silver',
  'हरा': 'green', 'green': 'green', 'पीला': 'yellow', 'yellow': 'yellow', 'मैट': 'matte', 'matte': 'matte',
};

/** वे शब्द जो नाम नहीं हैं, पर intent भी नहीं — सवाल का भराव */
const FILLER = new Set(normalize(`
  दिखाओ दिखाएं दिखाएँ दिखा देखो देखना खोलो खोलें बताओ बताएं बताना लाओ निकालो चाहिए वाला वाली वाले
  कितना कितनी कितने कौन कौनसा कौनसी किसका किसकी किसके किसको सब सभी पूरा पूरी पूरे सारे सारी
  जानकारी डिटेल detail details ब्योरा info विवरण स्थिति status हाल क्या है कहां कहाँ नाम श्री श्रीमती
  आज कल परसों हफ्ते हफ़्ते सप्ताह महीने महीना साल अब तक अभी इस उस पिछले पिछला अगले अगला आने वाले
  dikhao dikha batao kitna kitni kaun kiska kiski sab sabhi pura naam shri ji wala wali
  aaj kal hafte mahine month week today yesterday tomorrow this last next total list लिस्ट सूची
  कुल गिनती संख्या count number का सी सा से गाडियां गाड़ियां गाड़ियाँ गाडियाँ gadiya gadiyan gadiyaan konsi kaunsi
`).split(' '));

const HOWTO = ['कैसे', 'kaise', 'kese', 'kaisa', 'how', 'तरीका', 'tarika', 'विधि', 'steps', 'प्रक्रिया', 'सिखाओ'];

/** सारी गाइड-शब्दावली — इनमें से कोई शब्द नाम नहीं माना जाएगा */
const GUIDE_VOCAB = new Set([
  ...SYNONYM_GROUPS.flat().map(normalize),
  ...GUIDES.flatMap(g => tokenize(g.title)),
]);

/** रिपोर्ट/समय/हालत के शब्द और आम बोलचाल — ये भी नाम नहीं (नीचे REPORT_RULES जुड़ते हैं) */
const NOT_NAME = new Set(normalize(`
  ड्यू due खत्म ख़त्म खतम khatam बीते बीता छूटे छूटी निकल अधूरे अधूरा पूरे बचे बचा
  agle agla pichhle pichle hafte hafta mahine mahina abhi aaj kal tak ab
  हुआ हुई हुए गया गई गए आया आई आए रहा रही रहे है हैं nahi nahin नहीं na aa raha rahi hua gaya
  matlab मतलब kya kyu kyon क्यों क्यूं sabse सबसे ज्यादा zyada jyada top वाले वाली wale wali
  डैशबोर्ड dashboard हाल सारांश summary रिपोर्ट report हिसाब hisab
`).split(' '));

const ALL_INTENT = new Map();
for (const [k, ws] of Object.entries(INTENT_WORDS)) ws.forEach(w => ALL_INTENT.set(normalize(w), k));

function intentOf(w) {
  if (ALL_INTENT.has(w)) return ALL_INTENT.get(w);
  for (const [iw, k] of ALL_INTENT) if (near(w, iw)) return k;
  return null;
}
function modelOf(w) { return MODEL_NAMES[w] || null; }

/**
 * एक-ग्राहक वाला सवाल समझो.
 *   parseDataQuestion('रमेश की गाड़ी')     → { isData:true, name:'रमेश', intents:['vehicle'], digits:'', model:null, howto:false }
 *   parseDataQuestion('9619 का जॉब कार्ड') → { isData:true, name:'', digits:'9619', intents:['service'] … }
 *   parseDataQuestion('जॉब कार्ड कैसे बनाएँ') → { isData:false, howto:true … }
 */
export function parseDataQuestion(q) {
  const raw = normalize(q);
  const all = raw.split(' ').filter(Boolean);
  const howto = all.some(w => HOWTO.includes(w));
  const digitsArr = (String(q || '').match(/\d{4,}/g) || []);
  const digits = digitsArr.length ? digitsArr[digitsArr.length - 1] : '';
  const regMatch = String(q || '').toUpperCase().replace(/\s+/g, '').match(/[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}/);

  const intents = new Set();
  let model = null;
  const nameParts = [];
  for (const w of all) {
    if (/^\d+$/.test(w)) continue;
    const m = modelOf(w); if (m) { model = m; continue; }
    const it = intentOf(w); if (it) { intents.add(it); continue; }
    if (COLOR_WORDS[w] && model) continue;            // "Shine लाल" = रंग; "मोहन लाल" = नाम
    if (STOPWORDS.has(w) || FILLER.has(w) || HOWTO.includes(w)) continue;
    if (GUIDE_VOCAB.has(w) || NOT_NAME.has(w) || REPORT_VOCAB.has(w)) continue;
    if (/\d/.test(w)) continue;                             // MP04AB1234 जैसे — नाम नहीं
    if (w.length < 2) continue;
    nameParts.push(w);
  }
  const name = nameParts.join(' ');
  const isData = !howto && !!(name || digits || regMatch);
  return {
    isData, howto, name, digits,
    regNo: regMatch ? regMatch[0] : '',
    intents: [...intents], model,
  };
}

// ════════════════════════════════════════════════════════════════════════════
// 7) रिपोर्ट वाले सवाल
// ════════════════════════════════════════════════════════════════════════════
/** हर रिपोर्ट — label, icon, कौन सा पन्ना. कौन देख सकता है यह सर्वर (/access) बताता है. */
export const REPORT_TYPES = {
  summary:    { icon: '📊', label: 'आज का हाल',          link: '/dashboard' },
  sales:      { icon: '🏍️', label: 'गाड़ी बिक्री',         link: '/customers' },
  stock:      { icon: '📦', label: 'स्टॉक',               link: '/vehicle-stock' },
  jobcard:    { icon: '🎫', label: 'जॉब कार्ड / सर्विस बिल', link: '/job-cards' },
  servicedue: { icon: '🔧', label: 'सर्विस ड्यू',          link: '/reminders' },
  pending:    { icon: '⏳', label: 'बाक़ी पैसा',           link: '/payments' },
  payments:   { icon: '💰', label: 'आया पैसा',            link: '/received-payments' },
  insurance:  { icon: '🛡️', label: 'बीमा ख़त्म',           link: '/reminders' },
  rto:        { icon: '🪪', label: 'RTO / RC बाक़ी',       link: '/reminders' },
  enquiry:    { icon: '👁️', label: 'इंक्वायरी / लीड',       link: '/visitors' },
  docs:       { icon: '📂', label: 'दस्तावेज़',             link: '/documents' },
  staff:      { icon: '👥', label: 'स्टाफ़ / हाज़िरी',       link: '/staff-management' },
  salary:     { icon: '💵', label: 'वेतन',                 link: '/salary-management' },
  profit:     { icon: '💹', label: 'मुनाफ़ा / P&L',         link: '/dashboard?tab=profit' },
  reminders:  { icon: '🔔', label: 'मेरे रिमाइंडर',         link: '/reminders' },
  customers:  { icon: '👥', label: 'कुल ग्राहक',           link: '/customers' },
};

// type पहचानने के शब्द — क्रम मायने रखता है (पहले ज़्यादा ख़ास)
const REPORT_RULES = [
  ['profit',     ['मुनाफा', 'मुनाफ़ा', 'profit', 'pnl', 'pl', 'फायदा', 'लाभ', 'नुकसान', 'loss', 'कमाई', 'kamai', 'munafa']],
  ['salary',     ['वेतन', 'सैलरी', 'salary', 'तनख्वाह', 'पगार', 'स्लिप', 'slip']],
  ['staff',      ['हाजिरी', 'हाज़िरी', 'attendance', 'हाजरी', 'leaderboard', 'लीडरबोर्ड', 'इंसेंटिव', 'incentive', 'पेनल्टी', 'penalty', 'स्टाफ', 'स्टाफ़', 'staff', 'कर्मचारी']],
  ['insurance',  ['बीमा', 'इंश्योरेंस', 'insurance', 'bima', 'policy', 'पॉलिसी']],
  ['rto',        ['rto', 'आरटीओ', 'rc', 'आरसी', 'प्लेट', 'plate', 'रजिस्ट्रेशन']],
  ['servicedue', ['ड्यू', 'due', 'फ्री', 'free', 'फ्रीसर्विस']],          // "सर्विस" के साथ ही — नीचे देखें
  ['jobcard',    ['जॉब', 'job', 'jobcard', 'जॉबकार्ड', 'मैकेनिक', 'mechanic', 'वर्कशॉप', 'डिलीवरी']],
  ['enquiry',    ['इंक्वायरी', 'enquiry', 'inquiry', 'लीड', 'lead', 'leads', 'विजिटर', 'visitor', 'पूछताछ', 'फॉलो', 'फ़ॉलो', 'followup', 'follow']],
  ['stock',      ['स्टॉक', 'stock', 'उपलब्ध', 'available', 'पड़ी', 'पड़ा']],
  ['pending',    ['बकाया', 'बाकी', 'बाक़ी', 'उधार', 'उधारी', 'pending', 'baki', 'baaki', 'डिफॉल्टर', 'defaulter', 'किस्त', 'किश्त', 'emi', 'kist']],
  ['payments',   ['आया', 'आए', 'मिला', 'मिले', 'वसूली', 'collection', 'कलेक्शन', 'जमा', 'रसीद', 'receipt', 'received', 'कैश', 'cash', 'upi']],
  ['docs',       ['दस्तावेज', 'दस्तावेज़', 'document', 'documents', 'docs', 'कागज', 'कागज़', 'अधूरे']],
  ['reminders',  ['रिमाइंडर', 'reminder', 'reminders', 'काम', 'टास्क', 'task']],
  ['sales',      ['बिकी', 'बिकीं', 'बिका', 'बिके', 'बिक्री', 'सेल', 'sale', 'sales', 'बेची', 'बेचीं', 'बेचे', 'डिलीवर', 'bik', 'biki']],
  ['summary',    ['हाल', 'डैशबोर्ड', 'dashboard', 'सारांश', 'summary', 'रिपोर्ट', 'report', 'हिसाब']],
];

const REPORT_VOCAB = new Set(REPORT_RULES.flatMap(([, ws]) => ws.map(normalize)));

/** "सूची/कुल/सब" जैसे शब्द — रिपोर्ट पक्की */
const FORCE_WORDS = new Set(normalize('लिस्ट सूची list कुल total सभी सब सारे सारी किसका किसकी किसके किसको कौन कौनसे कितना कितनी कितने kitna kitni kitne kiska kiski kaun how many count गिनती संख्या').split(' '));

const PAST_WORDS = new Set(normalize('पिछले पिछला पिछली गए गया last previous pichhle pichle').split(' '));
const NEXT_WORDS = new Set(normalize('अगले अगला अगली आने आनेवाले next agle upcoming').split(' '));

/**
 * पूरे बिज़नेस वाला सवाल समझो.
 *   parseReportQuestion('आज कितनी गाड़ियाँ बिकीं')
 *     → { type:'sales', range:'today', status:'', force:true, ask:['count'], model:null, color:null }
 *
 * range: today | yesterday | tomorrow | week | nextweek | month | lastmonth | all
 * "कल": देय (servicedue, insurance, pending, reminders) के लिए आने वाला, बाक़ी के लिए बीता.
 * type न मिले → null.
 */
export function parseReportQuestion(q) {
  const raw = normalize(q);
  const words = raw.split(' ').filter(Boolean);
  const has = (list) => words.some(w => list.some(x => {
    const nx = normalize(x);
    return w === nx || near(w, nx);
  }));

  // ── type ──────────────────────────────────────────────────────────────────
  let type = null;
  // "आज कौन आया" = हाज़िरी; "सबसे ज़्यादा सेल किसकी" = leaderboard
  const whoCame = has(['कौन', 'kaun']) && has(['आया', 'आए', 'आई', 'aaya', 'aya', 'aaye']);
  const topSeller = has(['सबसे', 'sabse', 'top']) && has(['सेल', 'sale', 'बिक्री', 'ज्यादा', 'ज़्यादा', 'zyada']);
  const visitorsCame = has(['लोग', 'log', 'विजिटर', 'visitor', 'visitors', 'शोरूम', 'showroom']) && has(['आए', 'आये', 'आया', 'aaye', 'aye', 'aaya']);
  if (visitorsCame) type = 'enquiry';
  else if (whoCame || topSeller || has(['present', 'absent', 'गैरहाजिर', 'छुट्टी'])) type = 'staff';
  const svcWord = has(['सर्विस', 'service', 'servis', 'सर्विसिंग']);
  for (const [t, ws] of REPORT_RULES) {
    if (type) break;
    if (t === 'servicedue') {
      if (svcWord && (has(ws) || has(['बाकी', 'बाक़ी', 'pending', 'अगली', 'अगले', 'next']))) { type = 'servicedue'; break; }
      continue;
    }
    if (t === 'pending' && has(ws) && has(['सर्विस', 'service'])) continue;   // "सर्विस बाक़ी" ऊपर पकड़ा
    if (has(ws)) { type = t; break; }
  }
  if (!type && svcWord) type = 'jobcard';
  if (!type && has(['ग्राहक', 'कस्टमर', 'customer', 'customers', 'grahak'])) type = 'customers';
  if (!type && has(['गाड़ी', 'गाडी', 'गाड़ियां', 'गाड़ियाँ', 'गाडियां', 'gadi', 'gaadi', 'gadiya', 'vehicle', 'bike'])
      && (has(['आज', 'महीने', 'हफ्ते', 'कितनी', 'कितने', 'today', 'month']))) type = 'sales';

  // ── model / color filter ─────────────────────────────────────────────────
  let model = null, color = null;
  for (const w of words) { if (!model && MODEL_NAMES[w]) model = MODEL_NAMES[w]; if (!color && COLOR_WORDS[w]) color = COLOR_WORDS[w]; }
  if (!type && model) type = has(['स्टॉक', 'stock', 'उपलब्ध']) ? 'stock' : 'sales';

  // ── range ─────────────────────────────────────────────────────────────────
  const past = words.some(w => PAST_WORDS.has(w));
  const next = words.some(w => NEXT_WORDS.has(w));
  let range = '';
  if (has(['महीने', 'महीना', 'माह', 'month', 'mahine', 'mahina'])) range = past ? 'lastmonth' : 'month';
  else if (has(['हफ्ते', 'हफ़्ते', 'हफ्ता', 'हफ़्ता', 'सप्ताह', 'week', 'hafte', 'hafta'])) range = next ? 'nextweek' : (past ? 'lastweek' : 'week');
  else if (has(['परसों'])) range = 'all';
  else if (words.includes('कल') || words.includes('kal') || has(['yesterday', 'tomorrow'])) {
    const forward = ['servicedue', 'insurance', 'pending', 'reminders'].includes(type);
    range = has(['yesterday']) ? 'yesterday' : has(['tomorrow']) ? 'tomorrow' : (forward ? 'tomorrow' : 'yesterday');
  }
  else if (has(['आज', 'aaj', 'today', 'abhi', 'अभी'])) range = 'today';
  else if (raw.includes('अब तक') || raw.includes('ab tak') || has(['abtak', 'कुल', 'total'])) range = 'all';

  const explicitRange = !!range;
  // डिफ़ॉल्ट range — हर type का अपना
  if (!range && type) {
    range = { sales: 'month', payments: 'today', jobcard: 'today', enquiry: 'today', servicedue: 'week',
              insurance: 'month', staff: 'today', salary: 'month', profit: 'month', reminders: 'today',
              summary: 'today' }[type] || 'all';
  }

  // ── status ────────────────────────────────────────────────────────────────
  let status = '';
  if (has(['डिफॉल्टर', 'defaulter', 'defaulted'])) status = 'defaulted';
  else if (has(['बीते', 'overdue', 'छूटे', 'छूटी', 'निकल'])) status = 'overdue';
  else if (has(['अधूरे', 'अधूरा', 'incomplete'])) status = 'incomplete';
  else if (type === 'enquiry' && has(['फॉलो', 'फ़ॉलो', 'follow', 'followup'])) status = 'followup';
  else if (type === 'jobcard' && has(['डिलीवरी', 'delivery', 'खुले', 'open'])) status = 'open';
  else if (type === 'staff' && (topSeller || has(['leaderboard', 'लीडरबोर्ड']))) status = 'leaderboard';
  else if (type === 'staff' && whoCame) status = 'attendance';
  else if (type === 'staff' && has(['इंसेंटिव', 'incentive'])) status = 'incentive';
  else if (type === 'staff' && has(['पेनल्टी', 'penalty'])) status = 'penalty';

  // ── ask: गिनती या सूची? ───────────────────────────────────────────────────
  const ask = [];
  if (has(['कितना', 'कितनी', 'कितने', 'kitna', 'kitni', 'kitne', 'गिनती', 'संख्या', 'count', 'how many'])) ask.push('count');
  if (has(['लिस्ट', 'सूची', 'list', 'किसका', 'किसकी', 'किसके', 'किसको', 'कौन', 'kaun', 'kiska', 'kiski', 'नाम', 'दिखाओ', 'दिखाएं', 'dikhao', 'वाले', 'वाली', 'wale', 'wali'])) ask.push('list');
  if (has(['रकम', 'राशि', 'रुपये', 'रुपए', 'amount', 'पैसा', 'पैसे'])) ask.push('amount');

  const mine = ['reminders', 'salary', 'staff'].includes(type) && has(['मेरे', 'मेरा', 'मेरी', 'mere', 'mera', 'meri', 'my']);
  const force = mine || words.some(w => FORCE_WORDS.has(w)) || raw.includes('अब तक');
  return { type, range, status, force, ask, model, color, explicitRange };
}

// ════════════════════════════════════════════════════════════════════════════
// 8) सवाल किस रास्ते जाए — रिपोर्ट → एक ग्राहक → गाइड
// ════════════════════════════════════════════════════════════════════════════
/**
 * path = खुला पन्ना (गाइड की खोज में उसकी अपनी गाइड को थोड़ी बढ़त).
 *   routeQuestion('आज की सेल')          → { route:'report', report:{…} }
 *   routeQuestion('रमेश की गाड़ी')      → { route:'lookup', data:{…} }
 *   routeQuestion('रसीद कैसे बनाएँ')    → { route:'guide',  data:{…} }
 */
export function routeQuestion(q, path = '') {
  const data = parseDataQuestion(q);
  if (data.howto) return { route: 'guide', data };
  const report = parseReportQuestion(q);
  const hasId = !!(data.digits || data.regNo);

  // स्टॉक: बचा हुआ शब्द ग्राहक का नाम नहीं, मॉडल है ("Rubie स्टॉक में", "Raavta लाल कितनी")
  if (report.type === 'stock') {
    if (!report.model && data.name) {
      const m = data.name.split(' ').filter(w => !COLOR_WORDS[w]).join(' ');
      if (m) report.model = m.slice(0, 20);
    }
    return { route: 'report', report, data };
  }

  // 1) रिपोर्ट — "सूची/कुल/सब" हो, या कोई नाम/नंबर न बचा हो
  if (report.type && (report.force || (!data.name && !hasId))) {
    // अकेला शब्द ("रसीद") — न समय, न गिनती, न हालत → पहले गाइड देखो
    const vague = !report.force && !report.explicitRange && !report.ask.length && !report.status && !report.model;
    if (vague && searchHelp(q, path).length) return { route: 'guide', data, report };
    return { route: 'report', report, data };
  }
  // 2) एक ग्राहक — नाम या नंबर बचा
  if (data.isData) {
    // न कोई intent, न नंबर ("notification nahi aa raha") — गाइड में मिले तो गाइड
    if (!data.intents.length && !hasId && !report.type && searchHelp(q, path).length) return { route: 'guide', data, report };
    return { route: 'lookup', data, report };
  }
  if (report.type) return { route: 'report', report, data };
  return { route: 'guide', data };
}

// ════════════════════════════════════════════════════════════════════════════
// 9) पन्ने की समझ — खुले पन्ने के हिसाब से सुझाए सवाल
//    `need` = वह रिपोर्ट type जो इस सवाल के लिए चाहिए (भूमिका में न हो तो chip छिपे)
// ════════════════════════════════════════════════════════════════════════════
const CHIPS = {
  '/dashboard':        [['आज का हाल', 'summary'], ['आज कितनी गाड़ियाँ बिकीं', 'sales'], ['इस महीने का मुनाफ़ा', 'profit'], ['किसका पैसा बाक़ी है', 'pending'], ['आज के रिमाइंडर', 'reminders']],
  '/veh-dashboard':    [['इस महीने की सेल', 'sales'], ['इस महीने Activa की सेल', 'sales'], ['कुल स्टॉक', 'stock'], ['नई गाड़ी की बिक्री कैसे दर्ज करें', null]],
  '/vehicle-stock':    [['कुल स्टॉक', 'stock'], ['Shine लाल स्टॉक में है?', 'stock'], ['Activa स्टॉक में कितनी', 'stock'], ['Challan Excel कैसे import करें', null]],
  '/customer':         [['कुल कितने ग्राहक', 'customers'], ['ग्राहक कैसे ढूँढें', null], ['अगले हफ़्ते सर्विस ड्यू', 'servicedue']],
  '/job-cards':        [['आज के जॉब कार्ड', 'jobcard'], ['जॉब कार्ड कैसे बनाएँ', null], ['पार्ट कैसे जोड़ें', null], ['अगले हफ़्ते सर्विस ड्यू', 'servicedue']],
  '/payments':         [['किसका पैसा बाक़ी है', 'pending'], ['डिफ़ॉल्टर लिस्ट', 'pending'], ['पेमेंट कैसे जोड़ें', null], ['आज कितना पैसा आया', 'payments']],
  '/received-payments':[['आज कितना पैसा आया', 'payments'], ['इस महीने की वसूली', 'payments'], ['रसीद कैसे बनाएँ', null]],
  '/documents':        [['किसके दस्तावेज़ अधूरे', 'docs'], ['दस्तावेज़ कैसे जोड़ें', null], ['बीमा कैसे भेजें', null]],
  '/reminders':        [['आज के रिमाइंडर', 'reminders'], ['इस महीने बीमा ख़त्म', 'insurance'], ['अगले हफ़्ते सर्विस ड्यू', 'servicedue'], ['किसकी RC बाक़ी', 'rto'], ['नया रिमाइंडर कैसे बनाएँ', null]],
  '/visitors':         [['आज कितनी इंक्वायरी', 'enquiry'], ['फ़ॉलो-अप बाक़ी', 'enquiry'], ['नया lead कैसे जोड़ें', null]],
  '/staff-management': [['आज कौन आया', 'staff'], ['इस महीने सबसे ज़्यादा सेल किसकी', 'staff'], ['हाज़िरी कैसे लगाएँ', null], ['इंसेंटिव कैसे जोड़ें', null]],
  '/salary-management':[['इस महीने का वेतन कितना', 'salary'], ['सैलरी स्लिप कैसे बनाएँ', null]],
  '/chat':             [['चैट में फ़ोटो कैसे भेजें', null], ['मीटिंग कैसे करें', null]],
  '/price-list':       [['Price List कैसे import करें', null], ['कोटेशन कैसे बनाएँ', null]],
  '/quotation':        [['कोटेशन कैसे बनाएँ', null], ['Price List कैसे import करें', null]],
  '/parts':            [['पार्ट्स का स्टॉक', 'stock'], ['जॉब कार्ड कैसे बनाएँ', null]],
};
const DEFAULT_CHIPS = [['आज का हाल', 'summary'], ['आज कितनी गाड़ियाँ बिकीं', 'sales'], ['किसका पैसा बाक़ी है', 'pending'], ['जॉब कार्ड कैसे बनाएँ', null], ['रसीद कैसे बनाएँ', null]];

/**
 * helpContext('/payments', ['pending','payments'])
 *   → { chips:['किसका पैसा बाक़ी है', …], guides:[GUIDE…] }
 * `allowed` न दें तो सारे chips (गाइड वाले हमेशा दिखते हैं).
 */
export function helpContext(path = '', allowed = null) {
  const p = String(path || '');
  let list = DEFAULT_CHIPS;
  for (const pre of Object.keys(CHIPS)) if (p.startsWith(pre)) { list = CHIPS[pre]; break; }
  const ok = (need) => !need || !allowed || allowed.includes(need);
  const chips = list.filter(([, need]) => ok(need)).map(([q]) => q).slice(0, 6);
  if (chips.length < 4) {
    for (const [q, need] of DEFAULT_CHIPS) if (chips.length < 4 && ok(need) && !chips.includes(q)) chips.push(q);
  }
  return { chips, guides: guidesForPath(p).map(k => GUIDE_BY_KEY[k]).filter(Boolean) };
}

/** "समझ नहीं आया" के साथ दबाने लायक उदाहरण */
export const EXAMPLES = ['जॉब कार्ड कैसे बनाएँ', 'आज कितनी गाड़ियाँ बिकीं', 'रमेश की गाड़ी', 'किसका पैसा बाक़ी है', 'अगले हफ़्ते सर्विस ड्यू'];
