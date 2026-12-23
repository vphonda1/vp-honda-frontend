// formDock.js — 🆕 📝 दाईं तरफ़ वाला "फ़ॉर्म" बटन: कौन-कौन से फ़ॉर्म, और उसे कहीं से भी खोलना
// नया फ़ॉर्म जोड़ना हो तो यहाँ एक पंक्ति और components/FormDock.jsx में उसका पन्ना
export const FORMS = [
  { key: 'sale',    path: '/sale-form',      icon: '🏍️', label: 'गाड़ी की बिक्री',  sub: 'नया ग्राहक, RTO, स्टॉक' },
  { key: 'service', path: '/service-form',   icon: '🔧', label: 'गाड़ी की सर्विस',  sub: 'सर्विस, पार्ट्स, bill' },
  { key: 'parts',   path: '/parts-form',     icon: '🔩', label: 'Parts आए / निकले', sub: 'आज की तारीख़ में stock + या −' },
  { key: 'acc',     path: '/accessory-form', icon: '🎁', label: 'Accessories आईं / निकलीं', sub: 'Helmet, Leg guard, Matty…' },
];
/** openForm('parts') या openForm('sale', 'id=…') */
export const openForm = (key = '', query = '') => window.dispatchEvent(new CustomEvent('vp-form', { detail: { key, query } }));
