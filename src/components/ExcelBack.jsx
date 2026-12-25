// ════════════════════════════════════════════════════════════════════════════
// components/ExcelBack.jsx — 🆕 📤 ऐप में भरा हुआ, उसी Excel (.xlsm) में वापस   (📥 इंपोर्ट केंद्र, सिर्फ़ मालिक)
// ════════════════════════════════════════════════════════════════════════════
// वही file, वही sheet, वही खाने, header, रंग, formula, macro और chart. सिर्फ़ ख़ाली पंक्तियाँ भरती हैं (utils/xlsmBack.js).
// file इसी फ़ोन / कंप्यूटर पर बदलती है, सर्वर पर नहीं जाती. आपकी असली file वैसी ही रहती है, नई file अलग उतरती है.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../utils/apiConfig';

const NAME = { cost_detl: '🏍️ गाड़ी बिक्री', Insurence: '🛡️ बीमा', RTO: '🚗 RTO', Fin: '🏦 Finance', Cash: '💵 Cash', Parts: '🔩 Parts', RAJ: '🔩 RAJ', Akash: '🔩 Akash', AcS_SUR: '🎁 Accessories', 'AcS SAHU': '🎁 Accessories SAHU', Expense: '🧾 ख़र्च' };
const big = (bg, on = true) => ({ width: '100%', padding: '14px 12px', background: bg, border: 'none', borderBottom: '4px solid rgba(0,0,0,.28)', borderRadius: 13, color: '#fff', fontSize: 15, fontWeight: 900, cursor: on ? 'pointer' : 'default', opacity: on ? 1 : .55 });
const Part = ({ c, h, l }) => l.length > 0 && <details style={{ margin: '6px 0 0', fontSize: 12.5, lineHeight: 1.65, color: c }}><summary style={{ cursor: 'pointer', fontWeight: 800 }}>{h} ({l.length})</summary><div style={{ maxHeight: 240, overflowY: 'auto', paddingLeft: 14, overflowWrap: 'anywhere' }}>{l.map((x, i) => <div key={i}>{typeof x === 'string' ? x : `${x.n}: ${x.why}`}</div>)}</div></details>;

export default function ExcelBack({ file, fresh }) {
  const pick = useRef(null), [left, setLeft] = useState(null), [busy, setBusy] = useState(''), [err, setErr] = useState(''), [r, setR] = useState(null), [url, setUrl] = useState('');
  useEffect(() => { apiFetch('/api/entry/xl').then(d => setLeft(d.left)).catch(e => setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद दोबारा खोलें।' : e.message)); }, [fresh]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const run = async f => {
    if (!f) return; setErr(''); setR(null); setUrl(''); setBusy('⏳ Excel में भरा जा रहा है…');
    try {
      const [d, m] = await Promise.all([apiFetch('/api/entry/xl'), import('../utils/xlsmBack')]); setLeft(d.left);      // हर बार ताज़ा data
      const o = await m.fillBack(f, d); setR({ ...o, from: f.name }); if (o.blob) setUrl(URL.createObjectURL(o.blob));
    } catch (e) { setErr(e.message); }
    setBusy('');
  };
  const n = left ? left.sale + left.buy : 0, sum = k => (r?.out || []).reduce((t, o) => t + o[k].length, 0);
  return (
    <div>
      <p style={{ margin: '0 0 4px', fontSize: 16, fontWeight: 900 }}>📤 ऐप से वापस उसी Excel में</p>
      <p style={{ margin: '0 0 10px', fontSize: 12.5, lineHeight: 1.65, color: '#94a3b8' }}>अपनी Veh_Details.xlsm चुनिए। ऐप में भरी बिक्री, बीमा, RTO, Parts, Accessories और ख़र्च उसी की ख़ाली पंक्तियों में भर जाएँगे। Header, खाने, formula, रंग और macro नहीं बदलते।</p>
      {left && <p style={{ margin: '0 0 10px', fontSize: 13.5, fontWeight: 800, color: n ? '#fcd34d' : '#86efac' }}>{n ? `Excel में अभी नहीं: ${[left.sale && `${left.sale} बिक्री`, left.buy && `${left.buy} ख़रीद की पंक्तियाँ`].filter(Boolean).join(' · ')}` : '✅ सारी बिक्री और ख़रीद Excel में है'}</p>}
      <div style={{ display: 'grid', gap: 9 }}>
        {file && <button type="button" disabled={!!busy} onClick={() => run(file)} style={big('#16a34a', !busy)}>📤 ऊपर चुनी file में भरें ({file.name})</button>}
        <button type="button" disabled={!!busy} onClick={() => pick.current?.click()} style={big(file ? '#475569' : '#16a34a', !busy)}>{busy || (file ? '📂 दूसरी file चुनकर भरें' : '📂 अपनी Excel चुनें, ऐप भर देगा')}</button>
      </div>
      <input ref={pick} type="file" accept=".xlsm,.xlsx" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; run(f); }} />
      {err && <p role="alert" style={{ color: '#fca5a5', fontSize: 13, margin: '10px 0 0' }}>⚠️ {err}</p>}
      {r && <div role="status" style={{ marginTop: 12, borderTop: '1px solid rgba(255,255,255,.12)', paddingTop: 12 }}>
        <p style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 900, color: r.any ? '#86efac' : '#cbd5e1' }}>{r.any ? `✅ ${sum('add')} नई पंक्तियाँ भरीं${sum('fix') ? `, ${sum('fix')} पुरानी में सुधार` : ''}` : 'इस file में भरने को कुछ नया नहीं है'}{sum('skip') ? ` · ${sum('skip')} छूटीं` : ''}</p>
        {url && <a href={url} download={r.name} style={{ ...big('#2563eb'), display: 'block', textAlign: 'center', textDecoration: 'none', boxSizing: 'border-box', marginBottom: 10 }}>⬇️ {r.name} उतारें</a>}
        {r.out.map(o => <div key={o.sheet} style={{ borderTop: '1px solid rgba(255,255,255,.08)', padding: '9px 0' }}>
          <b style={{ fontSize: 13.5 }}>{NAME[o.sheet] || o.sheet}</b> <span style={{ fontSize: 12, color: '#94a3b8' }}>sheet {o.sheet}</span>
          <Part c="#86efac" h="नई पंक्तियाँ" l={o.add} /><Part c="#93c5fd" h="पुरानी में सुधार" l={o.fix} /><Part c="#fcd34d" h="नहीं भरी जा सकीं" l={o.skip} /></div>)}
        {r.any && <p style={{ margin: '8px 0 0', fontSize: 12.5, lineHeight: 1.65, color: '#cbd5e1' }}>इस file को एक बार Excel में खोलकर Save करें, तब जोड़ और P&amp;L ताज़ा होंगे। उसके बाद ही इसे ऊपर से import करें।</p>}
        {sum('skip') > 0 && <p style={{ margin: '6px 0 0', fontSize: 12.5, lineHeight: 1.65, color: '#fcd34d' }}>छूटी हुई के लिए: Excel में उस महीने के जोड़ के ऊपर ख़ाली पंक्तियाँ जोड़ें, या नए महीने का ब्लॉक बनाएँ, फिर दोबारा भरें। जो भर चुका वह दोबारा नहीं जुड़ेगा।</p>}
      </div>}
    </div>);
}
