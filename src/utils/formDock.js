// formDock.js — 🆕 📝 दाईं तरफ़ वाला "फ़ॉर्म" बटन: कौन-कौन से फ़ॉर्म, और उसे कहीं से भी खोलना
// नया फ़ॉर्म जोड़ना हो तो यहाँ एक पंक्ति और components/FormDock.jsx में उसका पन्ना
export const FORMS = [
  { key: 'sale',    path: '/sale-form',      icon: '🏍️', label: 'गाड़ी की बिक्री',  sub: 'नया ग्राहक, RTO, स्टॉक' },
  { key: 'day',     path: '/day-form',       icon: '📋', label: 'आज का काम (SOP)',  sub: 'दिनभर का काम भरें, शाम को जमा करें' },      // 🆕
  { key: 'service', path: '/service-form',   icon: '🔧', label: 'गाड़ी की सर्विस',  sub: 'सर्विस, पार्ट्स, bill' },
  { key: 'parts',   path: '/parts-form',     icon: '🔩', label: 'Parts की entry', sub: 'Part No डालें, मात्रा भरें, stock में जुड़ जाएगा' },
  { key: 'demand',  path: '/demand-form',    icon: '📝', label: 'Part की डिमांड', sub: 'ग्राहक को कौन सा part चाहिए, आते ही बता देंगे' },
  { key: 'visit',   path: '/visit-form',     icon: '👁️', label: 'Showroom में आए लोग', sub: 'नाम, नंबर, साथ वाले, स्वागत का WhatsApp' },
  { key: 'acc',     path: '/accessory-form', icon: '🎁', label: 'Accessories की entry', sub: 'Helmet, Leg guard, Matty…' },
  { key: 'blank',   path: '/blank-forms',    icon: '🖨️', label: 'ख़ाली फ़ॉर्म (छपाई)', sub: 'Intimation, ग्राहक और SOP फ़ॉर्म, A4 पन्ना' },      // 🆕
];
/** openForm('parts') या openForm('sale', 'id=…') */
export const openForm = (key = '', query = '') => window.dispatchEvent(new CustomEvent('vp-form', { detail: { key, query } }));
