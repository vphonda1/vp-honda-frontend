// ════════════════════════════════════════════════════════════════════════════
// components/SendBox.jsx — 📤 CA को भेजना: एक-एक करके, सब एक PDF में, ZIP में, ईमेल से; और किस दिन क्या भेजा 🆕   (GstPage, ItrPage)
// ════════════════════════════════════════════════════════════════════════════
// items = [{ c: चाबी, t: नाम, s: ब्योरा, g: ZIP का folder, id: रखी हुई file, size, make: async step => File, xl: Excel, off: पहले से चुना हुआ नहीं }]
// GST और ITR की सूची अलग-अलग पेज बनाते हैं; दोनों कभी एक साथ नहीं जातीं. record: POST /api/ca-report/sent, /mail ({ k: 'gst' | 'itr', q, l: ['चाबी|नाम'] })
// ════════════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiPost, apiPut } from '../utils/apiConfig';
import { C, CopyBtn, F, btn, card, chip } from './EntryKit';
import { None, small } from './DashKit';
import FileView from './FileView';
import { askPw, getFile } from '../utils/docIn';
import { b64, down, kb, shareFiles } from '../utils/fileSend';

const when = at => new Date(at).toLocaleString('hi-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }), HOW = { mail: 'ईमेल से', share: 'फ़ोन से', hand: 'हाथ से' }, white = { ...btn('#fff', C.ink, C.line), padding: '7px 10px', fontSize: 13.5 };
export const dayHi = at => new Date(at).toLocaleDateString('hi-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long' });
/** यह काग़ज़ आख़िरी बार कब गया: Map(चाबी → तारीख़) */
export const sentMap = (log, k, q) => { const m = new Map(); for (const s of [...(log || [])].reverse()) if ((s.k || (/^FY/.test(s.q) ? 'itr' : 'gst')) === k && s.q === q) for (const x of s.l?.length ? s.l : k === 'gst' ? ['rep|', 'xl|', 'inv|'] : ['year|', 'yearx|']) m.set(x.split('|')[0], s.at); return m; };
export function SentLog({ log, label }) {
  const [n, setN] = useState(4); if (!log.length) return <None>अभी कुछ नहीं भेजा।</None>;
  return <>{log.slice(0, n).map(s => <div key={s.at} style={{ borderTop: `1px dashed ${C.line}`, padding: '8px 0', fontSize: 13.5 }}><b>✅ {when(s.at)}</b> <span style={small}>{HOW[s.how] || ''}{s.to ? `, ${s.to}` : ''}{label ? ` · ${label(s)}` : ''}</span>{s.l?.length > 0 ? <ol style={{ margin: '4px 0 0', paddingLeft: 22, lineHeight: 1.5 }}>{s.l.map(x => <li key={x} style={{ overflowWrap: 'anywhere' }}>{x.split('|').slice(1).join('|') || x}</li>)}</ol> : <div style={small}>{s.n} bill, ₹{Math.round(s.total || 0).toLocaleString('en-IN')}</div>}</div>)}{log.length > n && <button type="button" onClick={() => setN(n + 20)} style={white}>पुराना भी देखें</button>}</>;
}
export function CaBox({ m, done }) {
  const [f, setF] = useState({ name: m.name, email: m.email, phone: m.phone }), [msg, setMsg] = useState(''), S = k => v => setF(o => ({ ...o, [k]: v }));
  const save = async () => { setMsg('⏳'); try { done(await apiPut('/api/ca-report/set', f)); setMsg('✅ सेव हुआ'); } catch (e) { setMsg(`⚠️ ${e.message}`); } };
  return <details style={card} open={!m.email && !m.name}><summary style={{ fontWeight: 800, cursor: 'pointer', fontSize: 14.5 }}>👤 CA का नाम, ईमेल, मोबाइल{m.name && `: ${m.name}`}</summary>
    <F l="CA का नाम" v={f.name} set={S('name')} maxLength={60} /><F l="ईमेल" type="email" inputMode="email" v={f.email} set={v => S('email')(v.trim())} hint="भर दें तो ऐप से सीधे ईमेल जाएगा" /><F l="मोबाइल" type="tel" inputMode="numeric" maxLength={10} v={f.phone} set={v => S('phone')(v.replace(/\D/g, ''))} />
    <button type="button" onClick={save} style={{ ...btn(C.navy), marginTop: 10 }}>सेव करें</button>{msg && <span role="status" style={{ marginLeft: 10, fontWeight: 700, fontSize: 13.5 }}>{msg}</span>}</details>;
}

export default function SendBox({ kind, q, title, hi, pack, items, ca, setCa, letter, subject, n = 0, total = 0, nos = '', block }) {
  const [off, setOff] = useState(() => new Set()), [made, setMade] = useState([]), [busy, setBusy] = useState(''), [msg, setMsg] = useState(''), [view, setView] = useState(null), cache = useRef(new Map()), stamp = items.map(x => `${x.c}${x.v || ''}`).join('|');
  useEffect(() => { cache.current = new Map(); setMade([]); setMsg(''); }, [stamp, q]);
  const isOff = x => (off.has(x.c) ? !x.off : !!x.off), pick = items.filter(x => !isOff(x)), log = useMemo(() => (ca?.sent || []).filter(s => (s.k || (/^FY/.test(s.q) ? 'itr' : 'gst')) === kind && s.q === q), [ca, kind, q]), last = sentMap(ca?.sent, kind, q);
  const flip = c => { setMade([]); setOff(o => { const z = new Set(o); if (z.has(c)) z.delete(c); else z.add(c); return z; }); };
  /** एक बार बनी file याद रहती है: "देखें" के बाद "भेजें" में दोबारा न बने */
  const shut = useCallback(() => setView(null), []);
  const fileOf = async x => { if (!cache.current.has(x.c)) cache.current.set(x.c, x.id ? await getFile(x.id) : await x.make(s => setMsg(`⏳ ${x.t}: ${s}`))); return cache.current.get(x.c); };
  const all = async () => { const out = []; for (const [i, x] of pick.entries()) { setMsg(`⏳ ${i + 1} / ${pick.length}: ${x.t}`); out.push({ ...x, file: await fileOf(x) }); } return out; };
  const run = async (k, fn) => { setBusy(k); setMade([]); setMsg('⏳'); try { await fn(); } catch (e) { if (!e.say && !e.status) console.error(e); setMsg(`⚠️ ${e.say || e.status ? e.message : 'नहीं बना। ऐप एक बार बंद करके खोलें और फिर करें।'}`); } setBusy(''); };
  const rec = (l, how) => ({ q, k: kind, n, total, nos, how, l: l.map(x => `${x.c}|${x.t}`) }), mark = (l, how = 'share') => apiPost('/api/ca-report/sent', rec(l, how)).then(r => setCa(o => ({ ...o, ...r }))).catch(e => setMsg(`⚠️ record नहीं हुआ: ${e.message}`));
  const onePdf = () => run('pdf', async () => { const P = await import('../utils/docPack'), l = (await all()).filter(x => !x.xl), r = await P.onePdf(l, { pack, ask: askPw, onStep: (a, b, t) => setMsg(`⏳ ${a} / ${b}: ${t}`) }); setMade([{ f: r.file, l: l.filter(x => !r.skip.includes(x.t)) }]); setMsg(`✅ ${r.n} काग़ज़ एक PDF में तैयार।${pick.some(x => x.xl) ? ' Excel इसमें नहीं आती, वह ZIP या ईमेल से जाती है।' : ''}${r.skip.length ? ` ये नहीं आ पाए, अलग से भेजें: ${r.skip.join(', ')}` : ''}`); });
  const oneZip = () => run('zip', async () => { const P = await import('../utils/docPack'), l = await all(); setMade([{ f: await P.oneZip(l, pack), l }]); setMsg(`✅ ${l.length} file एक ZIP में। ⬇️ उतारकर WhatsApp में 📎 से भेजें।`); });
  const mail = () => { if (!window.confirm(`${hi} के ${pick.length} काग़ज़ ${ca.email} पर भेज दें?`)) return; run('mail', async () => { const l = await all(), mine = l.filter(x => !x.id); let files = mine.map(x => x.file); if (files.length > 4) { const P = await import('../utils/docPack'); files = [await P.oneZip(mine, pack)]; } setMsg('⏳ ईमेल जा रहा है…'); const r = await apiPost('/api/ca-report/mail', { ...rec(l, 'mail'), subject, text: letter(l.map(x => x.t)), files: await Promise.all(files.map(async f => ({ name: f.name, content: await b64(f) }))), ids: l.filter(x => x.id).map(x => x.id) }); setCa(o => ({ ...o, ...r })); setMsg(`✅ ${r.to} पर चला गया।`); }); };
  const share = async ({ f, l }) => { const r = await shareFiles([f], title, letter(l.map(x => x.t))); if (r.msg) setMsg(r.msg); if (r.sent) mark(l); };
  const single = (x, look) => run(x.c, async () => { const f = await fileOf(x); setMsg(''); if (look) setView({ file: f, title: x.t }); else setMade([{ f, l: [x] }]); }), given = () => { if (window.confirm(`${pick.length} काग़ज़ CA को पहले ही दे चुके हैं, यह लिख दें?`)) mark(pick, 'hand').then(() => setMsg('✅ लिख लिया।')); };
  const none = !!busy || !pick.length, big = { width: '100%', padding: 14, fontSize: 15.5, marginTop: 9, opacity: none ? .55 : 1 }, text = letter(pick.map(x => x.t));
  return <>
    {block}<p style={{ ...small, margin: '0 0 4px', lineHeight: 1.5 }}>जो नहीं भेजना उस पर से निशान हटाएँ। 👁️ से देखें, 📤 से सिर्फ़ वही एक भेजें।</p>
    {items.map(x => <div key={x.c} style={{ borderTop: `1px dashed ${C.line}`, padding: '9px 0', display: 'flex', gap: 6, alignItems: 'center' }}><label style={{ flex: 1, minWidth: 0, display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14, fontWeight: 700 }}><input type="checkbox" checked={!isOff(x)} disabled={!!busy} onChange={() => flip(x.c)} style={{ width: 20, height: 20, flex: 'none' }} /><span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{x.t}<div style={{ ...small, fontWeight: 500, lineHeight: 1.4 }}>{x.s}{x.size ? `${x.s ? ' · ' : ''}${kb(x.size)}` : ''}{last.has(x.c) && <b style={{ color: '#166534' }}>{x.s || x.size ? ' · ' : ''}✅ {dayHi(last.get(x.c))} को भेजा</b>}</div></span></label>
      <button type="button" disabled={!!busy} onClick={() => single(x, true)} style={white} aria-label={`${x.t} देखें`}>{busy === x.c ? '⏳' : '👁️'}</button><button type="button" disabled={!!busy} onClick={() => single(x)} style={white} aria-label={`${x.t} अलग से भेजें`}>📤</button></div>)}
    {!items.length && <None>अभी भेजने को कुछ नहीं है। ऊपर से काग़ज़ डालें।</None>}
    {items.length > 2 && <div style={{ display: 'flex', gap: 6, margin: '6px 0' }}><button type="button" onClick={() => { setMade([]); setOff(new Set(items.filter(x => x.off).map(x => x.c))); }} style={chip(false)}>सब चुनें</button><button type="button" onClick={() => { setMade([]); setOff(new Set(items.filter(x => !x.off).map(x => x.c))); }} style={chip(false)}>सब हटाएँ</button></div>}
    <button type="button" disabled={none} onClick={onePdf} style={{ ...btn('#0f766e'), ...big }}>{busy === 'pdf' ? '⏳ PDF बन रही है…' : `📄 चुने हुए ${pick.length} काग़ज़ एक PDF में बनाएँ`}</button>
    <button type="button" disabled={none} onClick={oneZip} style={{ ...btn(C.navy), ...big }}>{busy === 'zip' ? '⏳ ZIP बन रही है…' : '🗜️ एक ZIP में (Excel समेत)'}</button>
    {ca?.email ? <button type="button" disabled={none} onClick={mail} style={{ ...btn(C.blue), ...big }}>{busy === 'mail' ? '⏳ ईमेल जा रहा है…' : `📧 ईमेल करें: ${ca.email}`}</button> : <p style={{ ...small, margin: '8px 0 0' }}>सीधे ईमेल के लिए नीचे CA का ईमेल भरें।</p>}
    {msg && <div role="status" style={{ fontSize: 13.5, fontWeight: 700, marginTop: 10, lineHeight: 1.5, overflowWrap: 'anywhere' }}>{msg}</div>}
    {made.map(x => <div key={x.f.name} style={{ border: '1.5px solid #86efac', background: '#f7fef9', borderRadius: 12, padding: 11, marginTop: 10 }}><b style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{x.f.name}</b> <span style={small}>{kb(x.f.size)}</span><button type="button" onClick={() => share(x)} style={{ ...btn(C.green), width: '100%', padding: 13, fontSize: 15.5, marginTop: 8 }}>📤 CA को भेजें (WhatsApp)</button><div style={{ display: 'flex', gap: 7, marginTop: 7 }}>{!/zip/.test(x.f.type) && <button type="button" onClick={() => setView({ file: x.f, title })} style={{ ...white, flex: 1 }}>👁️ देखें</button>}<button type="button" onClick={() => down(x.f)} style={{ ...white, flex: 1 }}>⬇️ उतारें</button></div></div>)}
    <details style={{ marginTop: 12 }}><summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 13.5, color: C.blue }}>✉️ साथ में जाने वाला संदेश (कॉपी करके कहीं भी चिपकाएँ)</summary><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', font: 'inherit', fontSize: 13, lineHeight: 1.5, background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, padding: 10, margin: '8px 0' }}>{text}</pre><div style={{ display: 'flex' }}><CopyBtn text={text}>📋 संदेश कॉपी करें</CopyBtn></div></details>
    <button type="button" disabled={none} onClick={given} style={{ background: 'none', border: 0, padding: '10px 0 0', color: C.blue, fontWeight: 800, fontSize: 13.5, textDecoration: 'underline', cursor: 'pointer', textAlign: 'left' }}>✋ ये काग़ज़ पहले ही दे चुका हूँ, बस लिख लो</button>
    <div style={{ marginTop: 12 }}><b style={{ fontSize: 14 }}>📬 CA को अब तक क्या भेजा</b><SentLog log={log} /></div>
    {view && <FileView {...view} onClose={shut} />}
  </>;
}
