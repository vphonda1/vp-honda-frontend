// components/MsgTabs.jsx — रिमाइंडर पेज के ऊपर की पट्टी: याद दिलाना · आज के काम · सबको भेजें · अपने-आप · Template · नंबर-ईमेल · भेजे हुए 🆕
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { C, chip } from './EntryKit';

/** *तारे* के बीच का हिस्सा मोटा, जैसा WhatsApp और ईमेल में दिखता है */
export const Rich = ({ t }) => String(t || '').split(/(\*[^*\n]+\*)/).map((x, i) => (/^\*[^*\n]+\*$/.test(x) ? <b key={i}>{x.slice(1, -1)}</b> : x));

/** [पता, निशान, नाम, नीचे की पंक्ति, सिर्फ़ मालिक] */
export const VIEWS = [
  ['', '🔔', 'याद दिलाना', '', 0], ['day', '📄', 'आज के काम', 'सबके साझे काम और आपके अपने, PDF के साथ', 0], ['send', '📣', 'सबको भेजें', 'त्योहार, ऑफ़र या सूचना, बहुत लोगों को एक साथ', 1], ['auto', '⚡', 'अपने-आप', 'कौन सा संदेश अपने-आप जाए, और रोकने का बटन', 1],
  ['tpl', '📝', 'Template', 'ग्राहक को जाने वाले सारे तैयार संदेश', 0], ['list', '📇', 'नंबर, ईमेल', 'गाड़ी, सर्विस, Quotation, showroom… सबके नंबर एक जगह', 0], ['log', '📜', 'भेजे हुए', 'किसे क्या गया, कब गया, क्यों नहीं गया', 1],
];
export default function MsgTabs({ v = '', owner }) {
  const nav = useNavigate(), box = useRef(null);
  useEffect(() => { const e = box.current?.querySelector('[aria-current]'); if (e) box.current.scrollTo({ left: e.offsetLeft - 70 }); }, [v]);
  return <nav ref={box} aria-label="रिमाइंडर और संदेश" style={{ display: 'flex', gap: 6, overflowX: 'auto', position: 'relative', background: '#fff', border: `1px solid ${C.line}`, borderRadius: 14, padding: 7, margin: '0 56px 10px 0' }}>{VIEWS.filter(x => owner || !x[4]).map(([k, i, l]) => <button key={k} type="button" aria-current={v === k ? 'page' : undefined} onClick={() => v !== k && nav(k ? `/reminders?v=${k}` : '/reminders')} style={{ ...chip(v === k), whiteSpace: 'nowrap', flexShrink: 0, padding: '9px 12px' }}>{i} {l}</button>)}</nav>;
}
