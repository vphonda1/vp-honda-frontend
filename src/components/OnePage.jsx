// ════════════════════════════════════════════════════════════════════════════
// components/OnePage.jsx — 📄 पूरे ऐप का सार एक ही पन्ने पर: Dashboard का बटन इसे खोलता है 🆕
// ════════════════════════════════════════════════════════════════════════════
// समय चुनो → वही पन्ना सामने दिखता है → PDF भेजो या छापो. data GET /api/home/onepage, पन्ना utils/onePageDoc.js. सिर्फ़ मालिक.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch } from '../utils/apiConfig';
import { html, pdf } from '../utils/onePageDoc';
import { C, btn, chip, small } from './DashKit';
import BottomSheet from './BottomSheet';

const PW = 794;
/** A4 का पन्ना चौड़ाई के हिसाब से छोटा होकर दिखे; दबाने पर असली नाप */
function Page({ doc, big, onTap }) {
  const box = useRef(null), fr = useRef(null), [w, setW] = useState(0), [h, setH] = useState(1123), z = big ? 1 : Math.min(1, (w || PW) / PW);
  useEffect(() => { const el = box.current, see = () => setW(el.clientWidth); see(); const o = new ResizeObserver(see); o.observe(el); return () => o.disconnect(); }, []);
  const fit = () => { const b = fr.current?.contentDocument?.body; if (b) setH(Math.max(400, b.scrollHeight)); };
  return <div ref={box} style={{ overflow: big ? 'auto' : 'hidden', border: `1px solid ${C.line}`, background: '#fff', maxHeight: big ? '62vh' : 'none' }}>
    <div style={{ width: PW * z, height: h * z, position: 'relative', overflow: 'hidden' }}>
      <iframe ref={fr} title="पूरा सार" srcDoc={doc} onLoad={fit} sandbox="allow-same-origin allow-modals" style={{ width: PW, height: h, border: 0, transform: `scale(${z})`, transformOrigin: '0 0', display: 'block' }} />
      <button type="button" onClick={onTap} aria-label={big ? 'पूरा पन्ना एक साथ दिखाएँ' : 'बड़ा करके देखें'} style={{ position: 'absolute', inset: 0, background: 'none', border: 'none', cursor: big ? 'zoom-out' : 'zoom-in' }} />
    </div>
  </div>;
}
export default function OnePage({ start = 'all', close }) {
  const [r, setR] = useState(start), [d, setD] = useState(null), [err, setErr] = useState(''), [say, setSay] = useState(''), [big, setBig] = useState(false), seq = useRef(0);
  const load = () => { const my = ++seq.current; setErr(''); setSay(''); apiFetch(`/api/home/onepage?range=${r}`).then(x => my === seq.current && setD(x)).catch(e => my === seq.current && setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। backend वाली फ़ाइलें GitHub पर डालें और Render का Deploy पूरा होने दें।' : e.message || 'सर्वर तक नहीं पहुँचे')); };
  useEffect(load, [r]);      // eslint-disable-line react-hooks/exhaustive-deps
  const doc = useMemo(() => (d ? html(d) : ''), [d]), wait = !!d && d.range !== r, now = d?.today?.slice(0, 7) || '', busy = say.startsWith('⏳');
  const send = async () => { setSay('⏳ PDF बन रही है…'); try { const { sendFile } = await import('../utils/suranaDoc'); setSay(await sendFile(await pdf(d), 'VP Honda का पूरा सार')); } catch (e) { setSay(`⚠️ PDF नहीं बनी: ${e.message}`); } };
  const opt = d ? [['all', 'शुरू से'], ...[...d.fys].reverse().map(y => [`fy${y}`, `${y}-${String(y + 1).slice(2)}`]), ...[...d.years].reverse().map(y => [String(y), `साल ${y}`]), [now, 'यह महीना']] : [['all', 'शुरू से']];
  return <BottomSheet title="📄 पूरा सार, एक पन्ने पर" close={close} wide>
    <div role="group" aria-label="किस समय का सार" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6 }}>
      {opt.map(([k, l]) => <button key={k} type="button" aria-pressed={r === k} onClick={() => setR(k)} style={{ ...chip(r === k), whiteSpace: 'nowrap', flexShrink: 0 }}>{l}</button>)}
      {d && <label style={{ ...chip(/^\d{4}-\d\d$/.test(r) && r !== now), whiteSpace: 'nowrap', flexShrink: 0, display: 'inline-flex', gap: 6, alignItems: 'center' }}>📅<input type="month" aria-label="कोई और महीना" min={d.first} max={now} value={/^\d{4}-\d\d$/.test(r) ? r : ''} onChange={e => e.target.value && setR(e.target.value)} style={{ border: 'none', background: 'none', color: 'inherit', font: 'inherit', fontSize: 14, width: 128 }} /></label>}
    </div>
    {err && <div role="alert" style={{ background: '#fef2f2', color: '#991b1b', borderRadius: 10, padding: 10, fontWeight: 700, margin: '4px 0 8px' }}>⚠️ {err} <button type="button" onClick={load} style={{ ...btn('#fff', '#991b1b', '#fecaca'), padding: '5px 10px' }}>फिर कोशिश</button></div>}
    {!d && !err && <div style={{ textAlign: 'center', padding: 40, color: C.sub, fontWeight: 700 }}>पन्ना बन रहा है…</div>}
    {d?.miss?.length > 0 && <div style={{ ...small, color: '#92400e', marginBottom: 6 }}>⚠️ इनका हिसाब अभी नहीं आया: {d.miss.join(', ')}। थोड़ी देर में फिर खोलें।</div>}
    {d && <>
      <button type="button" disabled={busy || wait} onClick={send} style={{ ...btn(C.green), width: '100%', padding: 13, fontSize: 16, marginBottom: 6 }}>📄 PDF भेजें या उतारें</button>
      {say && <div role="status" style={{ ...small, fontWeight: 800, marginBottom: 6 }}>{say}</div>}
      <div style={{ opacity: wait ? .45 : 1 }}><Page doc={doc} big={big} onTap={() => setBig(!big)} /></div>
      <div style={{ ...small, textAlign: 'center', marginTop: 6 }}>{big ? 'पन्ना दबाएँ, फिर पूरा दिखेगा' : 'पन्ना दबाएँ, बड़ा होकर दिखेगा'}</div>
    </>}
  </BottomSheet>;
}
