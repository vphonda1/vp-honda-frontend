// ui3d.js — 🎨 उभरे हुए (3D) बटन, रंगीन खाने और हिस्सों के रंग, पूरे ऐप के फ़ॉर्मों के लिए एक ही जगह 🆕
// दबाने और focus का असर index.css में है (--b3 और --fld वाली शैली पर). रंग बदलना हो तो सिर्फ़ यहाँ.
const light = bg => { const h = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(bg || ''); if (!h) return false; const x = h[1].length === 3 ? [...h[1]].map(c => c + c).join('') : h[1], [r, g, b] = [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16)); return r * 0.3 + g * 0.59 + b * 0.11 > 205; };
/** बटन की सतह: ऊपर चमक, नीचे मोटा किनारा, ज़मीन पर छाया */
export const b3 = bg => (!bg || bg === 'none' || bg === 'transparent' ? { background: bg } : light(bg)
  ? { background: `linear-gradient(180deg, rgba(255,255,255,.9), rgba(255,255,255,0) 55%, rgba(15,23,42,.05)), ${bg}`, boxShadow: 'inset 0 -2px 0 rgba(15,23,42,.10), 0 2px 5px rgba(15,23,42,.10)', '--b3': 1 }
  : { background: `linear-gradient(180deg, rgba(255,255,255,.26), rgba(255,255,255,0) 50%, rgba(0,0,0,.10)), ${bg}`, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.38), inset 0 -3px 0 rgba(0,0,0,.24), 0 3px 8px rgba(15,23,42,.24)', '--b3': 1 });
export const cardLook = { background: '#fff', border: '1px solid #dbe3ef', borderRadius: 16, boxShadow: '0 1px 2px rgba(15,23,42,.05), 0 6px 18px rgba(30,27,75,.07)' };
export const fldLook = { border: '1.5px solid #c7d2e5', borderRadius: 11, background: '#f7faff', boxShadow: 'inset 0 1.5px 3px rgba(15,23,42,.07)', '--fld': 1 };
/** हिस्सों के रंग: [गहरा, हल्का चमकीला, पीछे का] */
export const TONES = [['#1d4ed8', '#4f7df3', '#f2f6ff'], ['#0f766e', '#22a699', '#effcf9'], ['#b45309', '#e08a1e', '#fffaf0'], ['#7e22ce', '#a855d8', '#fbf5ff'], ['#be123c', '#e8476c', '#fff4f6']];
export const toneOf = (n, title) => TONES[(Number(n) > 0 ? Number(n) - 1 : [...String(typeof title === 'string' ? title.replace(/[\d()]/g, '').trim() : '')].reduce((t, c) => t + c.codePointAt(0), 0)) % TONES.length];
/** पन्ने का पिछला रंग, उसी फ़ॉर्म के रंग की हल्की झलक के साथ */
export const pageBg = color => (/^#[0-9a-f]{6}$/i.test(color || '') ? `linear-gradient(180deg, ${color}2b, ${color}0d 340px, rgba(255,255,255,0) 620px), #eef2f9` : '#eef2f9');
