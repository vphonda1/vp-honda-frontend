// ════════════════════════════════════════════════════════════════════════════
// components/SpaceSpeed.jsx — 💾 database की जगह और ⚡ ऐप की speed, असली सर्वर पर नापी हुई 🆕
// ════════════════════════════════════════════════════════════════════════════
// Reports → औज़ार. दोनों सिर्फ़ बटन दबाने पर चलते हैं, इसलिए ऐप पर रोज़ का कोई बोझ नहीं.
// server: GET /api/storage/space (utils/dbSpace.js) · POST /api/storage/docs-cloud (पुराने दस्तावेज़ Cloudinary पर, utils/docsCloud.js)
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, apiFetch } from '../utils/apiConfig';
import { C, btn, card, BAD, GOOD, small } from './DashKit';

const AMBER = '#b45309', MB = 1048576;
const size = b => (b >= 100 * MB ? `${Math.round(b / MB)} MB` : b >= MB / 10 ? `${(b / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const Bar = ({ pct, color }) => <span aria-hidden="true" style={{ display: 'block', height: 9, borderRadius: 5, background: '#e2e8f0', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${Math.min(100, Math.max(1, pct))}%`, background: color, borderRadius: 5 }} /></span>;

/** रोज़ के आँकड़ों से: कितने दिन में कितना बढ़ा, और इसी रफ़्तार से कब भरेगा */
export function growth(log, total, limit) {
  const l = (log || []).filter(x => x?.d), end = l[l.length - 1]; if (!end) return null;
  const from = l.find(x => (Date.parse(end.d) - Date.parse(x.d)) / 864e5 <= 31), days = Math.round((Date.parse(end.d) - Date.parse(from.d)) / 864e5);
  if (days < 3) return { days: 0 };
  const up = Math.round((end.mb - from.mb) * 10) / 10, month = up / days * 30, left = (limit - total) / MB;
  return { days, up, months: month > 0.3 ? Math.floor(left / month) : null };
}

export function Space({ auto }) {
  const [d, setD] = useState(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), box = useRef(null);
  const load = useCallback(async () => { setBusy(true); setMsg(''); try { setD(await apiFetch('/api/storage/space')); } catch (e) { setMsg(`⚠️ ${e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं।' : e.message}`); } setBusy(false); }, []);
  useEffect(() => { if (auto) { box.current?.scrollIntoView({ block: 'start' }); load(); } }, [auto, load]);
  // ☁️ पुराने दस्तावेज़ Cloudinary पर — एक बार में 8. पेज खुला रहे; बंद हो जाए तो अगली बार वहीं से आगे
  const [mv, setMv] = useState(null), go = useRef(false);
  useEffect(() => () => { go.current = false; }, []);
  const move = async () => {
    if (!window.confirm(`${d.docs.n.toLocaleString('en-IN')} पुराने दस्तावेज़ Cloudinary पर भेजें? करीब ${size(d.docs.b)} जगह ख़ाली होगी।\n\n• नए दस्तावेज़ भी वहीं जाते हैं। ऐप में सब वैसे ही खुलेंगे।\n• हर फ़ाइल पहुँचकर हूबहू मिल जाए, तभी database वाली copy हटती है।\n• काम सर्वर करता है, फ़ोन का data नहीं लगता। बस यह पेज खुला रखें; बीच में रुके तो बाद में वहीं से आगे चलेगा।`)) return;
    const S = { done: 0, b: 0, skip: [], why: '', all: d.docs.n }; let miss = 0; const t0 = Date.now(); go.current = true; setMsg(''); setMv({ ...S, on: true });
    const lock = await navigator.wakeLock?.request?.('screen').catch(() => null);          // screen बंद हो तो फ़ोन काम रोक देता है
    while (go.current) {
      try {
        const o = await apiFetch('/api/storage/docs-cloud', { method: 'POST', body: JSON.stringify({ cloud: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'vphonda', preset: import.meta.env.VITE_CLOUDINARY_PRESET || 'vp_honda_docs', skip: S.skip, n: 8 }) });
        miss = 0; S.done += o.done; S.b += o.b; S.skip.push(...o.bad); if (o.why) S.why = o.why;
        if (o.stop || o.end || (!S.done && S.skip.length >= 8)) break;                    // Cloudinary ने मना किया, सब हो गए, या पहली टुकड़ी में एक भी नहीं गई
      } catch (e) { S.why = e.message; if (++miss >= 3) break; await new Promise(r => setTimeout(r, 4000)); }
      setMv({ ...S, on: true, left: S.done ? Math.ceil((Date.now() - t0) / S.done * (S.all - S.done - S.skip.length) / 60000) : 0 });
    }
    go.current = false; lock?.release?.().catch(() => {}); await load(); setMv({ ...S, on: false });
  };
  const pct = d ? d.total / d.limit * 100 : 0, g = d && growth(d.log, d.total, d.limit), mine = d ? d.rows.filter(r => r.app !== 'fin') : [], fin = d ? d.finRows || d.rows.filter(r => r.app === 'fin') : [], top = mine[0]?.b || 1, tone = pct > 82 ? BAD : pct > 60 ? AMBER : GOOD;
  return <section ref={box} style={{ ...card, scrollMarginTop: 70 }}>
    <b style={{ fontSize: 15.5 }}>💾 Database की जगह</b>
    {!d && <div style={small}>कितनी भरी है, किस चीज़ ने कितनी ली, और रोज़ कितनी बढ़ रही है।</div>}
    {msg && <div role="status" style={{ marginTop: 7, fontWeight: 800, color: msg.startsWith('⚠️') ? BAD : GOOD }}>{msg}</div>}
    {d && <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, margin: '9px 0 5px' }}><span style={{ fontSize: 22, fontWeight: 900, color: tone }}>{size(d.total)}</span><span style={small}>512 MB में से · {size(Math.max(0, d.limit - d.total))} बाक़ी</span></div>
      <Bar pct={pct} color={tone} />
      <p style={{ margin: '9px 0 0', lineHeight: 1.6 }}>{!g || !g.days ? 'आज से रोज़ का आँकड़ा लिखा जा रहा है। कुछ दिन बाद यहीं दिखेगा कि जगह कितनी बढ़ रही है।' : <>पिछले {g.days} दिन में <b>{g.up > 0 ? `${g.up} MB बढ़ा` : g.up < 0 ? `${-g.up} MB घटा` : 'कुछ नहीं बढ़ा'}</b>{g.months !== null ? `। इसी रफ़्तार से भरने में ${g.months >= 24 ? `${Math.floor(g.months / 12)} साल` : `${g.months} महीने`} लगेंगे।` : '।'}</>}</p>
      <div style={{ ...small, marginTop: 6 }}>VP Honda {size(d.vp)}{d.fin > 0 ? ` · फ़ाइनेंस ऐप ${size(d.fin)}` : ''}{d.rest > MB / 10 ? ` · बाक़ी ${size(d.rest)}` : ''}{d.other > MB ? ` · इसी cluster के दूसरे database ${size(d.other)}` : ''}</div>
      {(mv || d.docs.b > MB) && <div style={{ marginTop: 10, padding: 10, borderRadius: 10, background: '#eff6ff', border: '1px solid #93c5fd' }}>
        {mv ? <div role="status"><b>{mv.on ? `☁️ भेज रहे हैं… ${mv.done} / ${mv.all}` : mv.done ? `✅ ${mv.done} दस्तावेज़ भेजे, ${size(mv.b * 4 / 3)} ख़ाली हुई` : '⚠️ दस्तावेज़ नहीं गए, सब database में सुरक्षित हैं'}</b>
          {mv.on && <div style={{ margin: '7px 0 2px' }}><Bar pct={mv.done / mv.all * 100} color="#2a78d6" />{mv.left > 0 && <div style={{ ...small, marginTop: 4 }}>करीब {mv.left} मिनट और · पेज खुला रखें</div>}</div>}
          {mv.skip.length > 0 && <div style={{ ...small, marginTop: 4, overflowWrap: 'anywhere' }}>{mv.skip.length} नहीं गए, वे database में वैसे ही हैं। कारण: {mv.why}</div>}{!mv.skip.length && !mv.on && mv.why && <div style={{ ...small, marginTop: 4 }}>{mv.why}</div>}</div>
          : <><b>☁️ {size(d.docs.b)} ख़ाली हो सकती है</b><div style={{ margin: '3px 0 0' }}>{d.docs.n.toLocaleString('en-IN')} पुराने दस्तावेज़ पूरे-के-पूरे database में रखे हैं। नए वाले Cloudinary पर जाते हैं, इन्हें भी वहीं भेज दें।</div></>}
        {mv?.on ? <button type="button" onClick={() => { go.current = false; }} style={{ ...btn('#fff', C.ink, C.line), marginTop: 8 }}>⏸️ रोकें</button> : d.docs.b > MB && <button type="button" disabled={busy} onClick={move} style={{ ...btn(C.navy), marginTop: 8 }}>{mv ? '▶️ बाक़ी भेजें' : '☁️ Cloudinary पर भेजें'}</button>}
      </div>}
      <div style={{ fontWeight: 900, marginTop: 12 }}>🏍️ VP Honda ऐप ने किसमें कितनी ली</div>
      <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>{mine.map(r => <li key={r.c} style={{ padding: '6px 0', borderTop: `1px solid ${C.line}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span style={{ overflowWrap: 'anywhere' }}>{r.t}</span><b style={{ whiteSpace: 'nowrap' }}>{size(r.b)}</b></div>
        <Bar pct={r.b / top * 100} color="#2a78d6" /><div style={{ ...small, marginTop: 2 }}>{r.n.toLocaleString('en-IN')} record</div></li>)}</ul>
      {d.more.n > 0 && <div style={{ ...small, marginTop: 6 }}>और {d.more.n} छोटी सूचियाँ, कुल {size(d.more.b)}</div>}
      {/* 🆕 🏦 फ़ाइनेंस ऐप अलग: क्यों दिख रहा है, और असर क्या है */}
      {d.fin > MB / 10 && <details style={{ marginTop: 12, background: C.soft, borderRadius: 10, padding: 10 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 900 }}>🏦 फ़ाइनेंस ऐप का data: {size(d.fin)} <span style={small}>(यहाँ क्यों है?)</span></summary>
        <p style={{ margin: '8px 0 0', lineHeight: 1.6 }}>यह VP Honda का data नहीं है। दोनों ऐप के Render में एक ही database का पता (<b>MONGODB_URI</b>) डला हुआ है, इसलिए दोनों की सूचियाँ एक ही जगह रखी जाती हैं।</p>
        <p style={{ margin: '6px 0 0', lineHeight: 1.6 }}>VP Honda के पेज इन सूचियों को नहीं पढ़ते, इसलिए ये ग्राहक, बिक्री या कमाई की गिनती में नहीं जुड़तीं। असर सिर्फ़ जगह पर है: 512 MB दोनों ऐप में बँटती है। इसे यहाँ से मत मिटाएँ, यह फ़ाइनेंस ऐप का असली data है।</p>
        <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0 }}>{fin.map(r => <li key={r.c} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '6px 0', borderTop: `1px solid ${C.line}` }}><span style={{ overflowWrap: 'anywhere' }}>{r.t} <span style={small}>{r.n.toLocaleString('en-IN')} record</span></span><b style={{ whiteSpace: 'nowrap' }}>{size(r.b)}</b></li>)}</ul>
      </details>}
    </>}
    <button type="button" disabled={busy} onClick={load} style={{ ...btn(d ? '#fff' : C.navy, d ? C.ink : '#fff', C.line), marginTop: 10 }}>{busy ? '⏳ देख रहे हैं…' : d ? '🔄 फिर देखें' : '💾 जगह देखें'}</button>
  </section>;
}

// ── ⚡ speed ────────────────────────────────────────────────────────────────
const RUN = [['🏠 Dashboard', '/api/home?range=month'], ['👥 ग्राहक', '/api/customers'], ['🧾 Invoice सूची', '/api/invoices?lite=1'], ['🔔 रिमाइंडर', '/api/reminder-push/list'], ['🔩 Parts', '/api/inventory'], ['🔧 सर्विस', '/api/service-data']];
const verdict = ms => (ms < 1500 ? ['तेज़', GOOD] : ms < 4000 ? ['ठीक', AMBER] : ['धीमा', BAD]);
export function Speed() {
  const [rows, setRows] = useState([]), [busy, setBusy] = useState(false), [wake, setWake] = useState(0);
  const run = async () => {
    setBusy(true); setRows([]); setWake(0);
    const time = async u => { const t = performance.now(), r = await fetch(api(u), { cache: 'no-store' }), b = await r.text(); if (!r.ok) throw new Error(String(r.status)); return { ms: performance.now() - t, kb: b.length / 1024 }; };
    try { setWake((await time('/api/pulse')).ms); } catch { /* नीचे हर पंक्ति ख़ुद बताएगी */ }
    for (const [l, u] of RUN) { let x; try { x = await time(u); } catch { x = { bad: true }; } setRows(o => [...o, { l, ...x }]); }
    setBusy(false);
  };
  const good = rows.filter(r => !r.bad), slow = good.filter(r => r.ms >= 4000), avg = good.length ? good.reduce((t, r) => t + r.ms, 0) / good.length : 0;
  return <section style={card}>
    <b style={{ fontSize: 15.5 }}>⚡ ऐप की speed</b>
    {!rows.length && <div style={small}>छह बड़ी सूचियाँ सर्वर से मँगाकर समय नापता है: इसी फ़ोन पर, इसी internet से।</div>}
    {wake > 6000 && <div style={{ ...small, marginTop: 6 }}>सर्वर सोया हुआ था, जागने में {(wake / 1000).toFixed(0)} सेकंड लगे। यह दिन में पहली बार ही होता है।</div>}
    {rows.length > 0 && <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>{rows.map(r => { const [t, c] = r.bad ? ['नहीं आया', BAD] : verdict(r.ms); return <li key={r.l} style={{ display: 'flex', gap: 10, padding: '6px 0', borderTop: `1px solid ${C.line}`, alignItems: 'baseline' }}><span style={{ flex: 1 }}>{r.l}</span>{!r.bad && <span style={{ whiteSpace: 'nowrap' }}><b>{(r.ms / 1000).toFixed(1)}</b> से. <span style={small}>{Math.round(r.kb)} KB</span></span>}<b style={{ color: c, minWidth: 58, textAlign: 'right' }}>{t}</b></li>; })}</ul>}
    {!busy && good.length === RUN.length && <p role="status" style={{ margin: '9px 0 0', lineHeight: 1.6 }}>{slow.length ? <><b>{slow.map(r => r.l).join(', ')}</b> में देर लगी। एक मिनट बाद फिर नापें। तब भी धीमा हो तो इस सूची का screenshot भेजें।</> : <>औसत <b>{(avg / 1000).toFixed(1)} सेकंड</b>। सब ठीक चल रहा है।</>}</p>}
    <button type="button" disabled={busy} onClick={run} style={{ ...btn(rows.length ? '#fff' : C.navy, rows.length ? C.ink : '#fff', C.line), marginTop: 10 }}>{busy ? '⏳ नाप रहे हैं…' : rows.length ? '🔄 फिर नापें' : '⚡ speed नापें'}</button>
  </section>;
}
