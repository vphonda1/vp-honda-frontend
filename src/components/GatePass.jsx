// ════════════════════════════════════════════════════════════════════════════
// GatePass.jsx — 🚪 गेट पास 🆕   <GatePass saleId auto name /> : सब ठीक हो तो अपने-आप बने, फिर "गाड़ी दे दी"
// "किसने दी" login से आता है. server: routes/gatePass.js · पन्ना: utils/paperForms.js gatePaper
// ════════════════════════════════════════════════════════════════════════════
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, apiPost } from '../utils/apiConfig';
import { isOwner } from '../utils/owner';
import { C, F, btn, grid2 } from './EntryKit';
const PaperSheet = lazy(() => import('./PaperSheet'));
export const at = t => (t ? new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '');
const mailSay = m => (!m ? '' : [m.sent.length ? `📧 ईमेल गया: ${m.sent.join(', ')}` : '', m.bad.length ? `⚠️ ईमेल नहीं गया: ${m.bad.join(', ')}` : '', m.none.length ? `⚠️ ईमेल नहीं भरा: ${m.none.join(', ')} (Staff पेज पर भरें)` : ''].filter(Boolean).join('\n'));

export function GatePaper({ pass, close }) {
  const [make, setMake] = useState(null);
  useEffect(() => { import('../utils/paperForms').then(m => setMake(() => fs => m.gatePaper(pass, fs))); }, [pass]);
  return make && <Suspense fallback={null}><PaperSheet title={`🚪 गेट पास GP-${pass.no}`} name={`VP_Honda_Gate_Pass_${pass.no}`} make={make} close={close} /></Suspense>;
}
export default function GatePass({ saleId, auto = false, wait = false, done }) {
  const owner = isOwner(), [d, setD] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [say, setSay] = useState(''), [ask, setAsk] = useState(false), [f, setF] = useState({ toName: '', toRel: 'ख़ुद', km: '', note: '' }), [paper, setPaper] = useState(false), ran = useRef(false);
  const got = useCallback((pass, mail) => { setD({ pass }); setSay(mailSay(mail)); setF(x => ({ ...x, toName: x.toName || pass.name })); done?.(pass); }, [done]);
  const load = useCallback(async () => { setErr(''); try { const r = await apiFetch(`/api/gate-pass/sale/${saleId}`); if (r.pass) got(r.pass); else setD(r); return r; } catch (e) { setErr(e.message); return null; } }, [saleId, got]);
  const run = async (path, body) => { setBusy(true); setErr(''); try { const r = await apiPost(`/api/gate-pass/sale/${saleId}${path}`, body || {}); if (r.pass) { got(r.pass, r.mail); setAsk(false); } else setSay(mailSay(r.mail)); } catch (e) { setErr(e.message); if (e.data?.checks) setD({ pass: null, checks: e.data.checks, ok: false }); } setBusy(false); };
  useEffect(() => { if (wait || ran.current) return; ran.current = true; load().then(r => { if (auto && r && !r.pass && !r.cancelled && r.ok) run(''); }); }, [wait]); // eslint-disable-line react-hooks/exhaustive-deps
  if (wait || (!d && !err)) return <div style={{ fontSize: 13.5, color: C.sub }}>🚪 गेट पास: {wait ? 'Tax Invoice बनने के बाद जाँच होगी' : '⏳ जाँच हो रही है…'}</div>;
  const p = d?.pass, gave = p?.status === 'delivered';
  return <div style={{ background: gave ? '#f0fdf4' : C.soft, border: `1px solid ${gave ? '#bbf7d0' : C.line}`, borderRadius: 11, padding: 11 }}>
    <div style={{ fontWeight: 900, fontSize: 15.5 }}>🚪 {p ? `गेट पास GP-${p.no}` : 'गेट पास अभी नहीं बना'}</div>
    {p && <div style={{ fontSize: 13.5, margin: '3px 0 8px', lineHeight: 1.5 }}>{gave ? <><b style={{ color: '#166534' }}>✅ गाड़ी दे दी गई</b><br />{p.givenBy} ने {p.toName}{p.toRel ? ` (${p.toRel})` : ''} को दी<br />{at(p.givenAt)}</> : <>बनाया: {p.issuedBy}, {at(p.issuedAt)}<br />गाड़ी अभी दुकान में है।</>}{p.byOwner && <><br /><span style={{ color: C.amber }}>मालिक की मंज़ूरी से: {p.why}</span></>}</div>}
    {!p && d && <>{d.checks.map(c => <div key={c.label} style={{ fontSize: 13.5, padding: '4px 0', borderTop: `1px dashed ${C.line}` }}>{c.ok ? '✅' : '❌'} <b>{c.label}</b>{c.why && <div style={{ color: '#b91c1c', paddingLeft: 24, fontSize: 13 }}>{c.why}</div>}</div>)}
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>{d.ok ? <button type="button" disabled={busy} onClick={() => run('')} style={{ ...btn(C.green), flex: 1 }}>{busy ? '⏳…' : '🚪 गेट पास बनाएँ'}</button> : <><button type="button" disabled={busy} onClick={load} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>🔄 फिर जाँचें</button>{owner && <button type="button" disabled={busy} onClick={() => window.confirm('कुछ बातें बाक़ी हैं। फिर भी अपनी मंज़ूरी से गेट पास बनाएँ?') && run('', { force: true })} style={{ ...btn(C.amber), flex: 1 }}>👑 मेरी मंज़ूरी से बनाएँ</button>}</>}</div></>}
    {p && !gave && !ask && <button type="button" onClick={() => setAsk(true)} style={{ ...btn(C.green), width: '100%', padding: 12, fontSize: 15 }}>🏍️ गाड़ी ग्राहक को दे दी</button>}
    {p && !gave && ask && <div style={{ borderTop: `1px dashed ${C.line}`, paddingTop: 8 }}>
      <div style={grid2}><F l="गाड़ी किसने ली" need v={f.toName} set={v => setF({ ...f, toName: v })} /><F l="ग्राहक के कौन हैं" v={f.toRel} set={v => setF({ ...f, toRel: v })} /><F l="KM" inputMode="numeric" v={f.km} set={v => setF({ ...f, km: v })} /><F l="टिप्पणी" v={f.note} set={v => setF({ ...f, note: v })} /></div>
      <div style={{ fontSize: 13, color: C.sub, marginBottom: 8 }}>आपका नाम, तारीख़ और समय अपने-आप दर्ज होगा। बाद में बदला नहीं जा सकता।</div>
      <button type="button" disabled={busy} onClick={() => run('/give', f)} style={{ ...btn(C.green), width: '100%', padding: 12, fontSize: 15 }}>{busy ? '⏳ दर्ज हो रहा है…' : '✅ हाँ, गाड़ी दे दी'}</button></div>}
    {p && <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}><button type="button" onClick={() => setPaper(true)} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>📄 PDF, छापें</button><button type="button" disabled={busy} onClick={() => run('/mail')} style={{ ...btn('#fff', C.ink, C.line), flex: 1 }}>📧 ईमेल फिर भेजें</button>{owner && <button type="button" disabled={busy} onClick={() => window.confirm(`गेट पास GP-${p.no} रद्द करें?`) && run('/cancel').then(load)} style={btn('#fff', '#b91c1c', '#fecaca')}>रद्द</button>}</div>}
    {say && <div role="status" style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'pre-line', marginTop: 7 }}>{say}</div>}
    {err && <div role="alert" style={{ color: '#b91c1c', fontWeight: 700, fontSize: 13.5, marginTop: 7 }}>⚠️ {err}{!d && <button type="button" onClick={load} style={{ ...btn('#fff', C.ink, C.line), marginLeft: 8 }}>फिर करें</button>}</div>}
    {paper && <GatePaper pass={p} close={() => setPaper(false)} />}
  </div>;
}
