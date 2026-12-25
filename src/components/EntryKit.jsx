// ════════════════════════════════════════════════════════════════════════════
// src/components/EntryKit.jsx — 🆕 ✍️ बिक्री और सर्विस फ़ॉर्म के साझा हिस्से
// ════════════════════════════════════════════════════════════════════════════
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FORMS } from '../utils/formDock';
import { b3, cardLook, fldLook, toneOf, toneBox, pageBg, formBg, isForm } from '../utils/ui3d';      // 🆕 🎨 3D बटन, रंगीन हिस्से

// ── 📝 फ़ॉर्म दो जगह खुलते हैं: अपने पन्ने पर, और दाईं तरफ़ की खिड़की (components/FormDock.jsx) में ──
export const Dock = createContext(null);
/** कहीं और जाना: खिड़की में हों और दूसरा फ़ॉर्म चाहिए → वहीं खुले; कोई पेज चाहिए → खिड़की बंद करके जाए */
export function useFormNav() {
  const dock = useContext(Dock), nav = useNavigate();
  return useCallback(to => {
    if (!dock) return nav(to);
    const [path, query = ''] = to.split('?'), f = FORMS.find(x => x.path === path);
    if (f) return dock.pick(f.key, query);
    dock.close(true); return nav(to, { replace: true });
  }, [dock, nav]);
}
export function useFormQuery() {
  const dock = useContext(Dock), [sp] = useSearchParams(), q = dock?.query;
  return useMemo(() => (dock ? new URLSearchParams(q || '') : sp), [dock, q, sp]);
}
const root = () => document.querySelector('[data-form-dock]') || document;
export const goTop = () => { const el = document.querySelector('[data-form-scroll]'); if (el) el.scrollTo(0, 0); else window.scrollTo(0, 0); };

export const C = { ink: '#0f172a', sub: '#475569', line: '#e2e8f0', soft: '#f8fafc', bg: '#f1f5f9', red: '#DC0000', green: '#16a34a', amber: '#b45309', blue: '#2563eb', navy: '#1e1b4b' };
export const btn = (bg, fg = '#fff', bd) => ({ ...b3(bg), color: fg, border: `1px solid ${bd || bg}`, borderRadius: 11, padding: '10px 12px', fontSize: 13.5, fontWeight: 800, cursor: 'pointer' });
export const card = { ...cardLook, padding: 12, marginBottom: 10 };
export const fld = { ...fldLook, padding: '10px', fontSize: 16, color: C.ink, boxSizing: 'border-box', width: '100%', marginTop: 3, fontFamily: 'inherit' };      // 16px — iPhone पर zoom न हो
export const grid2 = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 };
export const chip = on => ({ ...btn(on ? '#3730a3' : '#fff', on ? '#fff' : C.ink, on ? '#3730a3' : '#cbd5e1'), padding: '8px 11px', fontSize: 13 });
export const rs = n => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(Number(n) || 0)).toLocaleString('en-IN')}`;
export const num = v => Number(String(v ?? '').replace(/[₹,\s]/g, '')) || 0;
export const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const MON = ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'];
export const fmt = s => (/^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? `${Number(s.slice(8, 10))} ${MON[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}` : '—');
export const daysAgo = s => (s ? Math.round((Date.parse(today()) - Date.parse(s)) / 864e5) : null);

export function Page({ icon, title, sub, color, right, children, max = 760 }) {
  const dock = useContext(Dock);
  if (dock) return (
    <div style={{ color: C.ink, padding: '12px 10px 60px', ...formBg(color), minHeight: '100%' }}>
      {right && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', background: `linear-gradient(135deg, ${C.navy}, ${color})`, borderRadius: 12, padding: 8, marginBottom: 10 }}>{right}</div>}
      {children}
    </div>
  );
  return (
    <div style={{ minHeight: '100vh', ...(isForm() ? formBg(color) : { background: pageBg(color) }), color: C.ink, padding: '14px 10px 170px' }}>
      <div style={{ maxWidth: max, margin: '0 auto' }}>
        <div style={{ background: `linear-gradient(135deg, ${C.navy}, ${color})`, color: '#fff', borderRadius: 18, padding: '13px 15px', marginBottom: 12, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3), inset 0 -3px 0 rgba(0,0,0,.2), 0 8px 20px rgba(30,27,75,.22)' }}>
          <div style={{ paddingRight: 54 }}>
            <div style={{ fontSize: 19, fontWeight: 900 }}>{icon} {title}</div>
            {sub && <div style={{ fontSize: 12, opacity: .9 }}>{sub}</div>}
          </div>
          {right && <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap', paddingRight: 54 }}>{right}</div>}
        </div>
        {children}
      </div>
    </div>
  );
}
export const topBtn = { ...btn('rgba(255,255,255,.15)', '#fff', 'rgba(255,255,255,.35)'), padding: '7px 11px', fontSize: 13 };

export function Section({ n, title, children, id }) {
  const tone = toneOf(n, title), [deep, lit] = tone;      // हर हिस्से का अपना रंग
  return (
    <section id={id} style={{ ...card, ...toneBox(tone), marginBottom: 14 }}>
      <h2 style={{ display: 'flex', alignItems: 'center', gap: 9, fontWeight: 900, fontSize: 16, color: '#fff', margin: '-12px -12px 12px', padding: '9px 13px', borderRadius: '15px 15px 0 0', background: `linear-gradient(120deg, ${deep}, ${lit})`, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.35), inset 0 -2px 0 rgba(0,0,0,.16)' }}>{n && <span style={{ width: 25, height: 25, flexShrink: 0, borderRadius: 9, display: 'grid', placeItems: 'center', background: '#fff', color: deep, fontSize: 14.5, boxShadow: 'inset 0 -2px 0 rgba(15,23,42,.14)' }}>{n}</span>}<span style={{ minWidth: 0 }}>{title}</span></h2>
      {children}
    </section>
  );
}
/** label + input. bad = इसी खाने में गड़बड़ी */
export function F({ l, need, v, set, bad, hint, name, ...p }) {
  return (
    <label data-f={name} style={{ color: 'var(--tc, inherit)', fontSize: 13, fontWeight: 800, display: 'block', marginBottom: 9, minWidth: 0 }}>{l}{need && <span style={{ color: C.red }}> *</span>}
      <input value={v ?? ''} onChange={e => set(e.target.value)} aria-invalid={!!bad} autoComplete="off" {...p} style={{ ...fld, ...(bad ? { border: `2px solid ${C.red}` } : {}), ...(p.style || {}) }} />
      {hint && <span style={{ fontSize: 11.5, fontWeight: 600, color: C.sub, display: 'block', marginTop: 2 }}>{hint}</span>}
    </label>
  );
}
export const Money = p => <F type="text" inputMode="decimal" {...p} />;
export function Pick({ l, need, v, set, options, bad, name, blank = '— चुनें —' }) {
  return (
    <label data-f={name} style={{ color: 'var(--tc, inherit)', fontSize: 13, fontWeight: 800, display: 'block', marginBottom: 9, minWidth: 0 }}>{l}{need && <span style={{ color: C.red }}> *</span>}
      <select value={v ?? ''} onChange={e => set(e.target.value)} aria-invalid={!!bad} style={{ ...fld, ...(bad ? { border: `2px solid ${C.red}` } : {}) }}>
        <option value="">{blank}</option>
        {v && !options.includes(v) && <option value={v}>{v}</option>}
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  );
}
export const Seg = ({ v, set, options }) => (
  <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>{options.map(([k, l]) => <button key={k} type="button" aria-pressed={v === k} onClick={() => set(k)} style={{ ...chip(v === k), flex: 1, padding: '10px 6px' }}>{l}</button>)}</div>
);
export const Err = ({ children }) => (children ? <div role="alert" style={{ color: '#b91c1c', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '9px 11px', fontWeight: 800, fontSize: 14, marginBottom: 10 }}>⚠️ {children}</div> : null);
export const linkBtn = { background: 'none', border: 'none', color: C.blue, fontWeight: 800, cursor: 'pointer', padding: '4px 0', textDecoration: 'underline', fontSize: 13.5, textAlign: 'left' };

/** जिस खाने में गड़बड़ी है वहाँ ले जाओ */
export const goField = name => setTimeout(() => { const el = root().querySelector(`[data-f="${name}"]`); if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.querySelector('input,select,textarea')?.focus({ preventScroll: true }); }, 60);

/** अधूरा फ़ॉर्म — app के इसी tab में (ग्राहक का आधार फ़ोन में हमेशा के लिए न पड़ा रहे) */
export const draft = key => ({
  get: () => { try { return JSON.parse(sessionStorage.getItem(key) || 'null'); } catch { return null; } },
  set: v => { try { sessionStorage.setItem(key, JSON.stringify(v)); } catch { /* */ } },
  clear: () => { try { sessionStorage.removeItem(key); } catch { /* */ } },
});
export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export function CopyBtn({ text, children }) {
  const [ok, setOk] = useState(false);
  const go = async () => {
    try { await navigator.clipboard.writeText(text); }
    catch { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
    setOk(true); setTimeout(() => setOk(false), 2500);
  };
  return <button type="button" onClick={go} style={{ ...btn(ok ? C.green : C.navy), flex: 1 }}>{ok ? '✅ कॉपी हो गया' : children}</button>;
}
