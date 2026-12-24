// ════════════════════════════════════════════════════════════════════════════
// components/DayPlan.jsx — 📄 आज के काम: सबके साझे बड़े काम + आपके अपने, PDF के साथ 🆕      /reminders?v=day
// ════════════════════════════════════════════════════════════════════════════
// सुबह की सूचना दबाने पर यही खुलता है. मालिक ऊपर से किसी भी कर्मचारी की सूची देख और भेज सकते हैं.
// server: GET /api/home/day (utils/dayPlan.js) · PDF: utils/dayPlanPdf.js
// ════════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../utils/apiConfig';
import { saveFile } from '../utils/taxInvoice';
import { dayPdf, dayHtml, dayText } from '../utils/dayPlanPdf';
import { C, btn, card, chip, Err } from './EntryKit';
import { small, GOOD, BAD } from './DashKit';
import SendNow from './ReminderPushButton';

const act = { ...btn('#fff', C.ink, C.line), padding: '7px 11px', fontSize: 13.5, textDecoration: 'none' };
const GO = { svc: '/reminders?type=service', late: '/reminders?type=service', aft: '/reminders?type=call&f=after', quote: '/reminders?type=call&f=quote', lead: '/visitors', ins: '/reminders?type=insurance-renewal', rto: '/rto', pay: '/payments', book: '/calendar', bday: '/birthdays', kit: '/reminders?type=parts', order: '/parts?tab=demand&v=buy', dem: '/parts?tab=demand', stock: '/vehicle-stock', job: '/job-cards', task: '/reminders?type=call&f=work', ok: '/leave' };
export default function DayPlan() {
  const nav = useNavigate(), [sp] = useSearchParams(), forId = sp.get('for') || '', [who, setWho] = useState(forId), [d, setD] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(''), [msg, setMsg] = useState(''), pdf = useRef(null), seq = useRef(0);
  useEffect(() => { const my = ++seq.current; pdf.current = null; setErr(''); apiFetch(`/api/home/day${who ? `?for=${encodeURIComponent(who)}` : ''}`).then(x => my === seq.current && setD(x)).catch(e => my === seq.current && setErr(e.status === 404 && !who ? 'सर्वर की नई फ़ाइलें अभी चालू नहीं हुईं। 2–3 मिनट बाद देखें।' : e.message)); }, [who]);
  useEffect(() => { setWho(forId); }, [forId]);      // 🆕 "राजू का काम"
  const team = useRef([]); if (d?.team) team.current = d.team;
  if (!d) return <><Err>{err}</Err>{!err && <div style={{ ...card, textAlign: 'center', padding: 30, color: C.sub }}>⏳ आज के काम जोड़े जा रहे हैं…</div>}</>;
  const file = async () => { pdf.current ||= dayPdf(d); try { return await pdf.current; } catch (e) { pdf.current = null; throw e; } }, run = (k, fn) => async () => { if (busy) return; setBusy(k); setMsg(''); try { setMsg(await fn() || ''); } catch (e) { setMsg('❌ ' + e.message); } setBusy(''); };
  const share = run('wa', async () => { const f = await file(); if (!navigator.canShare?.({ files: [f] })) { saveFile(f); return 'PDF उतर गई। WhatsApp में 📎 से जोड़कर भेज दें।'; } try { await navigator.share({ files: [f], title: f.name }); } catch (e) { return e.name === 'AbortError' ? '' : '✅ PDF तैयार है, एक बार फिर दबाएँ।'; } return ''; });
  const print = () => { const w = window.open('', '_blank'); if (!w) { setMsg('❌ Popup बंद है। browser में इस ऐप के popup चालू करें।'); return; } w.document.write(dayHtml(d)); w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch { /* बंद कर दी */ } }, 450); };
  const owner = team.current.length > 0;
  return <>
    <Err>{err}</Err>
    <section style={{ ...card, marginRight: 56 }}>
      <b style={{ fontSize: 17 }}>{dayText(d.today)}</b><div style={{ fontSize: 14 }}>{d.owner ? 'पूरी दुकान' : `${d.name} · ${d.role}`} · <b>{d.total}</b> काम{d.off.length ? ` · आज छुट्टी पर: ${d.off.join(', ')}` : ''}</div>
      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 9 }}><button type="button" disabled={!!busy} onClick={run('pdf', async () => { saveFile(await file()); return '✅ PDF उतर गई।'; })} style={{ ...btn(C.green), flex: '1 1 120px' }}>{busy === 'pdf' ? '⏳ बन रही है…' : '📄 PDF उतारें'}</button><button type="button" disabled={!!busy} onClick={share} style={{ ...btn('#128C7E'), flex: '1 1 120px' }}>{busy === 'wa' ? '⏳…' : '📤 WhatsApp'}</button><button type="button" onClick={print} aria-label="छापें" style={act}>🖨️</button></div>
      {msg && <div role="status" style={{ marginTop: 8, fontWeight: 700, color: msg.startsWith('❌') ? BAD : GOOD }}>{msg}</div>}
    </section>
    {owner && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>{[{ id: '', name: 'पूरी दुकान' }, ...team.current].map(p => <button key={p.id} type="button" aria-pressed={who === p.id} onClick={() => setWho(p.id)} style={chip(who === p.id)}>{p.name.split(' ')[0] === 'पूरी' ? '🏪 पूरी दुकान' : p.name}</button>)}</div>}
    {d.notice && <div style={{ ...card, background: '#fffbeb', borderColor: '#fde68a', fontWeight: 700 }}>📢 {d.notice}</div>}
    {(d.big.length > 0 || d.meet.length > 0) && <section style={{ ...card, borderColor: '#fecaca' }}><b style={{ fontSize: 15.5 }}>🔴 आज के बड़े काम, सबके साथ</b>
      {d.meet.map((m, i) => <div key={`m${i}`} style={{ borderTop: `1px solid ${C.line}`, padding: '7px 0', fontSize: 14 }}>🎥 <b>मीटिंग {m.at}</b> · {m.t}</div>)}
      {d.big.map((b, i) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, borderTop: `1px solid ${C.line}`, padding: '7px 0', fontSize: 14 }}><span style={{ color: b.red ? BAD : C.ink, fontWeight: b.red ? 800 : 600 }}>{b.ic} {b.t}</span><span style={{ ...small, textAlign: 'right' }}>{b.who || 'कोई तय नहीं'}</span></div>)}</section>}
    {d.owner && <section style={card}><b style={{ fontSize: 15.5 }}>👥 किसके पास कितना काम</b>{d.team.map(p => <div key={p.id} style={{ borderTop: `1px solid ${C.line}`, padding: '8px 0', fontSize: 14 }}><b>{p.name}</b> <span style={small}>{p.role}{p.single ? ' · 🔔 एक-एक रिमाइंडर इन्हीं के फ़ोन पर' : ''}</span><div style={small}>{p.does.length ? p.does.map(x => `${x.t} ${x.n}`).join(' · ') : 'आज कोई काम तय नहीं। पद SOP → "पद व लक्ष्य" में देखें।'}</div></div>)}<SendNow /></section>}
    {!d.parts.length && <div style={{ ...card, textAlign: 'center', padding: 26 }}><div style={{ fontSize: 30 }}>🎉</div><b>आज कोई काम बाक़ी नहीं</b></div>}
    {d.parts.map(s => <section key={s.k} style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}><b style={{ fontSize: 15.5 }}>{s.ic} {s.t} <span style={{ color: C.sub }}>({s.n})</span></b><button type="button" onClick={() => nav(GO[s.k] || '/reminders')} style={{ ...act, padding: '5px 9px', fontSize: 12.5, whiteSpace: 'nowrap' }}>खोलें →</button></div><div style={{ ...small, marginBottom: 2 }}>{s.how}</div>
      {s.rows.map((r, i) => <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', borderTop: `1px solid ${C.line}`, padding: '7px 0' }}><div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14.5, overflowWrap: 'anywhere' }}>{r.n}</b> <b style={{ fontSize: 12.5, color: r.bad ? BAD : C.blue }}>{r.w}</b><div style={{ ...small, overflowWrap: 'anywhere' }}>{[r.s, r.d].filter(Boolean).join(' · ')}</div></div>{r.p && <a href={`tel:${r.p}`} aria-label={`${r.n} को फ़ोन करें`} style={{ ...act, color: GOOD }}>📞</a>}</div>)}
      {s.n > s.rows.length && <div style={{ ...small, borderTop: `1px solid ${C.line}`, paddingTop: 7 }}>और {s.n - s.rows.length} बाक़ी, "खोलें" में पूरी सूची है।</div>}
    </section>)}
  </>;
}
