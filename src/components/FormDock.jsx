// ════════════════════════════════════════════════════════════════════════════
// FormDock.jsx — 🆕 📝 फ़ॉर्म की खिड़की (दाईं तरफ़ के बटन से, किसी भी पेज पर)
// ऊपर सूची (dropdown) → जो चुना, उसके खाने उसी के नीचे. पीछे वाला पेज जहाँ था वहीं रहता है.
// ════════════════════════════════════════════════════════════════════════════
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { C, Dock } from './EntryKit';
import { FORMS } from '../utils/formDock';
import { pageOk } from '../utils/perms';      // 🆕 🔐

const VIEW = {
  day: lazy(() => import('../pages/DayFormPage')), blank: lazy(() => import('../pages/DayFormPage')),      // 🆕
  sale: lazy(() => import('../pages/SaleFormPage')), service: lazy(() => import('../pages/ServiceFormPage')),
  demand: lazy(() => import('../pages/DemandFormPage')), visit: lazy(() => import('../pages/VisitFormPage')), parts: lazy(() => import('../pages/StockFormPage')), acc: lazy(() => import('../pages/StockFormPage')),
};

export default function FormDock({ user, start, onClose }) {
  const [at, setAt] = useState({ key: start?.key || '', query: start?.query || '', n: 0 });
  const [list, setList] = useState(!start?.key);
  const body = useRef(null);
  const pick = useCallback((key, query = '') => { setAt(a => ({ key, query, n: a.n + 1 })); setList(false); body.current?.scrollTo(0, 0); }, []);
  useEffect(() => { if (start?.key) pick(start.key, start.query); }, [start, pick]);

  // फ़ोन का "पीछे" बटन → सिर्फ़ यह खिड़की बंद हो, पेज नहीं बदले
  const closed = useRef(false);
  const close = useCallback((moving) => { if (closed.current) return; closed.current = true; if (moving !== true && window.history.state?.vpDock) window.history.back(); onClose(); }, [onClose]);
  useEffect(() => {
    window.history.pushState({ ...(window.history.state || {}), vpDock: 1 }, '');
    const back = () => { if (!closed.current) { closed.current = true; onClose(); } }, esc = e => e.key === 'Escape' && close();
    window.addEventListener('popstate', back); window.addEventListener('keydown', esc);
    const was = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('popstate', back); window.removeEventListener('keydown', esc); document.body.style.overflow = was; };
  }, [close, onClose]);

  const dock = useMemo(() => ({ pick, close, query: at.query }), [pick, close, at.query]);
  const cur = FORMS.find(f => f.key === at.key), View = VIEW[at.key];
  const row = { display: 'flex', alignItems: 'center', gap: 11, width: '100%', textAlign: 'left', border: 'none', cursor: 'pointer', color: C.ink };
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, zIndex: 165, background: 'rgba(15,23,42,.5)' }} onClick={() => close()}>
      <div role="dialog" aria-label="फ़ॉर्म" data-form-dock onClick={e => e.stopPropagation()} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 'min(620px, 100%)', background: C.bg, display: 'flex', flexDirection: 'column', boxShadow: '-8px 0 30px rgba(0,0,0,.3)' }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '10px 10px 8px', background: 'linear-gradient(135deg, #1e1b4b, #DC0000)' }}>
          <button type="button" aria-haspopup="listbox" aria-expanded={list} onClick={() => setList(l => !l || !cur)} style={{ ...row, flex: 1, minWidth: 0, background: '#fff', borderRadius: 11, padding: '9px 12px' }}>
            <span style={{ fontSize: 21 }}>{cur?.icon || '📝'}</span><b style={{ flex: 1, fontSize: 16 }}>{cur?.label || 'कौन सा फ़ॉर्म भरना है?'}</b><span aria-hidden="true" style={{ fontSize: 15, color: C.sub, transform: list ? 'rotate(180deg)' : 'none' }}>▼</span>
          </button>
          <button type="button" onClick={() => close()} aria-label="बंद करें" style={{ width: 44, height: 44, borderRadius: 11, border: '1px solid rgba(255,255,255,.4)', background: 'rgba(255,255,255,.15)', color: '#fff', fontSize: 18, fontWeight: 900, cursor: 'pointer' }}>✕</button>
        </div>
        {list && (
          <div role="listbox" aria-label="फ़ॉर्म की सूची" style={{ background: '#fff', borderBottom: `1px solid ${C.line}`, boxShadow: '0 8px 18px rgba(15,23,42,.12)' }}>
            {FORMS.filter(f => pageOk(f.path)).map(f => (
              <button key={f.key} type="button" role="option" aria-selected={f.key === at.key} onClick={() => pick(f.key)} style={{ ...row, padding: '13px 16px', borderTop: `1px solid ${C.line}`, background: f.key === at.key ? '#fef2f2' : '#fff' }}>
                <span style={{ fontSize: 23, width: 30, textAlign: 'center' }}>{f.icon}</span><span><b style={{ fontSize: 15.5 }}>{f.label}</b><span style={{ display: 'block', fontSize: 12.5, color: C.sub }}>{f.sub}</span></span>
              </button>
            ))}
          </div>
        )}
        <div ref={body} data-form-scroll style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain' }}>
          {View && !pageOk(cur.path) && <div style={{ padding: 30, textAlign: 'center' }}><div style={{ fontSize: 34 }}>🔒</div><b>यह फ़ॉर्म आपके काम में नहीं है।</b><p style={{ color: C.sub }}>चाहिए तो मालिक से कहें।</p></div>}
          {View && pageOk(cur.path) && <Dock.Provider value={dock}><Suspense fallback={<div style={{ padding: 30, textAlign: 'center', color: C.sub }}>⏳ खुल रहा है…</div>}><View key={`${at.key}-${at.n}`} user={user} kind={at.key} /></Suspense></Dock.Provider>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
