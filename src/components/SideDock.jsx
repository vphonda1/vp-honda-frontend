// ════════════════════════════════════════════════════════════════════════════
// SideDock.jsx — 🆕 दाईं तरफ़, 🔎 के ठीक नीचे, हर पेज पर: 📝 फ़ॉर्म और ✨ कुछ भी मदद
// (दोनों का भारी हिस्सा बटन दबाने पर ही download होता है — app हल्का रहता है)
// ════════════════════════════════════════════════════════════════════════════
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const FormDock = lazy(() => import('./FormDock'));
const HelpAssistant = lazy(() => import('./HelpAssistant'));

/** सफ़ेद बातचीत-बुलबुला, अंदर VP Honda लोगो (पहले से cache वाला /logo.png), कोने में सुनहरा तारा */
const HelpLogo = () => (
  <svg width="27" height="27" viewBox="0 0 32 32" aria-hidden="true" style={{ display: 'block' }}>
    <defs><clipPath id="vpHelpClip"><circle cx="15" cy="14" r="9.2" /></clipPath></defs>
    <path d="M15 2.5C8 2.5 2.5 7.6 2.5 14c0 3 1.2 5.7 3.2 7.8L4.4 28.5l6.3-3.1c1.4.4 2.8.6 4.3.6 7 0 12.5-5.1 12.5-11.5S22 2.5 15 2.5z" fill="#fff" />
    <image href="/logo.png" x="5.8" y="4.8" width="18.4" height="18.4" clipPath="url(#vpHelpClip)" preserveAspectRatio="xMidYMid slice" />
    <path d="M27 1.2l1.1 2.6 2.7.3-2 1.9.6 2.7L27 7.3l-2.4 1.4.6-2.7-2-1.9 2.7-.3z" fill="#facc15" stroke="#fff" strokeWidth=".6" />
  </svg>
);
const round = (top, bg, glow) => ({ position: 'fixed', top, right: 16, zIndex: 49, width: 48, height: 48, borderRadius: '50%', border: 'none', background: bg, color: '#fff', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, lineHeight: 1, boxShadow: `0 4px 18px ${glow}` });
/** फ़ोन पर नीचे पढ़ते समय चारों गोल बटन (🔎 📝 मदद ⚡) किनारे खिसक जाते हैं, ताकि दाम और रक़म न ढकें. ज़रा-सा ऊपर खींचते ही वापस */
const FLOAT = '@media(max-width:1023px){.vp-float{transition:transform .22s ease,opacity .22s ease!important}body.vp-reading .vp-float{transform:translateX(56px)!important;opacity:.55}}';
function useReading() {
  useEffect(() => {
    let last = window.scrollY, far = 0;
    const f = () => {
      const y = window.scrollY, d = y - last; last = y;
      if (y < 60) { far = 0; document.body.classList.remove('vp-reading'); return; }
      far = Math.sign(d) === Math.sign(far) ? far + d : d;                 // एक ही दिशा में कितना चला — उँगली के हल्के हिलने से न झपके
      if (far > 24) document.body.classList.add('vp-reading'); else if (far < -24) document.body.classList.remove('vp-reading');
    };
    window.addEventListener('scroll', f, { passive: true });
    return () => { window.removeEventListener('scroll', f); document.body.classList.remove('vp-reading'); };
  }, []);
}
const word = { fontSize: 9.5, fontWeight: 900 };

export default function SideDock({ user }) {
  const [form, setForm] = useState(null);                 // { key, query } — खुला हो तब
  const [help, setHelp] = useState(false), [q, setQ] = useState(null);      // q = खोज की खिड़की से आया सवाल
  const nav = useRef(null); useReading();
  useEffect(() => {
    nav.current = document.querySelector('nav');          // सहायक अपनी ऊँचाई ऊपर की पट्टी से नापता है
    const f = e => { setHelp(false); setForm({ ...(e.detail || {}) }); };
    const g = e => { setForm(null); setHelp(true); setQ({ q: e.detail?.q || '', at: Date.now() }); };
    window.addEventListener('vp-form', f); window.addEventListener('vp-ask', g);
    return () => { window.removeEventListener('vp-form', f); window.removeEventListener('vp-ask', g); };
  }, []);
  if (!user) return null;
  return (
    <>
      <style>{FLOAT}</style>
      <button type="button" className="vp-float" onClick={() => { setHelp(false); setForm({}); }} title="फ़ॉर्म — बिक्री, सर्विस, Parts, Accessories" aria-label="फ़ॉर्म भरें" style={round(136, 'linear-gradient(135deg, #16a34a, #15803d)', 'rgba(22,163,74,.4)')}>
        <span style={{ fontSize: 17, marginBottom: 1 }}>📝</span><span style={word}>फ़ॉर्म</span>
      </button>
      <button type="button" className={help ? undefined : 'vp-float'} onClick={() => setHelp(h => !h)} title="कुछ भी मदद" aria-label="कुछ भी मदद — सहायक खोलें" aria-expanded={help} style={round(192, 'linear-gradient(135deg, #f97316, #ec4899 55%, #8b5cf6)', 'rgba(236,72,153,.4)')}>
        <HelpLogo /><span style={word}>मदद</span>
      </button>
      {form && <Suspense fallback={null}><FormDock user={user} start={form} onClose={() => setForm(null)} /></Suspense>}
      {help && createPortal(<Suspense fallback={null}><HelpAssistant open start={q} onClose={() => { setHelp(false); setQ(null); }} user={user} anchorRef={nav} /></Suspense>, document.body)}
    </>
  );
}
