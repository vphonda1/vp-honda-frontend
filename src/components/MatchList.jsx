// ════════════════════════════════════════════════════════════════════════════
// components/MatchList.jsx — ✅ सब कुछ आपस में मिलाना: bill, Excel, सुराना, GST, ITR, बैंक, लोन; क्या ग़लत है और कैसे सुधारें 🆕   (pages/OwnerBookPage.jsx ?tab=match)
// ════════════════════════════════════════════════════════════════════════════
// जाँच सर्वर पर: GET /api/my-book/match (backend utils/ownerCheck.js). CA की GSTR-1 का एक-एक bill से मिलान यहीं, पीछे से (utils/gstMatch.js), क्योंकि छपे bill का हिसाब ऐप में बनता है.
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../utils/apiConfig';
import { C, Head, None, btn, card, chip, small } from './DashKit';
import { Err } from './EntryKit';
import { quarterOf } from '../utils/gstBase';

const rs = n => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(Number(n) || 0)).toLocaleString('en-IN')}`, G = { buy: '🛒 ख़रीद और पक्के बिल', gst: '🧾 GST', itr: '📘 ITR', bank: '🏦 बैंक खाते', loan: '📉 लोन, OD', app: '📥 ऐप और Excel' };
export const MARK = { bad: ['🔴', 'ग़लती, ठीक करनी है', '#991b1b', '#fef2f2', '#fecaca'], warn: ['🟡', 'देख लें', '#92400e', '#fffbeb', '#fde68a'], wait: ['⬜', 'file आने पर मिलेगा', '#475569', '#f8fafc', '#e2e8f0'], ok: ['✅', 'मिल गया', '#166534', '#f0fdf4', '#bbf7d0'] };
const LV = { green: 'ok', amber: 'warn', red: 'bad' };
/** जिन तिमाहियों में CA की file है, उनका एक-एक bill से मिलान */
async function gstChecks(fy, filed, sent, onOne) {
  const l = [...new Set(filed.filter(f => ['r1', 'reg', 'r3b'].includes(f.kind)).map(f => f.q))].sort().reverse(); if (!l.length) return; const [{ build }, { compare }] = await Promise.all([import('../utils/gstReport'), import('../utils/gstMatch')]);
  for (const q of l) {
    try { const z = quarterOf(q), [d, files] = await Promise.all([apiFetch(`/api/ca-report/bills?from=${z.from}&to=${z.to}`), apiFetch(`/api/ca-report/filed?q=${q}`)]), R = compare(build(d, z), files, (sent || []).find(s => s.q === q && s.nos)); if (!R.verdict) continue; const t = R.F.taxed.t + R.F.zero, x = R.a.taxed.t + R.a.zero, y = R.b.taxed.t + R.b.zero;
      onOne({ g: 'gst', k: `one${q}`, lv: LV[R.verdict.lv] || 'warn', t: `${z.hi}: ${R.verdict.t}`, n: [['CA ने business दिखाया', rs(t)], ['VP Honda के bill', rs(x)], ['MD Automobile के bill', R.hasB ? rs(y) : 'file डालें'], ...(R.hasB ? [['फ़र्क़', rs(t - x - y)]] : [])], x: `${R.verdict.x}${R.why.length ? ` पहली बात: ${R.why[0].t}।` : ''}`, to: `/gst?q=${q}&go=show`, btn: 'एक-एक bill देखें' }); } catch (e) { console.warn('[match]', q, e.message); }
  }
}
export default function MatchList({ d }) {
  const nav = useNavigate(), [R, setR] = useState(null), [one, setOne] = useState([]), [run, setRun] = useState(false), [err, setErr] = useState(''), [f, setF] = useState('');
  useEffect(() => { let on = true; setR(null); setOne([]); setErr(''); Promise.all([apiFetch(`/api/my-book/match?fy=${d.fy}`), apiFetch('/api/ca-report').catch(() => null)]).then(async ([x, ca]) => { if (!on) return; setR(x); setRun(true); await gstChecks(d.fy, x.filed, ca?.sent, c => on && setOne(l => [...l, c])); if (on) setRun(false); }).catch(e => on && setErr(e.status === 404 ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)); return () => { on = false; }; }, [d.fy]);
  if (!R) return <><Err>{err}</Err>{!err && <div style={{ ...card, padding: 24, textAlign: 'center' }}><None>⏳ bill, Excel, GST, बैंक, लोन, सब आपस में मिलाए जा रहे हैं…</None></div>}</>;
  const rank = { bad: 0, warn: 1, wait: 2, ok: 3 }, all = [...R.list, ...one].sort((a, b) => rank[a.lv] - rank[b.lv]), n = k => all.filter(x => x.lv === k).length, show = f ? all.filter(x => x.lv === f) : all;
  return <>
    <section style={{ ...card, padding: 14 }}><b style={{ fontSize: 16 }}>{n('bad') ? `🔴 ${n('bad')} जगह ग़लती मिली, ठीक करनी है` : n('wait') ? '🟡 अभी तक कोई ग़लती नहीं, पर कुछ file बाक़ी हैं' : '✅ कोई ग़लती नहीं मिली'}</b><p style={{ ...small, margin: '4px 0 10px', lineHeight: 1.5 }}>ऐप में दर्ज हर चीज़ को बिल, Excel, सुराना, GST, बैंक और लोन से मिलाया है।{!n('bad') && n('wait') ? ' जो file नहीं डालीं, उनके बिना पूरा मिलान नहीं हो सकता।' : ''} {run ? '⏳ CA की GSTR-1 का एक-एक bill से मिलान चल रहा है…' : ''}</p><div role="group" aria-label="कौन सी बातें" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button type="button" aria-pressed={!f} onClick={() => setF('')} style={chip(!f)}>सब ({all.length})</button>{Object.entries(MARK).map(([k, [i, l]]) => n(k) > 0 && <button key={k} type="button" aria-pressed={f === k} onClick={() => setF(k)} style={chip(f === k)}>{i} {l} ({n(k)})</button>)}</div></section>
    {Object.entries(G).map(([g, t]) => { const l = show.filter(x => x.g === g); return l.length > 0 && <section key={g} style={{ ...card, padding: 14 }}><Head right={l.some(x => x.lv === 'bad') ? `🔴 ${l.filter(x => x.lv === 'bad').length}` : ''}>{t}</Head>{l.map(x => { const [i, , c, bg, bd] = MARK[x.lv]; return <div key={x.k} style={{ background: bg, border: `1px solid ${bd}`, borderRadius: 12, padding: '10px 12px', marginTop: 8 }}><b style={{ color: c, fontSize: 14.5, lineHeight: 1.45 }}>{i} {x.t}</b>
      {x.n.length > 0 && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(125px,1fr))', gap: '6px 12px', marginTop: 7 }}>{x.n.map(([a, b], k) => <div key={k} style={{ minWidth: 0 }}><div style={{ fontSize: 12, color: C.sub, lineHeight: 1.3, overflowWrap: 'anywhere' }}>{a}</div><b style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{b}</b></div>)}</div>}
      {x.x && <div style={{ fontSize: 13.5, lineHeight: 1.55, marginTop: 6, overflowWrap: 'anywhere' }}>{x.x}</div>}{x.to && x.lv !== 'ok' && <button type="button" onClick={() => nav(x.to)} style={{ ...btn('#fff', C.ink, bd), padding: '7px 12px', fontSize: 13.5, marginTop: 8 }}>{x.btn || 'खोलें'} ›</button>}</div>; })}</section>; })}
  </>;
}
