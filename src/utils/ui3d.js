// ui3d.js — 🎨 उभरे हुए (3D) बटन, रंगीन खाने और हिस्सों के रंग, पूरे ऐप के फ़ॉर्मों के लिए एक ही जगह 🆕
// दबाने और focus का असर index.css में है (--b3 और --fld वाली शैली पर). रंग बदलना हो तो सिर्फ़ यहाँ.
const light = bg => { const h = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(bg || ''); if (!h) return false; const x = h[1].length === 3 ? [...h[1]].map(c => c + c).join('') : h[1], [r, g, b] = [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16)); return r * 0.3 + g * 0.59 + b * 0.11 > 205; };
/** बटन की सतह: ऊपर चमक, नीचे मोटा किनारा, ज़मीन पर छाया */
export const b3 = bg => (!bg || bg === 'none' || bg === 'transparent' ? { background: bg } : light(bg)
  ? { background: `linear-gradient(180deg, rgba(255,255,255,.9), rgba(255,255,255,0) 55%, rgba(15,23,42,.05)), ${bg}`, boxShadow: 'inset 0 -2px 0 rgba(15,23,42,.10), 0 2px 5px rgba(15,23,42,.10)', '--b3': 1 }
  : { background: `linear-gradient(180deg, rgba(255,255,255,.26), rgba(255,255,255,0) 50%, rgba(0,0,0,.10)), ${bg}`, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.38), inset 0 -3px 0 rgba(0,0,0,.24), 0 3px 8px rgba(15,23,42,.24)', '--b3': 1 });
// --card, --tb, --tc ऊपर वाले हिस्से (पन्ना या Section) से आते हैं, इसलिए खाने और डिब्बे ख़ुद उसी रंग के हो जाते हैं
export const cardLook = { background: 'var(--card, #fff)', border: '1.5px solid var(--tb, #dbe3ef)', borderRadius: 16, boxShadow: '0 1px 2px rgba(15,23,42,.06), 0 8px 20px rgba(30,27,75,.12)' };
export const fldLook = { border: '1.5px solid var(--tb, #b6c5de)', borderRadius: 11, background: '#fff', boxShadow: 'inset 0 2px 4px rgba(15,23,42,.09)', '--fld': 1 };
/** हिस्सों के रंग: [गहरा, चमकीला, पीछे ऊपर, पीछे नीचे, किनारा] */
export const TONES = [['#1d4ed8', '#3b9bff', '#bcd7ff', '#e6f0ff', '#8ab4f8'], ['#0f766e', '#14b8a6', '#a8ecdc', '#e0faf3', '#66cbb8'], ['#b45309', '#f59e0b', '#ffd98f', '#fff3d6', '#eab04e'], ['#7e22ce', '#c04df0', '#dfc3ff', '#f5eaff', '#bf90ee'], ['#be123c', '#ff5c7f', '#ffc0cd', '#ffeaef', '#f390a6']];
export const toneOf = (n, title) => TONES[(Number(n) > 0 ? Number(n) - 1 : [...String(typeof title === 'string' ? title.replace(/[\d()]/g, '').trim() : '')].reduce((t, c) => t + c.codePointAt(0), 0)) % TONES.length];
/** एक हिस्से का पूरा रंग: पीछे, किनारा, उसके खाने और नाम */
export const toneBox = ([deep, , top, low, edge]) => ({ background: `linear-gradient(180deg, ${top}, ${low})`, borderColor: edge, '--tb': edge, '--tc': deep, '--card': '#fff' });
// ── पन्ने का पिछला रंग ──  [रंग की दिशा तक, तीन रंग, डिब्बे, किनारा]
const HUES = [[18, ['#ff8f8f', '#ffc08a', '#ffa3c7'], '#fff1ee', '#f0a0a0'], [70, ['#ffbe5c', '#ff9f85', '#ffd1e0'], '#fff6e5', '#e9b45f'], [165, ['#74dd9b', '#8fe3cf', '#cdea8f'], '#ecfbf1', '#7cc99a'], [200, ['#5fd6c5', '#86d3f5', '#a9bcff'], '#e8faf7', '#6cc6ba'], [235, ['#76b6ff', '#a4a7ff', '#dcaeff'], '#ebf3ff', '#8ab4f8'], [300, ['#b08cff', '#f09fe6', '#ffbfa8'], '#f6efff', '#bd9bf2'], [345, ['#ff8fc0', '#ffb08f', '#cda6ff'], '#fff0f6', '#ee9cc0'], [361, ['#ff8f8f', '#ffc08a', '#ffa3c7'], '#fff1ee', '#f0a0a0']];
const pick = color => { const h = /^#[0-9a-f]{6}$/i.exec(color || '') ? [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255) : [0.15, 0.39, 0.92], M = Math.max(...h), d = M - Math.min(...h), [r, g, b] = h, H = !d ? 220 : (60 * (M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 360) % 360; return HUES.find(x => H <= x[0]); };
const DOTS = 'radial-gradient(rgba(255,255,255,.5) 1.6px, transparent 1.9px) 0 0 / 22px 22px';
/** फ़ॉर्म: पूरा रंगीन पन्ना. डिब्बे और खाने भी उसी रंग के */
export const formBg = color => { const [, [a, b, c], card, edge] = pick(color); return { background: `${DOTS}, linear-gradient(168deg, ${a}, ${b} 48%, ${c})`, '--card': `linear-gradient(180deg, #fff, ${card})`, '--tb': edge }; };
/** बाक़ी पन्ने: वही रंग, थोड़ा हल्का, ताकि लंबी सूचियाँ आराम से पढ़ी जाएँ */
export const pageBg = color => { const [, [a, b, c]] = pick(color); return `linear-gradient(168deg, ${a}80, ${b}59 420px, ${c}4d 1000px), #fff`; };
export const isForm = () => /-form$|^\/quotation$/.test(window.location.pathname);
