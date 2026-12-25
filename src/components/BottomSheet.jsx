// components/BottomSheet.jsx — 🆕 नीचे से खुलने वाली खिड़की. फ़ोन का Back पहले इसे बंद करता है, पेज नहीं
import { useEffect, useRef } from 'react';
import { C, btn } from './EntryKit';

let live = 0;      // एक खिड़की बंद होकर उसी पल दूसरी खुले (जैसे नई रसीद → बनी हुई रसीद) तो Back न चले, वरना दूसरी भी बंद हो जाती है
export default function BottomSheet({ title, close, children, wide }) {
  const out = useRef(close); out.current = close;
  useEffect(() => {
    live++; document.body.setAttribute('data-vp-modal-open', '1'); if (!window.history.state?.vpOverlay) window.history.pushState({ ...(window.history.state || {}), vpOverlay: true }, '');
    const pop = () => out.current(), esc = e => e.key === 'Escape' && out.current(); window.addEventListener('popstate', pop); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('popstate', pop); window.removeEventListener('keydown', esc); live--; if (!live) document.body.removeAttribute('data-vp-modal-open'); setTimeout(() => { if (!live && window.history.state?.vpOverlay) window.history.back(); }, 0); };
  }, []);
  return (
    <div onClick={close} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.6)', zIndex: 170, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()} style={{ background: 'linear-gradient(170deg, #cfe0ff, #eadcff 60%, #ffe1ea)', color: C.ink, width: '100%', maxWidth: wide ? 760 : 560, maxHeight: '90vh', overflowY: 'auto', overscrollBehavior: 'contain', borderRadius: '18px 18px 0 0', padding: '14px 14px 28px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}><b style={{ fontSize: 17, minWidth: 0, overflowWrap: 'anywhere' }}>{title}</b><button type="button" onClick={close} aria-label="बंद करें" style={{ ...btn('#fff', C.ink, C.line), padding: '6px 12px' }}>✕</button></div>
        {children}
      </div>
    </div>
  );
}
