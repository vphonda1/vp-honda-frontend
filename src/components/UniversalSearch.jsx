// ════════════════════════════════════════════════════════════════════════════
// UniversalSearch.jsx — 🔎 ऊपर दाईं तरफ़ का गोल खोज बटन (Ctrl+K से भी)
// ════════════════════════════════════════════════════════════════════════════
// पहले खोलते ही सारे ग्राहक, सारे parts और सारे bill फ़ोन में उतरते थे. अब खोज सर्वर पर होती है (utils/finder.js),
// वही जो "कुछ भी मदद" में है: नाम, पिता, गाँव, नंबर, चेसिस, part, bill और हर पेज. खिड़की दबाने पर ही उतरती है.
// ════════════════════════════════════════════════════════════════════════════
import { lazy, Suspense, useEffect, useState } from 'react';
import { Search } from 'lucide-react';

const SearchBox = lazy(() => import('./SearchBox'));

export default function UniversalSearch() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const k = e => { if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); setOpen(true); } if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  return (
    <>
      <button type="button" className="vp-float" onClick={() => setOpen(true)} title="खोजें (Ctrl+K)" aria-label="खोजें: ग्राहक, गाड़ी, part, bill या पेज"
        style={{ position: 'fixed', top: 80, right: 16, zIndex: 49, background: 'linear-gradient(135deg, #DC0000, #B91C1C)', color: '#fff', border: 'none', borderRadius: '50%', width: 48, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 20px rgba(220,0,0,0.4)', cursor: 'pointer' }}>
        <Search size={20} />
      </button>
      {open && <Suspense fallback={null}><SearchBox close={() => setOpen(false)} /></Suspense>}
    </>
  );
}
