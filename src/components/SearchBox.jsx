// ════════════════════════════════════════════════════════════════════════════
// SearchBox.jsx — 🔎 खोज की खिड़की 🆕   (UniversalSearch.jsx का गोल बटन इसे खोलता है)
// लिखते-लिखते: ग्राहक (बाक़ी पैसे के साथ), पेज, parts, bill. सबसे नीचे: यही सवाल "कुछ भी मदद" से पूछो.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useSuggest } from '../utils/useSuggest';
import { isOwner } from '../utils/owner';

const C = { ink: '#0f172a', sub: '#64748b', line: '#e2e8f0', red: '#DC0000', bad: '#b91c1c' };
export default function SearchBox({ close }) {
  const nav = useNavigate(), [q, setQ] = useState(''), box = useRef(null), { people, parts, bills, pages, busy, err } = useSuggest(q, isOwner(), true), t = q.trim();
  useEffect(() => { const x = setTimeout(() => box.current?.focus(), 60); return () => clearTimeout(x); }, []);
  const go = l => { close(); if (l?.startsWith('event:')) window.dispatchEvent(new Event(l.slice(6))); else if (l) nav(l); };
  const ask = () => { close(); window.dispatchEvent(new CustomEvent('vp-ask', { detail: { q: t } })); };
  const Row = ({ i, a, b, r, on }) => <button type="button" onClick={on} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', background: 'none', border: 'none', borderTop: `1px solid ${C.line}`, padding: '10px 14px', cursor: 'pointer', font: 'inherit', color: C.ink, textAlign: 'left' }}><span style={{ fontSize: 19, width: 24, textAlign: 'center', flexShrink: 0 }}>{i}</span><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', fontSize: 15, overflowWrap: 'anywhere' }}>{a}</b>{b && <span style={{ display: 'block', fontSize: 12.5, color: C.sub, overflowWrap: 'anywhere' }}>{b}</span>}</span>{r && <b style={{ fontSize: 13, whiteSpace: 'nowrap', color: /बाक़ी/.test(r) ? C.bad : C.ink }}>{r}</b>}</button>;
  const Head = ({ children }) => <div style={{ fontSize: 12.5, fontWeight: 800, color: C.sub, padding: '10px 14px 5px' }}>{children}</div>, none = t.length >= 2 && !busy && !err && !people.length && !parts.length && !bills.length && !pages.length;
  return createPortal(
    <div onClick={close} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)', zIndex: 9000, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', padding: '56px 10px 10px' }}>
      <div role="dialog" aria-label="खोजें" onClick={e => e.stopPropagation()} style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 620, maxHeight: 'calc(100vh - 76px)', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,.35)' }}>
        <form onSubmit={e => { e.preventDefault(); if (t) ask(); }} style={{ display: 'flex', gap: 8, padding: 10, borderBottom: `2px solid ${C.red}` }}>
          <input ref={box} value={q} onChange={e => setQ(e.target.value)} placeholder="नाम, पिता का नाम, नंबर, part, bill या पेज" aria-label="क्या खोजना है" autoComplete="off" style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', fontSize: 16, padding: '8px 6px', color: C.ink, background: 'transparent' }} />
          <button type="button" onClick={close} aria-label="बंद करें" style={{ border: 'none', background: '#f1f5f9', borderRadius: 10, width: 42, height: 42, fontSize: 17, fontWeight: 900, cursor: 'pointer', color: C.ink }}>✕</button>
        </form>
        <div style={{ overflowY: 'auto', overscrollBehavior: 'contain' }}>
          {t.length < 2 && <div style={{ padding: '18px 16px 20px', fontSize: 14, lineHeight: 1.8, color: '#334155' }}><b>दो अक्षर लिखते ही सुझाव आने लगेंगे।</b><br />दीपक · दीपक कमल सिंह (पिता का नाम साथ में) · 8959 (मोबाइल या गाड़ी नंबर) · परवलिया (गाँव) · ब्रेक शू · bill 876 · RTO</div>}
          {err && <div style={{ padding: 16, color: C.bad, fontWeight: 700, fontSize: 14 }}>⚠️ {err}</div>}
          {people.length > 0 && <><Head>👤 ग्राहक</Head>{people.map(p => <Row key={p.pick} i={p.pick.startsWith('staff') ? '👨‍🔧' : '👤'} a={p.name} b={[p.sub, p.phoneMasked].filter(Boolean).join(' · ')} r={p.right} on={() => go(p.to)} />)}</>}
          {pages.length > 0 && <><Head>📄 पेज</Head>{pages.map(p => <Row key={p.link} i={p.icon} a={p.name} on={() => go(p.link)} />)}</>}
          {parts.length > 0 && <><Head>🔩 Parts</Head>{parts.map((p, i) => <Row key={i} i="🔩" a={p.name} b={p.sub} r={p.right} on={() => go(p.link)} />)}</>}
          {bills.length > 0 && <><Head>🧾 Bill</Head>{bills.map((p, i) => <Row key={i} i="🧾" a={p.name} b={p.sub} r={p.right} on={() => go(p.link)} />)}</>}
          {busy && !people.length && !pages.length && <div style={{ padding: 18, color: C.sub, fontSize: 14 }}>⏳ खोज रहे हैं…</div>}
          {none && <div style={{ padding: '16px 14px 4px', fontSize: 14 }}>"{t}" नहीं मिला। नाम दूसरी तरह लिखें या मोबाइल के आख़िरी 4 अंक।</div>}
          {t.length >= 2 && <Row i="✨" a={`"${t}" कुछ भी मदद से पूछें`} b="हिसाब, गिनती, कैसे करें, कुछ भी" on={ask} />}
        </div>
      </div>
    </div>, document.body);
}
