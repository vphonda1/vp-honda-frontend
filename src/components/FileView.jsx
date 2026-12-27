// ════════════════════════════════════════════════════════════════════════════
// components/FileView.jsx — 👁️ रखी हुई file स्क्रीन पर ही देखना: स्टेटमेंट की पूरी सूची, PDF के पन्ने, Excel की table, फ़ोटो 🆕
// ════════════════════════════════════════════════════════════════════════════
//   <FileView id | file title onClose/>   id = रखी हुई file (utils/docIn.js getFile), file = अभी बनी हुई
//   <UploadBox …/>                        अपलोड बटन, और हर file का नतीजा उसके नीचे
//   <Doc …/>                              काग़ज़ की एक पंक्ति: देखें, भेजें, हटाएँ, चुनें
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { C, btn, card, chip, fld } from './EntryKit';
import { BAD, GOOD, small } from './DashKit';
import { askPw, getFile, seedsOf, takeFiles, tidy } from '../utils/docIn';
import { apiPut } from '../utils/apiConfig';
import { rs as rup } from '../utils/ownerView';
import { down, kb, shareFiles } from '../utils/fileSend';

const rs = n => Math.abs(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 }), dmy = d => (d ? `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : '');
const ACCEPT = '.pdf,.xlsx,.xls,.xlsm,.csv,.txt,.json,.zip,application/pdf,image/*';

/** opts = utils/docIn.js takeFiles वाले. onDone({ msgs, d, fy }) */
export function UploadBox({ label, sub, color = '#0f766e', fg, bd, opts, onDone, thin, mini, accept = ACCEPT, disabled }) {
  const ref = useRef(null), nav = useNavigate(), [busy, setBusy] = useState(false), [msgs, setMsgs] = useState([]), [bills, setBills] = useState(0);
  const go = async e => { const l = [...e.target.files]; e.target.value = ''; if (!l.length) return; setBusy(true); const r = await takeFiles(l, { ...opts, onStep: setMsgs }).catch(x => ({ msgs: [['⚠️', x.message]] })); setMsgs(r.msgs); setBills(r.bills || 0); setBusy(false); onDone?.(r); };
  return <div style={{ minWidth: 0, flex: thin ? '1 1 auto' : undefined }}>
    <button type="button" disabled={busy || disabled} onClick={() => ref.current?.click()} style={{ ...btn(color, fg || '#fff', bd), width: mini ? 'auto' : '100%', padding: mini ? '7px 11px' : thin ? '9px 12px' : 14, fontSize: mini ? 13 : thin ? 13.5 : 16 }}>{busy ? '⏳ पढ़ी जा रही है…' : label}</button><input ref={ref} type="file" accept={accept} multiple aria-label={typeof label === 'string' ? label.replace(/^\S+ /, '') : 'file डालें'} onChange={go} style={{ display: 'none' }} />
    {sub && <div style={{ ...small, marginTop: 6, lineHeight: 1.5 }}>{sub}</div>}
    {msgs.length > 0 && <div role="status" style={{ marginTop: 8, background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, padding: '7px 10px' }}>{msgs.map(([i, t], k) => <div key={k} style={{ fontSize: 13.5, fontWeight: 700, padding: '3px 0', color: i === '⚠️' ? BAD : C.ink, overflowWrap: 'anywhere', lineHeight: 1.45 }}>{i} {t}</div>)}{bills > 0 && !busy && <button type="button" onClick={() => nav('/bills')} style={{ ...btn('#1d4ed8'), width: '100%', padding: 12, fontSize: 15, margin: '6px 0 4px' }}>📸 {bills === 1 ? 'यह बिल' : `ये ${bills} बिल`} "पक्के बिल" में खोलें ›</button>}</div>}
  </div>;
}

const ic = { ...btn('#fff', C.ink, C.line), padding: '7px 10px', fontSize: 14 };
/** जो स्टेटमेंट ऐप पक्का न पहचान पाए (जैसे दो SBI सेविंग खाते): किस खाते का है, यहीं चुनें */
export function WhichAcc({ d, onDone }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), seeds = seedsOf(d);
  const pick = (g, v) => { if (!v) return; setBusy(true); setErr(''); apiPut(`/api/my-book/assign?fy=${d.fy}`, { id: g.docs[0].id, ...(/^seed:/.test(v) ? { seed: seeds.find(s => `seed:${s.sid}` === v) } : { to: v }) }).then(x => onDone({ d: x })).catch(e => setErr(e.message)).finally(() => setBusy(false)); };
  return d.loose.map(g => <div key={g.id} style={{ ...card, padding: 14, background: '#fef2f2', borderColor: '#fca5a5' }}><b style={{ fontSize: 15 }}>👇 यह स्टेटमेंट किस खाते का है?</b><p style={{ ...small, margin: '4px 0 8px', lineHeight: 1.5 }}>{g.bank} {g.l4 && `…${g.l4}`} · {g.docs.map(x => x.name).join(', ')} · जमा {rup(g.tot.cr)}, निकासी {rup(g.tot.dr)}</p><select aria-label="खाता चुनें" value="" disabled={busy} onChange={e => pick(g, e.target.value)} style={{ ...fld, marginTop: 0 }}><option value="">{busy ? '⏳ रख रहे हैं…' : 'खाता चुनें'}</option>{d.acs.map(a => <option key={a.id} value={a.id}>{a.n}{a.l4 ? ` …${a.l4}` : ''}</option>)}{d.loans.map(l => <option key={l.id} value={l.id}>{l.n}{l.l4 ? ` …${l.l4}` : ''}</option>)}{seeds.map(s => <option key={s.sid} value={`seed:${s.sid}`}>{s.n}</option>)}</select>{err && <p role="alert" style={{ color: BAD, fontWeight: 700, fontSize: 13, margin: '8px 0 0' }}>⚠️ {err}</p>}</div>);
}
/** on / pick = CA को भेजने के लिए चुनना */
export function Doc({ i, t, s, id, name, onOpen, onDrop, on, pick, children, warn }) {
  const [wait, setWait] = useState(''), long = String(s || '').length > 44, send = async () => { setWait('⏳'); try { const f = await getFile(id), r = await shareFiles([f], name || t, `V P HONDA: ${t}`); setWait(r.sent || !r.msg ? '' : r.msg); } catch (e) { setWait(`⚠️ ${e.message}`); } };
  return <div style={{ borderTop: `1px dashed ${C.line}`, padding: '9px 0', marginTop: 7 }}><div style={{ display: 'flex', gap: '6px 8px', alignItems: 'center', flexWrap: 'wrap' }}>
    {pick && <input type="checkbox" checked={!!on} disabled={!id} onChange={pick} aria-label={`${t} चुनें`} style={{ width: 20, height: 20, flex: 'none' }} />}{i && <span style={{ fontSize: 19 }}>{i}</span>}
    <div style={{ flex: '1 1 92px', minWidth: 0 }}><b style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{t}</b>{s && !long && <div style={{ ...small, overflowWrap: 'anywhere', lineHeight: 1.4 }}>{s}</div>}{warn && <div style={{ ...small, color: '#b45309', fontWeight: 700 }}>{warn}</div>}</div>
    <div style={{ display: 'flex', gap: 6 }}>{id && <button type="button" onClick={() => onOpen({ id, title: t })} style={{ ...ic, fontWeight: 800 }}>👁️ देखें</button>}{id && <button type="button" onClick={send} style={ic} aria-label={`${t} भेजें`}>📤</button>}{onDrop && <button type="button" onClick={onDrop} aria-label={`${t} हटाएँ`} style={{ ...ic, color: BAD }}>🗑️</button>}</div></div>{s && long && <div style={{ ...small, overflowWrap: 'anywhere', lineHeight: 1.5, marginTop: 4 }}>{s}</div>}
    {children}
    {wait && <div role="status" style={{ ...small, marginTop: 5, fontWeight: 700 }}>{wait}</div>}
  </div>;
}

const td = { padding: '7px 8px', borderBottom: `1px solid ${C.line}`, fontSize: 13, verticalAlign: 'top' }, th = { ...td, position: 'sticky', top: 0, background: '#1e3a5f', color: '#fff', fontSize: 12, fontWeight: 800, whiteSpace: 'nowrap' };
/** स्टेटमेंट की पूरी सूची, विवरण समेत. खोज और जमा / निकासी */
function List({ list }) {
  const [q, setQ] = useState(''), [w, setW] = useState(''), [n, setN] = useState(150), k = q.trim().toLowerCase(), l = useMemo(() => list.filter(x => (!w || (w === 'c' ? x.cr : x.dr)) && (!k || `${x.t} ${dmy(x.d)} ${x.cr || x.dr}`.toLowerCase().includes(k))), [list, w, k]), sum = f => l.reduce((s, x) => s + (x[f] || 0), 0);
  return <div style={{ background: '#fff', borderRadius: 12, padding: 10 }}><input value={q} onChange={e => { setQ(e.target.value); setN(150); }} placeholder="नाम, तारीख़ या रक़म खोजें" aria-label="लेन-देन खोजें" style={fld} /><div style={{ display: 'flex', gap: 6, margin: '8px 0', flexWrap: 'wrap' }}>{[['', 'सब'], ['c', 'जमा'], ['d', 'निकासी']].map(([a, b]) => <button key={b} type="button" aria-pressed={w === a} onClick={() => setW(a)} style={chip(w === a)}>{b}</button>)}</div><div style={{ ...small, marginBottom: 6 }}>{l.length} लेन-देन · जमा <b style={{ color: GOOD }}>₹{rs(sum('cr'))}</b> · निकासी <b style={{ color: BAD }}>₹{rs(sum('dr'))}</b></div>
    <table style={{ width: '100%', borderCollapse: 'collapse' }}><thead><tr><th style={{ ...th, textAlign: 'left' }}>तारीख़, विवरण</th><th style={{ ...th, textAlign: 'right' }}>रक़म</th><th style={{ ...th, textAlign: 'right' }}>बाक़ी</th></tr></thead><tbody>{l.slice(0, n).map((x, i) => <tr key={i}><td style={{ ...td, overflowWrap: 'anywhere' }}><b>{dmy(x.d)}</b><div style={small}>{x.t}</div></td><td style={{ ...td, textAlign: 'right', whiteSpace: 'nowrap', fontWeight: 800, color: x.cr ? GOOD : BAD }}>{x.cr ? '+' : '−'}{rs(x.cr || x.dr)}</td><td style={{ ...td, textAlign: 'right', whiteSpace: 'nowrap', fontSize: 12.5 }}>{x.bal === null ? '' : `${x.bal < 0 ? '−' : ''}${rs(x.bal)}`}</td></tr>)}</tbody></table>
    {l.length > n && <button type="button" onClick={() => setN(n + 300)} style={{ ...btn('#fff', C.ink, C.line), width: '100%', marginTop: 8 }}>और दिखाएँ ({l.length - n})</button>}</div>;
}
function Book({ sheets }) {
  const [k, setK] = useState(0), s = sheets[k]; return <div style={{ background: '#fff', borderRadius: 12, padding: 10 }}>{sheets.length > 1 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>{sheets.map((x, i) => <button key={x.n} type="button" aria-pressed={i === k} onClick={() => setK(i)} style={chip(i === k)}>{x.n}</button>)}</div>}
    <div style={{ overflowX: 'auto' }}><table style={{ borderCollapse: 'collapse' }}><tbody>{s.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} style={{ ...td, borderRight: `1px solid ${C.line}`, whiteSpace: String(v).length > 28 ? 'normal' : 'nowrap', minWidth: String(v).length > 28 ? 180 : 0, textAlign: typeof v === 'number' ? 'right' : 'left', fontWeight: i < 5 ? 700 : 500 }}>{typeof v === 'number' ? v.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : v}</td>)}</tr>)}</tbody></table></div>{s.more > 0 && <p style={{ ...small, margin: '8px 0 0' }}>और {s.more} पंक्तियाँ हैं। पूरी file ऊपर "⬇️" से उतारें।</p>}</div>;
}

export default function FileView({ id, file, title, onClose }) {
  const [f, setF] = useState(file || null), [v, setV] = useState({}), [tab, setTab] = useState(''), [err, setErr] = useState(''), [step, setStep] = useState(''), box = useRef(null), urls = useRef([]);
  useEffect(() => { let on = true; if (!file) getFile(id).then(x => on && setF(x)).catch(e => on && setErr(e.message)); return () => { on = false; }; }, [id, file]);
  useEffect(() => { const old = document.body.style.overflow, key = e => e.key === 'Escape' && onClose(), mine = urls.current; document.body.style.overflow = 'hidden'; window.addEventListener('keydown', key); box.current?.focus(); return () => { document.body.style.overflow = old; window.removeEventListener('keydown', key); mine.forEach(u => URL.revokeObjectURL(u)); }; }, [onClose]);
  const isPdf = f && /pdf/.test(f.type), pagesOf = async () => { const { pdfPages } = await import('../utils/pdfRead'), r = await pdfPages(f, { ask: askPw, onStep: (a, b) => setStep(`⏳ पन्ना ${a} / ${b}`) }); const l = r.pages.map(b => URL.createObjectURL(b)); urls.current.push(...l); setStep(''); return { pages: l, total: r.total }; };
  useEffect(() => {
    if (!f) return undefined; let on = true; const put = x => on && setV(o => ({ ...o, ...x }));
    (async () => {
      if (/^image\//.test(f.type)) { const u = URL.createObjectURL(f); urls.current.push(u); return put({ img: u }); }
      if (/json/.test(f.type)) return put({ text: JSON.stringify(JSON.parse(await f.text()), null, 1).slice(0, 60000) }); if (/zip/.test(f.type) && !/sheet/.test(f.type)) return put({ text: 'यह ZIP file है। ऊपर "⬇️" से उतारकर खोलें।' });
      const o = /GSTR|GST_|Hisaab|ITR_/i.test(f.name) ? null : await (await import('../utils/bankRead')).openBank(f, { ask: askPw }).catch(() => null); if (o?.list.length > 1) put({ list: o.list });
      if (isPdf) { if (!o?.list.length) put(await pagesOf()); return undefined; } if (o?.list.length > 1) return undefined;
      const X = await import('xlsx'), wb = X.read(await f.arrayBuffer(), { type: 'array', cellDates: false }); return put({ sheets: wb.SheetNames.slice(0, 12).map(n => { const r = tidy(X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', blankrows: false })); return { n, rows: r.slice(0, 400).map(x => x.slice(0, 30)), more: Math.max(0, r.length - 400) }; }) });
    })().catch(e => { console.warn('[FileView]', e.message); if (on) setErr(/password/.test(e.message) ? 'password के बिना यह PDF नहीं खुल सकती।' : 'यह file यहाँ नहीं दिख पाई। ऊपर "⬇️" से उतारकर देखें।'); }); return () => { on = false; };
  }, [f]);                                                                // eslint-disable-line react-hooks/exhaustive-deps
  const showPages = async () => { setTab('p'); if (!v.pages) try { const r = await pagesOf(); setV(o => ({ ...o, ...r })); } catch (e) { setErr(e.message); } }, ready = v.img || v.text || v.list || v.sheets || v.pages, note = { color: '#fff', textAlign: 'center', padding: 30, fontWeight: 700 };
  return <div ref={box} role="dialog" aria-modal="true" aria-label={title || 'काग़ज़'} tabIndex={-1} style={{ position: 'fixed', inset: 0, zIndex: 100000, background: '#1e293b', display: 'flex', flexDirection: 'column', outline: 'none' }}>
    <div style={{ display: 'flex', gap: 7, alignItems: 'center', padding: '10px 10px', background: C.navy, color: '#fff' }}><button type="button" onClick={onClose} style={{ ...btn('#fff', C.ink), padding: '9px 13px' }}>✕ बंद</button><div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14.5, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title || f?.name}</b>{f && <span style={{ fontSize: 11.5, opacity: .85, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name} · {kb(f.size)}</span>}</div>{f && <><button type="button" onClick={() => shareFiles([f], title || f.name, '')} aria-label="भेजें" style={{ ...btn(C.green), padding: '9px 12px' }}>📤</button><button type="button" onClick={() => down(f)} aria-label="उतारें" style={{ ...btn('#fff', C.ink), padding: '9px 12px' }}>⬇️</button></>}</div>
    {v.list && isPdf && <div style={{ display: 'flex', gap: 6, padding: '8px 10px 0' }}><button type="button" onClick={() => setTab('')} style={chip(tab !== 'p')}>📋 लेन-देन</button><button type="button" onClick={showPages} style={chip(tab === 'p')}>📄 असली पन्ने</button></div>}
    <div style={{ flex: 1, overflow: 'auto', padding: 10, WebkitOverflowScrolling: 'touch' }}>
      {err && <p role="alert" style={note}>⚠️ {err}</p>}{!err && !ready && <p role="status" style={note}>{step || '⏳ खुल रही है…'}</p>}
      {v.img && <img src={v.img} alt={title || f.name} style={{ width: '100%', display: 'block', background: '#fff' }} />}{v.text && <pre style={{ background: '#fff', borderRadius: 12, padding: 12, fontSize: 12, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', margin: 0 }}>{v.text}</pre>}
      {v.list && tab !== 'p' && <List list={v.list} />}{v.sheets && <Book sheets={v.sheets} />}{(tab === 'p' || !v.list) && v.pages && <>{v.pages.map((u, i) => <img key={u} src={u} alt={`पन्ना ${i + 1}`} style={{ width: '100%', display: 'block', background: '#fff', marginBottom: 8 }} />)}{v.total > v.pages.length && <p style={note}>पहले {v.pages.length} पन्ने दिख रहे हैं, कुल {v.total} हैं। पूरी file "⬇️" से उतारें।</p>}</>}{tab === 'p' && !v.pages && !err && <p role="status" style={note}>{step || '⏳ पन्ने बन रहे हैं…'}</p>}
    </div></div>;
}
