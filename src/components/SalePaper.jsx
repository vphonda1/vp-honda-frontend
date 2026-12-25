// SalePaper.jsx — 📄 🆕 बटन: इस ग्राहक का भरा हुआ A4 फ़ॉर्म देखें, भेजें, छापें (पन्ना: utils/paperForms.js salePaper)
import { lazy, Suspense, useState } from 'react';
import { apiFetch } from '../utils/apiConfig';
const PaperSheet = lazy(() => import('./PaperSheet'));
export default function SalePaper({ id, name, style }) {
  const [x, setX] = useState(null), [err, setErr] = useState('');
  const open = async () => { setErr(''); try { const [c, m] = await Promise.all([apiFetch(`/api/entry/sale/${id}`), import('../utils/paperForms')]); setX({ make: fs => m.salePaper(c, fs) }); } catch (e) { setErr(e.message); } };
  return <><button type="button" onClick={open} style={style}>📄 ग्राहक फ़ॉर्म (PDF)</button>{err && <div role="alert" style={{ color: '#b91c1c', fontSize: 13, fontWeight: 700, width: '100%' }}>⚠️ {err}</div>}
    {x && <Suspense fallback={null}><PaperSheet title={`📄 ${name || 'ग्राहक'} का फ़ॉर्म`} name={`VP_Honda_Grahak_${String(name || '').replace(/[^A-Za-z0-9]+/g, '_') || id}`} make={x.make} close={() => setX(null)} /></Suspense>}</>;
}
