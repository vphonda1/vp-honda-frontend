// menu.js — 🧭 सारे पन्ने, काम के हिसाब से 9 हिस्सों में 🆕
// ऊपर का मेनू, फ़ोन का मेनू और पन्ने के ऊपर की "साथ के पन्ने" पट्टी, तीनों यहीं से बनते हैं. नया पन्ना जोड़ना हो तो एक पंक्ति.
// own = सिर्फ़ मालिक. किस कर्मचारी को क्या दिखे, वह पहले की तरह utils/perms.js से.
export const MENU = [
  { id: 'profit', icon: '💹', label: 'मुनाफ़ा', color: '#15803d', items: [
    { icon: '📊', label: 'मेरा पूरा हिसाब', sub: 'ख़र्च, किस्त, लोन, प्रॉपर्टी', path: '/my-business', own: 1 },
    { icon: '📥', label: 'क्या डालना बाक़ी', sub: 'काग़ज़ डालें, CA को क्या गया', path: '/my-business?tab=home', own: 1 },
    { icon: '📆', label: 'हर महीने मुनाफ़ा, घाटा', sub: 'VP Honda, MD अलग और साथ', path: '/my-business?tab=month', own: 1 },
    { icon: '🏦', label: 'खाते, लोन, OD, पेंशन', sub: 'स्टेटमेंट डालें, पूरी डिटेल', path: '/my-business?tab=loan', own: 1 },
    { icon: '✅', label: 'आपस में मिलान', sub: 'कहाँ ग़लती है, कैसे सुधारें', path: '/my-business?tab=match', own: 1 },
    { icon: '💹', label: 'असली मुनाफ़ा', sub: 'सिर्फ़ VP Honda का', path: '/profit', own: 1 },
    { icon: '📅', label: 'महीने-वार', sub: 'ग्राफ़ और पूरी टेबल', path: '/profit?tab=month', own: 1 },
    { icon: '📦', label: 'मेरे पास क्या है', sub: 'गाड़ी, parts, उधार', path: '/profit?tab=have', own: 1 },
    { icon: '🧾', label: 'ख़र्च', sub: 'किस पर कितना गया', path: '/profit?tab=cost', own: 1 },
    { icon: '📗', label: 'Excel वाला P&L', sub: 'Summary sheet जैसा', path: '/dashboard?open=profit', own: 1 }] },
  { id: 'gst', icon: '🧾', label: 'GST', color: '#0f766e', items: [
    { icon: '🧾', label: 'GST, हर 3 महीने', sub: 'क्या हुआ, क्या बाक़ी', path: '/gst', own: 1 },
    { icon: '📥', label: 'GSTR-1, 3B, 2B डालें', sub: 'कहाँ से उतरेगी, अपलोड', path: '/gst?go=form', own: 1 },
    { icon: '🔍', label: 'CA ने क्या दिखाया', sub: 'क्या छोड़ा, क्या जोड़ा', path: '/gst?go=show', own: 1 },
    { icon: '📤', label: 'CA को GST भेजें', sub: 'सिर्फ़ GST के काग़ज़', path: '/gst?go=send', own: 1 },
    { icon: '📸', label: 'पक्के बिल', sub: 'ख़रीद की फ़ोटो, मिलान', path: '/bills', own: 1 }] },
  { id: 'itr', icon: '📘', label: 'ITR', color: '#3730a3', items: [
    { icon: '📘', label: 'ITR, साल में एक बार', sub: 'क्या हुआ, क्या बाक़ी', path: '/itr', own: 1 },
    { icon: '📥', label: 'ITR के काग़ज़ डालें', sub: 'स्टेटमेंट, Form 16, AIS', path: '/itr?go=docs', own: 1 },
    { icon: '📤', label: 'CA को ITR भेजें', sub: 'सिर्फ़ ITR के काग़ज़', path: '/itr?go=send', own: 1 },
    { icon: '📥', label: 'भरी हुई ITR डालें', sub: 'CA ने जो भरी', path: '/itr?go=filed', own: 1 },
    { icon: '🔍', label: 'ITR में क्या दिखाया', sub: 'business, पेंशन, कमाई', path: '/itr?go=show', own: 1 }] },
  { id: 'sale', icon: '🏍️', label: 'बिक्री', color: '#DC0000', items: [
    { icon: '📈', label: 'गाड़ी बिक्री', sub: 'महीने और मॉडल से', path: '/veh-dashboard', own: 1 },
    { icon: '🚚', label: 'गाड़ी स्टॉक', sub: 'कौन सी गाड़ी खड़ी है', path: '/vehicle-stock' },
    { icon: '📋', label: 'Quotation', sub: 'ग्राहक को दाम का पन्ना', path: '/quotation' },
    { icon: '🏷️', label: 'Price List', sub: 'सब मॉडल के दाम', path: '/price-list' },
    { icon: '🚪', label: 'गेट पास', sub: 'किसने किसको दी', path: '/gate-pass' },
    { icon: '🚗', label: 'RTO बाक़ी', sub: 'नंबर, RC, प्लेट', path: '/rto' },
    { icon: '👁️', label: 'Visitors', sub: 'showroom में आए लोग', path: '/visitors' }] },
  { id: 'cust', icon: '👥', label: 'ग्राहक', color: '#2563eb', items: [
    { icon: '👥', label: 'सब ग्राहक', sub: 'खोजें, पूरा रिकॉर्ड', path: '/customers' },
    { icon: '🔔', label: 'Reminders', sub: 'आज किसे फ़ोन करना है', path: '/reminders' },
    { icon: '🎂', label: 'जन्मदिन', sub: 'ग्राहक और नॉमिनी', path: '/birthdays' },
    { icon: '🛡️', label: 'EW (warranty)', sub: 'किसकी बाक़ी, किसकी ख़त्म', path: '/ew' },
    { icon: '📱', label: 'ग्राहक ऐप', sub: 'शिकायत, बुकिंग', path: '/cust-app' },
    { icon: '📨', label: 'ग्राहक संदेश', sub: 'SMS, ईमेल अपने-आप', path: '/reminders?v=auto', own: 1 },
    { icon: '📇', label: 'नंबर, ईमेल सूची', sub: 'सबके संपर्क', path: '/reminders?v=list' }] },
  { id: 'work', icon: '🔧', label: 'सर्विस', color: '#0f766e', items: [
    { icon: '🎫', label: 'Job Cards', sub: 'सर्विस में आई गाड़ियाँ', path: '/job-cards' },
    { icon: '📦', label: 'Parts इन्वेंटरी', sub: 'stock, डिमांड, ख़रीद', path: '/parts' },
    { icon: '🛵', label: 'Pickup-Drop', sub: 'घर से लाना, छोड़ना', path: '/pickup-drop' }] },
  { id: 'cash', icon: '💰', label: 'पैसा', color: '#b45309', items: [
    { icon: '💰', label: 'Payments', sub: 'किससे कितना लेना', path: '/payments' },
    { icon: '🧾', label: 'रसीदें', sub: 'आया हुआ पैसा', path: '/received-payments' },
    { icon: '📄', label: 'सारे bill', sub: 'गाड़ी, सर्विस, पार्ट्स', path: '/invoice-management', own: 1 },
    { icon: '💵', label: 'वेतन, किराया', sub: 'किसका कितना बाक़ी', path: '/salary-management', own: 1 },
    { icon: '🎁', label: 'ख़र्च लिखें', sub: 'बिजली, मरम्मत, Gift', path: '/salary-management?tab=exp', own: 1 },
    { icon: '🤝', label: 'सुराना पोर्टल', sub: 'Statement का मिलान', path: '/surana', own: 1 }] },
  { id: 'team', icon: '👔', label: 'स्टाफ़', color: '#7e22ce', items: [
    { icon: '📋', label: 'आज का काम', sub: 'किसे क्या करना है', path: '/dashboard?brief=1' },
    { icon: '🏆', label: 'स्टाफ़ का रिज़ल्ट', sub: 'टारगेट, अंक, इंसेंटिव', path: '/sop?tab=result', own: 1 },
    { icon: '🎯', label: 'मेरा टारगेट', sub: 'अंक, चेतावनी, इनाम', path: '/sop?tab=month', mine: 1 },
    { icon: '📘', label: 'SOP, रिपोर्ट', sub: 'दिन का काम और नियम', path: '/sop' },
    { icon: '👔', label: 'स्टाफ़', sub: 'हाज़िरी, काम, login', path: '/staff-management' },
    { icon: '🌴', label: 'छुट्टी', sub: 'आवेदन, मंज़ूरी', path: '/leave' },
    { icon: '📊', label: 'हाज़िरी डैशबोर्ड', sub: 'महीने का हिसाब', path: '/attendance-dashboard', own: 1 },
    { icon: '💬', label: 'Team Chat', sub: 'आपस में बात', path: '/chat' },
    { icon: '🎥', label: 'मीटिंग', sub: 'वीडियो पर', path: '/meeting' },
    { icon: '📅', label: 'Calendar', sub: 'तारीख़ और कार्यक्रम', path: '/calendar' }] },
  { id: 'desk', icon: '🗂️', label: 'दफ़्तर', color: '#475569', items: [
    { icon: '📂', label: 'Documents', sub: 'काग़ज़ और नोट', path: '/documents' },
    { icon: '🖨️', label: 'ख़ाली फ़ॉर्म', sub: 'छपाई के लिए', path: '/blank-forms' },
    { icon: '📥', label: 'इंपोर्ट केंद्र', sub: 'Excel लाएँ, उसी में वापस भरें, PDF', path: '/data-import' },
    { icon: '🩺', label: 'Reports', sub: 'क्या ख़राब है, कैसे ठीक हो', path: '/reports', own: 1 },
    { icon: '⚙️', label: 'सारी सेटिंग्स', sub: 'हर सेटिंग एक जगह', path: '/reports?tab=set', own: 1 },
    { icon: '🧰', label: 'औज़ार, backup', sub: 'data की कॉपी', path: '/reports?tab=tools', own: 1 },
    { icon: '❓', label: 'मदद, गाइड', sub: 'ऐप कैसे चलाएँ', path: '/help' }] },
];
/** इस login को दिखने वाला मेनू */
export const menuFor = (user, ok) => (['admin', 'staff'].includes(user?.role) ? MENU.map(g => ({ ...g, items: g.items.filter(i => (!i.own || user.role === 'admin') && (!i.mine || user.role === 'staff') && ok(i.path)) })).filter(g => g.items.length) : []);
/** अभी कौन सा पन्ना खुला है: पहले पूरा पता, फिर बिना ?… वाला */
export function whereAt(groups, loc) {
  const full = loc.pathname + loc.search, q = new URLSearchParams(loc.search), all = groups.flatMap(g => g.items.map(i => ({ g, i })));
  return all.find(x => x.i.path === full) || all.find(x => { const [p, s] = x.i.path.split('?'); return s && p === loc.pathname && [...new URLSearchParams(s)].every(([k, v]) => q.get(k) === v); }) || all.find(x => x.i.path === loc.pathname) || null;
}
