// SalePaper.jsx — 📄 🆕 बटन: इस ग्राहक का Intimation या ग्राहक फ़ॉर्म (भरा हुआ A4 पन्ना) देखें, भेजें, छापें
// पन्ना हर बार बिक्री के record से बनता है (utils/paperForms.js), इसलिए record सुधरे तो यह भी सुधरा हुआ मिलता है.
import { lazy, Suspense, useState } from 'react';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { can } from '../utils/perms';
const PaperSheet = lazy(() => import('./PaperSheet'));
const KIND = { intim: ['📝 Intimation', 'intimPaper', 'Intimation', 12], sale: ['📄 ग्राहक फ़ॉर्म', 'salePaper', 'Grahak', 12.5] };
export default function SalePaper({ id, name, style, kind = 'sale', label: own }) {
  const [x, setX] = useState(null), [err, setErr] = useState(''), [label, fn, file, from] = KIND[kind];
  if (!can('sale')) return null;
  const open = async () => { setErr(''); try { const [c, m] = await Promise.all([apiFetch(`/api/entry/sale/${id}`), import('../utils/paperForms')]); setX({ make: fs => m[fn](c, fs), mail: { to: c.email || '', send: pdf => apiPost(`/api/entry/sale/${id}/mail`, { kind, pdf }) } }); } catch (e) { setErr(e.message); } };
  return <><button type="button" onClick={open} style={style}>{own || label}</button>{err && <div role="alert" style={{ color: '#b91c1c', fontSize: 13, fontWeight: 700, width: '100%' }}>⚠️ {err}</div>}
    {x && <Suspense fallback={null}><PaperSheet title={`${label}: ${name || 'ग्राहक'}`} name={`VP_Honda_${file}_${String(name || '').replace(/[^A-Za-z0-9]+/g, '_') || id}`} make={x.make} from={from} mail={x.mail} close={() => setX(null)} /></Suspense>}</>;
}
