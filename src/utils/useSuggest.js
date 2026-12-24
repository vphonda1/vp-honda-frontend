// utils/useSuggest.js — 🔎 लिखते-लिखते सुझाव 🆕 (खोज की खिड़की और "कुछ भी मदद", दोनों में). हर अक्षर पर नहीं, रुकते ही एक request
import { useEffect, useState } from 'react';
import { apiFetch } from './apiConfig';
import { findPages } from './askPages';

const NONE = { people: [], parts: [], bills: [] }, memo = new Map();
export function useSuggest(q, owner, more = false) {
  const t = String(q || '').trim(), [d, setD] = useState({ q: '', ...NONE }), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  useEffect(() => {
    if (t.length < 2) { setD({ q: '', ...NONE }); setBusy(false); setErr(''); return undefined; }
    const k = `${more ? 1 : 0}|${t.toLowerCase()}`, had = memo.get(k); if (had && Date.now() - had.at < 60000) { setD({ q: t, ...had.r }); setBusy(false); setErr(''); return undefined; }
    let on = true; setBusy(true);
    const id = setTimeout(() => apiFetch(`/api/assistant/suggest?q=${encodeURIComponent(t)}${more ? '&more=1' : ''}`).then(r => { if (memo.size > 60) memo.clear(); memo.set(k, { at: Date.now(), r }); if (on) { setD({ q: t, ...NONE, ...r }); setErr(''); } }).catch(e => on && setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं।' : e.message)).finally(() => on && setBusy(false)), 260);
    return () => { on = false; clearTimeout(id); };
  }, [t, more]);
  return { people: d.people || [], parts: d.parts || [], bills: d.bills || [], pages: t.length >= 2 ? findPages(t, owner, more ? 6 : 3) : [], busy, err };
}
