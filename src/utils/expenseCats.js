// ════════════════════════════════════════════════════════════════════════════
// src/utils/expenseCats.js — 🆕 🧾 महीने के ख़र्च के मद (backend: models/Expense.js — वही नाम)
// किराया इसमें नहीं — वह सैलरी खाते में है, ताकि दो बार न गिने.
// ════════════════════════════════════════════════════════════════════════════
export const EXPENSE_CATS = [
  ['electricity', '⚡', 'बिजली बिल'], ['maintenance', '🔧', 'मेंटेनेंस'], ['water', '💧', 'पानी'], ['internet', '📶', 'इंटरनेट / फ़ोन'],
  ['repair', '🛠️', 'मरम्मत'], ['cleaning', '🧹', 'सफ़ाई'], ['security', '🛡️', 'चौकीदार / सुरक्षा'], ['tea', '☕', 'चाय-पानी'],
  ['stationery', '🖨️', 'स्टेशनरी / प्रिंट'], ['tax', '🏛️', 'टैक्स / लाइसेंस'], ['other', '📦', 'अन्य'],
];
const MAP = Object.fromEntries(EXPENSE_CATS.map(([k, i, l]) => [k, { icon: i, label: l }]));
export const catOf = k => MAP[k] || MAP.other;
/** entry का नाम — "अन्य" में लिखा हुआ नाम */
export const expLabel = x => (x.category === 'other' && x.label ? x.label : catOf(x.category).label);
export const SHOP_PLACE = 'दुकान / शोरूम';
/** {electricity: 2350, …} → "⚡ बिजली बिल ₹2,350 · 🔧 मेंटेनेंस ₹500" */
export const expLine = by => EXPENSE_CATS.filter(([k]) => by?.[k]).map(([k, i, l]) => `${i} ${l} ₹${Math.round(by[k]).toLocaleString('en-IN')}`).join(' · ');
export const sumBy = list => list.reduce((o, x) => { o[x.category] = (o[x.category] || 0) + (Number(x.amount) || 0); return o; }, {});
